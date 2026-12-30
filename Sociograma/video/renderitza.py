# SPDX-License-Identifier: AGPL-3.0-or-later
"""Fa els temps, les proves, el guió il·lustrat i el vídeo a partir de veu.txt, animacio.js i les captures.

  python renderitza.py temps                          temps provisionals, calculats per la llargada del text
  python renderitza.py temps --mots veu.json --veu veu.wav   els de debò: les paraules que ha marcat Whisper
  python renderitza.py proves 3 12.5 40               imatges soltes, a sortida/
  python renderitza.py mira                           obre l'animació al navegador, amb una barra per moure-s'hi
  python renderitza.py guio                           guió il·lustrat en PDF, per llegir-lo al mòbil
  python renderitza.py subtitols                      subtítols en català (WebVTT)
  python renderitza.py video [--so sortida/so.wav] [--subtitols]
  python renderitza.py video --de 90 --a 95           només un tros, per mirar-lo: prova-90-95.mp4

El vídeo final no s'ha de fer fins que Felip hagi donat el vistiplau al guió.
"""
import argparse
import base64
import difflib
import json
import re
import subprocess
import sys
import unicodedata
import webbrowser
from pathlib import Path

from playwright.sync_api import sync_playwright

from captures import serveix

AQUI = Path(__file__).parent
SORTIDA = AQUI / "sortida"
FPS = 30
CAR_PER_SEGON = 15.2      # velocitat mesurada de la veu, amb les pauses de dins de cada frase
ENTRE_FRASES, ENTRE_ESCENES, INICI, FINAL = 0.16, 0.75, 0.5, 2.6
COM_ES_LLEGEIX = {"ja punt cat, barra, sociograma.": "ja.cat/sociograma", "FEINADA": "feinada", "SET persones": "set persones"}


def guio():
    """Les escenes de veu.txt: una llista de frases, cadascuna amb les etiquetes de veu i sense."""
    text = (AQUI / "veu.txt").read_text(encoding="utf-8").strip()
    return [[l.strip() for l in p.split("\n")] for p in text.split("\n\n")]


def net(frase, per_llegir=False):
    t = re.sub(r"\s+", " ", re.sub(r"\[[^\]]*\]", " ", frase)).strip()
    if per_llegir:
        for a, b in COM_ES_LLEGEIX.items():
            t = t.replace(a, b)
        t = t.replace("'", "’")
    return t


def clau(mot):
    t = unicodedata.normalize("NFC", mot.lower().replace("’", "'"))
    return re.sub(r"[^\w'·-]", "", t)


def temps(mots=None, veu=None):
    escenes = guio()
    if mots:
        dits = [(clau(w["word"]), w["start"], w["end"]) for s in json.loads(Path(mots).read_text(encoding="utf-8"))["segments"] for w in s["words"]]
    surt, t = [], INICI
    for e, frases in enumerate(escenes):
        fetes = []
        for f in frases:
            seves, ini = [], t
            for tros in re.split(r"(\[[^\]]*\])", f):
                if tros.startswith("["):
                    t += 1.5 if "long pause" in tros else 0
                    continue
                for m in tros.split():
                    pausa = 8 if m.endswith("...") else 3 if re.search(r"[.!?:]$", m) else 1.4 if m.endswith(",") else 0
                    seves.append([clau(m), round(t, 3), round(t + len(m) / CAR_PER_SEGON, 3)])
                    t += (len(m) + 1 + pausa) / (CAR_PER_SEGON * 1.09)
            fetes.append({"ini": round(ini, 3), "fi": round(seves[-1][2], 3), "text": net(f, True), "mots": seves})
            t += ENTRE_FRASES
        surt.append({"frases": fetes})
        t += ENTRE_ESCENES
    if mots:
        t = ajusta(surt, dits, veu, mots)
    posa_subtitols(surt)
    dades = {"provisional": not mots, "durada": round(t - ENTRE_ESCENES + FINAL, 2), "escenes": surt}
    (AQUI / "temps.json").write_text(json.dumps(dades, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"temps.json: {dades['durada']} s, {'provisionals' if not mots else 'segons la veu'}")
    a = Pinta(serveix())
    print(*(a.p.evaluate("() => animacio.avisos") or ["Tots els dibuixos tenen temps de veure's."]), sep="\n")
    a.tanca()


def parteix(f, llarg=64):
    """Un subtítol de més de dues línies es parteix en dos, per la puntuació més propera al mig."""
    (a, b), text, paraules = f["sub"], f["text"], f["text"].split()
    talls = [k for k, m in enumerate(paraules[:-1], 1) if m[-1] in ",.:;!?"]
    if len(text) <= llarg or not talls or len(paraules) != len(f["mots"]):
        return [{"ini": a, "fi": b, "text": text}]
    k = min(talls, key=lambda q: abs(len(" ".join(paraules[:q])) - len(text) / 2))
    mig = round(f["mots"][k][1] - 0.05, 3)
    return [{"ini": a, "fi": round(mig - 0.04, 3), "text": " ".join(paraules[:k])}, {"ini": mig, "fi": b, "text": " ".join(paraules[k:])}]


def posa_subtitols(escenes):
    """De quan a quan es veu cada subtítol: els mateixos segons al vídeo i al fitxer a part."""
    frases = [f for e in escenes for f in e["frases"]]
    for f, seguent in zip(frases, frases[1:] + [None]):
        fi = min(f["fi"] + 0.6, seguent["ini"] - 0.09) if seguent else f["fi"] + 1.5
        f["sub"] = [round(max(0, f["ini"] - 0.05), 3), round(fi, 3)]
        f["subs"] = parteix(f)
        if min(s["fi"] - s["ini"] for s in f["subs"]) < 0.4:
            sys.exit(f"El subtítol «{f['text']}» no tindria temps de llegir-se: repassa la veu i la transcripció.")


def llargada(fitxer):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(fitxer)], capture_output=True, text=True, check=True)
    return float(r.stdout)


