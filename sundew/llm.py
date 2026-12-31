"""Gemini calls for answering and for embeddings. Without a key the app runs without AI."""
import os
import threading
import time

import httpx

BASE = "https://generativelanguage.googleapis.com/v1beta/models/"
SIZE = 768  # numbers per embedding
usage = {"calls": 0, "tokens": 0, "seconds": 0.0}
_lock = threading.Lock()


class Busy(Exception):
    """The model is out of quota or not answering."""


def available() -> bool:
    return bool(os.environ.get("LLM_API_KEY"))


def _post(path: str, body: dict, timeout: float) -> dict:
    began = time.time()
    for attempt in range(3):
        try:
            reply = httpx.post(BASE + path, headers={"x-goog-api-key": os.environ["LLM_API_KEY"]},
                               json=body, timeout=timeout)
        except httpx.HTTPError as error:
            raise Busy(type(error).__name__) from None
        if reply.status_code not in (429, 500, 503) or attempt == 2:
            break
        time.sleep(2 * (attempt + 1))
    if reply.status_code != 200:
        raise Busy(f"status {reply.status_code}")  # never the address or the key
    data = reply.json()
    with _lock:
        usage["calls"] += 1
        usage["tokens"] += data.get("usageMetadata", {}).get("totalTokenCount", 0)
        usage["seconds"] += time.time() - began
    return data


def model() -> str:
    return os.environ.get("LLM_MODEL", "gemini-3.8-flash")


def ask(prompt: str) -> str:
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0, "thinkingConfig": {"thinkingLevel": "low"}}}
    try:
        data = _post(f"{model()}:generateContent", body, 60)
    except Busy as error:
        if "400" not in str(error):
            raise
        del body["generationConfig"]["thinkingConfig"]  # a model without that setting
        data = _post(f"{model()}:generateContent", body, 60)
    candidate = (data.get("candidates") or [{}])[0]
    return "".join(p.get("text", "") for p in candidate.get("content", {}).get("parts", []))


def embed(texts: list[str], task: str = "RETRIEVAL_DOCUMENT") -> list[list[float]]:
    name = os.environ.get("EMBED_MODEL", "gemini-embedding-001")
    vectors = []
    for start in range(0, len(texts), 100):
        requests = [{"model": f"models/{name}", "content": {"parts": [{"text": t}]}, "taskType": task,
                     "outputDimensionality": SIZE} for t in texts[start:start + 100]]
        data = _post(f"{name}:batchEmbedContents", {"requests": requests}, 60)
        vectors += [item["values"] for item in data["embeddings"]]
    return vectors


def embed_queries(texts: list[str]) -> list[list[float]]:
    return embed(texts, "RETRIEVAL_QUERY")
