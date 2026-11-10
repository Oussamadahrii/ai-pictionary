import io
from urllib.error import HTTPError

import pytest

import download_data
from download_data import CategoryNotFoundError, category_url, download_category


class FakeResponse(io.BytesIO):
    def __init__(self, content: bytes, content_length: int | None = None):
        super().__init__(content)
        length = len(content) if content_length is None else content_length
        self.headers = {"Content-Length": str(length)}


def serve(monkeypatch, response_factory):
    calls = []

    def fake_urlopen(url, timeout):
        calls.append(url)
        return response_factory(url)

    monkeypatch.setattr(download_data, "urlopen", fake_urlopen)
    return calls


def test_category_url_encodes_spaces():
    assert category_url("light bulb").endswith("/numpy_bitmap/light%20bulb.npy")


def test_download_writes_final_file_without_partial(tmp_path, monkeypatch):
    serve(monkeypatch, lambda url: FakeResponse(b"data"))

    assert download_category("cat", tmp_path) is True
    assert (tmp_path / "cat.npy").read_bytes() == b"data"
    assert not (tmp_path / "cat.npy.part").exists()


def test_download_skips_existing_file(tmp_path, monkeypatch):
    (tmp_path / "cat.npy").write_bytes(b"existing")
    calls = serve(monkeypatch, lambda url: FakeResponse(b"new"))

    assert download_category("cat", tmp_path) is False
    assert calls == []
    assert (tmp_path / "cat.npy").read_bytes() == b"existing"


def test_download_rejects_truncated_file(tmp_path, monkeypatch):
    serve(monkeypatch, lambda url: FakeResponse(b"data", content_length=100))

    with pytest.raises(OSError):
        download_category("cat", tmp_path)
    assert not (tmp_path / "cat.npy").exists()
    assert not (tmp_path / "cat.npy.part").exists()


def test_download_reports_unknown_category(tmp_path, monkeypatch):
    def not_found(url):
        raise HTTPError(url, 404, "Not Found", None, None)

    serve(monkeypatch, not_found)

    with pytest.raises(CategoryNotFoundError, match="licorne"):
        download_category("licorne", tmp_path)
