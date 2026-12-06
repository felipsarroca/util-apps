# SPDX-License-Identifier: AGPL-3.0-or-later
"""Proves reals de Pas a pas en un Chromium amb l'extensió carregada.

    python tests/e2e/run_e2e.py [--headed] [--dpr 1.25] [--out CARPETA] [--lang ca]

Fa servir una còpia de extension/ amb el permís <all_urls> ja concedit (només per a les proves).
Enregistra una tasca en una aula virtual fictícia, comprova els passos i les instruccions, prova l'editor
(textos, consells, ordre, imatges, desfer, idioma, presentació) i totes les exportacions, i desa captures de
pantalla de cada pantalla a 1366 × 768 i a 1920 × 1080.
"""
import argparse
import functools
import http.server
import json
import shutil
import socketserver
import sys
import tempfile
import threading
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(__file__).resolve().parent / "fixtures"

ap = argparse.ArgumentParser()
ap.add_argument("--headed", action="store_true")
ap.add_argument("--dpr", type=float, default=1.25)
ap.add_argument("--out", default=str(Path(tempfile.gettempdir()) / "pasapas-e2e"))
ap.add_argument("--lang", default="ca")
args = ap.parse_args()
OUT = Path(args.out)
OUT.mkdir(parents=True, exist_ok=True)

results: list[tuple[str, bool, str]] = []
page_errors: list[str] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, ok, detail))
    print(("  OK   " if ok else "  FAIL ") + name + (f" — {detail}" if detail else ""))


handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(FIXTURES))
handler.log_message = lambda *a, **k: None  # type: ignore
httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
PORT = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{PORT}"

