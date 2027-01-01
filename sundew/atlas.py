"""The map of Saudi law: which law names which, and where each one sits on the page.

Run `python -m sundew.atlas` after the library changes. The result is saved, so no visitor waits for it."""
import json
import re
from collections import Counter

import numpy as np

from sundew import library
from sundew.text import normalise

FILE = library.FILE.parent / "map.json"


def links(laws: list[dict]) -> Counter:
    """How often one law names another by its full title. The longest title wins, so «نظام العمل» is not found inside a longer name."""
    names = {normalise(law["title"]): law["id"] for law in laws}
    finder = re.compile("|".join(re.escape(n) for n in sorted((n for n in names if 9 <= len(n) <= 90), key=len, reverse=True)))
    found = Counter()
    for law in laws:
        for article in law["articles"]:
            said = normalise(" ".join([article["text"], *article.get("changes", [])]))
            for name in finder.findall(said):
                if names[name] != law["id"]:
                    found[law["id"], names[name]] += 1
    return found


def layout(groups: list[list[int]], pairs: np.ndarray, size: np.ndarray, rounds: int = 500) -> np.ndarray:
    """Each field gathers round its own centre, linked laws pull together, and no two circles overlap."""
    rng = np.random.default_rng(7)
    n, home = len(size), np.zeros((len(size), 2))
    for k, g in enumerate(groups):
        # a sunflower spiral spreads the fields evenly, the largest in the middle
        angle, far = k * 2.39996, 165 * np.sqrt(k)
        home[g] = [far * np.cos(angle) * 1.35, far * np.sin(angle) * .85]
    at = home + rng.normal(0, 30, (n, 2))
    for r in range(rounds):
        step = (home - at) * .03
        if len(pairs):
            pull = (at[pairs[:, 1]] - at[pairs[:, 0]]) * .0009
            np.add.at(step, pairs[:, 0], pull)
            np.add.at(step, pairs[:, 1], -pull)
        at = at + step
        gap = at[:, None] - at[None]
        far = np.hypot(gap[..., 0], gap[..., 1]) + 1e-6
        need = size[:, None] + size[None] + 3
        push = np.where(far < need, (need - far) / far * .5, 0)
        np.fill_diagonal(push, 0)
        at = at + (gap * push[..., None]).sum(1).clip(-25, 25)
    return at


def build() -> dict:
    laws = library.load().laws
    found, place = links(laws), {law["id"]: i for i, law in enumerate(laws)}
    fields = library.industries(library.load())
    owner = {}
    for field in fields:
        for law in field["laws"]:
            owner.setdefault(law["id"], field["id"])
    order = [f["id"] for f in sorted(fields, key=lambda f: -sum(o == f["id"] for o in owner.values()))]
    groups = [[i for i, law in enumerate(laws) if owner.get(law["id"]) == f] for f in order] + [[i for i, law in enumerate(laws) if law["id"] not in owner]]
    cited = Counter(b for _, b in found)
    size = np.array([5 + 2.6 * np.sqrt(cited[law["id"]]) for law in laws])
    pairs = np.array([(place[a], place[b]) for a, b in found]).reshape(-1, 2)
    at = layout(groups, pairs, size)
    at -= at.min(0) - 40
    return {"wide": round(float(at[:, 0].max() + 40)), "tall": round(float(at[:, 1].max() + 40)),
            "laws": [[law["id"], law["title"], owner.get(law["id"], ""), *(round(float(v), 1) for v in (*at[i], size[i]))] for i, law in enumerate(laws)],
            "links": [[int(a), int(b)] for a, b in sorted(pairs.tolist())]}


def save() -> dict:
    made = build()
    FILE.write_text(json.dumps(made, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return made


if __name__ == "__main__":
    made = save()
    print(len(made["laws"]), "laws,", len(made["links"]), "links,", made["wide"], "x", made["tall"])
