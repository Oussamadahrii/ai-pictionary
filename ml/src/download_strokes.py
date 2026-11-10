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

from preprocessing import CATEGORIES_PATH, load_categories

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


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--categories", type=Path, default=CATEGORIES_PATH)
    parser.add_argument("--output", type=Path, default=STROKES_DIR)
    parser.add_argument("--per-class", type=int, default=PER_CLASS)
    args = parser.parse_args()

    names = [category.name for category in load_categories(args.categories)]
    args.output.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=8) as executor:
        results = list(
            executor.map(lambda name: download_strokes(name, args.output, args.per_class), names)
        )
    print(f"{sum(results)} téléchargées, {len(results) - sum(results)} déjà présentes ({args.output})")


if __name__ == "__main__":
    main()
