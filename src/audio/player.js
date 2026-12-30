// Hands the written notes to the orchestra a moment before they are due.
import { C } from '../core/config.js'; import { Clock, Follow } from '../core/clock.js'; import { Slips } from './slips.js'; import { IDS } from '../core/sections.js';
export class Player {
  constructor(band, song, { performance = false } = {}) { this.band = band; this.song = song; this.clock = new Clock(band.ac); this.follow = new Follow(C.tempo); this.slips = new Slips; this.free = performance && !song.audio; this.log = null; this.i = 0; this.on = false; }
  start(from = 0, wait = .35) { this.stop(); this.i = this.song.notes.findIndex(n => n.t >= from - .001); if (this.i < 0) this.i = this.song.notes.length; const at = this.band.ac.currentTime + wait; this.clock.clear(); this.clock.mark(at, from, 1); this.follow.reset(); this.on = true; if (this.song.audio) { const s = this.src = this.band.ac.createBufferSource(); s.buffer = this.song.audio; this.dipper = this.band.ac.createGain(); s.connect(this.dipper).connect(this.band.mix); s.start(at + Math.max(0, -from), Math.max(0, from)); } this.timer = setInterval(() => this.pump(), 20); this.pump(); }
  pump() { if (!this.on || this.band.ac.state !== 'running') return; const c = this.clock, now = this.band.ac.currentTime, to = c.songAt(now + C.lookahead), N = this.song.notes; if (this.song.audio) return; for (; this.i < N.length && N[this.i].t <= to; this.i++) { const n = N[this.i], slip = this.slips.play(n), at = c.acAt(n.t); this.log?.push([n.id, at, n.p, slip]); this.band.note(n, Math.max(at, now), c.acAt(n.t + n.len), slip); } this.slips.prune(c.songAt(now)); }
  /** Performance Mode: called after a beat has been judged. */
  beat(e, err) { if (!this.free) return; const now = this.band.ac.currentTime, len = .5; let r = 1 + (this.follow.beat(this.clock.acAt(e.t + err), e.t) - 1) * C.tempo.trust; const L = C.tempo.limit; r = Math.min(1 + L, Math.max(1 - L, r - Math.max(-.03, Math.min(.03, err * .25 / len)))); const h = now + C.lookahead; this.clock.mark(h, this.clock.songAt(h), r); }
  lost() { if (!this.free) return; const h = this.band.ac.currentTime + C.lookahead; this.clock.mark(h, this.clock.songAt(h), this.follow.miss()); }
  /** With a recording there is only one sound, so a slip is a short dip. */
  dip() { const g = this.dipper?.gain, t = this.band.ac.currentTime; if (!g) return; g.cancelScheduledValues(t); g.setTargetAtTime(.72, t, .03); g.setTargetAtTime(1, t + .35, .08); }
  stop() { clearInterval(this.timer); this.on = false; try { this.src?.stop(); } catch { } this.src = null; this.band.hush(); }
}