ext = Path(tempfile.mkdtemp(prefix="pasapas-ext-"))
shutil.copytree(ROOT / "extension", ext, dirs_exist_ok=True)
manifest = json.loads((ext / "manifest.json").read_text(encoding="utf-8"))
manifest["host_permissions"] = ["<all_urls>"]
(ext / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
profile = Path(tempfile.mkdtemp(prefix="pasapas-profile-"))

READ_GUIDE = """async (id) => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('pasapas'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return await new Promise((res) => { const r = db.transaction('guides').objectStore('guides').get(id); r.onsuccess = () => { const g = r.result; if (g) delete g.thumb; res(g); }; });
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
            permissions=["clipboard-read", "clipboard-write"],
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", f"--force-device-scale-factor={args.dpr}"],
        )

        def watch_errors(pg):
            pg.on("pageerror", lambda e: page_errors.append(f"{pg.url.split('/')[-1]}: {e}"))
            pg.on("console", lambda m: page_errors.append(f"{pg.url.split('/')[-1]}: {m.text}") if m.type == "error" and "chrome-extension://" in pg.url else None)

        ctx.on("page", watch_errors)
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker")
        ext_id = sw.url.split("/")[2]
        ext_url = f"chrome-extension://{ext_id}"
        print("Extensió carregada:", ext_id)
        sw.evaluate("(l) => chrome.storage.local.set({ pasapas_settings_v1: { lang: l } })", args.lang)
        ctx.wait_for_event("page", timeout=8000) if len(ctx.pages) < 2 else None
        # La benvinguda s'obre sola en instal·lar
        welcome = next((pg for pg in ctx.pages if "welcome.html" in pg.url), None)
        check("benvinguda en instal·lar", welcome is not None)
        if welcome:
            welcome.reload()
            welcome.wait_for_timeout(500)
            welcome.screenshot(path=str(OUT / "benvinguda-1366.png"))
            check("benvinguda: permís ja concedit", welcome.locator("#permOk").is_visible())
            welcome.close()

        def tab_id(url: str) -> int:
            return sw.evaluate("async (u) => (await chrome.tabs.query({ url: u }))[0].id", url)

        def bar(page, sel: str):
            return page.locator(f"pasapas-bar").evaluate_handle("h => h")  # la barra té shadow DOM tancat

        # ── 1. Enregistrament ──
        print("\n1. Enregistrament en una aula virtual fictícia")
        page = ctx.new_page()
        page.goto(f"{BASE}/aula.html")
        page.wait_for_timeout(300)
        res = sw.evaluate("(t) => pasapas.start(t)", tab_id(page.url))
        check("comença", bool(res.get("ok")), str(res))
        page.wait_for_selector("pasapas-bar", state="attached", timeout=5000)
        check("barra d'enregistrament visible", page.locator("pasapas-bar").is_visible())
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT / "enregistrant.png"))

        def act(fn, wait=700):
            fn()
            page.wait_for_timeout(wait)

        act(lambda: page.click("#crea"))
        act(lambda: page.click("#titol"))
        act(lambda: page.keyboard.type("Revolució Industrial", delay=10))
        act(lambda: page.click("#instr"))
        act(lambda: page.keyboard.type("Llegiu el text i responeu les preguntes.", delay=5))
        act(lambda: page.click("#grup"))
        act(lambda: page.select_option("#grup", "3r B"))
        act(lambda: page.click("#clau"))
        act(lambda: page.keyboard.type("secret123", delay=10))
        act(lambda: page.click("text=Avisa l'alumnat per correu"))
        act(lambda: page.click("#mes"))
        # En pausa: aquest clic no s'ha de guardar
        sw.evaluate("() => pasapas.setPaused(true)")
        page.wait_for_timeout(300)
        act(lambda: page.click("h2"))
        sw.evaluate("() => pasapas.setPaused(false)")
        page.wait_for_timeout(300)
        act(lambda: page.click("#desa"))
        with page.expect_navigation():
            page.click("#veure")
        page.wait_for_selector("pasapas-bar", state="attached", timeout=5000)
        page.wait_for_timeout(800)
        act(lambda: page.click("#lliurades"))
        act(lambda: page.click("#cerca"))
        act(lambda: page.keyboard.type("obrer", delay=10))
        act(lambda: page.keyboard.press("Enter"))
        sw.evaluate("() => pasapas.manualCapture()")
        page.wait_for_timeout(900)
        rec = sw.evaluate("() => pasapas.getRec()")
        guide_id = rec["guideId"]
        with ctx.expect_page(timeout=20000) as new:
            sw.evaluate("() => pasapas.finish()")
        editor = new.value
        editor.wait_for_selector("#sheet:not([hidden])", timeout=20000)
        check("barra retirada en acabar", page.locator("pasapas-bar").count() == 0)
        g = editor.evaluate(READ_GUIDE, guide_id)
        kinds = [f"{s['kind']}:{s.get('target', '')}:{s.get('label', '')}" for s in g["steps"]]
        print("   passos:", *kinds, sep="\n     ")
        expect = [
            "open::", "click:button:Crea", "type:field:Títol", "type:field:Instruccions", "select:list:Grup", "type:field:Contrasenya de la tasca",
            "check:checkbox:Avisa l'alumnat per correu", "click:button:Més opcions", "click:button:Desa la tasca", "click:link:Veure les tasques",
            "click:tab:Lliurades", "type:field:Cerca una tasca", "key:field:Cerca una tasca", "capture::",
        ]
        check("seqüència de passos", kinds == expect, f"{len(kinds)} passos")
        check("cap text escrit guardat (opció desactivada)", all(not s.get("value") or s["kind"] == "select" for s in g["steps"]))
        check("llista: opció triada", any(s.get("value") == "3r B" for s in g["steps"]))
        check("captures dels passos", sum(1 for s in g["steps"] if s.get("shot")) == 13, str(sum(1 for s in g["steps"] if s.get("shot"))))
        check("la tecla no porta captura (no mostra el text escrit)", not next(s for s in g["steps"] if s["kind"] == "key").get("shot"))
        check("títol automàtic", g["title"] == "Aula virtual · Ciències socials 3r", g["title"])
        texts = editor.eval_on_selector_all(".step .text", "els => els.map(e => e.textContent)")
        check("instruccions en català", texts[1] == "Fes clic al botó «Crea»." and texts[2] == "Escriu al camp «Títol»." and texts[4] == "Tria «3r B» a la llista «Grup».", " | ".join(texts[:5]))
        check("instrucció de la pestanya", "Obre la pestanya «Lliurades»." in texts, texts[10] if len(texts) > 10 else "")

        # ── 2. Editor ──
        print("\n2. Editor")
        editor.wait_for_timeout(1200)
        imgs_ok = editor.evaluate("() => [...document.querySelectorAll('.shot img')].filter(i => i.naturalWidth > 0).length")
        check("imatges dibuixades", imgs_ok == 13, str(imgs_ok))
        editor.screenshot(path=str(OUT / "editor-1366.png"))
        editor.screenshot(path=str(OUT / "editor-1366-sencer.png"), full_page=True)
        overflow = editor.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("sense desplaçament horitzontal a 1366", overflow <= 0, str(overflow))
        editor.locator("#titleBox").fill("Com crear una tasca a l'aula virtual")
        editor.locator(".step").nth(1).locator(".text").fill("Fes clic al botó verd «Crea».")
        editor.wait_for_timeout(300)
        check("botó per tornar a la instrucció automàtica", editor.locator(".step").nth(1).locator(".reset-text").is_visible())
        editor.locator(".step").nth(2).hover()
        editor.locator(".step").nth(2).locator('[data-act="tip"]').click()
        editor.keyboard.type("Posa un títol curt i clar.")
        editor.locator(".step").nth(5).hover()
        editor.locator(".step").nth(5).locator('[data-act="warn"]').click()
        editor.keyboard.type("No comparteixis mai la contrasenya.")
        n_before = editor.locator(".step").count()
        editor.locator(".step").nth(7).hover()
        editor.locator(".step").nth(7).locator('[data-act="del"]').click()
        editor.wait_for_timeout(200)
        check("esborrar un pas", editor.locator(".step").count() == n_before - 1)
        editor.locator("#undo").click()
        editor.wait_for_timeout(300)
        check("desfer", editor.locator(".step").count() == n_before)
        editor.locator(".step").nth(3).hover()
        editor.locator(".step").nth(3).locator('[data-act="up"]').click()
        editor.wait_for_timeout(200)
        t3 = editor.locator(".step").nth(2).locator(".text").text_content()
        check("canviar l'ordre", t3 == "Escriu al camp «Instruccions».", t3)
        editor.locator("#undo").click()
        editor.wait_for_timeout(300)
        # Idioma de la guia
        editor.select_option("#guideLang", "es")
        editor.wait_for_timeout(300)
        t4 = editor.locator(".step").nth(4).locator(".text").text_content()
        check("idioma de la guia: castellà", t4 == "Elige «3r B» en la lista «Grup».", t4)
        t1 = editor.locator(".step").nth(1).locator(".text").text_content()
        check("el text escrit a mà es manté", t1 == "Fes clic al botó verd «Crea».", t1)
        editor.select_option("#guideLang", "ca")
        # Amaga informació: el botó de la imatge obre l'editor amb l'eina d'amagar ja triada
        shot2 = editor.locator(".step").nth(2).locator(".shot")
        shot2.hover()
        shot2.locator('[data-a="hide"]').click()
        editor.wait_for_selector("#imgDlg[open]")
        editor.wait_for_timeout(400)
        check("«Amaga informació» obre l'eina d'amagar", editor.locator('#imgTools [data-tool="hide"][aria-pressed="true"]').count() == 1)
        box = editor.locator("#imgOverlay").bounding_box()
        editor.mouse.move(box["x"] + box["width"] * 0.1, box["y"] + box["height"] * 0.05)
        editor.mouse.down()
        editor.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.12, steps=6)
        editor.mouse.up()
        editor.wait_for_timeout(200)
        editor.screenshot(path=str(OUT / "editor-imatge.png"))
        check("zona amagada dibuixada", editor.locator("#imgOverlay .ov.hide").count() == 1)
        editor.locator("#imgDone").click()
        editor.wait_for_timeout(900)
        g2 = editor.evaluate(READ_GUIDE, guide_id)
        check("zona amagada desada", len(g2["steps"][2].get("edits", {}).get("hides", [])) == 1)
        editor.locator(".step").nth(2).screenshot(path=str(OUT / "editor-difuminat.png"))
        check("consell desat", (g2["steps"][2].get("note") or {}).get("text") == "Posa un títol curt i clar.")
        # Aparença
        editor.locator("#lookBtn").click()
        editor.wait_for_timeout(200)
        editor.screenshot(path=str(OUT / "editor-aparenca.png"))
        editor.locator('#modeSeg [data-v="full"]').click()
        editor.wait_for_timeout(800)
        editor.locator('#modeSeg [data-v="zoom"]').click()
        editor.locator("#lookBtn").click()
        editor.wait_for_timeout(800)
        editor.locator("#exportMenuBtn").click()
        editor.wait_for_timeout(200)
        editor.screenshot(path=str(OUT / "editor-exporta.png"))
        editor.keyboard.press("Escape")

        # ── 3. Exportació ──
        print("\n3. Exportació")
        downloads = {}
        for fmt in ("pdf", "docx", "html", "md", "pasapas"):
            editor.locator("#exportMenuBtn").click()
            with editor.expect_download(timeout=30000) as dl:
                editor.locator(f'#exportMenu [data-f="{fmt}"]').click()
            path = OUT / dl.value.suggested_filename
            dl.value.save_as(path)
            downloads[fmt] = path
            check(f"exporta {fmt}", path.stat().st_size > 20000, f"{path.name} · {path.stat().st_size // 1024} kB")
        pdf = downloads["pdf"].read_bytes()
        import re
        pages = int(re.search(rb"/Type /Pages /Kids \[[^\]]*\] /Count (\d+)", pdf).group(1))
        check("PDF de diverses pàgines", pages >= 3, f"{pages} pàgines")
        check("PDF amb el títol nou", b"Com crear una tasca" in pdf)
        try:
            import fitz  # type: ignore
            doc = fitz.open(downloads["pdf"])
            for i in range(min(2, doc.page_count)):
                doc[i].get_pixmap(dpi=80).save(str(OUT / f"pdf-full-{i + 1}.png"))
            check("PDF llegible (PyMuPDF)", "Posa un títol curt i clar." in "".join(pg.get_text() for pg in doc))
        except ImportError:
            pass
        try:
            import docx  # type: ignore
            d = docx.Document(downloads["docx"])
            paras = "\n".join(p.text for p in d.paragraphs)
            check("Word s'obre (python-docx)", "Escriu al camp «Títol»." in paras and len(d.inline_shapes) == 13, f"{len(d.inline_shapes)} imatges")
        except ImportError:
            pass
        with zipfile.ZipFile(downloads["md"]) as z:
            names = z.namelist()
            check("Markdown amb imatges", any(n.endswith(".md") for n in names) and sum(n.startswith("imatges/") for n in names) == 13, str(len(names)))
        hp = ctx.new_page()
        hp.goto(downloads["html"].as_uri())
        hp.wait_for_timeout(400)
        hp.screenshot(path=str(OUT / "html-exportat.png"))
        check("pàgina web autònoma", hp.locator("img").count() == 13 and hp.locator(".step").count() == 14)
        hp.close()
        editor.bring_to_front()
        editor.locator("#exportMenuBtn").click()
        editor.locator('#exportMenu [data-f="copy"]').click()
        clip = 0
        for _ in range(12):
            editor.wait_for_timeout(500)
            clip = editor.evaluate("async () => { const items = await navigator.clipboard.read(); if (!items[0]?.types.includes('text/html')) return 0; const b = await items[0].getType('text/html'); return (await b.text()).length; }")
            if clip:
                break
        check("copia per enganxar", clip > 10000, f"{clip // 1024} kB d'HTML")

        # ── 4. Presentació ──
        print("\n4. Presentació")
        editor.locator("#presentBtn").click()
        editor.wait_for_timeout(900)
        editor.keyboard.press("ArrowRight")
        editor.keyboard.press("ArrowRight")
        editor.wait_for_timeout(700)
        editor.screenshot(path=str(OUT / "presentacio.png"))
        check("presentació: pas 3", editor.locator("#prNum").text_content() == "3")
        editor.keyboard.press("Escape")
        editor.wait_for_timeout(400)
        check("presentació tancada", editor.locator("#presenter").is_hidden())

        # ── 5. Mides de pantalla ──
        print("\n5. Mides de pantalla")
        for w, h in ((1920, 1080), (1280, 720), (1024, 700), (760, 900)):
            editor.set_viewport_size({"width": w, "height": h})
            editor.wait_for_timeout(300)
            ov = editor.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            tb = editor.evaluate("() => { const t = document.querySelector('.topbar'); return t.scrollWidth - t.clientWidth; }")
            check(f"editor {w}×{h} sense retalls", ov <= 0 and tb <= 0, f"{ov} / {tb}")
            editor.screenshot(path=str(OUT / f"editor-{w}.png"))
        editor.set_viewport_size({"width": 1366, "height": 768})

        # ── 6. Biblioteca, importació, finestra emergent ──
        print("\n6. Biblioteca i finestra emergent")
        lib = ctx.new_page()
        lib.goto(f"{ext_url}/library.html")
        lib.wait_for_selector(".card")
        with lib.expect_navigation():
            lib.locator("#importFile").set_input_files(str(downloads["pasapas"]))
        lib.wait_for_selector("#sheet:not([hidden])")
        check("importa un fitxer .pasapas", lib.locator(".step").count() == 14)
        lib.goto(f"{ext_url}/library.html")
        lib.wait_for_selector(".card")
        lib.wait_for_timeout(300)
        lib.screenshot(path=str(OUT / "biblioteca.png"))
        check("biblioteca: dues guies", lib.locator(".card").count() == 2)
        pop = ctx.new_page()
        pop.set_viewport_size({"width": 348, "height": 600})
        pop.goto(f"{ext_url}/popup.html")
        pop.wait_for_timeout(500)
        pop.screenshot(path=str(OUT / "popup.png"), full_page=True)
        check("finestra emergent: guies recents", pop.locator(".recent-item").count() == 2)
        pop.locator("#gear").click()
        pop.wait_for_timeout(200)
        pop.screenshot(path=str(OUT / "popup-opcions.png"), full_page=True)
        # Finestra emergent mentre s'enregistra
        page.bring_to_front()
        sw.evaluate("(t) => pasapas.start(t)", tab_id(page.url))
        page.wait_for_timeout(600)
        pop.goto(f"{ext_url}/popup.html")
        pop.wait_for_timeout(800)
        pop.screenshot(path=str(OUT / "popup-enregistrant.png"), full_page=True)
        check("finestra emergent: enregistrant", pop.locator("#recording").is_visible())
        sw.evaluate("() => pasapas.discard()")
        page.wait_for_timeout(500)
        check("descartar: barra retirada", page.locator("pasapas-bar").count() == 0)
        pop.close()

        # ── 7. Menús que s'obren amb el ratolí i desplaçaments ──
        print("\n7. Menús de ratolí i desplaçaments")
        mp = ctx.new_page()
        mp.goto(f"{BASE}/menu.html")
        mp.wait_for_timeout(300)
        sw.evaluate("(t) => pasapas.start(t)", tab_id(mp.url))
        mp.wait_for_selector("pasapas-bar", state="attached", timeout=5000)
        mp.wait_for_timeout(600)
        mp.hover("#inici")
        mp.wait_for_timeout(150)
        mp.hover("#recursos")
        mp.wait_for_timeout(400)
        mp.click("#rubriques", delay=120)
        mp.wait_for_timeout(700)
        mp.hover("#mes")
        mp.wait_for_timeout(400)
        mp.click("#arxiva", delay=120)  # un clic humà dura una mica: la captura arriba abans que el menú es tanqui
        mp.wait_for_timeout(700)
        mp.mouse.move(600, 400)
        for _ in range(6):
            mp.mouse.wheel(0, 400)
            mp.wait_for_timeout(120)
        mp.wait_for_timeout(500)
        mp.click("#envia", delay=120)
        mp.wait_for_timeout(900)
        rec2 = sw.evaluate("() => pasapas.getRec()")
        with ctx.expect_page(timeout=20000) as new2:
            sw.evaluate("() => pasapas.finish()")
        ed2 = new2.value
        ed2.wait_for_selector("#sheet:not([hidden])", timeout=20000)
        g3 = ed2.evaluate(READ_GUIDE, rec2["guideId"])
        kinds2 = [f"{s['kind']}:{s.get('target', '')}:{s.get('label', '')}:{s.get('value', '')}" for s in g3["steps"]]
        print("   passos:", *kinds2, sep="\n     ")
        expect2 = [
            "open:::", "hover:link:Recursos:", "click:link:Rúbriques:", "hover:button:Més accions:", "click:menu:Arxiva:",
            "scroll:button:Envia la sol·licitud:down", "click:button:Envia la sol·licitud:",
        ]
        check("menús de ratolí i desplaçament", kinds2 == expect2, f"{len(kinds2)} passos")
        texts2 = ed2.locator(".step .text").all_text_contents()
        check("instruccions noves", "Passa el ratolí per sobre de «Recursos»." in texts2 and "Desplaça't cap avall fins a veure «Envia la sol·licitud»." in texts2, " | ".join(texts2[:4]))
        check("sense captura als passos de ratolí i desplaçament", all(not s.get("shot") for s in g3["steps"] if s["kind"] in ("hover", "scroll")))
        ed2.screenshot(path=str(OUT / "editor-ratoli.png"), full_page=True)
        ed2.close()
        mp.close()

        # ── 8. Apartats, índex i estils ──
        print("\n8. Apartats, índex i estils")
        editor.bring_to_front()
        for idx, title in ((1, "Prepara la tasca"), (7, "Publica-la i revisa-la")):
            btn = editor.locator(".inserter").nth(idx - 1).locator('[data-k="section"]')
            btn.scroll_into_view_if_needed()
            btn.hover()
            editor.wait_for_timeout(200)
            editor.screenshot(path=str(OUT / "editor-afegeix-apartat.png")) if idx == 1 else None
            btn.click()
            editor.wait_for_timeout(300)
            editor.keyboard.type(title, delay=5)
            editor.keyboard.press("Enter")
            editor.wait_for_timeout(300)
        check("apartats afegits", editor.locator(".section").count() == 2)
        check("numeració sense apartats", editor.locator(".step .num").nth(6).evaluate("e => e.firstChild.textContent") == "7")
        editor.wait_for_timeout(600)
        for style in ("kids", "sober", "modern"):
            editor.locator("#lookBtn").click()
            editor.locator(f'#styleSeg [data-v="{style}"]').click()
            editor.locator("#lookBtn").click()
            editor.wait_for_timeout(900)
            check(f"estil {style} a l'editor", editor.locator(f"#sheet.st-{style}").count() == 1)
            editor.evaluate("() => window.scrollTo(0, 0)")
            editor.screenshot(path=str(OUT / f"estil-{style}-editor.png"))
            files = {}
            for fmt in ("pdf", "html"):
                editor.locator("#exportMenuBtn").click()
                with editor.expect_download(timeout=30000) as dl:
                    editor.locator(f'#exportMenu [data-f="{fmt}"]').click()
                path = OUT / f"estil-{style}.{fmt}"
                dl.value.save_as(path)
                files[fmt] = path
            data = files["pdf"].read_bytes()
            check(f"PDF {style}: índex i marcadors", b"/Outlines" in data and b"/Dest [" in data and b"(Prepara la tasca)" in data)
            try:
                import fitz  # type: ignore
                doc = fitz.open(files["pdf"])
                for i in range(min(3, doc.page_count)):
                    doc[i].get_pixmap(dpi=80).save(str(OUT / f"estil-{style}-pdf-{i + 1}.png"))
                toc = doc.get_toc()
                links = [l for l in doc[0].get_links() if l.get("kind") == fitz.LINK_GOTO]
                check(f"PDF {style}: índex clicable", len(toc) >= 15 and len(links) == 2, f"{len(toc)} marcadors · {len(links)} enllaços")
            except ImportError:
                pass
            hp = ctx.new_page()
            hp.goto(files["html"].as_uri())
            hp.wait_for_timeout(500)
            hp.screenshot(path=str(OUT / f"estil-{style}-web.png"))
            ok = hp.locator(f"body.st-{style}").count() == 1 and hp.locator(".toc a").count() == 2 and hp.locator(".section").count() == 2 and hp.locator(".ping").count() >= 8
            check(f"web {style}: índex, apartats i ones", ok, f"{hp.locator('.ping').count()} ones")
            hp.locator('.toc a').nth(1).click()
            near = False
            for _ in range(10):
                hp.wait_for_timeout(300)
                near = hp.evaluate("() => Math.abs(document.getElementById('apartat-2').getBoundingClientRect().top) < 60")
                if near:
                    break
            check(f"web {style}: l'índex porta a l'apartat", near)
            hp.set_viewport_size({"width": 1920, "height": 1080})
            hp.wait_for_timeout(200)
            hp.screenshot(path=str(OUT / f"estil-{style}-web-1920.png"))
            hp.close()
        editor.locator("#presentBtn").click()
        editor.wait_for_timeout(900)
        editor.keyboard.press("ArrowRight")
        editor.wait_for_timeout(500)
        check("presentació: diapositiva d'apartat", editor.locator("#presenter.is-section").count() == 1 and editor.locator("#prText").text_content() == "Prepara la tasca")
        editor.screenshot(path=str(OUT / "presentacio-apartat.png"))
        editor.keyboard.press("Escape")
        editor.wait_for_timeout(400)

        # ── 9. Dues columnes ──
        print("\n9. Dues columnes")
        editor.locator("#lookBtn").click()
        editor.locator('#colsSeg [data-v="2"]').click()
        editor.locator("#lookBtn").click()
        editor.wait_for_timeout(700)
        boxes = [editor.locator(".step").nth(k).bounding_box() for k in range(1, 4)]  # el pas 1 va sol abans del primer apartat
        check("editor: pas 1 | pas 2, a sota el 3", editor.locator("#sheet.cols-2").count() == 1 and abs(boxes[0]["y"] - boxes[1]["y"]) < 2 and boxes[1]["x"] > boxes[0]["x"] + 200 and abs(boxes[2]["x"] - boxes[0]["x"]) < 2)
        editor.evaluate("() => window.scrollTo(0, 0)")
        editor.screenshot(path=str(OUT / "columnes-editor.png"))
        files = {}
        for fmt in ("pdf", "html", "docx"):
            editor.locator("#exportMenuBtn").click()
            with editor.expect_download(timeout=30000) as dl:
                editor.locator(f'#exportMenu [data-f="{fmt}"]').click()
            path = OUT / f"columnes.{fmt}"
            dl.value.save_as(path)
            files[fmt] = path
        try:
            import fitz  # type: ignore
            doc = fitz.open(files["pdf"])
            for i in range(min(2, doc.page_count)):
                doc[i].get_pixmap(dpi=80).save(str(OUT / f"columnes-pdf-{i + 1}.png"))
            check("PDF en dues columnes, més curt", doc.page_count < pages, f"{doc.page_count} pàgines (abans {pages})")
        except ImportError:
            pass
        hp = ctx.new_page()
        hp.goto(files["html"].as_uri())
        hp.wait_for_timeout(400)
        hb = [hp.locator(".step").nth(k).bounding_box() for k in range(1, 3)]
        check("web en dues columnes", abs(hb[0]["y"] - hb[1]["y"]) < 2 and hb[1]["x"] > hb[0]["x"] + 200)
        hp.screenshot(path=str(OUT / "columnes-web.png"))
        hp.set_viewport_size({"width": 400, "height": 800})
        hp.wait_for_timeout(200)
        hb = [hp.locator(".step").nth(k).bounding_box() for k in range(1, 3)]
        check("web en dues columnes: al mòbil, una", hb[1]["y"] > hb[0]["y"] + 50 and hp.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
        hp.close()
        try:
            import docx  # type: ignore
            check("Word en dues columnes", len(docx.Document(str(files["docx"])).tables) >= 1)
        except ImportError:
            pass
        check("menció final a l'editor", "ja.cat/pas-a-pas" in (editor.locator("#credit").text_content() or ""))
        editor.locator("#lookBtn").click()
        editor.locator('#colsSeg [data-v="1"]').click()
        editor.locator("#lookBtn").click()
        ctx.close()


try:
    run()
finally:
    httpd.shutdown()

errs = [e for e in page_errors if "favicon" not in e]
check("sense errors a les pàgines", not errs, "; ".join(errs[:5]))
failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} correctes · sortida a {OUT}")
sys.exit(1 if failed else 0)
