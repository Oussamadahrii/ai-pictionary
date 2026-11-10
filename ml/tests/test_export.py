import importlib.util
import json

import pytest

from export import build_labels, directory_size, export_variants
from model import build_model
from preprocessing import Category

# Vérifie la présence du paquet sans l'importer : son import a besoin de la parade de load_converter.
requires_tfjs = pytest.mark.skipif(
    importlib.util.find_spec("tensorflowjs") is None,
    reason="dépendances d'export absentes (voir requirements-export.txt)",
)


def test_build_labels_keeps_class_order_and_translations():
    categories = [Category("apple", "pomme", "une"), Category("light bulb", "ampoule", "une")]

    labels = build_labels(categories)

    assert labels == [
        {"index": 0, "id": "apple", "en": "apple", "fr": "pomme", "article": "une"},
        {"index": 1, "id": "light bulb", "en": "light bulb", "fr": "ampoule", "article": "une"},
    ]


@pytest.fixture(scope="module")
def exported(tmp_path_factory):
    model = build_model(n_classes=5, filters=(8, 16, 16))
    return export_variants(model, tmp_path_factory.mktemp("tfjs"))


@requires_tfjs
def test_every_variant_is_a_graph_model_with_the_expected_signature(exported):
    assert set(exported) == {"float32", "float16", "uint8"}
    for path in exported.values():
        model_json = json.loads((path / "model.json").read_text(encoding="utf-8"))
        signature = model_json["signature"]

        assert model_json["format"] == "graph-model"
        assert list(signature["inputs"]) == ["drawing"]
        assert list(signature["outputs"]) == ["probabilities"]
        assert any(path.glob("*.bin"))


@requires_tfjs
def test_quantization_shrinks_the_weights(exported):
    sizes = {name: directory_size(path) for name, path in exported.items()}

    assert sizes["uint8"] < sizes["float16"] < sizes["float32"]


@requires_tfjs
def test_weights_declare_their_quantization(exported):
    def quantization_dtypes(name):
        manifest = json.loads((exported[name] / "model.json").read_text(encoding="utf-8"))
        weights = [w for group in manifest["weightsManifest"] for w in group["weights"]]
        return {w.get("quantization", {}).get("dtype") for w in weights if w["dtype"] == "float32"}

    assert quantization_dtypes("float32") == {None}
    assert quantization_dtypes("float16") == {"float16"}
    assert quantization_dtypes("uint8") == {"uint8"}
