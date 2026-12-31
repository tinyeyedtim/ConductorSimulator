// Draws the hall, the musicians, the instruments and the conductor's arms. Everything is drawn by code, in three looks.
export const W = 1920, H = 1080, TAU = Math.PI * 2;
export const FAMILY = {
  high: { name: 'High strings', color: '#ffc02e', safe: '#f0e442', dark: '#7a4a00', shape: 'diamond', dir: 'left' },
  wood: { name: 'Woodwinds', color: '#4fc46a', safe: '#00b48a', dark: '#0d4a26', shape: 'circle', dir: 'upleft' },
  choir: { name: 'Choir and percussion', color: '#b583ff', safe: '#e08bc0', dark: '#3f1d78', shape: 'hex', dir: 'up' },
  brass: { name: 'Brass', color: '#ff6a3d', safe: '#e8630a', dark: '#7a1d08', shape: 'shield', dir: 'upright' },
  low: { name: 'Low strings', color: '#4aa8ff', safe: '#56b4e9', dark: '#0b3a75', shape: 'square', dir: 'right' },
  color: { name: 'Harp and piano', color: '#efe9ff', safe: '#ffffff', dark: '#4a4466', shape: 'circle', dir: 'left' },
};
export const LOOKS = {
  ink: { id: 'ink', name: 'Ink and Brass', ink: '#17100d', lw: 3.4, mode: 'cel', shade: 'rgba(30,8,20,.36)', lite: 'rgba(255,236,190,.0)', tux: '#2b2633', shirt: '#fff6e2', wood: '#c4602a', brass: '#f2b632', steel: '#dfe4ea', stand: '#2a2228', paper: '#fff3d6', dim: 'rgba(38,12,22,.42)', gown: '#8f2036' },
  gold: { id: 'gold', name: 'Golden Hall', ink: '#4a2210', lw: 1, mode: 'soft', shade: 'rgba(45,14,4,.34)', lite: 'rgba(255,214,140,.5)', tux: '#1f1715', shirt: '#fbeedb', wood: '#a94e1c', brass: '#e3a63c', steel: '#d8cfc2', stand: '#17110f', paper: '#f7e2bb', dim: 'rgba(28,12,5,.46)', gown: '#5d1720' },
  night: { id: 'night', name: 'Midnight Stage', ink: '#070618', lw: 2, mode: 'rim', shade: 'rgba(6,5,40,.5)', lite: '#59d5ff', tux: '#171740', shirt: '#c9d6ff', wood: '#8c3350', brass: '#e59a4a', steel: '#a9c4ea', stand: '#0d0c2a', paper: '#cfe2ff', dim: 'rgba(5,4,34,.55)', gown: '#54195e' },
};
/** The same shapes come by in every picture, so they are kept. */
const PATHS = new Map; export const path = d => { let p = PATHS.get(d); if (!p) { if (PATHS.size > 400) PATHS.clear(); PATHS.set(d, p = new Path2D(d)); } return p; };
const P2 = path, M = () => new DOMMatrix();
export const mix = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), p = h(a), q = h(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const circle = (x, y, r, r2 = r, a = 0) => { const p = new Path2D(); p.ellipse(x, y, r, r2, a, 0, TAU); return p; };
export const rect = (x, y, w, h, r = 0) => { const p = new Path2D(); r ? p.roundRect(x, y, w, h, r) : p.rect(x, y, w, h); return p; };
export const poly = (...n) => { const p = new Path2D(); for (let i = 0; i < n.length; i += 2) p[i ? 'lineTo' : 'moveTo'](n[i], n[i + 1]); p.closePath(); return p; };

/** One brush for every look: fill, shade in the look's own way, then the ink line. */
export class Pen {
  constructor(x, T) { this.x = x; this.T = T; }
  edge(p, dx, dy, color) { const { x } = this, q = new Path2D(); q.rect(-4000, -4000, 8000, 8000); q.addPath(p, M().translate(dx, dy)); x.save(); x.clip(p); x.fillStyle = color; x.fill(q, 'evenodd'); x.restore(); }
  fill(p, color, { d = 6, w, flat, line = true } = {}) {
    const { x, T } = this; if (T.mode === 'rim' && color[0] === '#' && color.length === 7) color = mix(color, '#141250', .24);
    x.fillStyle = color; x.fill(p);
    if (!flat) {
      if (T.mode === 'cel') this.edge(p, -d, -d, T.shade);
      else if (T.mode === 'soft') { this.edge(p, -d * .55, -d * .55, T.shade); this.edge(p, -d * 1.3, -d * 1.3, 'rgba(45,14,4,.2)'); this.edge(p, d * .3, d * .34, T.lite); }
      else { this.edge(p, -d * 1.2, -d * .7, T.shade); this.edge(p, -d * .32, d * .3, T.lite); }
    }
    if (line && (w ?? T.lw)) this.line(p, w);
  }
  line(p, w, c) { const { x, T } = this; x.strokeStyle = c || T.ink; x.lineWidth = w ?? T.lw; x.lineJoin = x.lineCap = 'round'; x.stroke(p); }
  /** A round-ended limb through points, with its ink edge. */
  limb(pts, w, color, o = {}) { const { x, T } = this, p = new Path2D(); pts.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...q)); x.lineJoin = x.lineCap = 'round'; if (T.mode === 'rim' && color.length === 7) color = mix(color, '#141250', .24); if (!o.noInk) { x.strokeStyle = T.ink; x.lineWidth = w + T.lw * 2; x.stroke(p); } x.strokeStyle = color; x.lineWidth = w; x.stroke(p); if (T.mode === 'rim' && !o.noInk) { x.save(); x.translate(w * .3, -w * .24); x.strokeStyle = T.lite; x.lineWidth = Math.max(1.2, w * .12); x.stroke(p); x.restore(); } }
  at(tx, ty, rot, sc, f) { const { x } = this; x.save(); x.translate(tx, ty); if (rot) x.rotate(rot); if (sc !== 1) x.scale(sc, sc); f(); x.restore(); }
}

