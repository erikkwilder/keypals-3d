#!/usr/bin/env node
// Makes the spoken voice lines, with a local voice model on this Mac (scripts/voice/local_tts.py) or,
// if asked, with ElevenLabs.
//
//   node scripts/voice/generate.mjs                 make every line that is missing or whose words changed
//   node scripts/voice/generate.mjs --learn         the same, and also every Learn line not yet made locally
//   node scripts/voice/generate.mjs --only id1,id2  remake these lines (even if they exist)
//   node scripts/voice/generate.mjs --voice kid-a   limit to one voice
//   node scripts/voice/generate.mjs --match '^ep\.frac'   limit to ids matching a pattern
//   node scripts/voice/generate.mjs --force         remake everything selected
//   node scripts/voice/generate.mjs --engine elevenlabs   use the older ElevenLabs model instead (costs credits; off by default)
//   node scripts/voice/generate.mjs --engine eleven       use Eleven v4 for every selected line whose voice has an `eleven` block
//   node scripts/voice/generate.mjs --engine eleven --eleven-voice <id> --only <id> --out <dir>
//                                                   try another Eleven voice on a line: clips go to <dir>, nothing
//                                                   in the repo changes (no made.json, no manifest); add
//                                                   --say '[warmly] the words' to try other words or tags
//   node scripts/voice/generate.mjs --process-only  redo the trim/fade/level pass from scripts/voice/raw/
//   node scripts/voice/generate.mjs --dry-run       show what would be made
//
// Lines come from src/lib/content/voice.ts (ALL_LINES); the voice reads each line's `said` words (its
// shown `text` when it has none). Voices come from scripts/voice/voices.json: `local` names a voice in
// local_tts.py, `voice_id` and `settings` an ElevenLabs voice. Per-line fixes (another seed, other
// spoken words, a slower `speed` for the local model) go in scripts/voice/line-overrides.json. scripts/voice/made.json remembers what each
// clip was made from (engine, voice, words), so changed words are remade and nothing else is.
//
// Raw takes land in scripts/voice/raw/ (local ones in raw/local/<id>__<hash>.wav). Processed clips go
// to public/voice/<id>.mp3 and durations to src/lib/content/voice-manifest.json.
//
// Needs: Node 22+, ffmpeg on PATH or at /opt/homebrew/bin/ffmpeg. Local: the venv and models in
// ~/.cache/keypals-voice (see local_tts.py). ElevenLabs: a key in ~/.keys/elevenlabs.key (or
// ELEVENLABS_API_KEY). No npm packages.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
import { wordsOf, elevenRequest, elevenCost, elevenSpeak } from './eleven.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const RAW = join(HERE, 'raw');
const OUT = join(ROOT, 'public', 'voice');
const MANIFEST = join(ROOT, 'src', 'lib', 'content', 'voice-manifest.json');
const VOICE_TS = join(ROOT, 'src', 'lib', 'content', 'voice.ts');

const MODEL = 'eleven_multilingual_v2';
const FORMAT = 'mp3_44100_128';
const MIN_CREDITS = 20000; // other projects share the account: never dip below this
const CREDITS_PER_CHAR = 0.4; // measured on this account; only used for the estimate
const CONCURRENCY = 3;

// Processing targets
const SR = 44100;
const FRAME = 220; // 5 ms analysis frames
const FRAME_MS = 5;
const SILENCE_DB = -62; // "sound" means a frame louder than this
const GAP_FRAMES = 12; // quiet runs shorter than 60 ms stay inside a sound island
const LEAD_MS = 40; // silence kept before the first sound
const LEAD_MAX_MS = 600; // the most quiet (near-silence, a ducked breath) kept before the first word
const TAIL_MS = 35; // kept after the last word decays below SILENCE_DB, so the fade-out covers the decay, not the word
const FADE_IN_MS = 10;
const FADE_OUT_MS = 40;
// The brief asked for about -18 LUFS. These voices are peaky (true peak sits 18-22 dB over their
// loudness), so with one linear gain and the -1.5 dBTP ceiling, 105 of 166 clips could not reach
// -18. -20 keeps 117 clips on target and the rest within about 3 LU of it.
const TARGET_LUFS = -20;
const MAX_TRUE_PEAK = -1.5;
const TP_HEADROOM = 0.2; // extra room for mp3 overshoot; checked again after encoding
const BREATH_DUCK_DB = -15;

const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';

