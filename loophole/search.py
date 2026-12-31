"""Keyword search, meaning search, merging, re-ranking and link following."""
import math
import re
from collections import Counter

from loophole.text import tokens


class Keyword:
    """BM25."""

    def __init__(self, texts: list[str], k1: float = 1.5, b: float = 0.75):
        self.docs = [Counter(tokens(t)) for t in texts]
        self.sizes = [sum(d.values()) for d in self.docs]
        self.mean = sum(self.sizes) / max(len(self.sizes), 1)
        self.seen = Counter(word for d in self.docs for word in d)
        self.k1, self.b = k1, b

    def rank(self, query: str, limit: int = 20) -> list[int]:
        scores = {}
        for word in set(tokens(query)):
            if word not in self.seen:
                continue
            rarity = math.log(1 + (len(self.docs) - self.seen[word] + 0.5) / (self.seen[word] + 0.5))
            for i, doc in enumerate(self.docs):
                if doc[word]:
                    length = self.k1 * (1 - self.b + self.b * self.sizes[i] / self.mean)
                    scores[i] = scores.get(i, 0) + rarity * doc[word] * (self.k1 + 1) / (doc[word] + length)
        return sorted(scores, key=scores.get, reverse=True)[:limit]


class Meaning:
    """Cosine similarity over vectors from any embed(list of texts) function."""

    def __init__(self, texts: list[str], embed):
        self.embed = embed
        self.vectors = [_unit(v) for v in embed(texts)] if texts else []

    def rank(self, query: str, limit: int = 20) -> list[int]:
        q = _unit(self.embed([query])[0])
        scores = [sum(a * b for a, b in zip(q, v)) for v in self.vectors]
        return sorted(range(len(scores)), key=scores.__getitem__, reverse=True)[:limit]


def _unit(vector):
    size = math.sqrt(sum(x * x for x in vector)) or 1.0
    return [x / size for x in vector]


def merge(*rankings: list[int], k: int = 60) -> list[int]:
    """Reciprocal rank fusion."""
    scores = Counter()
    for ranking in rankings:
        for position, item in enumerate(ranking):
            scores[item] += 1 / (k + position + 1)
    return [item for item, _ in scores.most_common()]


def rerank(query: str, texts: list[str], order: list[int], ask) -> list[int]:
    """A model reorders the shortlist. Anything it leaves out keeps its old place."""
    listing = "\n".join(f"[{i}] {texts[i][:600]}" for i in order)
    reply = ask("Order these passages from most to least useful for the question. "
                f"Reply with numbers only, separated by commas.\nQuestion: {query}\n{listing}")
    picked = [int(n) for n in re.findall(r"\d+", reply)]
    first = list(dict.fromkeys(n for n in picked if n in order))
    return first + [n for n in order if n not in first]


class Index:
    def __init__(self, chunks: list, embed=None):
        self.chunks = chunks
        texts = [c.context for c in chunks]
        self.keyword = Keyword(texts)
        self.meaning = Meaning(texts, embed) if embed else None

    def search(self, query: str, limit: int = 5, ask=None, links: bool = True) -> list:
        rankings = [self.keyword.rank(query)]
        if self.meaning:
            rankings.append(self.meaning.rank(query))
        order = merge(*rankings)[:20]
        if ask and order:
            order = rerank(query, [c.context for c in self.chunks], order, ask)
        found = [self.chunks[i] for i in order[:limit]]
        if links:
            wanted = {(c.source, n) for c in found for n in c.refers_to}
            found += [c for c in self.chunks if (c.source, c.article) in wanted and c not in found][:limit]
        return found