/* ---------- instruments. Each starts at the mouth or chin (0,0) and points along +x ---------- */
function fiddle(p, big = 1) { // about 150 long
  const T = p.T; p.fill(P2('M0,-17 C10,-31 34,-29 42,-17 C46,-10 52,-10 57,-14 C68,-22 80,-15 80,0 C80,15 68,22 57,14 C52,10 46,10 42,17 C34,29 10,31 0,17 C-7,8 -7,-8 0,-17Z'), T.wood, { d: 6 });
  p.line(P2('M34,-13 q6,3 3,8 M34,13 q6,-3 3,-8'), 2);
  p.fill(poly(40, -4, 128, -3, 128, 3, 40, 4), '#2a1a18', { flat: 1, w: 1.4 }); p.line(P2('M22,-3 L128,-1.5 M22,3 L128,1.5'), .9, '#fff3');
  p.fill(circle(134, 0, 7, 5.5), mix(T.wood, '#000000', .25), { flat: 1 }); p.line(P2('M124,-9 L128,-3 M130,9 L127,3'), 2.6); if (big > 1) p.line(P2('M0,0 L-20,0'), 3, T.steel);
}
const tube = (p, x0, x1, r, color) => p.fill(rect(x0, -r, x1 - x0, r * 2, r * .6), color, { d: r * .7 });
const keys = (p, a, z, n, r = 3) => { for (let i = 0; i < n; i++) p.fill(circle(a + (z - a) * i / (n - 1), -1, r), p.T.steel, { flat: 1, w: 1.4 }); };
export const INST = {
  violin: fiddle, viola: fiddle, cello: p => fiddle(p, 2), bass: p => fiddle(p, 2),
  flute: p => { tube(p, -16, 122, 5.5, p.T.steel); keys(p, 40, 108, 7, 3.4); p.fill(circle(2, -2, 7, 4.5), p.T.steel, { flat: 1, w: 1.6 }); },
  oboe: p => { p.line(P2('M-4,0 L10,0'), 3.2, '#d8b070'); tube(p, 8, 96, 6, '#2b2230'); p.fill(poly(92, -6, 108, -11, 108, 11, 92, 6), '#2b2230', { d: 3 }); keys(p, 28, 84, 6, 3.4); },
  clarinet: p => { tube(p, -2, 16, 5, '#15101a'); tube(p, 14, 104, 7, '#241c2a'); p.fill(poly(102, -7, 124, -17, 124, 17, 102, 7), '#241c2a', { d: 4 }); keys(p, 30, 94, 6, 3.8); },
  bassoon: p => { p.line(P2('M0,0 Q18,-16 34,-8'), 4, p.T.steel); p.at(34, 0, -1.25, 1, () => { tube(p, -86, 112, 9, '#8c2f1e'); tube(p, -86, -70, 11, p.T.brass); tube(p, 100, 118, 10, '#fff1d2'); keys(p, -40, 70, 6, 4); }); },
  trumpet: p => { const b = p.T.brass; p.fill(rect(24, -4, 42, 26, 12), 'rgba(0,0,0,0)', { flat: 1, w: 11 }); p.line(rect(24, -4, 42, 26, 12), 6, b); tube(p, -4, 78, 4.6, b); p.fill(P2('M74,-5 C92,-6 100,-14 108,-23 L112,-23 L112,23 L108,23 C100,14 92,6 74,5Z'), b, { d: 5 }); for (const i of [34, 44, 54]) { p.fill(rect(i - 4, -14, 8, 34, 2), b, { d: 2, w: 1.8 }); p.fill(rect(i - 3, -20, 6, 5, 2), '#fff3d6', { flat: 1, w: 1.4 }); } },
  trombone: (p, t = 0) => { const b = p.T.brass, s = 128 + t * 26; p.line(P2(`M-4,0 L${s},0 Q${s + 12},7 ${s},14 L20,14`), 9.5); p.line(P2(`M-4,0 L${s},0 Q${s + 12},7 ${s},14 L20,14`), 4.6, b); tube(p, -34, 86, 4.4, b); p.at(0, -13, 0, 1, () => { tube(p, -34, 84, 4.6, b); p.fill(P2('M80,-5 C102,-6 112,-18 120,-28 L124,-28 L124,28 L120,28 C112,18 102,6 80,5Z'), b, { d: 6 }); }); },
  horn: p => { const b = p.T.brass; p.line(circle(44, 6, 25), 14); p.line(circle(44, 6, 25), 8, b); p.line(circle(44, 6, 12), 8); p.line(circle(44, 6, 12), 4, b); p.line(P2('M0,0 Q16,-8 24,-10'), 8); p.line(P2('M0,0 Q16,-8 24,-10'), 4, b); p.fill(P2('M52,26 C70,24 74,40 66,64 L112,34 C92,34 82,18 66,8Z'), b, { d: 6 }); p.fill(circle(90, 50, 29, 13, -.58), mix(b, '#7a3a00', .45), { flat: 1 }); },
  tuba: p => { const b = p.T.brass; p.fill(rect(-28, -20, 62, 100, 28), b, { d: 9 }); p.line(rect(-15, -4, 36, 70, 17), 5); p.line(rect(-15, -4, 36, 70, 17), 2.4, mix(b, '#ffffff', .4)); p.fill(P2('M-26,-6 C-24,-50 -38,-66 -56,-84 L38,-84 C20,-66 8,-50 8,-10Z'), b, { d: 9 }); p.fill(circle(-9, -84, 48, 15), mix(b, '#5a2a00', .5), { flat: 1 }); for (const i of [0, 1, 2]) p.fill(rect(38, 6 + i * 15, 14, 9, 3), p.T.steel, { flat: 1, w: 1.8 }); },
  harp: p => { const b = p.T.brass; p.line(P2('M-46,96 L-58,-92 M-40,-84 L46,40 M-28,-94 L44,20 M-34,88 L-34,-86 M-22,88 L-22,-84 M-10,88 L-10,-78 M2,86 L2,-66 M14,82 L14,-50'), 1.4, '#fff3d6'); p.fill(P2('M-64,100 L-68,-96 Q-62,-116 -52,-100 Q-20,-120 10,-92 Q34,-74 58,-72 L62,-60 Q28,-58 0,-80 Q-24,-98 -54,-86 L-52,100Z'), b, { d: 5 }); p.fill(poly(-52, 90, 48, -62, 60, -60, 2, 100, -52, 100), mix(b, '#a94e1c', .4), { d: 5 }); p.fill(rect(-76, 96, 86, 14, 5), b, { d: 4 }); },
  timpani: p => { p.fill(P2('M-46,-14 C-46,34 -22,46 0,46 C22,46 46,34 46,-14Z'), mix(p.T.brass, '#a83a10', .55), { d: 10 }); p.fill(circle(0, -14, 47, 14), '#fff0d4', { d: 4 }); p.line(P2('M-34,34 L-42,62 M34,34 L42,62 M0,46 L0,62'), 5); },
  cymbals: p => { p.at(-15, 0, -.2, 1, () => p.fill(circle(0, 0, 13, 42), p.T.brass, { d: 5 })); p.at(15, 0, .2, 1, () => p.fill(circle(0, 0, 13, 42), p.T.brass, { d: 5 })); },
  sax: p => { const b = p.T.brass; p.line(P2('M0,0 Q14,-10 26,-4'), 7); p.line(P2('M0,0 Q14,-10 26,-4'), 3.4, b); p.fill(P2('M20,-8 L34,-10 L52,78 Q54,96 68,92 Q80,86 74,40 L70,14 L104,8 Q92,34 94,64 Q98,118 62,118 Q36,116 32,84Z'), b, { d: 6 }); p.fill(circle(87, 11, 18, 6, -.15), mix(b, '#5a2a00', .5), { flat: 1 }); for (let i = 0; i < 5; i++) p.fill(circle(34 + i * 3.6, 14 + i * 14, 4), '#fff1d2', { flat: 1, w: 1.5 }); },
  guitar: p => { p.fill(P2('M-58,0 C-60,-42 -14,-44 -4,-24 C4,-34 40,-34 40,0 C40,34 4,34 -4,24 C-14,44 -60,42 -58,0Z'), p.T.wood, { d: 8 }); p.fill(circle(2, 0, 11), '#2a1210', { flat: 1 }); p.fill(poly(12, -5, 128, -4, 128, 4, 12, 5), '#3a2018', { flat: 1 }); p.fill(rect(126, -9, 26, 18, 3), '#3a2018', { flat: 1 }); p.line(P2('M-34,-2 H128 M-34,2 H128'), 1, '#fff6'); p.fill(rect(-38, -11, 6, 22), '#2a1210', { flat: 1 }); },
  kit: p => { const b = p.T.brass; p.line(P2('M-78,46 L-70,-52 M78,46 L72,-60'), 4); p.fill(circle(-70, -54, 34, 8, .14), b, { d: 3 }); p.fill(circle(72, -62, 38, 8, -.16), b, { d: 3 }); p.fill(rect(-66, -8, 46, 26, 4), '#b3303c', { d: 5 }); p.fill(circle(-43, -8, 23, 6), '#fff0d4', { flat: 1 }); p.fill(rect(-26, -40, 40, 26, 5), '#b3303c', { d: 5 }); p.fill(circle(-6, -40, 20, 6), '#fff0d4', { flat: 1 }); p.fill(circle(12, 18, 42), '#b3303c', { d: 7 }); p.fill(circle(12, 18, 33), '#fff0d4', { d: 5 }); },
  piano: p => { p.fill(P2('M-70,-40 C-60,-84 -6,-60 10,-86 C30,-104 74,-90 74,-40Z'), '#1c1417', { d: 7 }); p.fill(rect(-78, -42, 156, 30, 5), '#2a1d20', { d: 6 }); p.fill(rect(-70, -14, 140, 13, 2), '#fff6e2', { flat: 1 }); for (let i = 0; i < 13; i++) if (![2, 6, 9].includes(i)) p.fill(rect(-64 + i * 10, -14, 5, 8), '#17100f', { flat: 1, line: false }); p.line(P2('M-62,0 V48 M62,0 V48'), 8); },
  choir: p => { p.fill(P2('M-34,46 C-34,8 -16,0 0,0 C16,0 34,8 34,46Z'), '#7a3fd0', { d: 6 }); p.fill(circle(0, -20, 22, 24), '#f0b98c', { d: 5 }); p.fill(P2('M-23,-22 C-24,-52 24,-52 23,-22 C12,-34 -10,-34 -23,-22Z'), '#3a1c18', { d: 3 }); p.fill(circle(0, -9, 6, 8), '#5a1020', { flat: 1 }); p.line(P2('M-12,-22 h6 M6,-22 h6'), 3); },
};
const ICON = { violin: [-50, 24, -.5, .75], viola: [-50, 24, -.5, .75], cello: [-6, 60, -1.45, .82], bass: [-6, 62, -1.45, .86], flute: [-46, 26, -.5, .86], oboe: [-34, 34, -.75, .9], clarinet: [-38, 38, -.75, .85], bassoon: [-30, 8, 0, .62], trumpet: [-46, 12, -.2, .88], trombone: [-34, 18, -.3, .58], horn: [-46, -16, 0, .88], tuba: [4, 6, 0, .56], harp: [6, 0, 0, .46], timpani: [0, -12, 0, .92], cymbals: [0, 0, 0, 1.05], choir: [0, 6, 0, 1.0], sax: [-44, -46, 0, .84], guitar: [-34, 26, -.6, .72], kit: [0, 6, 0, .62], piano: [0, 16, 0, .66] };
export function icon(x, T, inst, cx, cy, size) { const i = ICON[inst], p = new Pen(x, { ...T, lw: 4, mode: 'cel', shade: 'rgba(30,8,20,.3)' }); p.at(cx, cy, 0, size / 110, () => p.at(i[0], i[1], i[2], i[3], () => INST[inst](p, 0))); }

