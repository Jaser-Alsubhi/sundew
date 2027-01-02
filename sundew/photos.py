"""How well photos and scans are read: sixteen made-up documents, from a clean page to a rough phone photo, against the words that are on them.

Run it by hand. Every reading is kept, so at the daily limit it stops and the next run carries on."""
import difflib
import json
import sys
import time

from sundew import llm
from sundew.evaluate import SAVED
from sundew.search import DATA
from sundew.text import normalise

PHOTOS = DATA / "photos"
OUT = DATA / "photos.json"
KINDS = {"clean.jpg": "image/jpeg", "phone.jpg": "image/jpeg", "rough.jpg": "image/jpeg", "scan.pdf": "application/pdf"}


def words(text: str) -> list[str]:
    return [w for w in (part.strip(".,;:!?()\"'،؛؟-") for part in normalise(text).split()) if w]


def share(truth: str, read: str) -> float:
    """The share of the words on the page that were read, in their order."""
    right = words(truth)
    found = difflib.SequenceMatcher(None, right, words(read), autojunk=False).get_matching_blocks()
    return sum(block.size for block in found) / len(right) if right else 0.0


def main() -> int:
    kept = SAVED.parent / "photos.json"
    seen = json.loads(kept.read_text(encoding="utf-8")) if kept.exists() else {}
    names = sorted(p.stem for p in PHOTOS.glob("*.txt"))
    try:
        for name in names:
            for kind, mime in KINDS.items():
                file = f"{name}-{kind}"
                if file not in seen:
                    seen[file] = llm.read((PHOTOS / file).read_bytes(), mime)
                    kept.parent.mkdir(exist_ok=True)
                    kept.write_text(json.dumps(seen, ensure_ascii=False), encoding="utf-8")
    except llm.Busy:
        print("stopped early: the day's calls are used up. Run again to carry on.")
        return 4
    scores = {file: round(share((PHOTOS / f"{file.rsplit('-', 1)[0]}.txt").read_text(encoding="utf-8"), read), 3) for file, read in seen.items()}
    OUT.write_text(json.dumps({"date": time.strftime("%Y-%m-%d"), "words read": scores}, indent=1) + "\n", encoding="utf-8")
    for file, score in sorted(scores.items()):
        print(f"{file:20} {score:.1%}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
