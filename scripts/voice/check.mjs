#!/usr/bin/env node
// Checks the finished clips in public/voice/ against src/lib/content/voice.ts.
//
//   node scripts/voice/check.mjs              levels and words for every clip
//   node scripts/voice/check.mjs --levels     levels only (fast)
//   node scripts/voice/check.mjs --only a,b   just these lines
//   node scripts/voice/check.mjs --match '^ep\.'   just the lines whose ids match
//   node scripts/voice/check.mjs --dir <folder> --only a   clips in another folder (generate.mjs --out)
//
// Levels: duration, loudness, true peak, full-scale samples, and the level of the first and last
// 50 ms. Words: transcribes each clip with mlx_whisper (whisper-large-v3-turbo) and compares it
// with the words the line says (its `said` form, else its text; numbers either way count the same);
// clips that differ are listed so they can be remade with
// `node scripts/voice/generate.mjs --only <id>` (add a new seed in line-overrides.json if the same
// take comes back). Results are saved to scripts/voice/raw/check.json.
//
// Inside (rule 46): every clip is also scanned for a fault inside it, away from its edges: a dropout, a click
// or a hard splice (scripts/voice/blips.mjs says how it decides). A clip with one fails the check: re-record it.
// Its warnings (a word starting in creak, a stop let go alone between two hushes) are listed, not failed.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findBlips } from './blips.mjs';
import { wordsOf } from './eleven.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
// --dir <folder>: check clips somewhere else (a voice tried with generate.mjs --out)
const OUT = process.argv.includes('--dir') ? process.argv[process.argv.indexOf('--dir') + 1] : join(ROOT, 'public', 'voice');
const SR = 44100;
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const args = process.argv.slice(2);
const LEVELS_ONLY = args.includes('--levels');
const onlyArg = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const ONLY = onlyArg ? new Set(onlyArg.split(',')) : null;
const MATCH = args.includes('--match') ? new RegExp(args[args.indexOf('--match') + 1]) : null;

const { ALL_LINES } = await import(pathToFileURL(join(ROOT, 'src', 'lib', 'content', 'voice.ts')).href);
const lines = ALL_LINES.filter((l) => (!ONLY || ONLY.has(l.id)) && (!MATCH || MATCH.test(l.id)) && existsSync(join(OUT, `${l.id}.mp3`)));

// ------------------------------------------------------------------ levels

const db = (x) => 20 * Math.log10(x + 1e-9);
function decode(path) {
  const b = spawnSync(FFMPEG, ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }).stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
function loudness(path) {
  const err = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-stream_loop', '3', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { maxBuffer: 1 << 28 }).stderr.toString();
  const s = err.slice(err.lastIndexOf('Summary:'));
  return { lufs: Number((s.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1]), tp: Number((s.match(/True peak:\s+Peak:\s+(-?[\d.]+) dBFS/) || [])[1]) };
}
function levels(path) {
  const x = decode(path);
  const n = Math.round(0.05 * SR);
  const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return db(Math.sqrt(s / (b - a))); };
  const pk = (a, b) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return db(m); };
  let full = 0;
  for (const v of x) if (Math.abs(v) >= 0.999) full++;
  const found = findBlips(x);
  return { ms: Math.round((x.length * 1000) / SR), ...loudness(path), fullScale: full,
    headRms: +rms(0, n).toFixed(1), headPeak: +pk(0, n).toFixed(1), tailRms: +rms(x.length - n, x.length).toFixed(1), tailPeak: +pk(x.length - n, x.length).toFixed(1),
    blips: found.faults, warns: found.warnings };
}

const results = {};
for (const l of lines) results[l.id] = { id: l.id, voice: l.voice, text: l.text, ...levels(join(OUT, `${l.id}.mp3`)) };
const vals = Object.values(results);
const max = (k) => Math.max(...vals.map((r) => r[k]));
const min = (k) => Math.min(...vals.map((r) => r[k]));
console.log(`${vals.length} clips  |  duration ${min('ms')}-${max('ms')} ms  |  loudness ${min('lufs')} to ${max('lufs')} LUFS  |  ` +
  `true peak max ${max('tp')} dBTP  |  full-scale samples ${vals.reduce((a, r) => a + r.fullScale, 0)}`);
console.log(`first 50 ms: RMS max ${max('headRms')} dB, peak max ${max('headPeak')} dB  |  last 50 ms: RMS max ${max('tailRms')} dB, peak max ${max('tailPeak')} dB`);
const loudEdges = vals.filter((r) => r.headRms > -40 || r.tailRms > -40);
if (loudEdges.length) console.log(`edges above -40 dB RMS: ${loudEdges.map((r) => `${r.id} (head ${r.headRms}, tail ${r.tailRms})`).join(', ')}`);
const overPeak = vals.filter((r) => r.tp > -1.5 || r.fullScale > 0);
if (overPeak.length) console.log(`OVER the -1.5 dBTP ceiling: ${overPeak.map((r) => `${r.id} ${r.tp}`).join(', ')}`);
// Rule 46: a dropout, a click or a hard splice inside a clip fails the check.
const blipped = vals.filter((r) => r.blips.length);
console.log(`faults inside a clip (rule 46): ${blipped.length ? `${blipped.length} clips, re-record them` : 'none'}`);
for (const r of blipped) for (const f of r.blips) console.log(`  ${r.id}  ${f.t.toFixed(3)} s  ${f.kind} (${f.sure}): ${f.why}`);
if (blipped.length) process.exitCode = 1;
// Warnings, not failures (the model's own voice): a word starting in creak, a stop let go alone between two hushes.
for (const kind of ['creaky start', 'lone burst']) {
  const w = vals.flatMap((r) => r.warns.filter((v) => v.kind === kind).map((v) => ({ id: r.id, ...v })));
  if (w.length) console.log(`warning, ${kind}: ${new Set(w.map((v) => v.id)).size} clips; the worst: ${w.sort((a, b) => b.size - a.size).slice(0, 5).map((v) => `${v.id} ${v.t.toFixed(2)} s`).join(', ')}`);
}

