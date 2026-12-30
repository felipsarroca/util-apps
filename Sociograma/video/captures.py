# SPDX-License-Identifier: AGPL-3.0-or-later
"""Fa totes les captures de pantalla de Sociograma per al vídeo, la web i les presentacions.

    python captures.py                 # totes, a captures/
    python captures.py resultats       # només un apartat (portada, prepara, recull, resultats, lectura, equips, exporta, maig, llengues)

L'app s'obre en local, però s'hi veu l'adreça pública. La classe és inventada (dades/, fetes amb classe.mjs).
Cada captura fa 3840 × 2160 (el doble del vídeo, per poder-s'hi acostar) i es desa en WebP sense pèrdua.
A captures/caixes.json hi ha on és cada element que el vídeo ressalta (x, y, ample i alt, en una finestra de 1280 × 720).
"""
import io
import json
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

AQUI = Path(__file__).resolve().parent
APP = AQUI.parent
SURT = AQUI / "captures"
PUBLICA = "https://felipsarroca.github.io/util-apps/Sociograma/"
NOMS = ["Abril", "Adam", "Aina", "Biel", "Bruna", "Carla", "Dídac", "Emma", "Fatou", "Gerard", "Hugo", "Inés", "Ismael", "Jana", "Joel",
        "Laia", "Leo", "Lin", "Martina", "Nil", "Omar", "Ona", "Pol", "Salma", "Sergi", "Vera"]
LLENGUES = ["es", "eu", "gl", "en", "fr", "it", "pt"]
fetes, errors, caixes = [], [], {}


class Callat(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}

    def log_message(self, *_):
        pass


