"""Architecture du CNN qui reconnaît les dessins Quick, Draw!."""

from __future__ import annotations

from typing import Sequence

import tensorflow as tf

IMAGE_SIZE = 28
N_CLASSES = 50
FILTERS = (32, 64, 128)
DROPOUT = 0.3
# Keras utilise 0.99 par défaut : les moyennes glissantes de la BatchNorm convergent alors trop
# lentement et faussent l'inférence en début d'entraînement. 0.9 = valeur par défaut de PyTorch.
BN_MOMENTUM = 0.9


def conv_block(x: tf.Tensor, filters: int, name: str) -> tf.Tensor:
    """Deux convolutions 3×3 (Conv → BatchNorm → ReLU), puis un MaxPooling 2×2.

    La convolution n'a pas de biais : la BatchNorm qui suit en apporte déjà un.
    """
    for i in (1, 2):
        x = tf.keras.layers.Conv2D(
            filters, 3, padding="same", use_bias=False, name=f"{name}_conv{i}"
        )(x)
        x = tf.keras.layers.BatchNormalization(momentum=BN_MOMENTUM, name=f"{name}_bn{i}")(x)
        x = tf.keras.layers.ReLU(name=f"{name}_relu{i}")(x)
    return tf.keras.layers.MaxPooling2D(2, name=f"{name}_pool")(x)


def build_model(
    n_classes: int = N_CLASSES,
    filters: Sequence[int] = FILTERS,
    dropout: float = DROPOUT,
) -> tf.keras.Model:
    """Construit le CNN : 3 blocs convolutifs, GlobalAveragePooling, Dropout, Dense softmax.

    Entrée : images (28, 28, 1) en float32 dans [0, 1], trait blanc sur fond noir.
    Sortie : probabilités des `n_classes` catégories.

    Le modèle ne contient ni normalisation ni augmentation : il reste simple à convertir
    pour TensorFlow.js, et l'application fait elle-même la mise à l'échelle dans [0, 1].
    """
    inputs = tf.keras.Input(shape=(IMAGE_SIZE, IMAGE_SIZE, 1), name="drawing")
    x = inputs
    for index, n_filters in enumerate(filters, start=1):
        x = conv_block(x, n_filters, name=f"block{index}")
    # Le GlobalAveragePooling remplace un Flatten + Dense : beaucoup moins de paramètres,
    # donc un modèle plus léger à charger dans le navigateur.
    x = tf.keras.layers.GlobalAveragePooling2D(name="gap")(x)
    x = tf.keras.layers.Dropout(dropout, name="dropout")(x)
    outputs = tf.keras.layers.Dense(n_classes, activation="softmax", name="probabilities")(x)
    return tf.keras.Model(inputs, outputs, name="quickdraw_cnn")
