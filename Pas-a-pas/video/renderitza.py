# SPDX-License-Identifier: AGPL-3.0-or-later
"""Renderitza el vídeo de presentació de Pas a pas a partir d'animacio.html.

    python renderitza.py proves 3 12 20     # fotogrames solts als segons indicats (sortida/prova-*.png)
    python renderitza.py video              # vídeo final ../store/pasapas-promocional.mp4 (cal sortida/so.wav de mescla.py)

La línia de temps surt de la durada real de cada frase de la veu (sortida/veu/l1.wav … l7.wav).
Les preses en brut són a ../store/brut (scripts/captures.py).
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "sortida"
FPS = 30

# Subtítols (com s'han d'escriure, no com es diuen)
LINES = [
    "Quantes vegades has hagut d'explicar el mateix… clic a clic?",
    "Ara, fes-ho una sola vegada, amb Pas a pas.",
    "A cada clic, Pas a pas fa la captura i escriu la instrucció. Tot sol!",
    "Afegeix-hi números, fletxes i consells… i difumina les dades personals amb un sol clic.",
    "Projecta-la a classe, o comparteix-la en PDF, Word, Google Docs o pàgina web.",
    "I el millor: és totalment gratuïta! Sense compte, sense anuncis… i en vuit idiomes, també en català.",
    "Pas a pas. Instal·la-la avui mateix: ja.cat/pas-a-pas",
]
# Temps mínim de cada escena i marge després de la veu
MIN = [4.4, 4.8, 7.4, 9.6, 6.6, 9.6, 6.4]
PAD = [0.9, 1.4, 1.8, 1.6, 1.6, 1.8, 2.6]
LEAD = 0.35  # la veu comença una mica després que l'escena


def timeline() -> dict:
    scenes, lines, t = {}, [], 0.0
    for i in range(len(LINES)):
        w = wave.open(str(OUT / "veu" / f"l{i + 1}.wav"))
        d = w.getnframes() / w.getframerate()
        length = max(MIN[i], LEAD + d + PAD[i])
        scenes[f"s{i + 1}"] = [round(t, 3), round(t + length, 3)]
        lines.append([round(t + LEAD, 3), round(t + LEAD + d, 3), LINES[i]])
        t += length
    s = scenes
    # Efectes de so sincronitzats amb l'animació (mateixos temps que animacio.html)
    a2, a3, a4, a5, a6, a7 = (s[f"s{i}"][0] for i in range(2, 8))
    L3 = s["s3"][1] - a3
    L4 = s["s4"][1] - a4
    ev = [["whoosh", x] for x in (a2, a3, a4, a5, a6, a7)]
    ev += [["pop", s["s1"][0] + 0.5 + i * 0.75] for i in range(3)]
    ev += [["click", a2 + 1.15], ["click", a2 + 2.55]]
    for k in range(3):
        c = a3 + 0.9 + k * (L3 - 1.6) / 3
        ev += [["click", c], ["step", c + 0.08], ["whoosh_s", c + 0.25]]
    split = a4 + L4 * 0.55
    ev += [["click", a4 + 0.9 + k * 0.8] for k in range(3)] + [["click", a4 + 3.3]]
    ev += [["click", split + 0.9], ["sparkle", split + 1.2]]
    ev += [["pop", a5 + 2.4 + k * 0.32] for k in range(4)]
    ev += [["chime", a6 + 0.35]] + [["pop", a6 + 2.5 + k * 0.35] for k in range(3)]
    ev += [["tick", a6 + 4.6 + k * 0.42] for k in range(8)]
    ev += [["step", a7 + 0.1 + k * 0.22] for k in range(5)] + [["chime", a7 + 1.25]]
    return {"scenes": scenes, "lines": lines, "events": ev, "duration": round(t, 3)}


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "proves"
    tl = timeline()
    (OUT / "temps.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    data = {
        "boxes": json.loads((ROOT / "store" / "brut" / "caixes.json").read_text(encoding="utf-8")),
        "langs": json.loads((ROOT / "store" / "brut" / "idiomes.json").read_text(encoding="utf-8")),
    }
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        pg.goto((HERE / "animacio.html").as_uri())
        pg.wait_for_load_state("networkidle")
        pg.evaluate("([tl, d]) => setup(tl, d)", [tl, data])
        pg.wait_for_timeout(800)
        if mode == "proves":
            for s in sys.argv[2:]:
                pg.evaluate(f"render({float(s)})")
                pg.wait_for_timeout(60)
                pg.screenshot(path=str(OUT / f"prova-{s}.png"))
        else:
            # Els fotogrames van directament a ffmpeg (sense escriure milers de PNG a Drive)
            dest = ROOT / "store" / "pasapas-promocional.mp4"
            ff = subprocess.Popen([
                "ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-i", "-",
                "-i", str(OUT / "so.wav"), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", str(dest),
            ], stdin=subprocess.PIPE)
            n = int(tl["duration"] * FPS)
            for i in range(n):
                pg.evaluate(f"render({i / FPS})")
                ff.stdin.write(pg.screenshot(type="png"))
                if i % 150 == 0:
                    print(f"{i}/{n}", flush=True)
            ff.stdin.close()
            ff.wait()
            print("Vídeo:", dest)
        b.close()
    print("Durada:", tl["duration"], "s")


if __name__ == "__main__":
    main()
