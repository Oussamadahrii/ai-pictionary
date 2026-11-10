"""Télécharge un échantillon de dessins Quick, Draw! au format vectoriel (traits).

Ces tracés servent à vérifier que le prétraitement de l'application (app/src/ml/preprocess.ts)
produit des images identiques à celles du dataset : on les rastérise avec le code de l'app, puis
on mesure l'accuracy du modèle dessus.

Seul le début de chaque fichier est lu (requête HTTP Range) : quelques centaines de Ko au lieu
de dizaines de Mo par catégorie. Le script est idempotent.

Usage : python ml/src/download_strokes.py [--per-class 200]
"""

from __future__ import annotations

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

import numpy as np

from preprocessing import (
    CATEGORIES_PATH,
    PER_CLASS as DATASET_PER_CLASS,
    RATIOS,
    RAW_DIR,
    SEED,
    load_categories,
    split_class,
)

ML_DIR = Path(__file__).resolve().parents[1]
STROKES_DIR = ML_DIR / "data" / "strokes"
BASE_URL = "https://storage.googleapis.com/quickdraw_dataset/full/simplified"
PER_CLASS = 200
# Un dessin simplifié pèse rarement plus de 2 Ko : 1 Mo laisse une large marge.
BYTES_PER_CLASS = 1024 * 1024
TIMEOUT_SECONDS = 60


def strokes_url(name: str) -> str:
    return f"{BASE_URL}/{quote(name)}.ndjson"


def parse_drawings(data: bytes, limit: int) -> list[dict]:
    """Garde les `limit` premiers dessins complets d'un début de fichier NDJSON.

    La dernière ligne est coupée par la requête Range : elle n'a pas de saut de ligne final et
    est ignorée. Seuls l'identifiant et les traits sont conservés.
    """
    complete = data[: data.rfind(b"\n") + 1].decode("utf-8").splitlines()
    drawings = []
    for line in complete[:limit]:
        record = json.loads(line)
        drawings.append({"key_id": record["key_id"], "drawing": record["drawing"]})
    return drawings


def download_strokes(name: str, output_dir: Path, per_class: int) -> bool:
    """Télécharge l'échantillon d'une catégorie ; renvoie False s'il existait déjà."""
    destination = output_dir / f"{name}.ndjson"
    if destination.exists():
        return False
    request = Request(strokes_url(name), headers={"Range": f"bytes=0-{BYTES_PER_CLASS - 1}"})
    with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
        drawings = parse_drawings(response.read(), per_class)
    if len(drawings) < per_class:
        raise OSError(f"{name} : {len(drawings)} dessins lus, {per_class} attendus")
    partial = destination.with_suffix(".part")
    partial.write_text("".join(json.dumps(d) + "\n" for d in drawings), encoding="utf-8")
    partial.replace(destination)
    return True


# Jeu dans lequel preprocessing.py a placé chaque dessin.
TRAIN, VAL, TEST, UNUSED = 0, 1, 2, 3


def split_membership(n_available: int, count: int, label: int, seed: int = SEED) -> np.ndarray:
    """Jeu (TRAIN, VAL, TEST ou UNUSED) des `count` premiers dessins d'une classe.

    Rejoue exactement le tirage de preprocessing.build_splits (même générateur par classe).
    """
    rng = np.random.default_rng([seed, label])
    membership = np.full(count, UNUSED, dtype=np.uint8)
    for split, indices in zip((TRAIN, VAL, TEST), split_class(n_available, DATASET_PER_CLASS, RATIOS, rng)):
        membership[indices[indices < count]] = split
    return membership


def export_references(names: list[str], raw_dir: Path, output_dir: Path, count: int) -> None:
    """Exporte, pour les `count` premiers dessins de chaque classe, l'image officielle 28×28 et
    son jeu d'appartenance.

    Les fichiers .npy et .ndjson de Quick, Draw! listent les dessins dans le même ordre :
    l'image i du .npy est le rendu officiel du tracé i. On peut donc comparer pixel par pixel
    le rendu de l'application au rendu de Google, et exclure les dessins vus à l'entraînement.

    references.bin : uint8 (classes × count × 784) ; splits.bin : uint8 (classes × count).
    """
    references, splits = [], []
    for label, name in enumerate(names):
        bitmaps = np.load(raw_dir / f"{name}.npy", mmap_mode="r")
        references.append(np.asarray(bitmaps[:count], dtype=np.uint8))
        splits.append(split_membership(len(bitmaps), count, label))
    np.stack(references).tofile(output_dir / "references.bin")
    np.stack(splits).tofile(output_dir / "splits.bin")
    meta = {"classes": names, "per_class": count, "size": 28, "splits": ["train", "val", "test", "unused"]}
    (output_dir / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--categories", type=Path, default=CATEGORIES_PATH)
    parser.add_argument("--output", type=Path, default=STROKES_DIR)
    parser.add_argument("--per-class", type=int, default=PER_CLASS)
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    args = parser.parse_args()

    names = [category.name for category in load_categories(args.categories)]
    args.output.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=8) as executor:
        results = list(
            executor.map(lambda name: download_strokes(name, args.output, args.per_class), names)
        )
    print(f"{sum(results)} téléchargées, {len(results) - sum(results)} déjà présentes ({args.output})")

    export_references(names, args.raw_dir, args.output, args.per_class)
    print(f"Images de référence et jeux d'appartenance : {args.output / 'meta.json'}")


if __name__ == "__main__":
    main()
