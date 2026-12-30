// The moving demo: one clock, one chart, three ways to show it. Used by the look, lane and note pages.
import { W, H, TAU, FAMILY, LOOKS, Stage, Pen, arms, podium, tip, icon, center, secFam, secInst, SECNAME, ME, loadMe, mix, circle, rect, poly } from './art.js';
export const DIRS = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1], upleft: [-.75, -.75], upright: [.75, -.75] };
const PATTERN = ['down', 'left', 'right', 'up'], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), P2 = d => new Path2D(d);
export const WINDOW = { perfect: .05, great: .09, good: .14 }, GRADE = { perfect: ['Perfect', '#ffd86b', 100], great: ['Great', '#ffffff', 70], good: ['Good', '#a9d8ff', 40], miss: ['Miss', '#c7a7a0', 0] };
export const LEVELS = ['Easy', 'Hard', 'Maestro'];

/** The chart for the 8 bars (32 beats). Which instrument has the tune is a stand-in until the song has been turned into notes. */
export function chart(level) {
  const L = LEVELS.indexOf(level), ev = [], add = (b, hand, kind, o = {}) => ev.push({ b, hand, kind, dur: 0, ...o });
  for (let b = 0; b < 32; b++) if (L || b % 2 === 0) add(b, 'right', 'beat', { dir: PATTERN[b % 4], n: b % 4 + 1, accent: L === 2 && b % 8 === 0 });
  // Beats 16 to 31: the choir, placed where the voices really sing in the recording. Beats 0 to 15: stand-in instruments, real build-up in loudness.
  add(0, 'left', 'cue', { sec: 'cello' }); add(8, 'left', 'cue', { sec: 'trumpet' }); add(16, 'left', 'cue', { sec: 'choir', real: 1 });
  if (!L) { add(10, 'left', 'swell', { sec: 'cello', dur: 4 }); add(24, 'left', 'cue', { sec: 'choir', real: 1 }); }
  else { for (const b of [2, 3, 4]) add(b, 'left', 'note', { sec: 'oboe' }); add(5, 'left', 'follow', { sec: 'oboe', dur: 1.8 }); add(9, 'left', 'note', { sec: 'trumpet' }); add(10.5, 'left', 'swell', { sec: 'cello', dur: 3.5 });
    add(17, 'left', 'note', { sec: 'choir', real: 1 }); add(20, 'left', 'sustain', { sec: 'choir', dur: 3, real: 1 }); add(24, 'left', 'note', { sec: 'choir', real: 1 }); add(25, 'left', 'note', { sec: 'choir', real: 1 }); add(27, 'left', 'sustain', { sec: 'choir', dur: 3, real: 1 }); add(31, 'left', 'cutoff', { sec: 'choir', real: 1 }); }
  if (L === 2) { for (const b of [1, 7]) add(b, 'left', 'note', { sec: 'viola', second: 1 }); for (const b of [18, 19, 26]) add(b, 'left', 'note', { sec: 'horn', second: 1 }); }
  ev.sort((a, b) => a.b - b.b); ev.forEach((e, i) => { e.i = i; if (e.sec) { e.fam = secFam(e.sec); if (e.kind === 'cue') e.dir = FAMILY[e.fam].dir; } }); return ev;
}
const SOUNDS = [['cello', 0, 32], ['bass', 0, 32], ['oboe', 1.5, 7.5], ['bassoon', 2, 8], ['trumpet', 8, 10], ['violin1', 16, 32], ['violin2', 10, 32], ['viola', 1, 32], ['horn', 10, 27], ['trombone', 16, 32], ['timpani', 10, 17], ['timpani', 24, 25]];

/** Loads the private clip when it is on this PC. The public site has no music, so it gets soft ticks. */
export async function song() { try { const r = await fetch('../songs-private/duel/demo.json'); if (!r.ok) throw 0; const j = await r.json(); return { ...j, real: true }; } catch { const k = 60 / 156; return { beats: [...Array(41)].map((_, i) => .4 + i * k), first: 4, real: false, voice: null }; } }

