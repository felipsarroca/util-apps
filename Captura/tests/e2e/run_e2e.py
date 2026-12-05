# SPDX-License-Identifier: AGPL-3.0-or-later
"""Proves reals de Captura en un Chromium amb l'extensió carregada.

    python tests/e2e/run_e2e.py [--headed] [--dpr 1.25] [--out CARPETA]

Fa servir una còpia de extension/ amb el permís <all_urls> afegit (només per a les proves: així el Service Worker
pot capturar sense que ningú faci clic a la icona). Desa captures de pantalla, PDF i imatges a la carpeta de sortida
i comprova el resultat (mides, fulls, text cercable, enllaços, capçaleres no repetides...).
"""
import argparse
import functools
import http.server
import json
import re
import shutil
import socketserver
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(__file__).resolve().parent / "fixtures"

ap = argparse.ArgumentParser()
ap.add_argument("--headed", action="store_true")
ap.add_argument("--dpr", type=float, default=1.25)
ap.add_argument("--out", default=str(Path(tempfile.gettempdir()) / "captura-e2e"))
ap.add_argument("--only", default="")
ap.add_argument("--lang", default="")
ap.add_argument("--url", default="", help="prova també una pàgina real (tota la pàgina + document)")
args = ap.parse_args()
OUT = Path(args.out)
OUT.mkdir(parents=True, exist_ok=True)

results: list[tuple[str, bool, str]] = []
page_errors: list[str] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, ok, detail))
    print(("  OK   " if ok else "  FAIL ") + name + (f" — {detail}" if detail else ""))


# ─── Servidor de les pàgines de prova ───
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(FIXTURES))
handler.log_message = lambda *a, **k: None  # type: ignore
httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
PORT = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{PORT}"