/* ---------- people. Feet at (0,0), about 300 tall sitting ---------- */
const SKIN = ['#f3c6a0', '#e2a679', '#c07f50', '#8a5433', '#5b3623', '#f7d6bd', '#d39a6a', '#6f4328'], HAIR = ['#241a1c', '#4a2a1c', '#7b4526', '#c98b3c', '#b9b3ad', '#8a2f1c', '#efe3cf', '#2c2230'];
const SKULL = ['M-29,-8 C-31,-40 31,-40 29,-8 C29,16 16,34 0,34 C-16,34 -29,16 -29,-8Z', 'M-27,-6 C-32,-44 32,-44 27,-6 C27,12 25,30 12,36 L-12,36 C-25,30 -27,12 -27,-6Z', 'M-32,-4 C-34,-36 34,-36 32,-4 C34,22 20,32 0,32 C-20,32 -34,22 -32,-4Z', 'M-25,-10 C-27,-44 27,-44 25,-10 C25,12 12,44 0,44 C-12,44 -25,12 -25,-10Z', 'M-30,-12 C-28,-40 28,-40 30,-12 C30,6 30,20 22,30 Q0,40 -22,30 C-30,20 -30,6 -30,-12Z'];
export function person(seed) { const r = rng(seed * 7919 + 13); r(); r(); const f = r() < .48; return { seed, f, skin: SKIN[r() * 8 | 0], hair: HAIR[r() * 8 | 0], skull: r() * 5 | 0, style: f ? 5 + (r() * 6 | 0) : r() * 6 | 0, glasses: r() < .26, beard: !f && r() < .36 ? 1 + (r() * 3 | 0) : 0, nose: r() * 4 | 0, brow: r() * 3 | 0, wide: .92 + r() * .2, tilt: (r() - .5) * .12 }; }
function head(p, o, { mouth = 0, wince = 0, look = 0, busy = 0, up = 0 }) {
  const T = p.T, x = p.x, h = o.hair, S = o.style;
  if (S === 6 || S === 7) p.fill(P2(S === 6 ? 'M-36,-10 C-42,-52 42,-52 36,-10 C40,24 38,44 32,58 L-32,58 C-38,44 -40,24 -36,-10Z' : 'M-37,-10 C-42,-50 42,-50 37,-10 C40,8 36,22 30,30 L-30,30 C-36,22 -40,8 -37,-10Z'), h, { d: 6 });
  if (S === 8) p.fill(circle(0, -12, 47, 45), h, { d: 8 });
  if (S === 9) { p.fill(circle(0, -50, 15), h, { d: 4 }); }
  if (S === 10) p.fill(P2('M20,-30 C56,-34 54,20 40,46 C44,14 34,0 22,-6Z'), h, { d: 5 });
  p.fill(circle(-29, 0, 6, 9), o.skin, { d: 2 }); p.fill(circle(29, 0, 6, 9), o.skin, { d: 2 }); p.fill(P2(SKULL[o.skull]), o.skin, { d: 7 });
  const ex = look * 2.5; // eyes
  if (wince) p.line(P2('M-17,-8 l9,5 l-9,5 M17,-8 l-9,5 l9,5'), 3.2);
  else if (busy && !up) p.line(P2(`M-18,-1 q6,5 12,0 M6,-1 q6,5 12,0`), 3);
  else for (const s of [-12, 12]) { x.fillStyle = '#fff9ec'; x.fill(circle(s, -3, 6.4, 7)); p.line(circle(s, -3, 6.4, 7), 1.8); x.fillStyle = T.ink; x.fill(circle(s + ex, -3 - up * 2, 3.3, 3.9)); }
  const b = wince ? 4 : -up * 5, k = o.brow * 1.2 + 2.8; p.line(P2(wince ? `M-20,${-20 + b} L-6,${-14 + b} M20,${-20 + b} L6,${-14 + b}` : `M-20,${-15 + b} Q-13,${-21 + b} -5,${-17 + b} M20,${-15 + b} Q13,${-21 + b} 5,${-17 + b}`), k, S === 2 ? T.ink : mix(h, '#120808', .4));
  p.line(P2(['M0,-2 q5,9 -2,10', 'M-1,0 q9,8 1,12 q-5,2 -7,-2', 'M-5,11 q5,5 10,0', 'M1,-4 l5,14 h-8'][o.nose]), 2.4);
  if (o.beard === 1) p.fill(P2('M-27,4 C-26,30 -14,46 0,46 C14,46 26,30 27,4 C18,18 12,13 0,13 C-12,13 -18,18 -27,4Z'), h, { d: 4 });
  if (o.beard === 2) p.fill(P2('M0,13 C-8,9 -18,14 -20,20 C-12,22 -4,21 0,18 C4,21 12,22 20,20 C18,14 8,9 0,13Z'), h, { d: 2 });
  if (o.beard === 3) p.fill(P2('M-8,26 Q0,22 8,26 L5,42 Q0,46 -5,42Z'), h, { d: 2 });
  if (mouth > .05) p.fill(circle(0, 22, 5 + mouth * 4, 3 + mouth * 9), '#5a1020', { flat: 1 }); else p.line(P2(wince ? 'M-8,24 q4,-5 8,0 q4,4 8,-1' : 'M-7,21 q7,5 14,0'), 2.6);
  const cap = { 0: 'M-31,-8 C-36,-48 34,-52 31,-10 C26,-22 18,-26 -8,-26 C-20,-24 -28,-18 -31,-8Z', 1: 'M-31,-6 C-38,-40 -16,-54 8,-48 C36,-44 34,-22 31,-8 C28,-20 22,-22 14,-30 C4,-20 -22,-22 -31,-6Z', 3: 'M-31,-4 L-34,-40 Q0,-60 34,-40 L31,-4 L25,-24 L-25,-24Z', 4: 'M-32,-4 C-46,-22 -30,-46 -18,-44 C-10,-58 12,-58 18,-46 C36,-48 44,-22 32,-4 C28,-18 20,-26 6,-24 C-12,-20 -26,-20 -32,-4Z', 5: 'M-31,-4 C-38,-50 38,-50 31,-4 C24,-26 8,-32 0,-32 C-8,-32 -24,-26 -31,-4Z' };
  if (S === 2) { p.fill(P2('M-31,8 C-40,-4 -36,-20 -27,-22 L-25,-4Z'), h, { d: 2 }); p.fill(P2('M31,8 C40,-4 36,-20 27,-22 L25,-4Z'), h, { d: 2 }); } else p.fill(P2(cap[S] || (S === 8 ? 'M-32,-8 C-34,-42 34,-42 32,-8 C20,-26 -20,-26 -32,-8Z' : cap[S % 2 ? 1 : 5])), h, { d: 5 });
  if (o.glasses) { p.line(P2('M-22,-3 a9,8 0 1 0 18,0 a9,8 0 1 0 -18,0 M4,-3 a9,8 0 1 0 18,0 a9,8 0 1 0 -18,0 M-4,-4 h8'), 2.8); x.fillStyle = '#ffffff38'; x.fill(circle(-13, -3, 8)); x.fill(circle(13, -3, 8)); }
}
/** t: 0 to 1 inside one playing motion. play: is a note sounding? */
export function musician(x, T, o, inst, { t = 0, play = 0, wince = 0, up = 0 } = {}) {
  const p = new Pen(x, T), b = Math.sin(t * TAU), stand = ['bass', 'choir', 'timpani', 'cymbals'].includes(inst), choir = inst === 'choir', suit = choir ? T.gown : T.tux, sk = o.skin, low = inst === 'cello' || inst === 'bass';
  const sway = play ? b * .022 : 0, L = stand ? 62 : 0;
  if (choir) p.fill(P2('M-46,-240 C-60,-120 -62,-60 -58,0 L58,0 C62,-60 60,-120 46,-240Z'), suit, { d: 11 });
  else if (stand) { p.fill(P2('M-40,-170 L-36,-6 L-6,-6 L0,-120 L6,-6 L36,-6 L40,-170Z'), suit, { d: 6 }); p.fill(circle(-24, -3, 20, 7), '#17100f', { flat: 1 }); p.fill(circle(24, -3, 20, 7), '#17100f', { flat: 1 }); }
  else { p.line(P2('M-50,-62 L-58,-2 M50,-62 L58,-2'), 7); p.line(P2('M-50,-62 L-58,-2 M50,-62 L58,-2'), 3.5, T.wood); p.fill(rect(-56, -168, 112, 74, 14), mix(T.wood, '#2a0c08', .35), { d: 6 }); p.fill(rect(-60, -76, 120, 16, 7), mix(T.wood, '#2a0c08', .2), { d: 4 }); p.fill(P2('M-46,-104 C-60,-96 -58,-66 -50,-60 L-44,-6 L-20,-6 L-14,-66 L14,-66 L20,-6 L44,-6 L50,-60 C58,-66 60,-96 46,-104Z'), suit, { d: 7 }); p.fill(circle(-34, -4, 19, 7), '#17100f', { flat: 1 }); p.fill(circle(34, -4, 19, 7), '#17100f', { flat: 1 }); }
  x.save(); x.translate(0, -L); x.rotate(sway);
  const hx = low ? -12 : 0;
  p.fill(P2(`M-44,-92 C-54,-140 -62,-176 -54,-196 C-46,-212 -20,-216 0,-216 C20,-216 46,-212 54,-196 C62,-176 54,-140 44,-92Z`), suit, { d: 9 });
  p.fill(rect(-11, -232, 22, 24, 6), sk, { d: 4 });
  if (choir) p.fill(P2('M-34,-214 L0,-170 L34,-214 L24,-218 L0,-190 L-24,-218Z'), T.shirt, { d: 3 });
  else if (o.f) p.fill(P2('M-22,-214 Q0,-188 22,-214 L14,-220 L-14,-220Z'), sk, { d: 3 });
  else { p.fill(poly(-15, -216, 15, -216, 0, -140), T.shirt, { d: 4 }); p.line(P2('M-17,-216 L-22,-184 L0,-138 L22,-184 L17,-216'), T.lw * .9); p.fill(P2('M0,-206 L-15,-214 L-15,-197Z M0,-206 L15,-214 L15,-197Z'), '#17100f', { flat: 1 }); }
  const arm = (sx, el, hand, c = suit) => { p.limb([[sx, -192], el, hand], 21, c); p.fill(circle(hand[0], hand[1], 11), sk, { d: 3 }); };
  const mouth = choir ? (play ? .55 + .45 * Math.abs(b) : 0) : 0, face = { mouth, wince, busy: play, up, look: 0 };
  const H = () => p.at(hx, -256, o.tilt + (low ? -.05 : 0), 1, () => head(p, o, face));
  const bow = (a, z) => { p.line(P2(`M${a} L${z}`), 6.5); p.line(P2(`M${a} L${z}`), 3, '#f7e6c4'); };
  if (inst === 'violin' || inst === 'viola') {
    const s = inst === 'viola' ? 1.12 : 1; H(); p.at(12, -214, .1, s, () => fiddle(p)); arm(48, [98, -150], [118 * s, -196]);
    const q = b * 26; bow([26 - q * .5, -128 - q], [84 - q * .5, -272 - q]); arm(-48, [-62, -138 + q * .2], [28 - q * .5, -136 - q]);
  } else if (low) {
    const big = inst === 'bass'; p.at(big ? 28 : 16, big ? -52 + L : -46, -1.72 + .2, big ? 2.05 : 1.62, () => fiddle(p, 2)); H(); arm(48, [84, -170], big ? [36, -238] : [30, -214]);
    const q = b * 34, y = big ? -92 : -88; bow([-88 + q, y - 6], [86 + q, y + 10]); arm(-48, [-84 + q * .4, -138], [-80 + q, y - 6]);
  } else if (inst === 'flute') { H(); p.at(-2, -232, Math.PI - .12 + b * .03, 1, () => INST.flute(p)); arm(-48, [-92, -176], [-84, -218 + b * 2]); arm(48, [40, -168], [-38, -222 - b * 2]); }
  else if (['oboe', 'clarinet'].includes(inst)) { H(); p.at(0, -232, 1.36 + b * .05, 1, () => INST[inst](p)); arm(-48, [-56, -150], [8, -164 + b * 2]); arm(48, [58, -160], [10, -192 - b * 2]); }
  else if (inst === 'bassoon') { p.at(2, -234, .3 + b * .02, 1, () => INST.bassoon(p)); H(); arm(-48, [-58, -140], [16, -152 + b * 2]); arm(48, [76, -170], [50, -214 - b * 2]); }
  else if (inst === 'trumpet') { H(); p.at(-2, -233, Math.PI - .16 - play * .1 + b * .03, 1, () => { x.scale(1, -1); INST.trumpet(p); }); arm(-48, [-86, -168], [-46, -218]); arm(48, [40, -164], [-34, -210]); }
  else if (inst === 'trombone') { H(); p.at(-2, -232, Math.PI - .2, .95, () => { x.scale(1, -1); INST.trombone(p, b); }); arm(48, [44, -168], [-14, -222]); arm(-48, [-74, -168], [-92 - b * 24, -214]); }
  else if (inst === 'horn') { H(); p.at(-2, -232, Math.PI - .5, 1, () => { x.scale(1, -1); INST.horn(p); }); arm(-48, [-84, -148], [-70, -168]); arm(48, [46, -160], [-22, -196 + b * 2]); }
  else if (inst === 'tuba') { H(); p.at(18, -150, 0, 1.25, () => INST.tuba(p)); arm(-48, [-58, -134], [0, -112]); arm(48, [82, -150], [80, -120 + b * 2]); }
  else if (inst === 'timpani') { H(); const q = play ? Math.abs(b) : 1, y = -70 - q * 56; for (const s of [-1, 1]) { const z = s < 0 ? y : -126 + (play ? Math.abs(Math.cos(t * TAU)) * -30 : 0); p.line(P2(`M${s * 52},${z - 24} L${s * 40},${z + 26}`), 5, '#e8c890'); p.fill(circle(s * 38, z + 32, 10), '#fff6e2', { d: 2 }); arm(s * 48, [s * 80, -150], [s * 54, z - 26]); } }
  else if (inst === 'cymbals') { H(); const q = play ? 10 + Math.abs(b) * 40 : 36; for (const s of [-1, 1]) { p.at(s * q, -150, s * .14, 1, () => p.fill(circle(0, 0, 14, 46), T.brass, { d: 5 })); arm(s * 48, [s * 86, -150], [s * (q + 14), -150]); } }
  else if (inst === 'harp') { H(); p.at(56, -116, 0, 1.5, () => INST.harp(p)); arm(-48, [-40, -130], [22 + b * 8, -150]); arm(48, [66, -168], [34 - b * 8, -190]); }
  else if (inst === 'sax') { H(); p.at(-2, -232, .05 + b * .04, .92, () => INST.sax(p)); arm(-48, [-54, -146], [22, -164 + b * 2]); arm(48, [84, -160], [44, -196 - b * 2]); }
  else if (inst === 'guitar') { p.at(-8, -126, -.34, 1.02, () => INST.guitar(p)); H(); arm(48, [96, -140], [94, -164 + b * 3]); arm(-48, [-80, -138], [-8 + b * 5, -124 + b * 12]); }
  else if (inst === 'kit') { H(); for (const s of [-1, 1]) { const q = play ? Math.abs(s < 0 ? b : Math.cos(t * TAU)) : 1, y = -118 - q * 46; p.line(P2(`M${s * 60},${y} L${s * 40},${y + 30}`), 4.5, '#e8c890'); arm(s * 48, [s * 84, -146], [s * 62, y]); } }
  else if (inst === 'piano') { H(); arm(-48, [-72, -130], [-34 + b * 12, -112]); arm(48, [74, -130], [34 + b * 12, -112]); }
  else if (choir) { H(); p.fill(poly(-40, -152, 0, -142, 40, -152, 40, -104, 0, -92, -40, -104), '#2a1420', { d: 6 }); p.line(P2('M0,-142 L0,-92'), 2, '#fff3'); for (const s of [-1, 1]) arm(s * 46, [s * 66, -128], [s * 40, -122]); }
  x.restore();
  if (inst === 'kit') p.at(0, -66, 0, 1.12, () => INST.kit(p)); if (inst === 'piano') p.at(0, -92, 0, 1.24, () => INST.piano(p));
  if (inst === 'timpani') { p.at(-46, -76, 0, 1, () => INST.timpani(p)); p.at(48, -72, 0, 1.06, () => INST.timpani(p)); }
}
function musicStand(x, T, s = 1) { const p = new Pen(x, T); p.at(0, 0, 0, s, () => { p.line(P2('M0,-60 L0,-6 M-26,0 L0,-12 L26,0'), 6); p.fill(P2('M-50,-118 L50,-118 L58,-62 L-58,-62Z'), T.stand, { d: 5 }); p.fill(P2('M-42,-130 L-2,-126 L-2,-118 L-46,-118Z M42,-130 L2,-126 L2,-118 L46,-118Z'), T.paper, { flat: 1, w: T.lw * .7 }); }); }

