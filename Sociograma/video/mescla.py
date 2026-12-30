# SPDX-License-Identifier: AGPL-3.0-or-later
"""La banda sonora: música i efectes propis, fets de cordes pinçades com gomes, i la veu a sobre.

    python mescla.py                      # només música i efectes, a sortida/so.wav
    python mescla.py --veu veu.mp3        # amb la veu, que fa abaixar la música quan parla

Els moments surten de temps.json, a través d'animacio.js: primer cal «python renderitza.py temps». Sense mostres de tercers.
"""
import argparse
import subprocess
import sys
import wave

import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
from scipy.signal import butter, lfilter, sosfilt

from captures import serveix
from renderitza import FINAL, SORTIDA, Pinta

SR = 48000
PULS = 60 / 92
atzar = np.random.default_rng(26)

# Re major. Dos compassos per acord: re, si menor, sol i la suspès.
ACORDS = [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 62, 64]]
ARPEGI = [0, 2, 3, 4, 3, 2, 1, 2]
TEMA = [[(0, 78), (1.5, 76), (3, 74), (4.5, 69), (6, 71)], [(0, 74), (1.5, 71), (3, 69), (5, 66)],
        [(0, 71), (1.5, 74), (3, 76), (4.5, 78)], [(0, 76), (2, 74), (4, 76), (6, 81)]]
# Quant sona cada cosa a cada escena: a la 1, la 7 i la 9 la música es fa petita i deixa parlar.
CAPES = {
    #          1    2    3    4    5    6    7    8    9    10   11
    "coixi":  [.45, .7,  .5,  .5,  .5,  .6,  1,   .5,  1,   .6,  .9],
    "arpegi": [0,   .45, .8,  1,   1,   1,   .35, 1,   .22, .9,  .7],
    "baix":   [0,   .3,  .9,  1,   1,   1,   .2,  1,   0,   .9,  .6],
    "tema":   [0,   0,   .3,  .8,  .5,  1,   0,   .9,  0,   .8,  1],
    "ritme":  [0,   0,   .6,  .8,  .8,  1,   0,   1,   0,   .8,  .3],
}


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)


def suma(on, x, t, g=1.0):
    i = max(0, round(t * SR))
    j = min(len(on), i + len(x))
    if j > i:
        on[i:j] += g * x[: j - i]


cordes = {}


def corda(nota, dur=1.4, clar=0.5, viu=0.996):
    """Una corda pinçada (Karplus-Strong), calculada període a període."""
    clau = (nota, dur, clar, viu)
    if clau not in cordes:
        fina = 2 if nota > 66 else 1          # les agudes, amb el doble de mostres perquè afinin
        periode = SR * fina / hz(nota) - 0.5
        n = int(periode)
        b = lfilter([clar], [1, clar - 1], atzar.uniform(-1, 1, n + 1))
        b -= b.mean()
        trossos = [b[1:]]
        for _ in range(int(dur * SR * fina / n)):
            nou = 0.5 * (b[1:] + b[:-1]) * viu
            b = np.concatenate([b[-1:], nou])
            trossos.append(nou)
        x = np.concatenate(trossos)
        real = SR * fina / (n + 0.5)          # la part de període que s'ha perdut en arrodonir es recupera estirant el so
        x = np.interp(np.arange(0, len(x) - 1, fina * hz(nota) / real), np.arange(len(x)), x)
        x = x[: int(dur * SR)]
        x *= np.minimum(1, np.arange(len(x)) / 60) * np.clip((len(x) - np.arange(len(x))) / (0.15 * SR), 0, 1)
        cordes[clau] = x / np.abs(x).max()
    return cordes[clau]


def coixi(notes, dur):
    t = np.arange(int(dur * SR)) / SR
    x = sum(np.sin(2 * np.pi * hz(n) * d * t + 0.5 * np.sin(2 * np.pi * 0.23 * t + n)) for n in notes for d in (0.9985, 1.0015))
    return x / (2 * len(notes)) * np.minimum(1, t / 1.1) * np.clip((dur - t) / 1.2, 0, 1)


def fregadis(dur=0.06):
    n = int(dur * SR)
    return sosfilt(butter(2, 5200, "high", fs=SR, output="sos"), atzar.standard_normal(n)) * np.exp(-np.arange(n) / SR / 0.013)


