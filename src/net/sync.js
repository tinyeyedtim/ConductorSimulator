// Works out how far apart two clocks are, trusting the quickest round trips most.
export class Sync {
  constructor() { this.s = []; }
  /** sent and got are on this clock, theirs is the other clock's reading in between. */
  add(sent, theirs, got) { const rtt = got - sent; if (!(rtt >= 0)) return; this.s.push({ rtt, off: theirs - (sent + got) / 2 }); if (this.s.length > 40) this.s.shift(); const best = [...this.s].sort((a, b) => a.rtt - b.rtt).slice(0, Math.max(1, Math.ceil(this.s.length / 6))); this.off = best.reduce((m, q) => m + q.off, 0) / best.length; this.rtt = best[0].rtt; }
  /** My time, said in the other clock. */
  to(t) { return t + (this.off || 0); } get ready() { return this.s.length >= 5; }
}
