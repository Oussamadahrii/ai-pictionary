"""Convertit le modèle Keras au format TensorFlow.js (graph model), en trois précisions.

Usage : python ml/src/export.py
Sorties dans ml/models/tfjs/ : float32/, float16/, uint8/ (model.json + poids) et labels.json.

Prérequis : dépendances de ml/requirements-export.txt (voir les instructions en tête du fichier).
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
import types
from pathlib import Path
from typing import Callable, Sequence

from preprocessing import Category, load_categories

ML_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = ML_DIR / "models" / "quickdraw_cnn.keras"
EXPORT_DIR = ML_DIR / "models" / "tfjs"
DATA_PATH = ML_DIR / "data" / "processed" / "quickdraw_50.npz"
BENCHMARK_DIR = ML_DIR / "data" / "benchmark"
BENCHMARK_SAMPLES = 5_000

# Carte de quantification passée au converter : None = poids en float32 (référence).
# float16 divise la taille par 2 ; uint8 par 4 (quantification affine, min/max par tenseur).
VARIANTS: dict[str, dict[str, str] | None] = {
    "float32": None,
    "float16": {"float16": "*"},
    "uint8": {"uint8": "*"},
}


def build_labels(categories: Sequence[Category]) -> list[dict[str, str | int]]:
    """Décrit chaque sortie du modèle, dans l'ordre des indices de classe."""
    return [
        {
            "index": index,
            "id": category.name,
            "en": category.name,
            "fr": category.french,
            "article": category.article,
        }
        for index, category in enumerate(categories)
    ]


def load_converter() -> Callable[..., None]:
    """Importe le converter TF.js malgré une dépendance absente sous Windows.

    `tensorflowjs` importe `tensorflow_decision_forests` au chargement, alors qu'il ne sert qu'aux
    modèles de forêts de décision et n'existe pas sous Windows. Un module vide suffit à passer
    cet import : il n'est jamais utilisé pour convertir un CNN Keras.
    """
    sys.modules.setdefault(
        "tensorflow_decision_forests", types.ModuleType("tensorflow_decision_forests")
    )
    from tensorflowjs.converters.tf_saved_model_conversion_v2 import convert_tf_saved_model

    return convert_tf_saved_model


def export_variants(
    model, output_dir: Path, variants: dict[str, dict[str, str] | None] = VARIANTS
) -> dict[str, Path]:
    """Exporte `model` en graph model TF.js, un sous-dossier par variante."""
    convert = load_converter()
    exported = {}
    with tempfile.TemporaryDirectory() as tmp:
        # Le converter part d'un SavedModel : il fige le graphe d'inférence et fusionne
        # Conv + BatchNorm + ReLU en une seule opération.
        saved_model = Path(tmp) / "saved_model"
        model.save(saved_model, save_format="tf")
        for name, quantization in variants.items():
            target = output_dir / name
            target.mkdir(parents=True, exist_ok=True)
            convert(str(saved_model), str(target), quantization_dtype_map=quantization)
            exported[name] = target
    return exported


def write_benchmark_data(
    images, labels, keras_predictions, output_dir: Path, limit: int = BENCHMARK_SAMPLES
) -> None:
    """Écrit un échantillon du jeu de test en binaire brut, lisible simplement depuis Node.

    images.bin : uint8 (N × 784) ; labels.bin et keras_top1.bin : uint8 (N).
    """
    import numpy as np

    output_dir.mkdir(parents=True, exist_ok=True)
    count = min(limit, len(labels))
    np.ascontiguousarray(images[:count], dtype=np.uint8).tofile(output_dir / "images.bin")
    np.asarray(labels[:count], dtype=np.uint8).tofile(output_dir / "labels.bin")
    np.asarray(keras_predictions[:count], dtype=np.uint8).tofile(output_dir / "keras_top1.bin")
    (output_dir / "meta.json").write_text(json.dumps({"count": count, "size": 28}), encoding="utf-8")


def directory_size(path: Path) -> int:
    return sum(file.stat().st_size for file in path.rglob("*") if file.is_file())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=MODEL_PATH)
    parser.add_argument("--output", type=Path, default=EXPORT_DIR)
    args = parser.parse_args()

    import tensorflow as tf

    model = tf.keras.models.load_model(args.model)
    exported = export_variants(model, args.output)

    labels_path = args.output / "labels.json"
    labels_path.write_text(
        json.dumps(build_labels(load_categories()), indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    for name, path in exported.items():
        print(f"{name:>8} : {directory_size(path) / 1024:7.0f} Ko  ({path})")
    print(f"  labels : {labels_path}")

    # Échantillon de test + prédictions Keras, pour le benchmark TF.js (ml/benchmark/).
    import numpy as np

    from train import to_model_input

    with np.load(DATA_PATH) as data:
        x_test, y_test = data["X_test"][:BENCHMARK_SAMPLES], data["y_test"][:BENCHMARK_SAMPLES]
    keras_top1 = model.predict(to_model_input(x_test), batch_size=1024, verbose=0).argmax(axis=1)
    write_benchmark_data(x_test, y_test, keras_top1, BENCHMARK_DIR)
    print(f"benchmark : {BENCHMARK_DIR}")


if __name__ == "__main__":
    main()
