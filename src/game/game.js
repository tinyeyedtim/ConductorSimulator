// One performance: connects the player's hands, the judge, the orchestra and the picture.
import { C } from '../core/config.js'; import { Judge, FlowJudge } from './judge.js'; import { makeFlow, laneAt } from '../chart/flow.js'; import { Player } from '../audio/player.js'; import { slipFor } from '../audio/slips.js'; import { makeChart } from '../chart/chart.js'; import { timeBeat, leadAt, barAt } from '../chart/song.js'; import { FRAMES, SEATS, ME } from '../stage/art.js';
const STRINGS = new Set(['violin1', 'violin2', 'viola', 'cello', 'bass']), HITS = new Set(['timpani', 'cymbals', 'kit']);
export class Game {
  constructor({ band, view, song, level, set, chart, flow = false, onEnd = () => { }, onFeel = () => { }, phone = false }) {
    Object.assign(this, { band, view, song, level, set, onEnd, onFeel }); this.player = new Player(band, song, { performance: set.tempo === 'follow' && !chart }); this.player.slips.volume = set.slips; this.clock = this.player.clock; this.flow = flow; this.chart = chart || (flow ? makeFlow(song, level, { flip: !!ME.left }) : makeChart(song, level)); this.lanes = this.chart.lanes; this.moves = { right: null, left: null, posL: null, posR: null }; this.approach = C.leadBeats[level] ?? 1;
    this.judge = new (flow ? FlowJudge : Judge)(this.chart, { level, grace: phone ? C.phoneGrace : C.localGrace, onHit: (e, q, err) => this.hit(e, q, err), onMiss: e => this.missed(e), onHold: (e, on, f) => this.held(e, on, f) }); this.bars = new Set(song.bars.map(b => Math.round(b.b))); this.by = {}; for (const n of song.notes) (this.by[n.sec] ??= []).push(n); this.ptr = {}; this.frames = []; this.last = 0; this.flawed = 0;
  }
  get slips() { return this.player.slips; }
  /** Silence first, hands up, then the count: one bar in tempo, ending where the music begins. */
  opening() { const B = this.song.beats, len = B[1] - B[0], n = this.song.bars[0].n, k = n < 3 ? 4 : n; this.count = this.set.countIn === false ? null : { from: B[0] - k * len, len, k }; return Math.min(0, (this.count ? this.count.from : B[0]) - 1.5); }
  start(from = this.opening(), wait = .3) { this.view.reset(); this.player.start(from, wait); this.running = true; this.ended = false; }
  time(perf = performance.now()) { return this.clock.songAt(this.clock.heard(perf)); }
  /** Every device ends up here. g.time is the page's clock, at the moment the player moved. */
  input(g) {
    if (!this.running) return; const t = this.time(g.time) - (this.set.audioDelay || 0) * this.clock.rate; if (this.flow) { if (['beat', 'cue', 'cutoff', 'press'].includes(g.type)) for (const h of g.touch === 'Space' ? ['left', 'right'] : [g.hand]) this.moves[h] = { ...g, dir: g.way || g.dir, at: performance.now() / 1000 }; } else if (g.type === 'beat') this.moves.right = this.cam ? null : { ...g, at: performance.now() / 1000 }; else if (['cue', 'cutoff', 'press'].includes(g.type) && !this.cam) this.moves.left = { ...g, at: performance.now() / 1000 };
    this.judge.input(g, t); this.log?.push([g.type, +t.toFixed(3)]);
  }
  pos(hand, p) { this.moves[hand === 'right' ? 'posR' : 'posL'] = p && Math.hypot(...p) > .06 ? p : null; }
  hit(e, q, err) { this.view.burst0(e, q); if (e.kind === 'beat') { this.slips.clearLoose(); this.player.beat(e, err); } else this.slips.clear(e.sec); this.band.mood(this.judge.meter); this.onFeel(q, e); }
  missed(e) {
    this.view.burst0(e, 'miss'); this.flawed++; const from = this.clock.songAt(this.band.ac.currentTime + C.lookahead), len = this.beatLen(from); let sec = e.sec; if (e.kind === 'beat') { this.player.lost(); const on = Object.keys(this.by).filter(s => s !== this.leadAt(from) && this.sounding(s, from)); sec = on[e.i % (on.length || 1)]; } this.slips.add(sec, slipFor(e), from, len); this.player.dip(); this.band.mood(this.judge.meter); this.onFeel('miss', e);
  }
  held(e, on, f) { if (e.kind !== 'swell') return; this.swell = on ? { e } : null; if (!on) this.ease = { sec: e.sec, v: this.swellV ?? 100 }; }
  beatLen(t) { const B = this.song.beats, i = Math.max(0, Math.min(B.length - 2, Math.floor(timeBeat(B, t)))); return B[i + 1] - B[i]; }
  beatAt(t) { return timeBeat(this.song.beats, t); } isBar(b) { return this.bars.has(b); } leadAt(t) { return leadAt(this.song, this.beatAt(t) + .02); }
  /** In the flow, the sign names the section a hand went to last. */
  newest(t) { let r = null; for (const h of ['left', 'right']) for (const k of this.lanes[h]) if (k.t <= t + .001 && (!r || k.t > r.t)) r = k; return r?.sec; }
  /** The next leader lights up one full bar before taking over. */
  nextLead(t) { if (this.flow) { const now = this.newest(t), far = this.beatLen(t) * barAt(this.song, this.beatAt(t)).n, K = [...this.lanes.left, ...this.lanes.right].filter(k => k.t > t + .02 && k.t - t <= far && k.sec !== now && laneAt(this.lanes.left, t) !== k.sec && laneAt(this.lanes.right, t) !== k.sec); return K.sort((a, b) => a.t - b.t)[0]; } const b = this.beatAt(t), n = barAt(this.song, b).n; return this.song.lead.find(l => l.b > b + .02 && l.b - b <= n); }
  sounding(sec, t) { return (this.by[sec] || []).some(n => n.t <= t && n.t + n.len > t); }
  /** Who is really sounding right now, and how far along their bow, breath or stick is. */
  phases(t) {
    const m = new Map; for (const [sec, N] of Object.entries(this.by)) { let i = this.ptr[sec] ?? 0; if (i && N[i - 1]?.t > t) i = 0; while (i < N.length && N[i].t <= t) i++; this.ptr[sec] = i; let on = null, k = i; for (let j = i - 1; j >= Math.max(0, i - 8); j--) { const n = N[j]; if (n.t + (HITS.has(sec) ? .34 : Math.max(n.len, .12)) > t) { on = n; break; } } if (!on) continue; const age = t - on.t;
      if (HITS.has(sec)) m.set(sec, .25 * Math.min(1, age / .3)); else if (STRINGS.has(sec) && on.art !== 'pizz') { const q = Math.min(.99, age / Math.max(.18, on.len)); m.set(sec, (on.id % 2 ? .25 : .75) + .5 * q); } else if (on.art === 'pizz') m.set(sec, .2 * Math.max(0, 1 - age * 5)); else m.set(sec, (t * .8) % 1); } if (this.song.voice && this.song.audio) (this.song.voice[Math.floor(t * 20)] || 0) > .16 && m.set('choir', (t * .8) % 1); return m;
  }
  wince(t) { const m = new Map; for (const [s, v] of this.slips.on) if (v.kind !== 'loose' && t >= v.from - .3) m.set(s, SEATS.find(q => q.sec === s)?.id); return m; }
  loose() { const s = new Set; for (const [k, v] of this.slips.on) if (v.kind === 'loose') s.add(k); return s; }
  frame(now) {
    const dt = Math.min(.1, (now - this.last) / 1000 || .016); this.last = now; if (this.running) { this.frames.push(dt); if (this.frames.length > 1200) this.frames.shift(); this.clock.tick(); /* never the frame's own time: after a stutter that is old */ const t = this.time(now); this.bot?.(t); this.judge.tick(t - (this.set.audioDelay || 0)); this.shape(t); this.t = t; if (t > this.song.end + 1.1 && (this.judge.done || t > this.song.end + 3) && !this.ended) { this.ended = true; this.running = false; this.player.stop(); this.onEnd(this); return; } }
    this.view.frame(this, (this.t ?? 0) + (this.set.pictureDelay || 0), dt);
  }
  shape(t) { const T = performance.now(); if (T - (this.shaped || 0) < 45) return; this.shaped = T; if (this.swell) { const e = this.swell.e; let q = Math.max(0, Math.min(1, (t - e.t) / e.dur)); if (this.cam) q = this.judge.travel; this.swellV = e.down ? 100 - 26 * q : 100 + 20 * q; this.band.express(e.sec, this.swellV); } else if (this.ease) { this.ease.v += (100 - this.ease.v) * .12; if (Math.abs(this.ease.v - 100) < .6) { this.ease.v = 100; this.swellV = 100; } this.band.express(this.ease.sec, this.ease.v); if (this.ease.v === 100) this.ease = null; } }
  async pause() { if (!this.running) return; this.running = false; this.moves.posL = this.moves.posR = null; if (this.judge.hold || this.flow) this.judge.finish(this.t); await this.band.ac.suspend(); }
  async resume() { await this.band.ac.resume(); this.clock.off = null; this.last = performance.now(); this.running = true; }
  stop() { this.running = false; this.player.stop(); }
  fps() { const f = [...this.frames].sort((a, b) => a - b); return f.length ? { mid: Math.round(1 / f[f.length >> 1]), low: Math.round(1 / f[Math.floor(f.length * .99)]) } : { mid: 0, low: 0 }; }
  timing() { const e = this.judge.errs, n = e.length || 1, m = e.reduce((a, b) => a + b, 0) / n; return { mean: m * 1000, spread: Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / n) * 1000 }; }
}
/** The section a hand is with right now. */
export const handAt = (g, h, t) => laneAt(g.lanes[h], t);
/** The robot for the flow: both hands do everything. */
function robotFlow(g, skip, late) { const Q = g.chart.map(e => ({ e, t: e.t + late(e) })).sort((a, b) => a.t - b.t), off = []; const send = (q, at) => g.input({ strength: .6, ...q, time: (g.clock.acAt(at + (g.set.audioDelay || 0)) - g.clock.off) * 1000 }); return t => { off.sort((a, b) => a[0] - b[0]); while (off.length && off[0][0] <= t) { const [at, hand, touch] = off.shift(); send({ hand, type: 'release', touch }, at); } while (Q.length && Q[0].t <= t) { const { e, t: at } = Q.shift(); if (skip(e)) continue; if (e.kind === 'beat' || e.kind === 'cue') send({ hand: e.hand, type: e.hand === 'left' ? 'cue' : 'beat', dir: e.dir, way: e.dir }, at); else { send({ hand: e.hand, type: 'press', touch: 'bot' + e.id }, at); off.push([at + (e.dur ? e.dur + .05 : .06), e.hand, 'bot' + e.id]); } } }; }
/** Plays by itself, through the same door as a real player. Used for testing. */
export function robot(g, { skip = () => false, late = () => 0 } = {}) { if (g.flow) return robotFlow(g, skip, late); const Q = g.chart.map(e => ({ e, t: e.t + late(e) })).sort((a, b) => a.t - b.t), off = []; return t => { while (off.length && off[0][0] <= t) { const [at, touch] = off.shift(); send({ hand: 'left', type: 'release', touch }, at); } while (Q.length && Q[0].t <= t) { const { e, t: at } = Q.shift(); if (skip(e)) continue; if (e.kind === 'beat') send({ hand: 'right', type: 'beat', dir: e.dir, strength: e.accent ? 1 : .6 }, at); else if (e.kind === 'cue' || e.kind === 'cutoff') send({ hand: 'left', type: e.kind, dir: e.dir }, at); else { send({ hand: 'left', type: 'press', touch: 'bot' + e.id }, at); if (e.kind === 'swell') send({ hand: 'left', type: e.down ? 'fade' : 'swell', touch: 'bot' + e.id }, at); if (e.dur) off.push([at + e.dur + .05, 'bot' + e.id]); else off.push([at + .06, 'bot' + e.id]); } } }; function send(q, at) { g.input({ strength: .6, ...q, time: (g.clock.acAt(at + (g.set.audioDelay || 0)) - g.clock.off) * 1000 }); } }
