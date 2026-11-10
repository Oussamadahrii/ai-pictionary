import numpy as np
import pytest
import tensorflow as tf

from model import build_model
from train import build_augmenter, compile_model, make_dataset, to_model_input

N_IMAGES = 40
N_CLASSES = 4


@pytest.fixture
def drawings() -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(0)
    images = rng.integers(0, 256, size=(N_IMAGES, 28, 28), dtype=np.uint8)
    labels = rng.integers(0, N_CLASSES, size=N_IMAGES).astype(np.int64)
    return images, labels


def test_to_model_input_adds_a_channel_and_scales_to_unit_range():
    images = np.array([[[0, 255], [51, 102]]], dtype=np.uint8)

    result = to_model_input(images).numpy()

    assert result.shape == (1, 2, 2, 1)
    assert result.dtype == np.float32
    np.testing.assert_allclose(result[0, :, :, 0], [[0.0, 1.0], [0.2, 0.4]])


def test_augmenter_keeps_shape_and_range():
    batch = tf.random.uniform((8, 28, 28, 1), seed=1)

    augmented = build_augmenter()(batch, training=True).numpy()

    assert augmented.shape == (8, 28, 28, 1)
    assert augmented.min() >= 0.0
    assert augmented.max() <= 1.0 + 1e-6


def test_augmenter_fills_with_black_background():
    # Un dessin entièrement noir doit rester noir : le remplissage ne crée pas de trait.
    blank = tf.zeros((4, 28, 28, 1))

    augmented = build_augmenter()(blank, training=True).numpy()

    assert np.all(augmented == 0.0)


def test_augmenter_is_identity_at_inference():
    batch = tf.random.uniform((2, 28, 28, 1), seed=2)

    np.testing.assert_array_equal(build_augmenter()(batch, training=False).numpy(), batch.numpy())


def test_validation_dataset_keeps_order_and_scales_images(drawings):
    images, labels = drawings

    batches = list(make_dataset(images, labels, batch_size=16))
    x = np.concatenate([batch[0].numpy() for batch in batches])
    y = np.concatenate([batch[1].numpy() for batch in batches])

    assert [len(batch[1]) for batch in batches] == [16, 16, 8]
    np.testing.assert_array_equal(y, labels)
    np.testing.assert_allclose(x[..., 0], images / 255.0, rtol=1e-6)


def test_training_dataset_yields_augmented_batches_in_unit_range(drawings):
    images, labels = drawings

    x, y = next(iter(make_dataset(images, labels, batch_size=16, training=True)))

    assert x.shape == (16, 28, 28, 1)
    assert 0.0 <= float(tf.reduce_min(x)) and float(tf.reduce_max(x)) <= 1.0
    assert set(y.numpy()) <= set(range(N_CLASSES))


def test_one_epoch_of_training_runs_end_to_end(drawings):
    images, labels = drawings
    model = build_model(n_classes=N_CLASSES, filters=(8, 8, 8))
    compile_model(model)

    history = model.fit(make_dataset(images, labels, batch_size=16, training=True), epochs=1, verbose=0)

    assert {"loss", "accuracy", "top3_accuracy"} <= set(history.history)
    assert np.isfinite(history.history["loss"][0])
