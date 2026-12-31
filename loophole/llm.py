"""Gemini calls for answering and for embeddings. Without a key the app runs in keyword mode."""
import os

import httpx

BASE = "https://generativelanguage.googleapis.com/v1beta/models/"


def available() -> bool:
    return bool(os.environ.get("LLM_API_KEY"))


def _post(path: str, body: dict) -> dict:
    reply = httpx.post(BASE + path, headers={"x-goog-api-key": os.environ["LLM_API_KEY"]},
                       json=body, timeout=300)
    reply.raise_for_status()
    return reply.json()


def ask(prompt: str) -> str:
    model = os.environ.get("LLM_MODEL", "gemini-3.8-flash")
    data = _post(f"{model}:generateContent", {"contents": [{"parts": [{"text": prompt}]}]})
    candidate = (data.get("candidates") or [{}])[0]
    return "".join(p.get("text", "") for p in candidate.get("content", {}).get("parts", []))


def embed(texts: list[str]) -> list[list[float]]:
    model = os.environ.get("EMBED_MODEL", "gemini-embedding-001")
    vectors = []
    for start in range(0, len(texts), 100):
        requests = [{"model": f"models/{model}", "content": {"parts": [{"text": t}]}}
                    for t in texts[start:start + 100]]
        data = _post(f"{model}:batchEmbedContents", {"requests": requests})
        vectors += [item["values"] for item in data["embeddings"]]
    return vectors
