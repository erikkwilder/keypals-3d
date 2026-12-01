// Doubles Back played with a pretend child and a pretend world: every kind of child gets to the end, every number
// the child gives is acted out, each friend's idea is tried on the trays, nothing gives an answer away before it's
// asked, nothing under the cloth is lit or counted, every number on the table is true, and the words keep to the
// lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { ALONE, BUDDY, DBACK_LESSON, DBACK_LINES, DBACK_SLIPS, DEMO, FIRST, MORE, NEXT_DAY, PAL, type DbackWorld, type Off } from './dbackLesson';
import type { Teller } from './types';
import { TRAYS, left, sameAsGone, total, wholeForPart } from './dback';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked, in order (none left: the first choice);
 *  each tap for the bun with no partner (none left: on that bun), a number being the place of a wrong tap; and how
 *  each tap that sends the pink tray off ends (none left: by the child's own tap). */
type Child = { nums: number[]; picks?: string[]; finds?: ('found' | 'shown' | number)[]; offs?: Off[] };

/** what is on the table, as far as the rules here need it */
type Table = { blue: number; pink: number; away: boolean; covered: boolean; lit: boolean; nums: Record<string, number>; candles: number; loose: number; bubble: boolean;
  /** the number of all the buns, kept dimmed after the pink tray has gone */ dim: boolean };
const EMPTY: Table = { blue: 0, pink: 0, away: false, covered: false, lit: false, nums: {}, candles: 0, loose: 0, bubble: false, dim: false };
const copy = (t: Table): Table => ({ ...t, nums: { ...t.nums } });

/** what a reader of the cold read is told each picture is, by the world's call */
const PICTURE: Record<string, string> = {
  trayOff: 'the pink tray slides away whole, its buns riding on it; the rings go, and so do the pink tray\'s number and the number of all the buns',
  'trayOff(true)': 'the pink tray slides away whole, its buns riding on it; the rings go, and so does the pink tray\'s number; the number of all the buns stays, dimmed',
  uncount: 'the count\'s numbers and its ring go',
  trayAgain: 'the candles lift away and the rings go; the pink tray slides in again (if it had gone), with the same buns in the same places',
  clothOff: 'the cloth lifts and fades, and the blue buns under it stand in the open',
  topOff: 'every candle lifts away; the rings go',
  'light("a")': 'a yellow ring on each blue bun (any other ring goes)',
  'light("b")': 'a yellow ring on each pink bun (any other ring goes)',
  'light("ab")': 'a yellow ring on every bun (any other ring goes)',
  'light("pairs")': 'a yellow ring on each bun that has a partner in the same place on the other tray (any other ring goes)',
  'light("odd")': 'a yellow ring on the bun whose partner place is empty, and it hops (any other ring goes)',
  'light("missed")': 'a yellow ring on the bun the child just tapped and on its partner, the bun in the same place on the other tray',
  'light(null)': 'the yellow rings go; the numbers stay',
  showLeft: 'a red ring on what is left over: each bun with no candle, or each candle with no bun',
  clear: 'the trays slide away with everything on them and beside them',
};
const picture = (key: string, a: unknown[], l: string) =>
  key === 'trays' ? `any trays on the table slide away; two bun trays (2 rows of 5 places each) slide in: ${a[0]} blue buns on the first and ${a[1]} pink buns on the second${a[3] === 'cloth' ? "; a flat cream cloth lies over the whole blue tray, so its buns cannot be seen or counted" : ''}`
  : key === 'known' ? (a[1] == null ? `the ${a[0] === 'ab' ? 'number of all the buns' : `${a[0] === 'a' ? 'blue' : 'pink'} tray's number`} goes` : a[0] === 'ab' ? `the number ${a[1]} (all the buns) stands between the trays, in no colour` : `the number ${a[1]} stands by the ${a[0] === 'a' ? 'blue' : 'pink'} tray, in its colour`)
  : key === 'count' ? `a yellow ring on ${a[2] === 'a' ? 'blue' : 'pink'} bun ${a[0]} alone, counting from the first place, and the number ${a[1]} stands on it (the count's numbers before it stay)`
  : key === 'dress' && a[0] === 1 ? 'one candle lands on the first blue bun'
  : key === 'top' || key === 'dress' ? (a[0] ? `${a[0]} candle${a[0] === 1 ? '' : 's'} land${a[0] === 1 ? 's' : ''} all at once, one on each bun on the table${a[2] === 'last' ? ', from the last bun back' : ''}; a candle with no bun stands in a row in front, landing at the same moment` : 'no candle comes')
  : key === 'writeSum' ? `the sum stands over the trays: ${a[0]} + ${a[1]} = ${Number(a[0]) + Number(a[1])}, the ${a[0]} in blue and the ${a[1]} in pink; the numbers by the trays go`
  : key === 'writeTake' ? `under the sum: ${a[0]} − ${a[1]} = ${Number(a[0]) - Number(a[1])}`
  : PICTURE[l] ?? PICTURE[key] ?? l;
/** a real try: candles for a number someone gave, whose result the child is then told about (rules 6 to 8). The
 *  story's own candles are dressed */
const TRY = /^top\(/;
/** the lines in which the answer is worked out on the trays (rules 10 and 11) */
const WORKING = /\.(first\.left|pal\.found|pal\.look|buddy\.both|buddy\.one|alone\.left|take\.3|next\.left)$/;
/** what the log keeps of a call (what happens), and how long it takes (the kit's business; the cold read says it) */
const kept = (key: string, a: unknown[]): [unknown[], unknown] =>
  key === 'trays' ? [[a[0], a[1], a[3] === 'cloth'], a[2]] : key === 'top' ? [a[2] ? [a[0], a[2]] : [a[0]], a[1]] : key === 'dress' ? [[a[0]], a[1]]
  : key === 'trayOff' || key === 'tapOff' ? [a[1] ? [true] : [], a[0]] : ['trayAgain', 'clothOff', 'clear'].includes(key) ? [[], a[0]] : [a, undefined];
/** the lines that say what's about to be tried, and whose try it is */
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [], film: string[] = [];
  /** what is on the table, the table when each question opened, and what went against the rules */
  const table: Table = copy(EMPTY), opens: Table[] = [], picks: Table[] = [], bad: string[] = [];
  /** the table as each line began (the first time it is said), and the lines that end with a dimmed number standing */
  const at: Record<string, Table> = {}, dimEnds: string[] = [];
  /** a call made in a cue after an earlier call of that cue has ended is a step of a chain, printed as "then" */
  let cue: number | null = null, missed: number | null = null, inCue = 0, sync = false, ended = false;
  const thoughts = new Set<string>();
  const noDim = (what: string) => { if (table.dim) bad.push(`a dimmed number still stands at ${what}`); };
  const shown = (id: string, n?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? ''));
  const send = (dim: boolean) => { table.away = true; delete table.nums.b; if (!dim) delete table.nums.ab; table.dim = dim && 'ab' in table.nums; table.lit = false; };
  const world = new Proxy({} as DbackWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      if (key === 'missedAt') return missed;
      const [args, over] = kept(key, a);
      const l = `${key}(${args.map(x => JSON.stringify(x)).join(',')})`;
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      const then = cue != null && inCue > 0 && !sync;
      if (cue != null) { inCue++; if (!sync) { sync = true; queueMicrotask(() => { sync = false; }); } }
      if (key !== 'tapOff' && key !== 'tapOdd') film.push(cue == null ? `(picture${ended ? ', as that line ends' : ''}: ${picture(key, a, l)})` : then ? `(then, once that has ended${over ? `, taking ${over} s` : ''}: ${picture(key, a, l)})` : `(picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${picture(key, a, l)})`);
      let out: unknown;
      const n = Number(a[0]), on = () => table.blue + (table.away ? 0 : table.pink);
      if (key === 'trays') { noDim(l); Object.assign(table, copy(EMPTY), { blue: n, pink: Number(a[1]), covered: a[3] === 'cloth' }); }
      else if (key === 'trayOff') send(a[1] === true);
      else if (key === 'trayAgain') { noDim(l); Object.assign(table, { away: false, candles: 0, loose: 0, lit: false }); }
      else if (key === 'clothOff') table.covered = false;
      else if (key === 'top' || key === 'dress') {
        if (table.covered) bad.push(`candles while the cloth is on: ${l}`);
        if (table.candles) bad.push(`candles on candles: ${l}`);
        table.candles = Math.min(n, on()); table.loose = Math.max(0, n - on()); table.lit = false;
      } else if (key === 'topOff') Object.assign(table, { candles: 0, loose: 0, lit: false });
      else if (key === 'known') {
        const c = String(a[0]);
        if (c === 'ab') table.dim = false;
        if (a[1] == null) delete table.nums[c];
        else {
          const truth = c === 'a' ? table.blue : c === 'b' ? table.pink : table.blue + table.pink;
          if (Number(a[1]) !== truth) bad.push(`the number ${a[1]} by ${c} is not true: ${truth}`);
          if (c === 'ab' && table.away) bad.push(`the number of all the buns stands while the pink tray is away: ${l}`);
          if (c === 'a' && table.covered) bad.push(`the blue tray's number under the cloth: ${l}`);
          table.nums[c] = Number(a[1]);
        }
      } else if (key === 'light') { if (table.covered && ['a', 'ab', 'pairs', 'odd'].includes(String(a[0]))) bad.push(`lit under the cloth: ${l}`); table.lit = a[0] != null; }
      else if (key === 'showLeft') table.lit = true;
      else if (key === 'writeSum' || key === 'writeTake') { noDim(l); table.nums = {}; }
      else if (key === 'clear') { noDim(l); Object.assign(table, copy(EMPTY)); }
      else if (key === 'tapOff') {
        const how = child.offs?.shift() ?? 'done';
        if (table.away) bad.push('the pink tray is asked for when it has gone');
        const kept = a[1] === true ? ', and the number of all the buns stays, dimmed' : '';
        film.push(how === 'done' ? `(the child taps the pink tray, and it slides away whole${kept})` : `(the child waits, and then taps "Show me": the pink tray slides away whole${kept})`);
        send(a[1] === true);
        out = how;
      } else if (key === 'tapOdd') {
        const f = child.finds?.shift() ?? 'found';
        if (table.away || table.candles || table.loose) bad.push('the bun with no partner is asked for with the pink tray away or candles on');
        film.push(typeof f === 'number' ? `(the child taps the ${f < 10 ? `blue bun in place ${f + 1}` : `pink bun in place ${f - 9}`}: it shakes)` : f === 'found' ? '(the child taps the blue bun with no partner)' : '(the child waits, and then taps "Show me")');
        if (typeof f === 'number') { missed = f; out = 'missed'; } else out = f;
      }
      return Promise.resolve(out);
    },
  });
  const speak = (id: string, n?: number) => { ended = false; said.push(id); at[id] ??= copy(table); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n)}`); };
  const teller: Teller = {
    say: async (id, n) => { speak(id, n); },
    // (a line said with its pictures: marked as one, then each picture in the order of its second, as the player does)
    sayWith: async (id, cues, n) => {
      log.push('with pictures'); speak(id, n);
      for (const [s, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = s; inCue = 0; sync = false; await act(); }
      cue = null; ended = true;
      if (table.dim) dimEnds.push(id);
    },
    num: async (q, id, k) => { if (id) speak(id, k); noDim('a question'); opens.push(copy(table)); const n = child.nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async (q, choices, id) => { if (id) speak(id); noDim('a question'); picks.push(copy(table)); const p = child.picks?.shift() ?? choices[0].id; log.push(`pick ${p}`); film.push(`(asked "${q}", with the buttons ${choices.map(c => `"${c.text}"`).join(' and ')}: the child picks "${choices.find(c => c.id === p)?.text ?? p}")`); return p as never; },
    hands: async (words, job) => { ended = false; log.push('hands'); noDim('a job for the hands'); film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { ended = false; log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => {
      if (who === 'buddy') table.bubble = !!text;
      const head = `${who === 'pal' ? "Sprout Bunny's" : "the buddy's"} head`, when = cue == null ? '' : `${cue} s into that line, `;
      if (text) { thoughts.add(who); log.push(`${who} thinks ${text}`); film.push(`(${when}a thought over ${head}: ${text})`); }
      else if (thoughts.delete(who)) film.push(`(${when}the thought over ${head} goes)`);
    },
    myBet: () => {}, beat: () => {},
  };
  return { log, said, world, teller, film, opens, picks, bad, table, at, dimEnds };
}
/** The run as the rules see it. */
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    const worked: Step[] = shown && WORKING.test(l) ? [{ k: 'answer', v: 'the working' }] : [];
    return [...worked, { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  if (l.startsWith('num ') || l.startsWith('pick ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (TRY.test(l)) return [{ k: 'act', v: l }];
  return [];
});
const play = async (c: Child) => { const p = pretend(c); const notes = await DBACK_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await DBACK_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.dback.${k}`;
const text = (k: string) => BEAT_LINES.find(l => l.id === id(k))!.text;
const spokenOf = (line: string) => BEAT_LINES.find(l => l.id === line)?.said ?? BEAT_LINES.find(l => l.id === line)!.text;
const spokenWords = (line: string) => wordsOf(spokenOf(line)).split(/\s+/).length;
/** the pictures of a line said with pictures (a try in it too): the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string, from = 0) => { const at = log.indexOf(`say ${id(k)}`, from); let end = at + 1; while (end < log.length && (log[end].startsWith('show ') || TRY.test(log[end]) || / thinks /.test(log[end]))) end++; return log.slice(at + 1, end); };
/** the line a log entry is made in (the line said with pictures that it follows), or null when it is made in silence */
const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };

