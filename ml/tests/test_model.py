import numpy as np

from model import IMAGE_SIZE, N_CLASSES, build_model


def test_model_maps_a_batch_of_drawings_to_class_probabilities():
    model = build_model()
    batch = np.random.default_rng(0).random((4, IMAGE_SIZE, IMAGE_SIZE, 1), dtype=np.float32)

    probabilities = model(batch, training=False).numpy()

    assert probabilities.shape == (4, N_CLASSES)
    np.testing.assert_allclose(probabilities.sum(axis=1), 1.0, rtol=1e-5)
    assert (probabilities >= 0).all()


def test_model_respects_the_requested_number_of_classes():
    model = build_model(n_classes=7, filters=(8, 8, 8))

    assert model.output_shape == (None, 7)


def test_model_stays_small_enough_for_the_browser():
    # Moins de 500 000 paramètres : environ 2 Mo en float32, 0,5 Mo quantifié en uint8.
    assert build_model().count_params() < 500_000
