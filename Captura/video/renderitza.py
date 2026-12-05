# SPDX-License-Identifier: AGPL-3.0-or-later
"""Renderitza el vídeo de Captura a partir d'animacio.html.

    python renderitza.py proves 3 12 20     # captures soltes als segons indicats (sortida/prova-*.png)
    python renderitza.py video              # vídeo final ../store/captura-promocional.mp4 (cal sortida/so.wav de mescla.py)

La línia de temps surt de la durada real de cada frase de la veu (sortida/veu/l1.wav … l8.wav).
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE / "sortida"
FPS = 30

LINES = [
    "Vols guardar una pàgina web sencera, i que quedi bé en paper?",
    "Amb Captura, només cal un clic.",
    "Tota la pàgina, de dalt a baix, sense tallar cap línia.",
    "També correus, converses i panells: marca els que vulguis.",
    "Pots retallar, amagar les dades personals i destacar el que és important.",
    "O la converteixes en un document net, a punt per imprimir.",
    "Captura és gratuïta, en català i sense compte. Tot es queda al teu ordinador.",
    "Trobaràs Captura a la botiga de Chrome: ja.cat/captures",
]
# Temps mínim de cada escena i marge després de la veu
MIN = [4.6, 4.6, 6.8, 7.2, 6.4, 6.0, 7.6, 8.4]
PAD = [1.0, 1.4, 2.4, 2.2, 1.6, 1.6, 2.0, 2.6]
LEAD = 0.35  # la veu comença una mica després que l'escena


def timeline() -> dict:
    scenes, lines, t = {}, [], 0.0
    for i in range(8):
        w = wave.open(str(OUT / "veu" / f"l{i + 1}.wav"))
        d = w.getnframes() / w.getframerate()
        length = max(MIN[i], LEAD + d + PAD[i])
        scenes[f"s{i + 1}"] = [round(t, 3), round(t + length, 3)]
        lines.append([round(t + LEAD, 3), round(t + LEAD + d, 3), LINES[i]])
        t += length
    s = scenes
    # Efectes de so sincronitzats amb l'animació
    events = [["whoosh", s[f"s{i}"][0]] for i in (3, 4, 5, 6, 7, 8)]
    c2, c4 = s["s2"][0], s["s4"][0]
    events += [["click", c2 + 1.15], ["click", c2 + 2.9], ["click", c4 + 0.95], ["click", c4 + 2.15], ["click", c4 + 3.35]]
    events += [["paper", s["s3"][0] + 0.2 + i * 0.22] for i in range(5)]
    events += [["pop", s["s7"][0] + 0.45 + i * 0.55] for i in range(5)]
    events += [["chime", s["s8"][0] + 0.1]]
    return {"scenes": scenes, "lines": lines, "events": events, "duration": round(t, 3)}


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "proves"
    tl = timeline()
    (OUT / "temps.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    icon = (HERE.parent / "favicon.svg").read_text(encoding="utf-8")
    html = (HERE / "animacio.html").read_text(encoding="utf-8").replace("ICON_SVG", icon)
    tmp = HERE / "_animacio.html"
    tmp.write_text(html, encoding="utf-8")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        pg.goto(tmp.as_uri())
        pg.wait_for_load_state("networkidle")
        pg.evaluate("(tl) => { window.TL = tl; }", tl)
        pg.wait_for_timeout(500)
        if mode == "proves":
            for s in sys.argv[2:]:
                pg.evaluate(f"render({float(s)})")
                pg.wait_for_timeout(50)
                pg.screenshot(path=str(OUT / f"prova-{s}.png"))
        else:
            # Els fotogrames van directament a ffmpeg (sense escriure milers de PNG a Drive)
            dest = HERE.parent / "store" / "captura-promocional.mp4"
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
    tmp.unlink()
    print("Durada:", tl["duration"], "s")


if __name__ == "__main__":
    main()
