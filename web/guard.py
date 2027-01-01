"""Nobody may send more than a file's worth of data. Without this, one huge request could fill the server's memory and take the site down."""
MOST = 6_000_000


class Guard:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        said = dict(scope["headers"]).get(b"content-length", b"0")
        if not said.isdigit() or int(said) > MOST:
            return await self.refuse(send)
        seen, over, began = 0, False, False

        async def counted():
            nonlocal seen, over
            message = await receive()
            seen += len(message.get("body", b""))
            if seen > MOST:  # sent in pieces, with no length given
                over = True
                return {"type": "http.disconnect"}
            return message

        async def watched(message):
            nonlocal began
            if over and not began:
                return
            began = True
            await send(message)
        try:
            await self.app(scope, counted, watched)
        except Exception:
            if not over:
                raise
        if over and not began:
            await self.refuse(send)

    @staticmethod
    async def refuse(send):
        body = b'{"detail": "That is more than 5 MB."}'
        await send({"type": "http.response.start", "status": 413, "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
        await send({"type": "http.response.body", "body": body})
