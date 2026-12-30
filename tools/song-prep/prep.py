"""Turns a recording into a .conductor song pack. Everything happens on this PC.

    prep.py song.mp3 [more.mp3 ...] [--out FOLDER] [--model medium]

Steps, each kept so a second run is quick: beats, singing, instruments, pack.
"""
import argparse, io, json, os, struct, subprocess, sys, zipfile
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
os.environ.setdefault("TORCH_HOME", str(HERE / "models"))
SR = 44100
# What the listener calls each instrument -> which seat it gets in the orchestra.
SEAT = {
    "violin": "violin1", "viola": "viola", "cello": "cello", "contrabass": "bass", "flutes": "flute", "oboe": "oboe",
    "english_horn": "oboe", "clarinet": "clarinet", "bassoon": "bassoon", "french_horn": "horn", "trumpet": "trumpet",
    "trombone": "trombone", "tuba": "tuba", "timpani": "timpani", "orchestral_harp": "harp", "voice": "choir",
    "acoustic_piano": "piano", "electric_piano": "piano", "organ": "piano", "chromatic_percussion": "harp",
    "acoustic_guitar": "guitar", "clean_electric_guitar": "guitar", "distorted_electric_guitar": "guitar",
    "acoustic_bass": "bass", "electric_bass": "bassguitar", "soprano_and_alto_sax": "sax", "tenor_sax": "sax",
    "baritone_sax": "sax", "drums": "cymbals", "synth_lead": "clarinet", "orchestra_hit": "trumpet",
}
STRINGS = {"string_ensemble", "synth_strings", "synth_pad"}
CHOIR_SHARE = 0.10  # Tim's rule: under 10% singing means no choir.


def seat(name, pitch):
    """The seat for one note. A blended section is shared out by how high the note is."""
    if name in STRINGS:
        return "bass" if pitch < 41 else "cello" if pitch < 55 else "viola" if pitch < 64 else "violin1"
    if name == "brass_section":
        return "tuba" if pitch < 41 else "trombone" if pitch < 55 else "horn" if pitch < 65 else "trumpet"
    return SEAT.get(name)


