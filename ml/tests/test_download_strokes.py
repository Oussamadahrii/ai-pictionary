import json

import numpy as np

from download_strokes import TEST, TRAIN, UNUSED, VAL, parse_drawings, split_membership, strokes_url
from preprocessing import PER_CLASS, RATIOS, SEED, split_class


def line(key: str) -> bytes:
    record = {"word": "cat", "key_id": key, "recognized": True, "drawing": [[[0, 10], [0, 5]]]}
    return json.dumps(record).encode() + b"\n"


def test_strokes_url_encodes_spaces():
    assert strokes_url("light bulb").endswith("/simplified/light%20bulb.ndjson")


def test_parse_drawings_ignores_the_truncated_last_line():
    data = line("1") + line("2") + b'{"word": "cat", "key_id": "3", "draw'

    drawings = parse_drawings(data, limit=10)

    assert [d["key_id"] for d in drawings] == ["1", "2"]


def test_parse_drawings_keeps_only_id_and_strokes_up_to_the_limit():
    drawings = parse_drawings(line("1") + line("2") + line("3"), limit=2)

    assert drawings == [
        {"key_id": "1", "drawing": [[[0, 10], [0, 5]]]},
        {"key_id": "2", "drawing": [[[0, 10], [0, 5]]]},
    ]


def test_split_membership_replays_the_dataset_split():
    n_available, count, label = 20_000, 3_000, 7
    train, val, test = split_class(n_available, PER_CLASS, RATIOS, np.random.default_rng([SEED, label]))

    membership = split_membership(n_available, count, label)

    expected = np.full(count, UNUSED)
    for split, indices in ((TRAIN, train), (VAL, val), (TEST, test)):
        expected[indices[indices < count]] = split
    np.testing.assert_array_equal(membership, expected)
    assert set(membership) == {TRAIN, VAL, TEST, UNUSED}
