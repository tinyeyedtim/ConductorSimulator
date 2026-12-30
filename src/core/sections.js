// Who sits where, and what each one sounds like. bank/program belong to MuseScore General.
const s = (name, fam, inst, program, o = {}) => ({ name, fam, inst, program, bank: 0, pan: 64, vol: 100, lo: 0, hi: 127, ...o });
export const SECTIONS = {
  violin1: s('First violins', 'high', 'violin', 48, { bank: 20, slow: 49, pizz: 45, trem: 44, gain: 1.35, pan: 34, lo: 55, hi: 103, vol: 106 }),
  violin2: s('Second violins', 'high', 'violin', 48, { bank: 25, slow: 49, pizz: 45, trem: 44, gain: 1.2, pan: 46, lo: 55, hi: 98 }),
  viola: s('Violas', 'high', 'viola', 48, { bank: 30, slow: 49, pizz: 45, trem: 44, gain: 1.2, pan: 76, lo: 48, hi: 91 }),
  cello: s('Cellos', 'low', 'cello', 48, { bank: 40, slow: 49, pizz: 45, trem: 44, gain: 1.4, pan: 92, lo: 36, hi: 81, vol: 106 }),
  bass: s('Basses', 'low', 'bass', 48, { bank: 50, slow: 49, pizz: 45, trem: 44, gain: 1.3, pan: 100, lo: 24, hi: 62 }),
  flute: s('Flutes', 'wood', 'flute', 73, { pan: 56, lo: 59, hi: 98 }), oboe: s('Oboes', 'wood', 'oboe', 68, { pan: 70, lo: 57, hi: 93 }),
  clarinet: s('Clarinets', 'wood', 'clarinet', 71, { pan: 54, lo: 50, hi: 94 }), bassoon: s('Bassoons', 'wood', 'bassoon', 70, { pan: 74, lo: 34, hi: 76 }),
  horn: s('Horns', 'brass', 'horn', 60, { pan: 44, lo: 34, hi: 79 }), trumpet: s('Trumpets', 'brass', 'trumpet', 56, { pan: 80, lo: 52, hi: 86, vol: 92 }),
  trombone: s('Trombones', 'brass', 'trombone', 57, { pan: 88, lo: 34, hi: 74, vol: 94 }), tuba: s('Tuba', 'brass', 'tuba', 58, { pan: 94, lo: 24, hi: 62, vol: 92 }),
  timpani: s('Timpani', 'choir', 'timpani', 47, { gain: 1.3, lo: 36, hi: 60 }), cymbals: s('Percussion', 'choir', 'cymbals', 48, { drum: 1, pan: 70 }),
  choir: s('Choir', 'choir', 'choir', 52, { ooh: 53, gain: 2.1, lo: 40, hi: 84, vol: 104 }), harp: s('Harp', 'color', 'harp', 46, { pan: 38, lo: 23, hi: 103 }),
  piano: s('Piano', 'color', 'piano', 0, { pan: 40, guest: 1 }), sax: s('Saxophones', 'wood', 'sax', 65, { pan: 48, guest: 1 }),
  guitar: s('Guitar', 'color', 'guitar', 25, { pan: 40, guest: 1 }), bassguitar: s('Bass guitar', 'low', 'guitar', 33, { pan: 60, guest: 1 }), kit: s('Drum kit', 'choir', 'kit', 0, { drum: 1, guest: 1 }),
};
export const IDS = Object.keys(SECTIONS), CUED = id => SECTIONS[id].fam !== 'color';
export const FAMDIR = { high: 'left', wood: 'upleft', choir: 'up', brass: 'upright', low: 'right' };
/** General MIDI number to a seat. Returns [section, exact?]. */
export function seatFor(program, drum = false) {
  if (drum) return ['kit', true]; const p = program, near = v => [v, false], is = v => [v, true];
  if (p < 8) return is('piano'); if (p < 16) return near('harp'); if (p < 24) return near('piano'); if (p < 32) return is('guitar'); if (p < 40) return is('bassguitar');
  if (p === 40) return is('violin1'); if (p === 41) return is('viola'); if (p === 42) return is('cello'); if (p === 43) return is('bass'); if (p < 46) return is('violin1'); if (p === 46) return is('harp'); if (p === 47) return is('timpani'); if (p < 52) return is('violin1'); if (p < 55) return is('choir'); if (p === 55) return near('trumpet');
  if (p === 56 || p === 59) return is('trumpet'); if (p === 57) return is('trombone'); if (p === 58) return is('tuba'); if (p === 60) return is('horn'); if (p < 64) return near('trumpet'); if (p < 68) return is('sax'); if (p < 70) return is('oboe'); if (p === 70) return is('bassoon'); if (p === 71) return is('clarinet'); if (p < 80) return is('flute');
  if (p < 88) return near('clarinet'); if (p < 96) return near(p === 91 ? 'choir' : 'violin2'); if (p < 104) return near('harp'); if (p < 112) return near('guitar'); return near('cymbals');
}