const kids: Record<string, Child> = {
  'right every time': { nums: [6], picks: ['both'] },
  'wrong every time': { nums: [4, 8, 2], picks: ['one'], finds: [12, 0], offs: ['done', 'done'] },
  'first miss on a pink bun, then found': { nums: [6], picks: ['both'], finds: [12, 'found'] },
  'first miss on the first blue bun, then found': { nums: [6], picks: ['both'], finds: [0, 'found'] },
  'first miss on another blue bun, then found': { nums: [6], picks: ['both'], finds: [3, 'found'] },
  'twice on the first blue bun': { nums: [6], picks: ['both'], finds: [0, 0] },
  'too many (20)': { nums: [20, 4], picks: ['both'] },
  "thinking like the buddy (12)": { nums: [12, 4] },
  'sure there are zero': { nums: [0, 0, 0], picks: ['one'], finds: ['shown'] },
  'typing a silly number': { nums: [9999, 9999, 9999] },
  'right first, then every tap and the choice wrong': { nums: [6], picks: ['one'], finds: [12, 3] },
  'wrong first, then right alone': { nums: [5, 4], picks: ['both'] },
  'wrong alone, then right on the one more tray': { nums: [5, 3, 3], picks: ['both'] },
  'shown every hands job by "Show me"': { nums: [5, 3, 3], finds: ['shown'], offs: ['shown', 'shown'] },
};
const again = (c: Child): Child => ({ nums: [...c.nums], picks: c.picks && [...c.picks], finds: c.finds && [...c.finds], offs: c.offs && [...c.offs] });
const all = async () => Promise.all(Object.entries(kids).map(async ([name, kid]) => ({ name, ...(await play(again(kid))) })));

