# SPDX-License-Identifier: AGPL-3.0-or-later
"""Afegeix silencis a la veu, entre frases, perquè els dibuixos tinguin temps de veure's, i mou igual els segons de la transcripció.

    python pauses.py sortida/veu/presa-s42.mp3        # fa sortida/veu/final.wav i final.json

Cal haver fet abans «python renderitza.py temps --mots … --veu …» amb la mateixa presa: d'allà surt on comença cada frase.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
AQUI = Path(__file__).parent
# (escena, frase): segons que s'hi afegeixen al davant. Amb una paraula, la pausa és abans d'aquella paraula.
MES = {
    (3, 1): .15, (4, 1): .5, (5, 1): .25, (5, 2): .2, (5, 3): .1, (6, 1): .4, (6, 2): .35, (6, 3): .15, (6, 4): .35, (6, 5): .55, (6, 6): .6, (6, 7): 1.3,
    (6, 8): .1, (7, 1): .45, (7, 2): .2, (7, 3): .4, (7, 4): .4, (8, 1): .5, (8, 2): .35, (8, 3): .3, (9, 1): .45, (9, 2): .25, (9, 3): .2,
    (9, 3, "tres"): 1.1, (10, 1): .7, (10, 2): .25, (11, 1): .55, (11, 2): .35, (11, 3): .45, (11, 4): .3,
}


def main(presa):
    presa = Path(presa)
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(presa), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True)
    x = np.frombuffer(r.stdout, np.int16).astype(float)
    pas = SR // 100
    nivell = np.sqrt(np.mean(x[: len(x) // pas * pas].reshape(-1, pas) ** 2, axis=1))
    llindar = max(60, np.percentile(nivell, 90) * 0.035)
    escenes = json.loads((AQUI / "temps.json").read_text(encoding="utf-8"))["escenes"]
    totes = [(e, f, m) for e, q in enumerate(escenes, 1) for f, r_ in enumerate(q["frases"], 1) for m in r_["mots"]]
    dits = json.loads(presa.with_suffix(".json").read_text(encoding="utf-8"))
    mots = [w for s in dits["segments"] for w in s["words"]]
    talls = []
    for (e, f, *paraula), mes in MES.items():
        k = next(i for i, (a, b, m) in enumerate(totes) if (a, b) == (e, f) and (not paraula or m[0] == paraula[0]))
        abans, seu = totes[k - 1][2], totes[k][2]
        # El tros més llarg de silenci entre el mig de la paraula d'abans i el mig de la de després.
        a, b = int((abans[1] + abans[2]) * 50), int((seu[1] + seu[2]) * 50) + 1
        millor, ini = (0, 0), None
        for i in range(a, b + 1):
            if i < b and nivell[i] < llindar:
                ini = i if ini is None else ini
            elif ini is not None:
                millor, ini = max(millor, (i - ini, ini)), None
        if millor[0] < 4:
            print(f"Sense silenci on tallar abans de {e}.{f}: «{abans[0]} | {seu[0]}»")
            continue
        talls.append((millor[1] / 100, (millor[1] + millor[0]) / 100, mes))
    talls.sort()
    # La transcripció: les paraules de després de cada silenci es mouen, i les del costat no hi entren.
    for w in mots:
        mig = (w["start"] + w["end"]) / 2
        for a, b, _ in talls:
            if mig < (a + b) / 2:
                w["end"] = max(w["start"] + 0.05, min(w["end"], a)) if w["end"] > a and w["start"] < a else w["end"]
            elif w["start"] < b:
                w["start"] = min(b, w["end"] - 0.05)
        d = sum(mes for a, b, mes in talls if mig >= (a + b) / 2)
        w["start"], w["end"] = round(w["start"] + d, 3), round(w["end"] + d, 3)
    trossos, abans = [], 0
    for a, b, mes in talls:
        c = int((a + b) / 2 * SR)
        trossos += [x[abans:c], np.zeros(int(mes * SR))]
        abans = c
    y = np.concatenate([*trossos, x[abans:]])
    with wave.open(str(presa.with_name("final.wav")), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(y.astype("<i2").tobytes())
    presa.with_name("final.json").write_text(json.dumps(dits, ensure_ascii=False), encoding="utf-8")
    print(f"final.wav: {len(y) / SR:.1f} s, {len(talls)} pauses de {len(MES)}")


main(sys.argv[1])
