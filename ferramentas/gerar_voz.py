#!/usr/bin/env python3
"""Gera a narração de um roteiro cena por cena e escreve o JSON de render.

Uso: python3 ferramentas/gerar_voz.py roteiros/02-lava-jato-domicilio.json [--alvo 62]

Motor de voz (variável VOZ_MOTOR):
  mac (padrão)  voz pt-BR do macOS (Luciana); rápida, sem baixar nada. VOZ_MAC=Luciana para trocar.
  voicebox      Voicebox local (Kokoro) em 127.0.0.1:17493; precisa do app aberto.
--alvo N: ajusta a velocidade da fala (só no motor mac) para o vídeo fechar perto de N segundos.
Cada cena vira um áudio; a duração da cena = áudio + 0,25 s de respiro.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile, time, urllib.request

MOTOR = os.environ.get("VOZ_MOTOR", "mac")
VOZ_MAC = os.environ.get("VOZ_MAC", "Luciana")
API = os.environ.get("VOICEBOX_API", "http://127.0.0.1:17493")
PROFILE = os.environ.get("VOICEBOX_PROFILE", "e43903a4-5dcb-473e-a4a4-d9a0b18b9388")
PAD = 0.25
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TROCAS_FALA = {"WhatsApp": "zap", "Instagram": "Instagram"}  # como a voz deve pronunciar (a legenda mantém o original)


def falar_texto(t):
    for a, b in TROCAS_FALA.items():
        t = t.replace(a, b)
    return t.replace("RENDA", "renda")


def call(path, data=None):
    req = urllib.request.Request(API + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"})
    return urllib.request.urlopen(req, timeout=600)


def gerar_voicebox(texto, destino, taxa=None):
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


def gerar_mac(texto, destino, taxa=190):
    aiff = destino + ".aiff"
    subprocess.check_call(["say", "-v", VOZ_MAC, "-r", str(int(taxa)), "-o", aiff, texto])
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-i", aiff, destino])
    os.remove(aiff)


def duracao(arq):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arq])
    return float(out.strip())


def gerar_todas(cenas, tmp, taxa):
    gerar = gerar_mac if MOTOR == "mac" else gerar_voicebox
    clips, durs = [], []
    for i, c in enumerate(cenas):
        wav = os.path.join(tmp, f"{i:02d}.wav")
        gerar(falar_texto(c.get("falar", c["fala"])), wav, taxa)
        pad = os.path.join(tmp, f"{i:02d}p.wav")
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ar", "44100", "-ac", "1",
                               "-af", f"apad=pad_dur={PAD}", pad])
        clips.append(pad)
        durs.append(duracao(pad))
    return clips, durs


def main(roteiro_path, alvo):
    rot = json.load(open(roteiro_path))
    slug = rot["slug"]
    tmp = tempfile.mkdtemp()
    taxa = 190
    clips, durs = gerar_todas(rot["scenes"], tmp, taxa)
    if MOTOR == "mac" and alvo:
        n = len(durs)
        fala_atual, fala_alvo = sum(durs) - n * PAD, alvo - n * PAD
        nova = max(160, min(225, round(taxa * fala_atual / fala_alvo)))
        print(f"1ª passada: {sum(durs):.1f}s a {taxa} palavras/min -> ajustando para {nova} (alvo {alvo}s)")
        if abs(nova - taxa) >= 4:
            taxa = nova
            clips, durs = gerar_todas(rot["scenes"], tmp, taxa)
    cenas = [{"fala": c["fala"], "dur": round(d, 3), "blocks": c["blocks"]} for c, d in zip(rot["scenes"], durs)]
    for i, c in enumerate(cenas):
        print(f"cena {i+1}: {c['dur']:.2f}s")
    lista = os.path.join(tmp, "lista.txt")
    open(lista, "w").write("".join(f"file '{p}'\n" for p in clips))
    saida = os.path.join(ROOT, "public", f"{slug}.wav")
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lista,
                           "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100", saida])
    props = {"audio": f"{slug}.wav", "handle": rot["handle"], "scenes": cenas}
    json.dump(props, open(os.path.join(ROOT, "roteiros", f"{slug}.render.json"), "w"), ensure_ascii=False, indent=1)
    print(f"total {sum(c['dur'] for c in cenas):.1f}s (voz {MOTOR}, {taxa} palavras/min) -> {saida}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("roteiro")
    ap.add_argument("--alvo", type=float, default=0, help="duração-alvo em segundos (motor mac)")
    a = ap.parse_args()
    main(a.roteiro, a.alvo)
