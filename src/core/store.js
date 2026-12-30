// Settings, best scores and your own songs. Everything stays on this device.
import { S } from '../input/devices.js';
export const SET = { volume: 85, echo: 50, slips: .7, speed: 1, tempo: 'fixed', safe: false, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, stop: false, countIn: true, audioDelay: 0, pictureDelay: 0, rumble: true, level: 'Medium', song: 'waltz', halls: {}, pad: {}, learned: false };
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
Object.assign(SET, get('conductor-settings', {})); Object.assign(S, SET.pad, { map: { ...S.map, ...SET.pad.map } });
export const save = () => { SET.pad = { ...S }; put('conductor-settings', SET); };
export const best = (id, level) => get('conductor-best', {})[id + '/' + level], setBest = (id, level, r) => { const b = get('conductor-best', {}), k = id + '/' + level, old = b[k]; if (old && old.score >= r.score) return false; b[k] = r; put('conductor-best', b); return true; };
const db = () => new Promise((ok, no) => { const q = indexedDB.open('conductor-songs', 1); q.onupgradeneeded = () => q.result.createObjectStore('songs', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const act = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('songs', mode), r = f(t.objectStore('songs')); t.oncomplete = () => { ok(r.result); d.close(); }; t.onerror = () => no(t.error); }); };
/** Keeps the file itself plus any beats Tim conducted, and builds the song again when it is opened. */
export const songs = { all: () => act('readonly', s => s.getAll()).catch(() => []), put: v => act('readwrite', s => s.put(v)), del: id => act('readwrite', s => s.delete(id)) };