// ------------------------------------------------------------------ args

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const FORCE = flag('--force');
// The engine: --engine for every line, else each voice's own (`engine` in voices.json; "eleven" is Eleven v4), else local.
const ENGINE_ARG = opt('--engine');
if (ENGINE_ARG && !['local', 'elevenlabs', 'eleven'].includes(ENGINE_ARG)) throw new Error(`--engine: local, elevenlabs or eleven, not "${ENGINE_ARG}"`);
const ELEVEN_VOICE = opt('--eleven-voice'); // try another Eleven voice id (with --out)
const ELEVEN_MODEL_ARG = opt('--model'); // eleven_v4 (default) or eleven_v4_turbo
const SCRATCH = opt('--out'); // write clips and raw takes here and leave the repo alone
// a run that would spend more than this stops before it starts (switching a voice to Eleven makes every one
// of its lines stale at once): --max-credits <n> to allow more
const MAX_CREDITS = Number(opt('--max-credits') ?? 2000);
const SAY = SCRATCH ? opt('--say') : undefined; // with --out and one --only line: other words to try it with (tags too)
const LEARN = flag('--learn');
const DRY = flag('--dry-run');
const PROCESS_ONLY = flag('--process-only');
const ONLY = opt('--only') ? new Set(opt('--only').split(',').map((s) => s.trim()).filter(Boolean)) : null;
const ONLY_VOICE = opt('--voice');
const MATCH = opt('--match') ? new RegExp(opt('--match')) : null; // only ids matching this pattern

// ------------------------------------------------------------------ inputs

async function loadLines() {
  try {
    const mod = await import(pathToFileURL(VOICE_TS).href);
    return mod.ALL_LINES;
  } catch {
    // Older Node without type stripping: drop the type syntax this file uses and evaluate it.
    let src = readFileSync(VOICE_TS, 'utf8');
    src = src.replace(/^export type .*$/gm, '');
    src = src.replace(/:\s*(\[string, string\]\[\]|Record<string, string>|Line\[\]|Line|VoiceId|string)(?=\s*[,)=])/g, '');
    src = src.replace(/^export /gm, '');
    return new Function(`${src}\nreturn ALL_LINES;`)();
  }
}

const readJson = (p, fallback) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);
const VOICES = readJson(join(HERE, 'voices.json'));
const OVERRIDES = readJson(join(HERE, 'line-overrides.json'), {});
const MADE_PATH = join(HERE, 'made.json');
const MADE = readJson(MADE_PATH, {});
const LOCAL_RAW = join(RAW, 'local');
const PYTHON = existsSync('/opt/homebrew/bin/python3') ? '/opt/homebrew/bin/python3' : 'python3';
/** the Learn episode lines: the coach's (ep.*) and the buddies' (bv.*) */
const isLearn = (id) => id.startsWith('ep.') || id.startsWith('bv.');
const engineOf = (line) => ENGINE_ARG || VOICES[line.voice]?.engine || 'local';
/** the Eleven v4 settings for a line: its voice's `eleven` block, a per-line `settings` fix, the command line */
function elevenCfg(line) {
  const o = OVERRIDES[line.id] || {};
  return { ...(VOICES[line.voice]?.eleven || {}), ...(o.settings || {}),
    ...(ELEVEN_VOICE ? { voice_id: ELEVEN_VOICE } : {}), ...(ELEVEN_MODEL_ARG ? { model: ELEVEN_MODEL_ARG } : {}) };
}

function apiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const p = join(homedir(), '.keys', 'elevenlabs.key');
  if (!existsSync(p)) throw new Error('No ElevenLabs key: set ELEVENLABS_API_KEY or create ~/.keys/elevenlabs.key');
  return readFileSync(p, 'utf8').trim();
}

// A stable seed per line, so a rerun of the same text and settings gives the same take.
const seedFor = (id) => createHash('sha1').update(id).digest().readUInt32BE(0) % 4000000000;

/** The words the voice reads: a fix from line-overrides.json, else the line's spoken form, else its text. */
const spoken = (line) => (SAY && ONLY?.has(line.id) ? SAY : (OVERRIDES[line.id] || {}).text || line.said || line.text);
/** What this line's engine is sent: Eleven v4 reads [tags] as directions; every other voice would say them. */
const sayFor = (line) => (engineOf(line) === 'eleven' ? spoken(line) : wordsOf(spoken(line)));
/** What a clip is made from; a clip made from something else is remade. */
function recipe(line) {
  const v = VOICES[line.voice] || {};
  const o = OVERRIDES[line.id] || {};
  const engine = engineOf(line);
  if (engine === 'eleven') {
    const { url, body } = elevenRequest(elevenCfg(line), spoken(line), o.seed ?? seedFor(line.id));
    const voice = url.split('/text-to-speech/')[1].split('?')[0];
    const h = createHash('sha1').update(JSON.stringify(['eleven', voice, body])).digest('hex').slice(0, 10);
    return { engine, voice, model: body.model_id, settings: body.voice_settings, seed: body.seed, h };
  }
  const who = engine === 'local' ? v.local : v.voice_id;
  const h = createHash('sha1').update([engine, who, sayFor(line), o.seed ?? '', JSON.stringify(o.settings || {})].join('|') + (o.speed != null ? `|${o.speed}` : '')).digest('hex').slice(0, 10);
  return { engine, voice: who, h };
}

