# SPDX-License-Identifier: AGPL-3.0-or-later
"""Banda sonora del vídeo de Pas a pas: música pròpia sintetitzada, efectes i veu.

    python mescla.py        # llegeix sortida/temps.json i sortida/veu/l*.wav; escriu sortida/so.wav

Música enèrgica i optimista a 122 ppm en Fa major (I–vi–IV–V): marimba, baix saltironejant,
picarols, palmells al 2 i al 4 i un cop suau. Efectes de petjada a cada clic.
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
rng = np.random.default_rng(11)


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def env(n: int, a: float, d: float) -> np.ndarray:
    t = np.arange(n) / SR
    return np.minimum(1.0, t / max(a, 1e-4)) * np.exp(-t / d)


def add(buf: np.ndarray, x: np.ndarray, at: float, g: float = 1.0) -> None:
    i = int(at * SR)
    if i < 0:
        x, i = x[-i:], 0
    if i >= len(buf):
        return
    j = min(len(buf), i + len(x))
    buf[i:j] += g * x[: j - i]


def lowpass(x: np.ndarray, a: float) -> np.ndarray:
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


# Instruments
def marimba(f: float, dur: float = 0.6) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.22)
    bar = 0.45 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / 0.035)  # parcial de marimba
    return (body + bar) * np.minimum(1, t / 0.002)


def bell(f: float, dur: float = 1.2) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.15)
    return s * env(n, 0.002, 0.35)


def bass(f: float, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.1 * np.sin(6 * np.pi * f * t)
    e = np.minimum(1, t / 0.006) * np.clip((dur - t) / 0.04, 0, 1) * np.exp(-t / (dur * 1.2))
    return s * e


def pad(fs: list, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t + 0.4 * np.sin(2 * np.pi * 0.3 * t)) + 0.5 * np.sin(2 * np.pi * f * 1.004 * t) for f in fs) / len(fs)
    return s * np.minimum(1, t / 0.4) * np.clip((dur - t) / 0.5, 0, 1)


def hat(dur: float = 0.05) -> np.ndarray:
    n = int(dur * SR)
    x = np.diff(rng.standard_normal(n), prepend=0)
    return x * env(n, 0.001, dur / 4)


def clap() -> np.ndarray:
    n = int(0.2 * SR)
    x = np.diff(rng.standard_normal(n), prepend=0) * 0.6 + rng.standard_normal(n) * 0.4
    e = np.zeros(n)
    for k, off in enumerate((0, 0.011, 0.022)):  # tres cops gairebé junts
        i = int(off * SR)
        e[i:] += env(n - i, 0.001, 0.012 if k < 2 else 0.06)
    return x * e * 0.6


def kick() -> np.ndarray:
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    f = 120 * np.exp(-t / 0.04) + 48
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.09)


# Efectes
def fx_click() -> np.ndarray:
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2600 * t) * 0.6 + rng.standard_normal(n) * 0.4) * env(n, 0.0005, 0.008)


def fx_step() -> np.ndarray:
    """Petjada: un cop greu i rodó amb una mica de fregadís."""
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    f = 150 * np.exp(-t / 0.03) + 70
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.05)
    scuff = lowpass(rng.standard_normal(n), 0.25) * env(n, 0.004, 0.03)
    return thump + 0.5 * scuff


def fx_whoosh(dur: float = 0.55) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    a = 0.02 + 0.25 * np.sin(np.pi * t / t[-1]) ** 2
    y = np.empty(n)
    acc = 0.0
    for i in range(n):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y * np.abs(np.sin(np.pi * t / t[-1])) ** 1.5 * 2.2


def fx_pop(k: int) -> np.ndarray:
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    f0 = midi(77 + [0, 4, 7, 12, 16][k % 5])
    f = f0 * (1 + 0.6 * np.exp(-t / 0.015))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.045)


def fx_sparkle() -> np.ndarray:
    out = np.zeros(int(1.2 * SR))
    for i, nn in enumerate([89, 93, 96, 100, 101]):
        add(out, bell(midi(nn), 0.9), i * 0.05, 0.35)
    return out


def fx_tick(k: int) -> np.ndarray:
    return marimba(midi(77 + [0, 2, 4, 5, 7, 9, 11, 12][k % 8]), 0.35)


def fx_chime() -> np.ndarray:
    out = np.zeros(int(2.4 * SR))
    for i, nn in enumerate([77, 81, 84, 89]):
        add(out, bell(midi(nn), 2.0), i * 0.08, 0.5)
        add(out, marimba(midi(nn - 12), 0.8), i * 0.08, 0.35)
    return out


def read_voice(path: Path) -> np.ndarray:
    w = wave.open(str(path))
    sr = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    if w.getnchannels() == 2:
        x = x.reshape(-1, 2).mean(axis=1)
    g = np.gcd(SR, sr)
    return resample_poly(x, SR // g, sr // g)


def music(total: float, lift: float) -> np.ndarray:
    """Fa – Rem – Sib – Do. A partir de `lift` (gratuïta) entra un picarol i el baix dobla."""
    bpm = 122
    beat = 60 / bpm
    bar = 4 * beat
    chords = [[65, 69, 72], [62, 65, 69], [58, 62, 65], [60, 64, 67]]
    roots = [41, 38, 34, 36]
    m = np.zeros(int((total + 3) * SR))
    nb = int(total / bar) + 2
    # Melodia de marimba a corxeres (semitons sobre la fonamental de l'acord), amb síncopes
    riff = [[0, 7, 12, None, 7, 12, 16, 12], [0, 7, 12, None, 14, 12, 7, None]]
    for b in range(nb):
        t0 = b * bar
        c = chords[b % 4]
        up = t0 >= lift - 0.01
        add(m, pad([midi(n) for n in c], bar + 0.5), t0, 0.07)
        for k, iv in enumerate(riff[b % 2]):
            if iv is None:
                continue
            add(m, marimba(midi(c[0] + iv)), t0 + k * beat / 2, 0.20 if k % 2 == 0 else 0.14)
        # Baix saltironejant: negra, corxera amb puntet
        for k in range(4):
            r = midi(roots[b % 4])
            add(m, bass(r, beat * 0.55), t0 + k * beat, 0.32)
            if up or k % 2:
                add(m, bass(r * 2, beat * 0.25), t0 + k * beat + beat * 0.75, 0.16)
            add(m, kick(), t0 + k * beat, 0.24 if k % 2 == 0 else (0.12 if up else 0.0))
            if k % 2:
                add(m, clap(), t0 + k * beat, 0.20)
            add(m, hat(), t0 + k * beat + beat / 2, 0.06)
            add(m, hat(0.03), t0 + k * beat + beat * 0.25, 0.025)
        if up:
            for k in range(4):
                add(m, bell(midi(c[k % 3] + 24), 0.6), t0 + k * beat + beat / 2, 0.05)
    return m


def main() -> None:
    tl = json.loads((OUT / "temps.json").read_text(encoding="utf-8"))
    total = tl["duration"]
    n = int((total + 0.2) * SR)

    voice = np.zeros(n)
    for i, (start, _end, _txt) in enumerate(tl["lines"]):
        add(voice, read_voice(OUT / "veu" / f"l{i + 1}.wav"), start, 1.0)

    # Ducking: envolupant de la veu suavitzada
    act = np.abs(voice) > 0.01
    win = int(0.25 * SR)
    act = np.convolve(act.astype(float), np.ones(win) / win, mode="same") > 0.02
    duck = np.where(act, 0.32, 1.0)
    sm = np.empty_like(duck)
    acc = 1.0
    a_dn, a_up = 1 / (0.12 * SR), 1 / (0.4 * SR)
    for i in range(0, n, 64):
        target = duck[i]
        rate = a_dn if target < acc else a_up
        acc += (target - acc) * min(1.0, rate * 64 * 3)
        sm[i : i + 64] = acc

    mus = music(total, tl["scenes"]["s6"][0])[:n]
    t = np.arange(n) / SR
    mus *= np.minimum(1, t / 0.8) * np.clip((total - t) / 2.5, 0, 1)
    mus *= sm

    sfx = np.zeros(n)
    pops = ticks = 0
    for kind, at in tl["events"]:
        if kind == "click":
            add(sfx, fx_click(), at, 0.35)
        elif kind == "step":
            add(sfx, fx_step(), at, 0.45)
        elif kind == "whoosh":
            add(sfx, fx_whoosh(), at - 0.2, 0.10)
        elif kind == "whoosh_s":
            add(sfx, fx_whoosh(0.35), at - 0.05, 0.07)
        elif kind == "pop":
            add(sfx, fx_pop(pops), at + 0.1, 0.22)
            pops += 1
        elif kind == "sparkle":
            add(sfx, fx_sparkle(), at, 0.30)
        elif kind == "tick":
            add(sfx, fx_tick(ticks), at, 0.18)
            ticks += 1
        elif kind == "chime":
            add(sfx, fx_chime(), at, 0.35)

    mix_l = 0.95 * voice + mus + sfx
    d = int(0.012 * SR)
    side = np.concatenate([np.zeros(d), (mus + sfx)[:-d]])
    mix_r = 0.95 * voice + 0.5 * (mus + sfx) + 0.5 * side
    st = np.stack([mix_l, mix_r], axis=1)
    st = st / np.max(np.abs(st)) * 0.89
    with wave.open(str(OUT / "so.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())
    print("so.wav:", round(n / SR, 2), "s")


if __name__ == "__main__":
    main()
