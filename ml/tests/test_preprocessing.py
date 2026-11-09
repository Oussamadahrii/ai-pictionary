import numpy as np
import pytest

from preprocessing import (
    build_splits,
    normalize,
    parse_categories,
    reshape_images,
    split_counts,
)

N_CLASSES = 3
AVAILABLE = 500
PER_CLASS = 100


def make_class(label: int, n_images: int) -> np.ndarray:
    """Crée des images uniques dont les premiers pixels encodent la classe et l'indice."""
    images = np.zeros((n_images, 784), dtype=np.uint8)
    images[:, 0] = label
    images[:, 1] = np.arange(n_images) // 256
    images[:, 2] = np.arange(n_images) % 256
    return images


@pytest.fixture
def class_images() -> list[np.ndarray]:
    return [make_class(label, AVAILABLE) for label in range(N_CLASSES)]


def test_parse_categories_reads_fields_and_skips_blank_lines():
    categories = parse_categories("apple;pomme;une\n\nlight bulb;ampoule;une\n")

    assert [category.name for category in categories] == ["apple", "light bulb"]
    assert categories[0].french == "pomme"
    assert categories[0].article == "une"


@pytest.mark.parametrize("text", ["apple;pomme", "apple;;une", "a;b;c;d"])
def test_parse_categories_rejects_malformed_lines(text):
    with pytest.raises(ValueError):
        parse_categories(text)


def test_parse_categories_rejects_duplicates():
    with pytest.raises(ValueError):
        parse_categories("apple;pomme;une\napple;pomme;une")


def test_reshape_images_returns_28x28_uint8():
    images = reshape_images(np.zeros((4, 784), dtype=np.uint8))

    assert images.shape == (4, 28, 28)
    assert images.dtype == np.uint8


def test_reshape_images_rejects_wrong_shape():
    with pytest.raises(ValueError):
        reshape_images(np.zeros((4, 100), dtype=np.uint8))


def test_normalize_maps_to_unit_interval():
    result = normalize(np.array([0, 51, 255], dtype=np.uint8))

    assert result.dtype == np.float32
    assert result == pytest.approx([0.0, 0.2, 1.0])


def test_split_counts_always_sum_to_total():
    assert split_counts(10_000) == (8_000, 1_000, 1_000)
    assert sum(split_counts(1_003, (0.8, 0.1, 0.1))) == 1_003


def test_split_counts_rejects_invalid_ratios():
    with pytest.raises(ValueError):
        split_counts(100, (0.5, 0.1, 0.1))


def test_build_splits_has_expected_sizes_and_shapes(class_images):
    splits = build_splits(class_images, per_class=PER_CLASS, seed=1)

    assert len(splits.train.labels) == 80 * N_CLASSES
    assert len(splits.val.labels) == 10 * N_CLASSES
    assert len(splits.test.labels) == 10 * N_CLASSES
    assert splits.train.images.shape[1:] == (28, 28)


def test_build_splits_is_stratified(class_images):
    splits = build_splits(class_images, per_class=PER_CLASS, seed=1)

    assert np.bincount(splits.train.labels).tolist() == [80] * N_CLASSES
    assert np.bincount(splits.val.labels).tolist() == [10] * N_CLASSES
    assert np.bincount(splits.test.labels).tolist() == [10] * N_CLASSES


def test_build_splits_keeps_images_aligned_with_labels(class_images):
    splits = build_splits(class_images, per_class=PER_CLASS, seed=1)

    for split in splits:
        assert np.array_equal(split.images[:, 0, 0], split.labels)


def test_build_splits_has_no_leakage_between_splits(class_images):
    splits = build_splits(class_images, per_class=PER_CLASS, seed=1)
    train, val, test = ({image.tobytes() for image in split.images} for split in splits)

    assert len(train) == 80 * N_CLASSES
    assert train.isdisjoint(val)
    assert train.isdisjoint(test)
    assert val.isdisjoint(test)


def test_build_splits_is_reproducible(class_images):
    first = build_splits(class_images, per_class=PER_CLASS, seed=7)
    second = build_splits(class_images, per_class=PER_CLASS, seed=7)

    for left, right in zip(first, second):
        assert np.array_equal(left.images, right.images)
        assert np.array_equal(left.labels, right.labels)


def test_build_splits_changes_with_seed(class_images):
    first = build_splits(class_images, per_class=PER_CLASS, seed=1)
    second = build_splits(class_images, per_class=PER_CLASS, seed=2)

    assert not np.array_equal(first.train.images, second.train.images)


def test_build_splits_shuffles_classes(class_images):
    splits = build_splits(class_images, per_class=PER_CLASS, seed=1)

    assert not np.array_equal(splits.train.labels, np.sort(splits.train.labels))


def test_build_splits_rejects_too_small_class():
    with pytest.raises(ValueError):
        build_splits([make_class(0, 10)], per_class=PER_CLASS)
