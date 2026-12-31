import httpx

from loophole.fetch import fetch


def test_saves_pdfs_and_skips_anything_else(tmp_path):
    def get(url, **_):
        body = b"<html>blocked</html>" if "Implementing" in url else b"%PDF-1.7 test"
        return httpx.Response(200, content=body, request=httpx.Request("GET", url))

    assert sorted(fetch(tmp_path, get)) == ["law", "transfer"]
    assert not (tmp_path / "ImplementingRegulation.pdf").exists()