// ------------------------------------------------------------------ words

if (!LEVELS_ONLY) {
  let python;
  try {
    const bin = execFileSync('which', ['mlx_whisper']).toString().trim();
    python = readFileSync(bin, 'utf8').split('\n')[0].replace(/^#!/, '').trim();
  } catch {
    console.log('mlx_whisper not found: skipping the word check');
    process.exit();
  }
  const py = `
import sys, json, mlx_whisper
for f in sys.argv[1:]:
    r = mlx_whisper.transcribe(f, path_or_hf_repo='mlx-community/whisper-large-v3-turbo', language='en', verbose=None, condition_on_previous_text=False)
    print(json.dumps({'f': f, 't': r['text'].strip()}), flush=True)
`;
  const files = lines.map((l) => join(OUT, `${l.id}.mp3`));
  const out = spawnSync(python, ['-I', '-c', py, ...files], { maxBuffer: 1 << 26 }).stdout.toString();
  const heard = {};
  for (const row of out.split('\n').filter((s) => s.startsWith('{'))) {
    const { f, t } = JSON.parse(row);
    heard[f.split('/').pop().slice(0, -4)] = t;
  }

  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const words = (n) => n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ONES[n % 10] : '')
    : n < 1000 ? ONES[Math.floor(n / 100)] + 'hundred' + (n % 100 ? words(n % 100) : '') : String(n);
  // Compare letters only: no spaces (so "semi colon" = "semicolon"), numbers as words (a decimal digit by
  // digit, "a hundred" as "one hundred", and no "and"), and stretched letters squashed ("Hellooo" = "Hello").
  const norm = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/−/g, ' minus ').replace(/%/g, ' percent')
    .replace(/(\d+)\.(\d+)/g, (_, a, b) => `${words(+a)} point ${b.split('').map((d) => ONES[+d]).join(' ')}`)
    .replace(/\d+/g, (d) => words(+d)).replace(/\ba hundred\b/g, 'one hundred').replace(/\band\b/g, '')
    .replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
  const lev = (a, b) => {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return d[b.length];
  };
  const flagged = [];
  for (const l of lines) {
    const h = heard[l.id] ?? '';
    const a = norm(wordsOf(l.said ?? l.text)), b = norm(h); // a [tag] is a direction, never heard
    const sim = 1 - lev(a, b) / Math.max(a.length, b.length, 1);
    results[l.id].heard = h;
    results[l.id].match = +sim.toFixed(3);
    if (sim < 0.9) flagged.push(l.id);
  }
  console.log(`\nword check: ${lines.length - flagged.length}/${lines.length} clips match their text (90% letter match or better)`);
  for (const id of flagged) console.log(`  ${id}  [${results[id].match}]\n    text:  ${results[id].text}\n    heard: ${results[id].heard}`);
  // A 90% match can still pass a clip that lost a short first or last word ("So", "Now") at a cut edge, or a
  // word heard as another ("won" as "want"): the first and last word heard are compared too. (A number may be
  // heard as digits, "forty two" as "42", and "colour" as "color": those count as the same.)
  const wordsIn = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/\d+/g, (d) => ` ${words(+d)} `).replace(/(\w)-(\w)/g, '$1$2').split(/[^a-z]+/).filter(Boolean);
  const endOk = (s, h, last) => {
    const a = last ? s.at(-1) : s[0], b = last ? h.at(-1) : h[0];
    const two = (x) => (last ? x.slice(-2) : x.slice(0, 2)).join('');
    return a === b || two(s) === b || two(h) === a || (!!a && !!b && a.replace(/u/g, '') === b.replace(/u/g, ''));
  };
  const ends = lines.filter((l) => !flagged.includes(l.id)).filter((l) => {
    const s = wordsIn(wordsOf(l.said ?? l.text)), h = wordsIn(heard[l.id] ?? '');
    return !endOk(s, h, false) || !endOk(s, h, true);
  });
  if (ends.length) {
    console.log(`first or last word heard differently (a word cut at an edge, or two words that sound alike): ${ends.length}`);
    for (const l of ends) console.log(`  ${l.id}\n    text:  ${l.said ?? l.text}\n    heard: ${heard[l.id]}`);
  }
}

// (a check of clips elsewhere, --dir, is saved beside them, not over the game's clips' results)
const checkPath = process.argv.includes('--dir') ? join(OUT, 'check.json') : join(HERE, 'raw', 'check.json');
mkdirSync(dirname(checkPath), { recursive: true });
// Merge into earlier results so a levels-only or --only run keeps the other clips' word checks.
const merged = existsSync(checkPath) ? JSON.parse(readFileSync(checkPath, 'utf8')) : {};
for (const [id, r] of Object.entries(results)) merged[id] = { ...(merged[id] || {}), ...r };
for (const id of Object.keys(merged)) if (!ALL_LINES.some((l) => l.id === id)) delete merged[id];
writeFileSync(checkPath, JSON.stringify(merged, null, 1));
