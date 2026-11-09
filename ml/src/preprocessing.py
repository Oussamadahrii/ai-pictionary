"""Construit le dataset d'entraînement à partir des fichiers Quick, Draw! bruts.

Usage : python ml/src/preprocessing.py
"""

from __future__ import annotations

import argparse
import math
from dataclasses import dataclass
from pathlib import Path
from typing import NamedTuple, Sequence

import numpy as np

ML_DIR = Path(__file__).resolve().parents[1]
CATEGORIES_PATH = ML_DIR / "categories.txt"
RAW_DIR = ML_DIR / "data" / "raw"
OUTPUT_PATH = ML_DIR / "data" / "processed" / "quickdraw_50.npz"

IMAGE_SIZE = 28
SEED = 42
PER_CLASS = 10_000
RATIOS = (0.8, 0.1, 0.1)


@dataclass(frozen=True)
class Category:
    name: str
    french: str
    article: str


class Split(NamedTuple):
    images: np.ndarray
    labels: np.ndarray


class DatasetSplits(NamedTuple):
    train: Split
    val: Split
    test: Split


def parse_categories(text: str) -> list[Category]:
    """Lit le format `nom_quickdraw;nom_français;article`, une catégorie par ligne."""
    categories = []
    for line_number, line in enumerate(text.splitlines(), start=1):
        if not line.strip():
            continue
        fields = [field.strip() for field in line.split(";")]
        if len(fields) != 3 or not all(fields):
            raise ValueError(f"Ligne {line_number} invalide : {line!r}")
        categories.append(Category(*fields))

    names = [category.name for category in categories]
    if len(set(names)) != len(names):
        raise ValueError("La liste contient des catégories en double.")
    return categories


def load_categories(path: Path = CATEGORIES_PATH) -> list[Category]:
    return parse_categories(path.read_text(encoding="utf-8"))


def reshape_images(flat_images: np.ndarray) -> np.ndarray:
    """Convertit des vecteurs (N, 784) en images uint8 (N, 28, 28)."""
    expected_pixels = IMAGE_SIZE * IMAGE_SIZE
    if flat_images.ndim != 2 or flat_images.shape[1] != expected_pixels:
        raise ValueError(f"Forme attendue (N, {expected_pixels}), reçu {flat_images.shape}")
    return np.array(flat_images, dtype=np.uint8).reshape(-1, IMAGE_SIZE, IMAGE_SIZE)


def normalize(images: np.ndarray) -> np.ndarray:
    """Ramène des pixels uint8 dans [0, 1]. L'app doit appliquer la même échelle."""
    return images.astype(np.float32) / 255.0


def split_counts(per_class: int, ratios: Sequence[float] = RATIOS) -> tuple[int, int, int]:
    if len(ratios) != 3 or not math.isclose(sum(ratios), 1.0):
        raise ValueError(f"Il faut trois ratios de somme 1, reçu {ratios}")
    n_train = round(per_class * ratios[0])
    n_val = round(per_class * ratios[1])
    return n_train, n_val, per_class - n_train - n_val


def split_class(
    n_available: int,
    per_class: int,
    ratios: Sequence[float],
    rng: np.random.Generator,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Tire `per_class` indices sans remise et les répartit entre les trois jeux."""
    if n_available < per_class:
        raise ValueError(f"{n_available} dessins disponibles pour {per_class} demandés")
    chosen = rng.choice(n_available, size=per_class, replace=False)
    n_train, n_val, _ = split_counts(per_class, ratios)
    return chosen[:n_train], chosen[n_train : n_train + n_val], chosen[n_train + n_val :]


def build_splits(
    class_images: Sequence[np.ndarray],
    per_class: int = PER_CLASS,
    ratios: Sequence[float] = RATIOS,
    seed: int = SEED,
) -> DatasetSplits:
    """Découpe chaque classe séparément, ce qui garantit des jeux stratifiés.

    `class_images` contient un tableau (N, 784) par classe ; l'indice de la
    classe devient son label. Chaque tableau peut être un memmap : seuls les
    dessins retenus sont lus.
    """
    per_split: tuple[list[Split], list[Split], list[Split]] = ([], [], [])
    for label, images in enumerate(class_images):
        # Un générateur par classe : le tirage d'une classe ne dépend pas des autres.
        rng = np.random.default_rng([seed, label])
        for bucket, indices in zip(per_split, split_class(len(images), per_class, ratios, rng)):
            # Les lectures triées sont bien plus rapides sur un memmap.
            selected = reshape_images(images[np.sort(indices)])
            bucket.append(Split(selected, np.full(len(selected), label, dtype=np.int64)))

    merged = []
    for split_index, bucket in enumerate(per_split):
        all_images = np.concatenate([part.images for part in bucket])
        all_labels = np.concatenate([part.labels for part in bucket])
        order = np.random.default_rng([seed, len(class_images), split_index]).permutation(
            len(all_labels)
        )
        merged.append(Split(all_images[order], all_labels[order]))
    return DatasetSplits(*merged)


def save_dataset(path: Path, splits: DatasetSplits, categories: Sequence[Category]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        path,
        X_train=splits.train.images,
        y_train=splits.train.labels,
        X_val=splits.val.images,
        y_val=splits.val.labels,
        X_test=splits.test.images,
        y_test=splits.test.labels,
        class_names=np.array([category.name for category in categories]),
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--categories", type=Path, default=CATEGORIES_PATH)
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH)
    parser.add_argument("--per-class", type=int, default=PER_CLASS)
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args()

    categories = load_categories(args.categories)
    class_images = [
        np.load(args.raw_dir / f"{category.name}.npy", mmap_mode="r") for category in categories
    ]
    splits = build_splits(class_images, per_class=args.per_class, seed=args.seed)
    save_dataset(args.output, splits, categories)
    print(
        f"{args.output} : {len(splits.train.labels)} train, "
        f"{len(splits.val.labels)} val, {len(splits.test.labels)} test"
    )


if __name__ == "__main__":
    main()
