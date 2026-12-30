// Every number worth tuning lives here.
export const C = {
  windows: { perfect: .050, great: .090, good: .140 },           // seconds either side
  windowScale: { Easy: 1.2, Medium: 1.1, Hard: 1, Maestro: .85 },
  localGrace: .03, phoneGrace: .16,                              // how long to wait for a late message before calling a miss
  points: { perfect: 100, great: 75, good: 50, miss: 0 }, weight: { perfect: 1, great: .85, good: .6, miss: 0 }, holdBonus: 60,
  combo: [[50, 4], [25, 3], [10, 2], [0, 1]],
  meter: { start: 80, perfect: 2.4, great: 1.8, good: 1, miss: -6 },
  grades: [[.97, 'S'], [.9, 'A'], [.78, 'B'], [.62, 'C'], [0, 'D']],
  slip: { beats: 1.5, cents: 28, late: .065, loose: .028, cueDb: -5.5, swellDb: -4, squeakDb: -9, linger: .55, maxSections: 2, maxCents: 30, maxLate: .08, maxDb: -6 },
  tempo: { limit: .10, memory: 4, back: .12, trust: .85 /* the rest is a pull back to the written speed */ },
  chart: { rightPerSecond: 4, gapBeats: { Easy: 2, Medium: 1, Hard: .5, Maestro: .25 }, gapSeconds: { Easy: .8, Medium: .5, Hard: .36, Maestro: .27 }, restEvery: 8, minLeadBars: 2, maxHold: 8 },
  choirShare: .10,                                               // Tim's rule: less singing than this means no choir
  lookahead: .12, leadBeats: { Easy: 1.35, Medium: 1.15, Hard: 1, Maestro: .85 }, approach: 2.3, // seconds a note is on the road
};
export const LEVELS = ['Easy', 'Medium', 'Hard', 'Maestro'], VERSION = '0.1.0';
