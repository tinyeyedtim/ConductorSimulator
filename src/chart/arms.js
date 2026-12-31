// Notes for arms in the air: fewer, bigger, never close together. Made from the flow, so the hands still travel, split and meet.
import { makeFlow } from './flow.js';
export const ARMS = { gap: 1.05, windows: { perfect: .11, great: .19, good: .3 }, grace: .45 };
export function makeArms(song, { flip = false } = {}) {
  const F = makeFlow(song, 'Medium', { flip }), rank = e => e.kind === 'cue' ? 0 : e.dur ? 1 : e.n === 1 ? 2 : e.n === 3 ? 3 : 4, keep = [], by = {}; for (const e of F) { if (e.kind === 'note') continue; (by[e.pair ? 'p' + e.pair : 'e' + e.id] ??= []).push(e); }
  const G = Object.values(by).sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].t - b[0].t), ok = e => keep.every(k => k.hand !== e.hand || (k.t <= e.t ? e.t - (k.t + k.dur) : k.t - (e.t + e.dur)) >= ARMS.gap); for (const g of G) if (g.every(ok)) keep.push(...g.map(e => e.kind === 'swell' ? { ...e, kind: 'sustain' } : e));
  const out = keep.sort((a, b) => a.t - b.t || (a.hand < b.hand ? 1 : -1)).map((e, id) => ({ ...e, id })); out.lanes = F.lanes; return out;
}