def cop():
    t = np.arange(int(0.3 * SR)) / SR
    return np.sin(2 * np.pi * np.cumsum(45 + 70 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.085)


def musica(durada, inicis):
    n = int((durada + 4) * SR)
    capes = {k: np.zeros(n) for k in CAPES}
    acord = 8 * PULS
    for k in range(int(durada / acord) + 1):
        t0, notes = k * acord, ACORDS[k % 4]
        suma(capes["coixi"], coixi([v + 12 for v in notes[1:]], acord + 1.2), t0)
        for q in range(16):
            suma(capes["arpegi"], corda(notes[ARPEGI[q % 8]] + 12, 1.1, 0.42), t0 + q * PULS / 2 + atzar.normal(0, 0.004), 0.9 if q % 4 == 0 else 0.62)
            suma(capes["ritme"], fregadis(), t0 + q * PULS / 2 + PULS / 4, 0.30 if q % 2 else 0.18)
        for q in range(4):
            suma(capes["baix"], corda(notes[0], 1.6, 0.22, 0.998), t0 + q * 2 * PULS, 1 if q % 2 == 0 else 0.7)
            suma(capes["ritme"], cop(), t0 + q * 2 * PULS, 0.55)
        for q, nota in TEMA[k % 4]:
            suma(capes["tema"], corda(nota, 1.7, 0.7), t0 + q * PULS, 0.8)
    t = np.arange(n) / SR
    escena = np.clip(np.searchsorted(inicis, t, side="right") - 1, 0, len(inicis) - 1)
    nivell = {"coixi": 0.085, "arpegi": 0.15, "baix": 0.21, "tema": 0.13, "ritme": 0.10}
    surt = np.zeros(n)
    for k, x in capes.items():
        surt += x * nivell[k] * gaussian_filter1d(np.array(CAPES[k])[escena][::480], 45).repeat(480)[:n]
    return surt


def efectes(durada, sons):
    x = np.zeros(int((durada + 4) * SR))
    gomes = 0
    for s in sons:
        so, t = s["so"], s["t"]
        if so == "vol":                       # la classe que canvia de lloc: aire
            m = int((s["dur"] + 0.25) * SR)
            aire = sosfilt(butter(2, [350, 2400], "band", fs=SR, output="sos"), atzar.standard_normal(m))
            suma(x, aire * np.sin(np.pi * np.arange(m) / m) ** 2, t - 0.05, 0.05)
        elif so == "goma":                    # la goma que encercla algú: dues notes que s'estiren
            suma(x, corda([62, 69, 66, 74][gomes % 4], 0.8, 0.8), t + 0.05, 0.22)
            suma(x, corda([69, 74, 74, 78][gomes % 4], 0.8, 0.8), t + 0.13, 0.17)
            gomes += 1
        elif so == "pinca":                   # les tres persones que trien Vera
            for mes, g in ((0, 0.42), (12, 0.2), (-12, 0.2)):
                suma(x, corda([62, 66, 69][s["to"]] + mes, 2.4, 0.75, 0.999), t, g)
        elif so == "toc":
            suma(x, corda(81, 0.25, 0.9, 0.97), t, 0.18)
        elif so == "logo":
            for k, nota in enumerate((50, 57, 62, 66, 69, 74, 78)):
                suma(x, corda(nota, 3.2, 0.6, 0.999), t + k * 0.075, 0.26)
    return x


def llegeix(fitxer):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", fitxer, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.int16) / 32768


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--veu")
    o = p.parse_args()
    a = Pinta(serveix())
    durada, sons, inicis, provisional = a.p.evaluate("() => [animacio.durada, animacio.sons, animacio.escenes.map(e => e.ini), animacio.provisional]")
    a.tanca()
    n = int(durada * SR)
    t = np.arange(n) / SR
    fons = musica(durada, inicis)[:n] * np.minimum(1, t / 1.2) * np.clip((durada - t) / 2.4, 0, 1)
    sorolls = efectes(durada, sons)[:n] * np.clip((durada - t) / 1.2, 0, 1)
    veu = np.zeros(n)
    if o.veu:
        x = llegeix(o.veu)
        # El vídeo acaba uns segons després de la veu. Si no quadra, temps.json és d'una altra presa i la veu quedaria tallada.
        if provisional or abs(len(x) / SR + FINAL - durada) > 0.2:
            sys.exit("temps.json no és d'aquesta veu. Abans: python renderitza.py temps --mots … --veu …")
        sona = np.abs(x) > 0.02
        if sona.mean() < 0.05:
            sys.exit("La veu és gairebé muda: mira el fitxer abans de mesclar-la.")
        suma(veu, x * 0.16 / np.sqrt(np.mean(x[sona] ** 2)), 0)
        parla = maximum_filter1d(np.abs(veu[::480]), 35) > 0.03
        abaixa = gaussian_filter1d(np.where(parla, 0.34, 1.0), 14).repeat(480)[:n]
        fons *= abaixa
        sorolls *= 0.55 + 0.45 * abaixa
    # La música, una mica més oberta que la veu: la banda dreta arriba 11 ms més tard i més fluixa.
    retard = int(0.011 * SR)
    ample = fons + sorolls
    dreta = 0.6 * ample + 0.4 * np.concatenate([np.zeros(retard), ample[:-retard]])
    st = np.tanh(np.stack([veu + ample, veu + dreta], axis=1) * 1.1)
    st *= 0.89 / np.abs(st).max()
    if not np.isfinite(st).all():
        sys.exit("La mescla ha sortit malament: hi ha valors que no són cap so.")
    SORTIDA.mkdir(exist_ok=True)
    with wave.open(str(SORTIDA / "so.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())
    print(f"so.wav: {durada} s" + ("" if o.veu else ", sense veu"))


if __name__ == "__main__":
    main()
