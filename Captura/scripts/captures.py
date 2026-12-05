# SPDX-License-Identifier: AGPL-3.0-or-later
"""Captures de pantalla de Captura per a la Chrome Web Store i la web (1280 × 800 i mosaic de 440 × 280).

    python scripts/captures.py [--out store] [--headed]

1. Fa servir l'extensió real (còpia amb <all_urls>, com les proves) sobre un article de la Viquipèdia en català
   i sobre un correu d'escola inventat (scripts/captures/correu.html).
2. Desa les preses en brut a store/brut/ i compon les imatges finals amb un titular a store/captura-N.png.
"""
import argparse
import functools
import http.server
import json
import shutil
import socketserver
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HERE = Path(__file__).resolve().parent / "captures"
ARTICLE = "https://ca.wikipedia.org/wiki/Revoluci%C3%B3_Industrial"

ap = argparse.ArgumentParser()
ap.add_argument("--out", default=str(ROOT / "store"))
ap.add_argument("--headed", action="store_true")
ap.add_argument("--only-compose", action="store_true", help="només torna a compondre a partir de store/brut")
args = ap.parse_args()
OUT = Path(args.out)
RAW = OUT / "brut"
RAW.mkdir(parents=True, exist_ok=True)

W, H = 1280, 760  # finestra de les preses (es mostren dins d'una finestra de navegador dibuixada)
DPR = 2


def serve(folder: Path) -> str:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(folder))
    handler.log_message = lambda *a, **k: None  # type: ignore
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{httpd.server_address[1]}"


