#!/usr/bin/env python3
"""Trilha sintetizada: cues.json -> work/music.wav + work/sfx.wav (só stems; o nível final é do mix.py).

Uso:  python3 ferramentas/trilha.py cues.json --out work

cues.json (tempos em segundos = quadro / 30):
{
  "phrases": "work/phrases.json",        // ou "dur": 28.4
  "bpm": 112, "root": 58,                // tom em MIDI (58 = Si bemol)
  "mood": "marcha",                      // marcha | misterio | leve
  "twist": 23.9,                         // a música para aqui; depois fica um drone grave até o fim
  "sfx": [ {"t": 0.0, "kind": "whoosh", "vol": 0.8, "pan": -0.3, "dur": 0.6}, ... ]
}
Tipos de SFX: whoosh, thunk, passo, impacto, snap, crack, crash, rumble, splash, creak, ting, sting, scrape,
              pop, ronco, folhas, agua, passaros, vento, aplausos, grilos (os seis últimos são ambiências: use "dur").
"""
import argparse
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "som"))
from dsp import SR, ns, rng, lp, hp, bp, colored, fades, pan, st, write_wav  # noqa: E402
import sfx_gen as G  # noqa: E402
import instruments as I  # noqa: E402

BEDS = {"agua", "passaros", "vento", "aplausos", "grilos"}
PROG = {"marcha": [0, 5, 7, 0], "misterio": [0, 8, 3, 10], "leve": [0, 9, 5, 7]}  # graus (semitons) por compasso
MINOR = {"misterio"}


def place(buf, x, t, p=0.0):
    x = st(x) if np.ndim(x) == 2 else pan(np.asarray(x, float), p)
    i = ns(t)
    a, b = max(0, i), min(buf.shape[1], i + x.shape[1])
    if b > a:
        buf[:, a:b] += x[:, a - i: b - i]


def kick(r, f0=120.0, f1=45.0, dur=0.35):
    t = np.arange(ns(dur)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.04)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
    return fades(x, 0.001, 0.02)


def chord(root, deg, minor):
    # tom maior: ii, iii, vi são menores; tom menor: i, iv, v são menores
    third = 3 if (deg in (0, 5, 7) if minor else deg in (2, 4, 9)) else 4
    b = root + deg
    return [I.m2f(b), I.m2f(b + third), I.m2f(b + 7)]


# ------------------------------------------------------------------ música
def music(c, dur):
    bpm, root, mood = c.get("bpm", 112), c.get("root", 58), c.get("mood", "marcha")
    stop = min(c.get("twist", dur), dur)
    beat = 60.0 / bpm
    bar = 4 * beat
    prog = PROG.get(mood, PROG["marcha"])
    minor = mood in MINOR
    r = rng(7)
    out = np.zeros((2, ns(dur) + SR * 3))
    nb = int(np.ceil(stop / bar))
    for k in range(nb):
        t0 = k * bar
        deg = prog[k % len(prog)]
        ch = chord(root, deg, minor)
        place(out, I.pad(ch, bar, vel=0.35, r=r, att=0.25, rel=0.4), t0)
        for b in range(4):
            tb = t0 + b * beat
            if tb >= stop:
                break
            bass = I.m2f(root + deg - 24 + (7 if b % 2 else 0))
            place(out, I.pluck(bass, vel=0.75, r=r, dur=beat * 0.95), tb, -0.1)
            if mood == "marcha":
                if b % 2 == 0:
                    place(out, kick(r), tb)
                else:
                    place(out, I.snare(vel=0.5, r=r), tb, 0.15)
            elif mood == "misterio":
                if b == 0:
                    place(out, kick(r, 90, 40, 0.5) * 0.7, tb)
                place(out, I.vibes(ch[b % 3] * 2, vel=0.35, r=r, dur=beat * 2), tb, 0.3 * (1 if b % 2 else -1))
            else:
                place(out, I.brush(vel=0.35, r=r), tb, 0.2)
                place(out, I.glock(ch[(b + k) % 3] * 2, vel=0.3, r=r, dur=beat * 2), tb + beat / 2, -0.25)
    n_stop = ns(stop)
    fade = ns(0.05)
    out[:, n_stop - fade:n_stop] *= np.linspace(1, 0, fade)[None, :]
    out[:, n_stop:] = 0
    if stop < dur - 0.3:  # drone grave depois da virada
        d = dur - stop + 0.5
        drone = I.pad([I.m2f(root - 24), I.m2f(root - 17)], d, vel=0.45, r=r, att=0.6, rel=0.6, warm=500.0)
        place(out, drone, stop)
    out = out[:, : ns(dur)]
    e = ns(0.4)
    out[:, -e:] *= np.linspace(1, 0, e)[None, :]
    return out


