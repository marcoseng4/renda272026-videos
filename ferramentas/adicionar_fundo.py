#!/usr/bin/env python3
"""Adiciona trilha de fundo sintetizada (sem direitos autorais) sob a narração.

Uso: python3 ferramentas/adicionar_fundo.py longo-lava-jato [--mood leve|marcha|misterio] [--bpm 100] [--nivel 0.2]
Lê roteiros/<slug>.render.json (gerado por gerar_voz.py) e public/<slug>.wav (voz),
gera a música na duração exata, mistura e atualiza o render.json para usar public/<slug>.mix.wav.
--nivel = volume da música relativo à voz (0.2 ≈ −14 dB; 0.5 = −6 dB, bem alto).
Trilha: sintetizador do fabrica-de-shorts (MIT, labs/paullabs) em ferramentas/fundo/.
"""
import argparse, json, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FUNDO = os.path.join(ROOT, "ferramentas", "fundo")

ap = argparse.ArgumentParser()
ap.add_argument("slug")
ap.add_argument("--mood", default="leve")
ap.add_argument("--bpm", type=int, default=96)
ap.add_argument("--root", type=int, default=60)
ap.add_argument("--nivel", type=float, default=0.2)
a = ap.parse_args()

rj = os.path.join(ROOT, "roteiros", f"{a.slug}.render.json")
props = json.load(open(rj))
voz = os.path.join(ROOT, "public", f"{a.slug}.wav")
dur = sum(s["dur"] for s in props["scenes"])

work = tempfile.mkdtemp()
cues = os.path.join(work, "cues.json")
json.dump({"dur": round(dur, 2), "bpm": a.bpm, "root": a.root, "mood": a.mood, "sfx": []}, open(cues, "w"))
subprocess.check_call([sys.executable, os.path.join(FUNDO, "trilha.py"), cues, "--out", work])
mix = os.path.join(work, "mix.wav")
subprocess.check_call([sys.executable, os.path.join(FUNDO, "mix.py"), voz, os.path.join(work, "music.wav"),
                       os.path.join(work, "sfx.wav"), "--out", mix, "--music-ratio", str(a.nivel)])
saida = os.path.join(ROOT, "public", f"{a.slug}.mix.wav")
subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-i", mix, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                       "-ar", "44100", "-ac", "2", saida])
props["audio"] = f"{a.slug}.mix.wav"
json.dump(props, open(rj, "w"), ensure_ascii=False, indent=1)
print(f"ok: {saida}  (música a {a.nivel} da voz, mood={a.mood}, {dur:.1f}s)")
