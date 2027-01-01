"""Draws the picture each tool shows when its link is shared. Needs playwright and a running site: python web/share.py http://localhost:8000"""
import io
import json
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from web import brand  # noqa: E402
from web.app import PAGES  # noqa: E402

CARD = """<!doctype html><html dir="{dir}" lang="{lang}"><link rel="stylesheet" href="/static/style.css"><style>
html, body {{ margin: 0; background: #210a14; }} .c {{ position: relative; box-sizing: border-box; width: 1200px; height: 630px; padding: 76px 84px; overflow: hidden; color: #fff4ee; }}
.c b {{ font: 800 40px var(--display); }} .c h1 {{ position: absolute; inset-inline: 84px 430px; top: 190px; margin: 0; font-size: {size}px; line-height: 1.12; max-width: none; color: #fff4ee; }}
.c p {{ position: absolute; inset-inline: 84px 430px; bottom: 76px; margin: 0; font-size: 34px; line-height: 1.4; color: #d6c6bd; max-width: none; }}
.c svg {{ position: absolute; inset-inline-end: -70px; top: 60px; width: 520px; height: 520px; }}</style>
<div class="c"><b>Sundew</b><h1>{name}</h1><p>{say}</p><svg viewBox="4 -10 102 102"><defs><linearGradient id="g" x1="0" y1="1" x2="0" y2="0"><stop offset=".45" stop-color="#c5dc5c"/><stop offset=".82" stop-color="#ff4f74"/></linearGradient></defs><g fill="url(#g)">{mark}</g></svg></div></html>"""

if __name__ == "__main__":
    out, seen = ROOT / "web" / "static" / "share", set()
    out.mkdir(exist_ok=True)
    with sync_playwright() as p:
        page = p.chromium.launch().new_page(viewport={"width": 1200, "height": 630})
        page.goto(sys.argv[1] + "/about")
        for tool in json.loads((ROOT / "data" / "tools.json").read_text(encoding="utf-8")):
            name = PAGES.get(tool["link"].strip("/").split("?")[0])
            if not name or name in seen or "?" in tool["link"]:
                continue
            seen.add(name)
            for end in ("", "_ar"):
                title = tool["name" + end]
                page.set_content(CARD.format(dir="rtl" if end else "ltr", lang="ar" if end else "en", name=title, say=tool["say" + end], mark=brand.mark(), size=84 if len(title) < 26 else 68))
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(60)
                Image.open(io.BytesIO(page.screenshot())).convert("RGB").quantize(64, dither=Image.Dither.NONE).save(out / f"{name}{end.replace('_', '-')}.png", optimize=True)
    print(len(seen), "tools")
