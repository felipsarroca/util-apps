# SPDX-License-Identifier: AGPL-3.0-or-later
"""Banda sonora del vídeo de Captura: música pròpia sintetitzada, efectes i veu.

    python mescla.py        # llegeix sortida/temps.json i sortida/veu/l*.wav; escriu sortida/so.wav

Música alegre a 112 ppm (Do major, I–V–vi–IV): pinzellades de pluck, baix, picarol i un cop suau.
Quan parla la veu, la música baixa (ducking). Tot es genera aquí: sense mostres de tercers.
"""
import json
import wave
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
OUT = HERE / "sortida"
SR = 48000
rng = np.random.default_rng(7)


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def env(n: int, a: float, d: float) -> np.ndarray:
    t = np.arange(n) / SR
    e = np.minimum(1.0, t / max(a, 1e-4)) * np.exp(-t / d)
    return e


def pluck(f: float, dur: float, bright: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.35 * bright * np.sin(4 * np.pi * f * t) + 0.12 * bright * np.sin(6 * np.pi * f * t)
    return s * env(n, 0.004, dur / 3.2)


def bass(f: float, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    e = np.minimum(1, t / 0.01) * np.minimum(1, (dur - t) / 0.05).clip(0) * np.exp(-t / (dur * 1.5))
    return s * e


def pad(fs: list, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.25 * t)) for f in fs) / len(fs)
    e = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6).clip(0)
    return s * e


def hat(dur: float = 0.06) -> np.ndarray:
    n = int(dur * SR)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)  # passa-alts senzill
    return x * env(n, 0.001, dur / 4)


def kick() -> np.ndarray:
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    f = 110 * np.exp(-t / 0.05) + 45
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * env(n, 0.002, 0.08)


def add(buf: np.ndarray, x: np.ndarray, at: float, g: float = 1.0) -> None:
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(x))
    buf[i:j] += g * x[: j - i]


# Efectes
def fx_click() -> np.ndarray:
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2400 * t) * 0.6 + rng.standard_normal(n) * 0.4) * env(n, 0.0005, 0.008)


def fx_whoosh() -> np.ndarray:
    n = int(0.55 * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    # Filtre passa-baixos que s'obre i es tanca: mitjana mòbil variable aproximada amb dos pols
    y = np.zeros(n)
    a = 0.02 + 0.25 * np.sin(np.pi * t / t[-1]) ** 2
    acc = 0.0
    for i in range(n):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y * np.sin(np.pi * t / t[-1]) ** 1.5 * 2.2


def fx_paper() -> np.ndarray:
    n = int(0.18 * SR)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)
    return x * env(n, 0.01, 0.05) * 0.5


def fx_pop(k: int) -> np.ndarray:
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    f0 = midi(72 + [0, 4, 7, 12, 16][k % 5])
    f = f0 * (1 + 0.6 * np.exp(-t / 0.015))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.045)


def fx_chime() -> np.ndarray:
    out = np.zeros(int(2.4 * SR))
    for i, n in enumerate([72, 76, 79, 84]):
        add(out, pluck(midi(n), 2.2, 0.5), i * 0.09, 0.5)
    return out


def read_voice(path: Path) -> np.ndarray:
    w = wave.open(str(path))
    sr = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    if w.getnchannels() == 2:
        x = x.reshape(-1, 2).mean(axis=1)
    g = np.gcd(SR, sr)
    return resample_poly(x, SR // g, sr // g)


def music(total: float) -> np.ndarray:
    bpm = 112
    beat = 60 / bpm
    bar = 4 * beat
    # Do – Sol – Lam – Fa
    chords = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]
    roots = [36, 43, 45, 41]
    m = np.zeros(int((total + 3) * SR))
    nb = int(total / bar) + 2
    melody = [0, 2, 1, 2, 0, 1, 2, 1]  # índexs dins de l'acord, a corxeres
    for b in range(nb):
        t0 = b * bar
        c = chords[b % 4]
        add(m, pad([midi(n) for n in c], bar + 0.6), t0, 0.10)
        for k in range(8):
            n = c[melody[k]] + 12
            if k in (3, 7) and b % 2:
                n += 2 if k == 3 else 0
            add(m, pluck(midi(n), 0.5, 1.0), t0 + k * beat / 2, 0.16 if k % 2 == 0 else 0.11)
        for k in range(4):
            add(m, bass(midi(roots[b % 4]), beat * 0.9), t0 + k * beat, 0.30 if k % 2 == 0 else 0.22)
            add(m, kick(), t0 + k * beat, 0.22 if k % 2 == 0 else 0.0)
            add(m, hat(), t0 + k * beat + beat / 2, 0.06)
            add(m, hat(0.03), t0 + k * beat + beat * 0.75, 0.03)
    return m


def main() -> None:
    tl = json.loads((OUT / "temps.json").read_text(encoding="utf-8"))
    total = tl["duration"]
    n = int((total + 0.2) * SR)

    # Veu
    voice = np.zeros(n)
    for i, (start, _end, _txt) in enumerate(tl["lines"]):
        add(voice, read_voice(OUT / "veu" / f"l{i + 1}.wav"), start, 1.0)

    # Ducking: envolupant de la veu suavitzada
    act = np.abs(voice) > 0.01
    win = int(0.25 * SR)
    act = np.convolve(act.astype(float), np.ones(win) / win, mode="same") > 0.02
    duck = np.where(act, 0.32, 1.0)
    # Suavitza la transició (atac 120 ms, alliberament 400 ms)
    sm = np.empty_like(duck)
    acc = 1.0
    a_dn, a_up = 1 / (0.12 * SR), 1 / (0.4 * SR)
    for i in range(0, n, 64):
        target = duck[i]
        rate = a_dn if target < acc else a_up
        acc += (target - acc) * min(1.0, rate * 64 * 3)
        sm[i : i + 64] = acc

    mus = music(total)[:n]
    # Entrada i sortida de la música
    t = np.arange(n) / SR
    mus *= np.minimum(1, t / 1.2) * np.clip((total - t) / 2.5, 0, 1)
    mus *= sm

    sfx = np.zeros(n)
    pops = 0
    for kind, at in tl["events"]:
        if kind == "click":
            add(sfx, fx_click(), at, 0.35)
        elif kind == "whoosh":
            add(sfx, fx_whoosh(), at - 0.2, 0.10)
        elif kind == "paper":
            add(sfx, fx_paper(), at + 0.15, 0.25)
        elif kind == "pop":
            add(sfx, fx_pop(pops), at + 0.1, 0.22)
            pops += 1
        elif kind == "chime":
            add(sfx, fx_chime(), at, 0.35)

    mix_l = 0.95 * voice + mus + sfx
    # Una mica d'amplada estèreo a la música i els efectes (retard curt a la dreta)
    d = int(0.012 * SR)
    side = np.concatenate([np.zeros(d), (mus + sfx)[:-d]])
    mix_r = 0.95 * voice + 0.5 * (mus + sfx) + 0.5 * side
    st = np.stack([mix_l, mix_r], axis=1)
    peak = np.max(np.abs(st))
    st = st / peak * 0.89
    pcm = (st * 32767).astype(np.int16)
    with wave.open(str(OUT / "so.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("so.wav:", round(n / SR, 2), "s")


if __name__ == "__main__":
    main()
