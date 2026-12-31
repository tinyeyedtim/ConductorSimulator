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
/** Arms in the air. A hand swinging back is not a mistake, and a hand that was already closed still counts. */
export class ArmsJudge extends FlowJudge {
  constructor(events, o, windows) { super(events, { ...o, level: 'Easy' }); this.win = { ...windows }; this.shut = { left: null, right: null }; this.seen = new Map; this.wrong = 0; }
  input(g, t) {
    const h = g.hand; if (g.type === 'release') { this.shut[h] = null; this.end(h, t); return null; } if (g.type === 'press') { this.shut[h] = t; return this.grab(h, t, this.find(h, ['sustain'], t)); } if (g.type !== 'beat' && g.type !== 'cue') return null;
    const dir = g.way || g.dir; let b = null, bd = 9; for (let i = this.next; i < this.ev.length; i++) { const e = this.ev[i], d = Math.abs(t - e.t); if (e.t - t > this.win.good) break; if (e.g || e.hand !== h || d > this.win.good) continue; if (e.kind !== 'beat' && e.kind !== 'cue') continue; if (e.dir !== dir) { this.seen.set(e, 1); continue; } if (d < bd) { b = e; bd = d; } } return b && this.give(b, this.rate(t - b.t), t - b.t);
  }
  grab(h, t, e, late) { if (!e || this.holds[h]) return null; this.give(e, late ? 'great' : this.rate(Math.max(0, t - e.t)) /* a hand that is early and stays is right */, late ? null : t - e.t); this.holds[h] = { e, T: 'cam', from: t }; this.onHold(e, true); return e; }
  tick(t) { for (const h of ['left', 'right']) if (this.shut[h] !== null && !this.holds[h]) { const e = this.find(h, ['sustain'], t); if (e && t >= e.t) this.grab(h, t, e, true); }
    for (let i = this.next; i < this.ev.length; i++) { const e = this.ev[i]; if (t - e.t <= this.win.good + this.grace) break; if (!e.g && this.seen.has(e)) { this.wrong++; this.give(e, 'good', null); } } super.tick(t); }
}
