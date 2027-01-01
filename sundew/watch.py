"""Has an official document changed? Runs every week and prints what a person should look at.

    python -m sundew.watch        exit code 1 when something changed
"""
import hashlib
import json
import sys

import httpx

from sundew.corpus import DATA


def changes(get=httpx.get) -> list[str]:
    out = []
    for source in json.loads((DATA / "sources.json").read_text(encoding="utf-8")):
        known = hashlib.sha256((DATA / "raw" / source["file"]).read_bytes()).hexdigest()
        try:
            reply = get(source["url"], follow_redirects=True, timeout=90)
            reply.raise_for_status()
        except httpx.HTTPError as error:
            # SDAIA turns away some foreign servers. That is not news about the law, so it is printed and nothing more.
            print(f"::warning::{source['title']} could not be reached ({type(error).__name__}), so it was not checked")
            continue
        if not reply.content.startswith(b"%PDF"):
            out.append(f"{source['title']}: the address no longer gives a PDF. {source['url']}")
        elif hashlib.sha256(reply.content).hexdigest() != known:
            out.append(f"{source['title']}: the file has changed. Compare it, load it, and run the tests again. {source['url']}")
    return out


if __name__ == "__main__":
    found = changes()
    print("\n".join(f"- {line}" for line in found) or "Nothing has changed.")
    sys.exit(bool(found))