describe('doubles back, in numbers', () => {
  it("the buddy's 14 and Sprout Bunny's 5 are wrong on the trays they are tried on, and every tray starts from a different number", () => {
    expect([wholeForPart(BUDDY), left(BUDDY)]).toEqual([14, 7]);
    expect([sameAsGone(PAL), left(PAL)]).toEqual([5, 6]);
    expect(new Set(Object.values(TRAYS).map(total)).size).toBe(Object.keys(TRAYS).length);
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right sends the pink tray off, finds the bun, picks both trays, and writes 7 + 7 = 14 and 14 − 7 = 7', async () => {
    const { notes, said, log } = await play(again(kids['right every time']));
    expect(notes).toEqual({ first: 6 });
    expect(said.indexOf(id('first.again'))).toBe(said.indexOf(id('right')) + 1);
    for (const k of ['first.show', 'both.why', 'alone', 'more', 'odd.hint', 'pal.look', 'buddy.one']) expect(said, k).not.toContain(id(k));
    expect(log.filter(l => l === 'hands')).toHaveLength(2);
    expect(log.filter(l => /^(tapOff|tapOdd)\(/.test(l))).toEqual(['tapOff(true)', 'tapOdd()']);
    expect(log).toContain('pick both');
    expect(said.slice(-3)).toEqual(['sum.7', 'take.7', 'off'].map(id));
    expect(log.filter(l => /write/.test(l))).toEqual(['show writeSum(7,7)', 'show writeTake(14,7,true)']);
  });
  it('the idea is shown once, in the open, before the child is asked anything: counting back from 10 is the long way, bun by bun; then the whole pink tray goes in one move', async () => {
    const { log, at } = await play(again(kids['right every time']));
    expect(after(log, 'intro')).toEqual(['show trays(5,5,false)', 'show known("a",5)', 'show known("b",5)', 'show light("pairs")']);
    expect(after(log, 'need')).toEqual(['show light("b")', 'show light("a")', 'show dress(1)']);
    expect(after(log, 'demo')).toEqual(['show topOff()', 'show light("b")', 'show known("ab",10)', ...[9, 8, 7, 6, 5].map((n, i) => `show count(${5 - i},${n},"b")`), 'show uncount()', 'show light("pairs")']);
    expect(text('demo')).toContain('Counting back from 10 is the long way: 9, 8, 7, 6, 5.');
    expect(wordsOf(spokenOf(id('demo')))).toContain('Nine. Eight. Seven. Six. Five.');
    expect(after(log, 'demo.go')).toEqual(['show light(null)', 'show trayOff()', 'show light("a")']);
    expect(text('demo.go')).toMatch(/^10 take away 5: the whole pink tray goes\./);
    expect(at[id('demo.go')].nums).toEqual({ a: 5, b: 5, ab: 10 });
    expect(log.findIndex(l => l.startsWith('num '))).toBeGreaterThan(log.indexOf(`say ${id('demo.go')}`));
  });
  it('every number is acted out, even a silly one, and zero gets its own words', async () => {
    const silly = await play(again(kids['typing a silly number']));
    expect(silly.log.filter(l => TRY.test(l))).toEqual(['top(9999)', 'top(5,"last")', 'top(14)', 'top(9999)', 'top(9999)']);
    const zero = await play(again(kids['sure there are zero']));
    expect(zero.log.filter(l => l === 'top(0)')).toHaveLength(3);
    expect(zero.said.filter(l => l === id('zero'))).toHaveLength(3);
    expect(zero.said).not.toContain(id('try.you'));
  });
  it('each try in two cues: at "goes" the pink tray goes and then the cloth lifts, at "candles" the candles land, never before the cloth has gone, even with every cue of a line at once; the red ring after the line, never in it', async () => {
    for (const { name, log } of await all()) {
      log.forEach((l, i) => {
        if (!TRY.test(l)) return;
        const line = lineOf(log, i)!;
        expect(line, name).toMatch(/\.try\./);
        expect(log[i - 2], `${name}: ${line}`).toMatch(/^show trayOff\((true)?\)$/);
        expect(log[i - 1], `${name}: ${line}`).toBe('show clothOff()');
        expect(after(log, line.slice(9), log.lastIndexOf(`say ${line}`, i)).some(x => /showLeft/.test(x)), `${name}: ${line}`).toBe(false);
      });
    }
    const p = pretend(again(kids['wrong every time']));
    const ends: Table[] = [];
    const t: Teller = { ...p.teller, sayWith: async (id, cues, n) => { await p.teller.sayWith(id, cues, n); if (/\.try\./.test(id)) ends.push(copy(p.table)); } };
    await DBACK_LESSON.play(t, p.world);
    expect(ends.map(e => [e.away, e.covered, e.candles + e.loose])).toEqual([[true, false, 4], [true, false, 5], [true, false, 14], [true, false, 8], [true, false, 2]]);
    // (every cue of a try's line at once, the last first: the candles still wait for the pink tray and the cloth)
    const q = pretend(again(kids['wrong every time']));
    const landed: Table[] = [];
    const atOnce: Teller = { ...q.teller, sayWith: async (id, cues, n) => {
      if (!/\.try\./.test(id)) return q.teller.sayWith(id, cues, n);
      await q.teller.sayWith(id, [], n); await Promise.all([...cues].reverse().map(([, act]) => act())); landed.push(copy(q.table));
    } };
    await DBACK_LESSON.play(atOnce, q.world);
    expect(q.bad).toEqual([]);
    expect(landed.map(e => [e.away, e.covered, e.candles + e.loose])).toEqual(ends.map(e => [e.away, e.covered, e.candles + e.loose]));
    // (the words: the cloth named in each try, and the candles last)
    for (const k of ['try.you', 'try.both', 'try.zero', 'try.pal', 'try.buddy']) expect(wordsOf(spokenOf(id(k))), k).toMatch(/goes\b.*\bcloth\b.*\bcandles\b/);
  });
  it('a take-away is said with its numbers in sight: the number of all the buns stays, dimmed, until the line said from it ends', async () => {
    const right = await play(again(kids['right every time']));
    expect(right.dimEnds).toEqual([id('first.left')]);
    const i = right.log.indexOf(`say ${id('first.left')}`);
    expect(right.log.slice(i + 1, i + 3)).toEqual(['show light("a")', 'known("ab",null)']);
    expect(right.at[id('first.left')].nums).toEqual({ a: 6, ab: 12 });
    const twelve = await play(again(kids['thinking like the buddy (12)']));
    expect(twelve.dimEnds).toEqual(['try.both', 'over', 'first.left', 'alone.left'].map(id));
    expect([twelve.at[id('both.why')].dim, twelve.at[id('both.why')].nums.ab]).toEqual([true, 12]);
    expect(after(twelve.log, 'both.why')[0]).toBe('show known("ab",null)');
    expect((await play(again(kids['wrong every time']))).dimEnds).toEqual(['first.left', 'alone.left'].map(id));
    const day = await nextDay({ nums: [8] });
    expect(day.dimEnds).toEqual([id('next.left')]);
    expect(day.log.slice(-4)).toEqual(['show light("a")', 'known("ab",null)', 'go Next', 'clear()']);
  });
  it('when a number question opens: the cloth is on the trays, the first, the trays alone, the one more and the next day; nothing is lit; only the number of all the buns stands', async () => {
    const wrong = await play(again(kids['wrong every time']));
    expect(wrong.opens.map(o => [o.covered, o.lit, o.away, Object.keys(o.nums)])).toEqual([[true, false, false, ['ab']], [true, false, false, ['ab']], [true, false, false, ['ab']]]);
    expect(wrong.opens.map(o => o.nums.ab)).toEqual([total(FIRST), total(ALONE), total(MORE)]);
    const day = await nextDay({ nums: [8] });
    expect(day.opens.map(o => [o.covered, o.lit, o.nums])).toEqual([[true, false, { ab: total(NEXT_DAY) }]]);
  });
  it('every number on the table is true, nothing under the cloth is lit or numbered, no candle comes while it is on, and the number of all the buns never stands while the pink tray is away', async () => {
    for (const { name, bad } of await all()) expect(bad, name).toEqual([]);
    for (const n of [8, 16, 0, 9999]) expect((await nextDay({ nums: [n] })).bad).toEqual([]);
  });
  it('the cloth: named in every line that brings it, on at the end of each friend\'s first line, never on the demo; the first trays light nothing', async () => {
    const p = pretend(again(kids['right every time']));
    const ends: Record<string, boolean> = {};
    const t: Teller = { ...p.teller, sayWith: async (id, cues, n) => { await p.teller.sayWith(id, cues, n); ends[id] = p.table.covered; } };
    await DBACK_LESSON.play(t, p.world);
    expect([ends[id('pal.in')], ends[id('buddy.in')], ends[id('demo')], ends[id('demo.go')]]).toEqual([true, true, false, false]);
    for (const k of ['turn', 'pal.in', 'buddy.in', 'alone', 'more', 'check']) expect(wordsOf(spokenOf(id(k))), k).toMatch(/\bcloth\b/);
    expect(after(p.log, 'turn')).toEqual(['show trays(6,6,true)', 'show known("ab",12)']);
    const lines = new Set<string>();
    for (const { log } of await all()) log.forEach((l, i) => { if (/trays\(\d+,\d+,true\)/.test(l)) lines.add(lineOf(log, i)!); });
    expect([...lines].sort()).toEqual(['turn', 'pal.in', 'buddy.in', 'alone', 'more'].map(id).sort());
  });
  it("a child who says 12, the buddy's idea, has it tried once for both, hears the whole reason, sees the working, and gets no buddy trays", async () => {
    const { said, log } = await play(again(kids['thinking like the buddy (12)']));
    expect(said.slice(said.indexOf(id('try.both')), said.indexOf(id('try.both')) + 4)).toEqual(['try.both', 'over', 'both.why', 'first.show'].map(id));
    for (const k of ['buddy.in', 'try.buddy', 'buddy.ask', 'try.you']) expect(said.slice(0, said.indexOf(id('alone'))), k).not.toContain(id(k));
    expect(log).toContain('buddy thinks 12');
    expect(said).toContain(id('alone'));
    expect(said.slice(-3)).toEqual(['sum.4', 'take.4', 'off'].map(id));
  });
  it("Sprout Bunny's 5 is tried from the last bun back; both trays come again before each tap; each wrong tap is answered by what it was on, once at most", async () => {
    const right = await play(again(kids['right every time']));
    expect(after(right.log, 'try.pal')).toEqual(['pal thinks 5', 'show trayOff()', 'show clothOff()', 'top(5,"last")']);
    expect(after(right.log, 'pal.ask')).toEqual(['show trayAgain()']);
    const misses = async (finds: Child['finds']) => (await play({ nums: [6], picks: ['both'], finds })).said.filter(l => /\.(odd\.|pal\.found|pal\.look)/.test(l)).map(l => l.slice(9));
    expect(await misses([12, 'found'])).toEqual(['odd.hint', 'pal.found']);
    expect(await misses([0, 'found'])).toEqual(['odd.first', 'pal.found']);
    expect(await misses([3, 'found'])).toEqual(['odd.blue', 'pal.found']);
    expect(await misses([0, 0])).toEqual(['odd.first', 'pal.look']);
    expect(await misses([12, 0])).toEqual(['odd.hint', 'odd.first', 'pal.look']);
    expect(await misses([12, 3])).toEqual(['odd.hint', 'pal.look']);
    expect(await misses([3, 12])).toEqual(['odd.blue', 'pal.look']);
    expect(await misses(['shown'])).toEqual(['pal.look']);
    expect(after(right.log, 'pal.found')).toEqual(['show light("odd")', 'show light("pairs")', 'show known("ab",11)', 'show trayOff()', 'show light("a")', 'show known("a",6)']);
    const hint = await play({ nums: [6], picks: ['both'], finds: [12, 'found'] });
    expect(after(hint.log, 'odd.hint')).toEqual(['show light("missed")', 'show light(null)']);
  });
  it("the buddy's 14 is tried, both trays come again in the open, and while the choice is open no number stands and the bubble is down", async () => {
    for (const pick of ['both', 'one']) {
      const p = await play({ nums: [6], picks: [pick] });
      expect(after(p.log, 'try.buddy')).toEqual(['buddy thinks 7 + 7 = 14', 'show trayOff()', 'show clothOff()', 'top(14)']);
      expect(after(p.log, 'buddy.again')).toEqual(['show trayAgain()']);
      expect(p.picks.map(t => [t.away, t.covered, t.nums, t.bubble, t.candles + t.loose, t.lit])).toEqual([[false, false, {}, false, 0, false]]);
      expect(p.said).toContain(id(`buddy.${pick}`));
    }
  });
  it('a child not right at first gets trays alone under the cloth; wrong there, one more under the cloth too; the sum comes from the last trays', async () => {
    const r = await play(again(kids['wrong first, then right alone']));
    expect(r.said).toContain(id('alone.right'));
    expect(r.said).not.toContain(id('more'));
    expect(r.said.slice(r.said.indexOf(id('alone.left')) + 1)).toEqual(['sum.4', 'take.4', 'off'].map(id));
    expect(r.log.slice(r.log.indexOf(`say ${id('alone.left')}`), r.log.indexOf(`say ${id('sum.4')}`))).not.toContain('go Next');
    const m = await play(again(kids['wrong alone, then right on the one more tray']));
    expect(m.said.slice(m.said.indexOf(id('more')))).toEqual(['more', 'how', 'try.you', 'alone.right', 'sum.3', 'take.3', 'off'].map(id));
    const w = await play(again(kids['wrong every time']));
    expect(w.said.slice(w.said.indexOf(id('more')))).toEqual(['more', 'how', 'try.you', 'few', 'more.look', 'sum.3', 'take.3', 'off'].map(id));
    expect(after(w.log, 'more')).toEqual(['show trays(3,3,true)', 'show known("ab",6)']);
  });
  it('the working: the right child hears it without its first sentence, every other child whole, and each sends the pink tray off with a tap', async () => {
    for (const { name, said } of await all()) {
      const right = kids[name].nums[0] === left(FIRST);
      expect(said.includes(id('first.again')), name).toBe(right);
      expect(said.includes(id('first.show')), name).toBe(!right);
    }
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'first.again')).toEqual(['show trayAgain()', 'show light("pairs")', 'show known("a",6)', 'show known("b",6)', 'show known("ab",12)']);
    expect(log.slice(log.indexOf(`say ${id('tap.off')}`) + 1, log.indexOf(`say ${id('tap.off')}`) + 4)).toEqual(['show light(null)', 'hands', 'tapOff(true)']);
  });
  it('"Show me" for every tap that sends the pink tray off: the ending says "we"; a tap of the child\'s own: "you"', async () => {
    for (const { name, said } of await all()) expect(said.at(-1), name).toBe(id((kids[name].offs ?? []).every(o => o === 'shown') && kids[name].offs?.length ? 'off.we' : 'off'));
  });
  it('the sum is written last, as it is said; it waits for the child; then each bun that stays gets its candle, all at once', async () => {
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'sum.7')).toEqual(['show trayAgain()', 'show writeSum(7,7)', 'show light("ab")']);
    expect(after(log, 'take.7')).toEqual(['show trayOff()', 'show light("a")', 'show writeTake(14,7,true)']);
    expect(log.slice(log.indexOf(`say ${id('take.7')}`) + 4, log.indexOf(`say ${id('take.7')}`) + 5)).toEqual(['go Next']);
    expect(after(log, 'off')).toEqual(['show dress(7)']);
  });
  it('the next day: trays of 16 under the cloth, how many, the try, and the working', async () => {
    for (const n of [8, 16, 0]) {
      const { said, log } = await nextDay({ nums: [n] });
      expect(after(log, 'check')).toEqual(['show trays(8,8,true)', 'show known("ab",16)']);
      expect(said.slice(-2)).toEqual(['next.show', 'next.left'].map(id));
      expect(said).toContain(id(n === 8 ? 'right' : n === 0 ? 'zero' : 'over'));
      expect(log.slice(-2)).toEqual(['go Next', 'clear()']);
    }
  });
  it('the end card gives the first answer only with the right working beside it', () => {
    expect(DBACK_LESSON.card({ first: 4 })).toEqual(['Your first answer: 4. 12 take away 6 is 6.', 'When two trays match and one goes, as many buns are left as went.']);
  });
});

