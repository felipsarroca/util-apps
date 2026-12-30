# SPDX-License-Identifier: AGPL-3.0-or-later
"""El guió il·lustrat, en PDF: una pàgina per escena, pensada per llegir-la al mòbil. S'obre amb «python renderitza.py guio»."""
import base64
import html
import io
import json
import re
from functools import partial

from PIL import Image

from renderitza import AQUI, SORTIDA, Pinta

ESBORRANY = "https://felipsarroca.github.io/util-apps/Sociograma/video/animacio.html?mira"
# Títol, què s'hi veu i en quins moments: (frase, paraula, segons de més o de menys).
ESCENES = [
    ("A qui triaria?", "Els seients de la classe, amb el nom de cadascú. Del lloc de Vera surt una goma que busca algú.",
     [(1, "cadascú", 0), (2, "saps", 0.75), (2, "triaria", 0.4)]),
    ("Què és un sociograma", "Les eleccions s'emboliquen damunt de les taules i volen fins a formar la diana. Al centre, Dídac; a fora, Sergi i Vera. I tornen a seure.",
     [(2, "l'estona", 0.45), (3, "eleccions", 0.35), (5, "teva", -0.35)]),
    ("A mà o amb l'app", "Les respostes d'una sola pregunta, buidades a mà en paper quadriculat, i encara en falten sis. El full marxa i queden els tres passos de l'app.",
     [(1, "feinada", 0.35), (2, "aquí", 0.16), (2, "passos", 0.5)]),
    ("Preparar", "La llista s'enganxa i el qüestionari recomanat ja hi és. S'hi remarca el que es pot canviar: l'àmbit, si és positiva o negativa i quantes persones es trien.",
     [(1, "classe", 0.1), (1, "ve", 0.35), (2, "respostes", 0.45)]),
    ("Recollir", "El codi projectat i l'ordinador de Vera, que tria tres noms mentre puja el recompte. Després, per torns i en paper. Al final només falta Ismael.",
     [(1, "ordinador", 0.6), (2, "internet", 0.3), (3, "respondrà", 0.3)]),
    ("Els resultats", "Els noms de la llista es converteixen en la diana i s'hi dibuixen les línies. Treball i amistat per separat. Grups, mapa i taula. Al costat, la lectura en tres blocs.",
     [(3, "treballar", 0.35), (4, "grups", 0.3), (5, "treballar", 0.3), (8, "relacions", 0.9)]),
    ("La fitxa de Vera", "Ningú no l'ha triat, però s'il·luminen les set persones que diuen que ajuda els altres. El consell de l'app surt de la fitxa i es fa gran.",
     [(2, "treballar", 0.3), (3, "ajuda", 0.2), (4, "començar", 0.45)]),
    ("Equips i seients", "Els noms formen set equips i després seuen a classe, amb una goma des de cadascú fins a algú que ha triat i té a prop. Una altra proposta, i dues persones canviades a mà.",
     [(1, "equips", 0.25), (2, "quedin", 0.5), (3, "canvia", 0.2)]),
    ("Gener i maig", "La mateixa classe, uns mesos després. En el silenci, les gomes s'agafen a Vera d'una en una: el zero passa a tres.",
     [(1, "mesos", 0.2), (2, "vera", 0.3), (3, "persones", 0.3)]),
    ("Què t'emportes", "La primera pàgina de l'informe, de prop. Després, tot l'informe, les imatges i el full de càlcul damunt la taula. I la nota de l'app que diu on queden les respostes.",
     [(1, "ja", 0.1), (1, "càlcul", 0.6), (2, "còpia", 0.35)]),
    ("Tancament", "Es remarca on convé mirar. Les clavilles es troben i formen el logo, amb les vuit llengües i l'adreça.",
     [(2, "mirar", 0.25), (3, "gratuïta", 0.35), (4, "sociograma", 0.7)]),
]

ESTIL = """
@font-face { font-family: Titol; src: url(BASEassets/fonts/bricolage-latin.woff2) format("woff2"); font-weight: 200 800; }
@font-face { font-family: Text; src: url(BASEassets/fonts/figtree-latin.woff2) format("woff2"); font-weight: 300 900; }
* { box-sizing: border-box; margin: 0; }
html { background: #f5f2fa; }
body { font: 500 13.5pt/1.38 Text; color: #2b1b3d; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
section { width: 120mm; padding: 8mm 7mm 9mm; break-after: page; display: flex; flex-direction: column; gap: 4.2mm; background: #f5f2fa; }
section:last-child { break-after: auto; }
h1, h2 { font-family: Titol; line-height: 1.08; letter-spacing: -0.01em; }
h1 { font-size: 35pt; font-weight: 800; }
h2 { font-size: 23pt; font-weight: 700; flex: 1; }
header { display: flex; align-items: center; gap: 3.5mm; }
header b { flex: none; width: 12mm; height: 12mm; border-radius: 50%; background: #2b1b3d; color: #fff; font: 700 17pt/12mm Titol; text-align: center; }
header time { font-size: 11.5pt; color: #645873; white-space: nowrap; }
.veu { background: #fff; border-left: 1.4mm solid #8450f5; border-radius: 0 3mm 3mm 0; padding: 3.4mm 4mm; font-size: 14.5pt; line-height: 1.34; font-weight: 600; }
.veu p + p { margin-top: 1mm; }
img.pla { display: block; width: 106mm; height: 59.6mm; border-radius: 2.4mm; border: 0.25mm solid #ddd2ee; }
.plans { display: grid; gap: 2.6mm; }
.veus { font-size: 12.5pt; color: #4d4160; }
.logo { width: 27mm; }
dl { display: grid; gap: 3mm; }
dt { font-size: 11pt; font-weight: 700; color: #6d3fd6; }
ol { padding: 0; list-style: none; counter-reset: pas; display: grid; gap: 5mm; }
li { counter-increment: pas; padding-left: 13mm; position: relative; }
li::before { content: counter(pas); position: absolute; left: 0; top: 0.4mm; width: 9mm; height: 9mm; border-radius: 50%; background: #f6a21c; font: 700 13pt/9mm Titol; text-align: center; }
a { color: #6d3fd6; font-weight: 700; }
.boto { display: block; text-align: center; background: #2b1b3d; color: #fff; text-decoration: none; border-radius: 4mm; padding: 4mm; font: 700 16pt/1.2 Titol; }
"""