def serveix():
    s = ThreadingHTTPServer(("127.0.0.1", 0), partial(Callat, directory=str(APP)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_address[1]}/"


def desa(png: bytes, nom: str) -> None:
    Image.open(io.BytesIO(png)).convert("RGB").save(SURT / f"{nom}.webp", lossless=True, quality=90, method=4)
    fetes.append(nom)


class Mirador:
    """Una finestra amb la seva sessió: la del docent o la d'algú de la classe."""

    def __init__(self, nav, local, amplada=1280, alcada=720, escala=3, **mes):
        self.ctx = nav.new_context(viewport={"width": amplada, "height": alcada}, device_scale_factor=escala, locale="ca-ES", service_workers="block", **mes)
        self.ctx.route(f"{PUBLICA}**", lambda r: r.fulfill(response=r.fetch(url=r.request.url.split("?")[0].replace(PUBLICA, local))))
        self.ctx.add_init_script("window.print = () => { window.haImpres = true; };")
        self.p = self.ctx.new_page()
        self.p.set_default_timeout(20000)
        self.p.on("pageerror", lambda e: errors.append(f"ERROR {e}"))
        self.p.on("console", lambda m: errors.append(f"CONSOLA {m.text[:160]}") if m.type == "error" else None)

    def obre(self, resta=""):
        self.p.goto(PUBLICA + resta)
        self.p.wait_for_timeout(700)

    def foto(self, nom, espera=500, ratoli=True, zona=None):
        if ratoli:
            self.p.mouse.move(3, 3)
        self.p.wait_for_timeout(espera)
        desa((self.p.locator(zona).first if zona else self.p).screenshot(), nom)

    def caixa(self, nom, on):
        b = (self.p.locator(on) if isinstance(on, str) else on).first.bounding_box()
        caixes[nom] = [round(b[k], 1) for k in ("x", "y", "width", "height")]

    def boto(self, text, exacte=False):
        self.p.get_by_role("button", name=text, exact=exacte).first.click()

    def opcio(self, text):
        self.p.get_by_role("radio", name=text, exact=True).first.click()
        self.p.wait_for_timeout(1200)

    def copia(self, fitxer):
        """Obre una de les classes inventades, com ho faria el docent."""
        self.obre()
        with self.p.expect_file_chooser() as tria:
            self.boto("Obre una còpia")
        tria.value.set_files(str(AQUI / "dades" / fitxer))
        self.p.wait_for_timeout(900)

    def resultats(self, id_):
        self.p.evaluate("id => { location.hash = `#/resultats/${id}`; }", id_)
        self.p.wait_for_timeout(1500)

    def fins_que_imprimeixi(self):
        for _ in range(120):
            if self.p.evaluate("() => Boolean(window.haImpres)"):
                return
            self.p.wait_for_timeout(500)
        raise TimeoutError("no s'ha obert la impressió")

    def tanca(self):
        self.ctx.close()


def portada(nou):
    m = nou()
    m.obre()
    m.foto("10-portada", 1200)
    m.caixa("privat", ".privat")
    m.boto("Què és un sociograma")
    m.p.wait_for_timeout(700)
    for k, nom in enumerate(["11-que-es-al-centre", "12-que-es-eleccio-mutua", "13-que-es-a-fora", "14-que-es-grup-tancat", "15-que-es-fa-de-pont"]):
        if k:
            m.p.locator(".que-es .punt summary").nth(k).click()
        m.foto(nom, 1100)
    m.opcio("Per a què serveix")
    m.foto("16-per-a-que-serveix")
    m.opcio("Com es passa")
    m.foto("17-com-es-passa")
    m.tanca()


def prepara(nou):
    m = nou()
    m.obre()
    m.boto("Nou sociograma")
    m.foto("20-prepara-comenca", 700)
    m.p.locator(".gran-llista").fill("\n".join(NOMS))
    m.p.locator(".gran-llista").evaluate("e => { e.scrollTop = 0; e.blur(); }")
    m.foto("21-llista-enganxada")
    m.caixa("llista", ".gran-llista")
    m.caixa("fes-la-llista", m.p.get_by_role("button", name="Fes la llista"))
    m.boto("Fes la llista")
    m.p.locator(".titol").fill("3r B, gener")
    m.p.locator("h2").first.click()
    m.foto("22-questionari-recomanat", 700)
    m.caixa("preguntes", ".tauler.preguntes")
    m.caixa("plantilles", ".plantilles")
    for nom, on in [("ambit", ".ajustos > *:nth-child(1)"), ("sentit", ".ajustos .sentit"), ("maxim", ".ajustos .maxim")]:
        m.caixa(nom, on)
    m.caixa("text-pregunta", ".preguntes li")
    m.boto("Quines preguntes faig?")
    m.foto("23-quines-preguntes-faig", 700)
    m.p.keyboard.press("Escape")
    m.boto("Prova’l")
    m.foto("24-prova-com-ho-veuran", 900)
    m.tanca()
    m = nou()
    m.copia("3r-B-gener.json")
    m.p.evaluate("() => { const k = 'sociograma:videogener', s = JSON.parse(localStorage[k]); s.respostes = {}; localStorage[k] = JSON.stringify(s); location.hash = '#/prepara/videogener'; }")
    m.p.reload()
    m.p.wait_for_timeout(800)
    for nom, fitxer in [("Bàsica", "25-plantilla-basica"), ("Situacions", "26-plantilla-situacions"), ("Colònies", "27-plantilla-colonies")]:
        m.boto(nom, True)
        m.p.wait_for_timeout(300)
        for text in ("Canvia-les", "Substitueix", "Substitueix-les"):
            b = m.p.locator("dialog").get_by_role("button", name=text)
            if b.count():
                b.first.click()
                break
        m.foto(fitxer, 600)
    m.tanca()


def nota_copia(p):
    return p.locator("button", has_text="Fes-ne una còpia").locator("..")


def sense_xarxa(p):
    return p.locator("li", has_text="Funciona encara que caigui internet")


def recull(nou):
    d = nou()
    d.copia("3r-B-gener.json")
    d.p.evaluate("() => { const k = 'sociograma:videogener', s = JSON.parse(localStorage[k]); sessionStorage.senceres = JSON.stringify(s.respostes); s.respostes = {}; localStorage[k] = JSON.stringify(s); location.hash = '#/recull/videogener'; }")
    d.p.reload()
    d.p.wait_for_timeout(800)
    d.foto("30-recull-abans-d-obrir")
    d.boto("Obre la sala")
    d.p.locator(".estat-sala.oberta").wait_for(timeout=30000)
    d.foto("31-sala-oberta", 900)
    d.caixa("sala-dades", ".sala-dades")
    d.caixa("sala-codi", ".sala-codi")
    d.caixa("seguiment", ".seguiment")
    codi = d.p.locator(".sala-codi").text_content().replace(" ", "").replace("\u202f", "").replace("\u00a0", "")

    a = nou()
    a.obre()
    a.p.locator("header input").first.fill(codi)
    a.foto("40-alumnat-escriu-el-codi")
    a.obre(f"#{codi}")
    a.p.get_by_role("heading", name="Qui ets?").wait_for()
    a.foto("41-alumnat-qui-ets", 700)
    a.boto("Vera", True)
    a.p.get_by_role("button", name="Comença").wait_for()
    a.foto("42-alumnat-benvinguda", 700)
    a.boto("Comença")
    a.foto("43-alumnat-pregunta")
    tries = [["Laia", "Aina", "Dídac"], ["Laia", "Ona"], ["Aina", "Dídac"], ["Laia", "Ona"], [], [], ["Jana", "Ona", "Laia"]]
    for j, n in enumerate(tries[0]):
        a.caixa(f"tria-{j + 1}", a.p.get_by_role("button", name=n, exact=True))
        a.boto(n, True)
        a.p.wait_for_timeout(150)
        a.foto(f"44-alumnat-tria-{j + 1}" if j < 2 else "44-alumnat-tria")

    # Algú que ho llegeix en la seva llengua, i algú amb el mòbil.
    b = nou()
    b.obre(f"#{codi}")
    b.p.get_by_role("heading", name="Qui ets?").wait_for()
    b.p.locator(".idiomes select").select_option("en")
    b.p.wait_for_timeout(700)
    b.boto("Lin", True)
    b.boto("Start")
    for n in ("Salma", "Fatou"):
        b.boto(n, True)
    b.foto("48-alumnat-en-angles")
    t = nou(390, 844, 3, is_mobile=True, has_touch=True)
    t.obre(f"#{codi}")
    t.p.get_by_role("heading", name="Qui ets?").wait_for()
    t.boto("Gerard", True)
    t.boto("Comença")
    for n in ("Pol", "Nil"):
        t.boto(n, True)
    t.foto("49-alumnat-al-mobil")

    # La sala mentre van arribant respostes: Vera, Lin i Gerard encara hi són, i al final només falta Ismael.
    def respon(quants, encara=()):
        d.p.evaluate("""async ([n, encara]) => {
          const M = await import('./js/magatzem.js');
          const k = 'sociograma:videogener', s = JSON.parse(localStorage[k]), tot = JSON.parse(sessionStorage.senceres);
          const ordre = s.alumnes.map((a, i) => [(i * 11) % 26, a]).sort((x, y) => x[0] - y[0]).map(x => x[1]).filter(a => tot[a.id] && !s.respostes[a.id] && !encara.includes(a.nom)).map(a => a.id);
          for (const id of ordre.slice(0, Math.max(0, n - Object.keys(s.respostes).length))) s.respostes[id] = { ...tot[id], quan: new Date().toISOString() };
          localStorage[k] = JSON.stringify(s);
          dispatchEvent(new StorageEvent('storage', { key: k, newValue: localStorage[k], storageArea: localStorage }));
        }""", [quants, list(encara)])
        d.p.wait_for_timeout(700)

    for quants in (5, 9, 14, 20):
        respon(quants, ("Vera", "Lin", "Gerard"))
        d.foto("32-sala-a-mig-respondre" if quants == 14 else f"32-sala-{quants:02d}")
    b.tanca()
    t.tanca()

    for k, noms in enumerate(tries):
        for n in noms if k else ():
            a.boto(n, True)
            a.p.wait_for_timeout(150)
        if k in (4, 6):
            a.foto("45-alumnat-en-blanc" if k == 4 else "46-alumnat-ultima-pregunta")
        a.p.locator(".peu-pregunta .boto").last.click()
        a.p.wait_for_timeout(350)
    a.p.get_by_role("heading", name="Rebut. Gràcies!").wait_for()
    a.foto("47-alumnat-rebut", 700)
    a.tanca()
    respon(25)
    d.foto("33-sala-en-falta-un")
    d.caixa("falta", d.p.locator(".gent li").filter(has_text="Ismael"))
    for li in d.p.locator(".gent li").all():
        d.caixa("xip-" + li.inner_text().strip(), li)
    d.caixa("marcador", ".marcador")
    d.caixa("copia", nota_copia(d.p))
    d.boto("Tanca la sala")
    d.boto("Tanca-la")
    d.p.wait_for_timeout(500)
    d.opcio("Per torns, en aquest")
    d.foto("34-per-torns")
    d.caixa("sense-xarxa", sense_xarxa(d.p))
    d.opcio("En paper")
    d.foto("35-en-paper")
    d.boto("Imprimeix el full")
    d.fins_que_imprimeixi()
    pagines(d, "36-full-de-paper", 1)
    d.tanca()


def pagines(m, nom, maxim=99):
    """El que surt per la impressora, pàgina per pàgina."""
    import subprocess
    import tempfile
    m.p.emulate_media(media="print")
    with tempfile.TemporaryDirectory() as t:
        pdf = Path(t) / "full.pdf"
        m.p.pdf(path=str(pdf), prefer_css_page_size=True, print_background=True)
        subprocess.run(["mutool", "draw", "-q", "-r", "170", "-o", str(Path(t) / "p%02d.png"), str(pdf)], check=True)
        fulls = sorted(Path(t).glob("p*.png"))
        for i, f in enumerate(fulls[:maxim]):
            desa(f.read_bytes(), nom if maxim == 1 else f"{nom}-{i + 1:02d}")
    m.p.emulate_media(media="screen")


def docent(nou, fitxer="3r-B-gener.json", id_="videogener", **mes):
    m = nou(**mes)
    m.copia(fitxer)
    m.resultats(id_)
    return m


def persona(m, nom):
    m.p.locator("svg [data-i]").filter(has_text=nom).first.click()
    m.p.wait_for_timeout(500)


def resultats(nou):
    m = docent(nou)
    m.foto("50-diana")
    for text, nom in [("Totes", "51-diana-totes-les-eleccions"), ("Rebuigs", "52-diana-rebuigs"), ("Mútues", None)]:
        m.opcio(text)
        if nom:
            m.foto(nom)
    for text, nom in [("Acadèmic", "53-diana-academic"), ("Amistat", "54-diana-amistat"), ("Tots dos", None)]:
        m.opcio(text)
        if nom:
            m.foto(nom)
    m.opcio("Grups")
    m.foto("55-grups")
    m.p.locator(".punt.tancat summary").first.click()
    m.foto("56-grups-tancats")
    m.p.locator(".punt.tancat summary").first.click()
    m.opcio("Mapa")
    m.foto("57-mapa-treball-i-amistat")
    m.opcio("Eleccions i rebuigs")
    m.foto("58-mapa-eleccions-i-rebuigs")
    m.opcio("Taula")
    m.foto("59-taula")
    m.opcio("Diana")
    m.p.locator(".eines").get_by_role("button", name="Amaga els noms").click()
    m.foto("74-noms-amagats", 900)
    m.p.locator(".eines").get_by_role("button", name="Mostra els noms").click()
    m.p.locator(".eines").get_by_role("button", name="Quines preguntes hi compten").click()
    m.foto("75-quines-preguntes-hi-compten", 700)
    m.p.keyboard.press("Escape")
    m.p.locator(".eines").get_by_role("button", name="Com es llegeix").click()
    m.foto("76-com-es-llegeix", 900)
    m.tanca()


def lectura(nou):
    m = docent(nou)
    punts = m.p.locator(".lateral .punt")
    for k in range(punts.count()):
        titol = punts.nth(k).locator(".punt-titol").text_content()
        punts.nth(k).locator("summary").click()
        punts.nth(k).scroll_into_view_if_needed()
        m.foto(f"6{'abcdefghijklmnop'[k]}-lectura-{lliure(titol)}", 500)
        punts.nth(k).locator("summary").click()
    m.p.locator(".lateral").evaluate("e => { e.scrollTop = 0; }")
    for k, nom in enumerate(["Vera", "Jana", "Hugo", "Dídac"]):
        persona(m, nom)
        m.foto(f"7{k}-fitxa-{lliure(nom)}")
        if nom == "Vera":
            peces(m, "fitxa")
        m.p.keyboard.press("Escape")
        m.p.wait_for_timeout(300)
    m.tanca()
    # La lectura sencera, que a la pantalla s'ha de desplaçar.
    m = docent(nou, alcada=1500)
    m.p.locator(".lateral .punts .punt").last.wait_for()
    m.foto("6z-lectura-sencera", zona=".lateral")
    b0 = m.p.locator(".lateral").bounding_box()
    for k, on in enumerate(m.p.locator(".lateral .bloc").all()):
        b = on.bounding_box()
        caixes[f"bloc-{k + 1}"] = [round(b["x"] - b0["x"], 1), round(b["y"] - b0["y"], 1), round(b["width"], 1), round(b["height"], 1)]
    m.tanca()


def peces(m, nom):
    """La fitxa sola i on són les seves parts, comptant des de la cantonada."""
    m.foto(f"{nom}-vera", zona=".fitxa")
    b0 = m.p.locator(".fitxa").bounding_box()
    for part, on in [("xifres", ".fitxa .xifres"), ("consell", ".fitxa .consell"), ("qualitats", ".fitxa .esments"), ("nom", ".fitxa-cap")]:
        b = m.p.locator(on).first.bounding_box()
        caixes[f"{nom}-{part}"] = [round(b["x"] - b0["x"], 1), round(b["y"] - b0["y"], 1), round(b["width"], 1), round(b["height"], 1)]
    caixes[f"{nom}-mida"] = [0, 0, round(b0["width"], 1), round(b0["height"], 1)]


def lliure(text):
    """Nom de fitxer sense accents ni espais."""
    import re
    import unicodedata
    net = unicodedata.normalize("NFD", text.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", net).strip("-")[:46]


def equips(nou):
    m = docent(nou)
    m.opcio("Equips")
    m.foto("80-equips-de-4")
    m.p.locator(".membre, .equip button, .equip li").filter(has_text="Vera").first.click()
    m.foto("81-equips-toca-per-canviar", 600)
    m.p.keyboard.press("Escape")
    m.boto("Una altra proposta")
    m.foto("82-equips-una-altra-proposta", 900)
    m.opcio("2")
    m.foto("83-parelles")
    m.opcio("4")
    m.boto("Projecta")
    m.foto("84-equips-projectats", 1000)
    m.p.keyboard.press("Escape")
    m.p.wait_for_timeout(500)
    m.tanca()
    m = docent(nou)
    m.opcio("Seients")
    m.foto("85-seients-de-2")
    m.opcio("4")
    m.foto("86-seients-taules-de-4", 900)
    m.opcio("2")
    m.boto("Projecta")
    m.foto("87-seients-projectats", 1000)
    m.tanca()


def exporta(nou):
    m = docent(nou)
    m.boto("Exporta")
    m.foto("90-menu-exporta", 500, ratoli=False)
    m.caixa("menu", m.p.get_by_role("menu"))
    for clau, text in [("menu-imatge", "Imatge PNG"), ("menu-informe", "Informe"), ("menu-full", "Full de càlcul")]:
        m.caixa(clau, m.p.get_by_role("menuitem").filter(has_text=text))
    m.p.keyboard.press("Escape")

    def baixa(nom, vista, fitxer):
        m.opcio(vista)
        for tipus, final in (("PNG", "png"), ("SVG", "svg")):
            m.boto("Exporta")
            with m.p.expect_download() as b:
                m.p.get_by_role("menuitem").filter(has_text=tipus).first.click()
            cami = b.value.path()
            if final == "png":
                desa(Path(cami).read_bytes(), f"{nom}-imatge-{fitxer}")
            else:
                (SURT / "dibuixos").mkdir(exist_ok=True)
                (SURT / "dibuixos" / f"{fitxer}.svg").write_bytes(Path(cami).read_bytes())
            m.p.wait_for_timeout(400)

    for nom, vista, fitxer in [("91", "Diana", "diana"), ("92", "Grups", "grups"), ("93", "Mapa", "mapa"), ("94", "Seients", "seients")]:
        baixa(nom, vista, fitxer)
    m.opcio("Diana")
    m.boto("Exporta")
    with m.p.expect_download() as b:
        m.p.get_by_role("menuitem").filter(has_text="Full de càlcul").first.click()
    (SURT / "dibuixos" / "full-de-calcul.xlsx").write_bytes(Path(b.value.path()).read_bytes())
    full_de_calcul(m.ctx.browser)
    m.p.wait_for_timeout(400)
    m.boto("Exporta")
    m.p.get_by_role("menuitem").filter(has_text="Informe").first.click()
    m.fins_que_imprimeixi()
    pagines(m, "95-informe")
    m.tanca()


def full_de_calcul(nav):
    """El full de l'alumnat, tal com surt al fitxer, amb una quadrícula com la de qualsevol full de càlcul."""
    from html import escape

    from openpyxl import load_workbook
    llibre = load_workbook(SURT / "dibuixos" / "full-de-calcul.xlsx")
    files = [[("" if x is None else str(x)) for x in f] for f in llibre["Alumnat"].iter_rows(values_only=True)]
    amples = [llibre["Alumnat"].column_dimensions[chr(65 + k)].width or 10 for k in range(len(files[0]))]
    cap = "<tr><th></th>" + "".join(f"<th>{chr(65 + k)}</th>" for k in range(len(files[0]))) + "</tr>"
    cos = "".join(f"<tr><th>{n}</th>" + "".join(f'<td class="{"n" if x.isdigit() else ""}">{escape(x)}</td>' for x in f) + "</tr>" for n, f in enumerate(files, 1))
    p = nav.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=3)
    p.set_content(f"""<style>
      body {{ margin: 0; background: #fff; font: 14px Calibri, Carlito, Arial, sans-serif; color: #1f1f1f; overflow: hidden; }}
      table {{ border-collapse: collapse; table-layout: fixed; width: {round(sum(amples) * 7.4 + 40)}px; }}
      td, th {{ border: 1px solid #e2e2e6; height: 23px; padding: 0 6px; white-space: nowrap; overflow: hidden; text-overflow: clip; }}
      th {{ background: #f6f6f8; color: #6b6b70; font-weight: 400; font-size: 11.5px; }} .n {{ text-align: right; }}
      tr:nth-child(2) td {{ background: #ece5f7; font-weight: 700; height: 38px; white-space: normal; line-height: 1.15; }}
      nav {{ position: fixed; inset: auto 0 0; height: 40px; display: flex; gap: 2px; padding-left: 40px; background: #f1f1f4; border-top: 1px solid #d5d5da; }}
      nav span {{ padding: 11px 20px 0; color: #55555c; }} nav .ara {{ background: #fff; color: #1f1f1f; font-weight: 700; }}
    </style><table><colgroup><col style="width:40px">{"".join(f'<col style="width:{round(a * 7.4)}px">' for a in amples)}</colgroup>{cap}{cos}</table>
    <nav>{"".join(f'<span class="{"ara" if n == "Alumnat" else ""}">{escape(n)}</span>' for n in llibre.sheetnames)}</nav>""")
    desa(p.screenshot(), "96-full-de-calcul")
    p.close()


def maig(nou):
    m = nou()
    m.copia("3r-B-gener.json")
    m.copia("3r-B-maig.json")
    m.obre()
    m.foto("a0-portada-amb-sociogrames", 1000)
    m.resultats("videomaig")
    m.foto("a1-maig-diana")
    m.p.locator(".eines").get_by_role("button", name="Compara amb una altra vegada").click()
    m.foto("a2-compara-tria-quan", 400, ratoli=False)
    m.p.get_by_role("menuitem").filter(has_text="gener").first.click()
    m.p.wait_for_timeout(1300)
    m.foto("a3-que-ha-canviat")
    persona(m, "Vera")
    m.foto("a4-maig-fitxa-vera")
    peces(m, "fitxa-maig")
    m.tanca()


def llengues(nou):
    for codi in LLENGUES:
        m = nou(1280, 720, 2)
        m.p.goto(f"{PUBLICA}?lang={codi}")
        m.p.wait_for_timeout(1300)
        m.foto(f"b-{codi}-portada")
        m.boto(m.p.evaluate("async c => (await import(`./js/idiomes/${c}.js`)).default['Mira un exemple']", codi))
        m.p.wait_for_timeout(1700)
        m.foto(f"b-{codi}-resultats")
        m.tanca()


APARTATS = {"portada": portada, "prepara": prepara, "recull": recull, "resultats": resultats, "lectura": lectura, "equips": equips, "exporta": exporta, "maig": maig, "llengues": llengues}


def main() -> None:
    SURT.mkdir(exist_ok=True)
    local = serveix()
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        nou = lambda amplada=1280, alcada=720, escala=3, **mes: Mirador(nav, local, amplada, alcada, escala, **mes)
        for nom in sys.argv[1:] or APARTATS:
            abans = len(fetes)
            try:
                APARTATS[nom](nou)
            except Exception as e:  # es continua amb la resta i es diu què ha fallat
                errors.append(f"{nom}: {type(e).__name__} {str(e)[:400]}")
            for c in list(nav.contexts):
                c.close()
            print(f"{nom}: {len(fetes) - abans} captures", flush=True)
        nav.close()
    if caixes:
        f = SURT / "caixes.json"
        velles = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
        f.write_text(json.dumps({**velles, **caixes}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Total: {len(fetes)}. " + ("Cap error." if not errors else "\n".join(errors)))


if __name__ == "__main__":
    main()