/* ---------- seating, seen from the podium ---------- */
export const SEATS = []; {
  let n = 1; const add = (sec, inst, fam, list) => list.forEach(([x, y, s, stand]) => SEATS.push({ id: n, sec, inst, fam, x, y, s, stand, who: person(n++ * 3 + 5) }));
  add('choir', 'choir', 'choir', [...Array(9)].map((_, i) => [628 + i * 83, 366 - Math.sin((i + .5) / 9 * Math.PI) * 10, .37])); add('choir', 'choir', 'choir', [...Array(10)].map((_, i) => [586 + i * 83, 408 - Math.sin((i + .5) / 10 * Math.PI) * 10, .39]));
  add('timpani', 'timpani', 'choir', [[960, 482, .47]]); add('cymbals', 'cymbals', 'choir', [[1096, 478, .44]]);
  add('horn', 'horn', 'brass', [[508, 506, .5], [604, 500, .49], [700, 494, .48]]); add('trumpet', 'trumpet', 'brass', [[1236, 494, .48], [1330, 500, .49], [1424, 508, .5]]);
  add('trombone', 'trombone', 'brass', [[1530, 536, .53], [1634, 548, .54]]); add('tuba', 'tuba', 'brass', [[1742, 566, .56]]);
  add('clarinet', 'clarinet', 'wood', [[776, 568, .54, 1], [872, 564, .54, 1]]); add('bassoon', 'bassoon', 'wood', [[1052, 564, .54, 1], [1150, 568, .54, 1]]);
  add('flute', 'flute', 'wood', [[806, 640, .6, 1], [912, 634, .6, 1]]); add('oboe', 'oboe', 'wood', [[1022, 634, .6, 1], [1126, 640, .6, 1]]);
  add('harp', 'harp', 'color', [[372, 596, .56]]); add('piano', 'piano', 'color', [[250, 566, .52]]); add('guitar', 'guitar', 'color', [[140, 580, .54]]); add('bassguitar', 'guitar', 'low', [[1846, 612, .56]]); add('sax', 'sax', 'wood', [[694, 560, .54, 1]]); add('kit', 'kit', 'choir', [[1096, 480, .46]]);
  add('violin2', 'violin', 'high', [[508, 640, .64], [646, 652, .66]]); add('viola', 'viola', 'high', [[1262, 652, .66], [1386, 662, .66]]);
  add('violin1', 'violin', 'high', [[92, 700, .74], [250, 690, .72], [380, 742, .8]]); add('violin1', 'violin', 'high', [[70, 872, .94], [250, 868, .92]]);
  add('bass', 'bass', 'low', [[1766, 742, .7], [1872, 772, .72]]); add('cello', 'cello', 'low', [[1524, 724, .76], [1650, 772, .8]]); add('cello', 'cello', 'low', [[1690, 886, .92], [1858, 926, .94]]);
}
export const secFam = s => SEATS.find(q => q.sec === s).fam, secInst = s => SEATS.find(q => q.sec === s).inst;
export const SECNAME = { choir: 'Choir', timpani: 'Timpani', cymbals: 'Percussion', piano: 'Piano', guitar: 'Guitar', bassguitar: 'Bass guitar', sax: 'Saxophones', kit: 'Drum kit', harp: 'Harp', horn: 'Horns', trumpet: 'Trumpets', trombone: 'Trombones', tuba: 'Tuba', clarinet: 'Clarinets', bassoon: 'Bassoons', flute: 'Flutes', oboe: 'Oboes', violin1: 'First violins', violin2: 'Second violins', viola: 'Violas', cello: 'Cellos', bass: 'Basses' };
const MID = {}; export const center = sec => MID[sec] ??= middle(sec); const middle = sec => { const q = SEATS.filter(s => s.sec === sec), a = q.reduce((m, s) => [m[0] + s.x, m[1] + s.y - 190 * s.s], [0, 0]); return [a[0] / q.length, a[1] / q.length]; };