describe('a tap on the blue tray while the pink tray is to be sent off', () => {
  it('has one short kind line, heard and not shown, which the tray keeps with its words', () => {
    expect(slipIds(DBACK_SLIPS)).toEqual([id('slip.blue')]);
    expect(spokenOf(id('slip.blue'))).toMatch(/pink tray that goes/);
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    expect(scriptProblems({ steps: stepsOf((await play(again(kid))).log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [8, 16, 0, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (line: string) => BEAT_LINES.find(l => l.id === line)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const { name, log } of await all()) expect(stillStretches(stepsOf(log), words), name).toEqual([]);
    for (const n of [8, 16, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    const move = /^(show )?(trays|trayOff|trayAgain|clothOff|top|dress|topOff|showLeft|clear)\(/;
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. every question: "How many will be left?" (up to three times) and "Which has 14 buns?";
    // 2. every job for the hands: the tap that sends the pink tray off, and the tap for the bun with no partner and
    //    its second go after a miss line;
    // 3. each real try stands a moment between the line that lays it and the line that marks its result;
    // 4. zero: no candle comes;
    // 5. the next day's trays leave after the last line, with nothing left to say over them.
    // Only the last is a move made by the world outside a line:
    for (const { name, log } of await all()) expect(alone(log), name).toEqual([]);
    expect(alone((await nextDay({ nums: [8] })).log)).toEqual(['clear()']);
    const wrong = await play(again(kids['wrong every time']));
    const steps = stepsOf(wrong.log).filter(x => x.k !== 'show');
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('top(4)')).toEqual([`say ${id('try.you')}`, `say ${id('few')}`]);
    expect(around('top(5,"last")')).toEqual([`say ${id('try.pal')}`, `say ${id('pal.bare')}`]);
    expect(around('top(14)')).toEqual([`say ${id('try.buddy')}`, `say ${id('buddy.over')}`]);
  });
  it('no line holds both the pink tray coming and going, or trays coming and the pink tray going', async () => {
    for (const { name, log } of await all()) log.forEach((l, i) => {
      if (!l.startsWith('say ')) return;
      const inLine = after(log, l.slice(13), i).join(' ');
      expect(/trayAgain/.test(inLine) && /trayOff/.test(inLine), `${name}: ${l}`).toBe(false);
      expect(/trays\(/.test(inLine) && /trayOff/.test(inLine), `${name}: ${l}`).toBe(false);
    });
  });
  it('nothing said before a number question gives its answer away', async () => {
    const { log } = await play(again(kids['wrong every time']));
    const line = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    for (const [k, answer] of [['turn', left(FIRST)], ['alone', left(ALONE)], ['more', left(MORE)]] as const) {
      const from = log.indexOf(`say ${id(k)}`), to = log.findIndex((l, i) => i > from && l.startsWith('num '));
      for (const l of log.slice(from, to)) if (l.startsWith('say ')) expect(line(l), l).not.toMatch(new RegExp(`\\b${answer}\\b`));
    }
    const day = (await nextDay({ nums: [8] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b8\b/);
  });
  it('every child has at least two hands steps; the child who said 12 and every child wrong at first send the pink tray off twice', async () => {
    for (const { name, log } of await all()) {
      expect(log.filter(l => l === 'hands').length, name).toBeGreaterThanOrEqual(2);
      expect(log.filter(l => l === 'tapOff(true)').length, name).toBe(kids[name].nums[0] === left(FIRST) ? 1 : 2);
    }
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.dback.')))).toEqual([]);
  });
  it("the right child's path is 422 narrator words, about 162 s of speech at 2.6 words a second", async () => {
    const p = await play(again(kids['right every time']));
    const n = p.said.reduce((sum, line) => sum + spokenWords(line), 0);
    console.log(`Doubles Back, the child who is right every time: ${n} narrator words, about ${Math.round(n / 2.6)} s of speech at 2.6 words a second`);
    expect(n).toBe(422);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.dback.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (says 6 under the cloth; taps the pink tray; finds the blue bun with no partner; picks "Both trays")', kids['right every time']],
      ['A CHILD WHO IS WRONG ALL THE WAY (says 4; taps a pink bun, then the first blue bun; picks "One tray"; says 8 on the trays just for them, then 2 on the one more)', kids['wrong every time']],
      ['A CHILD WHO SAYS 12, AS THE BUDDY WOULD (so there is no buddy tray); THEN SAYS 4 ON THE TRAYS JUST FOR THEM', kids['thinking like the buddy (12)']],
      ['A CHILD WHO SAYS 0 EVERY TIME AND ASKS TO BE SHOWN THE BUN', kids['sure there are zero']],
      ['A CHILD WHO ASKS "SHOW ME" FOR EVERY TAP (says 5, then 3 alone, then 3 on the one more)', kids['shown every hands job by "Show me"']],
    ];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), n = p.said.reduce((sum, line) => sum + spokenWords(line), 0);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID: ${n}: about ${Math.round(n / 2.6)} s of talking at 2.6 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const n of [8, 16]) parts.push(`THE NEXT DAY, A CHILD WHO SAYS ${n} FOR TRAYS OF 16`, '', ...(await nextDay({ nums: [n] })).film, '', '');
    writeFileSync(out.replace(/(\.txt)?$/, '.dback.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(DBACK_LINES).toHaveLength(52);
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.dback.')).map(l => l.id).sort()).toEqual([...DBACK_LINES].sort());
    for (const line of DBACK_LINES) expect(LEARN_LINES.some(l => l.id === line), line).toBe(true);
  });
  it('every line the script can say is said by some child; only the one for a wrong tap is left to the tray', async () => {
    const heard = new Set<string>();
    for (const { said } of await all()) for (const line of said) heard.add(line);
    for (const n of [8, 16]) for (const line of (await nextDay({ nums: [n] })).said) heard.add(line);
    expect(DBACK_LINES.filter(line => !heard.has(line))).toEqual(slipIds(DBACK_SLIPS));
  });
  it('a line is 6 to 40 spoken words; a feeling tag opens each spoken form and is in no words on screen; no digit or colon is read', () => {
    for (const line of DBACK_LINES) {
      expect(spokenWords(line), line).toBeGreaterThanOrEqual(6);
      expect(spokenWords(line), line).toBeLessThanOrEqual(40);
      expect(spokenOf(line), line).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/[[\]]/);
      expect(wordsOf(spokenOf(line)), line).not.toMatch(/\d|\{|−|:/);
    }
  });
  it('a bun that stays is never "that is left"; candles are never "left over"; no number is followed by "too"', () => {
    const NUMBER = '(\\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|sixteen)';
    for (const line of DBACK_LINES) for (const form of [BEAT_LINES.find(l => l.id === line)!.text, wordsOf(spokenOf(line))]) {
      expect(form, line).not.toMatch(/\bthat is left\b|\bleft over\b|\bhas left\b/i);
      expect(form, line).not.toMatch(new RegExp(`\\b${NUMBER} too\\b`, 'i'));
    }
  });
  it('the numbers in the lines are the numbers on the trays', () => {
    const has = (k: string, ...parts: string[]) => { for (const p of parts) expect(text(k), `${k}: ${p}`).toContain(p); };
    has('intro', `${DEMO[0]} blue buns`, `${DEMO[1]} pink`);
    has('demo.go', `${total(DEMO)} take away ${DEMO[1]}`, `${left(DEMO)} are left`);
    has('turn', `${total(FIRST)} buns`);
    has('first.left', `${total(FIRST)} take away ${FIRST[1]} is ${left(FIRST)}`);
    has('pal.in', `${total(PAL)} buns`);
    has('try.pal', `${sameAsGone(PAL)} are left`);
    has('buddy.in', `${total(BUDDY)} buns`);
    has('try.buddy', `${BUDDY[0]} and ${BUDDY[1]} make ${total(BUDDY)}`);
    has('alone', `${total(ALONE)} buns`);
    has('more', `${total(MORE)} buns`);
    has('check', `${total(NEXT_DAY)} buns`);
    has('next.left', `${total(NEXT_DAY)} take away ${NEXT_DAY[1]} is ${left(NEXT_DAY)}`);
    for (const [a] of [BUDDY, ALONE, MORE]) { has(`sum.${a}`, `${a} + ${a} = ${2 * a}`); has(`take.${a}`, `${2 * a} − ${a} = ${a}`); }
  });
});