def decode(path):
    ff = next(iter(HERE.glob("bin/ffmpeg*")), "ffmpeg")
    raw = subprocess.run([str(ff), "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True)
    if raw.returncode:
        raise SystemExit(f"This file could not be opened: {path.name}\n{raw.stderr.decode(errors='replace')[:300]}")
    return np.frombuffer(raw.stdout, np.float32).reshape(-1, 2)


def smooth(beats):
    """The beat finder rounds to 0.02 s. Neighbours place each beat better."""
    out = beats.copy()
    for i in range(len(beats)):
        a, b = max(0, i - 3), min(len(beats), i + 4)
        off = np.polyfit(np.arange(a, b) - i, beats[a:b], 1)[1]
        if abs(off - beats[i]) < 0.03:
            out[i] = off
    return out


def tidy_beats(beats, downs):
    """One steady stream of beats: no doubles, no holes, no sudden switch to double speed."""
    beats = smooth(np.asarray(beats, float))
    gap = np.diff(beats)
    usual = np.median(gap)
    local = np.array([np.median(gap[max(0, i - 12):i + 13]) for i in range(len(gap))])
    local = np.where(local > usual * 1.6, local / 2, np.where(local < usual * 0.62, local * 2, local))
    out, fixed = [beats[0]], 0
    for i, b in enumerate(beats[1:]):
        g, want = b - out[-1], local[i]
        if g < max(0.6 * want, 0.65 * usual):
            fixed += 1
            continue
        n = max(1, int(round(g / want)))
        fixed += n > 1
        out += [out[-1] + g * k / n for k in range(1, n + 1)]
    out = np.array(out)
    downs = np.asarray(downs, float)
    strong = np.array([len(downs) > 0 and np.abs(downs - b).min() < 0.08 for b in out])
    best = max(((np.mean(strong[p::n]) - np.mean(strong) + (0.02 if n == 4 else 0), n, p) for n in (3, 4, 2) for p in range(n)), key=lambda q: q[0])
    n = best[1]
    # Follow the first beats of the bar where they really do shift, but never make a bar longer than n + 1 beats.
    bars, i = [], int(best[2])
    if i:
        bars.append({"b": 0, "n": i})
    while i < len(out):
        ahead = lambda k: sum(strong[j] for j in range(i + k, min(len(out), i + k + 4 * n), n))
        step = max((n, n - 1, n + 1), key=lambda k: ahead(k) - (0 if k == n else 1.5)) if n > 2 else n
        bars.append({"b": i, "n": int(min(step, len(out) - i))})
        i += step
    return out, bars, fixed / max(1, len(beats))


def find_beats(y):
    from beat_this.inference import Audio2Beats
    b, d = Audio2Beats(checkpoint_path="final0", device=device())(y.mean(1), SR)
    return {"beats": [float(v) for v in b], "downs": [float(v) for v in d]}


def device():
    import torch
    return "cuda" if torch.cuda.is_available() else "cpu"


def rms(y, per):
    k = SR // per
    n = len(y) // k
    return np.sqrt((y[: n * k].reshape(n, -1) ** 2).mean(1))


def find_voice(y):
    """How loud the singing is, 20 times a second, and how much of the song is sung."""
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model
    bag = get_model("htdemucs_ft")
    k = bag.sources.index("vocals")
    m = bag.models[k].eval()  # the one of the four that is best at voices
    w = torch.tensor(y.T.copy())[None]
    r = w.std() + 1e-9
    with torch.no_grad():
        v = apply_model(m, w / r, device=device(), split=True, overlap=0.1, shifts=0)[0][k].cpu().numpy().T * float(r)
    V, A = rms(v, 1), rms(y, 1)
    n = min(len(V), len(A))
    on = (V[:n] / (A[:n] + 1e-6) > 0.3) & (V[:n] > 0.01)
    env = rms(v, 20) * np.repeat(on, 20)[: len(rms(v, 20))] if n * 20 >= len(rms(v, 20)) else rms(v, 20)[: n * 20] * np.repeat(on, 20)
    return {"share": float(on.mean()), "env": [round(float(e), 3) for e in env / (np.percentile(env[env > 0], 95) if (env > 0).any() else 1)]}


def find_notes(path, model):
    from muscriptor.transcription_model import TranscriptionModel
    try:
        m = TranscriptionModel.load_model(model, device=device())
    except Exception as e:
        t = str(e)
        if any(k in t for k in ("401", "403", "gated", "Gated", "authenticated", "restricted")):
            raise SystemExit("The instrument listener is locked until you accept its license.\n"
                             "1. Open https://huggingface.co/MuScriptor/muscriptor-medium and accept.\n"
                             "2. Log in once with:  tools\\song-prep\\.venv\\Scripts\\hf.exe auth login\nThen run this again.") from None
        raise
    notes, open_ = [], {}
    for e in m.transcribe(str(path)):
        k = type(e).__name__
        if k == "NoteStartEvent":
            open_[e.index] = e
            if e.instrument == "drums":
                notes.append([e.start_time, 0.1, e.pitch, e.instrument]); open_.pop(e.index)
        elif k == "NoteEndEvent" and open_.pop(e.start_event.index, None):
            s = e.start_event
            notes.append([s.start_time, max(0.03, e.end_time - s.start_time), s.pitch, s.instrument])
    return sorted(notes)


def seat_notes(raw, voice, loud):
    """Gives every note a chair. Singing the listener heard where nobody sings goes to the violins."""
    out, moved, unknown = [], 0, {}
    choir = voice["share"] >= CHOIR_SHARE
    env = voice["env"]
    for t, d, p, name in raw:
        s = seat(name, p)
        if s is None:
            unknown[name] = unknown.get(name, 0) + 1
            continue
        if s == "choir":
            a, b = int(t * 20), int((t + d) * 20) + 1
            if not choir or max(env[a:b] or [0]) < 0.1:
                s, moved = seat("string_ensemble", p), moved + 1
        v = loud[min(len(loud) - 1, int((t + 0.05) * 20))] if loud else 0.6
        out.append((t, d, p, s, int(45 + 70 * min(1, v) ** 0.6)))
    return out, choir, moved, unknown


def midi(notes):
    """A MIDI file at 120 beats a minute, one track per section, named after it."""
    def var(n):
        b = [n & 127]
        while n := n >> 7:
            b.insert(0, n & 127 | 128)
        return bytes(b)
    tick = lambda t: max(0, round(t * 1920))
    tracks = [b"\0\xff\x51\x03" + (500000).to_bytes(3, "big") + b"\0\xff\x2f\0"]
    for i, sec in enumerate(sorted({n[3] for n in notes})):
        ev = sorted([(tick(t), 1, p, v) for t, d, p, s, v in notes if s == sec] + [(max(tick(t) + 1, tick(t + d)), 0, p, 0) for t, d, p, s, v in notes if s == sec])
        body, last = b"\0\xff\x03" + var(len(sec)) + sec.encode(), 0
        for at, on, p, v in ev:
            body += var(at - last) + bytes([(0x90 if on else 0x80) | i % 9, p, v]); last = at
        tracks.append(body + b"\0\xff\x2f\0")
    return b"MThd" + struct.pack(">IHHH", 6, 1, len(tracks), 960) + b"".join(b"MTrk" + struct.pack(">I", len(t)) + t for t in tracks)


def pack(path, title, y, beats, voice, raw):
    loud = rms(y, 20)
    loud = [round(float(v), 3) for v in np.convolve(loud, np.ones(9) / 9, "same") / (np.percentile(loud, 98) + 1e-9)]
    b, bars, doubt = tidy_beats(beats["beats"], beats["downs"])
    notes, choir, moved, unknown = seat_notes(raw, voice, loud)
    heard = {}
    for n in notes:
        heard[n[3]] = heard.get(n[3], 0) + 1
    heard = dict(sorted(heard.items(), key=lambda q: -q[1]))
    report = [f"Singing in {round(voice['share'] * 100)}% of the song, so the choir {'sings' if choir else 'stays home'}."]
    if doubt > 0.05:
        report.append(f"The beat was hard to find in about {round(doubt * 100)}% of the song. Conduct along fixes it.")
    if moved > 20:
        report.append(f"{moved} notes sounded like singing where nobody sings. The strings play them.")
    if unknown:
        report.append("No seat for: " + ", ".join(unknown))
    secs = len(y) / SR
    b = b[b < secs + 1]
    z = io.BytesIO()
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as f:
        f.writestr("song.json", json.dumps({"title": title, "by": "Your song", "seconds": round(secs, 2), "voiceShare": round(voice["share"], 3), "report": report}))
        f.writestr("beats.json", json.dumps({"beats": [round(float(v), 3) for v in b], "bars": [q for q in bars if q["b"] < len(b)], "last": int(len(b) - 1)}))
        f.writestr("dynamics.json", json.dumps({"loud": loud, "voice": voice["env"]}))
        f.writestr("notes.mid", midi(notes))
        f.write(path, "audio.mp3")
    return z.getvalue(), heard, report


def main():
    a = argparse.ArgumentParser(description="Turn recordings into song packs for Conductor Simulator.")
    a.add_argument("files", nargs="+", type=Path)
    a.add_argument("--out", type=Path, default=HERE.parent.parent / "songs-private")
    a.add_argument("--model", default="medium")
    a = a.parse_args()
    for path in a.files:
        name = "".join(c for c in path.stem if c.isalnum() or c in " -").strip()
        work = a.out / "work" / name
        work.mkdir(parents=True, exist_ok=True)
        print(name, flush=True)
        y = decode(path)

        def step(label, file, make):
            f = work / file
            if not f.exists():
                print(" ", label, flush=True)
                f.write_text(json.dumps(make()))
            return json.loads(f.read_text())
        beats = step("finding the beat", "beats.json", lambda: find_beats(y))
        voice = step("listening for singing", "voice.json", lambda: find_voice(y))
        raw = step("naming the instruments", f"notes-{a.model}.json", lambda: find_notes(path, a.model))
        data, heard, report = pack(path, name, y, beats, voice, raw)
        (a.out / f"{name}.conductor").write_bytes(data)
        print("  heard:", ", ".join(f"{k} {v}" for k, v in heard.items()))
        for r in report:
            print(" ", r)
        print("  saved", a.out / f"{name}.conductor")


if __name__ == "__main__":
    main()
