// Draws the flow: one lane for each hand. A lane's near end is where the hand is now, its far end is where the music is taking it.
import { path, W, H, TAU, arms, tip, icon, center, secFam, secInst, SECNAME, ME, mix, rect } from './art.js'; import { C } from '../core/config.js'; import { ROOM, laneAt } from '../chart/flow.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), P2 = path, HANDS = ['left', 'right'], D = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] };
/** Sizes. A little more of the stage than fits, so the view can turn. */
export function flowPlan(w, h, big, base) {
  if (!big) return { ...base, half: 190, hit: 772, far: 372, deep: 2.3, n: 1.15, move: 330, st: [1.13, (W - W * 1.13) / 2, -34], wide: 1.13, z: .92, wrist: 945 };
  const { VW, VH } = base; if (w >= h) { const s = Math.max(VW / W, VH / H) * 1.1, half = Math.min(300, VW * .19); return { ...base, half, hit: VH * .8, far: VH * .43, deep: 1.7, n: 1.75, move: clamp(VW / 2 - half * 2 - 40, 60, 360), st: [s, (VW - W * s) / 2, (VH - H * s) * .4], z: .94, wrist: VH * .955, lx: base.lx }; }
  const s = .72; return { ...base, half: 218, hit: VH * .815, far: VH * .45, deep: 1.5, n: 1.7, move: 92, st: [s, (VW - W * s) / 2, 120], z: .86, wrist: VH * .925 };
}
export const sideOf = h => (h === 'right') !== !!ME.left ? 1 : -1;
/** Where a hand's lane is at song time t: a blend of two sections while it travels. */
function place(v, g, h, t, o = {}) { const K = g.lanes[h]; if (K.go === undefined) { K.go = 1; K.forEach((k, i) => k.go = i ? Math.max(.4, Math.min(v.go(g, k.t), k.t - K[i - 1].t - .02)) : 0); } let a = 0, z = K.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (K[m].t - K[m].go <= t) a = m; else z = m - 1; } const k = K[a], p = K[a - 1], q = p ? clamp((t - k.t + k.go) / (k.go * .96)) : 1; o.a = (p || k).sec; o.b = k.sec; o.q = ease(q); o.raw = q; return o; }
const bender = (v, N) => { const A = new Float64Array(N + 4), P = Array.from(A, () => ({})); return { A, P, x: (u, k) => { const z = clamp(u * N + 3, 0, N + 3), i = Math.min(N + 2, Math.floor(z)); return A[i] + (A[i + 1] - A[i]) * (z - i) + k * v.L.half * v.roadS(u); }, at: u => P[clamp(Math.round(u * N) + 3, 0, N + 3)] }; };
export const flow = {
  /** How long a move takes: about a beat and a half. */
  go(g, t) { return Math.max(.85, Math.min(1.25, g.beatLen(t) * 2)); },
  near(sec, s) { const L = this.L; return L.VW / 2 + (ROOM[sec] - .5) * 2 * L.move + s * (L.half + 5); },
  away(sec, s) { const L = this.L, w = L.half / (1 + L.deep), X = this.spot(center(sec))[0]; return clamp(X, w * 2 + 6, L.VW - w * 2 - 6) + s * (w + 3); },
  /** The near end of a hand's lane right now. */
  handX(g, h, t) { const p = place(this, g, h, t), s = sideOf(h); return this.near(p.a, s) + (this.near(p.b, s) - this.near(p.a, s)) * p.q; },
  turn(g, t, dt) { const L = this.L, room = (Math.min(L.st0[0] * W - L.VW, 500)) / 2, c = this.calm ? 0 : HANDS.reduce((m, h) => m + ROOM[laneAt(g.lanes[h], t + .45)] - .5, 0) / 2; this.look0 = (this.look0 ?? 0) + (c - (this.look0 ?? 0)) * Math.min(1, dt * 2.6); L.st = [L.st0[0], L.st0[1] - clamp(this.look0 * 2.3, -1, 1) * room * .96, L.st0[2]]; },
  /** x for a spot on the lane. u: 0 at the line, 1 far away. k: -1 to 1 across. */
  bend(g, h, t, LEAD) {
    const N = 40, s = sideOf(h), G = this.L, B = (this.bends ??= {})[h] ??= bender(this, N), wide = 1 - 1 / (1 + G.deep); // the same memory every picture: throwaway memory is what makes hitches
    for (let i = -3; i <= N; i++) { const u = i / N, p = place(this, g, h, t + u * LEAD, B.P[i + 3]), w = (1 - this.roadS(u)) / wide, na = this.near(p.a, s), fa = this.away(p.a, s), same = p.a === p.b, n = same ? na : na + (this.near(p.b, s) - na) * p.q, f = same ? fa : fa + (this.away(p.b, s) - fa) * p.q; B.A[i + 3] = n + (f - n) * w; } return B;
  },
  /** A color fade from y0 to y1, made once and kept until the screen changes size. */
  fade(name, y0, y1, stops) { if (this.fadeFor !== this.L || this.fadeOn !== this.x) { this.fades = {}; this.fadeFor = this.L; this.fadeOn = this.x; } return this.fades[name] ??= stops.reduce((q, [a, c]) => (q.addColorStop(a, c), q), this.x.createLinearGradient(0, y0, 0, y1)); },
  lanesUnder(g, t) {
    const { x, L: G } = this, LEAD = C.approach / this.speed * (g.approach || 1), beats = g.song.beats, Y = u => this.roadY(u), N = 26; this.ways = {}; const b0 = g.beatAt(t), pulse = 1 - (b0 - Math.floor(b0));
    for (const h of HANDS) { const B = this.ways[h] = this.bend(g, h, t, LEAD), U = i => -.07 + 1.07 * i / N; x.beginPath(); for (let i = 0; i <= N; i++) x.lineTo(B.x(U(i), -1), Y(U(i))); for (let i = N; i >= 0; i--) x.lineTo(B.x(U(i), 1), Y(U(i))); x.closePath(); x.fillStyle = this.fade('floor', G.hit + 30, G.hit - G.far, [[0, 'rgba(12,6,14,.9)'], [.72, 'rgba(12,6,14,.76)'], [1, 'rgba(12,6,14,.1)']]); x.fill();
      for (let b = Math.max(0, Math.ceil(b0)); b < beats.length; b++) { const u = (beats[b] - t) / LEAD; if (u > 1) break; if (u < 0) continue; const bar = g.isBar(b); x.strokeStyle = bar ? '#ffffff66' : '#ffffff22'; x.lineWidth = (bar ? 5 : 2.4) * this.roadS(u); x.beginPath(); x.moveTo(B.x(u, -1), Y(u)); x.lineTo(B.x(u, 1), Y(u)); x.stroke(); }
      // the edges wear the color of the section they lead to
      for (let i = 0; i < N; i++) { const u = -.07 + 1.07 * (i + .5) / N, w = B.at(Math.max(0, u)), c = this.color(secFam(w.q > .5 ? w.b : w.a)); x.strokeStyle = c; x.lineWidth = 3 + 5 * this.roadS(u); x.globalAlpha = clamp((1.02 - u) * 4); for (const k of [-1, 1]) { x.beginPath(); x.moveTo(B.x(U(i), k), Y(U(i))); x.lineTo(B.x(U(i + 1), k), Y(U(i + 1))); x.stroke(); } } x.globalAlpha = 1; }
    for (const h of HANDS) { const B = this.ways[h], cx = B.x(0, 0), w = B.at(0), c = this.color(secFam(w.q > .5 ? w.b : w.a)), hy = G.hit, half = G.half, on = g.judge.holds[h]; x.save(); x.globalCompositeOperation = 'lighter'; const m = on || (pulse > .75 && !this.calm) ? 'cc' : '88'; x.fillStyle = this.fade(c + m, hy - 55, hy + 55, [[0, c + '00'], [.5, c + m], [1, c + '00']]); x.fillRect(cx - half, hy - 55, half * 2, 110); x.restore(); x.fillStyle = '#120608'; x.fill(rect(cx - half, hy - 9, half * 2, 18, 9)); x.fillStyle = '#fff8e2'; x.fill(rect(cx - half + 5, hy - 5, half * 2 - 10, 10, 5)); }
  },
  slot(e) { return e.kind === 'beat' ? D[e.dir][0] * .52 : e.pair && e.kind !== 'cue' ? -sideOf(e.hand) * .3 : 0; },
  lanesOver(g, t) {
    const { x, L: G } = this, J = g.judge, ev = J.ev, LEAD = C.approach / this.speed * (g.approach || 1), first = Math.max(0, J.next - 14), Y = u => this.roadY(u); let last = first; for (let i = first; i < ev.length; i++) { if (ev[i].t - t > LEAD) break; last = i; }
    for (let i = last; i >= first; i--) { const e = ev[i]; if (!e || (e.g && !e.dur) || (e.g === 'miss')) continue; const u = (e.t - t) / LEAD, z = (e.t + e.dur - t) / LEAD; if (u > 1 || z < -.01) continue; const B = this.ways[e.hand], k = this.slot(e), A = clamp((1 - u) * 5), live = J.holds[e.hand]?.e === e, s = this.roadS(Math.max(0, u)), y = Y(u) - (u > 0 ? 26 * s : 0);
      if (e.dur && !(e.g && !live)) { const n = 16, a = Math.max(0, u), top = Math.min(1, z), l = [], r = []; for (let j = 0; j <= n; j++) { const v = a + (top - a) * j / n, f = (v - u) / (z - u), wd = e.kind === 'swell' ? .1 + .24 * (e.down ? 1 - f : f) : .19; l.push([B.x(v, k - wd), Y(v)]); r.unshift([B.x(v, k + wd), Y(v)]); } const q = new Path2D; [...l, ...r].forEach((o, j) => q[j ? 'lineTo' : 'moveTo'](...o)); q.closePath(); x.globalAlpha = A; this.slab(q, this.color(e.fam), live); x.globalAlpha = 1; }
      // a bar joins the two halves of a two-hand note
      if (e.pair && e.hand === 'left' && (!e.g || live)) { const v = Math.max(0, u), O = this.ways.right, X1 = B.x(v, k), X2 = O.x(v, this.slot({ ...e, hand: 'right' })), q = this.roadS(v) * G.n, yy = live ? Y(0) : y, c = this.color(e.fam); x.globalAlpha = A; x.lineCap = 'round'; x.strokeStyle = '#1a0a08'; x.lineWidth = 40 * q; x.beginPath(); x.moveTo(X1, yy); x.lineTo(X2, yy); x.stroke(); x.strokeStyle = '#fffbe8'; x.lineWidth = 29 * q; x.stroke(); x.strokeStyle = mix(c, '#ffffff', .15); x.lineWidth = 20 * q; x.stroke(); x.globalAlpha = 1; }
      if (live) this.note(e, B.x(0, k), Y(0), .92 * G.n); else if (!e.g && u > -.09) this.note(e, B.x(u, k), y, this.roadS(u) * G.n, u < 0 ? clamp(1 + u * 9) : A); }
  },
  flowTarget(e, t, g) { return [this.handX(g, e.hand, t) + this.slot(e) * this.L.half, this.L.hit]; },
  /** Two whole forearms. Each hand rides at the foot of its own lane. */
  flowHands(g, t, dt, now) {
    const { x, L: G } = this, z = G.z, A = this.arm ??= { left: { x: 0, y: 0, o: .4 }, right: { x: 0, y: 0, o: .4 } }, K = Math.min(1, dt * 20), at = {}, big = g.judge.holds.left?.e.pair && g.judge.holds.right?.e.pair;
    for (const h of HANDS) { const M = g.moves[h], P = g.moves[h === 'right' ? 'posR' : 'posL'], hold = g.judge.holds[h]?.e, p = place(this, g, h, t), s = sideOf(h); let dx = 0, dy = 0, o = .45; if (M) { const q = Math.exp(-(now - M.at) * 4), d = D[M.dir] || [0, -.35]; dx = d[0] * 88 * q; dy = d[1] * 66 * q; } if (P && !hold) { dx += P[0] * 60; dy += P[1] * 50; } if (hold) { const q = clamp((t - hold.t) / hold.dur), up = hold.kind === 'swell' ? (hold.down ? 1 - q : q) : .75; dx = big ? s * 30 : 0; dy = -40 - 62 * up; o = .6 + .4 * up; } if (p.raw > 0 && p.raw < 1) { dy -= Math.sin(p.raw * Math.PI) * 62; o = .8; } if (t < g.breath) dy = -74;
      const a = A[h]; a.x += (dx - a.x) * K; a.y += (dy - a.y) * K; a.o += (o - a.o) * K; const px = this.handX(g, h, t) + s * G.half * .3 + a.x * G.z, py = G.wrist + a.y * G.z; at[h] = { x: (px - G.VW / 2) / z + W / 2, y: (py - G.VH) / z + H }; }
    x.save(); x.translate(G.VW / 2, G.VH); x.scale(z, z); x.translate(-W / 2, -H); const tr = A.right.x * .0018 * (ME.left ? -1 : 1), q = ME.left ? tip({ x: W - at.right.x, y: at.right.y }, tr) : tip(at.right, tr); if (ME.left) q[0] = W - q[0]; while (this.trail.length && now - this.trail[0][2] >= .5) this.trail.shift(); this.trail.push([...q, now]);
    if (!this.calm) { x.save(); x.globalCompositeOperation = 'lighter'; x.strokeStyle = ME.glow; for (let k = 1; k < this.trail.length; k++) { const [X, Y, B] = this.trail[k], o = this.trail[k - 1], s = 1 - (now - B) / .5; x.globalAlpha = s * .5; x.lineWidth = 2 + 9 * s; x.beginPath(); x.moveTo(o[0], o[1]); x.lineTo(X, Y); x.stroke(); } x.restore(); }
    arms(x, this.T, { ...at, open: clamp(A.left.o), tiltL: A.left.x * .002 * (ME.left ? -1 : 1), tiltR: tr, reach: 330 }); x.restore();
  },
  /** Which section each hand is with, written on the lane. */
  tags(g, t) { const { x, L: G } = this, z = G.n > 1.3 ? 1.35 : 1, l = laneAt(g.lanes.left, t), r = laneAt(g.lanes.right, t), draw = (sec, cx) => { const s = SECNAME[sec], w = (s.length * 17 + 66) * z, c = this.color(secFam(sec)), y = G.hit + 40 * z; x.fillStyle = '#120608dd'; x.fill(rect(cx - w / 2, y - 24 * z, w, 48 * z, 14)); x.strokeStyle = c; x.lineWidth = 3; x.stroke(rect(cx - w / 2, y - 24 * z, w, 48 * z, 14)); icon(x, this.T, secInst(sec), cx - w / 2 + 28 * z, y, 38 * z); x.font = `800 ${29 * z}px "Alegreya Sans",sans-serif`; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(s, cx - w / 2 + 52 * z, y + 10 * z); }; const a = this.handX(g, 'left', t), b = this.handX(g, 'right', t); if (l === r && Math.abs(a - b) < G.half * 2.4) draw(l, (a + b) / 2); else { draw(l, a); draw(r, b); } },
};
