"""Gemini calls for answering and for embeddings. Without a key the app runs without AI."""
import logging
import os
import threading
import time

import httpx

BASE = "https://generativelanguage.googleapis.com/v1beta/models/"
SIZE = 768  # numbers per embedding
log = logging.getLogger("uvicorn.error")
usage = {"calls": 0, "tokens": 0, "seconds": 0.0}
_lock = threading.Lock()


class Busy(Exception):
    """The model is out of quota or not answering."""


def available() -> bool:
    return bool(os.environ.get("LLM_API_KEY"))


def _post(path: str, body: dict, timeout: float, tries: int = 3) -> dict:
    began = time.time()
    for attempt in range(tries):
        try:
            reply = httpx.post(BASE + path, headers={"x-goog-api-key": os.environ["LLM_API_KEY"]},
                               json=body, timeout=timeout)
        except httpx.HTTPError as error:
            raise Busy(type(error).__name__) from None
        if reply.status_code not in (429, 500, 503) or attempt == tries - 1:
            break
        time.sleep(2 * (attempt + 1))
    if reply.status_code != 200:
        raise Busy(f"status {reply.status_code}")  # never the address or the key
    data = reply.json()
    log.info("model call %s took %.1fs", path.split(":")[0], time.time() - began)
    with _lock:
        usage["calls"] += 1
        usage["tokens"] += data.get("usageMetadata", {}).get("totalTokenCount", 0)
        usage["seconds"] += time.time() - began
    return data


def model() -> str:
    return os.environ.get("LLM_MODEL", "gemini-3.8-flash")


def ask(prompt: str, name: str = "", tries: int = 4) -> str:
    """One prompt, one model. The tests use this, so a score always belongs to the model it names."""
    name = name or model()
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0, "thinkingConfig": {"thinkingLevel": "low"}}}
    try:
        data = _post(f"{name}:generateContent", body, 100, tries)
    except Busy as error:
        if "400" not in str(error):
            raise
        del body["generationConfig"]["thinkingConfig"]  # a model without that setting
        data = _post(f"{name}:generateContent", body, 100, tries)
    candidate = (data.get("candidates") or [{}])[0]
    return "".join(p.get("text", "") for p in candidate.get("content", {}).get("parts", []))


def ask_any(prompt: str) -> str:
    """For visitors: when the main model is overloaded, a second one answers."""
    try:
        return ask(prompt, tries=2)
    except Busy as error:
        spare = os.environ.get("LLM_FALLBACK", "gemini-3.6-flash")
        log.warning("%s: %s, trying %s", model(), error, spare)
        return ask(prompt, spare, tries=2)


def embed(texts: list[str], task: str = "RETRIEVAL_DOCUMENT", tries: int = 2) -> list[list[float]]:
    name = os.environ.get("EMBED_MODEL", "gemini-embedding-001")
    vectors = []
    for start in range(0, len(texts), 100):
        requests = [{"model": f"models/{name}", "content": {"parts": [{"text": t}]}, "taskType": task,
                     "outputDimensionality": SIZE} for t in texts[start:start + 100]]
        data = _post(f"{name}:batchEmbedContents", {"requests": requests}, 30, tries)
        vectors += [item["values"] for item in data["embeddings"]]
    return vectors


def embed_slowly(texts: list[str], batch: int = 90, wait: float = 62, make=None) -> list[list[float]]:
    """The free tier allows about a hundred embeddings a minute, so a whole law takes several minutes."""
    vectors, failures = [], 0
    while len(vectors) < len(texts):
        try:
            vectors += (make or embed)(texts[len(vectors):len(vectors) + batch])
        except Busy:
            failures += 1
            if failures > 5:
                raise
            time.sleep(wait)
        else:
            if len(vectors) < len(texts):
                time.sleep(wait)
    return vectors


def embed_queries(texts: list[str]) -> list[list[float]]:
    return embed(texts, "RETRIEVAL_QUERY", tries=1)  # keyword search can carry on alone
