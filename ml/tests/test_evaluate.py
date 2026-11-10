import numpy as np
import pytest

from evaluate import (
    confusion_matrix,
    most_confused_pairs,
    normalize_rows,
    per_class_accuracy,
    plot_confusion_matrix,
    plot_learning_curves,
    plot_most_confused,
    top_k_accuracy,
)

PROBABILITIES = np.array(
    [
        [0.7, 0.2, 0.1],  # label 0 : top-1
        [0.5, 0.3, 0.2],  # label 1 : 2e choix
        [0.6, 0.3, 0.1],  # label 2 : 3e choix
        [0.1, 0.1, 0.8],  # label 2 : top-1
    ]
)
LABELS = np.array([0, 1, 2, 2])


@pytest.mark.parametrize("k, expected", [(1, 0.5), (2, 0.75), (3, 1.0)])
def test_top_k_accuracy_counts_labels_among_the_k_best_classes(k, expected):
    assert top_k_accuracy(PROBABILITIES, LABELS, k) == pytest.approx(expected)


def test_confusion_matrix_puts_true_classes_on_rows():
    matrix = confusion_matrix(np.array([0, 0, 1, 2, 2]), np.array([0, 1, 1, 2, 0]), n_classes=3)

    np.testing.assert_array_equal(matrix, [[1, 1, 0], [0, 1, 0], [1, 0, 1]])


def test_normalize_rows_handles_empty_classes():
    rates = normalize_rows(np.array([[3, 1], [0, 0]]))

    np.testing.assert_allclose(rates, [[0.75, 0.25], [0.0, 0.0]])


def test_per_class_accuracy_reads_the_diagonal():
    np.testing.assert_allclose(per_class_accuracy(np.array([[3, 1], [2, 2]])), [0.75, 0.5])


def test_most_confused_pairs_ranks_off_diagonal_errors():
    matrix = np.array([[8, 2, 0], [0, 10, 0], [5, 0, 5]])

    pairs = most_confused_pairs(matrix, ["chat", "chien", "lion"], n=5)

    assert [(pair.true, pair.predicted) for pair in pairs] == [("lion", "chat"), ("chat", "chien")]
    assert pairs[0].rate == pytest.approx(0.5)


def test_figures_are_written(tmp_path):
    metrics = ("loss", "accuracy", "top3_accuracy")
    history = {name: [0.5, 0.6] for metric in metrics for name in (metric, f"val_{metric}")}
    matrix = np.array([[8, 2], [1, 9]])

    plot_learning_curves(history, tmp_path / "curves.png")
    plot_confusion_matrix(matrix, ["chat", "lion"], tmp_path / "cm.png")
    plot_most_confused(most_confused_pairs(matrix, ["chat", "lion"]), tmp_path / "pairs.png")

    assert all((tmp_path / name).stat().st_size > 0 for name in ("curves.png", "cm.png", "pairs.png"))