def shoot() -> None:
    base = serve(HERE)
    ext = Path(tempfile.mkdtemp(prefix="captura-ext-"))
    shutil.copytree(ROOT / "extension", ext, dirs_exist_ok=True)
    man = json.loads((ext / "manifest.json").read_text(encoding="utf-8"))
    man["host_permissions"] = ["<all_urls>"]
    (ext / "manifest.json").write_text(json.dumps(man), encoding="utf-8")
    profile = Path(tempfile.mkdtemp(prefix="captura-profile-"))
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            str(profile), channel="chromium", headless=not args.headed, viewport={"width": W, "height": H},
            locale="ca-ES", device_scale_factor=DPR,
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}"],
        )
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker")
        ext_id = sw.url.split("/")[2]
        sw.evaluate("() => chrome.storage.local.set({ captura_settings_v1: { lang: 'ca' } })")
        for pg in ctx.pages:
            if pg.url.startswith("chrome-extension://"):
                pg.close()

        def tab_id(url: str) -> int:
            return sw.evaluate("async (u) => (await chrome.tabs.query({})).find((t) => t.url === u).id", url)

        def capture(page, mode, interact=None):
            page.bring_to_front()
            with ctx.expect_page(timeout=120000) as new:
                res = sw.evaluate("([t, m]) => captura.begin(t, m)", [tab_id(page.url), mode])
                if not res.get("ok"):
                    raise RuntimeError(res)
                if interact:
                    interact(page)
            ed = new.value
            ed.set_viewport_size({"width": W, "height": H})
            ed.wait_for_selector("#sheet:not([hidden]), #docHead:not([hidden])", timeout=120000)
            ed.wait_for_timeout(1500)
            return ed

        # 1. Article de la Viquipèdia
        art = ctx.new_page()
        art.goto(ARTICLE, wait_until="networkidle")
        art.evaluate("() => { document.querySelectorAll('.cdx-dialog, #siteNotice, .frb-overlay').forEach((e) => e.remove()); }")
        art.wait_for_timeout(800)
        art.screenshot(path=str(RAW / "article.png"))
        art.screenshot(path=str(RAW / "article-llarg.png"), full_page=True, clip={"x": 0, "y": 0, "width": W, "height": 3200})

        # 2. Tota la pàgina → editor en vista Fulls, amb un salt de pàgina a la vista
        ed = capture(art, "page")
        ed.click("[data-view=pages]")
        ed.wait_for_timeout(1500)
        ed.evaluate("() => { const b = document.querySelectorAll('.break-line')[0]; const s = document.getElementById('scroll'); s.scrollTop += b.getBoundingClientRect().top - s.getBoundingClientRect().top - 330; }")
        ed.wait_for_timeout(800)
        ed.screenshot(path=str(RAW / "editor-fulls.png"))
        with ed.expect_download(timeout=180000) as dl:
            ed.click("#savePdf")
        dl.value.save_as(RAW / "article.pdf")

        # 3. Anotacions a la vista Imatge (coordenades de la finestra, sobre la introducció de l'article)
        ed.click("[data-view=image]")
        ed.wait_for_timeout(800)
        ed.evaluate("() => { document.getElementById('scroll').scrollTop = 0; }")
        ed.wait_for_timeout(500)

        def drag(x0, y0, x1, y1):
            ed.mouse.move(x0, y0)
            ed.mouse.down()
            ed.mouse.move(x1, y1, steps=10)
            ed.mouse.up()
            ed.wait_for_timeout(150)

        ed.keyboard.press("h")
        drag(262, 254, 470, 274)
        ed.keyboard.press("r")
        drag(272, 310, 455, 455)
        ed.keyboard.press("f")
        drag(640, 560, 462, 440)
        ed.keyboard.press("n")
        ed.mouse.click(250, 248)
        ed.wait_for_timeout(150)
        ed.mouse.click(262, 302)
        ed.wait_for_timeout(150)
        ed.keyboard.press("t")
        ed.mouse.click(560, 575)
        ed.wait_for_timeout(200)
        ed.keyboard.type("La màquina de vapor!")
        ed.mouse.click(150, 700)
        ed.wait_for_timeout(300)
        ed.keyboard.press("v")
        ed.wait_for_timeout(600)
        ed.screenshot(path=str(RAW / "editor-anotat.png"))
        ed.close()

        # 4. Document per imprimir
        art.bring_to_front()
        with ctx.expect_page(timeout=60000) as new:
            sw.evaluate("(t) => captura.beginDocument(t)", tab_id(art.url))
        doc = new.value
        doc.set_viewport_size({"width": W, "height": H})
        doc.wait_for_selector("#content:not([hidden])", timeout=60000)
        doc.wait_for_timeout(2000)
        doc.evaluate("""() => { const p = [...document.querySelectorAll('#content p')].find((e) => e.textContent.length > 200);
          const st = document.querySelector('.stage') || document.scrollingElement; p.scrollIntoView({ block: 'start' }); st.scrollTop -= 140; }""")
        doc.wait_for_timeout(600)
        doc.screenshot(path=str(RAW / "document.png"))
        doc.close()

        # 5. Panells al correu
        mail = ctx.new_page()
        mail.goto(f"{base}/correu.html")
        mail.wait_for_timeout(500)
        shots = {}

        def pick(pg):
            pg.wait_for_selector("[data-captura-ui]", state="attached")
            pg.wait_for_timeout(400)
            pg.screenshot(path=str(RAW / "panells-0.png"))
            pg.mouse.click(110, 40)
            pg.wait_for_timeout(200)
            pg.screenshot(path=str(RAW / "panells-1.png"))
            pg.mouse.click(700, 420)
            pg.wait_for_timeout(300)
            pg.screenshot(path=str(RAW / "panells.png"))
            pg.click(".bar button.primary")

        ed = capture(mail, "panel", pick)
        ed.close()
        ed = capture(mail, "page")
        ed.screenshot(path=str(RAW / "editor-correu.png"))
        ed.close()

        # 6. Finestra emergent (amb les captures recents) i biblioteca
        pop = ctx.new_page()
        pop.set_viewport_size({"width": 348, "height": 700})
        pop.goto(f"chrome-extension://{ext_id}/popup.html")
        pop.wait_for_timeout(800)
        hgt = pop.evaluate("document.documentElement.scrollHeight")
        pop.set_viewport_size({"width": 348, "height": hgt})
        pop.wait_for_timeout(300)
        pop.screenshot(path=str(RAW / "popup.png"))
        lib = ctx.new_page()
        lib.goto(f"chrome-extension://{ext_id}/library.html")
        lib.wait_for_timeout(1000)
        lib.screenshot(path=str(RAW / "biblioteca.png"))
        ctx.close()
    shutil.rmtree(ext, ignore_errors=True)
    shutil.rmtree(profile, ignore_errors=True)


ICON = (ROOT / "favicon.svg").read_text(encoding="utf-8")

