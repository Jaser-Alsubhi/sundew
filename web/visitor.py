"""Who is asking, for the limits. Anyone can write an X-Forwarded-For header, so it is only used where no proxy we trust speaks."""
from fastapi import Request


def address(request: Request) -> str:
    """Cloudflare stands in front of Render and always writes this header itself, over anything a visitor put there."""
    real = request.headers.get("cf-connecting-ip")
    return (real or request.headers.get("x-forwarded-for", request.client.host).split(",")[0]).strip()[:64]