def minuts(t):
    return f"{int(t // 60)}:{int(t % 60):02d}"


def moment(dades, e, frase, paraula, mes):
    mots = dades["escenes"][e]["frases"][frase - 1]["mots"]
    return next(ini for mot, ini, _ in mots if mot.startswith(paraula)) + mes


def fes_guio(base):
    dades = json.loads((AQUI / "temps.json").read_text(encoding="utf-8"))
    e = partial(html.escape, quote=False)
    a = Pinta(base)
    inicis = [q["ini"] for q in a.p.evaluate("() => animacio.escenes")] + [dades["durada"]]
    pagines = [f"""<section>
  <img class="logo" src="{base}assets/favicon.svg" alt="">
  <h1>El vídeo de Sociograma</h1>
  <p style="font-size:16pt">Guió il·lustrat, escena per escena.</p>
  <img class="pla" src="{foto(a, moment(dades, 1, 5, 'teva', -0.35))}" alt="">
  <dl>
    <div><dt>Per a qui</dt><dd>Tutores i tutors que ja saben que un sociograma va bé i volen veure què hi guanyen fent-lo amb l'app.</dd></div>
    <div><dt>Com ho explica</dt><dd>Una classe inventada de 26 i una persona, Vera, que ningú no ha triat. El que es mou són els dibuixos de l'app, amb les mateixes respostes.</dd></div>
    <div><dt>Durada</dt><dd>{minuts(dades["durada"])} minuts{", aproximats fins que hi hagi la veu" if dades["provisional"] else ""}.</dd></div>
    <div><dt>Veu i música</dt><dd>Àlex, en català, com als altres vídeos d'apps. Música pròpia i suau, amb sons de goma.</dd></div>
    <div><dt>On anirà</dt><dd>A la portada de l'app, a YouTube (ocult) i per compartir.</dd></div>
    <div><dt>Estat</dt><dd>Tot preparat. No hi ha res gravat: falta el teu vistiplau.</dd></div>
  </dl>
</section>"""]
    for k, (titol, veus, moments) in enumerate(ESCENES):
        frases = "".join(f"<p>{e(f['text'])}</p>" for f in dades["escenes"][k]["frases"])
        plans = "".join(f'<img class="pla" src="{foto(a, moment(dades, k, *m))}" alt="">' for m in moments)
        pagines.append(f"""<section>
  <header><b>{k + 1}</b><h2>{e(titol)}</h2><time>{minuts(inicis[k])}–{minuts(inicis[k + 1])}</time></header>
  <div class="veu">{frases}</div>
  <div class="plans">{plans}</div>
  <p class="veus">{e(veus)}</p>
</section>""")
    caracters = len((AQUI / "veu.txt").read_text(encoding="utf-8").strip())
    pagines.append(final(caracters))
    cos = re.sub(r">([^<]+)<", lambda m: m.group(0).replace("'", "’"), "".join(pagines))
    p = a.nav.new_page()
    p.goto(f"{base}video/animacio.html")
    p.set_content(f'<!doctype html><html lang="ca"><meta charset="utf-8"><title>El vídeo de Sociograma: guió il·lustrat</title><style>{ESTIL.replace("BASE", base)}</style>{cos}</html>')
    # Cada pàgina té l'alçada del que hi ha: al mòbil es llegeix d'una tirada, sense buits ni talls.
    p.evaluate("""async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(i => i.decode()));
      const full = document.createElement('style');
      document.querySelectorAll('section').forEach((s, k) => {
        s.style.page = `p${k}`;
        full.textContent += `@page p${k} { size: 120mm ${Math.ceil(s.getBoundingClientRect().height / 96 * 25.4 + 0.5)}mm; margin: 0; }\n`;
      });
      document.head.append(full);
    }""")
    SORTIDA.mkdir(exist_ok=True)
    surt = SORTIDA / "guio.pdf"
    p.pdf(path=str(surt), prefer_css_page_size=True, print_background=True)
    a.tanca()
    print(f"{surt}: {len(pagines)} pàgines, {surt.stat().st_size / 1e6:.1f} MB")


def final(caracters):
    quants = f"{round(caracters * 2 / 50) * 50:,}".replace(",", ".")
    return f"""<section>
  <h1>Com continuem</h1>
  <ol>
    <li>Mira l'esborrany en moviment, sense veu i amb subtítols. Va millor a l'ordinador.</li>
    <li>Digues «endavant» o què canviaries, amb el número de l'escena.</li>
    <li>Amb el teu sí, gravo la veu (dues preses: uns {quants} crèdits d'ElevenLabs), hi poso la música i t'ensenyo el vídeo abans de publicar-lo.</li>
    <li>Quan t'agradi, va a la portada de l'app, en un botó petit al costat de «Què és un sociograma», i a YouTube.</li>
  </ol>
  <a class="boto" href="{ESBORRANY}">Mira l'esborrany</a>
</section>"""


def foto(a, t):
    b = io.BytesIO()
    Image.open(io.BytesIO(a.png(t))).convert("RGB").resize((1280, 720), Image.LANCZOS).save(b, "JPEG", quality=84, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()
