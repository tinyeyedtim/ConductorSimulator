import { Score, build } from './write.js';
// "Snow on the Podium". Gentle waltz in G, 3 beats in a bar. Teaches the basics.
export default function () {
  const s = new Score(3), A = ['G', 'D/F#', 'Em', 'C', 'G/B', 'Am', 'D7', 'D7', 'G', 'D/F#', 'Em', 'C', 'G/D', 'D7', 'G', 'G'], B = ['Em', 'Em', 'Bm', 'Bm', 'C', 'G/B', 'Am', 'D7', 'Em', 'B7/D#', 'C', 'G/B', 'C', 'Cm', 'G/D', 'D7'];
  const oom = (bar, ch, v = 58) => { s.bass(['bass'], bar, ch, [[0, .9]], v + 6, { art: 'pizz' }); s.pad([['violin2', 59, 71], ['viola', 53, 66]], bar, ch, v - 6, { hits: [[1, .5], [2, .5]], art: 'pizz' }); };
  const tune = 'd5/2 b4/1 | a4/2 d5/1 | g5/2 e5/1 | e5/1.5 d5/.5 c5/1 | b4/2 d5/1 | c5/1 b4/1 a4/1 | f#4/1 a4/1 c5/1 | a4/3 | d5/2 b4/1 | a4/2 d5/1 | g5/2 a5/1 | g5/1.5 e5/.5 c5/1 | b4/1 d5/1 g5/1 | f#5/1 e5/1 f#5/1 | g5/3 | -/3';
  oom(0, ['G', 'G', 'D7', 'D7']); s.arp('harp', 0, ['G', 'G', 'D7', 'D7'], 55, 79, .5, 50);
  oom(4, A); s.line('violin1', 4, tune, 78); s.line('clarinet', 11, '-/1 f#4/1 a4/1', 62); s.line('flute', 18, '-/1 b5/.5 d6/.5 b5/.5 g5/.5 | d6/3', 66); s.arp('harp', 18, ['G', 'G'], 55, 86, .5, 52);
  // the middle: cellos sing, oboe answers
  s.pad([['violin2', 59, 71], ['viola', 52, 66]], 20, B, 48); s.bass('bass', 20, B, [[0, 2.8]], 56); s.arp('harp', 20, B, 52, 76, .5, 46);
  s.line('cello', 20, 'e3/2 f#3/1 | g3/2 b3/1 | d4/2 b3/1 | f#3/3 | e3/1 g3/1 c4/1 | d4/2 b3/1 | c4/1 b3/1 a3/1 | d3/3', 88);
  s.line('oboe', 28, 'b4/2 g4/1 | f#4/1 a4/1 b4/1 | c5/2 e5/1 | d5/1.5 c5/.5 b4/1 | c5/1 e5/1 g5/1 | eb5/2 c5/1 | d5/2 b4/1 | a4/3', 82); s.line('cello', 28, 'g3/3 | b3/3 | c4/3 | b3/3 | g3/3 | g3/3 | b3/3 | c4/3', 62);
  s.line('flute', 35, '-/1 d5/.5 f#5/.5 a5/.5 c6/.5', 74);
  // the tune comes back with everyone
  oom(36, A, 66); s.line(['violin1'], 36, tune, 92, { oct: 0 }); s.line('flute', 36, tune, 76, { oct: 1 }); s.arp('harp', 36, A, 50, 86, .5, 56);
  s.line('horn', 36, 'b3/3 | a3/3 | g3/3 | g3/2 a3/1 | b3/3 | c4/3 | d4/3 | c4/2 a3/1 | b3/3 | a3/3 | b3/3 | c4/3 | d4/3 | d4/2 c4/1 | b3/3 | b3/3', 66); s.bass('cello', 36, A, [[0, 2.8]], 70); s.pad([['bassoon', 43, 57], ['clarinet', 60, 72]], 36, A, 52);
  s.line('oboe', 43, '-/1 d5/.5 e5/.5 f#5/1', 72); s.roll(148, 2, 50, 40, 78); s.hit(150, 'tri', 74);
  // goodbye
  s.line('clarinet', 52, 'd5/1 b4/1 g4/1 | e4/1 g4/1 c5/1', 70); s.line('flute', 54, 'b4/.5 d5/.5 g5/.5 b5/.5 d6/1 | g6/3', 74); const E = ['G', 'C', 'G', 'G']; s.pad([['violin2', 59, 71], ['viola', 55, 66], ['violin1', 67, 79]], 52, E, 54); s.bass(['cello', 'bass'], 52, E, [[0, 2.8]], 58); s.arp('harp', 54, ['G'], 43, 79, .25, 58, { shape: 'up' }); s.note('timpani', 165, 1, 43, 58);
  return build({ id: 'waltz', title: 'Snow on the Podium', by: 'Written for this game', mood: 'A gentle waltz. Three beats in every bar.', hall: 'gold', level: 1 }, s, [[0, 126], [156, 122, 1], [166, 92]], 56, {
    lead: [{ b: 0, sec: 'violin2' }, { b: 12, sec: 'violin1' }, { b: 54, sec: 'flute' }, { b: 60, sec: 'cello' }, { b: 84, sec: 'oboe' }, { b: 108, sec: 'violin1' }, { b: 156, sec: 'clarinet' }, { b: 162, sec: 'flute' }],
    swells: [{ b: 24, d: 4, sec: 'violin1' }, { b: 72, d: 5, sec: 'cello' }, { b: 99, d: 5, sec: 'oboe', down: 1 }, { b: 120, d: 5, sec: 'violin1' }, { b: 145, d: 4, sec: 'violin1' }], solos: [{ b: 54, d: 3, sec: 'flute' }], second: [{ b: 108, d: 48, sec: 'horn' }], tail: 1 });
}
