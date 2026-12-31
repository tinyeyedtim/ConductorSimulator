// The shape every song has inside the game, wherever it came from.
import { C } from '../core/config.js'; import { SECTIONS } from '../core/sections.js';
export const beatTime = (B, b) => { const i = Math.max(0, Math.min(B.length - 2, Math.floor(b))); return B[i] + (b - i) * (B[i + 1] - B[i]); };
export const timeBeat = (B, t) => { let a = 0, z = B.length - 2; while (a < z) { const m = (a + z + 1) >> 1; if (B[m] <= t) a = m; else z = m - 1; } return a + (t - B[a]) / (B[a + 1] - B[a]); };
/** notes come in with either beats (b, d) or seconds (t, len). Fills in the other. */
export function finishSong(s) {
  const B = s.beats; for (const n of s.notes) { if (n.b === undefined) { n.b = timeBeat(B, n.t); n.d = timeBeat(B, n.t + n.len) - n.b; } else { n.t = beatTime(B, n.b); n.len = beatTime(B, n.b + n.d) - n.t; } } s.notes.sort((a, b) => a.t - b.t || a.p - b.p); s.notes.forEach((n, i) => n.id = i);
  s.end ??= Math.max(s.notes.reduce((m, n) => Math.max(m, n.t + n.len), 0), 0); s.secs = [...new Set(s.notes.map(n => n.sec))]; s.lead ??= findLead(s); s.swells ??= findSwells(s); s.solos ??= findRuns(s); s.second ??= []; return s;
}
export function barAt(s, b) { let r = s.bars[0]; for (const q of s.bars) if (q.b <= b + 1e-6) r = q; else break; return r; }
/** Share of the song during which a section sounds. */
export function share(s, sec) { let end = 0, sum = 0; for (const n of s.notes) if (n.sec === sec) { const a = Math.max(end, n.t), z = n.t + n.len; if (z > a) { sum += z - a; end = z; } } return sum / s.end; }
/** The tune: loud, high within its family, moving, and it stays at least two bars. */
export function findLead(s) {
  const out = [], bars = s.bars, W = C.chart.minLeadBars; let last = null; for (let i = 0; i < bars.length; i += W) { const a = bars[i].b, z = bars[i + W]?.b ?? s.beats.length - 1, by = {}; for (const n of s.notes) if (n.b >= a - .05 && n.b < z - .05 && !['timpani', 'cymbals', 'kit', 'bassguitar'].includes(n.sec)) (by[n.sec] ??= []).push(n);
    let best = null, bs = 0; for (const [k, L] of Object.entries(by)) { const on = new Set(L.map(n => Math.round(n.b * 4))), top = L.reduce((m, n) => m + n.p, 0) / L.length, v = L.reduce((m, n) => m + n.v, 0) / L.length, poly = k === 'choir' ? 1 : L.length / on.size, vary = new Set(L.map(n => n.p)).size, busy = Math.min(on.size, (z - a) * 1.6); const q = busy * (v / 80) ** 1.6 * (.5 + top / 100) * (1 / poly ** .7) * Math.min(1, .35 + vary / 6) * (k === last ? 1.25 : 1) * (k === 'choir' && s.choir ? 1.6 : 1) * /* a choir sings in chords, and when it sings the tune is its own */ (SECTIONS[k].fam === 'color' ? .5 : k === 'bass' || k === 'tuba' ? .45 : 1); if (q > bs) { bs = q; best = k; } }
    if (best && best !== last) out.push({ b: a, sec: best }); if (best) last = best; } return out;
}
export const leadAt = (s, b) => { let r = null; for (const l of s.lead) if (l.b <= b + 1e-6) r = l.sec; return r; };
function findSwells(s) { const out = [], L = s.loud; if (!L) return out; const N = Math.floor(s.beats.length - 1), at = b => L[Math.min(L.length - 1, Math.max(0, Math.round(beatTime(s.beats, b) * 20)))]; for (let b = 0; b + 4 < N; b++) { const a = at(b), z = at(b + 4), m = at(b + 2); for (const down of [0, 1]) { const r = down ? a / (z + .01) : z / (a + .01); if (r > 1.9 && (down ? m < a && m > z : m > a && m < z) && (!out.length || b > out.at(-1).b + 10)) { out.push({ b, d: 4, sec: leadAt(s, b), down }); } } } return out.filter(q => q.sec); }
function findRuns(s) { const out = []; let run = []; const end = () => { if (run.length >= 5) { const a = run[0], z = run.at(-1), d = z.b + z.d - a.b; if (d >= 1 && d <= 6) out.push({ b: a.b, d, sec: a.sec }); } run = []; }; let p = null; for (const n of s.notes) { if (n.sec !== leadAt(s, n.b)) continue; if (p && Math.abs(n.b - p.b) < .06) continue; if (p && n.b - p.b < .34 && n.sec === p.sec) { if (!run.length) run = [p]; run.push(n); } else end(); p = n; } end(); return out; }