def ajusta(escenes, dits, veu, mots):
    """Posa a cada paraula del guió el moment en què es diu, segons la transcripció."""
    previstes = [f["fi"] - f["ini"] for e in escenes for f in e["frases"]]
    totes = [m for e in escenes for f in e["frases"] for m in f["mots"]]
    iguals = difflib.SequenceMatcher(None, [m[0] for m in totes], [d[0] for d in dits], autojunk=False).get_matching_blocks()
    encerts = sum(n for _, _, n in iguals) / len(totes)
    if encerts < 0.8:
        sys.exit(f"Només coincideixen {encerts:.0%} de les paraules: revisa que la veu digui el text de veu.txt.")
    quan, a0, b0 = [], 0, 0
    for a, b, n in iguals:
        # Entre dues coincidències hi ha el que Whisper ha escrit d'una altra manera («26», «ja.cat/sociograma»):
        # els segons són els del que ha sentit. Si s'ha saltat paraules, van entre les veïnes.
        falten, sentides = totes[a0:a], dits[b0:b]
        if len(falten) == len(sentides):
            quan += [d[1:] for d in sentides]
        elif falten:
            x = sentides[0][1] if sentides else dits[b0 - 1][2] if b0 else 0
            y = sentides[-1][2] if sentides else dits[b][1] if b < len(dits) else x + 0.3 * len(falten)
            total, fet = sum(len(m[0]) + 1 for m in falten), 0
            for m in falten:
                seu = len(m[0]) + 1
                quan.append((x + (y - x) * fet / total, x + (y - x) * (fet + seu) / total))
                fet += seu
        quan += [d[1:] for d in dits[b:b + n]]
        a0, b0 = a + n, b + n
    for m, (x, y) in zip(totes, quan, strict=True):
        m[1:] = [round(x, 3), round(y, 3)]
    # Cap paraula no comença abans que l'anterior ni dura zero, encara que la transcripció vagi justa.
    abans = 0
    for m in totes:
        m[1] = round(max(m[1], abans), 3)
        m[2] = round(max(m[2], m[1] + 0.05), 3)
        abans = m[1] + 0.02
    for f, prevista in zip((f for e in escenes for f in e["frases"]), previstes):
        f["ini"], f["fi"] = f["mots"][0][1], f["mots"][-1][2]
        # Marge ampli per sota: la veu pot fer molt més curta la pausa llarga d'una frase.
        if not 0.25 * prevista < f["fi"] - f["ini"] < 3 * prevista:
            sys.exit(f"«{f['text']}» duraria {f['fi'] - f['ini']:.1f} s i se n'esperaven uns {prevista:.1f}: la veu o la transcripció no van bé en aquest punt.")
    print(f"Paraules trobades: {encerts:.0%}")
    if not veu:
        return totes[-1][2] + ENTRE_ESCENES
    # Si s'ha empalmat alguna frase, la transcripció d'abans ja no serveix: tot el que ve després va fora de temps.
    if Path(mots).stat().st_mtime < Path(veu).stat().st_mtime:
        sys.exit("La veu és més nova que la transcripció: torna a passar Whisper (l'ordre és a GUIO.md).")
    durada = llargada(veu)
    if not -0.2 < durada - totes[-1][2] < 4:
        sys.exit(f"La veu fa {durada:.1f} s i l'última paraula, segons la transcripció, acaba al {totes[-1][2]:.1f}: no són de la mateixa presa.")
    return durada + ENTRE_ESCENES


