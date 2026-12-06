# SPDX-License-Identifier: AGPL-3.0-or-later
"""Assistent per publicar Pas a pas a la Chrome Web Store: store/publica.html.

    python scripts/fitxa.py

Llegeix els textos de store/FITXA.md (català, privadesa i permisos) i de store/FITXA-IDIOMES.md (descripcions en
els altres idiomes) i fa una pàgina local amb els passos de la consola, un botó «Copia» per a cada camp, les imatges
de cada idioma i caselles per marcar què ja està fet. Torneu-la a generar si canvieu FITXA*.md o les captures.
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / "store"
MANIFEST = json.loads((ROOT / "public" / "manifest.json").read_text(encoding="utf-8"))
VIDEO = "https://www.youtube.com/watch?v=qDOZf7f1J60"
PRIVACY = "https://felipsarroca.github.io/util-apps/Pas-a-pas/privadesa.html"
HOME = "https://ja.cat/pas-a-pas"
SUPPORT = "https://github.com/felipsarroca/util-apps/issues/new?template=pas-a-pas.yml"
CONSOLE = "https://chrome.google.com/webstore/devconsole"


def blocks(md: str) -> list[str]:
    return [textwrap_dedent(b) for b in re.findall(r"```text\n(.*?)\n\s*```", md, re.S)]


def textwrap_dedent(s: str) -> str:
    lines = s.split("\n")
    ind = min((len(l) - len(l.lstrip(" ")) for l in lines if l.strip()), default=0)
    return "\n".join(l[ind:] for l in lines).strip()


fitxa = (STORE / "FITXA.md").read_text(encoding="utf-8")
idiomes = (STORE / "FITXA-IDIOMES.md").read_text(encoding="utf-8")
b = blocks(fitxa)
DESC = {"ca": b[0]}
PURPOSE_CA = b[1]
PERMS_CA = dict(zip(["activeTab", "scripting", "storage", "unlimitedStorage", "host"], b[2:7]))
for code, block in zip(["es", "eu", "gl", "en", "fr", "it", "pt"], blocks(idiomes)):
    DESC[code] = block

# Pestanya de privadesa i instruccions de prova: en anglès, que és com les llegeix la revisió de Google
PURPOSE_EN = ("Record the steps the user takes in the browser (clicks, fields, lists) with a screenshot of each one and turn them "
              "into an editable tutorial that can be exported as PDF, Word, a web page or Markdown.")
PERMS_EN = {
    "activeTab": "Recording starts in the tab where the user clicks the extension icon or presses the shortcut, and only at that moment.",
    "scripting": "We inject into the tab being recorded the floating control bar and the code that detects clicks and the fields where the user types, in order to create each step and its instruction.",
    "storage": "Stores the user's preferences (language, export format, author) and the state of a recording in progress.",
    "unlimitedStorage": "Each guide has one screenshot per step and can take up tens of megabytes. Guides are stored locally (IndexedDB) so the user can edit and export them. They never leave the computer.",
    "host": "Optional permission (optional_host_permissions). It is requested only the first time the user records a guide, and the user can decline it. It lets the recording continue when the task moves to another page or tab (activeTab is lost on navigation). The extension only acts on pages while the user is recording. Nothing is sent to any server.",
}
TEST_EN = """No account, login or test data are needed.
1. Open any web page with a form (for example https://www.w3schools.com/html/html_forms.asp).
2. Click the Pas a pas icon in the toolbar and press "Start recording". The first time, Chrome asks for the optional site access permission: accept it.
3. Click a few fields and buttons on the page. A floating bar shows the number of steps.
4. Press the check mark on the floating bar to finish. The editor opens with one step per click: a screenshot and an automatic instruction.
5. Export the guide with the PDF button (or the arrow next to it for Word, web page, Markdown or Google Docs).
The "?" button in the popup and in the editor explains all features. Everything is stored locally; the extension has no server."""

LOCALES = [  # (codi de la consola, nom a la consola, carpeta de les imatges, text)
    ("ca", "Català — Catalan (principal)", "", "ca"),
    ("es", "Español — Spanish", "es/", "es"),
    ("eu", "Euskara — Basque", "eu/", "eu"),
    ("gl", "Galego — Galician", "gl/", "gl"),
    ("en", "English", "en/", "en"),
    ("fr", "Français — French", "fr/", "fr"),
    ("it", "Italiano — Italian", "it/", "it"),
    ("pt_BR", "Português (Brasil) — Portuguese (Brazil)", "pt/", "pt"),
    ("pt_PT", "Português (Portugal) — Portuguese (Portugal)", "pt/", "pt"),
]

e = html.escape


def copy(text: str, label: str = "", big: bool = False) -> str:
    cls = "txt big" if big else "txt"
    head = f'<div class="lbl">{e(label)}</div>' if label else ""
    return f'<div class="field">{head}<div class="row"><pre class="{cls}">{e(text)}</pre><button class="cp" type="button">Copia</button></div></div>'


def check(key: str, text: str) -> str:
    return f'<label class="chk"><input type="checkbox" data-k="{key}"><span>{text}</span></label>'


def win(path: Path) -> str:
    return str(path).replace("/", "\\")


def images(folder: str, code: str) -> str:
    d = STORE / folder
    shots = "".join(f'<figure><img src="{folder}captura-{i}.png" alt="" loading="lazy"><figcaption>captura-{i}.png</figcaption></figure>' for i in range(1, 6))
    tiles = "".join(f'<figure><img src="{folder}{n}" alt="" loading="lazy"><figcaption>{n}</figcaption></figure>' for n in ("mosaic-440x280.png", "mosaic-1400x560.png"))
    return (f'{copy(win(d), "Carpeta de les imatges (enganxa-la a la finestra «Obre» per anar-hi de pressa)")}'
            f'<div class="lbl">Captures (1280 × 800), en aquest ordre</div><div class="gal">{shots}</div>'
            f'<div class="lbl">Mosaic petit (440 × 280) i mosaic gran (1400 × 560, opcional)</div><div class="gal tiles">{tiles}</div>')


tabs = "".join(f'<button type="button" class="tab" role="tab" data-t="{c}">{e(n.split(" — ")[0])}</button>' for c, n, _, _ in LOCALES)
panes = []
for code, name, folder, txt in LOCALES:
    extra = ""
    if code == "ca":
        extra = (copy("Eines (Tools)  ·  alternativa: Educació (Education)", "Categoria")
                 + copy(win(ROOT / "public" / "icons" / "icon128.png"), "Icona de la botiga (128 × 128)")
                 + copy(HOME, "Pàgina inicial (Homepage URL)") + copy(SUPPORT, "URL d'assistència (Support URL)")
                 + '<p class="note">Deixa en blanc el «lloc web oficial» (<i>Official URL</i>): demana verificar un domini a Search Console.</p>')
    note = ("" if code == "ca" else
            f'<p class="note">Al desplegable d\'idioma de dalt de la fitxa, tria <b>{e(name)}</b>. El nom i el resum breu ja hi surten (venen del paquet).</p>')
    if code == "pt_PT":
        note += '<p class="note">Les mateixes imatges i el mateix text que el portuguès del Brasil.</p>'
    panes.append(f'''<section class="pane" role="tabpanel" data-t="{code}" hidden>
      {note}
      {check(f"desc-{code}", "Descripció enganxada")}
      {copy(DESC[txt], f"Descripció ({len(DESC[txt])} caràcters de 16.000)", big=True)}
      {check(f"img-{code}", "Captures i mosaics pujats")}
      {images(folder, code)}
      {check(f"video-{code}", "Vídeo posat (a «Recursos localitzats» si no és el català)")}
      {copy(VIDEO, "Vídeo de YouTube (no serveix l'adreça curta youtu.be)")}
      {extra}
    </section>''')

perms = "".join(
    f'<details><summary><code>{k if k != "host" else "Permís d&#39;amfitrió (&lt;all_urls&gt;, opcional)"}</code></summary>{copy(PERMS_EN[k], "Anglès (recomanat)")}{copy(PERMS_CA[k], "Català")}</details>'
    for k in ("activeTab", "scripting", "storage", "unlimitedStorage", "host"))

zip_path = ROOT / "PasAPas-Chrome.zip"
page = f'''<!doctype html>
<html lang="ca"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pas a pas · publicació a la Chrome Web Store</title>
<link rel="icon" href="../favicon.svg">
<!-- SPDX-License-Identifier: AGPL-3.0-or-later · Generat per scripts/fitxa.py: no l'editeu a mà. -->
<style>
:root {{ --b: #7c3aed; --bd: #6d28d9; --ink: #1b1034; --mut: #6b6488; --soft: #ede9fe; --line: #e5e0f2; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font: 15px/1.5 'Segoe UI', system-ui, sans-serif; color: var(--ink); background: #f6f4fb; }}
header {{ background: linear-gradient(135deg, #8b5cf6, #4c1d95); color: #fff; padding: 22px max(20px, calc(50% - 470px)); display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }}
header img {{ width: 52px; height: 52px; background: #fff; border-radius: 14px; padding: 6px; }}
header h1 {{ margin: 0; font-size: 24px; }} header p {{ margin: 2px 0 0; opacity: .9; }}
header .go {{ margin-left: auto; background: #fff; color: var(--bd); font-weight: 700; padding: 10px 16px; border-radius: 10px; text-decoration: none; }}
main {{ max-width: 980px; margin: 0 auto; padding: 18px 20px 60px; }}
.progress {{ position: sticky; top: 0; z-index: 2; background: #f6f4fb; padding: 10px 0; }}
.bar {{ height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; }} .bar i {{ display: block; height: 100%; width: 0; background: var(--b); transition: width .3s; }}
.progress small {{ color: var(--mut); }}
.step {{ background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 18px 20px; margin: 14px 0; }}
.step > h2 {{ margin: 0 0 6px; font-size: 19px; display: flex; gap: 10px; align-items: center; }}
.step > h2 b {{ display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--b); color: #fff; font-size: 15px; flex-shrink: 0; }}
.note {{ color: var(--mut); margin: 6px 0; }} .warn {{ background: #fef3c7; border: 1px solid #fcd34d; border-radius: 10px; padding: 8px 12px; }}
.field {{ margin: 10px 0; }} .lbl {{ font-size: 13px; font-weight: 700; color: var(--mut); margin: 12px 0 4px; }}
.row {{ display: flex; gap: 8px; align-items: flex-start; }}
.txt {{ flex: 1; min-width: 0; margin: 0; white-space: pre-wrap; word-break: break-word; font: 14px/1.45 Consolas, 'Cascadia Mono', monospace; background: #faf9fd; border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; }}
.txt.big {{ max-height: 230px; overflow: auto; }}
.cp {{ flex-shrink: 0; border: 0; border-radius: 10px; background: var(--b); color: #fff; font: inherit; font-weight: 700; padding: 8px 14px; cursor: pointer; }}
.cp:hover {{ background: var(--bd); }} .cp.ok {{ background: #16a34a; }}
.chk {{ display: flex; gap: 10px; align-items: center; margin: 14px 0 4px; font-weight: 700; cursor: pointer; }}
.chk input {{ width: 20px; height: 20px; accent-color: var(--b); }} .chk input:checked + span {{ color: #15803d; text-decoration: line-through; }}
.tabs {{ display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }}
.tab {{ border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 6px 14px; font: inherit; cursor: pointer; }}
.tab[aria-selected="true"] {{ background: var(--b); border-color: var(--b); color: #fff; font-weight: 700; }} .tab.done::after {{ content: " ✓"; }}
.gal {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }} .gal.tiles {{ grid-template-columns: 1fr 2fr; }}
figure {{ margin: 0; }} figure img {{ width: 100%; border-radius: 8px; border: 1px solid var(--line); display: block; }}
figcaption {{ font-size: 12px; color: var(--mut); }}
details {{ border: 1px solid var(--line); border-radius: 10px; padding: 6px 12px; margin: 8px 0; }} summary {{ cursor: pointer; font-weight: 700; }}
table {{ border-collapse: collapse; width: 100%; }} td {{ border-top: 1px solid var(--line); padding: 7px 6px; vertical-align: top; }}
a {{ color: var(--bd); }} code {{ overflow-wrap: anywhere; }}
@media (max-width: 640px) {{ .row {{ flex-direction: column; }} .cp {{ align-self: flex-end; }} .gal.tiles {{ grid-template-columns: 1fr; }} }}
</style></head><body>
<header><img src="../favicon.svg" alt=""><div><h1>Publica Pas a pas a la Chrome Web Store</h1>
<p>Versió {e(MANIFEST["version"])} · cada camp té el seu botó «Copia» · les caselles es queden marcades</p></div>
<a class="go" href="{CONSOLE}" target="_blank" rel="noopener">Obre la consola ↗</a></header>
<main>
<div class="progress"><div class="bar"><i id="bar"></i></div><small id="count"></small></div>

<section class="step"><h2><b>1</b>Abans de començar</h2>
{check("pre-proves", "He provat l'extensió al meu Chrome amb Classroom, Drive, Docs i el correu reals")}
{check("pre-build", "He compilat la versió final: <code>bash scripts/build.sh</code> (passen les proves i surt el .zip)")}
<p class="note">El compte de desenvolupador és el mateix de Captura i Traces: no cal pagar ni verificar res de nou.</p></section>

<section class="step"><h2><b>2</b>Puja el paquet</h2>
<p>A la consola, prem <b>Element nou</b> (<i>New item</i>) i arrossega-hi el .zip, sense descomprimir-lo:</p>
{copy(win(zip_path), "Fitxer del paquet")}
{check("zip", "Paquet pujat")}
<p class="note">La consola llegeix el nom, el resum breu i la icona del paquet en tots els idiomes.</p></section>

<section class="step"><h2><b>3</b>Fitxa de la botiga <small>(<i>Store listing</i>)</small></h2>
<p class="note">Comença pel català, que és l'idioma principal. Després, tria cada idioma al desplegable de dalt de la fitxa i repeteix-ho amb la seva pestanya. Si la consola no et deixa editar els altres idiomes mentre la revisen, fes-ho quan ja estigui publicada.</p>
<div class="tabs" role="tablist">{tabs}</div>
{"".join(panes)}
</section>

<section class="step"><h2><b>4</b>Pràctiques de privadesa <small>(<i>Privacy practices</i>)</small></h2>
<p class="note warn">Aquí és millor escriure-ho en <b>anglès</b>: és com ho llegeix la revisió de Google. Tens el català al costat com a referència.</p>
{check("purpose", "Finalitat única")}
{copy(PURPOSE_EN, "Single purpose (anglès, recomanat)")}{copy(PURPOSE_CA, "Català")}
{check("perms", "Justificació dels cinc permisos")}
{perms}
<p class="note">El permís d'amfitrió és el que la revisió mira amb més cura: la justificació diu que és opcional, que es demana el primer cop i que només s'usa mentre s'enregistra.</p>
{check("remote", "Codi remot: «No, no faig servir codi remot» (<i>No, I am not using remote code</i>)")}
{check("data", "Ús de dades: cap categoria marcada i les tres declaracions finals marcades")}
{check("privacy", "URL de la política de privadesa")}
{copy(PRIVACY, "Privacy policy URL")}
</section>

<section class="step"><h2><b>5</b>Instruccions de prova <small>(<i>Test instructions</i>, si la consola les demana)</small></h2>
{copy(TEST_EN, "Per a la persona que la revisa (anglès)", big=True)}
{check("test", "Instruccions de prova posades o no demanades")}</section>

<section class="step"><h2><b>6</b>Distribució <small>(<i>Distribution</i>)</small></h2>
<table><tr><td>Pagament</td><td>Gratuïta (<i>Free of charge</i>)</td></tr>
<tr><td>Visibilitat</td><td><b>Pública</b>. Per provar-la primer amb el claustre: <b>No llistada</b> (<i>Unlisted</i>), només s'hi arriba amb l'enllaç.</td></tr>
<tr><td>Regions</td><td>Totes</td></tr></table>
{check("dist", "Distribució triada")}</section>

<section class="step"><h2><b>7</b>Envia-la a revisió</h2>
<p>Prem <b>Envia per a revisió</b> (<i>Submit for review</i>). Si vols triar tu el dia de la publicació, desmarca «Publica automàticament després de la revisió».</p>
<p class="note">Sol trigar d'un a tres dies laborables, i amb permisos d'amfitrió, a vegades una mica més. Si la rebutgen, el correu en diu el motiu: passa-me'l i ho corregim.</p>
{check("submit", "Enviada a revisió")}</section>

<section class="step"><h2><b>8</b>Quan estigui publicada</h2>
<p>Passa'm l'identificador de l'element (les 32 lletres del final de l'adreça <code>chromewebstore.google.com/detail/…/<i>identificador</i></code>). Jo el posaré a la web perquè el botó digui «Afegeix-la a Chrome», el desaré i ho pujaré a GitHub.</p>
{check("id", "Identificador passat")}</section>
</main>
<script>
const KEY = 'pasapas-publica';
const state = JSON.parse(localStorage.getItem(KEY) || '{{}}');
const boxes = [...document.querySelectorAll('.chk input')];
function refresh() {{
  const done = boxes.filter((b) => b.checked).length;
  document.getElementById('bar').style.width = (100 * done / boxes.length) + '%';
  document.getElementById('count').textContent = done + ' de ' + boxes.length + ' fets';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('done', ['desc', 'img', 'video'].every((k) => state[k + '-' + t.dataset.t])));
}}
boxes.forEach((b) => {{ b.checked = !!state[b.dataset.k]; b.addEventListener('change', () => {{ state[b.dataset.k] = b.checked; localStorage.setItem(KEY, JSON.stringify(state)); refresh(); }}); }});
function show(t) {{
  document.querySelectorAll('.tab').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.t === t)));
  document.querySelectorAll('.pane').forEach((p) => (p.hidden = p.dataset.t !== t));
}}
document.querySelectorAll('.tab').forEach((x) => x.addEventListener('click', () => show(x.dataset.t)));
show('ca');
document.querySelectorAll('.cp').forEach((btn) => btn.addEventListener('click', async () => {{
  const text = btn.previousElementSibling.textContent;
  try {{ await navigator.clipboard.writeText(text); }} catch {{
    const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }}
  btn.textContent = 'Copiat!'; btn.classList.add('ok');
  setTimeout(() => {{ btn.textContent = 'Copia'; btn.classList.remove('ok'); }}, 1400);
}}));
refresh();
</script>
</body></html>
'''
(STORE / "publica.html").write_text(page, encoding="utf-8", newline="\n")
print("store/publica.html:", len(DESC), "descripcions,", len(boxes) if (boxes := re.findall(r'class="chk"', page)) else 0, "caselles")