export class Demo {
  constructor(canvas, { look = 'gold', layout = 'highway', level = 'Hard', res = 1, hud = true } = {}) {
    Object.assign(this, { canvas, layout, level, hud, show: 'mixed', rate: 1, watch: true, safe: false, sound: false, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, fx: [], last: 0, hold: null, flick: null, res, onInput() { }, onLoop() { } }); loadMe();
    this.x = canvas.getContext('2d'); this.setLook(look); this.song = { beats: [...Array(41)].map((_, i) => .4 + i * .384), first: 4 }; this.reset(); this.base = performance.now() / 1000; this.pos = 0; this.size(); addEventListener('resize', () => this.size());
    this.ready = song().then(s => { this.song = s; this.start(); }); this.frame = n => { if (this.dead) return; this.raf = requestAnimationFrame(this.frame); if (!document.hidden) this.tick(n); }; requestAnimationFrame(this.frame);
  }
  size() { const r = this.canvas.getBoundingClientRect(), k = Math.min(W * this.res, Math.max(640, Math.round(r.width * Math.min(devicePixelRatio, 2)))) / W; this.canvas.width = W * k; this.canvas.height = H * k; this.k = k; }
  setLook(l) { this.look = l; this.stage = new Stage(l, 1); this.T = LOOKS[l]; }
  color(fam) { const f = FAMILY[fam]; return this.safe ? f.safe : f.color; }
  reset() { this.ev = chart(this.level).filter(e => !(this.noChoir && e.sec === 'choir')).map(e => ({ ...e })); this.score = 0; this.combo = 0; this.best = 0; this.tally = { perfect: 0, great: 0, good: 0, miss: 0 }; this.meter = 82; this.bad = new Map(); }
  /* ---- the clock: the audio clock when there is sound, otherwise the page's own ---- */
  now() { return this.ac && this.sound ? this.ac.currentTime - (this.ac.outputLatency || this.ac.baseLatency || 0) : performance.now() / 1000; }
  at() { return this.paused ? this.pos : this.pos + (this.now() - this.base) * this.rate; }
  start(from = 0) { this.stop(); this.pos = from; this.base = this.now() + (this.sound ? .06 : 0); if (this.sound && !this.paused) this.play(from); }
  stop() { try { this.src?.stop(); } catch { } this.src = null; }
  async play(from) {
    const key = this.rate; this.bufs ??= {}; if (this.song.real && !this.bufs[key]) { const b = await (await fetch(`../songs-private/duel/demo${key * 100}.mp3`)).arrayBuffer(); this.bufs[key] = await this.ac.decodeAudioData(b); if (this.rate !== key || !this.sound) return; from = this.pos; }
    this.stop(); const t = this.ac.currentTime + .06; this.base = t; this.pos = from; if (this.song.real) { const s = this.src = this.ac.createBufferSource(); s.buffer = this.bufs[key]; s.connect(this.tone); s.start(t, from / key); } else this.ticked = -9;
  }
  async setSound(on) { const p = this.at(); if (on && !this.ac) { this.ac = new AudioContext({ latencyHint: 'interactive' }); this.tone = this.ac.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.vol = this.ac.createGain(); this.tone.connect(this.vol).connect(this.ac.destination); } if (on) await this.ac.resume(); this.sound = on; this.start(p); }
  setRate(r) { const p = this.at(); this.rate = r; this.start(p); }
  setLevel(l) { this.level = l; this.reset(); this.start(0); }
  pause(on) { if (on === !!this.paused) return; if (on) { this.pos = this.at(); this.paused = true; this.stop(); } else { this.paused = false; this.start(this.pos); } }
  /** Pictures and tests: jump to a beat and stand still there. */
  freeze(b) { this.reset(); for (let q = -3; q <= b; q += .1) this.judgeAuto(q, q + .1); this.pos = this.timeOf(b); this.paused = true; this.fx = this.fx.filter(f => b - f.b < .55); this.tick(performance.now()); }
  timeOf(b) { const { beats: B, first } = this.song, i = clamp(Math.floor(b + first), 0, B.length - 2); return B[i] + (b + first - i) * (B[i + 1] - B[i]); }
  beatAt(t) { const { beats: B, first } = this.song; let i = 0; while (i < B.length - 2 && B[i + 1] <= t) i++; return i - first + (t - B[i]) / (B[i + 1] - B[i]); }

  /* ---- judging ---- */
  give(e, g, b) {
    if (e.g) return; e.g = g; e.hitB = b; this.tally[g]++; const m = g === 'miss'; if (m) { this.combo = 0; this.meter = Math.max(8, this.meter - 7); if (e.sec) { const s = this.stage, ids = [...new Set([e.sec])]; this.bad.set(e.sec, b); } this.dip(); } else { this.combo++; this.best = Math.max(this.best, this.combo); this.score += GRADE[g][2] * Math.min(4, 1 + Math.floor(this.combo / 10)); this.meter = Math.min(100, this.meter + 2.2); if (e.sec) this.bad.delete(e.sec); }
    this.fx.push({ g, b, e, at: this.targetOf(e) });
  }
  dip() { if (!this.sound || !this.song.real) return; const t = this.ac.currentTime, v = this.vol.gain, f = this.tone.frequency; v.cancelScheduledValues(t); v.setTargetAtTime(.68, t, .03); v.setTargetAtTime(1, t + .3, .08); f.cancelScheduledValues(t); f.setTargetAtTime(2600, t, .03); f.setTargetAtTime(20000, t + .3, .1); }
  judgeAuto(b0, b1) { if (!this.watch) { for (const e of this.ev) if (!e.g && this.timeOf(b1) - this.timeOf(e.b) > WINDOW.good * Math.max(1, 1 / this.rate * this.rate)) this.give(e, 'miss', b1); return; }
    for (const e of this.ev) { if (e.g) continue; const g = this.show === 'perfect' ? 'perfect' : this.show === 'good' ? 'good' : this.show === 'miss' ? (e.i % 3 === 1 ? 'miss' : 'great') : ['perfect', 'perfect', 'great', 'perfect', 'good', 'perfect', 'great', 'miss', 'perfect'][e.i % 9], late = { perfect: 0, great: .18, good: .3, miss: .5 }[g]; if (e.b + late <= b1) this.give(e, g, b1); } }
  /** Every device ends up here: { hand, type, direction, strength, time }. */
  input(g) {
    this.onInput(g); const b = this.beatAt(this.at()), t = this.at(); this.flick = { ...g, b }; if (g.end || this.watch) return; let best = null, bd = 9;
    for (const e of this.ev) { if (e.g || e.hand !== g.hand) continue; const d = Math.abs(this.timeOf(e.b) - t) / this.rate; if (d < WINDOW.good && d < bd) { bd = d; best = e; } } if (!best) return;
    let q = bd < WINDOW.perfect ? 'perfect' : bd < WINDOW.great ? 'great' : 'good'; if ((best.kind === 'beat' || best.kind === 'cue') && g.dir && g.dir !== best.dir) q = 'good'; if (best.kind === 'cutoff' && g.type !== 'cutoff') q = 'good'; this.give(best, q, b);
  }

