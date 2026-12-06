# SPDX-License-Identifier: AGPL-3.0-or-later
"""Veu del vídeo de Pas a pas amb ElevenLabs: Àlex, veu nativa en català semblant a Liam (jove, segura, expressiva); model eleven_v3.

    python veu_elevenlabs.py            # totes les frases
    python veu_elevenlabs.py 3 7        # només les frases indicades

Llegeix la clau d'ELEVENLABS_API_KEY (mai l'escriu enlloc). Escriu sortida/veu/l1.wav … l7.wav (44,1 kHz, mono).
Les frases s'escriuen tal com s'han de dir (per exemple, «ja punt cat barra pas a pas»).
"""
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "sortida" / "veu"
VOICE = "q4qwq5jNxjDi8UoNUCsM"  # Àlex - Catalan Teacher (biblioteca d'ElevenLabs); Liam (TX3LPaxmHKxFdv7VOQHJ) no pronuncia bé el català
MODEL = "eleven_v3"

SPOKEN = [
    "Quantes vegades has hagut d'explicar el mateix... clic a clic?",
    "Ara, fes-ho una sola vegada, amb Pas a pas.",
    "A cada clic, Pas a pas fa la captura i escriu la instrucció. Tot sol!",
    "Afegeix-hi números, fletxes i consells... i difumina les dades personals amb un sol clic.",
    "Projecta-la a classe, o comparteix-la en PDF, Word, Google Docs o pàgina web.",
    "I el millor: és totalment gratuïta! Sense compte, sense anuncis... i en vuit idiomes, també en català.",
    "Pas a pas. Instal·la-la avui mateix: ja punt cat, barra, pas a pas.",
]
# Llavor de cada frase: canvieu-la si Whisper large-v3 hi troba errors.
SEEDS = [1234] * len(SPOKEN)


def tts(text: str, seed: int) -> bytes:
    body = json.dumps({
        "text": text,
        "model_id": MODEL,
        "language_code": "ca",
        "seed": seed,
        "voice_settings": {"stability": float(os.environ.get("ESTABILITAT", "0.5")), "similarity_boost": 0.8, "style": 0.3, "use_speaker_boost": True},
    }).encode("utf-8")
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128",
        data=body,
        headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"], "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req) as r:
        print("  caràcters:", r.headers.get("x-character-count"))
        return r.read()


def main() -> None:
    which = [int(a) for a in sys.argv[1:]] or list(range(1, len(SPOKEN) + 1))
    OUT.mkdir(parents=True, exist_ok=True)
    for i in which:
        print(f"l{i}: {SPOKEN[i - 1]}")
        mp3 = OUT / f"l{i}.mp3"
        mp3.write_bytes(tts(SPOKEN[i - 1], SEEDS[i - 1]))
        # WAV mono, sense el silenci del principi i del final
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-i", str(mp3), "-ac", "1", "-ar", "44100",
            "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse",
            str(OUT / f"l{i}.wav"),
        ], check=True)
        mp3.unlink()


if __name__ == "__main__":
    main()
