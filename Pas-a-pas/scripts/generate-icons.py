# SPDX-License-Identifier: AGPL-3.0-or-later
"""Genera la icona de Pas a pas (SVG + PNG de 16, 32, 48 i 128 px) amb Chromium via Playwright.

Disseny: una sola petjada gran, inclinada com si caminés endavant, que omple tot el quadre (sense fons).
A 16 i 32 px, una versió més ampla i amb tres dits grossos, perquè es llegeixi bé a la barra de Chrome.
Descartades: el quadre lila amb números, l'escala i les tres petjades petites («es veu poc»).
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

# Versió per a mides petites: dit gros i dos dits més, grans, en lloc de cinc dits petits
FOOT_SMALL = (
    '<path d="M-9 -21C-2 -27 12 -26 14.5 -15C16.5 -5 12.5 5 10.5 13C8.5 23 8 36 -1 38C-10 40 -12.5 30 -10.5 22'
    'C-8.5 14 -2.5 8 -4.5 0C-6.5 -8 -15 -13 -9 -21Z"/>'
    '<ellipse cx="-6" cy="-34" rx="7" ry="8.5" transform="rotate(-8 -6 -34)"/>'
    '<circle cx="6.5" cy="-34" r="5.2"/><circle cx="15" cy="-25.5" r="4.6"/>'
)

DEFS = """  <defs>
    <linearGradient id="fg" gradientUnits="userSpaceOnUse" x1="24" y1="118" x2="104" y2="10">
      <stop offset="0" stop-color="#4C1D95"/>
      <stop offset=".5" stop-color="#6D28D9"/>
      <stop offset="1" stop-color="#8B5CF6"/>
    </linearGradient>
  </defs>
"""

ROT = 30  # graus: la petjada avança cap amunt a la dreta


def fitted(page, markup: str, widen: float, pad: float) -> str:
    """Petjada eixamplada i girada, escalada i centrada perquè ompli el quadre de 128 × 128."""
    inner = f'<g transform="rotate({ROT}) scale({widen} 1)">{markup}</g>'
    page.set_content(f'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="-200 -200 400 400"><g id="g">{inner}</g></svg>')
    x, y, w, h = page.evaluate(
        "() => { const g = document.getElementById('g'); const r = g.getBoundingClientRect(); const s = g.ownerSVGElement.getBoundingClientRect();"
        " return [r.x - s.x - 200, r.y - s.y - 200, r.width, r.height]; }"
    )
    sc = min((128 - 2 * pad) / w, (128 - 2 * pad) / h)
    tx, ty = 64 - (x + w / 2) * sc, 64 - (y + h / 2) * sc
    return f'  <g transform="translate({tx:.2f} {ty:.2f}) scale({sc:.3f})" fill="url(#fg)">{inner}</g>\n'


def svg(body: str, licence: bool = False) -> str:
    head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">\n'
    if licence:
        head += "  <!-- SPDX-License-Identifier: CC-BY-NC-SA-4.0 -->\n"
    return head + DEFS + body + "</svg>\n"


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(device_scale_factor=1)
    FULL_SVG = svg(fitted(page, FOOT, 1.12, 4), licence=True)
    SMALL_SVG = svg(fitted(page, FOOT_SMALL, 1.25, 1))
    browser.close()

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
