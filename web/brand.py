"""Draws the Sundew mark. Run this file to write the logo, the small icon and the sharing image."""
import math
from pathlib import Path

LEAF, DEW, GROUND = "#c5dc5c", "#ff4f74", "#210a14"
STATIC = Path(__file__).parent / "static"


def ray(length: float, width: float, start: float = 7.5, base: float = 1.5) -> str:
    """One hair of the plant: thin at the leaf, swelling into a drop. Points up from (50, 50)."""
    r, w, b = length, width, base
    return (f"M{50 - b} {50 - start:.2f}C{50 - b} {50 - r * .55:.2f} {50 - w:.2f} {50 - r + w * 2.2:.2f} {50 - w:.2f} {50 - r + w:.2f}"
            f"A{w:.2f} {w:.2f} 0 0 1 {50 + w:.2f} {50 - r + w:.2f}C{50 + w:.2f} {50 - r + w * 2.2:.2f} {50 + b} {50 - r * .55:.2f} "
            f"{50 + b} {50 - start:.2f}A{b} {b} 0 0 1 {50 - b} {50 - start:.2f}Z")


def mark(rays: int = 11, small: bool = False) -> str:
    """The drops grow towards the top right, where the sun is."""
    out = []
    for i in range(rays):
        sun = ((1 + math.cos(math.radians(i * 360 / rays - 32))) / 2) ** .9
        length, width = (36 + 20 * sun, 6.2 + 3.4 * sun) if small else (31 + 27 * sun, 3.7 + 4.1 * sun)
        out.append(f'<path d="{ray(length, width, 10 if small else 7.5, 2.4 if small else 1.5)}" transform="rotate({i * 360 / rays:.2f} 50 50)"/>')
    return "".join(out)


def svg(small: bool = False) -> str:
    blend = (f'<linearGradient id="g" x1="0" y1="1" x2="0" y2="0"><stop offset=".45" stop-color="{LEAF}"/>'
             f'<stop offset=".82" stop-color="{DEW}"/></linearGradient>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 -10 102 102"><defs>{blend}</defs>'
            f'<g fill="url(#g)">{mark(8 if small else 11, small)}</g></svg>\n')


if __name__ == "__main__":
    (STATIC / "logo.svg").write_text(svg())
    (STATIC / "icon.svg").write_text(svg(small=True))