/* ---------- the three halls ---------- */
const curtain = (p, x0, x1, y1, color, dir) => { const n = 5, w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * w, q = dir * (n - (dir > 0 ? i : n - 1 - i)) * 16; p.fill(P2(`M${a},-20 L${a + w + 2},-20 C${a + w + 6 + q},${y1 * .45} ${a + w - 8},${y1 * .8} ${a + w + 2},${y1} Q${a + w / 2},${y1 + 18} ${a},${y1} C${a - 8},${y1 * .8} ${a + 6 + q},${y1 * .45} ${a},-20Z`), i % 2 ? color : mix(color, '#000000', .16), { d: 12 }); } };
const pipes = (p, cx, base, n, w, top, color) => { for (let i = 0; i < n; i++) { const k = Math.abs(i - (n - 1) / 2) / (n / 2), h = top * (1 - .42 * k ** 1.4), X = cx + (i - n / 2) * w; p.fill(rect(X + 1, base - h, w - 2, h, [w / 2, w / 2, 0, 0]), color, { d: w * .28 }); p.fill(P2(`M${X + w * .25},${base - h * .2} h${w * .5} l${-w * .25},${-w * .7}Z`), '#2a1408', { flat: 1, w: 1.4 }); } };
const sconce = (x, p, X, Y, s, glow) => { const g = x.createRadialGradient(X, Y - 20 * s, 2, X, Y - 20 * s, 130 * s); g.addColorStop(0, glow); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(X - 140 * s, Y - 160 * s, 280 * s, 280 * s); p.fill(P2(`M${X - 20 * s},${Y - 6 * s} Q${X},${Y + 24 * s} ${X + 20 * s},${Y - 6 * s}Z`), p.T.brass, { d: 3 }); for (const q of [-13, 0, 13]) p.fill(P2(`M${X + q * s - 5 * s},${Y - 8 * s} C${X + q * s - 9 * s},${Y - 24 * s} ${X + q * s},${Y - 36 * s} ${X + q * s},${Y - 42 * s} C${X + q * s},${Y - 36 * s} ${X + q * s + 9 * s},${Y - 24 * s} ${X + q * s + 5 * s},${Y - 8 * s}Z`), '#ffe9a8', { flat: 1, w: 1.6 }); };
const floor = (x, p, a, b, line, y0 = 372) => { const g = x.createLinearGradient(0, y0, 0, H); g.addColorStop(0, b); g.addColorStop(.45, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, y0, W, H - y0); x.strokeStyle = line; for (let i = -26; i <= 26; i++) { x.lineWidth = 1.2 + Math.abs(i) * .05; x.beginPath(); x.moveTo(960 + i * 34, y0); x.lineTo(960 + i * 150, H); x.stroke(); } };
const riser = (p, y, rx, h, top, front) => { const f = P2(`M${960 - rx},${y} Q960,${y - 60} ${960 + rx},${y} L${960 + rx},${y + h} Q960,${y - 60 + h} ${960 - rx},${y + h}Z`); p.fill(f, front, { d: 5 }); p.fill(P2(`M${960 - rx},${y} Q960,${y - 60} ${960 + rx},${y} L${960 + rx},${y - 12} Q960,${y - 72} ${960 - rx},${y - 12}Z`), top, { flat: 1, w: p.T.lw * .8 }); };
const crowd = (p, x0, x1, y, n, seed, color) => { const r = rng(seed), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const X = x0 + (i + .5) * w + (r() - .5) * 6, Y = y + (r() - .5) * 8; p.fill(P2(`M${X - 17},${Y + 34} C${X - 16},${Y + 12} ${X + 16},${Y + 12} ${X + 17},${Y + 34}Z`), color[r() * color.length | 0], { d: 4, w: 1.6 }); p.fill(circle(X, Y, 10, 12), SKIN[r() * 8 | 0], { d: 3, w: 1.6 }); p.fill(P2(`M${X - 11},${Y - 1} C${X - 14},${Y - 18} ${X + 14},${Y - 18} ${X + 11},${Y - 1} Q${X},${Y - 9} ${X - 11},${Y - 1}Z`), HAIR[r() * 8 | 0], { flat: 1, w: 1.4 }); } };
function hall(x, T) {
  const p = new Pen(x, T); x.lineJoin = 'round';
  if (T.id === 'ink') {
    x.fillStyle = '#7d1a2c'; x.fillRect(0, 0, W, H); x.fillStyle = '#a32a34'; for (let i = 0; i < 40; i += 2) { const a = i / 40 * TAU + .04, b = a + TAU / 40; x.beginPath(); x.moveTo(960, 250); x.lineTo(960 + Math.cos(a) * 1500, 250 + Math.sin(a) * 1500); x.lineTo(960 + Math.cos(b) * 1500, 250 + Math.sin(b) * 1500); x.fill(); }
    x.fillStyle = 'rgba(40,6,20,.34)'; for (let i = 0, y = 0; y < 330; y += 13, i++) for (let X = i % 2 * 7; X < W; X += 14) { const r = 5.4 * (1 - y / 330); if (r > .6) { x.beginPath(); x.arc(X, y, r, 0, TAU); x.fill(); } }
    p.fill(P2('M430,330 L430,150 Q430,16 960,16 Q1490,16 1490,150 L1490,330 L1420,330 L1420,170 Q1420,76 960,76 Q500,76 500,170 L500,330Z'), '#d9992b', { d: 12 }); for (let i = 0; i < 15; i++) { const a = Math.PI * (1 + (i + .5) / 15), X = 960 + Math.cos(a) * 492, Y = 158 + Math.sin(a) * 118; p.fill(circle(X, Y, 11), '#fff0b8', { d: 3 }); }
    pipes(p, 960, 330, 19, 34, 226, '#f2b632'); pipes(p, 588, 330, 5, 28, 150, '#e2a42c'); pipes(p, 1332, 330, 5, 28, 150, '#e2a42c'); p.fill(rect(470, 306, 980, 40, 6), '#8a3f1c', { d: 8 }); for (let i = 0; i < 12; i++) p.fill(rect(490 + i * 80, 315, 58, 22, 4), '#b5602a', { d: 4, w: 2.2 });
    for (const s of [0, 1]) { x.save(); if (s) { x.translate(W, 0); x.scale(-1, 1); } p.fill(rect(236, -10, 196, 400), '#c98a3a', { d: 14 }); p.fill(rect(258, 20, 150, 330, 60), '#e0a850', { d: 10 }); sconce(x, p, 334, 226, 1.25, 'rgba(255,220,120,.7)'); p.fill(P2('M-10,250 L256,262 L256,322 L-10,330Z'), '#d9992b', { d: 8 }); crowd(p, 0, 236, 214, 6, 9 + s, ['#4d2440', '#273a5e', '#8c5a22', '#2d4a3a']); p.fill(P2('M-10,250 L256,262 L256,322 L-10,330Z'), '#d9992b', { d: 8 }); for (let i = 0; i < 4; i++) p.fill(circle(34 + i * 60, 292, 16), '#a5601c', { d: 4, w: 2.4 }); curtain(p, -20, 216, 176, '#c22436', 1); x.restore(); }
    floor(x, p, '#d98a48', '#9c4c26', 'rgba(60,20,12,.5)'); riser(p, 372, 560, 22, '#e39a55', '#7a3218'); riser(p, 446, 760, 22, '#e39a55', '#7a3218'); riser(p, 540, 960, 22, '#e39a55', '#7a3218');
  } else if (T.id === 'gold') {
    const g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, '#2c120a'); g.addColorStop(1, '#8a4a1e'); x.fillStyle = g; x.fillRect(0, 0, W, H); curtain(p, 420, 700, 300, '#5a0f12', 0); curtain(p, 1220, 1500, 300, '#5a0f12', 0);
    pipes(p, 960, 262, 23, 24, 268, '#e0b060'); pipes(p, 650, 262, 7, 20, 150, '#cf9a48'); pipes(p, 1270, 262, 7, 20, 150, '#cf9a48'); p.fill(P2('M480,250 Q960,208 1440,250 L1440,318 Q960,276 480,318Z'), '#b06a2c', { d: 10 }); p.fill(P2('M900,232 Q960,222 1020,232 L1008,296 Q960,316 912,296Z'), '#e3a63c', { d: 6 });
    for (let i = 0; i < 24; i++) p.fill(rect(480 + i * 40, 300 - Math.sin(i / 23 * Math.PI) * 24, 38, 90), i % 2 ? '#5b2d14' : '#6a3719', { d: 4, w: 1 });
    for (const s of [0, 1]) { x.save(); if (s) { x.translate(W, 0); x.scale(-1, 1); } const c = x.createLinearGradient(300, 0, 480, 0); c.addColorStop(0, '#6b3a1c'); c.addColorStop(.5, '#d9a262'); c.addColorStop(1, '#7a4522'); x.fillStyle = c; x.fillRect(316, 0, 150, 400); p.line(rect(316, -4, 150, 404), 2); x.fillStyle = 'rgba(40,16,6,.3)'; for (let i = 0; i < 4; i++) x.fillRect(338 + i * 30, 0, 9, 400); x.fillStyle = '#1c0b07'; x.fillRect(0, 70, 316, 280); crowd(p, 0, 316, 128, 9, 5 + s, ['#2a1512', '#3a1c14', '#1d1420']); p.fill(P2('M-10,160 Q160,186 322,164 L322,206 Q160,232 -10,206Z'), '#a5672e', { d: 9 }); crowd(p, 0, 316, 282, 9, 15 + s, ['#2a1512', '#3a1c14', '#1d1420']); p.fill(P2('M-10,314 Q160,340 322,318 L322,366 Q160,392 -10,366Z'), '#a5672e', { d: 9 }); sconce(x, p, 390, 166, 1.2, 'rgba(255,190,90,.85)'); sconce(x, p, 100, 250, .8, 'rgba(255,190,90,.6)'); sconce(x, p, 240, 254, .8, 'rgba(255,190,90,.6)'); x.restore(); }
    floor(x, p, '#a05a2a', '#4a200e', 'rgba(40,14,6,.42)'); riser(p, 372, 560, 20, '#c07a3c', '#4b2210'); riser(p, 446, 760, 20, '#c07a3c', '#4b2210'); riser(p, 540, 960, 20, '#c07a3c', '#4b2210');
    const v = x.createRadialGradient(960, 420, 200, 960, 460, 1100); v.addColorStop(0, 'rgba(255,190,90,.24)'); v.addColorStop(.5, 'rgba(255,170,80,.02)'); v.addColorStop(1, 'rgba(18,5,2,.66)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  } else {
    const g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, '#05041f'); g.addColorStop(.6, '#0b2f7a'); g.addColorStop(1, '#1591b8'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { const X = 420 + i * 180, k = Math.abs(i - 3); p.fill(P2(`M${X - 84},340 L${X - 66},${70 + k * 26} Q${X},${20 + k * 26} ${X + 66},${70 + k * 26} L${X + 84},340Z`), i % 2 ? '#1a2a7e' : '#223a9c', { d: 9 }); }
    x.fillStyle = 'rgba(160,240,255,.5)'; x.fill(circle(960, 190, 58)); x.fillStyle = '#dffaff'; x.fill(circle(960, 190, 44)); p.line(circle(960, 190, 78), 3, 'rgba(150,230,255,.6)'); p.line(circle(960, 190, 112), 2, 'rgba(150,230,255,.35)');
    x.globalCompositeOperation = 'lighter'; for (const [a, b, c] of [[260, 620, '#2a6cff'], [560, 820, '#28c8ff'], [1360, 1100, '#28c8ff'], [1660, 1300, '#c03cff'], [80, 380, '#c03cff'], [1840, 1540, '#2a6cff']]) { const q = x.createLinearGradient(a, 0, b, 620); q.addColorStop(0, c + 'aa'); q.addColorStop(1, c + '00'); x.fillStyle = q; x.beginPath(); x.moveTo(a - 14, -10); x.lineTo(a + 14, -10); x.lineTo(b + 130, 640); x.lineTo(b - 130, 640); x.fill(); } x.globalCompositeOperation = 'source-over';
    for (const s of [0, 1]) { x.save(); if (s) { x.translate(W, 0); x.scale(-1, 1); } curtain(p, -30, 330, 360, '#b3173f', 1); p.fill(P2('M-20,214 Q150,262 306,196 L312,222 Q150,292 -20,240Z'), '#e59a4a', { d: 5 }); x.restore(); }
    p.fill(P2('M-20,-20 H1940 V54 Q1860,104 1780,54 Q1700,104 1620,54 Q1540,104 1460,54 Q1380,104 1300,54 Q1220,104 1140,54 Q1060,104 980,54 Q900,104 820,54 Q740,104 660,54 Q580,104 500,54 Q420,104 340,54 Q260,104 180,54 Q100,104 -20,54Z'), '#8f1238', { d: 10 }); for (let i = 0; i < 24; i++) { const X = 40 + i * 80, Y = 26 + Math.sin(i * 1.4) * 8; const q = x.createRadialGradient(X, Y, 1, X, Y, 34); q.addColorStop(0, '#fff0b0'); q.addColorStop(.25, '#ffcf5acc'); q.addColorStop(1, '#ffb03000'); x.fillStyle = q; x.fillRect(X - 34, Y - 34, 68, 68); }
    floor(x, p, '#5a2464', '#160b38', 'rgba(8,4,40,.6)'); riser(p, 372, 560, 20, '#49d3ff', '#1a1450'); riser(p, 446, 760, 20, '#3f8bff', '#1a1450'); riser(p, 540, 960, 20, '#9a52ff', '#1a1450');
    const v = x.createRadialGradient(960, 480, 300, 960, 500, 1150); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(3,2,24,.72)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  }
}

