# SPDX-License-Identifier: AGPL-3.0-or-later
"""Genera la icona de Pas a pas (SVG + PNG de 16, 32, 48 i 128 px) amb Chromium via Playwright.

Disseny: tres petjades que avancen en diagonal i s'intensifiquen (de lila clar a violeta), sense fons.
A 16 i 32 px, només dues petjades, perquè es llegeixin bé a la barra de Chrome.
"""

from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "public" / "icons"
ICONS_DIR.mkdir(parents=True, exist_ok=True)

# Peu dret apuntant amunt (dit gros a l'esquerra), centrat a (0, 0); el peu esquerre és el mateix, reflectit
FOOT = (
    '<path d="M-9 -21C-2 -27 12 -26 14.5 -15C16.5 -5 12.5 5 10.5 13C8.5 23 8 36 -1 38C-10 40 -12.5 30 -10.5 22'
    'C-8.5 14 -2.5 8 -4.5 0C-6.5 -8 -15 -13 -9 -21Z"/>'
    '<ellipse cx="-6.5" cy="-33" rx="5.6" ry="7" transform="rotate(-8 -6.5 -33)"/>'
    '<circle cx="3" cy="-35.5" r="3.9"/><circle cx="9.5" cy="-32" r="3.4"/>'
    '<circle cx="14" cy="-26.5" r="2.9"/><circle cx="16.8" cy="-20" r="2.5"/>'
)

DEFS = """  <defs>
    <linearGradient id="fg" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#5B21B6"/>
      <stop offset=".55" stop-color="#7C3AED"/>
      <stop offset="1" stop-color="#C084FC"/>
    </linearGradient>
  </defs>
"""


def foot(x: float, y: float, rot: float, sc: float, fill: str, left: bool = False) -> str:
    sx = -sc if left else sc
    return f'  <g transform="translate({x} {y}) rotate({rot}) scale({sx} {sc})" fill="{fill}">{FOOT}</g>\n'


FULL_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">\n  <!-- SPDX-License-Identifier: CC-BY-NC-SA-4.0 -->\n'
    + DEFS
    + foot(30, 96, -12, 0.62, "#C4B5FD", left=True)
    + foot(64, 66, 8, 0.68, "#8B5CF6")
    + foot(96, 34, -4, 0.74, "url(#fg)", left=True)
    + "</svg>\n"
)

SMALL_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">\n'
    + DEFS
    + foot(40, 82, -10, 0.98, "#8B5CF6", left=True)
    + foot(88, 46, 10, 0.98, "url(#fg)")
    + "</svg>\n"
)

(ROOT / "public" / "favicon.svg").write_text(FULL_SVG, encoding="utf-8")
(ROOT / "favicon.svg").write_text(FULL_SVG, encoding="utf-8")

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(device_scale_factor=1)
    for size in (16, 32, 48, 128):
        svg = SMALL_SVG if size <= 32 else FULL_SVG
        page.set_viewport_size({"width": size, "height": size})
        inline = svg.replace("<svg ", f'<svg width="{size}" height="{size}" style="display:block" ', 1)
        page.set_content(f'<html><body style="margin:0;background:transparent">{inline}</body></html>')
        page.wait_for_timeout(150)
        page.screenshot(path=str(ICONS_DIR / f"icon{size}.png"), omit_background=True)
    browser.close()
print("Icones generades a", ICONS_DIR)
