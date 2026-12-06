# SPDX-License-Identifier: AGPL-3.0-or-later
"""Captures de Pas a pas per a la Chrome Web Store i la web.

    python scripts/captures.py [--out store] [--headed]
    python scripts/captures.py --only-compose        # només torna a compondre a partir de store/brut

1. Fa servir l'extensió real compilada (extension/, còpia amb <all_urls>, com les proves) i enregistra una tasca
   a l'aula virtual fictícia de les proves (tests/e2e/fixtures). Desa les preses en brut a store/brut/.
2. Compon les cinc imatges de la botiga (1280 × 800, amb titular) a store/captura-N.png, el mosaic petit
   (440 × 280) i el gran (1400 × 560), i les versions WebP de la web a img/ (captura-N.webp i -petita.webp,
   mostra-petita.webp). Després, a index.html, poseu SHOTS = 5.

Els titulars són en català: per a la fitxa d'altres idiomes, traduïu SLIDES i torneu a executar --only-compose
amb --out store/<idioma>.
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
FIXTURES = ROOT / "tests" / "e2e" / "fixtures"

ap = argparse.ArgumentParser()
ap.add_argument("--out", default=str(ROOT / "store"))
ap.add_argument("--headed", action="store_true")
ap.add_argument("--only-compose", action="store_true")
args = ap.parse_args()
OUT = Path(args.out)
RAW = OUT / "brut"
RAW.mkdir(parents=True, exist_ok=True)
WEB = ROOT / "img"

W, H = 1280, 760  # finestra de les preses (es mostren dins d'una finestra de navegador dibuixada)
DPR = 2
TITLE = "Com crear una tasca a l'aula virtual"


def serve(folder: Path) -> str:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(folder))
    handler.log_message = lambda *a, **k: None  # type: ignore
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{httpd.server_address[1]}"


def shoot() -> None:
    base = serve(FIXTURES)
    ext = Path(tempfile.mkdtemp(prefix="pasapas-ext-"))
    shutil.copytree(ROOT / "extension", ext, dirs_exist_ok=True)
    man = json.loads((ext / "manifest.json").read_text(encoding="utf-8"))
    man["host_permissions"] = ["<all_urls>"]
    (ext / "manifest.json").write_text(json.dumps(man), encoding="utf-8")
    profile = Path(tempfile.mkdtemp(prefix="pasapas-profile-"))
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            str(profile), channel="chromium", headless=not args.headed, viewport={"width": W, "height": H},
            locale="ca-ES", device_scale_factor=DPR, accept_downloads=True,
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}"],
        )
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker")
        ext_id = sw.url.split("/")[2]
        sw.evaluate("() => chrome.storage.local.set({ pasapas_settings_v1: { lang: 'ca' } })")
        ctx.pages[0].wait_for_timeout(1500)
        for pg in ctx.pages:
            if pg.url.startswith("chrome-extension://"):
                pg.close()

        def tab_id(url: str) -> int:
            return sw.evaluate("async (u) => (await chrome.tabs.query({ url: u }))[0].id", url)

        # 1. Enregistrament a l'aula virtual
        page = ctx.new_page()
        page.goto(f"{base}/aula.html")
        page.wait_for_timeout(400)
        page.screenshot(path=str(RAW / "aula.png"))
        sw.evaluate("(t) => pasapas.start(t)", tab_id(page.url))
        page.wait_for_selector("pasapas-bar", state="attached", timeout=5000)
        page.wait_for_timeout(700)

        def act(fn, wait=700):
            fn()
            page.wait_for_timeout(wait)

        act(lambda: page.click("#crea"))
        # On són els camps del formulari (px CSS), per dibuixar-hi les indicacions i moure el punter al vídeo
        boxes = page.evaluate("""() => Object.fromEntries(['crea', 'titol', 'instr', 'grup', 'clau', 'desa'].map((id) => {
          const r = document.getElementById(id).getBoundingClientRect(); return [id, [r.x, r.y, r.width, r.height]]; }))""")
        (RAW / "caixes.json").write_text(json.dumps(boxes), encoding="utf-8")
        page.screenshot(path=str(RAW / "aula-formulari.png"))
        act(lambda: page.click("#titol"))
        act(lambda: page.keyboard.type("Revolució Industrial", delay=10))
        act(lambda: page.click("#instr"))
        act(lambda: page.keyboard.type("Llegiu el text i responeu les preguntes.", delay=5))
        act(lambda: page.click("#grup"))
        act(lambda: page.select_option("#grup", "3r B"))
        # La barra a la vista, amb diversos passos comptats
        page.mouse.move(640, 420)
        page.wait_for_timeout(400)
        page.screenshot(path=str(RAW / "enregistrant.png"))
        act(lambda: page.click("text=Avisa l'alumnat per correu"))
        act(lambda: page.click("#desa"))
        with page.expect_navigation():
            page.click("#veure")
        page.wait_for_selector("pasapas-bar", state="attached", timeout=5000)
        page.wait_for_timeout(800)
        act(lambda: page.click("#lliurades"))
        with ctx.expect_page(timeout=20000) as new:
            sw.evaluate("() => pasapas.finish()")
        ed = new.value
        ed.set_viewport_size({"width": W, "height": H})
        ed.wait_for_selector("#sheet:not([hidden])", timeout=20000)
        ed.wait_for_timeout(1500)

        # 2. Editor. Primer, la mateixa instrucció en els vuit idiomes de la guia (per al vídeo)
        langs = {}
        for code in ("ca", "es", "eu", "gl", "en", "fr", "it", "pt"):
            ed.select_option("#guideLang", code)
            ed.wait_for_timeout(250)
            langs[code] = ed.locator(".step").nth(1).locator(".text").text_content()
        ed.select_option("#guideLang", "ca")
        ed.wait_for_timeout(300)
        (RAW / "idiomes.json").write_text(json.dumps(langs, ensure_ascii=False, indent=1), encoding="utf-8")
        # Dades personals: l'avís de la primera captura i el resultat de difuminar-les
        ed.evaluate("() => window.scrollTo(0, 0)")
        ed.wait_for_timeout(300)
        ed.screenshot(path=str(RAW / "dades-avis.png"))
        # Amb les imatges senceres, perquè es vegi on és el correu
        ed.locator("#lookBtn").click()
        ed.locator('#modeSeg [data-v="full"]').click()
        ed.locator("#lookBtn").click()
        ed.wait_for_timeout(1500)
        first = ed.locator(".step:has(.shot .found)").first
        first.scroll_into_view_if_needed()
        ed.mouse.move(5, 5)
        ed.wait_for_timeout(400)
        first.locator(".shot").screenshot(path=str(RAW / "dades-0.png"))
        fid = first.get_attribute("data-id")
        ed.locator('#foundAll [data-f="blur"]').click()
        ed.wait_for_timeout(2000)
        ed.mouse.move(5, 5)
        ed.locator(f'.step[data-id="{fid}"] .shot').screenshot(path=str(RAW / "dades-1.png"))
        ed.locator("#lookBtn").click()
        ed.locator('#modeSeg [data-v="zoom"]').click()
        ed.locator("#lookBtn").click()
        ed.wait_for_timeout(1500)
        # Indicacions: números amb el que cal posar a cada camp, un requadre i una fletxa
        ed.locator(".step").nth(2).locator(".shot").hover()
        ed.locator(".step").nth(2).locator('.shot [data-a="edit"]').click()
        ed.wait_for_selector("#imgDlg[open]")
        ed.wait_for_timeout(600)
        ob = ed.locator("#imgOverlay").bounding_box()
        k = ob["width"] / W  # la captura fa l'amplada de la finestra (px CSS)
        P = lambda x, y: (ob["x"] + x * k, ob["y"] + y * k)
        dlg = ed.locator("#imgDlg")
        dlg.screenshot(path=str(RAW / "indicacions-0.png"))
        steps_ann = [("titol", "Revolució Industrial"), ("instr", "Llegiu el text i responeu"), ("grup", "3r B")]
        ed.locator('#imgDraw [data-tool="num"]').click()
        for i, (fid, txt) in enumerate(steps_ann, 1):
            x, y, w, h = boxes[fid]
            ed.mouse.click(*P(x - 24, y + min(h, 40) / 2))
            ed.wait_for_timeout(200)
            ed.keyboard.type(txt, delay=15)
            ed.keyboard.press("Enter")
            ed.mouse.move(*P(1240, 700))
            ed.wait_for_timeout(250)
            dlg.screenshot(path=str(RAW / f"indicacions-{i}.png"))
        x, y, w, h = boxes["desa"]
        ed.locator('#imgDraw [data-tool="box"]').click()
        ed.mouse.move(*P(x - 8, y - 8))
        ed.mouse.down()
        ed.mouse.move(*P(x + w + 8, y + h + 8), steps=8)
        ed.mouse.up()
        ed.locator('#imgDraw [data-tool="arrow"]').click()
        ed.mouse.move(*P(x + w + 150, y + h + 40))
        ed.mouse.down()
        ed.mouse.move(*P(x + w + 16, y + h / 2 + 4), steps=8)
        ed.mouse.up()
        ed.mouse.move(*P(1240, 700))
        ed.wait_for_timeout(300)
        dlg.screenshot(path=str(RAW / "indicacions-4.png"))
        ed.locator("#imgDone").click()
        ed.wait_for_timeout(1500)

        # Títol, introducció i un consell
        ed.locator("#titleBox").fill(TITLE)
        ed.locator(".step").nth(1).locator(".text").fill("Fes clic al botó verd «Crea».")
        ed.locator(".step").nth(2).hover()
        ed.locator(".step").nth(2).locator('[data-act="tip"]').click()
        ed.keyboard.type("Posa un títol curt i clar: l'alumnat el veurà a la llista.")
        ed.mouse.click(5, 5)
        ed.wait_for_timeout(800)
        ed.evaluate("() => window.scrollTo(0, 0)")
        ed.wait_for_timeout(400)
        ed.screenshot(path=str(RAW / "editor-portada.png"))
        ed.evaluate("() => { const s = document.querySelectorAll('.step')[2]; window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 90); }")
        ed.wait_for_timeout(600)
        ed.locator(".step").nth(2).hover()
        ed.wait_for_timeout(300)
        ed.screenshot(path=str(RAW / "editor-pas.png"))
        # Menú «⋯» del pas
        ed.locator(".step").nth(2).locator('[data-act="more"]').click()
        ed.wait_for_timeout(300)
        ed.screenshot(path=str(RAW / "editor-menu.png"))
        ed.keyboard.press("Escape")
        ed.mouse.click(5, 5)

        # 3. Presentació
        ed.locator("#presentBtn").click()
        ed.wait_for_timeout(900)
        ed.keyboard.press("ArrowRight")
        ed.keyboard.press("ArrowRight")
        ed.wait_for_timeout(800)
        ed.screenshot(path=str(RAW / "presentacio.png"))
        ed.keyboard.press("Escape")
        ed.wait_for_timeout(400)

        # 4. PDF i menú d'exportació
        ed.evaluate("() => window.scrollTo(0, 0)")
        ed.locator("#exportMenuBtn").click()
        ed.wait_for_timeout(300)
        ed.screenshot(path=str(RAW / "exporta.png"))
        with ed.expect_download(timeout=60000) as dl:
            ed.locator('#exportMenu [data-f="pdf"]').click()
        dl.value.save_as(RAW / "guia.pdf")
        import fitz  # PyMuPDF

        doc = fitz.open(RAW / "guia.pdf")
        for i in range(min(3, doc.page_count)):
            doc[i].get_pixmap(dpi=150).save(str(RAW / f"pdf-{i + 1}.png"))
        # Pàgina web exportada
        ed.locator("#exportMenuBtn").click()
        with ed.expect_download(timeout=60000) as dl:
            ed.locator('#exportMenu [data-f="html"]').click()
        dl.value.save_as(RAW / "guia.html")
        hp = ctx.new_page()
        hp.set_viewport_size({"width": W, "height": H})
        hp.goto((RAW / "guia.html").as_uri())
        hp.wait_for_timeout(800)
        hp.evaluate("() => window.scrollTo(0, document.querySelectorAll('.step')[1].getBoundingClientRect().top + scrollY - 40)")
        hp.wait_for_timeout(1600)
        hp.screenshot(path=str(RAW / "web.png"))
        hp.close()

        # 5. Finestra emergent i biblioteca (amb una segona guia perquè no quedi buida)
        ed.close()
        page.goto(f"{base}/pagina2.html")
        page.wait_for_timeout(400)
        sw.evaluate("(t) => pasapas.start(t)", tab_id(page.url))
        page.wait_for_selector("pasapas-bar", state="attached", timeout=5000)
        page.wait_for_timeout(600)
        act(lambda: page.click("#lliurades"))
        act(lambda: page.click("#cerca"))
        with ctx.expect_page(timeout=20000) as new:
            sw.evaluate("() => pasapas.finish()")
        new.value.close()
        pop = ctx.new_page()
        pop.set_viewport_size({"width": 348, "height": 600})
        pop.goto(f"chrome-extension://{ext_id}/popup.html")
        pop.wait_for_timeout(900)
        pop.screenshot(path=str(RAW / "popup.png"))
        lib = ctx.new_page()
        lib.goto(f"chrome-extension://{ext_id}/library.html")
        lib.wait_for_timeout(1200)
        lib.screenshot(path=str(RAW / "biblioteca.png"))
        ctx.close()
    shutil.rmtree(ext, ignore_errors=True)
    shutil.rmtree(profile, ignore_errors=True)


ICON = (ROOT / "favicon.svg").read_text(encoding="utf-8")

FRAME = """<!doctype html><html lang="ca"><head><meta charset="utf-8"><style>
* { box-sizing: border-box; }
body { margin: 0; width: 1280px; height: 800px; overflow: hidden; font-family: 'Segoe UI', system-ui, sans-serif; color: #1b1034;
  background: radial-gradient(circle at 10% 6%, #ede9fe 0, transparent 42%), radial-gradient(circle at 94% 0, #fae8ff 0, transparent 38%), #f6f4fb; }
.head { position: absolute; left: 64px; top: 38px; right: 64px; display: flex; align-items: center; gap: 22px; }
.head svg { width: 66px; height: 66px; flex-shrink: 0; }
h1 { margin: 0; font-size: 40px; line-height: 1.1; letter-spacing: -0.02em; }
p { margin: 6px 0 0; font-size: 20px; color: #4b4566; }
.badge { margin-left: auto; align-self: center; background: linear-gradient(135deg, #8b5cf6, #6d28d9); color: #fff; font-weight: 700; font-size: 17px; padding: 10px 18px; border-radius: 999px; white-space: nowrap; }
.win { position: absolute; left: 64px; right: 64px; top: 160px; height: 700px; border-radius: 14px; overflow: hidden; background: #fff;
  box-shadow: 0 24px 60px rgba(46, 16, 101, .22), 0 0 0 1px rgba(46, 16, 101, .08); }
.chrome { height: 40px; background: #dee1e6; display: flex; align-items: center; gap: 8px; padding: 0 14px; }
.chrome i { width: 12px; height: 12px; border-radius: 50%; background: #fff; opacity: .9; display: block; }
.url { flex: 1; margin-left: 10px; height: 26px; border-radius: 13px; background: #fff; font-size: 13px; color: #3c4043; display: flex; align-items: center; padding: 0 14px; }
.ext { width: 26px; height: 26px; border-radius: 6px; background: rgba(124,58,237,.14); display: grid; place-items: center; }
.ext svg { width: 20px; height: 20px; }
.shot { display: block; width: 100%; }
.pop { position: absolute; right: 70px; top: 196px; width: 330px; border-radius: 12px; overflow: hidden; box-shadow: 0 18px 50px rgba(27,16,52,.35), 0 0 0 1px rgba(27,16,52,.12); }
.pop img { display: block; width: 100%; }
.pages { position: absolute; left: 64px; right: 64px; top: 160px; bottom: -40px; display: flex; gap: 34px; justify-content: center; }
.pages img { height: 760px; border-radius: 6px; box-shadow: 0 24px 60px rgba(46,16,101,.22), 0 0 0 1px rgba(46,16,101,.08); }
.pages img + img { transform: translateY(40px); }
</style></head><body>
<div class="head">ICON<div><h1>TITLE</h1><p>SUB</p></div>BADGE</div>
BODY
</body></html>"""

WINDOW = '<div class="win"><div class="chrome"><i></i><i></i><i></i><div class="url">URL</div><div class="ext">ICON</div></div><img class="shot" src="SHOT"></div>'

# (imatge, titular, subtítol, adreça a la barra, finestra emergent superposada, distintiu)
SLIDES = [
    ("enregistrant.png", "Cada clic, un pas", "Fes la tasca com sempre: Pas a pas en fa la captura i escriu la instrucció.", "aula.escola.cat", "popup.png", "Gratuïta · en català"),
    ("editor-pas.png", "Retoca-la en un moment", "Números, fletxes i consells; les dades personals, difuminades amb un clic.", "Pas a pas · editor", "", ""),
    ("presentacio.png", "Presenta-la a classe", "A pantalla completa, un pas cada vegada.", "Pas a pas · presentació", "", ""),
    ("PDF", "PDF, Word, Google Docs o web", "A punt per compartir a Classroom, per correu o per imprimir.", "", "", "Vuit idiomes, també en català"),
    ("biblioteca.png", "Totes les teves guies, a mà", "Cerca-les, obre-les i passa-les a algú amb un fitxer.", "Pas a pas · les meves guies", "", "Sense compte ni anuncis"),
]


def compose() -> None:
    from PIL import Image

    WEB.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        for i, (shot, title, sub, url, pop, badge) in enumerate(SLIDES, 1):
            if shot == "PDF":
                body = '<div class="pages">' + "".join(f'<img src="{(RAW / f"pdf-{k}.png").as_uri()}">' for k in (1, 2)) + "</div>"
            else:
                body = WINDOW.replace("URL", url).replace("SHOT", (RAW / shot).as_uri())
                if pop:
                    body += f'<div class="pop"><img src="{(RAW / pop).as_uri()}"></div>'
            html = (FRAME.replace("BODY", body).replace("ICON", ICON).replace("TITLE", title).replace("SUB", sub)
                    .replace("BADGE", f'<span class="badge">{badge}</span>' if badge else ""))
            tmp = RAW / f"_slide{i}.html"
            tmp.write_text(html, encoding="utf-8")
            pg.goto(tmp.as_uri())
            pg.wait_for_timeout(500)
            out = OUT / f"captura-{i}.png"
            pg.screenshot(path=str(out))
            tmp.unlink()
            im = Image.open(out).convert("RGB")
            im.save(WEB / f"captura-{i}.webp", quality=86)
            im.resize((320, 200), Image.LANCZOS).save(WEB / f"captura-{i}-petita.webp", quality=82)

        # Miniatura de la guia de mostra de la web (portada de l'editor)
        Image.open(RAW / "editor-portada.png").convert("RGB").resize((320, 190), Image.LANCZOS).save(WEB / "mostra-petita.webp", quality=82)

        art = ICON.replace("<svg ", "<svg width=SIZE height=SIZE ", 1)
        bg = "background:radial-gradient(circle at 15% 0,rgba(255,255,255,.25),transparent 45%),linear-gradient(135deg,#8b5cf6,#4c1d95);color:#fff"
        # Mosaic petit (440 × 280)
        pg.set_viewport_size({"width": 440, "height": 280})
        pg.set_content(f"""<html><body style="margin:0;width:440px;height:280px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;
          font-family:'Segoe UI',system-ui;{bg}">
          <div style="width:104px;height:104px;border-radius:26px;background:#fff;display:grid;place-items:center;box-shadow:0 10px 24px rgba(0,0,0,.25)">{art.replace('SIZE', '84')}</div>
          <div style="font-size:38px;font-weight:800;letter-spacing:-.02em">Pas a pas</div>
          <div style="font-size:17px;opacity:.95">Tutorials automàtics · gratuïta i en català</div></body></html>""")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / "mosaic-440x280.png"))
        # Mosaic gran (1400 × 560)
        pg.set_viewport_size({"width": 1400, "height": 560})
        pg.set_content(f"""<html><body style="margin:0;width:1400px;height:560px;display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;
          font-family:'Segoe UI',system-ui;{bg}">
          <div style="width:220px;height:220px;flex-shrink:0;border-radius:52px;background:#fff;display:grid;place-items:center;box-shadow:0 18px 40px rgba(0,0,0,.28)">{art.replace('SIZE', '180')}</div>
          <div><div style="font-size:72px;font-weight:800;letter-spacing:-.02em">Pas a pas</div>
          <div style="font-size:30px;opacity:.95;margin-top:6px">Fes la tasca una vegada. El tutorial es fa sol.</div>
          <div style="font-size:21px;opacity:.85;margin-top:18px">Gratuïta · PDF, Word, Google Docs i web · vuit idiomes, també en català</div></div></body></html>""")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / "mosaic-1400x560.png"))
        b.close()


if __name__ == "__main__":
    if not args.only_compose:
        shoot()
    compose()
    print("Captures a", OUT, "i", WEB)