/* ---------- the stage: the hall is drawn once, players are kept as small pictures ---------- */
export const FRAMES = 8; const GUEST = new Set(['piano', 'guitar', 'bassguitar', 'sax', 'kit']); const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; MADE.push(c); return c; };
/** careful: drawings are kept in normal memory, and the browser lends them to the graphics chip only while it needs them. For consoles, and after the graphics chip has failed once. */
export const DRAW = { careful: false }, ink = c => c.getContext('2d', DRAW.careful ? { willReadFrequently: true } : undefined);
const MADE = []; /** Gives the memory of every theater drawing back at once. Only safe when no Stage is in use. */ export const freeAll = () => { for (const c of MADE.splice(0)) c.width = c.height = 0; };
export class Stage {
  constructor(look, res = 1) { this.T = LOOKS[look]; this.res = res; this.cache = new Map(); this.seats = SEATS.filter(s => !GUEST.has(s.sec)); const c = this.back = canvas(W * res, H * res), x = ink(c); x.scale(res, res); hall(x, this.T); }
  sprite(s, f, lit, mood) {
    const key = s.id * 1000 + f * 10 + lit * 4 + mood; let c = this.cache.get(key); if (c) return c;
    const k = s.s * Math.min(1.15, this.res); c = canvas(Math.ceil(360 * k), Math.ceil(470 * k)); const x = ink(c); x.scale(k, k); x.translate(180, 440); if (['oboe', 'flute', 'clarinet', 'violin', 'viola', 'trumpet', 'horn', 'trombone', 'sax'].includes(s.inst)) { x.save(); x.translate(s.x < 960 ? -98 : 98, -2); musicStand(x, this.T, .92); x.restore(); }
    musician(x, this.T, s.who, s.inst, { t: Math.max(0, f - 1) / FRAMES, play: f ? 1 : 0, wince: mood === 1 ? 1 : 0, up: mood === 2 ? 1 : 0 });
    if (!lit) { x.globalCompositeOperation = 'source-atop'; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = this.T.dim; x.fillRect(0, 0, c.width, c.height); }
    this.cache.set(key, c); return c;
  }
  /** Who is on stage for this song. The choir and guests only come when the song has them. */
  seat(secs, choir) { this.seats = SEATS.filter(s => (s.sec === 'choir' ? choir : GUEST.has(s.sec) ? secs.includes(s.sec) : !(s.sec === 'cymbals' && secs.includes('kit') && !secs.includes('cymbals')))); if (secs.includes('kit') && secs.includes('cymbals')) this.seats = this.seats.map(s => s.sec === 'kit' ? { ...s, x: 830, y: 484 } : s); }
  /** Draws every picture the song will need ahead of time, a few per turn, so nothing stutters later. */
  async warm(secs, say = () => { }) { const jobs = []; for (const s of this.seats) for (const lit of [0, 1]) for (let f = 0; f <= (secs.includes(s.sec) ? FRAMES : 0); f++) jobs.push([s, f, lit, 0]); for (const s of this.seats) if (secs.includes(s.sec)) jobs.push([s, 0, 1, 2]); /* getting ready to come in */ let t = performance.now(); for (let i = 0; i < jobs.length; i++) { this.sprite(...jobs[i]); if (performance.now() - t > 24) { say(i / jobs.length); await new Promise(r => setTimeout(r)); t = performance.now(); } } say(1); }
  /** phase: Map of section to 0..1 for those really sounding now. loose: sections whose bows are a little apart. */
  draw(x, { phase = new Map, lit = new Set, alert = new Set, wince = new Map, dim = .24, safe = false, glow = 1, loose = null } = {}) {
    x.drawImage(this.back, 0, 0, W, H); if (dim) { x.fillStyle = `rgba(14,5,12,${dim})`; x.fillRect(0, 0, W, H); }
    for (const sec of lit) { const f = FAMILY[secFam(sec)], n = this.seats.filter(s => s.sec === sec); if (!n.length) continue; const [cx, cy] = center(sec), rx = Math.max(110, (Math.max(...n.map(s => s.x)) - Math.min(...n.map(s => s.x))) / 2 + 110); x.save(); x.translate(cx, cy + 40); x.scale(rx / 200, 1); const g = x.createRadialGradient(0, 0, 10, 0, 0, 200); g.addColorStop(0, (safe ? f.safe : f.color) + 'b0'); g.addColorStop(1, (safe ? f.safe : f.color) + '00'); x.fillStyle = g; x.globalAlpha = glow; x.fillRect(-200, -200, 400, 400); x.restore(); }
    for (const s of this.seats) { const ph = phase.get(s.sec), L = lit.has(s.sec) || alert.has(s.sec), w = wince.get(s.sec) === s.id, f = ph !== undefined && !w ? 1 + (Math.floor(((ph + (loose?.has(s.sec) ? (s.id % 3) * .11 : (s.id % 3) * .025)) % 1 + 1) % 1 * FRAMES) % FRAMES) : 0, c = this.sprite(s, f, L ? 1 : 0, w ? 1 : alert.has(s.sec) && !f ? 2 : 0); x.drawImage(c, s.x - 180 * s.s, s.y - 440 * s.s, 360 * s.s, 470 * s.s); }
  }
}