class Pinta:
    """El navegador amb l'animació oberta. «png(t)» en dona un fotograma."""
    def __init__(self, base, subtitols=False):
        self.pw = sync_playwright().start()
        self.nav = self.pw.chromium.launch()
        self.p = self.nav.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        self.errors = []
        self.p.on("pageerror", lambda e: self.errors.append(str(e)))
        self.p.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        self.p.goto(f"{base}video/animacio.html")
        self.p.wait_for_function("() => window.animacio || window.haFallat", timeout=60000)
        if self.errors:
            sys.exit("\n".join(self.errors))
        self.durada = self.p.evaluate("() => animacio.durada")
        self.subtitols = subtitols

    def png(self, t, format="image/png"):
        d = self.p.evaluate("async ([t, subtitols, format]) => { await animacio.pinta(t, { subtitols }); return document.querySelector('canvas').toDataURL(format, 0.98); }", [t, self.subtitols, format])
        return base64.b64decode(d.split(",", 1)[1])

    def tanca(self):
        self.nav.close()
        self.pw.stop()
        if self.errors:
            print("Errors:", *self.errors, sep="\n")


def proves(base, segons, subtitols):
    SORTIDA.mkdir(exist_ok=True)
    a = Pinta(base, subtitols)
    for t in segons:
        (SORTIDA / f"prova-{t:06.2f}.png").write_bytes(a.png(t))
    a.tanca()
    print(f"{len(segons)} imatges a {SORTIDA}")


def video(base, de, fins, so, subtitols):
    SORTIDA.mkdir(exist_ok=True)
    a = Pinta(base, subtitols)
    fins = min(fins or a.durada, a.durada)
    # Un tros de prova no pot trepitjar mai el vídeo sencer.
    nom = "sociograma" if de <= 0 and fins >= a.durada else f"prova-{de:g}-{fins:g}"
    nom = SORTIDA / f"{nom}{'-subtitulat' if subtitols else ''}.mp4"
    a_mig = nom.with_suffix(".part.mp4")
    ordre = ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", "-"]
    if so:
        ordre += ["-ss", str(de), "-i", so, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    ordre += ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
              "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", str(a_mig)]
    ff = subprocess.Popen(ordre, stdin=subprocess.PIPE)
    total = round((fins - de) * FPS)
    try:
        for k in range(total):
            ff.stdin.write(a.png(de + k / FPS, "image/jpeg"))
            if k % 150 == 0:
                print(f"{k}/{total}", flush=True)
        ff.stdin.close()
        ff.wait()
    except OSError:
        ff.wait()
    finally:
        if ff.poll() is None:
            ff.kill()
        a.tanca()
    if ff.returncode or a.errors:
        sys.exit("El vídeo no s'ha pogut acabar. El d'abans, si n'hi havia, continua sencer.")
    if abs(llargada(a_mig) - total / FPS) > 0.15:
        sys.exit(f"El vídeo fa {llargada(a_mig):.1f} s i n'hauria de fer {total / FPS:.1f}: mira {a_mig.name}.")
    a_mig.replace(nom)
    print(nom)


def subtitols():
    def hora(t):
        return f"{int(t // 3600):02d}:{int(t // 60) % 60:02d}:{t % 60:06.3f}"
    dades = json.loads((AQUI / "temps.json").read_text(encoding="utf-8"))
    subs = [s for e in dades["escenes"] for f in e["frases"] for s in f["subs"]]
    (AQUI / "app").mkdir(exist_ok=True)
    llengues = {"ca": [s["text"].replace("SOL", "sol") for s in subs]}
    llengues |= {f.stem: f.read_text(encoding="utf-8").splitlines() for f in sorted((AQUI / "traduccions").glob("*.txt"))}
    for codi, textos in llengues.items():
        if len(textos) != len(subs):
            sys.exit(f"traduccions/{codi}.txt té {len(textos)} línies i hi ha {len(subs)} subtítols.")
        linies = ["WEBVTT", ""]
        for s, text in zip(subs, textos):
            linies += [f"{hora(s['ini'])} --> {hora(s['fi'])}", text, ""]
        (AQUI / "app" / f"{codi}.vtt").write_text("\n".join(linies), encoding="utf-8", newline="\n")
    print(f"{len(llengues)} llengües, {len(subs)} subtítols a {AQUI / 'app'}")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("que", choices=["temps", "proves", "mira", "guio", "subtitols", "video"])
    p.add_argument("segons", nargs="*", type=float)
    p.add_argument("--mots")
    p.add_argument("--veu")
    p.add_argument("--so")
    p.add_argument("--de", type=float, default=0)
    p.add_argument("--a", type=float, default=0)
    p.add_argument("--subtitols", action="store_true")
    o = p.parse_args()
    if o.que == "temps":
        temps(o.mots, o.veu)
    elif o.que == "subtitols":
        subtitols()
    else:
        base = serveix()
        if o.que == "proves":
            proves(base, o.segons, o.subtitols)
        elif o.que == "video":
            video(base, o.de, o.a, o.so, o.subtitols)
        elif o.que == "guio":
            from guio import fes_guio
            fes_guio(base)
        else:
            webbrowser.open(f"{base}video/animacio.html?mira")
            input("Prem Retorn per acabar. ")
