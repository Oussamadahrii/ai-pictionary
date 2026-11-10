"""Entraîne le CNN sur le dataset Quick, Draw! préparé par preprocessing.py.

Usage : python ml/src/train.py [--epochs 30] [--limit 5000]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import tensorflow as tf

from model import build_model

ML_DIR = Path(__file__).resolve().parents[1]
DATA_PATH = ML_DIR / "data" / "processed" / "quickdraw_50.npz"
MODEL_PATH = ML_DIR / "models" / "quickdraw_cnn.keras"
HISTORY_PATH = ML_DIR / "reports" / "history.json"

SEED = 42
BATCH_SIZE = 256
EPOCHS = 30
LEARNING_RATE = 1e-3

# Augmentation volontairement légère : l'application centre et met à l'échelle chaque dessin
# comme le dataset, les variations à couvrir sont donc faibles.
ROTATION = 0.03  # fraction de tour, soit ±11°
TRANSLATION = 0.05  # fraction de la taille, soit ±1,4 px
ZOOM_OUT = 0.15  # dézoom uniquement : zoomer couperait les bords du dessin


def to_model_input(images: tf.Tensor) -> tf.Tensor:
    """uint8 (N, 28, 28) → float32 (N, 28, 28, 1) dans [0, 1], comme dans l'application."""
    return tf.cast(images, tf.float32)[..., tf.newaxis] / 255.0


def build_augmenter(seed: int = SEED) -> tf.keras.Sequential:
    """Rotations, translations et dézooms aléatoires.

    Le remplissage à 0 (noir) prolonge le fond, et l'interpolation bilinéaire garde les bords
    anticrénelés du trait.
    """
    common = {"fill_mode": "constant", "fill_value": 0.0, "interpolation": "bilinear"}
    return tf.keras.Sequential(
        [
            tf.keras.layers.RandomRotation(ROTATION, seed=seed, **common),
            tf.keras.layers.RandomTranslation(TRANSLATION, TRANSLATION, seed=seed + 1, **common),
            tf.keras.layers.RandomZoom((0.0, ZOOM_OUT), seed=seed + 2, **common),
        ],
        name="augmenter",
    )


def make_dataset(
    images: np.ndarray,
    labels: np.ndarray,
    batch_size: int = BATCH_SIZE,
    training: bool = False,
    seed: int = SEED,
) -> tf.data.Dataset:
    """Construit le flux de batchs. En entraînement : mélange et augmentation à chaque epoch."""
    dataset = tf.data.Dataset.from_tensor_slices((images, labels))
    if training:
        dataset = dataset.shuffle(len(labels), seed=seed, reshuffle_each_iteration=True)
    # Transformer par batch plutôt qu'image par image est bien plus rapide.
    dataset = dataset.batch(batch_size).map(
        lambda x, y: (to_model_input(x), y), num_parallel_calls=tf.data.AUTOTUNE
    )
    if training:
        augmenter = build_augmenter(seed)
        dataset = dataset.map(
            lambda x, y: (tf.clip_by_value(augmenter(x, training=True), 0.0, 1.0), y),
            num_parallel_calls=tf.data.AUTOTUNE,
        )
    return dataset.prefetch(tf.data.AUTOTUNE)


def compile_model(model: tf.keras.Model, learning_rate: float = LEARNING_RATE) -> None:
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate),
        loss="sparse_categorical_crossentropy",
        metrics=[
            tf.keras.metrics.SparseCategoricalAccuracy(name="accuracy"),
            tf.keras.metrics.SparseTopKCategoricalAccuracy(k=3, name="top3_accuracy"),
        ],
    )


def build_callbacks(model_path: Path) -> list[tf.keras.callbacks.Callback]:
    return [
        # Keras 2.15 attend une chaîne, pas un Path.
        tf.keras.callbacks.ModelCheckpoint(
            str(model_path), monitor="val_accuracy", save_best_only=True
        ),
        tf.keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.3, patience=2, verbose=1),
        tf.keras.callbacks.EarlyStopping(
            monitor="val_accuracy", patience=5, restore_best_weights=True, verbose=1
        ),
    ]


def subsample(images: np.ndarray, labels: np.ndarray, limit: int | None):
    """Garde les `limit` premiers exemples (déjà mélangés par preprocessing.py)."""
    return (images, labels) if limit is None else (images[:limit], labels[:limit])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=DATA_PATH)
    parser.add_argument("--model", type=Path, default=MODEL_PATH)
    parser.add_argument("--history", type=Path, default=HISTORY_PATH)
    parser.add_argument("--epochs", type=int, default=EPOCHS)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    parser.add_argument("--seed", type=int, default=SEED)
    parser.add_argument("--limit", type=int, help="nombre max d'images d'entraînement (test rapide)")
    args = parser.parse_args()

    # Fixe les seeds de Python, NumPy et TensorFlow d'un coup.
    tf.keras.utils.set_random_seed(args.seed)

    with np.load(args.data) as data:
        x_train, y_train = subsample(data["X_train"], data["y_train"], args.limit)
        x_val, y_val = data["X_val"], data["y_val"]
        n_classes = len(data["class_names"])

    train_ds = make_dataset(x_train, y_train, args.batch_size, training=True, seed=args.seed)
    val_ds = make_dataset(x_val, y_val, args.batch_size)

    model = build_model(n_classes=n_classes)
    compile_model(model)
    model.summary()

    args.model.parent.mkdir(parents=True, exist_ok=True)
    history = model.fit(
        train_ds, validation_data=val_ds, epochs=args.epochs, callbacks=build_callbacks(args.model)
    )

    args.history.parent.mkdir(parents=True, exist_ok=True)
    serializable = {k: [float(v) for v in values] for k, values in history.history.items()}
    args.history.write_text(json.dumps(serializable, indent=2), encoding="utf-8")
    print(f"Meilleur modèle : {args.model} — historique : {args.history}")


if __name__ == "__main__":
    main()
