import json

from download_strokes import parse_drawings, strokes_url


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