/* ---------- the conductor: two arms and a baton, nothing else ---------- */
export const SKINS = ['#fbe0cb', '#f3c6a0', '#e2a679', '#c98a58', '#a86a40', '#835032', '#5e3824', '#3f2519'];
export const SLEEVES = { tails: ['Black tails', '#2b2633'], burgundy: ['Velvet', '#8f2036'], navy: ['Navy suit', '#27406e'], white: ['White dinner jacket', '#f3ead8'], shirt: ['Rolled-up shirt', '#cfe0f2'], robe: ['Wide robe', '#5b3a8c'], sweater: ['Practice sweater', '#4d7a4a'] };
export const BATONS = { classic: ['Classic', '#fff6e2', '#c98a4a'], ebony: ['Ebony', '#3a2c30', '#17100f'], cherry: ['Cherry', '#a8402a', '#f2b632'], wand: ['Twisted oak', '#8a5a30', '#5e3a1c'], ruler: ['Wooden ruler', '#eec060', '#eec060'], pencil: ['Chewed pencil', '#f7c22e', '#ff8a96'], glow: ['Stage glow', '#aef6ff', '#27406e'] };
export const ME = { skin: 1, sleeve: 'tails', baton: 'classic', glow: '#ffd35a', left: false };
export function loadMe() { try { Object.assign(ME, JSON.parse(localStorage.getItem('conductor-arms') || '{}')); } catch { } return ME; }
function sleeve(p, me, sx, sy, wx, wy, w) {
  const T = p.T, a = Math.atan2(wy - sy, wx - sx), len = Math.hypot(wx - sx, wy - sy), [, col] = SLEEVES[me.sleeve], sk = SKINS[me.skin], k = me.sleeve;
  p.at(sx, sy, a, 1, () => {
    const cut = k === 'shirt' ? len * .42 : len - 26, w0 = w * 1.5, w1 = k === 'robe' ? w * 1.72 : w * .98;
    p.fill(P2(`M-60,${-w * .92} L${len + 8},${-w * .58} L${len + 8},${w * .58} L-60,${w * .92}Z`), sk, { d: 12 });
    if (!['shirt', 'robe', 'sweater'].includes(k)) { p.fill(rect(cut - 12, -w * .84, 44, w * 1.68, 9), '#fffaf0', { d: 8 }); p.fill(circle(cut + 18, w * .42, 6), T.brass, { d: 2 }); }
    p.fill(P2(`M-80,${-w0} C${cut * .4},${-w * 1.3} ${cut * .7},${-w1} ${cut},${-w1} Q${cut + 12},0 ${cut},${w1} C${cut * .7},${w1} ${cut * .4},${w * 1.3} -80,${w0}Z`), col, { d: 15 });
    p.line(P2(`M${cut * .3},${-w * .8} q30,24 12,56 M${cut * .52},${w * .9} q-6,-30 24,-44`), T.lw * .9);
    if (k === 'shirt') p.fill(rect(cut - 10, -w1 * 1.12, 36, w1 * 2.24, 12), '#e6f0fb', { d: 8 });
    if (k === 'sweater') { p.fill(rect(cut - 16, -w1 * 1.02, 38, w1 * 2.04, 10), mix(col, '#ffffff', .18), { d: 6 }); for (let i = -3; i < 4; i++) p.line(P2(`M${cut - 10},${i * w1 * .27} h26`), 2); }
    if (k === 'tails' || k === 'navy') for (const i of [0, 1, 2]) p.fill(circle(cut - 18 - i * 18, w1 * .66, 6), T.brass, { d: 2, w: T.lw * .7 });
    if (k === 'burgundy' || k === 'robe') p.fill(P2(`M${cut - 26},${-w1 * .99} L${cut - 2},${-w1 * .99} Q${cut + 10},0 ${cut - 2},${w1 * .99} L${cut - 26},${w1 * .99} Q${cut - 14},0 ${cut - 26},${-w1 * .99}Z`), T.brass, { d: 6 });
  });
}
const fingers = (p, sk, list) => { const { x, T } = p; x.lineCap = x.lineJoin = 'round'; for (const [pts, w] of list) p.limb(pts, w, sk); };
function leftHand(p, sk, open) { // back of the hand, thumb toward the middle
  const c = .62 + open * .38, f = (x, y, a, l, w) => { const m = l * .52; return [[[x, y], [x + Math.sin(a) * m, y - Math.cos(a) * m * c], [x + Math.sin(a * 1.25) * l, y - Math.cos(a) * l * c]], w]; };
  fingers(p, sk, [f(-36, -74, -.3 - open * .12, 64, 23), f(-13, -90, -.1 - open * .05, 82, 25), f(13, -90, .06 + open * .03, 80, 25), f(35, -76, .22 + open * .1, 70, 24)]);
  p.fill(P2('M-36,8 C-46,-20 -52,-56 -47,-80 C-40,-98 -16,-104 0,-103 C22,-104 42,-98 48,-82 C52,-60 44,-20 34,8Z'), sk, { d: 11 }); fingers(p, sk, [[[[30, -22], [66, -54], [76, -90]], 27]]); p.fill(P2('M14,-2 C24,-40 40,-46 58,-52 L48,-30 Q40,-8 30,6Z'), sk, { flat: 1, line: false });
  p.line(P2('M-26,-78 q3,8 1,14 M-3,-86 q3,8 1,14 M21,-82 q3,8 1,14'), p.T.lw * .8, mix(sk, '#3a120c', .5));
}
function rightHand(p, me, tipGlow) { const sk = SKINS[me.skin], [, stick, grip] = BATONS[me.baton], T = p.T, x = p.x;
  p.at(-20, -66, -.42, 1, () => { if (me.baton === 'glow' || tipGlow) { x.shadowColor = me.glow; x.shadowBlur = me.baton === 'glow' ? 26 : 12; } p.fill(me.baton === 'ruler' ? rect(-9, -330, 18, 330, 2) : me.baton === 'wand' ? P2('M-8,0 Q2,-60 -7,-120 Q3,-190 -4,-250 L0,-316 L5,-250 Q11,-190 3,-120 Q12,-60 8,0Z') : P2('M-6,0 L-2.4,-336 Q0,-341 2.4,-336 L6,0Z'), stick, { d: 3, w: T.lw * .85 }); x.shadowBlur = 0;
    if (me.baton === 'ruler') for (let i = 0; i < 16; i++) p.line(P2(`M-9,${-20 - i * 19} h${i % 4 ? 6 : 11}`), 1.8); if (me.baton === 'pencil') { p.fill(poly(-5, -300, 5, -300, 0, -340), '#f3d9b0', { d: 2 }); p.fill(poly(-2, -326, 2, -326, 0, -340), '#2a2020', { flat: 1, w: 1 }); }
    p.fill(me.baton === 'ruler' ? rect(-9, -6, 18, 56) : P2('M-7,-16 C-9,8 -18,18 -15,38 C-12,54 12,54 15,38 C18,18 9,8 7,-16Z'), grip, { d: 5 }); });
  fingers(p, sk, [[[[40, -62], [48, -86], [30, -92]], 25], [[[20, -76], [26, -104], [4, -104]], 26], [[[-4, -80], [-4, -112], [-24, -106]], 26]]);
  p.fill(P2('M-32,8 C-44,-20 -44,-52 -32,-74 C-20,-94 14,-100 34,-88 C52,-76 54,-50 48,-24 L36,8Z'), sk, { d: 11 });
  fingers(p, sk, [[[[-26, -68], [-40, -98], [-30, -118]], 25], [[[-26, -16], [-52, -54], [-40, -92]], 27]]); p.fill(P2('M-34,2 C-40,-14 -46,-34 -40,-46 L-20,-40 L-12,0Z'), sk, { flat: 1, line: false });
  p.line(P2('M-6,-74 q4,8 1,15 M17,-74 q4,8 1,15 M36,-64 q3,7 0,13'), p.T.lw * .8, mix(sk, '#3a120c', .5)); }
