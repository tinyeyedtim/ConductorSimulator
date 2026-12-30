// Small, human mistakes. A miss changes only the NEXT notes of its own section. A good hit clears it at once.
import { C } from '../core/config.js';
export class Slips {
  constructor() { this.on = new Map; this.volume = 1; }
  add(sec, kind, from, beatLen) { const S = C.slip; if (!sec) return; this.on.delete(sec); while (this.on.size >= S.maxSections) this.on.delete(this.on.keys().next().value); this.on.set(sec, { kind, from, until: from + S.beats * beatLen, fresh: true }); }
  clear(sec) { this.on.delete(sec); }
  clearLoose() { for (const [k, v] of this.on) if (v.kind === 'loose') this.on.delete(k); }
  prune(t) { for (const [k, v] of this.on) if (t > v.until) this.on.delete(k); }
  /** How this note is really played: { late, cents, db, squeak, linger }. Everything zero means exactly as written. */
  play(n) {
    const s = this.on.get(n.sec), r = { late: 0, cents: 0, db: 0, squeak: false, linger: 0 }, S = C.slip; if (!s || n.t < s.from - 1e-6) return r; if (n.t > s.until) { this.on.delete(n.sec); return r; } const v = this.volume;
    if (s.kind === 'cue') { r.late = Math.min(S.maxLate, S.late) * v; r.db = S.cueDb * v; } else if (s.kind === 'note') { if (s.fresh || s.at === n.t) { r.cents = -S.cents * v; if (s.fresh) r.squeak = true; s.fresh = false; s.at = n.t; } }
    else if (s.kind === 'loose') r.late = S.loose * v * (.4 + .6 * Math.abs(Math.sin(n.t * 91.7))); else if (s.kind === 'cutoff') { if (s.fresh) r.linger = S.linger * v; s.fresh = false; } else if (s.kind === 'swell') r.db = S.swellDb * v;
    r.db = Math.max(S.maxDb, r.db); r.cents = Math.max(-S.maxCents, r.cents); return r;
  }
}
/** Which slip belongs to which missed target. */
export const slipFor = e => e.kind === 'cue' ? 'cue' : e.kind === 'cutoff' ? 'cutoff' : e.kind === 'swell' ? 'swell' : e.kind === 'beat' ? 'loose' : 'note';
