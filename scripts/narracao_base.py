"""Leitura de base das aulas com uma voz livre (Piper pt_BR "cadu", CC0), para depois converter com RVC.

    pip install piper-tts
    python scripts/narracao_base.py roteiro.json pt_BR-cadu-medium.onnx pasta_de_saida

O roteiro vem de scripts/narracao.mjs. Sai um WAV por trecho, com o nome que o app espera.
"""
import json
import re
import sys
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from piper import PiperVoice, SynthesisConfig

script, model, out = json.load(open(sys.argv[1], encoding="utf8")), sys.argv[2], Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
voice = PiperVoice.load(model)
RANKS = "um|dois|três|quatro|cinco|seis|sete|oito"


def phonetic(t: str) -> str:
    """A letra E vira o som "ê" direto: escrita, a voz lê "e circunflexo" ou junta com a palavra anterior."""
    t = re.sub(rf"\bE (?={RANKS})", "[[ˈeː]] ", t)
    return re.sub(r"(?<=coluna |eão de )E\b", "[[ˈeː]]", t)


def make(clip: dict) -> float:
    with wave.open(str(out / f"{clip['key']}.wav"), "wb") as w:
        voice.synthesize_wav(phonetic(clip["texto"]), w, syn_config=SynthesisConfig(length_scale=1.08))
    with wave.open(str(out / f"{clip['key']}.wav")) as w:
        return w.getnframes() / w.getframerate()


with ThreadPoolExecutor(2) as pool:
    secs = list(pool.map(make, script))
print(f"{len(secs)} trechos, {sum(secs) / 60:.1f} minutos, o maior com {max(secs):.0f} s")