/** left and right: {x, y} of the wrists. open 0 to 1. tilt turns the hand. */
export function arms(x, T, { left, right, open = .45, tiltL = 0, tiltR = 0, me = ME, size = 1.12, tipGlow = false, reach = 190 }) {
  const p = new Pen(x, { ...T, lw: T.lw * 1.35 }); if (me.left) { x.save(); x.translate(W, 0); x.scale(-1, 1); [left, right] = [{ x: W - left.x, y: left.y }, { x: W - right.x, y: right.y }]; }
  const w = 54 * size, l0 = [left.x - reach * size, Math.max(H + 120, left.y + 330)], r0 = [right.x + reach * size, Math.max(H + 120, right.y + 330)];
  sleeve(p, me, ...l0, left.x, left.y, w); p.at(left.x, left.y, .2 + tiltL, size, () => leftHand(p, SKINS[me.skin], open));
  sleeve(p, me, ...r0, right.x, right.y, w); p.at(right.x, right.y, -.2 + tiltR, size, () => rightHand(p, me, tipGlow));
  if (me.left) x.restore();
}
/** Where the baton's tip is, for the light trail. */
export function tip(right, tiltR = 0, size = 1.12, me = ME) { const a = -.2 + tiltR, q = [-20 + Math.sin(-.42) * 336, -66 - Math.cos(-.42) * 336]; const X = right.x + (q[0] * Math.cos(a) - q[1] * Math.sin(a)) * size, Y = right.y + (q[0] * Math.sin(a) + q[1] * Math.cos(a)) * size; return [X, Y]; }
export function podium(x, T, title = 'Score') { const p = new Pen(x, T); p.fill(P2('M706,1090 L744,976 L1176,976 L1214,1090Z'), T.stand, { d: 10 }); p.fill(P2('M738,1090 L766,988 Q862,976 958,992 L958,1090Z'), T.paper, { d: 8 }); p.fill(P2('M1182,1090 L1154,988 Q1058,976 962,992 L962,1090Z'), T.paper, { d: 8 }); x.save(); x.globalAlpha = .75; for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const y = 1012 + i * 26; for (let k = 0; k < 4; k++) p.line(P2(`M${s ? 984 : 786 - i * 6},${y + k * 4} h${156 + i * 5}`), 1.1, T.ink); for (let k = 0; k < 7; k++) p.fill(circle((s ? 1000 : 806) + k * 21, y + ((k * 5 + i * 3) % 4) * 4, 3.6, 2.8, -.3), T.ink, { flat: 1, line: false }); } x.restore(); }
