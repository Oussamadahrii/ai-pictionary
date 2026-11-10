"""Évalue le modèle entraîné sur le jeu de test et produit les figures du README.

Usage : python ml/src/evaluate.py
Sorties dans ml/reports/ : metrics.json, learning_curves.png, confusion_matrix.png,
most_confused.png.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import NamedTuple, Sequence

import matplotlib

matplotlib.use("Agg")  # rendu sans fenêtre, pour les scripts et la CI
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

from preprocessing import load_categories  # noqa: E402

ML_DIR = Path(__file__).resolve().parents[1]
DATA_PATH = ML_DIR / "data" / "processed" / "quickdraw_50.npz"
MODEL_PATH = ML_DIR / "models" / "quickdraw_cnn.keras"
REPORTS_DIR = ML_DIR / "reports"
HISTORY_PATH = REPORTS_DIR / "history.json"


class ConfusedPair(NamedTuple):
    true: str
    predicted: str
    rate: float  # part des dessins de `true` classés en `predicted`


# --- Calculs (fonctions pures, testées) -------------------------------------------------------


def top_k_accuracy(probabilities: np.ndarray, labels: np.ndarray, k: int) -> float:
    """Part des exemples dont le vrai label figure parmi les `k` classes les plus probables."""
    top_k = np.argsort(probabilities, axis=1)[:, -k:]
    return float(np.mean(np.any(top_k == labels[:, None], axis=1)))


def confusion_matrix(y_true: np.ndarray, y_pred: np.ndarray, n_classes: int) -> np.ndarray:
    """Matrice (n_classes, n_classes) : ligne = vraie classe, colonne = classe prédite."""
    matrix = np.zeros((n_classes, n_classes), dtype=np.int64)
    np.add.at(matrix, (y_true, y_pred), 1)
    return matrix


def normalize_rows(matrix: np.ndarray) -> np.ndarray:
    """Convertit chaque ligne en proportions (une ligne vide reste à zéro)."""
    totals = matrix.sum(axis=1, keepdims=True)
    return np.divide(matrix, totals, out=np.zeros(matrix.shape), where=totals > 0)


def per_class_accuracy(matrix: np.ndarray) -> np.ndarray:
    return np.diag(normalize_rows(matrix))


def most_confused_pairs(
    matrix: np.ndarray, names: Sequence[str], n: int = 10
) -> list[ConfusedPair]:
    """Les `n` erreurs les plus fréquentes (vraie classe → classe prédite), hors diagonale."""
    rates = normalize_rows(matrix)
    np.fill_diagonal(rates, 0.0)
    flat = np.argsort(rates, axis=None)[::-1][:n]
    pairs = [np.unravel_index(index, rates.shape) for index in flat]
    return [ConfusedPair(names[i], names[j], float(rates[i, j])) for i, j in pairs if rates[i, j] > 0]


# --- Figures ---------------------------------------------------------------------------------


def plot_learning_curves(history: dict[str, list[float]], path: Path) -> None:
    epochs = np.arange(1, len(history["loss"]) + 1)
    fig, axes = plt.subplots(1, 3, figsize=(15, 4))
    panels = [("loss", "Perte"), ("accuracy", "Accuracy top-1"), ("top3_accuracy", "Accuracy top-3")]
    for ax, (metric, title) in zip(axes, panels):
        ax.plot(epochs, history[metric], label="entraînement")
        ax.plot(epochs, history[f"val_{metric}"], label="validation")
        ax.set_title(title)
        ax.set_xlabel("epoch")
        ax.grid(alpha=0.3)
        ax.legend()
    fig.tight_layout()
    fig.savefig(path, dpi=120)
    plt.close(fig)


def plot_confusion_matrix(matrix: np.ndarray, names: Sequence[str], path: Path) -> None:
    rates = normalize_rows(matrix)
    fig, ax = plt.subplots(figsize=(14, 12))
    image = ax.imshow(rates, cmap="Blues", vmin=0, vmax=1)
    ax.set_xticks(range(len(names)), names, rotation=90, fontsize=8)
    ax.set_yticks(range(len(names)), names, fontsize=8)
    ax.set_xlabel("classe prédite")
    ax.set_ylabel("vraie classe")
    ax.set_title("Matrice de confusion (proportions par vraie classe)")
    fig.colorbar(image, ax=ax, fraction=0.046, pad=0.04)
    fig.tight_layout()
    fig.savefig(path, dpi=120)
    plt.close(fig)


def plot_most_confused(pairs: Sequence[ConfusedPair], path: Path) -> None:
    labels = [f"{pair.true} → {pair.predicted}" for pair in pairs][::-1]
    rates = [pair.rate * 100 for pair in pairs][::-1]
    fig, ax = plt.subplots(figsize=(8, 0.45 * len(pairs) + 1))
    ax.barh(labels, rates, color="#e4572e")
    ax.set_xlabel("% des dessins de la vraie classe")
    ax.set_title("Confusions les plus fréquentes")
    ax.grid(axis="x", alpha=0.3)
    fig.tight_layout()
    fig.savefig(path, dpi=120)
    plt.close(fig)


# --- Script ----------------------------------------------------------------------------------


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=DATA_PATH)
    parser.add_argument("--model", type=Path, default=MODEL_PATH)
    parser.add_argument("--history", type=Path, default=HISTORY_PATH)
    parser.add_argument("--reports", type=Path, default=REPORTS_DIR)
    args = parser.parse_args()

    import tensorflow as tf  # import tardif : les fonctions ci-dessus n'en ont pas besoin

    from train import to_model_input

    with np.load(args.data) as data:
        x_test, y_test = data["X_test"], data["y_test"]
    names = [category.french for category in load_categories()]

    model = tf.keras.models.load_model(args.model)
    probabilities = model.predict(to_model_input(x_test), batch_size=1024, verbose=0)
    predictions = probabilities.argmax(axis=1)
    matrix = confusion_matrix(y_test, predictions, len(names))
    accuracies = per_class_accuracy(matrix)
    order = np.argsort(accuracies)
    pairs = most_confused_pairs(matrix, names, n=10)

    metrics = {
        "test_size": int(len(y_test)),
        "top1_accuracy": top_k_accuracy(probabilities, y_test, 1),
        "top3_accuracy": top_k_accuracy(probabilities, y_test, 3),
        "parameters": int(model.count_params()),
        "worst_classes": {names[i]: float(accuracies[i]) for i in order[:5]},
        "best_classes": {names[i]: float(accuracies[i]) for i in order[::-1][:5]},
        "most_confused": [pair._asdict() for pair in pairs],
    }
    args.reports.mkdir(parents=True, exist_ok=True)
    (args.reports / "metrics.json").write_text(
        json.dumps(metrics, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    history = json.loads(args.history.read_text(encoding="utf-8"))
    plot_learning_curves(history, args.reports / "learning_curves.png")
    plot_confusion_matrix(matrix, names, args.reports / "confusion_matrix.png")
    plot_most_confused(pairs, args.reports / "most_confused.png")

    print(f"Top-1 : {metrics['top1_accuracy']:.2%} — Top-3 : {metrics['top3_accuracy']:.2%}")


if __name__ == "__main__":
    main()
