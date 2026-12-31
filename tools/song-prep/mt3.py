"""Names the instruments with YourMT3 (open, no login). Called by prep.py with its own Python.

    mt3.py in.wav out.json   ->   [[start, length, pitch, midi program], ...]   (program 128 = drums, 100/101 = singing)
"""
import json, os, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE / "models" / "yourmt3"
wav, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
os.environ.update(WANDB_MODE="disabled", HF_HOME=str(HERE / "models" / "hf"))
sys.path[:0] = [str(ROOT / "amt" / "src"), str(ROOT)]
os.chdir(ROOT)
import soundfile as sf, torch

real = torch.load
torch.load = lambda f, **k: real(f, **{**k, "weights_only": True})  # numbers only: a model file must never run code
import model_helper as M
from utils.task_manager import TaskManager
from utils.tokenizer import NoteEventTokenizer
from utils.event_codec import FastCodec
from utils.note_event_dataclasses import EventRange, Event

# The only things the model file may contain besides numbers: these five classes, read and checked, and numpy's own storage.
torch.serialization.add_safe_globals([TaskManager, NoteEventTokenizer, FastCodec, EventRange, Event, np.dtype, np.ndarray, np.core.multiarray.scalar, np.core.multiarray._reconstruct,
                                      *{type(np.dtype(t)) for t in ("int64", "int32", "float64", "float32", "bool", "int16", "uint8", "U1", "O")}])

CK = "mc13_256_g4_all_v7_mt3f_sqr_rms_moe_wf4_n8k2_silu_rope_rp_b36_nops@last.ckpt"
ARGS = [CK, "-p", "2024", "-tk", "mc13_full_plus_256", "-dec", "multi-t5", "-nl", "26", "-enc", "perceiver-tf", "-sqr", "1", "-ff", "moe", "-wf", "4", "-nmoe", "8", "-kmoe", "2",
        "-act", "silu", "-epe", "rope", "-rp", "1", "-ac", "spec", "-hop", "300", "-atc", "1", "-pr", "16"]
dev = "cuda" if torch.cuda.is_available() else "cpu"
m = M.load_model_checkpoint(ARGS, device=dev)
y, sr = sf.read(wav, dtype="float32")
assert sr == m.audio_cfg["sample_rate"] and y.ndim == 1, "needs one channel at %d" % m.audio_cfg["sample_rate"]
n = m.audio_cfg["input_frames"]


def listen(y, shift):
    """One pass. The model hears 2-second pieces, so a second pass starts half a piece later."""
    seg = M.slice_padded_array(y[None, :], n, n)
    a = torch.from_numpy(seg.astype("float32")).to(dev).unsqueeze(1)
    with torch.no_grad():
        tok, _ = m.inference_file(bsz=8, audio_segments=a)
    starts, per = [n * i / sr for i in range(len(seg))], []
    for ch in range(m.task_manager.num_decoding_channels):
        z, _, _ = m.task_manager.detokenize_list_batches([t[:, ch, :] for t in tok], starts, return_events=True)
        per.append(M.merge_zipped_note_events_and_ties_to_notes(z)[0])
    return [[round(q.onset + shift, 3), round(max(.03, q.offset - q.onset), 3), int(q.pitch), 128 if q.is_drum else int(q.program)] for q in M.mix_notes(per)]


res = listen(y, 0)
out.write_text(json.dumps(res))
print("notes", len(res), "programs", sorted({r[3] for r in res}))
