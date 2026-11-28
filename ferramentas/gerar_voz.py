#!/usr/bin/env python3
"""Gera a narração de um roteiro no Voicebox (local) e escreve o JSON de render.

Uso: python3 ferramentas/gerar_voz.py roteiros/piloto.json
Requer: Voicebox aberto (API em 127.0.0.1:17493) e ffmpeg/ffprobe no PATH.
Cada cena vira um áudio; a duração da cena = áudio + 0,25 s de respiro.
"""
import json, os, shutil, subprocess, sys, tempfile, time, urllib.request

API = os.environ.get("VOICEBOX_API", "http://127.0.0.1:17493")
PROFILE = os.environ.get("VOICEBOX_PROFILE", "e43903a4-5dcb-473e-a4a4-d9a0b18b9388")  # RendUp Narrador (kokoro/pm_alex)
PAD = 0.25
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def call(path, data=None):
    req = urllib.request.Request(API + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"})
    return urllib.request.urlopen(req, timeout=600)


def gerar(texto, destino):
    r = json.load(call("/generate", {"profile_id": PROFILE, "engine": "kokoro", "language": "pt", "text": texto}))
    gid = r["id"]
    for _ in range(300):
        with call(f"/generate/{gid}/status") as s:
            ultimo = None
            for linha in s:
                linha = linha.decode().strip()
                if linha.startswith("data:"):
                    ultimo = json.loads(linha[5:])
                    if ultimo["status"] in ("completed", "failed"):
                        break
        if ultimo and ultimo["status"] == "completed":
            break
        if ultimo and ultimo["status"] == "failed":
            sys.exit(f"Falhou: {ultimo.get('error')}")
        time.sleep(1)
    with call(f"/audio/{gid}") as a, open(destino, "wb") as f:
        shutil.copyfileobj(a, f)


def duracao(arq):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arq])
    return float(out.strip())


def main(roteiro_path):
    rot = json.load(open(roteiro_path))
    slug = rot["slug"]
    tmp = tempfile.mkdtemp()
    clips, cenas = [], []
    for i, c in enumerate(rot["scenes"]):
        wav = os.path.join(tmp, f"{i:02d}.wav")
        gerar(c.get("falar", c["fala"]), wav)
        pad = os.path.join(tmp, f"{i:02d}p.wav")
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ar", "44100", "-ac", "1",
                               "-af", f"apad=pad_dur={PAD}", pad])
        clips.append(pad)
        cenas.append({"fala": c["fala"], "dur": round(duracao(pad), 3), "blocks": c["blocks"]})
        print(f"cena {i+1}: {cenas[-1]['dur']:.2f}s")
    lista = os.path.join(tmp, "lista.txt")
    open(lista, "w").write("".join(f"file '{p}'\n" for p in clips))
    saida = os.path.join(ROOT, "public", f"{slug}.wav")
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lista,
                           "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100", saida])
    props = {"audio": f"{slug}.wav", "handle": rot["handle"], "scenes": cenas}
    json.dump(props, open(os.path.join(ROOT, "roteiros", f"{slug}.render.json"), "w"), ensure_ascii=False, indent=1)
    print(f"total {sum(c['dur'] for c in cenas):.1f}s -> {saida}")


if __name__ == "__main__":
    main(sys.argv[1])
