"""Download the official documents listed in data/sources.json into data/raw."""
import hashlib
import json
from datetime import date

import httpx

from loophole.corpus import DATA


def fetch(folder=DATA / "raw", get=httpx.get) -> dict:
    """Returns what was saved. A failed or non-PDF download is reported and skipped."""
    folder.mkdir(parents=True, exist_ok=True)
    saved = {}
    for source in json.loads((DATA / "sources.json").read_text(encoding="utf-8")):
        try:
            reply = get(source["url"], follow_redirects=True, timeout=120)
            reply.raise_for_status()
        except httpx.HTTPError as error:
            print(f"{source['id']}: not downloaded ({type(error).__name__})")
            continue
        if not reply.content.startswith(b"%PDF"):
            print(f"{source['id']}: not a PDF, skipped")
            continue
        (folder / source["file"]).write_bytes(reply.content)
        saved[source["id"]] = {"sha256": hashlib.sha256(reply.content).hexdigest(),
                               "downloaded": date.today().isoformat()}
    (folder / "versions.json").write_text(json.dumps(saved, indent=2), encoding="utf-8")
    return saved


if __name__ == "__main__":
    print(f"saved {len(fetch())} documents")
