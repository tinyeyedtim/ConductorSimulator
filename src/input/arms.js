// Turns what the camera sees into the same gestures every other device gives. Knows nothing about the camera itself, so it can be tested.
// Distances are in palms (wrist to middle knuckle, about 9 cm), so standing further away changes nothing.
export const A = { fast: 5.5, reach: .8, slow: .5, turn: .3, gap: .36, shut: 1.2, open: 1.36, lost: .4, sure: .15 };
const way = (x, y) => Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
class Hand {
  constructor(name, give) { this.name = name; this.give = give; this.p = null; this.stroke = null; this.shut = false; this.votes = 0; }
  /** o: { x, y, size, closed } in picture heights, x already mirrored. closed: true, false, or null when unsure. t in ms. */
  see(t, o) {
    if (!o) { if (this.stroke && t - this.p.t > 130) this.end(); if (this.p && t - this.p.t > A.lost * 1000) { this.p = null; this.stroke = null; if (this.shut) { this.shut = false; this.give({ hand: this.name, type: 'release', touch: 'cam', strength: 0, time: t }); } } return; }
    const p = this.p; this.size = this.size ? this.size + (o.size - this.size) * .15 : o.size; const q = { ...o, t };
    if (p && t > p.t && t - p.t < A.gap * 1000) { const dt = (t - p.t) / 1000, vx = (o.x - p.x) / this.size / dt, vy = (o.y - p.y) / this.size / dt, v = Math.hypot(vx, vy), mid = (t + p.t) / 2, s = this.stroke;
      if (s) { const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1, along = (vx * dx + vy * dy) / d; if (v < s.peak * A.slow || (d > .2 * this.size && along < v * A.turn)) { this.end(); } else { s.peak = Math.max(s.peak, v); s.w += v * dt; s.m += v * dt * mid; } }
      if (!this.stroke && v > A.fast) this.stroke = { x: p.x, y: p.y, peak: v, w: v * dt, m: v * dt * mid }; }
    this.p = q;
    if (o.closed !== null && o.closed !== undefined) { if (o.closed !== this.shut) { if (!this.votes) this.since = t; if (++this.votes >= 2) { this.shut = o.closed; this.votes = 0; this.give({ hand: this.name, type: this.shut ? 'press' : 'release', touch: 'cam', strength: .6, time: this.since }); } } else this.votes = 0; }
  }
  /** The moment of a move is its middle, weighted by speed. That is steadier than its start or its end. */
  end() { const s = this.stroke, p = this.p; this.stroke = null; const dx = (p.x - s.x) / this.size, dy = (p.y - s.y) / this.size; const far = Math.hypot(dx, dy); if (far < A.reach) return; const dir = way(dx, dy), when = s.m / s.w; if (this.last && this.last.dir === dir && when - this.last.t < 160 && far < A.reach * 2) return; /* the tail of the same swing */ this.last = { dir, t: when }; this.give({ hand: this.name, type: 'beat', dir, way: dir, ang: Math.round(Math.atan2(dy, dx) * 180 / Math.PI), strength: Math.min(1, s.peak / 30), time: s.m / s.w }); }
}
export class Arms {
  constructor(give) { this.left = new Hand('left', give); this.right = new Hand('right', give); }
  /** Hands without names: arms never cross in this game, so the one further left is the left hand. One hand alone keeps the name it had. */
  see(t, L) {
    let l = null, r = null; const near = (h, o) => h.p && t - h.p.t < 700 ? Math.hypot(h.p.x - o.x, h.p.y - o.y) : 9;
    if (L.length && L[0].side) { l = L.find(o => o.side === 'left'); r = L.find(o => o.side === 'right'); } else if (L.length > 1) { const [a, b] = [...L].sort((a, b) => a.x - b.x); l = a; r = b; } else if (L.length) { const o = L[0], a = near(this.left, o), b = near(this.right, o); if (a === 9 && b === 9 ? o.x < o.mid : a < b) l = o; else r = o; }
    this.left.see(t, l); this.right.see(t, r); return { left: l, right: r };
  }
}
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
/** 21 points of a hand, in metres. How far the fingertips are out: about 1.6 when open, 0.8 for a fist. */
export function readCurl(W) { const r = [[8, 5], [12, 9], [16, 13], [20, 17]].reduce((s, [a, b]) => s + D(W[a], W[0]) / D(W[b], W[0]), 0) / 4; return { closed: r < A.shut ? true : r > A.open ? false : null, curl: r }; }
/** 33 points of a body. A raised hand is a hold, because fingers are too small to read from far away. */
export function readBody(p, aspect) { const P = p.map(q => ({ x: (1 - q.x) * aspect, y: q.y, v: q.visibility ?? 1 })), torso = D({ x: (P[11].x + P[12].x) / 2, y: (P[11].y + P[12].y) / 2 }, { x: (P[23].x + P[24].x) / 2, y: (P[23].y + P[24].y) / 2 }), size = Math.max(.012, D(P[11], P[12]) / 4, torso / 6); return [['left', 11, 15, 19], ['right', 12, 16, 20]].filter(([, , w]) => P[w].v > A.sure).map(([side, s, w, f]) => { const x = (P[w].x + P[f].x) / 2, y = (P[w].y + P[f].y) / 2, up = (P[s].y - y) / size; return { side, x, y, hx: P[w].x + (P[f].x - P[w].x) * 1.1, hy: P[w].y + (P[f].y - P[w].y) * 1.1, mid: aspect / 2, size, closed: up > 1.2 ? true : up < .4 ? false : null }; }); }
