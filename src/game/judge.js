// Decides Perfect, Great, Good or Miss. Knows nothing about sound, pictures or which device was used.
import { C } from '../core/config.js';
const HOLD = new Set(['sustain', 'swell', 'follow']);
export class Judge {
  constructor(events, { level = 'Hard', grace = C.localGrace, onHit = () => { }, onMiss = () => { }, onHold = () => { } } = {}) {
    this.ev = events.map((e, i) => ({ ...e, i, g: null })); this.level = level; this.grace = grace; Object.assign(this, { onHit, onMiss, onHold }); const k = C.windowScale[level]; this.win = { perfect: C.windows.perfect * k, great: C.windows.great * k, good: C.windows.good * k };
    this.tally = { perfect: 0, great: 0, good: 0, miss: 0 }; this.sec = {}; this.score = 0; this.combo = 0; this.best = 0; this.meter = C.meter.start; this.errs = []; this.used = new Map; this.hold = null; this.low = 100; this.next = 0;
  }
  rate(d) { const a = Math.abs(d) - 1e-9; return a <= this.win.perfect ? 'perfect' : a <= this.win.great ? 'great' : a <= this.win.good ? 'good' : null; }
  get mult() { return C.combo.find(([n]) => this.combo >= n)[1]; }
  find(hand, kinds, t) { let b = null, bd = 9; for (let i = this.next; i < this.ev.length; i++) { const e = this.ev[i]; if (e.t - t > this.win.good + .01) break; if (e.g || e.hand !== hand || !kinds.includes(e.kind)) continue; const d = Math.abs(t - e.t); if (d <= this.win.good + 1e-9 && d < bd) { b = e; bd = d; } } return b; }
  /** g: a GestureEvent. t: the song time when the player really did it. */
  input(g, t) {
    if (g.hand === 'right') { if (g.type !== 'beat') return null; const e = this.find('right', ['beat'], t); if (!e) return null; let q = this.rate(t - e.t); if (g.dir !== e.dir) q = 'good'; else if (e.accent && !(g.accent || g.strength > .7) && q === 'perfect') q = 'great'; return this.give(e, q, t - e.t); }
    const T = g.touch ?? null, k = g.type;
    if (k === 'release') { if (this.hold && (T === null || this.hold.touch === null || this.hold.touch === T)) this.finish(t); if (T !== null) this.used.delete(T); return null; }
    if (k === 'steer') { if (this.hold) this.hold.steer = g.x; return null; }
    if (k === 'swell' || k === 'fade') { if (this.hold?.e.kind === 'swell') { this.hold.way = k; this.hold.touch ??= T; return this.hold.e; } if (g.live) return null; const e = this.find('left', ['swell'], t); if (e) return this.begin(e, t, T, k); return null; }
    if (k === 'press' || k === 'sustain' || k === 'tap') { if (k === 'tap' && T !== null && this.used.has(T)) return null; const e = this.find('left', g.one ? ['cue', 'note', 'cutoff', 'sustain', 'swell', 'follow'] : ['note', 'sustain', 'swell', 'follow'], t); if (!e) return null; if (T !== null) this.used.set(T, e); if (HOLD.has(e.kind)) return this.begin(e, t, T, null, g.one); return this.give(e, this.rate(t - e.t), t - e.t); }
    if (k === 'cue' || k === 'cutoff') {
      const aim = this.find('left', ['cue', 'cutoff'], t); if (aim) { if (T !== null) this.used.set(T, aim); let q = this.rate(t - aim.t); if (aim.kind === 'cue' ? g.dir !== aim.dir : k !== 'cutoff') q = 'good'; return this.give(aim, q, t - aim.t); }
      const was = T !== null && this.used.get(T); if (was) { if (was.kind === 'note') this.better(was, t); this.used.set(T, null); return null; } // the same finger already played this note: keep the better time
      const e = this.find('left', ['note', 'sustain', 'swell', 'follow'], t); if (!e) return null; if (HOLD.has(e.kind)) { this.give(e, 'good', t - e.t); e.held = 0; return e; } return this.give(e, this.rate(t - e.t), t - e.t);
    }
    return null;
  }
  better(e, t) { const q = this.rate(t - e.t), o = C.points; if (!q || !e.g || o[q] <= o[e.g]) return; this.tally[e.g]--; this.tally[q]++; this.score += (o[q] - o[e.g]) * this.mult; e.g = q; }
  begin(e, t, touch, way, free) { this.give(e, this.rate(t - e.t), t - e.t); if (this.hold) this.finish(t); if (free) { e.held = 1; this.score += C.holdBonus / 2; return e; } this.hold = { e, from: t, touch, way, good: 0, last: t }; this.onHold(e, true); return e; }
  finish(t) { const h = this.hold; if (!h) return; this.hold = null; const e = h.e, f = Math.max(0, Math.min(1, (t - e.t + .12) / e.dur)); e.held = f; e.shape = h.good / Math.max(.01, e.dur); this.score += Math.round(C.holdBonus * f * (e.kind === 'sustain' ? 1 : .5 + .5 * Math.min(1, e.shape)) * this.mult); this.onHold(e, false, f); }
  give(e, q, err) { e.g = q; e.err = err; this.tally[q]++; const s = e.sec && (this.sec[e.sec] ??= { hit: 0, of: 0, cues: 0 }); if (s) { s.of++; s.hit += C.weight[q]; }
    if (q === 'miss') { this.combo = 0; if (s && e.kind === 'cue') s.cues++; } else { this.combo++; this.best = Math.max(this.best, this.combo); this.score += C.points[q] * this.mult; if (err != null) this.errs.push(err); }
    this.meter = Math.max(0, Math.min(100, this.meter + C.meter[q])); this.low = Math.min(this.low, this.meter); (q === 'miss' ? this.onMiss : this.onHit)(e, q, err); return e; }
  tick(t) {
    const h = this.hold; if (h) { const d = Math.max(0, Math.min(t, h.e.t + h.e.dur) - h.last); h.last = Math.max(h.last, t); if (h.e.kind === 'swell' ? h.way === (h.e.down ? 'fade' : 'swell') : h.e.kind === 'follow' ? h.steer === undefined || Math.abs(h.steer - wave(h.e, t)) < .75 : true) h.good += d; if (t >= h.e.t + h.e.dur) this.finish(h.e.t + h.e.dur); }
    for (let i = this.next; i < this.ev.length; i++) { const e = this.ev[i]; if (t - e.t <= this.win.good + this.grace) break; if (!e.g) this.give(e, 'miss', null); if (i === this.next) this.next++; }
  }
  get accuracy() { const T = this.tally, n = T.perfect + T.great + T.good + T.miss; return n ? (T.perfect * C.weight.perfect + T.great * C.weight.great + T.good * C.weight.good) / n : 0; }
  get grade() { return C.grades.find(([a]) => this.accuracy >= a)[1]; }
  get done() { return this.next >= this.ev.length && !this.hold; }
}
export const wave = (e, t) => Math.sin(Math.max(0, Math.min(1, (t - e.t) / e.dur)) * Math.PI * 2);
/** The flow: either hand can beat, bring in, tap and hold, and some notes need both. */
export class FlowJudge extends Judge {
  constructor(events, o) { super(events, o); this.holds = { left: null, right: null }; this.press = new Map; this.mates = new Map; for (const e of this.ev) if (e.pair) { const m = this.mates.get(e.pair); if (m) { m.mate = e; e.mate = m; } else this.mates.set(e.pair, e); } }
  input(g, t) {
    const k = g.type, hands = g.touch === 'Space' ? ['left', 'right'] : [g.hand]; let r = null; if (k === 'steer' || k === 'pause') return null;
    for (const h of hands) { const T = h + ':' + (g.touch ?? ''), P = this.press.get(T);
      if (k === 'release') { const o = this.holds[h]; if (o && o.T === T) this.end(h, t); if (g.tapped && P && !P.e && !P.gone) r = this.swipe(h, null, P.t); this.press.delete(T); continue; }
      if (k === 'beat' || k === 'cue' || k === 'cutoff') { const dir = g.way || g.dir; if (!dir) continue; if (P && P.e) { if (P.e.kind === 'note') this.better(P.e, t); P.e = null; P.gone = 1; continue; } if (P) P.gone = 1; r = this.swipe(h, dir, t); continue; }
      if (k === 'press' || k === 'sustain' || k === 'swell' || k === 'fade' || k === 'tap') { if (P) continue; const e = this.find(h, ['note', 'sustain', 'swell'], t), p = { t, e }; if (g.touch != null) this.press.set(T, p); if (!e) continue; r = e; this.give(e, this.rate(t - e.t), t - e.t); if (e.dur) { this.end(h, t); this.holds[h] = { e, T, from: t }; this.onHold(e, true); } } }
    return r;
  }
  swipe(h, dir, t) { let e = this.find(h, ['beat', 'cue'], t); if (e) return this.give(e, dir === e.dir ? this.rate(t - e.t) : 'good', t - e.t); e = this.find(h, ['note', 'sustain', 'swell'], t); if (!e) return null; if (e.dur) { e.held = 0; return this.give(e, 'good', t - e.t); } return this.give(e, this.rate(t - e.t), t - e.t); }
  end(h, t) { const o = this.holds[h]; if (!o) return; this.holds[h] = null; const e = o.e, f = Math.max(0, Math.min(1, (t - e.t + .12) / e.dur)); e.held = f; this.score += Math.round(C.holdBonus * f * this.mult); this.onHold(e, false, f); }
  finish(t) { this.end('left', t); this.end('right', t); }
  tick(t) {
    for (const h of ['left', 'right']) { const o = this.holds[h]; if (o && t >= o.e.t + o.e.dur) this.end(h, o.e.t + o.e.dur); }
    for (let i = this.next; i < this.ev.length; i++) { const e = this.ev[i]; if (t - e.t <= this.win.good + this.grace) break; if (!e.g) this.give(e, (this.level === 'Easy' || this.level === 'Medium') && e.mate?.g && e.mate.g !== 'miss' ? 'good' : 'miss', null); if (i === this.next) this.next++; } // on the first two levels one hand can save the other
  }
  get done() { return this.next >= this.ev.length && !this.holds.left && !this.holds.right; }
}
/** Arms in the air. The right hand keeps the beat, the left hand leads. A hand swinging back is not a mistake, and it may be corrected a moment later. */
const TURN = { down: 90, up: -90, left: 180, right: 0, upleft: -135, upright: -45 };
export class ArmsJudge extends Judge {
  constructor(events, o, windows) { super(events, { level: 'Medium', ...o }); this.win = { ...windows }; this.shut = null; this.seen = new Map; this.wrong = 0; this.track = []; this.travel = 0; }
  /** Did a move go toward dir, give or take room degrees? */
  toward(g, dir, room) { const a = g.ang ?? TURN[g.way || g.dir], d = Math.abs(((a - TURN[dir]) % 360 + 540) % 360 - 180); return d <= room; }
  /** The nearest one that is free, or that this move may still improve. */
  close(hand, kinds, t, ok = () => true) { let b = null, bd = 9; for (let i = Math.max(0, this.next - 4); i < this.ev.length; i++) { const e = this.ev[i], d = Math.abs(t - e.t); if (e.t - t > this.win.good) break; if (e.hand !== hand || d > this.win.good || !kinds.includes(e.kind) || e.g === 'miss' || !ok(e)) continue; if (d < bd) { b = e; bd = d; } } return b; }
  input(g, t) {
    if (g.hand === 'right') { if (g.type !== 'beat') return null; const e = this.close('right', ['beat'], t); if (!e) return null; const on = this.toward(g, e.dir, 60), q0 = this.rate(t - e.t), q = on ? q0 : this.toward(g, 'down', 40) && q0 === 'perfect' ? 'great' : this.toward(g, 'down', 40) ? q0 : 'good'; /* a plain downbeat on every beat is a real way to conduct */ if (!on && !e.g) this.wrong++; if (e.g) { if (on) this.better(e, t); return null; } return this.give(e, q, on ? t - e.t : null); }
    if (g.type === 'press') { this.shut = t; const e = this.find('left', ['sustain'], t); if (e) return this.grab(t, e); const late = this.ev.find(e => e.kind === 'sustain' && !e.g && t > e.t && t < e.t + this.patience(e)); return late ? this.grab(t, late, 'good') : this.stopAt(t); }
    if (g.type === 'release') { this.shut = null; if (this.hold?.e.kind === 'sustain') this.finish(t); return this.stopAt(t); }
    if (g.type !== 'beat' && g.type !== 'cue') return null; const c = this.close('left', ['cue'], t, e => !e.g); if (c && !this.toward(g, c.dir, 70)) this.seen.set(c, 1); else if (c) return this.give(c, this.rate(t - c.t), t - c.t); return this.toward(g, 'down', 50) ? this.stopAt(t) : null;
  }
  /** A long note can still be caught a while after it began. */
  patience(e) { return Math.max(this.win.good, e.dur * (e.kind === 'swell' ? .75 : e.kind === 'sustain' ? .6 : 0)); }
  /** Silence: sweep down, close the hand, or open it. All three are what conductors do. */
  stopAt(t) { const e = this.close('left', ['cutoff'], t, e => !e.g); return e && this.give(e, this.rate(t - e.t), t - e.t); }
  grab(t, e, late) { if (this.hold) this.finish(t); this.give(e, late === 'good' ? late : late ? 'great' : this.rate(Math.max(0, t - e.t)) /* a hand that is early and stays is right */, late ? null : t - e.t); this.hold = { e, from: t, touch: 'cam', way: null, good: 0, last: t }; this.onHold(e, true); return e; }
  /** Where the left hand is, in palms, y down. Raising it slowly is louder, lowering it is softer, and the orchestra follows. */
  at(y, t) { this.track.push([t, y]); while (this.track[0][0] < t - 8) this.track.shift(); const e = this.swelling(t); if (!e) return; const s = e.down ? 1 : -1, P = this.track.filter(p => p[0] >= e.t - .35); if (!P.length) return; const from = P.reduce((m, p) => p[0] <= e.t + .4 || !e.g ? (s * p[1] < s * m ? p[1] : m) : m, P[0][1]), go = s * (y - from); this.travel = Math.max(0, Math.min(1, go / 3)); if (!e.g && go > .55 && t >= e.t - .1) { const d = t - e.t; this.give(e, d < .55 ? 'perfect' : d < .9 ? 'great' : 'good', null); this.hold = { e, from: t, touch: 'cam', way: null, good: 0, last: t, far: 0 }; this.onHold(e, true); } if (this.hold?.e === e) this.hold.far = Math.max(this.hold.far, go / 2.5); }
  swelling(t) { if (this.hold?.e.kind === 'swell') return this.hold.e; for (let i = this.next; i < this.ev.length && this.ev[i].t < t + .2; i++) { const e = this.ev[i]; if (e.kind === 'swell' && !e.g && t < e.t + e.dur * .75) return e; } return null; }
  finish(t) { const h = this.hold; if (h?.e.kind !== 'swell') return super.finish(t); this.hold = null; const f = Math.min(1, h.far); h.e.held = f; this.score += Math.round(C.holdBonus * f * this.mult); this.onHold(h.e, false, f); }
  tick(t) {
    if (this.shut !== null && !this.hold) { const e = this.find('left', ['sustain'], t); if (e && t >= e.t) this.grab(t, e, true); } const h = this.hold; if (h && t >= h.e.t + h.e.dur) this.finish(h.e.t + h.e.dur);
    for (let i = this.next; i < this.ev.length; i++) { const e = this.ev[i]; if (e.t > t) break; if (!e.g && t - e.t > this.patience(e) + this.grace) { if (this.seen.has(e)) this.wrong++; this.give(e, this.seen.has(e) ? 'good' : 'miss', null); } if (e.g && i === this.next) this.next++; }
  }
}