  /* ---- where things are ---- */
  targetOf(e) { const l = this.layout, d = DIRS[e.dir] || [0, 0]; if (e.hand === 'right') return l === 'highway' ? [1400 + (d[0] * 112), 690] : [1400 + d[0] * 118, 580 + d[1] * 104]; if (l === 'highway') return [520 + this.trackX(e) * 128, 690]; if (l === 'fan') return [560, 670]; return e.kind === 'cue' ? [520 + d[0] * 250, 590 + d[1] * 190] : e.kind === 'cutoff' ? [520, 730] : [520, 590]; }
  trackX(e) { return { high: -1, wood: -.5, choir: 0, brass: .5, low: 1 }[e.fam] ?? 0; }
  tick(n) {
    const dt = clamp((n - this.last) / 1000, 0, .05); this.last = n; const t = this.at(), b = this.beatAt(t), x = this.x; if (!this.paused) { this.judgeAuto(this.lastB ?? b, b); this.lastB = b; if (b > 34.5) { this.onLoop(this); this.reset(); this.lastB = undefined; this.start(0); return; } if (this.sound && !this.song.real && Math.floor(b) !== this.ticked) { this.ticked = Math.floor(b); this.click(this.ticked % 4 === 0); } }
    this.fps = (this.fps || 60) * .95 + .05 * (dt ? 1 / dt : 60); this.b = b; x.setTransform(this.k, 0, 0, this.k, 0, 0); x.lineCap = x.lineJoin = 'round'; this.fx = this.fx.filter(f => Math.abs(b - f.b) < 1.8);
    if (!this.noChoir && this.singing(t, b)) this.sing = 1; else this.sing = 0; const lit = new Set, alert = new Set, playing = new Set(SOUNDS.filter(([, a, z]) => b >= a && b < z).map(s => s[0]).concat(this.sing ? ['choir'] : [])), wince = new Map; for (const e of this.ev) if (e.sec) { if (b > e.b - 1.2 && b < e.b + e.dur + 1) lit.add(e.sec); else if (e.b - b > 0 && e.b - b < 4) alert.add(e.sec); } for (const [s, w] of this.bad) if (b - w < 1.6 && b >= w) wince.set(s, this.firstOf(s)); this.lit = lit; this.alert = alert;
    this.stage.draw(x, { playing, lit, alert, wince, beat: b, dim: this.combo >= 20 ? .1 : .24, safe: this.safe, glow: .9, away: this.noChoir ? 'choir' : null });
    this[this.layout](x, b); podium(x, this.T); this.hands(x, b); for (const f of this.fx) this.burst(x, f, b - f.b); if (this.hud) this.board(x, b);
  }
  /** Is the choir singing right now? Comes from the voices in the recording. */
  singing(t, b) { const v = this.song.voice; return v ? (v[Math.floor(t * 20)] || 0) > .16 : (b > 16 && b < 23.5) || (b > 24 && b < 31); }
  firstOf(s) { this.ids ??= {}; return this.ids[s] ??= { oboe: 0 }[s] || (this.stage.constructor && [...this.seatIds(s)][0]); }
  *seatIds(s) { for (const q of SEATS_) if (q.sec === s) yield q.id; }
  click(hi) { const a = this.ac, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + .01; o.frequency.value = hi ? 880 : 587; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); o.connect(g).connect(a.destination); o.start(t); o.stop(t + .13); }

  hands(x, b) {
    const i = Math.floor(b), f = b - i, P = [[0, 34], [-70, 0], [74, -2], [6, -66]], a = P[(i % 4 + 4) % 4], z = P[(i % 4 + 5) % 4], e = ease(clamp(f * 1.15 - .1)), lift = Math.sin(clamp(f) * Math.PI) * -26; let rx = a[0] + (z[0] - a[0]) * e, ry = a[1] + (z[1] - a[1]) * e + lift, tr = rx * .0016; const g = this.flick;
    if (!this.watch) { rx = 0; ry = 0; tr = 0; if (g?.hand === 'right') { const q = Math.exp(-(b - g.b) * 1.6), d = DIRS[g.dir] || [0, 1]; rx = d[0] * 80 * q; ry = d[1] * 66 * q; tr = rx * .0018; } }
    let lx = 0, ly = 0, open = .4, tl = 0; for (const v of this.ev) if (v.hand === 'left') { const u = b - v.b; if (!this.watch && !(v.g && v.g !== 'miss')) continue; if (v.dur && u > -.4 && u < v.dur + .5) { const q = clamp(u / v.dur); if (v.kind === 'swell') { ly = 34 - 120 * ease(q); open = .3 + .7 * q; } else if (v.kind === 'sustain') { ly = -60 + Math.sin(b * 3) * 4; open = 1; } else { lx = Math.sin(q * TAU) * 60; ly = -34 - q * 30; open = .7; } } else if (u > -.45 && u < .9) { const q = u < 0 ? 1 - ease(-u / .45) : Math.exp(-u * 3.4), d = DIRS[v.dir] || [0, -.5]; if (v.kind === 'cutoff') { ly += 40 * q - 60 * (u < 0 ? 1 - q : 0); open = .4 - .4 * q; } else { const m = v.kind === 'cue' ? 84 : 26; lx += d[0] * m * q; ly += d[1] * m * q; tl += d[0] * .22 * q; open += .5 * q; } } }
    const right = { x: 1312 + rx, y: 1000 + ry }, left = { x: 610 + lx, y: 1000 + ly }; const q = tip(right, tr); this.trail = (this.trail || []).filter(p => b - p[2] < .8 && b >= p[2]); this.trail.push([...q, b]); if (!this.calm && !ME.left) { x.save(); x.globalCompositeOperation = 'lighter'; for (let k = 1; k < this.trail.length; k++) { const [X, Y, B] = this.trail[k], o = this.trail[k - 1], s = 1 - (b - B) / .8; if (Math.hypot(X - o[0], Y - o[1]) > 160) continue; x.strokeStyle = ME.glow; x.globalAlpha = s * .5; x.lineWidth = 2 + 9 * s; x.beginPath(); x.moveTo(o[0], o[1]); x.lineTo(X, Y); x.stroke(); } x.restore(); }
    arms(x, this.T, { left, right, open: clamp(open), tiltL: tl, tiltR: tr });
  }

  /* ---- layout A: fan. Notes fly from the player's own seat ---- */
  arc(sec, u) { const [sx, sy] = center(sec), [tx, ty] = [560, 670], side = sx < tx ? -1 : 1, mx = sx + (tx - sx) * .28 + side * 40, my = Math.min(sy, 430) - 40, v = 1 - u; return [v * v * sx + 2 * v * u * mx + u * u * tx, v * v * sy + 2 * v * u * my + u * u * ty]; }
  fan(x, b) {
    const LEAD = 5, secs = new Map; for (const e of this.ev) if (e.sec && !(e.g && b > e.b + e.dur) && e.b - b < LEAD) { const k = clamp((LEAD - (e.b - b)) / 1); if (!secs.has(e.sec) || secs.get(e.sec) < k) secs.set(e.sec, k); }
    for (const [s, k] of secs) { const c = this.color(secFam(s)), p = new Path2D(); for (let i = 0; i <= 30; i++) p[i ? 'lineTo' : 'moveTo'](...this.arc(s, i / 30)); x.globalAlpha = k * .5; x.strokeStyle = '#120608'; x.lineWidth = 40; x.stroke(p); x.globalAlpha = k * .75; x.strokeStyle = c; x.lineWidth = 7; x.stroke(p); x.globalAlpha = 1; }
    this.ring(x, 560, 670, 74, '#ffe7b0', b); this.pattern(x, b);
    for (const e of [...this.ev].reverse()) { if (e.hand !== 'left' || (e.g && !e.dur)) continue; const u = 1 - (e.b - b) / LEAD, z = 1 - (e.b + e.dur - b) / LEAD; if (u < 0 || z > 1.02) continue; const w = q => clamp(q) ** 1.25; if (e.dur) { const p = new Path2D(), a = clamp(z), n = 24, L = [], R = []; for (let i = 0; i <= n; i++) { const q = w(a + (Math.min(1, u) - a) * i / n), [X, Y] = this.arc(e.sec, q), grow = e.kind === 'swell' ? (1 - i / n) * 1.5 + .25 : 1, h = (9 + 24 * q) * grow; L.push([X, Y - h]); R.unshift([X, Y + h]); } [...L, ...R].forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...q)); p.closePath(); this.slab(x, p, this.color(e.fam), e.g && e.g !== 'miss'); }
      if (u < 1.03 && !e.g) { const q = w(u), [X, Y] = this.arc(e.sec, q); this.note(x, e, X, Y, .42 + .62 * q); } }
    for (const e of [...this.ev].reverse()) { if (e.hand !== 'right' || e.g) continue; const u = 1 - (e.b - b) / 4; if (u < 0 || u > 1.03) continue; const [tx, ty] = this.targetOf(e), q = u ** 1.3, X = 1400 + (tx - 1400) * q, Y = 330 + (ty - 330) * q; this.note(x, e, X, Y, .4 + .55 * q, clamp(u * 4)); }
  }
  /* the four-point beat pattern */
  pattern(x, b) { const c = [1400, 580], at = d => [c[0] + DIRS[d][0] * 118, c[1] + DIRS[d][1] * 104]; x.save(); x.fillStyle = 'rgba(16,6,8,.5)'; x.beginPath(); x.ellipse(c[0], c[1], 206, 186, 0, 0, TAU); x.fill(); x.strokeStyle = '#d7a64a'; x.lineWidth = 2; x.stroke(); x.setLineDash([3, 12]); x.lineWidth = 5; x.strokeStyle = '#ffe7b099'; const [a, l, r, u] = PATTERN.map(at); x.stroke(P2(`M${u} L${a} Q${c[0] - 90},${c[1] + 80} ${l} Q${c[0]},${c[1] - 6} ${r} Q${c[0] + 60},${c[1] - 60} ${u}`)); x.restore(); PATTERN.forEach((d, i) => this.ring(x, ...at(d), 48, '#ffe7b0', b, i)); }
  ring(x, X, Y, r, c, b, beat = -1) { const f = beat < 0 ? 0 : clamp(1 - Math.abs(((b - beat) % 4 + 6) % 4 - 2) * 3); x.save(); x.fillStyle = 'rgba(16,6,8,.62)'; x.fill(circle(X, Y, r)); x.lineWidth = 11; x.strokeStyle = '#120608'; x.stroke(circle(X, Y, r)); x.lineWidth = 5 + f * 3; x.strokeStyle = f > .1 ? '#fff' : c; x.stroke(circle(X, Y, r)); x.lineWidth = 2; x.strokeStyle = c + '88'; x.stroke(circle(X, Y, r * .72)); x.restore(); }

  /* ---- layout B: twin highways ---- */
  road(u) { const s = 1 / (1 + 2.7 * u); return [s, 690 - 330 * (1 - s) / (1 - 1 / 3.7)]; }
  highway(x, b) {
    const LEAD = 6; for (const s of [0, 1]) {
      const cx = s ? 1400 : 520, vx = s ? 1230 : 690, half = 196, X = (u, k) => { const [q] = this.road(u), t = (1 - q) / (1 - 1 / 3.7); return cx + (vx - cx) * t + k * half * q; }, Y = u => this.road(u)[1], lead = this.leadAt(b), c = s ? '#ffe2a0' : lead ? this.color(secFam(lead)) : '#ffe2a0';
      const p = P2(`M${X(-.07, -1)},${Y(-.07)} L${X(1, -1)},${Y(1)} L${X(1, 1)},${Y(1)} L${X(-.07, 1)},${Y(-.07)}Z`), g = x.createLinearGradient(0, 720, 0, 360); g.addColorStop(0, 'rgba(12,6,14,.9)'); g.addColorStop(.75, 'rgba(12,6,14,.72)'); g.addColorStop(1, 'rgba(12,6,14,.0)'); x.fillStyle = g; x.fill(p);
      const lanes = s ? [-1, -.34, .34, 1] : [-1, -.6, -.2, .2, .6, 1]; for (const k of lanes) { const e = Math.abs(k) === 1; x.strokeStyle = e ? c : '#ffffff2e'; x.lineWidth = e ? 6 : 2; x.beginPath(); x.moveTo(X(-.07, k), Y(-.07)); x.lineTo(X(.94, k), Y(.94)); x.stroke(); }
      for (let q = Math.ceil(b); q < b + LEAD; q++) { const u = (q - b) / LEAD, bar = q % 4 === 0; x.strokeStyle = bar ? '#ffffff66' : '#ffffff22'; x.lineWidth = (bar ? 5 : 2.4) * this.road(u)[0]; x.beginPath(); x.moveTo(X(u, -1), Y(u)); x.lineTo(X(u, 1), Y(u)); x.stroke(); }
      const pulse = 1 - (b - Math.floor(b)); x.save(); x.globalCompositeOperation = 'lighter'; const h = x.createLinearGradient(0, 640, 0, 740); h.addColorStop(0, c + '00'); h.addColorStop(.5, c + (pulse > .7 ? 'cc' : '88')); h.addColorStop(1, c + '00'); x.fillStyle = h; x.fillRect(cx - 222, 640, 444, 100); x.restore(); x.fillStyle = '#120608'; x.fill(rect(cx - 220, 681, 440, 18, 9)); x.fillStyle = '#fff8e2'; x.fill(rect(cx - 215, 685, 430, 10, 5));
      for (const e of [...this.ev].reverse()) { if ((e.hand === 'right') !== !!s || (e.g && !e.dur)) continue; const u = (e.b - b) / LEAD, z = (e.b + e.dur - b) / LEAD; if (u > 1 || z < -.01) continue; const k = s ? (DIRS[e.dir][0] * .67) : this.trackX(e) * .8, A = clamp((1 - u) * 5);
        if (e.dur) { const n = 14, L = [], R = [], a = Math.max(0, u), y = Math.min(1, z); for (let i = 0; i <= n; i++) { const v = a + (y - a) * i / n, grow = e.kind === 'swell' ? .1 + .3 * ((v - u) / (z - u)) : .17, kk = k + (e.kind === 'follow' ? Math.sin((v - u) / (z - u) * TAU) * .3 : 0); L.push([X(v, Math.max(-.97, kk - grow)), Y(v)]); R.unshift([X(v, Math.min(.97, kk + grow)), Y(v)]); } const q = new Path2D(); [...L, ...R].forEach((o, i) => q[i ? 'lineTo' : 'moveTo'](...o)); q.closePath(); x.globalAlpha = A; this.slab(x, q, this.color(e.fam), e.g && e.g !== 'miss'); x.globalAlpha = 1; }
        if (!e.g && u > -.05) this.note(x, e, X(u, k), Y(u) - 26 * this.road(u)[0], this.road(u)[0] * 1.0, A); } }
    const lead = this.leadAt(b); if (lead) { const c = this.color(secFam(lead)), [sx, sy] = center(lead); x.save(); x.setLineDash([4, 12]); x.strokeStyle = c; x.lineWidth = 5; x.globalAlpha = .75; const sy2 = sy + (lead === 'choir' ? -6 : 60); x.stroke(P2(`M${sx},${sy2} Q${(sx + 690) / 2},${Math.min(sy, 380) - 30} 690,366`)); x.restore(); }
  }
  leadAt(b) { let l = null; for (const e of this.ev) if (e.sec && !e.second && e.b + e.dur - b > -.8 && e.b - b < 6) { l = e.sec; break; } return l; }

  /* ---- layout C: halo. Shrinking rings where a conductor's hands would go ---- */
  halo(x, b) {
    x.save(); x.fillStyle = 'rgba(16,6,8,.34)'; x.beginPath(); x.ellipse(520, 590, 330, 262, 0, 0, TAU); x.fill(); x.restore(); this.pattern(x, b); for (const [f, v] of Object.entries(FAMILY)) { const d = DIRS[v.dir]; this.ring(x, 520 + d[0] * 250, 590 + d[1] * 190, 56, this.color(f), b); } this.ring(x, 520, 590, 74, '#ffe7b0', b);
    for (const e of [...this.ev].reverse()) { const L = e.hand === 'left' ? 3.2 : 2.4, u = (e.b - b) / L, z = e.b + e.dur - b, [X, Y] = this.targetOf(e); if ((e.g && !e.dur) || u > 1 || z < -.05) continue; const c = e.sec ? this.color(e.fam) : '#ffe2a0', R = e.hand === 'left' ? (e.kind === 'cue' ? 56 : 74) : 48;
      if (e.dur && u <= 0) { const q = clamp(-(e.b - b) / e.dur); x.lineWidth = 18; x.strokeStyle = '#120608'; x.stroke(circle(X, Y, R + 22)); x.strokeStyle = c; x.lineWidth = 12; x.beginPath(); x.arc(X, Y, R + 22, -Math.PI / 2, -Math.PI / 2 + TAU * q); x.stroke(); this.note(x, e, X, Y, .9 + (e.kind === 'swell' ? q * .5 : 0)); }
      else if (!e.g) { x.globalAlpha = clamp((1 - u) * 3); x.lineWidth = 13; x.strokeStyle = '#120608aa'; x.stroke(circle(X, Y, R + Math.max(0, u) * 130)); x.lineWidth = 7; x.strokeStyle = c; x.stroke(circle(X, Y, R + Math.max(0, u) * 130)); x.globalAlpha = 1; this.note(x, e, X, Y, .55 + .35 * (1 - u), clamp((1 - u) * 2)); } }
  }

  /* ---- the notes themselves ---- */
  slab(x, p, c, on) { x.save(); const o = x.globalAlpha; x.lineJoin = 'round'; x.strokeStyle = '#120608'; x.lineWidth = 9; x.stroke(p); x.fillStyle = c; x.globalAlpha = o * (on ? .95 : .62); x.fill(p); x.globalAlpha = o; x.strokeStyle = on ? '#fff' : mix(c, '#ffffff', .6); x.lineWidth = on ? 5 : 3; x.stroke(p); x.restore(); }
  note(x, e, X, Y, s, a = 1) { drawNote(x, this.T, e, X, Y, s, a, this.safe); }
  burst(x, f, u) {
    if (u < 0 || u > 1.7) return; const [X, Y] = f.at, [word, col] = GRADE[f.g], m = f.g === 'miss', k = clamp(u / 1.2); x.save(); const c = m ? '#8d7a78' : f.e.sec ? this.color(f.e.fam) : '#ffd35a';
    if (!m) { x.globalCompositeOperation = 'lighter'; const r = 60 + 90 * Math.min(1, u * 2), g = x.createRadialGradient(X, Y, 4, X, Y, r); g.addColorStop(0, c + 'dd'); g.addColorStop(1, c + '00'); x.globalAlpha = (1 - k) * (f.g === 'good' ? .4 : .9); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); x.globalCompositeOperation = 'source-over'; if (!this.calm) { const n = f.g === 'perfect' ? 12 : f.g === 'great' ? 7 : 0; for (let i = 0; i < n; i++) { const an = i / n * TAU + f.b, q = 40 + 110 * (1 - (1 - k) ** 2); star(x, X + Math.cos(an) * q, Y + Math.sin(an) * q * .8, 12 * (1 - k), '#fff3c4'); } } x.globalAlpha = 1 - k; x.lineWidth = 7 * (1 - k) + 1; x.strokeStyle = '#fff'; x.stroke(circle(X, Y, 52 + 70 * k)); }
    else { x.globalAlpha = 1 - k; drawNote(x, { ...this.T }, { ...f.e, dull: 1 }, X, Y + 90 * k * k, .8, 1 - k, this.safe); }
    x.globalAlpha = clamp((1.5 - u) * 3); x.textAlign = 'center'; const right = f.e.hand === 'right', tx = right ? 1400 : 520, ty = this.layout === 'highway' ? 782 : right ? 604 : this.layout === 'fan' ? 792 : 742; const o = this.fx.filter(q => (q.e.hand === 'right') === right); if (o[o.length - 1] === f) words(x, word, tx, ty - 10 * k, m ? 36 : 48, col); x.restore();
  }

  /* ---- score, combo, meter. Black lacquer and gold trim ---- */
  board(x, b) {
    plate(x, 44, 34, 300, 168, 26); text(x, 'Score', 74, 80, 30, '#f3e3c2', 700); text(x, this.score.toLocaleString('en-US'), 74, 126, 46, '#fff', 800); x.strokeStyle = '#d7a64a88'; x.lineWidth = 2; x.stroke(P2('M66,142 H322')); text(x, 'Combo ' + this.combo, 74, 180, 30, '#f3e3c2', 700); const m = Math.min(4, 1 + Math.floor(this.combo / 10)); x.textAlign = 'right'; words(x, 'x' + m, 304, 184, 44, '#ffc23d', 'right');
    plate(x, 1576, 34, 300, 118, 26); text(x, 'Ensemble', 1606, 80, 30, '#f3e3c2', 700); text(x, Math.round(this.meter) + '%', 1846, 80, 30, '#fff', 800, 'right'); x.fillStyle = '#ffffff24'; x.fill(rect(1606, 100, 240, 20, 10)); x.fillStyle = this.meter > 55 ? '#5fd47c' : this.meter > 30 ? '#ffc23d' : '#ff6a3d'; x.fill(rect(1606, 100, 240 * this.meter / 100, 20, 10));
    const l = this.leadAt(b), n = [...this.alert].find(s => s !== l && !this.lit.has(s)); if (l) { const c = this.color(secFam(l)), t = SECNAME[l], w = 150 + t.length * 21; plate(x, 960 - w / 2, 26, w, 84, 24, c); icon(x, this.T, secInst(l), 960 - w / 2 + 56, 68, 64); text(x, t, 960 - w / 2 + 104, 82, 40, '#fff', 800); if (n) { const q = 'Next: ' + SECNAME[n], v = 40 + q.length * 14.5; x.fillStyle = '#120608d0'; x.fill(rect(960 - v / 2, 116, v, 42, 12)); text(x, q, 960, 147, 29, mix(this.color(secFam(n)), '#ffffff', .35), 700, 'center'); } }
  }
}
import { SEATS as SEATS_ } from './art.js';
const star = (x, X, Y, r, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? r * .3 : r; x[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * q, Y + Math.sin(a) * q); } x.fill(); };
export const text = (x, s, X, Y, z, c, w = 700, al = 'left') => { x.font = `${w} ${z}px "Alegreya Sans",sans-serif`; x.textAlign = al; x.fillStyle = c; x.fillText(s, X, Y); };
export const words = (x, s, X, Y, z, c, al = 'center') => { x.font = `400 ${z}px "Yeseva One",serif`; x.textAlign = al; x.lineJoin = 'round'; x.strokeStyle = '#1a0a08'; x.lineWidth = z * .22; x.strokeText(s, X, Y); x.fillStyle = c; x.fillText(s, X, Y); };
export const plate = (x, X, Y, w, h, cut, trim = '#d7a64a') => { const p = P2(`M${X},${Y + 14} Q${X},${Y} ${X + 14},${Y} H${X + w - cut} L${X + w},${Y + cut} V${Y + h - 14} Q${X + w},${Y + h} ${X + w - 14},${Y + h} H${X + cut} L${X},${Y + h - cut}Z`); x.fillStyle = 'rgba(18,9,8,.88)'; x.fill(p); x.lineWidth = 3; x.strokeStyle = trim; x.stroke(p); };
const SHAPE = { diamond: P2('M0,-58 L58,0 L0,58 L-58,0Z'), circle: circle(0, 0, 50), hex: P2('M-50,-28 L0,-56 L50,-28 L50,28 L0,56 L-50,28Z'), shield: P2('M-50,-46 H50 V4 Q42,42 0,58 Q-42,42 -50,4Z'), square: rect(-48, -48, 96, 96, 14) };
const ARROW = P2('M0,58 L54,4 L24,4 L24,-46 L-24,-46 L-24,4 L-54,4Z');
/** One note. Shape and picture say who plays, so color is never the only clue. */
export function drawNote(x, T, e, X, Y, s, a = 1, safe = false) {
  x.save(); x.globalAlpha *= a; x.translate(X, Y); x.scale(s, s); x.lineJoin = 'round'; const dull = e.dull;
  if (e.kind === 'beat') { const d = DIRS[e.dir], r = Math.atan2(d[1], d[0]) - Math.PI / 2; x.rotate(r); x.scale(.92, .92); if (e.accent) { x.scale(1.2, 1.2); } x.strokeStyle = '#1a0a08'; x.lineWidth = 15; x.stroke(ARROW); const g = x.createLinearGradient(0, -46, 0, 58); g.addColorStop(0, dull ? '#7d706a' : e.accent ? '#ff9d3d' : '#e8a62a'); g.addColorStop(1, dull ? '#a39791' : '#fff0b4'); x.fillStyle = g; x.fill(ARROW); x.strokeStyle = dull ? '#c9beb8' : '#fffbe8'; x.lineWidth = 4; x.stroke(ARROW); x.rotate(-r); x.font = '800 44px "Alegreya Sans"'; x.textAlign = 'center'; x.fillStyle = '#3a1608'; x.fillText(e.n, -d[0] * 2, 14 - d[1] * 2); x.restore(); return; }
  const f = FAMILY[e.fam], c = dull ? '#8d8280' : safe ? f.safe : f.color, p = SHAPE[f.shape];
  if (e.kind === 'cue') { const d = DIRS[f.dir], r = Math.atan2(d[1], d[0]); x.save(); x.rotate(r); const q = P2('M58,-34 L104,0 L58,34Z'); x.strokeStyle = '#1a0a08'; x.lineWidth = 13; x.stroke(q); x.fillStyle = '#fff'; x.fill(q); x.restore(); x.scale(1.16, 1.16); }
  x.strokeStyle = '#1a0a08'; x.lineWidth = 15; x.stroke(p); const g = x.createLinearGradient(0, -56, 0, 58); g.addColorStop(0, mix(c, '#ffffff', .3)); g.addColorStop(1, mix(c, f.dark, .25)); x.fillStyle = g; x.fill(p); x.strokeStyle = '#fffbe8'; x.lineWidth = e.kind === 'cue' ? 7 : 4; x.stroke(p);
  if (e.kind === 'cutoff') { x.strokeStyle = '#1a0a08'; x.lineWidth = 22; const q = P2('M-20,30 L2,-32 M6,30 L28,-32'); x.stroke(q); x.strokeStyle = '#fff'; x.lineWidth = 11; x.stroke(q); }
  else if (e.kind === 'swell') { const q = P2('M30,-26 L-30,0 L30,26'); x.rotate(-Math.PI / 2); x.lineCap = 'round'; x.strokeStyle = '#1a0a08'; x.lineWidth = 19; x.stroke(q); x.strokeStyle = '#fff'; x.lineWidth = 9; x.stroke(q); }
  else if (e.kind === 'sustain') { const q = P2('M-30,12 A30,30 0 0 1 30,12'); x.lineCap = 'round'; x.strokeStyle = '#1a0a08'; x.lineWidth = 19; x.stroke(q); x.strokeStyle = '#fff'; x.lineWidth = 9; x.stroke(q); x.fillStyle = '#1a0a08'; x.fill(circle(0, 10, 11)); x.fillStyle = '#fff'; x.fill(circle(0, 10, 7)); }
  else if (e.kind === 'follow') { const q = P2('M-32,10 C-16,-34 6,34 32,-12'); x.lineCap = 'round'; x.strokeStyle = '#1a0a08'; x.lineWidth = 19; x.stroke(q); x.strokeStyle = '#fff'; x.lineWidth = 9; x.stroke(q); }
  else { x.fillStyle = '#ffffff55'; x.fill(circle(0, 0, 38)); icon(x, T, secInst(e.sec), 0, 0, 76); }
  x.restore();
}
