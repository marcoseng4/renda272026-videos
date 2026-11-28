#!/usr/bin/env python3
"""Gera a narração de um roteiro cena por cena e escreve o JSON de render.

Uso: python3 ferramentas/gerar_voz.py roteiros/02-lava-jato-domicilio.json [--alvo 62]

Motor de voz (variável VOZ_MOTOR):
  voicebox (padrão)  Voicebox local (Kokoro, voz pm_santa) em 127.0.0.1:17493; precisa do app aberto.
                     O áudio final recebe tratamento (calor, compressão suave, leve ambiente de sala).
  mac                voz pt-BR do macOS (Luciana); VOZ_MAC=<nome> para trocar.
--alvo N: ajusta a velocidade da fala para o vídeo fechar perto de N segundos (voicebox: no máximo +18%).
Cada cena vira um áudio; a duração da cena = áudio + 0,3 s de respiro.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile, time, urllib.request

MOTOR = os.environ.get("VOZ_MOTOR", "voicebox")
VOZ_MAC = os.environ.get("VOZ_MAC", "Luciana")
API = os.environ.get("VOICEBOX_API", "http://127.0.0.1:17493")
PROFILE = os.environ.get("VOICEBOX_PROFILE", "f0f6799c-6f28-49b4-ac83-e85843657685")  # pm_santa (Kokoro, pt-BR)
PAD = 0.3
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TRATAMENTO = ("highpass=f=75,equalizer=f=170:t=o:w=1.6:g=2.5,equalizer=f=3200:t=o:w=1.4:g=1.8,"
              "acompressor=threshold=0.125:ratio=3:attack=12:release=140:makeup=2,aecho=0.85:0.4:28:0.10,"
              "loudnorm=I=-16:TP=-1.5:LRA=9")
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


def sintetizar(cenas, tmp, taxa):
    """Gera o áudio cru de cada cena (a parte lenta no voicebox)."""
    gerar = gerar_mac if MOTOR == "mac" else gerar_voicebox
    raws = []
    for i, c in enumerate(cenas):
        wav = os.path.join(tmp, f"{i:02d}.wav")
        gerar(falar_texto(c.get("falar", c["fala"])), wav, taxa)
        raws.append(wav)
        print(f"  voz da cena {i+1}/{len(cenas)} pronta", flush=True)
    return raws


def finalizar(raws, tmp, fator=1.0):
    """Aplica velocidade (se houver) e o respiro de PAD s entre as cenas."""
    clips, durs = [], []
    for i, wav in enumerate(raws):
        pad = os.path.join(tmp, f"{i:02d}p.wav")
        filtro = (f"atempo={fator:.4f}," if abs(fator - 1) > 0.005 else "") + f"apad=pad_dur={PAD}"
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ar", "44100", "-ac", "1", "-af", filtro, pad])
        clips.append(pad)
        durs.append(duracao(pad))
    return clips, durs


def gerar_todas(cenas, tmp, taxa):
    return finalizar(sintetizar(cenas, tmp, taxa), tmp)


def main(roteiro_path, alvo):
    rot = json.load(open(roteiro_path))
    slug = rot["slug"]
    tmp = tempfile.mkdtemp()
    taxa = 190
    fator = 1.0
    if MOTOR == "voicebox":
        raws = sintetizar(rot["scenes"], tmp, taxa)
        clips, durs = finalizar(raws, tmp)
        if alvo:
            n = len(durs)
            fala_atual, fala_alvo = sum(durs) - n * PAD, alvo - n * PAD
            fator = max(1.0, min(1.18, fala_atual / fala_alvo))
            print(f"voz natural: {sum(durs):.1f}s; velocidade x{fator:.2f} para chegar perto de {alvo}s")
            if fator > 1.005:
                clips, durs = finalizar(raws, tmp, fator)
    else:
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
    cadeia = TRATAMENTO if MOTOR == "voicebox" else "loudnorm=I=-16:TP=-1.5:LRA=11"
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lista,
                           "-af", cadeia, "-ar", "44100", saida])
    props = {"audio": f"{slug}.wav", "handle": rot["handle"], "scenes": cenas}
    json.dump(props, open(os.path.join(ROOT, "roteiros", f"{slug}.render.json"), "w"), ensure_ascii=False, indent=1)
    print(f"total {sum(c['dur'] for c in cenas):.1f}s (voz {MOTOR}{', x%.2f' % fator if MOTOR == 'voicebox' else ', %d palavras/min' % taxa}) -> {saida}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("roteiro")
    ap.add_argument("--alvo", type=float, default=0, help="duração-alvo em segundos (motor mac)")
    a = ap.parse_args()
    main(a.roteiro, a.alvo)
