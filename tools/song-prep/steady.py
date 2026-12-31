"""A steadier beat for pieces whose speed is known: follows that speed, bends with the players, never jumps to double or half.

    steady.py FOLDER name=speed [name=speed ...]     writes work/<name>/steady.json
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
FPS = 100


def flux(path):
    raw = subprocess.run([str(HERE / "bin/ffmpeg.exe"), "-v", "error", "-i", str(path), "-ac", "1", "-ar", "22000", "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32)
    hop, win = 22000 // FPS, 1024
    x = np.pad(x, (win // 2, win))
    n = (len(x) - win) // hop
    w = np.hanning(win).astype(np.float32)
    S = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x, win)[::hop][:n] * w, axis=1))
    edges = np.unique(np.geomspace(2, S.shape[1] - 1, 60).astype(int))
    B = np.log1p(20 * np.add.reduceat(S, edges, axis=1))
    f = np.maximum(0, B[2:] - B[:-2]).sum(1)
    f = np.pad(f, (1, 1))
    k = np.ones(FPS * 2) / (FPS * 2)
    f = f - np.convolve(f, k, "same")
    return np.clip(f / (np.sqrt(np.convolve(f * f, k, "same")) + 1e-3), 0, 3)


def track(act, bpm, spread=1.35, bend=1.2):
    """Best path of beats where the speed may move a small step at each beat."""
    P = np.unique(np.round(FPS * 60 / np.geomspace(bpm / spread, bpm * spread, 48)).astype(int))
    K, T = len(P), len(act)
    score, back = np.zeros((T, K), np.float32), np.zeros((T, K), np.int8)
    lead = P.max()
    lp = np.log(P)
    pull = 0.6 * (lp - np.log(FPS * 60 / bpm)) ** 2
    ks = np.arange(K)
    moves = [(m, np.clip(ks + m, 0, K - 1)) for m in (-3, -2, -1, 0, 1, 2, 3)]
    pay = [bend * np.abs(lp[j] - lp) * 12 for _, j in moves]
    for t in range(T):
        if t < lead:
            score[t] = act[t]
            continue
        prev = t - P
        opts = np.stack([score[prev, j] - c for (_, j), c in zip(moves, pay)])
        b = opts.argmax(0)
        score[t] = act[t] + opts[b, ks] - pull
        back[t] = b
    t0 = T - lead + int(score[T - lead:].max(1).argmax())
    k, t, out = int(score[t0].argmax()), t0, [t0]
    while t >= lead:
        j = int(moves[back[t, k]][1][k])
        t -= P[k]
        k = j
        out.append(t)
    return np.array(out[::-1]) / FPS


def fit(beats, f):
    """How much louder the starts of notes are on the beat than elsewhere (1 = no better than chance)."""
    near = lambda b: np.mean([f[max(0, int(v * FPS) - 3):int(v * FPS) + 4].max() for v in b if v * FPS < len(f) - 4])
    half = (beats[1:] + beats[:-1]) / 2
    q = beats[:-1] + np.diff(beats) * .25
    return near(beats) / near(q), near(beats) / near(half)


def jumps(b):
    return int((np.abs(np.diff(np.log(np.diff(b)))) > .2).sum())


def follow(path, old, bpm):
    f = flux(path)
    for v in old:
        i = int(round(v * FPS))
        if 2 < i < len(f) - 3:
            f[i - 2:i + 3] += [.3, .7, 1, .7, .3]
    b = track(f, float(bpm))
    old = np.asarray(old)
    near = [old[np.abs(old - v).argmin()] - v for v in b]
    return b + np.median([d for d in near if abs(d) < .05] or [0])  # sit exactly where the first finder hears the beat


if __name__ == "__main__":
    root = Path(sys.argv[1])
    for a in sys.argv[2:]:
        name, _, bpm = a.partition("=")
        f = flux(root / f"{name}.mp3")
        old = np.array(json.loads((root / "work" / name / "beats.json").read_text())["beats"])
        o = fit(old, f)
        line = f"{name:11s} before: fit {o[0]:.2f}/{o[1]:.2f} jumps {jumps(old)}"
        for s in filter(None, bpm.split(",")):
            act = f.copy()
            for v in old:
                i = int(round(v * FPS))
                if 2 < i < len(act) - 3:
                    act[i - 2:i + 3] += [.3, .7, 1, .7, .3]
            b = track(act, float(s))
            r = fit(b, f)
            line += f"\n{'':11s}   {s:>4s}: fit {r[0]:.2f}/{r[1]:.2f} jumps {jumps(b)} speed {np.percentile(60 / np.diff(b), 5):.0f}-{np.median(60 / np.diff(b)):.0f}-{np.percentile(60 / np.diff(b), 95):.0f}, agrees with the first finder {np.mean([np.abs(old - v).min() < .05 for v in b]) * 100:.0f}%"
            (root / "work" / name / f"steady-{s}.json").write_text(json.dumps([round(float(v), 3) for v in b]))
        print(line, flush=True)
