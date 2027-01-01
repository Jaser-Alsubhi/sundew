"""Keyword search, meaning search, merging, re-ranking and link following."""
import hashlib
import io
import json
import math
import re
from collections import Counter

import numpy as np

from sundew.corpus import DATA
from sundew.llm import Busy
from sundew.text import expand, tokens

VECTORS = DATA / "vectors.npz"


class Keyword:
    """BM25, with the query widened by the glossary."""

    def __init__(self, texts: list[str], k1: float = 1.2, b: float = 0.6, glossary: bool = True):
        self.docs = [Counter(tokens(t)) for t in texts]
        self.sizes = [sum(d.values()) for d in self.docs]
        self.mean = sum(self.sizes) / max(len(self.sizes), 1) or 1
        self.seen = Counter(word for d in self.docs for word in d)
        self.k1, self.b, self.glossary = k1, b, glossary

    def rank(self, query: str, limit: int = 40) -> list[int]:
        own = set(tokens(query))
        scores = {}
        for word in set(expand(query)) if self.glossary else own:
            if word not in self.seen:
                continue
            weight = 1.0 if word in own else 0.6  # a synonym counts for less than the user's own word
            rarity = math.log(1 + (len(self.docs) - self.seen[word] + 0.5) / (self.seen[word] + 0.5))
            for i, doc in enumerate(self.docs):
                if doc[word]:
                    length = self.k1 * (1 - self.b + self.b * self.sizes[i] / self.mean)
                    scores[i] = scores.get(i, 0) + weight * rarity * doc[word] * (self.k1 + 1) / (doc[word] + length)
        return sorted(scores, key=scores.get, reverse=True)[:limit]


class Meaning:
    """Cosine similarity over vectors from any embed(list of texts) function."""

    def __init__(self, texts: list[str], embed, embed_query=None, vectors=None):
        self.embed = embed_query or embed
        self.vectors = _unit(np.array(embed(texts) if vectors is None else vectors, dtype=np.float32))

    def rank_many(self, queries: list[str], limit: int = 40) -> list[list[int]]:
        scores = _unit(np.array(self.embed(queries), dtype=np.float32)) @ self.vectors.T
        return [[int(i) for i in np.argsort(-row, kind="stable")[:limit]] for row in scores]

    def rank(self, query: str, limit: int = 40) -> list[int]:
        return self.rank_many([query], limit)[0]


def _unit(vectors):
    return vectors / np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-9)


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


def fingerprint(texts: list[str]) -> str:
    return hashlib.sha256(json.dumps(texts, ensure_ascii=False).encode()).hexdigest()[:16]


class Index:
    def __init__(self, chunks: list, embed=None, embed_query=None, vectors=None):
        self.chunks = chunks
        self.texts = [c.context for c in chunks]
        self.keyword = Keyword(self.texts)
        self.meaning = Meaning(self.texts, embed, embed_query, vectors) if embed or vectors is not None else None
        self.place = {id(c): i for i, c in enumerate(chunks)}

    def rankings(self, queries: list[str]) -> list[list[tuple[str, list[int]]]]:
        """For each query, what each kind of search found. Meaning search runs as one batch."""
        out = [[("keywords", self.keyword.rank(q))] for q in queries]
        if self.meaning and queries:
            try:
                for ranks, meaning in zip(out, self.meaning.rank_many(queries)):
                    ranks.append(("meaning", meaning))
            except Busy:  # over the limit for this minute: keyword search carries on alone
                pass
        return out

    def search(self, query: str, limit: int = 5, ask=None, links: bool = True) -> list:
        return self.search_many([query], limit, ask, links)[0]

    def search_many(self, queries: list[str], limit: int = 5, ask=None, links: bool = False) -> list[list]:
        out = []
        for query, ranks in zip(queries, self.rankings(queries)):
            order = merge(*(r for _, r in ranks))[:40]
            if ask and order:
                order = rerank(query, self.texts, order[:20], ask)
            found = [self.chunks[i] for i in self.spread(order, limit)]
            out.append(found + self.linked(found)[:limit] if links else found)
        return out

    def spread(self, order: list[int], limit: int, each: int = 3) -> list[int]:
        """The best results, with at most three clauses from one article, so a long article cannot crowd out a short one."""
        seen, out = Counter(), []
        for i in order:
            place = (self.chunks[i].source, self.chunks[i].article)
            seen[place] += 1
            if seen[place] <= each:
                out.append(i)
        return out[:limit]

    def linked(self, found: list) -> list:
        """Opening clauses of the articles that these passages point to."""
        wanted = {tuple(link) for c in found for link in c.refers_to}
        return [c for c in self.chunks if (c.source, c.article) in wanted and c not in found]


def saved_vectors(texts: list[str]):
    """Vectors made earlier, if they belong to exactly this text."""
    if not VECTORS.exists():
        return None
    with np.load(VECTORS) as data:
        return data["vectors"].astype(np.float32) if str(data["fingerprint"]) == fingerprint(texts) else None


def pack(index: Index) -> bytes:
    out = io.BytesIO()
    np.savez_compressed(out, vectors=index.meaning.vectors.astype(np.float16), fingerprint=fingerprint(index.texts))
    return out.getvalue()


def save_vectors(index: Index) -> None:
    VECTORS.write_bytes(pack(index))