FRAME = """<!doctype html><html lang="ca"><head><meta charset="utf-8"><style>
* { box-sizing: border-box; }
body { margin: 0; width: 1280px; height: 800px; overflow: hidden; font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a;
  background: radial-gradient(circle at 12% 8%, #ccfbf1 0, transparent 42%), radial-gradient(circle at 92% 0, #e0f2fe 0, transparent 38%), #f0fdfa; }
.head { position: absolute; left: 64px; top: 40px; right: 64px; display: flex; align-items: center; gap: 22px; }
.head svg { width: 64px; height: 64px; flex-shrink: 0; }
h1 { margin: 0; font-size: 40px; line-height: 1.1; letter-spacing: -0.02em; }
p { margin: 6px 0 0; font-size: 20px; color: #335155; }
.badge { margin-left: auto; align-self: center; background: #0d9488; color: #fff; font-weight: 700; font-size: 17px; padding: 10px 18px; border-radius: 999px; white-space: nowrap; }
.win { position: absolute; left: 64px; right: 64px; top: 160px; height: 700px; border-radius: 14px; overflow: hidden; background: #fff;
  box-shadow: 0 24px 60px rgba(15, 23, 42, .22), 0 0 0 1px rgba(15, 23, 42, .08); }
.chrome { height: 40px; background: #dee1e6; display: flex; align-items: center; gap: 8px; padding: 0 14px; }
.chrome i { width: 12px; height: 12px; border-radius: 50%; background: #fff; opacity: .9; display: block; }
.url { flex: 1; margin-left: 10px; height: 26px; border-radius: 13px; background: #fff; font-size: 13px; color: #3c4043; display: flex; align-items: center; padding: 0 14px; }
.ext { width: 26px; height: 26px; border-radius: 6px; background: rgba(13,148,136,.15); display: grid; place-items: center; }
.ext svg { width: 20px; height: 20px; }
.shot { display: block; width: 100%; }
.pop { position: absolute; right: 70px; top: 196px; width: 330px; border-radius: 12px; overflow: hidden; box-shadow: 0 18px 50px rgba(15,23,42,.35), 0 0 0 1px rgba(15,23,42,.12); }
.pop img { display: block; width: 100%; }
</style></head><body>
<div class="head">ICON<div><h1>TITLE</h1><p>SUB</p></div>BADGE</div>
<div class="win"><div class="chrome"><i></i><i></i><i></i><div class="url">URL</div><div class="ext">ICON</div></div><img class="shot" src="SHOT"></div>
POP
</body></html>"""

SLIDES = [
    ("article.png", "Un clic i tens la pàgina sencera", "De dalt a baix, sense repetir capçaleres ni bàners.", "ca.wikipedia.org/wiki/Revolució_Industrial", "popup.png", "Gratuïta · en català"),
    ("editor-fulls.png", "PDF DIN A4 que no talla les línies", "Text cercable, enllaços actius i salts de pàgina que pots moure.", "Captura · editor", "", ""),
    ("panells.png", "Correus, xats i panells, sencers", "Marca un panell o més: la llista, el menú o la capçalera.", "correu.escola.cat", "", ""),
    ("editor-anotat.png", "Retalla, amaga i anota", "Fletxes, requadres, ressaltats, textos i números de pas.", "Captura · editor", "", ""),
    ("document.png", "Només el text, llest per imprimir", "Sense menús ni anuncis. En PDF, HTML, Markdown o per enganxar.", "Captura · document per imprimir", "", "Sense compte ni anuncis"),
]


def compose() -> None:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        for i, (shot, title, sub, url, pop, badge) in enumerate(SLIDES, 1):
            html = (FRAME.replace("ICON", ICON).replace("TITLE", title).replace("SUB", sub).replace("URL", url)
                    .replace("SHOT", (RAW / shot).as_uri())
                    .replace("BADGE", f'<span class="badge">{badge}</span>' if badge else "")
                    .replace("POP", f'<div class="pop"><img src="{(RAW / pop).as_uri()}"></div>' if pop else ""))
            tmp = RAW / f"_slide{i}.html"
            tmp.write_text(html, encoding="utf-8")
            pg.goto(tmp.as_uri())
            pg.wait_for_timeout(500)
            pg.screenshot(path=str(OUT / f"captura-{i}.png"))
            tmp.unlink()
        # Mosaic petit de la botiga
        pg.set_viewport_size({"width": 440, "height": 280})
        pg.set_content(f"""<html><body style="margin:0;width:440px;height:280px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;
          font-family:'Segoe UI',system-ui;background:linear-gradient(135deg,#2dd4bf,#0f766e);color:#fff">
          <div style="width:96px;height:96px;filter:drop-shadow(0 8px 18px rgba(0,0,0,.25))">{ICON.replace('<svg ', '<svg width=96 height=96 ', 1)}</div>
          <div style="font-size:38px;font-weight:800;letter-spacing:-.02em">Captura</div>
          <div style="font-size:17px;opacity:.95">Pàgines senceres en PDF · gratuïta i en català</div></body></html>""")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / "mosaic-440x280.png"))
        b.close()


if __name__ == "__main__":
    if not args.only_compose:
        shoot()
    compose()
    print("Captures a", OUT)
