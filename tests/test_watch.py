import httpx

from sundew.corpus import DATA
from sundew.watch import changes


def test_only_real_changes_are_reported():
    def same(url, **_):
        return httpx.Response(200, content=(DATA / "raw" / url.split("/")[-1]).read_bytes(), request=httpx.Request("GET", url))
    assert changes(same) == []
    assert "has changed" in changes(lambda url, **_: httpx.Response(200, content=b"%PDF new", request=httpx.Request("GET", url)))[0]
    assert "could not be reached" in changes(lambda url, **_: httpx.Response(500, request=httpx.Request("GET", url)))[0]
