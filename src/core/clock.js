// The audio clock is the only clock. Key presses carry the page's time, so this turns page time into "what the player is hearing".
// The smoothing idea comes from an earlier game of ours.
export class Clock {
  constructor(ac) { this.ac = ac; this.off = null; this.odd = 0; this.marks = []; this.rate = 1; }
  latency() { const a = this.ac; return a.outputLatency || a.baseLatency || 0; }
  tick(perf = performance.now()) { const raw = this.ac.currentTime - this.latency() - perf / 1000; const gap = raw - this.off; if (this.off === null) this.off = raw; else if (Math.abs(gap) > .08) { if (++this.odd >= 4) { this.off = raw; this.odd = 0; } } /* one stutter is not a jump in time */ else { this.odd = 0; this.off += gap * .04; } return this.off; }
  heard(perf) { if (this.off === null) this.tick(perf); return perf / 1000 + this.off; }
  /** From this audio time on, the song is at `song` and moves at `rate`. */
  mark(ac, song, rate = 1) { this.marks = this.marks.filter(m => m.ac < ac); this.marks.push({ ac, song, rate }); if (this.marks.length > 60) this.marks.shift(); this.rate = rate; }
  clear() { this.marks = []; }
  songAt(ac) { const M = this.marks; if (!M.length) return 0; let m = M[0]; for (const q of M) if (q.ac <= ac) m = q; return m.song + (ac - m.ac) * m.rate; }
  acAt(song) { const M = this.marks; let m = M[0]; for (const q of M) if (q.song <= song) m = q; return m.ac + (song - m.song) / m.rate; }
}
/** Performance Mode: the orchestra follows the last few beats, never past the limit. */
export class Follow {
  constructor(C) { this.C = C; this.reset(); } reset() { this.hits = []; this.rate = 1; }
  /** at: when the beat was flicked (audio time). song: where that beat is written (song seconds). */
  beat(at, song) { this.hits.push([at, song]); if (this.hits.length > this.C.memory) this.hits.shift(); const H = this.hits; if (H.length < 2) return this.rate; const a = H[0], z = H[H.length - 1], r = (z[1] - a[1]) / Math.max(.05, z[0] - a[0]), L = this.C.limit; if (!isFinite(r) || r <= 0) return this.rate; this.rate = Math.min(1 + L, Math.max(1 - L, this.rate + (r - this.rate) * .5)); return this.rate; }
  miss() { this.hits = []; this.rate += (1 - this.rate) * this.C.back * 2; if (Math.abs(1 - this.rate) < .002) this.rate = 1; return this.rate; }
}