# ─── Còpia de l'extensió amb permís per a les proves ───
ext = Path(tempfile.mkdtemp(prefix="captura-ext-"))
shutil.copytree(ROOT / "extension", ext, dirs_exist_ok=True)
manifest = json.loads((ext / "manifest.json").read_text(encoding="utf-8"))
manifest["host_permissions"] = ["<all_urls>"]
(ext / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
profile = Path(tempfile.mkdtemp(prefix="captura-profile-"))

READ_META = """async (id) => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('captura'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const m = await new Promise((res) => { const r = db.transaction('captures').objectStore('captures').get(id); r.onsuccess = () => res(r.result); });
  return { width: m.width, height: m.height, shots: m.shots.length, words: m.words.length, links: m.links.length, blocks: m.hints.blocks.length, heads: m.hints.heads.length, mode: m.mode, title: m.title, truncated: !!m.truncated };
}"""


def run() -> None:
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            str(profile),
            channel="chromium",
            headless=not args.headed,
            viewport={"width": 1366, "height": 768},
            locale="ca-ES",
            accept_downloads=True,
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", f"--force-device-scale-factor={args.dpr}"],
        )
        # Qualsevol error de les pàgines de l'extensió (com els que Chrome mostra al botó «Errors»)
        def watch_errors(pg):
            pg.on("pageerror", lambda e: page_errors.append(f"{pg.url.split('/')[-1]}: {e}") if "chrome-extension://" in pg.url else None)
            pg.on("console", lambda m: page_errors.append(f"{pg.url.split('/')[-1]}: {m.text}") if m.type == "error" and "chrome-extension://" in pg.url else None)

        ctx.on("page", watch_errors)
        # Errors que Chrome mostra al botó «Errors» però que Playwright no informa (p. ex. «ResizeObserver loop»)
        ctx.add_init_script("window.__capturaErrors = []; window.addEventListener('error', (e) => window.__capturaErrors.push(String(e.message)));")
        for pg in ctx.pages:
            watch_errors(pg)
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker")
        ext_id = sw.url.split("/")[2]
        print("Extensió carregada:", ext_id)
        if args.lang:
            sw.evaluate("(l) => chrome.storage.local.set({ captura_settings_v1: { lang: l } })", args.lang)

        def tab_id(url: str) -> int:
            return sw.evaluate("async (u) => (await chrome.tabs.query({ url: u }))[0].id", url)

        def capture(page, mode: str, interact=None):
            page.bring_to_front()
            tid = tab_id(page.url)
            with ctx.expect_page(timeout=90000) as new:
                res = sw.evaluate("([t, m]) => captura.begin(t, m)", [tid, mode])
                if not res.get("ok"):
                    raise RuntimeError(f"begin {mode}: {res}")
                if interact:
                    interact(page)
            editor = new.value
            editor.wait_for_selector("#sheet:not([hidden])", timeout=60000)
            cid = editor.url.split("#")[1]
            meta = editor.evaluate(READ_META, cid)
            return editor, meta

        def shot(page, name: str, full=False):
            page.screenshot(path=str(OUT / f"{name}.png"), full_page=full)

        # ── 1. Article llarg: tota la pàgina ──
        if not args.only or "page" in args.only:
            print("\n1. Article llarg · tota la pàgina")
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(400)
            doc_h = page.evaluate("document.documentElement.scrollHeight")
            editor, meta = capture(page, "page")
            print("   meta:", meta)
            check("alçada completa", abs(meta["height"] - doc_h) <= 4, f"{meta['height']} vs {doc_h}")
            check("text recollit", meta["words"] > 2000, str(meta["words"]))
            check("enllaços recollits", meta["links"] >= 9, str(meta["links"]))
            check("pistes de paginació", meta["blocks"] > 10 and meta["heads"] >= 9, f"{meta['blocks']} blocs, {meta['heads']} títols")
            check("pàgina restaurada a dalt", page.evaluate("window.scrollY") == 0)
            # Canvis de mida, vistes, zoom, retall i ajuda: no hi ha d'haver bucles de ResizeObserver
            check("detector d'errors actiu a l'editor", editor.evaluate("Array.isArray(window.__capturaErrors)"))
            for w, h in ((1366, 768), (1100, 700), (1920, 1080), (900, 640), (700, 900), (1367, 769), (1366, 768)):
                editor.set_viewport_size({"width": w, "height": h})
                editor.wait_for_timeout(120)
            for w in range(1200, 1400, 7):
                editor.set_viewport_size({"width": w, "height": 768})
                editor.wait_for_timeout(16)
            for sel in ('[data-view="pages"]', '[data-view="image"]', '[data-view="pages"]', '[data-view="image"]'):
                editor.click(sel)
                editor.wait_for_timeout(150)
            for z in [o for o in editor.eval_on_selector_all("#zoom option", "os => os.map(o => o.value)")] + ["fit"]:
                editor.select_option("#zoom", z)
                editor.wait_for_timeout(120)
            for key in ("c", "v", "c", "o", "v"):
                editor.keyboard.press(key)
                editor.wait_for_timeout(120)
            editor.click("#help")
            editor.wait_for_timeout(200)
            editor.keyboard.press("Escape")
            editor.set_viewport_size({"width": 1366, "height": 768})
            editor.wait_for_timeout(500)
            ro = editor.evaluate("window.__capturaErrors")
            check("cap error «ResizeObserver loop» ni cap altre a l'editor", not ro, "; ".join(ro[:2]))
            editor.wait_for_timeout(300)
            shot(editor, "editor-1366")
            editor.click('[data-view="pages"]')
            editor.wait_for_timeout(800)
            shot(editor, "editor-fulls-1366")
            n_breaks = editor.locator(".break-line").count()
            check("salts de pàgina calculats", n_breaks >= 4, str(n_breaks))
            # Imatge PNG
            with editor.expect_download() as dl:
                editor.click("#saveImg")
            png = OUT / "long.png"
            dl.value.save_as(png)
            from PIL import Image

            im = Image.open(png).convert("RGB")
            print("   PNG:", im.size)
            check("amplada PNG amb escala", im.size[0] >= 1300 * args.dpr * 0.98, str(im.size))
            # La capçalera blava només una vegada (columna x=10)
            blue_rows = [y for y in range(im.size[1]) if im.getpixel((10, y)) == (30, 58, 138)]
            runs = 0
            prev = -5
            for y in blue_rows:
                if y != prev + 1:
                    runs += 1
                prev = y
            check("capçalera fixa no repetida", runs == 1, f"{runs} trams")
            dark_rows = [y for y in range(im.size[1]) if im.getpixel((10, y)) == (17, 24, 39)]
            check("bàner de galetes només al final", bool(dark_rows) and min(dark_rows) > im.size[1] * 0.9, f"primer a {min(dark_rows) if dark_rows else '-'} de {im.size[1]}")
            # PDF A4
            with editor.expect_download() as dl:
                editor.click("#savePdf")
            pdf = OUT / "long-a4.pdf"
            dl.value.save_as(pdf)
            import pymupdf

            d = pymupdf.open(pdf)
            text = "".join(pg.get_text() for pg in d)
            links = sum(len(pg.get_links()) for pg in d)
            print("   PDF:", d.page_count, "fulls", d[0].rect)
            check("PDF A4", abs(d[0].rect.width - 595.28) < 1 and abs(d[0].rect.height - 841.89) < 1)
            check("PDF amb diversos fulls", d.page_count == n_breaks + 1, f"{d.page_count} vs {n_breaks + 1}")
            check("PDF cercable", "Revolució" in text and "màquina" in text, text[:80].replace("\n", " "))
            check("PDF amb enllaços", links >= 9, str(links))
            pg2 = d[1].get_pixmap(dpi=60)
            pg2.save(OUT / "long-a4-p2.png")
            d.close()
            editor.close()
            page.close()

        # ── 2. Conversa: la pàgina no es desplaça però el panell sí ──
        if not args.only or "chat" in args.only:
            print("\n2. Conversa · tota la pàgina (detecta el panell)")
            page = ctx.new_page()
            page.goto(f"{BASE}/chat.html")
            page.wait_for_timeout(300)
            conv_h = page.evaluate("document.getElementById('conv').scrollHeight")
            conv_top = page.evaluate("document.getElementById('conv').scrollTop")
            conv_ch = page.evaluate("document.getElementById('conv').clientHeight")
            vh = page.evaluate("innerHeight")
            editor, meta = capture(page, "page")
            print("   meta:", meta)
            check("tota la finestra amb el panell desplegat", abs(meta["height"] - (vh + conv_h - conv_ch)) <= 4 and meta["width"] >= 1300, f"{meta['width']}×{meta['height']} vs {vh + conv_h - conv_ch}")
            check("panell restaurat", abs(page.evaluate("document.getElementById('conv').scrollTop") - conv_top) <= 2)
            shot(editor, "editor-chat")
            with editor.expect_download() as dl:
                editor.click("#saveImg")
            png = OUT / "chat.png"
            dl.value.save_as(png)
            editor.close()
            print("\n3. Conversa · panell triat a mà")

            def pick(pg):
                pg.wait_for_selector("[data-captura-ui]", state="attached")
                pg.wait_for_timeout(300)
                pg.mouse.click(700, 400)
                pg.click(".bar button.primary")

            editor, meta = capture(page, "panel", pick)
            check("panell triat", abs(meta["height"] - conv_h) <= 4, f"{meta['height']} vs {conv_h}")
            editor.close()
            page.close()
            print("\n3b. Correu · tota la pàgina (capçalera, laterals i la llista sencera)")
            page = ctx.new_page()
            page.goto(f"{BASE}/mail.html")
            page.wait_for_timeout(300)
            list_h, list_ch = page.evaluate("[document.getElementById('list').scrollHeight, document.getElementById('list').clientHeight]")
            vh = page.evaluate("innerHeight")
            editor, meta = capture(page, "page")
            check("correu: finestra sencera i llista desplegada", abs(meta["height"] - (vh + list_h - list_ch)) <= 4 and meta["width"] >= 1300, f"{meta['width']}×{meta['height']}")
            words = editor.evaluate("""async (id) => { const db = await new Promise((r) => { const q = indexedDB.open('captura'); q.onsuccess = () => r(q.result); });
              const m = await new Promise((r) => { const q = db.transaction('captures').objectStore('captures').get(id); q.onsuccess = () => r(q.result); });
              return m.words.map((w) => w.t).join(' '); }""", editor.url.split("#")[1])
            check("correu: cercador, etiquetes i tots els correus", all(t in words for t in ("Cerca", "Destacats", "Remitent 1", "Remitent 60")))
            with editor.expect_download() as dl:
                editor.click("#saveImg")
            mpng = OUT / "correu.png"
            dl.value.save_as(mpng)
            from PIL import Image

            im = Image.open(mpng).convert("RGB")
            sx = im.size[0] / meta["width"]
            side = im.getpixel((int(40 * sx), im.size[1] - int(60 * sx)))
            check("correu: lateral omplert amb el seu color", all(abs(a - b) <= 6 for a, b in zip(side, (246, 248, 252))), str(side))
            check("correu: cap correu repetit", words.count("Remitent 30 ") <= 1 and words.count("Remitent 1 ") == 1)
            shot(editor, "editor-correu")
            editor.close()

            print("\n3c. Correu · diversos panells")
            words_of = """async (id) => { const db = await new Promise((r) => { const q = indexedDB.open('captura'); q.onsuccess = () => r(q.result); });
              const m = await new Promise((r) => { const q = db.transaction('captures').objectStore('captures').get(id); q.onsuccess = () => r(q.result); });
              return m.words.map((w) => w.t).join(' '); }"""
            picker = {}

            def pick_many(points):
                def f(pg):
                    pg.wait_for_selector("[data-captura-ui]", state="attached")
                    pg.wait_for_timeout(300)
                    picker["labels"] = pg.evaluate("[...document.querySelector('[data-captura-ui]').shadowRoot.querySelectorAll('.panel span')].map((s) => s.textContent)")
                    picker["disabled"] = pg.evaluate("document.querySelector('[data-captura-ui]').shadowRoot.querySelector('.bar button.primary').disabled")
                    for x, y in points:
                        pg.mouse.click(x, y)
                    picker["button"] = pg.evaluate("document.querySelector('[data-captura-ui]').shadowRoot.querySelector('.bar button.primary').textContent")
                    pg.screenshot(path=str(OUT / "panells-tria.png"))
                    pg.click(".bar button.primary")
                return f

            editor, meta = capture(page, "panel", pick_many([(100, 45), (700, 400)]))
            print("   etiquetes:", picker["labels"], "· botó:", picker["button"])
            check("tria: capçalera, menú, contingut i lateral identificats", all(k in picker["labels"] for k in ("Capçalera", "Menú", "Contingut", "Lateral")), str(picker["labels"]))
            check("tria: botó desactivat fins que se'n marca un i compta els marcats", picker["disabled"] and picker["button"] == "Captura (2)", picker["button"])
            w = editor.evaluate(words_of, editor.url.split("#")[1])
            check("capçalera + llista: el cercador i tots els correus, sense el menú", "Cerca" in w and "Remitent 60" in w and "Destacats" not in w)
            check("capçalera + llista: una sobre l'altra, amb la llista sencera", abs(meta["height"] - (64 + list_h)) <= 6 and meta["width"] >= 1300, f"{meta['width']}×{meta['height']} vs {64 + list_h}")
            shot(editor, "editor-panells-1")
            editor.close()

            editor, meta = capture(page, "panel", pick_many([(120, 300), (700, 400)]))
            w = editor.evaluate(words_of, editor.url.split("#")[1])
            check("menú + llista: l'un al costat de l'altre", "Destacats" in w and "Remitent 60" in w and "Cerca" not in w and abs(meta["height"] - list_h) <= 6 and meta["width"] < 1366, f"{meta['width']}×{meta['height']}")
            shot(editor, "editor-panells-2")
            editor.close()

            page.close()

        # ── 4. Zona ──
        if not args.only or "region" in args.only:
            print("\n4. Zona arrossegada")
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)

            def drag(pg):
                pg.wait_for_selector("[data-captura-ui]", state="attached")
                pg.wait_for_timeout(200)
                pg.mouse.move(300, 200)
                pg.mouse.down()
                pg.mouse.move(700, 600, steps=8)
                pg.mouse.up()

            editor, meta = capture(page, "region", drag)
            print("   meta:", meta)
            check("mida de la zona", abs(meta["width"] - 400) <= 2 and abs(meta["height"] - 400) <= 2, f"{meta['width']}×{meta['height']}")
            shot(editor, "editor-zona")
            editor.close()
            page.close()

        # ── 5. Neteja i captura ──
        if not args.only or "tidy" in args.only:
            print("\n5. Neteja i captura")
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)

            def tidy(pg):
                pg.wait_for_selector("[data-captura-ui]", state="attached")
                pg.wait_for_timeout(200)
                pg.evaluate("document.querySelector('.ad').scrollIntoView({block:'center'})")
                pg.wait_for_timeout(200)
                box = pg.locator(".ad").bounding_box()
                pg.mouse.move(box["x"] + 50, box["y"] + 20)
                pg.mouse.click(box["x"] + 50, box["y"] + 20)
                pg.wait_for_timeout(100)
                pg.get_by_text("Captura la pàgina").click()

            doc_h_before = page.evaluate("document.documentElement.scrollHeight")
            editor, meta = capture(page, "tidy", tidy)
            check("element tret abans de capturar", meta["height"] < doc_h_before - 40, f"{meta['height']} vs {doc_h_before}")
            check("element restaurat després", page.evaluate("getComputedStyle(document.querySelector('.ad')).display") != "none")
            editor.close()
            page.close()

        # ── 6. Visible ──
        if not args.only or "visible" in args.only:
            print("\n6. El que es veu")
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)
            editor, meta = capture(page, "visible")
            check("una sola presa", meta["shots"] == 1 and meta["height"] == 768, str(meta))
            editor.close()
            page.close()

        # ── 7. Document net ──
        if not args.only or "doc" in args.only:
            print("\n7. Document per imprimir")
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)
            page.bring_to_front()
            tid = tab_id(page.url)
            with ctx.expect_page(timeout=30000) as new:
                res = sw.evaluate("(t) => captura.beginDocument(t)", tid)
            docp = new.value
            docp.wait_for_selector("#content:not([hidden])")
            docp.wait_for_timeout(500)
            h2 = docp.locator("#content h2").count()
            imgs = docp.locator("#content img").count()
            check("document amb els apartats", h2 == 9, str(h2))
            check("document amb imatges", imgs >= 3, str(imgs))
            check("sense capçalera ni bàner", "Capçalera fixa" not in docp.inner_text("#content") and "galetes" not in docp.inner_text("#content"))
            shot(docp, "document-1366")
            pdfp = OUT / "document.pdf"
            docp.emulate_media(media="print")
            shot(docp, "document-print")
            docp.emulate_media(media="screen")
            with docp.expect_download() as dl:
                docp.click("#saveMd")
            md = OUT / "document.md"
            dl.value.save_as(md)
            check("Markdown", md.read_text(encoding="utf-8").count("## ") >= 9)
            docp.close()
            page.close()

        # ── 8. Finestra emergent i biblioteca ──
        if not args.only or "ui" in args.only:
            print("\n8. Finestra emergent i biblioteca")
            pop = ctx.new_page()
            pop.set_viewport_size({"width": 348, "height": 620})
            pop.goto(f"chrome-extension://{ext_id}/popup.html")
            pop.wait_for_timeout(500)
            shot(pop, "popup", full=True)
            foot = pop.evaluate("""() => { const f = document.querySelector('.cc-foot'); return f ? { text: f.innerText, links: [...f.querySelectorAll('a')].map((a) => a.href), img: f.querySelector('img').naturalWidth } : null; }""")
            check("peu de llicència a la finestra emergent", bool(foot) and "Felip Sarroca" in foot["text"] and "ja.cat/felipsarroca" in " ".join(foot["links"]) and "by-nc-sa/4.0" in " ".join(foot["links"]) and foot["img"] > 0 and len([ln for ln in foot["text"].split("\n") if ln.strip()]) == 2, str(foot))
            # Selector d'idioma de la capçalera: canvia l'idioma de seguida i es recorda
            prev = pop.evaluate("chrome.storage.local.get(null)")
            with pop.expect_navigation():
                pop.select_option(".head .lang-pick select", "es")
            pop.wait_for_timeout(400)
            es_title = pop.inner_text("[data-mode=page] strong")
            check("selector d'idioma a la capçalera (passa a castellà)", es_title == "Toda la página", es_title)
            pop.evaluate("(s) => chrome.storage.local.set(s)", prev)
            pop.reload()
            pop.wait_for_timeout(300)
            lib = ctx.new_page()
            lib.goto(f"chrome-extension://{ext_id}/library.html")
            lib.wait_for_timeout(600)
            shot(lib, "biblioteca-1366")
            n_cards = lib.locator(".card").count()
            check("biblioteca amb captures", n_cards >= 1)
            if n_cards >= 2:
                lib.locator(".card input").nth(0).check()
                lib.locator(".card input").nth(1).check()
                lib.wait_for_timeout(200)
                shot(lib, "biblioteca-seleccio")
                with lib.expect_download(timeout=120000) as dl:
                    lib.click("#merge")
                merged = OUT / "unides.pdf"
                dl.value.save_as(merged)
                import pymupdf

                d = pymupdf.open(merged)
                check("unir dues captures en un PDF", d.page_count >= 2, f"{d.page_count} fulls")
                d.close()
            pop.click("#gear")
            pop.wait_for_timeout(300)
            shot(pop, "popup-opcions", full=True)
            pop.close()
            lib.close()

        # ── 9. Editor: anotacions, amagar i ajuda ──
        if not args.only or "editor" in args.only:
            print("\n9. Editor: anotar i amagar")
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)
            editor, meta = capture(page, "visible")
            editor.wait_for_timeout(400)
            box = editor.locator("#overlay").bounding_box()

            def drag(x1, y1, x2, y2):
                editor.mouse.move(box["x"] + x1, box["y"] + y1)
                editor.mouse.down()
                editor.mouse.move(box["x"] + x2, box["y"] + y2, steps=6)
                editor.mouse.up()
                editor.wait_for_timeout(150)

            editor.keyboard.press("o")
            title = editor.evaluate("""() => { const r = document.getElementById('overlay').getBoundingClientRect(); return r.width; }""")
            k = title / 1366  # escala de la vista
            drag(320 * k, 90 * k, 960 * k, 190 * k)  # amaga el títol (a la pàgina: x 400-940, y 100-180)
            editor.keyboard.press("f")
            drag(700, 380, 520, 300)
            editor.keyboard.press("r")
            drag(250, 260, 700, 330)
            editor.keyboard.press("h")
            drag(250, 400, 650, 418)
            editor.keyboard.press("n")
            editor.mouse.click(box["x"] + 230, box["y"] + 270)
            editor.keyboard.press("t")
            editor.mouse.click(box["x"] + 720, box["y"] + 420)
            editor.keyboard.type("Fixa't en aquest apartat")
            editor.mouse.click(box["x"] + 900, box["y"] + 500)
            editor.keyboard.press("Escape")
            editor.wait_for_timeout(300)
            shot(editor, "editor-anotat")
            n_ann = editor.locator("#overlay > *").count()
            check("anotacions dibuixades", n_ann >= 5, str(n_ann))
            with editor.expect_download() as dl:
                editor.click("#savePdf")
            pdf = OUT / "anotat.pdf"
            dl.value.save_as(pdf)
            import pymupdf

            d = pymupdf.open(pdf)
            text = d[0].get_text()
            check("el text amagat no és al PDF", "fàbriques" not in text, text[:120].replace("\n", " "))
            notes = editor.evaluate("[...document.querySelectorAll('#overlay text')].map(t => t.textContent).join(' ')")
            check("text de la nota sencer", "Fixa't en aquest apartat" in notes, notes)
            check("la resta del text sí", "Apartat" in text)
            d.close()
            editor.click("#help")
            editor.wait_for_timeout(300)
            shot(editor, "editor-ajuda")
            editor.keyboard.press("Escape")
            editor.close()
            page.close()

        # ── 11. Retall: desplaçament automàtic, mides exactes, repetir i proporció ──
        if not args.only or "crop" in args.only:
            print("\n11. Retall")
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)
            editor, meta = capture(page, "page")
            editor.wait_for_timeout(400)
            editor.keyboard.press("c")
            editor.wait_for_timeout(200)
            sc = editor.locator("#scroll").bounding_box()
            sh = editor.locator("#sheet").bounding_box()
            editor.mouse.move(sh["x"] + 60, sh["y"] + 60)
            editor.mouse.down()
            editor.mouse.move(sh["x"] + 700, sc["y"] + sc["height"] - 6, steps=6)
            editor.wait_for_timeout(1500)  # quiet a la vora: la vista baixa sola
            editor.mouse.up()
            editor.wait_for_timeout(300)
            hval = int(editor.input_value('#toolOptions input[data-k="h"]')) / args.dpr
            top = editor.evaluate("document.getElementById('scroll').scrollTop")
            check("retall més llarg que la pantalla (desplaçament automàtic)", hval > 2000 and top > 1000, f"alçada {hval}, scroll {top}")
            shot(editor, "retall-arrossegat")
            for k, v in (("x", 120), ("y", 200), ("w", 800), ("h", 1000)):
                # Les caselles van en píxels de la imatge (amb l'escalat de pantalla)
                editor.fill(f'#toolOptions input[data-k="{k}"]', str(round(v * args.dpr)))
                editor.press(f'#toolOptions input[data-k="{k}"]', "Enter")
                editor.wait_for_timeout(120)
            box = editor.evaluate("(() => { const r = document.querySelector('.crop-box'); return [r.getAttribute('x'), r.getAttribute('y'), r.getAttribute('width'), r.getAttribute('height')].map(Number); })()")
            check("mides escrites a mà", box == [120, 200, 800, 1000], str(box))
            vis = editor.evaluate("(() => { const b = document.querySelector('.crop-box').getBoundingClientRect(); const s = document.getElementById('scroll').getBoundingClientRect(); return b.top >= s.top - 2 && b.top < s.bottom; })()")
            check("la vista salta al retall", vis)
            shot(editor, "retall-mides")
            editor.click('#toolOptions input[data-k="w"]')
            editor.wait_for_timeout(150)
            ring = editor.evaluate("""(() => { const i = document.querySelector('#toolOptions input[data-k="w"]'); const cs = getComputedStyle(i);
              const r = i.getBoundingClientRect(); const next = i.closest('label').nextElementSibling.getBoundingClientRect();
              const out = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset); return { out, gap: next.left - r.right }; })()""")
            check("el contorn de la casella no surt fora", ring["out"] <= 0.01, str(ring))
            editor.screenshot(path=str(OUT / "retall-focus.png"), clip={"x": 270, "y": 55, "width": 520, "height": 70})
            editor.evaluate("document.activeElement.blur()")
            editor.keyboard.press("v")
            editor.wait_for_timeout(300)
            zw = editor.evaluate("parseFloat(document.getElementById('sheet').style.width) / 800")
            check("en sortir de Retalla es veu només la part retallada", 0.3 < zw <= 1.01, f"zoom {zw:.2f}")
            editor.wait_for_timeout(500)
            editor.close()
            editor2, _ = capture(page, "page")
            editor2.wait_for_timeout(400)
            editor2.keyboard.press("c")
            editor2.wait_for_timeout(200)
            editor2.locator("#toolOptions button", has_text=re.compile("retall|recorte|crop|recadrage|ritaglio|moztea", re.I)).first.click()
            editor2.wait_for_timeout(300)
            box2 = editor2.evaluate("(() => { const r = document.querySelector('.crop-box'); return [r.getAttribute('x'), r.getAttribute('y'), r.getAttribute('width'), r.getAttribute('height')].map(Number); })()")
            check("repetir l'últim retall en una altra captura", box2 == [120, 200, 800, 1000], str(box2))
            editor2.select_option("#toolOptions select.ratio", index=1)
            editor2.wait_for_timeout(300)
            box3 = editor2.evaluate("(() => { const r = document.querySelector('.crop-box'); return [r.getAttribute('width'), r.getAttribute('height')].map(Number); })()")
            check("proporció A4 vertical", abs(box3[0] / box3[1] - 210 / 297) < 0.01, str(box3))
            # Estirar la vora dreta amb la proporció fixa
            editor2.evaluate("document.querySelector('.crop-handle[data-crop=\"se\"]').scrollIntoView({block: 'center'})")
            editor2.wait_for_timeout(200)
            hd = editor2.locator('.crop-handle[data-crop="se"]').bounding_box()
            editor2.mouse.move(hd["x"] + hd["width"] / 2, hd["y"] + hd["height"] / 2)
            editor2.mouse.down()
            editor2.mouse.move(hd["x"] - 80, hd["y"] - 40, steps=5)
            editor2.mouse.up()
            editor2.wait_for_timeout(300)
            box4 = editor2.evaluate("(() => { const r = document.querySelector('.crop-box'); return [r.getAttribute('width'), r.getAttribute('height')].map(Number); })()")
            check("la cantonada manté la proporció", box4[0] < box3[0] and abs(box4[0] / box4[1] - 210 / 297) < 0.01, str(box4))
            shot(editor2, "retall-a4")
            editor2.close()
            page.close()

        # ── 12. Millores: benvinguda, compte enrere, mides, teclat, fulls en imatges, estalvi de tinta i biblioteca ──
        if not args.only or "extra" in args.only:
            print("\n12. Benvinguda, compte enrere, mides, teclat, imatges per full, tinta i biblioteca")
            set_settings = "(patch) => chrome.storage.local.get('captura_settings_v1').then((r) => chrome.storage.local.set({ captura_settings_v1: { ...(r.captura_settings_v1 || {}), ...patch } }))"
            # Benvinguda (s'obre sola en instal·lar)
            opened = []
            for _ in range(20):  # la pestanya s'obre en instal·lar-se, pot trigar un moment
                opened = sw.evaluate("chrome.runtime.getContexts({ contextTypes: ['TAB'] }).then((cs) => cs.map((c) => c.documentUrl))")
                if any("welcome.html" in u for u in opened):
                    break
                ctx.pages[0].wait_for_timeout(250) if ctx.pages else None
            check("benvinguda oberta en instal·lar", any("welcome.html" in u for u in opened), str(opened)[:200])
            welcome = ctx.new_page()
            welcome.goto(f"chrome-extension://{ext_id}/welcome.html")
            if welcome:
                welcome.set_viewport_size({"width": 1366, "height": 768})
                welcome.reload()
                welcome.wait_for_timeout(500)
                fits = welcome.evaluate("document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth")
                check("benvinguda cap a 1366 × 768", fits)
                shot(welcome, "benvinguda-1366")
                welcome.set_viewport_size({"width": 390, "height": 800})
                welcome.wait_for_timeout(300)
                shot(welcome, "benvinguda-mobil", full=True)
                check("benvinguda sense desplaçament horitzontal en estret", welcome.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                welcome.close()
            # Compte enrere
            pop = ctx.new_page()
            pop.set_viewport_size({"width": 348, "height": 640})
            pop.goto(f"chrome-extension://{ext_id}/popup.html")
            pop.wait_for_timeout(400)
            pop.click('#delaySeg [data-delay="3"]')
            pop.wait_for_timeout(200)
            delay = sw.evaluate("chrome.storage.local.get('captura_settings_v1').then((r) => r.captura_settings_v1.delay)")
            check("compte enrere desat", delay == 3, str(delay))
            shot(pop, "popup-compte-enrere", full=True)
            pop.close()
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)
            import time

            t0 = time.time()
            seen = {"count": False}

            def watch(pg):
                pg.wait_for_timeout(1200)
                seen["count"] = pg.evaluate("(() => { const h = document.querySelector('[data-captura-ui]'); return !!(h && h.shadowRoot && h.shadowRoot.querySelector('.count')); })()")

            editor, meta = capture(page, "visible", watch)
            elapsed = time.time() - t0
            check("es veu el compte enrere a la pàgina", seen["count"])
            check("espera abans de capturar", elapsed >= 3, f"{elapsed:.1f} s")
            sw.evaluate(set_settings, {"delay": 0})
            # Mides de les anotacions i fletxes del teclat
            editor.wait_for_timeout(300)
            box = editor.locator("#overlay").bounding_box()
            editor.keyboard.press("f")
            editor.locator("#toolOptions .sizes button").nth(2).click()
            editor.mouse.move(box["x"] + 200, box["y"] + 200)
            editor.mouse.down()
            editor.mouse.move(box["x"] + 420, box["y"] + 260, steps=5)
            editor.mouse.up()
            editor.wait_for_timeout(200)
            sw_big = editor.evaluate("Number(document.querySelector('#overlay g.ann line').getAttribute('stroke-width'))")
            editor.locator("#toolOptions .sizes button").nth(0).click()
            editor.mouse.move(box["x"] + 200, box["y"] + 320)
            editor.mouse.down()
            editor.mouse.move(box["x"] + 420, box["y"] + 380, steps=5)
            editor.mouse.up()
            editor.wait_for_timeout(200)
            sw_thin = editor.evaluate("Number([...document.querySelectorAll('#overlay g.ann line')].slice(-2)[0].getAttribute('stroke-width'))")
            check("gruix gruixut i fi", sw_big > sw_thin * 2, f"{sw_big} / {sw_thin}")
            editor.keyboard.press("t")
            editor.locator("#toolOptions .sizes button").nth(2).click()
            editor.mouse.click(box["x"] + 600, box["y"] + 200)
            editor.keyboard.type("Gran")
            editor.keyboard.press("Enter")
            editor.wait_for_timeout(200)
            fs = editor.evaluate("Number([...document.querySelectorAll('#overlay text.ann')].pop().getAttribute('font-size'))")
            check("text gran", fs > 30, str(fs))
            shot(editor, "editor-mides")
            # Seleccionar la fletxa gruixuda i moure-la amb el teclat
            editor.keyboard.press("v")
            first = editor.locator("#overlay g.ann").first
            fb = first.bounding_box()
            editor.mouse.click(fb["x"] + fb["width"] / 2, fb["y"] + fb["height"] / 2)
            editor.wait_for_timeout(150)
            x_before = editor.evaluate("Number(document.querySelector('#overlay g.ann line').getAttribute('x1'))")
            for _ in range(3):
                editor.keyboard.press("ArrowRight")
            editor.keyboard.press("Shift+ArrowRight")
            editor.wait_for_timeout(150)
            x_after = editor.evaluate("Number(document.querySelector('#overlay g.ann line').getAttribute('x1'))")
            check("fletxes del teclat mouen 1 px i 10 px", abs(x_after - x_before - 13) < 0.01, f"{x_before} → {x_after}")
            editor.wait_for_timeout(1000)
            editor.keyboard.press("Control+z")
            editor.wait_for_timeout(150)
            x_undo = editor.evaluate("Number(document.querySelector('#overlay g.ann line').getAttribute('x1'))")
            check("un sol Desfés torna enrere tot el moviment", abs(x_undo - x_before) < 0.01, f"{x_undo}")
            # Retall amb el teclat
            editor.keyboard.press("Escape")
            editor.keyboard.press("c")
            editor.fill('#toolOptions input[data-k="h"]', str(round(400 * args.dpr)))
            editor.press('#toolOptions input[data-k="h"]', "Enter")
            editor.fill('#toolOptions input[data-k="y"]', str(round(100 * args.dpr)))
            editor.press('#toolOptions input[data-k="y"]', "Enter")
            editor.evaluate("document.activeElement.blur()")
            y0 = editor.evaluate("Number(document.querySelector('.crop-box').getAttribute('y'))")
            editor.keyboard.press("ArrowDown")
            editor.keyboard.press("Alt+ArrowDown")
            editor.wait_for_timeout(150)
            y1, h1 = editor.evaluate("(() => { const r = document.querySelector('.crop-box'); return [Number(r.getAttribute('y')), Number(r.getAttribute('height'))]; })()")
            check("retall amb les fletxes (moure i canviar la mida)", y1 == y0 + 1 and h1 == 401, f"y {y0}→{y1}, alçada {h1}")
            editor.close()
            page.close()
            # Imatges per full
            page = ctx.new_page()
            page.goto(f"{BASE}/long.html")
            page.wait_for_timeout(300)
            editor, meta = capture(page, "page")
            editor.wait_for_timeout(500)
            editor.check("#imgSplit")
            editor.wait_for_timeout(300)
            summary = editor.inner_text("#imgSummary")
            downloads = []
            editor.on("download", lambda d: downloads.append(d))
            editor.click("#saveImg")
            editor.wait_for_timeout(6000)
            n_pdf = int(re.search(r"(\d+)", summary.split("·")[-1]).group(1)) if "·" in summary else 0
            check("una imatge per full", len(downloads) >= 2 and len(downloads) == n_pdf, f"{len(downloads)} imatges, resum «{summary}»")
            names = sorted(d.suggested_filename for d in downloads)
            check("noms de fitxer per full", len(set(names)) == len(names) and all(re.search(r" - \D*\d+\D* - ", n) for n in names), names[0] if names else "")
            editor.uncheck("#imgSplit")
            editor.close()
            page.close()
            # Estalvi de tinta
            page = ctx.new_page()
            page.goto(f"{BASE}/dark.html")
            page.wait_for_timeout(300)
            editor, meta = capture(page, "page")
            editor.wait_for_timeout(500)
            import pymupdf

            def pdf_stats(name):
                with editor.expect_download(timeout=120000) as dl:
                    editor.click("#savePdf")
                f = OUT / name
                dl.value.save_as(f)
                d = pymupdf.open(f)
                pix = d[0].get_pixmap(dpi=50)
                d[0].get_pixmap(dpi=70).save(OUT / (name + ".png"))
                sam = pix.samples
                n = pix.width * pix.height
                lum = sum(sam[i] * 0.2126 + sam[i + 1] * 0.7152 + sam[i + 2] * 0.0722 for i in range(0, len(sam), pix.n)) / n / 255
                black = sum(1 for i in range(0, len(sam), pix.n) if sam[i] < 30 and sam[i + 1] < 30 and sam[i + 2] < 30)
                text = d[0].get_text()
                d.close()
                return lum, black, text

            lum0, _, _ = pdf_stats("fosc.pdf")
            editor.check("#inkSaver")
            editor.wait_for_timeout(300)
            lum1, black1, text1 = pdf_stats("fosc-tinta.pdf")
            check("estalvi de tinta: fons blanc", lum0 < 0.35 and lum1 > 0.75, f"lluminositat {lum0:.2f} → {lum1:.2f}")
            check("estalvi de tinta: la imatge no s'inverteix", black1 > 400, f"{black1} píxels negres")
            check("estalvi de tinta: text cercable", "Paràgraf" in text1)
            editor.uncheck("#inkSaver")
            editor.close()
            page.close()
            # Biblioteca: cercar, canviar el nom i seleccionar
            lib = ctx.new_page()
            lib.goto(f"chrome-extension://{ext_id}/library.html")
            lib.wait_for_timeout(600)
            total = lib.locator(".card").count()
            lib.fill("#search", "fosca")
            lib.wait_for_timeout(200)
            check("cercar captures (sense accents ni majúscules)", lib.locator(".card").count() == 1 and total > 1, f"{lib.locator('.card').count()} de {total}")
            lib.locator(".card .ren").first.click()
            lib.keyboard.press("Control+a")
            lib.keyboard.type("Nit fosca reanomenada")
            lib.keyboard.press("Enter")
            lib.wait_for_timeout(300)
            check("canviar el nom", lib.locator(".card .meta strong").first.inner_text() == "Nit fosca reanomenada")
            lib.fill("#search", "")
            lib.wait_for_timeout(200)
            lib.select_option("#pickSel", "all")
            lib.wait_for_timeout(200)
            check("seleccionar-les totes", lib.locator(".card.on").count() == total, f"{lib.locator('.card.on').count()} de {total}")
            shot(lib, "biblioteca-cerca")
            lib.select_option("#pickSel", "none")
            lib.wait_for_timeout(200)
            check("treure la selecció", lib.locator(".card.on").count() == 0)
            lib.select_option("#pickSel", "month")
            lib.wait_for_timeout(200)
            check("les antigues (cap encara)", lib.locator(".card.on").count() == 0)
            lib.close()

        # ── 10. Pàgina real (opcional) ──
        if args.url:
            print("\n10. Pàgina real:", args.url)
            page = ctx.new_page()
            page.goto(args.url, wait_until="networkidle")
            page.wait_for_timeout(800)
            doc_h = page.evaluate("document.documentElement.scrollHeight")
            editor, meta = capture(page, "page")
            print("   meta:", meta)
            check("real: alçada completa o limitada", meta["height"] >= min(doc_h, 50000) - 50 or meta["truncated"], f"{meta['height']} vs {doc_h}")
            with editor.expect_download(timeout=180000) as dl:
                editor.click("#savePdf")
            pdf = OUT / "real.pdf"
            dl.value.save_as(pdf)
            with editor.expect_download(timeout=180000) as dl:
                editor.click("#saveImg")
            dl.value.save_as(OUT / "real.png")
            import pymupdf

            d = pymupdf.open(pdf)
            print("   PDF:", d.page_count, "fulls,", pdf.stat().st_size // 1024, "kB")
            for i in range(min(d.page_count, 4)):
                d[i].get_pixmap(dpi=60).save(OUT / f"real-p{i + 1}.png")
            check("real: PDF cercable", len(d[0].get_text()) > 200)
            d.close()
            editor.close()
            page.bring_to_front()
            tid = tab_id(page.url)
            with ctx.expect_page(timeout=60000) as new:
                sw.evaluate("(t) => captura.beginDocument(t)", tid)
            docp = new.value
            docp.wait_for_selector("#content:not([hidden])", timeout=60000)
            docp.wait_for_timeout(800)
            shot(docp, "real-document")
            check("real: document amb text", len(docp.inner_text("#content")) > 2000)
            docp.close()
            page.close()

        for pg in ctx.pages:
            if "chrome-extension://" in pg.url:
                try:
                    page_errors.extend(f"{pg.url.split('/')[-1]}: {e}" for e in pg.evaluate("window.__capturaErrors || []"))
                except Exception:
                    pass
        check("cap error a les pàgines de l'extensió", not page_errors, "; ".join(page_errors[:3]))
        ctx.close()


try:
    run()
finally:
    httpd.shutdown()
    shutil.rmtree(ext, ignore_errors=True)
    shutil.rmtree(profile, ignore_errors=True)
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} comprovacions correctes. Resultats a {OUT}")
    sys.exit(1 if fails else 0)
