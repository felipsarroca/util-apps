# SPDX-License-Identifier: AGPL-3.0-or-later
"""Genera la icona de Captura (SVG + PNG de 16, 32, 48 i 128 px) amb Chromium via Playwright.

Disseny: una càmera de fotos blanca, senzilla, sobre un quadre verd blavós (el color de la marca).
Es reconeix a totes les mides, també a 16 px a la barra de Chrome.
"""

from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "public" / "icons"
ICONS_DIR.mkdir(parents=True, exist_ok=True)

FULL_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <!-- SPDX-License-Identifier: CC-BY-NC-SA-4.0 -->
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2DD4BF"/>
      <stop offset="1" stop-color="#0F766E"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>
  <!-- Cos de la càmera -->
  <path d="M44 34 h40 l7 12 h11 a8 8 0 0 1 8 8 v40 a8 8 0 0 1 -8 8 H26 a8 8 0 0 1 -8 -8 V54 a8 8 0 0 1 8 -8 h11 z" fill="#FFFFFF"/>
  <!-- Objectiu i flaix -->
  <circle cx="64" cy="73" r="21" fill="#0F766E"/>
  <circle cx="64" cy="73" r="12" fill="#5EEAD4"/>
  <circle cx="58" cy="67" r="4" fill="#FFFFFF"/>
  <circle cx="97" cy="58" r="4" fill="#2DD4BF"/>
</svg>
"""

# A 16 i 32 px: sense reflex ni flaix, perquè no s'empastifi
SMALL_SVG = "\n".join(line for line in FULL_SVG.split("\n") if 'r="4"' not in line)

(ROOT / "public" / "favicon.svg").write_text(FULL_SVG, encoding="utf-8")
(ROOT / "favicon.svg").write_text(FULL_SVG, encoding="utf-8")

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(device_scale_factor=1)
    for size in (16, 32, 48, 128):
        svg = SMALL_SVG if size <= 32 else FULL_SVG
        page.set_viewport_size({"width": size, "height": size})
        inline = svg.replace('<svg ', f'<svg width="{size}" height="{size}" style="display:block" ', 1)
        page.set_content(f'<html><body style="margin:0;background:transparent">{inline}</body></html>')
        page.wait_for_timeout(100)
        page.screenshot(path=str(ICONS_DIR / f"icon{size}.png"), omit_background=True)
    browser.close()
print("Icones generades a", ICONS_DIR)