function requestFor(line) {
  const v = VOICES[line.voice];
  if (!v) throw new Error(`voices.json has no entry for voice "${line.voice}"`);
  const o = OVERRIDES[line.id] || {};
  return {
    voiceId: v.voice_id,
    body: {
      text: sayFor(line),
      model_id: MODEL,
      voice_settings: { ...v.settings, ...(o.settings || {}) },
      seed: o.seed ?? seedFor(line.id),
    },
  };
}

// ------------------------------------------------------------------ ElevenLabs

async function api(path, init = {}) {
  const res = await fetch(`https://api.elevenlabs.io${path}`, {
    ...init,
    headers: { 'xi-api-key': apiKey(), ...(init.headers || {}) },
  });
  return res;
}

async function remainingCredits() {
  const res = await api('/v1/user/subscription');
  if (!res.ok) throw new Error(`subscription check failed: ${res.status} ${await res.text()}`);
  const s = await res.json();
  return { remaining: s.character_limit - s.character_count, used: s.character_count, limit: s.character_limit };
}

async function tts(line) {
  if (engineOf(line) === 'eleven') {
    const r = recipe(line);
    const out = await elevenSpeak(apiKey(), elevenRequest(elevenCfg(line), spoken(line), r.seed));
    return { ...out, chars: elevenCost(elevenCfg(line), spoken(line)).chars };
  }
  const { voiceId, body } = requestFor(line);
  for (let attempt = 1; ; attempt++) {
    const res = await api(`/v1/text-to-speech/${voiceId}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      const cost = Number(res.headers.get('character-cost') || 0);
      return { buf, cost, chars: body.text.length };
    }
    const text = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await new Promise((r) => setTimeout(r, 1500 * attempt));
      continue;
    }
    throw new Error(`TTS failed for ${line.id}: ${res.status} ${text.slice(0, 300)}`);
  }
}

// ------------------------------------------------------------------ the local model

/** Make the raw takes for these lines in one run of local_tts.py (each model loads once). */
function localTakes(lines) {
  mkdirSync(LOCAL_RAW, { recursive: true });
  const jobs = lines.map((l) => {
    const v = VOICES[l.voice];
    if (!v?.local) throw new Error(`voices.json: voice "${l.voice}" has no local voice`);
    const o = OVERRIDES[l.id] || {};
    return { id: `${l.id}__${recipe(l).h}`, text: wordsOf(spoken(l)), voice: v.local, ...(o.seed != null ? { seed: o.seed } : {}), ...(o.speed != null ? { speed: o.speed } : {}) };
  });
  const jobsPath = join(LOCAL_RAW, 'jobs.json');
  writeFileSync(jobsPath, JSON.stringify(jobs, null, 1));
  const r = spawnSync(PYTHON, [join(HERE, 'local_tts.py'), '--in', jobsPath, '--out', LOCAL_RAW], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('local_tts.py failed');
}
const localRaw = (line) => join(LOCAL_RAW, `${line.id}__${recipe(line).h}.wav`);

// ------------------------------------------------------------------ audio helpers

function decode(path) {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], {
    maxBuffer: 1 << 28,
  });
  if (r.status !== 0) throw new Error(`ffmpeg decode failed for ${path}: ${r.stderr}`);
  const b = r.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}

// The local model speaks at 24 kHz: its clips are kept at 24 kHz, 48 kbps (half the size, nothing lost).
// Eleven v4 clips are kept the same way, so they sound and measure like the clips beside them; the older
// ElevenLabs clips keep their 128 kbps.
const outRate = (engine) => (engine === 'elevenlabs' ? ['-b:a', '128k'] : ['-ar', '24000', '-b:a', '48k']);
let OUT_RATE = outRate('local');
function encode(samples, path) {
  const input = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const r = spawnSync(
    FFMPEG,
    ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0',
      '-map_metadata', '-1', '-c:a', 'libmp3lame', ...OUT_RATE, path],
    { input, maxBuffer: 1 << 28 },
  );
  if (r.status !== 0) throw new Error(`ffmpeg encode failed for ${path}: ${r.stderr}`);
}

// Integrated loudness and true peak via ffmpeg's EBU R128 meter. Short clips are looped to at
// least 3 s first: the meter needs 400 ms blocks, and looping keeps the reading equal to the
// clip's own loudness instead of mixing in silence.
function loudness(samples) {
  const reps = Math.max(1, Math.ceil((3 * SR) / samples.length));
  const looped = new Float32Array(samples.length * reps);
  for (let i = 0; i < reps; i++) looped.set(samples, i * samples.length);
  const input = Buffer.from(looped.buffer);
  const r = spawnSync(
    FFMPEG,
    ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0',
      '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { input, maxBuffer: 1 << 28 },
  );
  const err = r.stderr.toString();
  const summary = err.slice(err.lastIndexOf('Summary:'));
  const I = Number((summary.match(/I:\s+(-?[\d.]+|-inf) LUFS/) || [])[1]);
  const tpMatch = summary.match(/True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/);
  const TP = tpMatch ? Number(tpMatch[1]) : NaN;
  return { I, TP };
}

const db = (x) => 20 * Math.log10(x + 1e-9);

function frameDb(x) {
  const n = Math.floor(x.length / FRAME);
  const out = new Float64Array(n);
  for (let f = 0; f < n; f++) {
    let s = 0;
    for (let i = f * FRAME; i < (f + 1) * FRAME; i++) s += x[i] * x[i];
    out[f] = db(Math.sqrt(s / FRAME));
  }
  return out;
}

// Zero-crossing rate over a sample range: breath noise crosses zero far more often than voiced
// sound (hums, vowels), which keeps "Mmm" and "Hmm" from being mistaken for breaths.
function zcr(x, a, b) {
  let c = 0;
  for (let i = a + 1; i < b; i++) if ((x[i] >= 0) !== (x[i - 1] >= 0)) c++;
  return c / Math.max(1, b - a);
}

// Sound islands: runs of frames above SILENCE_DB, joined across quiet gaps under 60 ms.
function islands(fdb) {
  const out = [];
  let cur = null;
  let quiet = 0;
  for (let f = 0; f < fdb.length; f++) {
    if (fdb[f] > SILENCE_DB) {
      if (cur && quiet < GAP_FRAMES) cur.end = f;
      else {
        cur = { start: f, end: f };
        out.push(cur);
      }
      quiet = 0;
    } else quiet++;
  }
  for (const s of out) {
    s.max = -200;
    for (let f = s.start; f <= s.end; f++) s.max = Math.max(s.max, fdb[f]);
    s.frames = s.end - s.start + 1;
  }
  return out;
}

const raisedCos = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

function processClip(id, rawPath, outPath, oneWord = false, engine = 'local') {
  OUT_RATE = outRate(engine); // (processClip runs start to end without yielding, so this cannot leak between lines)
  const x = decode(rawPath);
  // Judge levels as they will sound after leveling: raw takes arrive anywhere from about -30 to
  // -42 LUFS, so the -62 dB "silence" line is applied on the leveled scale, not the raw one.
  const raw = loudness(x);
  const offset = TARGET_LUFS - raw.I;
  const fdb = frameDb(x).map((v) => v + offset);
  const isl = islands(fdb);
  if (!isl.length) throw new Error(`${id}: no sound found`);
  const allIsl = isl.map((s) => ({ ...s }));
  const peak = Math.max(...isl.map((s) => s.max));
  const notes = [];
  const lastFrame = fdb.length - 1;
  // A breath is quiet (24 dB under the loudest frame), noisy (high zero-crossing rate, unlike a
  // hum) and, after the last word, at least 100 ms long so a final "t" or "p" release is kept.
  const isBreath = (s, minMs = 100) => {
    const z = zcr(x, s.start * FRAME, (s.end + 1) * FRAME);
    return s.frames * FRAME_MS >= minMs && s.max < peak - 24 && z > 0.08;
  };

  // A blip of 80 ms or less that never gets above -50 dB (30 dB under the target loudness), cut off
  // from the words by silence: too faint to be part of a word, but it would stretch the clip.
  const isFaint = (s) => s.frames * FRAME_MS <= 80 && s.max < TARGET_LUFS - 30;
  // A murmur or hiss of any length that never comes within 30 dB of the loudest frame, with 100 ms or
  // more of silence between it and the words: not part of a word (a word's soft "h" or "th" is joined to
  // its vowel), but it would hold the clip open. A lone count word kept one second of it before "twenty".
  const STRAY_GAP = 20; // frames of 5 ms
  const isStray = (s, gap) => s.max < peak - 30 && gap >= STRAY_GAP;

  // Trailing junk: a burst cut off by the end of the file (the truncated inhale), or a breath.
  while (isl.length > 1) {
    const s = isl[isl.length - 1];
    const truncated = s.end >= lastFrame - 1 && s.frames * FRAME_MS <= 120;
    if (truncated) notes.push(`cut end burst ${s.frames * FRAME_MS}ms@${s.max.toFixed(0)}dB`);
    else if (isBreath(s)) notes.push(`cut end breath ${s.frames * FRAME_MS}ms@${s.max.toFixed(0)}dB`);
    else if (isFaint(s)) notes.push(`cut faint end blip ${s.frames * FRAME_MS}ms@${s.max.toFixed(0)}dB`);
    else if (isStray(s, s.start - isl[isl.length - 2].end)) notes.push(`cut stray end ${s.frames * FRAME_MS}ms@${s.max.toFixed(0)}dB`);
    else break;
    isl.pop();
  }
  // A burst that follows a short silence can merge into the last island; if that island runs into
  // the end of the file, cut it at its last quiet run (20 ms or more) in the final 200 ms.
  let tailStop = x.length; // the tail may not run past a burst cut out of the last island
  {
    const s = isl[isl.length - 1];
    if (s.end >= lastFrame - 1) {
      // First look for a burst in the last 60 ms that jumps 12 dB or more above a quiet stretch.
      let m = lastFrame;
      for (let f = lastFrame; f > lastFrame - 12; f--) if (fdb[f] > fdb[m]) m = f;
      const before = Array.from(fdb.slice(Math.max(0, m - 20), Math.max(0, m - 6))).sort((a, b) => a - b);
      const base = before.length ? before[Math.floor(before.length / 2)] : 0;
      if (before.length && base < -45 && fdb[m] - base > 12) {
        let k = m;
        while (k > s.start && fdb[k - 1] > base + 3) k--;
        notes.push(`cut end burst ${(lastFrame - k + 1) * FRAME_MS}ms@${fdb[m].toFixed(0)}dB over ${base.toFixed(0)}dB`);
        s.end = k - 1;
        tailStop = k * FRAME;
      }
    }
    if (s.end >= lastFrame - 1) {
      let quiet = 0;
      for (let f = s.end; f > s.start && f >= lastFrame - 40; f--) {
        if (fdb[f] <= SILENCE_DB) quiet++;
        else if (quiet >= 4) {
          notes.push(`cut end burst after ${quiet * FRAME_MS}ms gap`);
          tailStop = (f + 1 + Math.floor(quiet / 2)) * FRAME;
          s.end = f;
          break;
        } else quiet = 0;
      }
    }
  }
  // Leading breath before the first word.
  while (isl.length > 1 && (isBreath(isl[0], 30) || isFaint(isl[0]) || isStray(isl[0], isl[1].start - isl[0].end))) {
    notes.push(`cut lead ${isFaint(isl[0]) ? 'blip' : isBreath(isl[0], 30) ? 'breath' : 'stray'} ${isl[0].frames * FRAME_MS}ms@${isl[0].max.toFixed(0)}dB`);
    isl.shift();
  }

  // A line of one word (a count word, said as a cookie is counted): the take often holds a second of
  // murmur or near-silence before the word, joined to it by noise just over the silence line, so the word
  // came late after a tap and the next count cut it off. Keep only the word: on levels averaged over 25 ms,
  // out from its loudest moment over anything within 42 dB of it (a soft "th", a fading "n"), across dips
  // of up to 80 ms (the hush before the "t" of "seventeen"), and no further.
  if (oneWord) {
    const sm = fdb.map((_, f) => {
      let e = 0, n = 0;
      for (let k = Math.max(0, f - 2); k <= Math.min(fdb.length - 1, f + 2); k++) { e += 10 ** (fdb[k] / 10); n++; }
      return 10 * Math.log10(e / n + 1e-20);
    });
    const top = Math.max(...sm);
    const near = (f) => sm[f] > top - 42;
    let a = sm.indexOf(top), b = a;
    for (let gap = 0, f = a - 1; f >= isl[0].start; f--) { if (near(f)) { a = f; gap = 0; } else if (++gap > 16) break; }
    for (let gap = 0, f = b + 1; f <= isl[isl.length - 1].end; f++) { if (near(f)) { b = f; gap = 0; } else if (++gap > 16) break; }
    if (a > isl[0].start || b < isl[isl.length - 1].end) notes.push(`one word: kept ${a * FRAME_MS}-${(b + 1) * FRAME_MS}ms`);
    while (isl.length > 1 && isl[0].end < a) isl.shift();
    while (isl.length > 1 && isl[isl.length - 1].start > b) isl.pop();
    isl[0] = { ...isl[0], start: Math.max(isl[0].start, a) };
    isl[isl.length - 1] = { ...isl[isl.length - 1], end: Math.min(isl[isl.length - 1].end, b) };
    for (const s of [isl[0], isl[isl.length - 1]]) s.frames = s.end - s.start + 1;
  }
  // The quiet before the first word (the model's near-silence and a ducked breath) is the pause a child hears
  // between two lines: half a second is typical, but some takes held 1.5 s. Keep at most LEAD_MAX_MS of it.
  {
    const onset = fdb.findIndex((v, f) => f >= isl[0].start && v > peak - 35);
    const keepFrom = onset - Math.round(LEAD_MAX_MS / FRAME_MS);
    if (onset > 0 && keepFrom > isl[0].start) {
      notes.push(`lead held to ${LEAD_MAX_MS}ms (was ${(onset - isl[0].start) * FRAME_MS}ms)`);
      while (isl.length > 1 && isl[0].end < keepFrom) isl.shift();
      isl[0] = { ...isl[0], start: Math.max(isl[0].start, keepFrom) };
      isl[0].frames = isl[0].end - isl[0].start + 1;
    }
  }
  const first = isl[0];
  const last = isl[isl.length - 1];
  const s0 = first.start * FRAME;
  // Keep TAIL_MS of decay, but never reach into a burst or breath that was cut off above.
  const dropped = allIsl.find((s) => s.start > last.end);
  const tailLimit = Math.min(tailStop, dropped ? dropped.start * FRAME - Math.round(0.01 * SR) : x.length);
  const e0 = Math.max((last.end + 1) * FRAME, Math.min(x.length, tailLimit, (last.end + 1) * FRAME + Math.round((TAIL_MS * SR) / 1000)));
  const lead = Math.round((LEAD_MS * SR) / 1000);
  const from = Math.max(0, s0 - lead);
  const pad = lead - (s0 - from); // add digital silence if the take started early
  const y = new Float32Array(pad + (e0 - from));
  y.set(x.subarray(from, e0), pad);

  // Duck breaths between words (quiet, noisy islands) instead of letting the level pass lift them. (The first
  // island too: what is left of a breath when the lead was held short. Speech is never quiet enough to count.)
  for (let k = 0; k < isl.length - 1; k++) {
    const s = isl[k];
    if (!isBreath(s) || s.frames * FRAME_MS > 800) continue;
    const a = s.start * FRAME - from + pad;
    const b = (s.end + 1) * FRAME - from + pad;
    const g = 10 ** (BREATH_DUCK_DB / 20);
    const w = Math.min(441, Math.floor((b - a) / 2));
    for (let i = a; i < b; i++) {
      const edge = Math.min(i - a, b - 1 - i);
      const t = edge < w ? raisedCos(edge / w) : 1;
      y[i] *= 1 - (1 - g) * t;
    }
    notes.push(`ducked breath at ${Math.round(((a - pad) * 1000) / SR)}ms`);
  }

  // Clicks taken out (line-overrides.json "declick": seconds in the finished clip, where blips.mjs found a click in a
  // hush, never in a word): the sharpest jump within 3 ms of each is faded out over 3 ms, 0.5 ms each way.
  for (const at of (OVERRIDES[id] || {}).declick || []) {
    const d2 = (i) => Math.abs(y[i + 1] - 2 * y[i] + y[i - 1]);
    let p = Math.round(at * SR);
    for (let i = Math.max(1, p - Math.round(0.003 * SR)); i <= Math.min(y.length - 2, p + Math.round(0.003 * SR)); i++) if (d2(i) > d2(p)) p = i;
    const a = p - Math.round(0.001 * SR), b = p + Math.round(0.002 * SR), r = Math.round(0.0005 * SR);
    for (let i = Math.max(0, a - r); i < Math.min(y.length, b + r); i++) {
      y[i] *= i < a ? 0.5 + 0.5 * Math.cos((Math.PI * (i - (a - r))) / r) : i >= b ? 0.5 - 0.5 * Math.cos((Math.PI * (i - b)) / r) : 0;
    }
    notes.push(`click faded out at ${(p / SR).toFixed(3)}s`);
  }

  // Fades.
  const fi = Math.round((FADE_IN_MS * SR) / 1000);
  const fo = Math.round((FADE_OUT_MS * SR) / 1000);
  for (let i = 0; i < fi && i < y.length; i++) y[i] *= raisedCos(i / fi);
  for (let i = 0; i < fo && i < y.length; i++) y[y.length - 1 - i] *= raisedCos(i / fo);

  // One linear gain to the target loudness, held under the true-peak ceiling.
  const pre = loudness(y);
  let gain = Math.min(TARGET_LUFS - pre.I, MAX_TRUE_PEAK - TP_HEADROOM - pre.TP);
  // The mp3 shifts loudness and peaks a little, so measure the encoded file and correct.
  let check;
  let used;
  const encodeAt = (dB) => {
    const g = 10 ** (dB / 20);
    const z = new Float32Array(y.length);
    for (let i = 0; i < y.length; i++) z[i] = y[i] * g;
    encode(z, outPath);
    used = dB;
    return measure(outPath);
  };
  for (let attempt = 0; attempt < 5; attempt++) {
    check = encodeAt(gain);
    if (check.tp > MAX_TRUE_PEAK || check.maxAbs >= 0.999) {
      gain -= Math.max(0.2, check.tp - MAX_TRUE_PEAK + 0.1);
      continue;
    }
    const up = Math.min(TARGET_LUFS - check.lufs, MAX_TRUE_PEAK - 0.1 - check.tp);
    if (up > 0.15) {
      gain += up;
      continue;
    }
    break;
  }
  if (check.tp > MAX_TRUE_PEAK || check.maxAbs >= 0.999) check = encodeAt(used - 1);
  return { id, gain: +used.toFixed(2), rawLufs: raw.I, notes, ...check };
}

// Final-file checks: duration, edge levels, sample and true peak, loudness.
function measure(path) {
  const x = decode(path);
  const n50 = Math.round(0.05 * SR);
  const rms = (a, b) => {
    let s = 0;
    for (let i = a; i < b; i++) s += x[i] * x[i];
    return db(Math.sqrt(s / Math.max(1, b - a)));
  };
  const pk = (a, b) => {
    let m = 0;
    for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i]));
    return m;
  };
  let full = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) >= 0.999) full++;
  const { I, TP } = loudness(x);
  return {
    ms: Math.round((x.length * 1000) / SR),
    lufs: +I.toFixed(1),
    tp: +TP.toFixed(2),
    maxAbs: +pk(0, x.length).toFixed(4),
    fullScale: full,
    head50Rms: +rms(0, n50).toFixed(1),
    head50Peak: +db(pk(0, n50)).toFixed(1),
    tail50Rms: +rms(x.length - n50, x.length).toFixed(1),
    tail50Peak: +db(pk(x.length - n50, x.length)).toFixed(1),
  };
}

// ------------------------------------------------------------------ main

async function pool(items, n, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]);
  });
  await Promise.all(workers);
}

async function main() {
  const OUT_DIR = SCRATCH || OUT;
  const ELEVEN_RAW = SCRATCH ? join(SCRATCH, 'raw') : join(RAW, 'eleven');
  mkdirSync(RAW, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(ELEVEN_RAW, { recursive: true });
  const lines = await loadLines();
  const ids = new Set(lines.map((l) => l.id));
  if (ONLY) for (const id of ONLY) if (!ids.has(id)) throw new Error(`--only: unknown line id "${id}"`);

  // (a voice with no voice for this engine is left alone: the Keypals' own ElevenLabs lines, which the game no longer plays)
  const canMake = (l) => { const e = engineOf(l); return !!(e === 'local' ? VOICES[l.voice]?.local : e === 'eleven' ? elevenCfg(l).voice_id : VOICES[l.voice]?.voice_id); };
  const selected = lines.filter((l) => (!ONLY || ONLY.has(l.id)) && (!ONLY_VOICE || l.voice === ONLY_VOICE) && (!MATCH || MATCH.test(l.id)) && canMake(l));
  // stale: made before from other words or another voice (or, with --learn, a Learn line not made here yet)
  const stale = (l) => (MADE[l.id] ? MADE[l.id].h !== recipe(l).h : LEARN && isLearn(l.id));
  const rawOf = (l) => { const e = engineOf(l); return e === 'local' ? localRaw(l) : e === 'eleven' ? join(ELEVEN_RAW, `${l.id}__${recipe(l).h}.mp3`) : join(RAW, `${l.id}.mp3`); };
  const todo = PROCESS_ONLY
    ? selected.filter((l) => existsSync(rawOf(l)))
    : selected.filter((l) => FORCE || ONLY || SCRATCH || !existsSync(join(OUT_DIR, `${l.id}.mp3`)) || stale(l));

  const paid = todo.filter((l) => engineOf(l) !== 'local');
  const local = todo.filter((l) => engineOf(l) === 'local');
  const chars = paid.reduce((a, l) => a + sayFor(l).length, 0);
  const credits = paid.reduce((a, l) => a + (engineOf(l) === 'eleven' ? elevenCost(elevenCfg(l), spoken(l)).credits : sayFor(l).length * CREDITS_PER_CHAR), 0);
  console.log(`${lines.length} lines; ${todo.length} to ${PROCESS_ONLY ? 'reprocess' : 'make'}: ${local.length} local, ${paid.length} ElevenLabs` +
    (PROCESS_ONLY || !paid.length ? '' : ` (${chars} characters, about ${Math.round(credits)} credits)`));
  if (DRY) {
    for (const l of todo) console.log(`  ${l.id}  [${l.voice}, ${engineOf(l)}]  ${sayFor(l)}`);
    return;
  }
  if (paid.length && !PROCESS_ONLY && credits > MAX_CREDITS) {
    console.error(`Stopping: this run would spend about ${Math.round(credits)} credits, over --max-credits ${MAX_CREDITS}. Check it with --dry-run, narrow it with --match, or raise --max-credits.`);
    process.exit(2);
  }
  if (local.length && !PROCESS_ONLY) localTakes(local);

  let spent = 0;
  let sent = 0;
  if (paid.length && !PROCESS_ONLY) {
    const before = await remainingCredits();
    console.log(`credits remaining before: ${before.remaining} of ${before.limit}`);
    if (before.remaining < MIN_CREDITS) {
      console.error(`Stopping: fewer than ${MIN_CREDITS} credits remain (other projects share this account).`);
      process.exit(2);
    }
  }

  const results = [];
  let done = 0;
  await pool(todo, PROCESS_ONLY || !paid.length ? 1 : CONCURRENCY, async (line) => {
    const rawPath = rawOf(line);
    if (!PROCESS_ONLY && engineOf(line) !== 'local') {
      const { buf, cost, chars: c } = await tts(line);
      writeFileSync(rawPath, buf);
      spent += cost;
      sent += c;
      appendFileSync(join(SCRATCH || RAW, 'costs.log'), `${new Date().toISOString()}\t${line.id}\t${engineOf(line)}\t${c} chars\t${cost}\n`);
    }
    const r = processClip(line.id, rawPath, join(OUT_DIR, `${line.id}.mp3`), !/\s/.test(wordsOf(spoken(line)).trim()), engineOf(line));
    r.voice = line.voice;
    results.push(r);
    if (!SCRATCH) MADE[line.id] = recipe(line);
    if (!SCRATCH && done % 20 === 19) writeFileSync(MADE_PATH, JSON.stringify(MADE, null, 1) + '\n');
    done++;
    console.log(`[${done}/${todo.length}] ${line.id.padEnd(22)} ${String(r.ms).padStart(5)}ms ` +
      `${r.lufs} LUFS  TP ${r.tp}  head ${r.head50Rms}dB tail ${r.tail50Rms}dB` +
      (r.notes.length ? `  (${r.notes.join('; ')})` : ''));
  });

  if (SCRATCH) {
    if (paid.length && !PROCESS_ONLY) {
      const after = await remainingCredits();
      console.log(`characters sent this run: ${sent}; credits spent (character-cost headers): ${spent}; remaining: ${after.remaining} of ${after.limit}`);
    }
    console.log(`clips in ${OUT_DIR}; the repo is unchanged`);
    return;
  }
  // Report for this run (merged into the running report in raw/).
  const reportPath = join(RAW, 'report.json');
  const report = readJson(reportPath, {});
  for (const r of results) report[r.id] = r;
  writeFileSync(reportPath, JSON.stringify(report, null, 1));
  writeFileSync(MADE_PATH, JSON.stringify(Object.fromEntries(Object.entries(MADE).sort()), null, 1) + '\n');

  // Manifest: every line that has a processed file, in ALL_LINES order.
  const old = readJson(MANIFEST, {});
  const manifest = {};
  for (const l of lines) {
    const p = join(OUT, `${l.id}.mp3`);
    if (!existsSync(p)) continue;
    const ms = report[l.id]?.ms ?? old[l.id]?.ms ?? measure(p).ms;
    manifest[l.id] = { voice: l.voice, ms };
  }
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');

  const missing = lines.filter((l) => !manifest[l.id]).map((l) => l.id);
  const orphans = readdirSync(OUT).filter((f) => f.endsWith('.mp3') && !ids.has(f.slice(0, -4)));
  console.log(`\nmanifest: ${Object.keys(manifest).length} clips` + (missing.length ? `, ${missing.length} missing: ${missing.slice(0, 12).join(', ')}${missing.length > 12 ? ', ...' : ''}` : ''));
  if (orphans.length) console.log(`files with no line in voice.ts (not deleted): ${orphans.join(', ')}`);

  if (results.length) {
    const worst = (k, dir = 1) => results.reduce((a, r) => (dir * r[k] > dir * a[k] ? r : a));
    const tpLimited = results.filter((r) => r.lufs < TARGET_LUFS - 0.5);
    console.log(`checks: max true peak ${worst('tp').tp} dBTP (${worst('tp').id}), ` +
      `full-scale samples ${results.reduce((a, r) => a + r.fullScale, 0)}, ` +
      `loudest head ${worst('head50Rms').head50Rms} dB (${worst('head50Rms').id}), ` +
      `loudest tail ${worst('tail50Rms').tail50Rms} dB (${worst('tail50Rms').id})` +
      (tpLimited.length ? `, held below ${TARGET_LUFS} LUFS by the peak ceiling: ${tpLimited.map((r) => `${r.id} ${r.lufs}`).join(', ')}` : ''));
  }
  if (paid.length && !PROCESS_ONLY) {
    const after = await remainingCredits();
    console.log(`characters sent this run: ${sent}; credits spent (character-cost headers): ${spent}; remaining: ${after.remaining} of ${after.limit}`);
  }
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
