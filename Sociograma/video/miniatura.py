# SPDX-License-Identifier: AGPL-3.0-or-later
"""La imatge de portada del vídeo, per a YouTube i per a l'app: un fotograma de la diana i el nom.

    python renderitza.py proves 8.75 && python miniatura.py
"""
import base64
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

AQUI = Path(__file__).parent
SORTIDA = AQUI / "sortida"
APP = AQUI.parent


def dades(f, tipus):
    return f"data:{tipus};base64,{base64.b64encode(f.read_bytes()).decode()}"


html = f"""<style>
@font-face {{ font-family: B; src: url({dades(APP / 'assets/fonts/bricolage-latin.woff2', 'font/woff2')}); font-weight: 200 800 }}
body {{ margin: 0; width: 1280px; height: 720px; position: relative; overflow: hidden; background: #fff; color: #2b1b3d; font-family: B }}
.d {{ position: absolute; left: 400px; top: 0; width: 880px; height: 720px; background: url({dades(next(SORTIDA.glob('prova-008.75.png')), 'image/png')}) 56% 60% / 1090px auto no-repeat; mask: linear-gradient(90deg, transparent, #000 12%) }}
.t {{ position: absolute; left: 48px; top: 170px; width: 420px }}
img {{ width: 150px; display: block }}
h1 {{ font-size: 64px; font-weight: 800; letter-spacing: -.02em; margin: 26px 0 10px; line-height: 1 }}
p {{ font-size: 34px; font-weight: 600; line-height: 1.15; margin: 0; width: 280px }}
</style><div class=d></div><div class=t><img src="{dades(APP / 'assets/favicon.svg', 'image/svg+xml')}"><h1>Sociograma</h1><p>La teva classe, d’un cop d’ull</p></div>"""
with sync_playwright() as pw:
    nav = pw.chromium.launch()
    p = nav.new_page(viewport={"width": 1280, "height": 720})
    p.set_content(html)
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(300)
    p.screenshot(path=str(SORTIDA / "miniatura.png"))
    nav.close()
im = Image.open(SORTIDA / "miniatura.png").convert("RGB")
im.save(SORTIDA / "miniatura.jpg", quality=92)
im.save(AQUI / "app" / "portada.webp", quality=84, method=6)
