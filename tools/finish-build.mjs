// After the build: adds the mock-ups, then refuses to go on if anything private slipped in.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
fs.cpSync('mockups', 'dist/mockups', { recursive: true, filter: f => !path.basename(f).startsWith('_') }); fs.copyFileSync('CREDITS.md', 'dist/CREDITS.md');
const all = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? all(path.join(d, e.name)) : path.join(d, e.name)), files = all('dist');
// The freely licensed recordings may pass, but only if they are exactly the files we checked.
const open = JSON.parse(fs.readFileSync('tools/open-recordings.json', 'utf8')), free = f => open[f.replaceAll('\\', '/').replace(/^dist/, 'public')] === createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const bad = files.filter(f => !free(f)).filter(f => /\.(mp3|wav|flac|m4a|conductor|mid|jfif|htm|env|pem|key)$/i.test(f) || /GAME_PLAN|REUSE_AUDIT|STARTING_PROMPT|songs-private|Inspiration/i.test(f)); if (bad.length) { console.error('Private files in the build:', bad); process.exit(1); }
console.log(`${files.length} files, ${(files.reduce((n, f) => n + fs.statSync(f).size, 0) / 1e6).toFixed(1)} MB`);
