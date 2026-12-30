// Turns a song into targets for each difficulty, and checks that people can really play them.
import { C, LEVELS } from '../core/config.js'; import { SECTIONS, CUED, FAMDIR } from '../core/sections.js'; import { beatTime, barAt, leadAt } from './song.js';
export const PATTERNS = { 1: ['down'], 2: ['down', 'up'], 3: ['down', 'right', 'up'], 4: ['down', 'left', 'right', 'up'], 5: ['down', 'left', 'left', 'right', 'up'], 6: ['down', 'left', 'left', 'right', 'right', 'up'] };
const RANK = { cue: 5, cutoff: 4.5, swell: 5.2, sustain: 3, follow: 4.6, note: 1 };
export function makeChart(s, level) {
  const L = LEVELS.indexOf(level), T = b => beatTime(s.beats, b), out = [], last = s.lastBeat ?? s.beats.length - 1;
  // right hand: the beat
  let pt = -9; s.bars.forEach((bar, i) => { const P = PATTERNS[bar.n] || PATTERNS[4], strong = bar.n === 4 ? [0, 2] : [0]; for (let k = 0; k < bar.n; k++) { const b = bar.b + k; if (b > last + .01 || (s.rests || []).some(([a, z]) => b >= a && b < z)) continue; if (!L && !strong.includes(k)) continue; const t = T(b); if (t - pt < 1 / C.chart.rightPerSecond) continue; pt = t; out.push({ hand: 'right', kind: 'beat', b, t, dur: 0, dir: P[k % P.length], n: k + 1, accent: L === 3 && k === 0 && !!(s.accents ? s.accents.includes(b) : i % 4 === 0) }); } });
  // left hand: collect ideas, best first, then keep the ones a hand has time for
  const want = [], add = (kind, b, sec, o = {}) => want.push({ hand: 'left', kind, b, d: 0, sec, fam: SECTIONS[sec].fam, rank: RANK[kind] + (o.up || 0), ...o });
  const by = {}; for (const n of s.notes) (by[n.sec] ??= []).push(n);
  for (const [sec, N] of Object.entries(by)) { if (!CUED(sec)) continue; let end = -99; for (const n of N) { if (n.b - end >= 3.9) { const tune = leadAt(s, n.b + .1) === sec, big = tune || sec === 'choir' || sec === 'trumpet' || n.v > 96; if (L || big) add('cue', n.b, sec, { up: (tune ? .4 : 0) + (sec === 'choir' ? .45 : 0) + n.v / 500 }); } end = Math.max(end, n.b + n.d); } }
  if (L) { for (const w of s.swells) add('swell', w.b, w.sec, { d: Math.min(w.d, C.chart.maxHold), down: !!w.down });
    const seen = new Set; for (const n of s.notes) { if (n.d < 2 || leadAt(s, n.b + .05) !== n.sec || !CUED(n.sec) || seen.has(Math.round(n.b * 8))) continue; seen.add(Math.round(n.b * 8)); add('sustain', n.b, n.sec, { d: Math.min(C.chart.maxHold, n.d - .25), up: n.d / 20 }); }
    for (const c of findStops(s)) add('cutoff', c.b, c.sec); }
  if (L >= 2) { for (const r of s.solos) if (CUED(r.sec)) add('follow', r.b, r.sec, { d: Math.min(r.d, C.chart.maxHold) }); const seen = new Set; for (const n of s.notes) { const sec = leadAt(s, n.b + .05); if (n.sec !== sec || !CUED(sec)) continue; const k = Math.round(n.b * 8); if (seen.has(k)) continue; seen.add(k); add('note', n.b, sec, { up: (Math.abs(n.b - Math.round(n.b)) < .06 ? .5 : 0) + Math.min(.4, n.d / 6) }); } }
  if (L === 3) for (const w of s.second) for (const n of by[w.sec] || []) if (n.b >= w.b && n.b < w.b + w.d) add('note', n.b, w.sec, { second: 1, up: -.5 });
  want.sort((a, b) => b.rank - a.rank || a.b - b.b); const kept = [], gapB = C.chart.gapBeats[level], gapS = C.chart.gapSeconds[level];
  for (const w of want) { if (w.b > last + 4 || w.b < 0) continue; const t = T(w.b), e = T(w.b + w.d), ok = kept.every(k => { const [a, z] = k.b <= w.b ? [k, w] : [w, k], za = a.b + a.d; if (Math.abs(a.b - z.b) < .02) return false; return z.b - za >= (a.d ? Math.max(.5, Math.min(1, gapB)) : gapB) - .02 && T(z.b) - T(za) >= gapS - .001; }); if (ok) kept.push(w); }
  // at least one free bar for the left hand in every eight
  const busy = i => { const a = s.bars[i].b, z = s.bars[i + 1]?.b ?? a + s.bars[i].n; return kept.filter(k => k.b < z - .02 && k.b + k.d > a - .02); }; let run = 0;
  for (let i = 0; i < s.bars.length; i++) { if (busy(i).length) run++; else { run = 0; continue; } if (run >= C.chart.restEvery) { let best = i, bs = 1e9; for (let j = i - 3; j <= i; j++) { const v = busy(j).reduce((m, k) => m + k.rank ** 2 + (k.d ? 6 : 0), 0); if (v < bs) { bs = v; best = j; } } for (const k of busy(best)) kept.splice(kept.indexOf(k), 1); run = i - best; } }
  for (const w of kept) { const t = T(w.b); out.push({ hand: 'left', kind: w.kind, b: w.b, t, d: w.d, dur: w.d ? T(w.b + w.d) - t : 0, sec: w.sec, fam: w.fam, down: w.down, second: w.second, dir: w.kind === 'cue' ? FAMDIR[w.fam] : w.kind === 'cutoff' ? 'down' : undefined }); }
  return out.sort((a, b) => a.t - b.t || (a.hand < b.hand ? 1 : -1)).map((e, i) => ({ ...e, id: i }));
}
/** Places where everybody stops together. */
export function findStops(s) { const on = [...new Set(s.notes.map(n => +(n.b).toFixed(2)))].sort((a, b) => a - b), out = []; let end = 0, i = 0, N = s.notes; for (const b of on) { while (i < N.length && N[i].b < b - .01) { end = Math.max(end, N[i].b + N[i].d); i++; } if (end && b - end > .7) out.push(end); } while (i < N.length) { end = Math.max(end, N[i].b + N[i].d); i++; } out.push(end); return out.map(b => { const c = N.filter(n => n.b < b && n.b + n.d > b - .3 && CUED(n.sec)); const lead = leadAt(s, b - .5), hit = c.find(n => n.sec === lead) || c[0]; return hit && { b, sec: hit.sec }; }).filter(Boolean); }
/** Everything a chart must obey. Returns a list of problems, empty when fine. */
export function checkChart(s, ch, level) {
  const bad = [], R = ch.filter(e => e.hand === 'right'), Lh = ch.filter(e => e.hand === 'left'); for (let i = 1; i < R.length; i++) if (R[i].t - R[i - 1].t < 1 / C.chart.rightPerSecond - .001) bad.push(`right too fast at ${R[i].b}`);
  for (let i = 1; i < Lh.length; i++) { const a = Lh[i - 1], z = Lh[i]; if (z.t < a.t + a.dur + .2) bad.push(`left too tight at ${z.b}`); if (['Easy', 'Medium'].includes(level) && z.b - a.b < .97) bad.push(`left under a beat at ${z.b}`); }
  let run = 0; for (let i = 0; i < s.bars.length; i++) { const a = s.bars[i].b, z = s.bars[i + 1]?.b ?? a + s.bars[i].n; if (Lh.some(k => k.b < z - .02 && k.b + (k.d || 0) > a - .02)) { if (++run >= C.chart.restEvery) bad.push(`no rest by bar ${i + 1}`); } else run = 0; }
  for (const e of Lh) if (e.kind === 'note' && !s.notes.some(n => n.sec === e.sec && Math.abs(n.t - e.t) < .02)) bad.push(`note with no player at ${e.b}`); return bad;
}
