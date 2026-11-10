"""Télécharge les fichiers Quick, Draw! (numpy bitmap) des catégories retenues.

Le script est idempotent : un fichier déjà présent n'est pas retéléchargé.

Usage : python ml/src/download_data.py
"""

from __future__ import annotations

import argparse
import shutil
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import urlopen

from preprocessing import CATEGORIES_PATH, RAW_DIR, load_categories

BASE_URL = "https://storage.googleapis.com/quickdraw_dataset/full/numpy_bitmap"
CHUNK_SIZE = 1024 * 1024
TIMEOUT_SECONDS = 60


class CategoryNotFoundError(Exception):
    pass


def category_url(name: str) -> str:
    return f"{BASE_URL}/{quote(name)}.npy"


def download_category(name: str, raw_dir: Path) -> bool:
    """Télécharge une catégorie ; renvoie False si le fichier existait déjà."""
    destination = raw_dir / f"{name}.npy"
    if destination.exists():
        return False

    # Le fichier final n'apparaît qu'une fois complet : une coupure réseau
    # ne peut pas laisser un .npy tronqué que le script croirait valide.
    partial = raw_dir / f"{name}.npy.part"
    try:
        with urlopen(category_url(name), timeout=TIMEOUT_SECONDS) as response:
            expected_size = response.headers.get("Content-Length")
            with partial.open("wb") as output:
                shutil.copyfileobj(response, output, CHUNK_SIZE)
    except HTTPError as error:
        partial.unlink(missing_ok=True)
        if error.code == 404:
            raise CategoryNotFoundError(f"Catégorie inconnue : {name!r}") from error
        raise

    actual_size = partial.stat().st_size
    if expected_size is not None and actual_size != int(expected_size):
        partial.unlink()
        raise OSError(f"{name} : {actual_size} octets reçus sur {expected_size}")

    partial.replace(destination)
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--categories", type=Path, default=CATEGORIES_PATH)
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()

    categories = load_categories(args.categories)
    args.raw_dir.mkdir(parents=True, exist_ok=True)

    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures = {
            executor.submit(download_category, category.name, args.raw_dir): category.name
            for category in categories
        }
        for done, future in enumerate(as_completed(futures), start=1):
            try:
                downloaded = future.result()
            except CategoryNotFoundError as error:
                for pending in futures:
                    pending.cancel()
                raise SystemExit(str(error)) from error
            status = "téléchargé" if downloaded else "déjà présent"
            print(f"[{done}/{len(futures)}] {futures[future]} : {status}", flush=True)


if __name__ == "__main__":
    main()