# ------------------------------------------------------------------ sfx
def env_noise(dur, r, lo, hi, att=0.02, rel=0.3):
    n = ns(dur)
    x = bp(colored(n, r, -1.0), lo, hi)
    e = np.minimum(1, np.arange(n) / max(1, ns(att))) * np.exp(-np.maximum(0, np.arange(n) / SR - att) / rel)
    return x * e


def make(ev, r, root):
    k, d = ev["kind"], ev.get("dur")
    if k == "whoosh":
        return G.whoosh(d or 0.6, r)
    if k == "thunk":
        return G.push_thump(r)
    if k == "passo":
        return G.boot(r)
    if k == "impacto":
        return G.hammer_hit(r)
    if k == "snap":
        return G.bolt_snap(r)
    if k == "crack":
        return G.wood_crack(r)
    if k == "rumble":
        return lp(env_noise(d or 1.5, r, 25, 200, 0.1, (d or 1.5) / 2.5), 160)
    if k == "crash":
        a, b = G.timber_tear(r), G.wood_crack(r)
        c = lp(env_noise(1.6, r, 25, 220, 0.02, 0.6), 180)
        n = max(len(a), len(b), len(c))
        return sum(np.pad(x / (np.abs(x).max() + 1e-9), (0, n - len(x))) for x in (a, b, c))
    if k == "splash":
        return G.splash_big(r)
    if k == "creak":
        return G.creak(d or 1.0, r)
    if k == "ting":
        return I.glock(I.m2f(root + 24), vel=0.8, r=r)
    if k == "sting":
        a, b = I.timpani(I.m2f(root - 24), vel=1.0, r=r), I.cymbal(vel=0.5, r=r)
        n = max(len(a), len(b))
        return np.pad(a, (0, n - len(a))) + 0.5 * np.pad(b, (0, n - len(b)))
    if k == "scrape":
        return G.rattle(d or 0.6, r)
    if k == "pop":
        t = np.arange(ns(0.08)) / SR
        return np.sin(2 * np.pi * (900 - 4000 * t) * t) * np.exp(-t / 0.02)
    if k == "ronco":
        n = ns(d or 1.6)
        t = np.arange(n) / SR
        return bp(colored(n, r, -1.0), 90, 700) * np.clip(np.sin(np.pi * t / (d or 1.6)), 0, 1) ** 2
    if k == "folhas":
        return env_noise(d or 0.8, r, 2500, 9000, 0.05, (d or 0.8) / 3)
    if k == "agua":
        return G.water_bed(d or 3.0, r)
    if k == "passaros":
        return G.bird_chirps(d or 3.0, r)
    if k == "vento":
        return G.breeze(d or 3.0, r)
    if k == "aplausos":
        return G.applause(d or 2.0, r)
    if k == "grilos":
        return G.crickets(d or 3.0, r)
    raise SystemExit(f"SFX desconhecido: {k}")


def sfx(c, dur):
    out = np.zeros((2, ns(dur)))
    root = c.get("root", 58)
    for i, ev in enumerate(sorted(c.get("sfx", []), key=lambda e: e["t"])):
        x = np.asarray(make(ev, rng(100 + i), root), float)
        if ev["kind"] in BEDS:
            x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.25 * ev.get("vol", 1.0)
        else:
            x = x / (np.abs(x).max() + 1e-9) * ev.get("vol", 1.0)
        place(out, fades(x, 0.002, 0.03), ev["t"], ev.get("pan", 0.0))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cues")
    ap.add_argument("--out", default="work")
    a = ap.parse_args()
    c = json.load(open(a.cues, encoding="utf-8"))
    dur = c.get("dur") or json.load(open(c["phrases"], encoding="utf-8"))["duration"]
    os.makedirs(a.out, exist_ok=True)
    for name, x in (("music", music(c, dur)), ("sfx", sfx(c, dur))):
        pk = np.abs(x).max()
        if pk > 0:
            x = x * (0.9 / pk)
        write_wav(os.path.join(a.out, f"{name}.wav"), x)
        print(f"{name}.wav  {dur:.2f} s")


if __name__ == "__main__":
    main()
