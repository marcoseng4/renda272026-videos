#!/usr/bin/env python3
"""Mix com nível travado: música e SFX a 50 % da voz (−6 dB, RMS com gate).

Uso:  python3 ferramentas/mix.py voz.mp3 work/music.wav work/sfx.wav --out work/mix.wav

- A voz não é tocada: sem EQ, sem compressão, sem re-timing. Ela define o comprimento do mix.
- Música: um ganho linear único para que o RMS com gate fique em 0,5 × o da voz.
- SFX: o mesmo alvo de 0,5 × (ou menos), com limitador só no stem de SFX para que nenhum pico passe 0,7 × o pico da voz.
- Sem ducking e sem compressão no mix. O loudness final (ganho linear + limitador de pico) é feito no finish.sh.
Grava mix.wav em float 32 (sem clip) e imprime os níveis medidos.
"""
import argparse
import subprocess

import numpy as np
from scipy import ndimage

SR = 48000


def load(path, n=None):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2).T
    if n is not None:
        x = np.pad(x, ((0, 0), (0, max(0, n - x.shape[1]))))[:, :n]
    return x


def gated_rms(x, block=0.4, hop=0.1, rel_db=20.0):
    """RMS só dos blocos ativos: acima de −70 dBFS e no máximo rel_db abaixo do percentil 95."""
    m = x.mean(0)
    b, h = int(block * SR), int(hop * SR)
    if len(m) < b:
        return float(np.sqrt(np.mean(m ** 2)))
    idx = np.arange(0, len(m) - b + 1, h)
    p = np.array([np.mean(m[i:i + b] ** 2) for i in idx])
    db = 10 * np.log10(p + 1e-20)
    keep = (db > -70) & (db > np.percentile(db, 95) - rel_db)
    return float(np.sqrt(p[keep].mean())) if keep.any() else 0.0


def peak_limit(x, ceil, look=0.005, rel=0.08):
    pk = np.abs(x).max(0)
    g = np.minimum(1.0, ceil / np.maximum(pk, 1e-12))
    L = max(1, int(look * SR))
    g = ndimage.minimum_filter1d(g, 2 * L + 1, mode="nearest")
    # release suave: recuperação exponencial
    kr = 1 - np.exp(-1 / (rel * SR))
    out = np.empty_like(g)
    s = 1.0
    for i, v in enumerate(g):
        s = v if v < s else s + (v - s) * kr
        out[i] = s
    out = ndimage.uniform_filter1d(out, 2 * L + 1, mode="nearest")
    y = x * out[None, :]
    over = np.abs(y).max() / ceil
    return (y / over if over > 1 else y), float(out.min())


def db(r):
    return 20 * np.log10(max(r, 1e-12))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("voice")
    ap.add_argument("music")
    ap.add_argument("sfx")
    ap.add_argument("--out", default="work/mix.wav")
    ap.add_argument("--music-ratio", type=float, default=0.5)
    ap.add_argument("--sfx-ratio", type=float, default=0.5)
    ap.add_argument("--sfx-peak", type=float, default=0.7, help="pico máx. do SFX em relação ao pico da voz")
    a = ap.parse_args()

    v = load(a.voice)
    n = v.shape[1]
    m, s = load(a.music, n), load(a.sfx, n)
    Rv, Pv = gated_rms(v), np.abs(v).max()
    Rm, Rs = gated_rms(m), gated_rms(s)

    gm = a.music_ratio * Rv / Rm if Rm > 0 else 0.0
    m = m * gm
    gs = a.sfx_ratio * Rv / Rs if Rs > 0 else 0.0
    s = s * gs
    min_gain = 1.0
    if Rs > 0:
        s, min_gain = peak_limit(s, a.sfx_peak * Pv)

    mix = v + m + s
    raw = np.ascontiguousarray(mix.T.astype(np.float32)).tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_f32le", a.out],
                   input=raw, check=True)

    Rm2, Rs2 = gated_rms(m), gated_rms(s)
    print(f"voz:    RMS gate {db(Rv):6.1f} dBFS, pico {db(Pv):6.1f} dBFS  (inalterada)")
    print(f"música: {db(Rm2) - db(Rv):+5.1f} dB vs voz  (alvo {db(a.music_ratio):+.1f})")
    if Rs > 0:
        print(f"sfx:    {db(Rs2) - db(Rv):+5.1f} dB vs voz  (alvo ≤ {db(a.sfx_ratio):+.1f}); pico {db(np.abs(s).max()) - db(Pv):+5.1f} dB vs pico da voz "
              f"(teto {db(a.sfx_peak):+.1f}); limitador reduziu até {-db(min_gain):.1f} dB")
    print(f"mix:    pico {db(np.abs(mix).max()):+.1f} dBFS (float, sem clip) -> {a.out}")


if __name__ == "__main__":
    main()
