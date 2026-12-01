// Plus 10 and Plus 9 played with a pretend child and a pretend world: every kind of child gets to the end, every
// number the child gives is acted out, each friend's idea is tried on the trays, nothing gives an answer away
// before it's asked, and the words keep to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { BUDDY, DEMO, EXTRA, FIRST, NEXT_DAY, PAL, NINE_LESSON, NINE_LINES, NINE_SLIPS, type Found, type NineWorld } from './nineLesson';
import type { Teller } from './types';
import { TEN, candled, countedTwice, leftOut, rest, total } from './nine';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { OnceEach, slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked, in order (none left: the first choice);
 *  how each tap for the bun that moved ends (none left: on that bun); how each move of a pink bun is made (none
 *  left: by the child's tap; 'shown': with "Show me"); and `slips`: while moving the first pink bun over, the
 *  wrong taps made first (a blue bun, the empty place), each heard once as the kit's short line. */
type Child = { nums: number[]; picks?: string[]; taps?: Found[]; moves?: ('tap' | 'shown')[]; slips?: ('blue' | 'place')[] };

/** what a reader of the cold read is told each picture is, by the world's call */
const PICTURE: Record<string, string> = {
  topOff: 'every candle lifts away, from the buns and from the row in front; the rings go',
  'light("a")': 'a yellow ring lights each blue bun (any other ring goes)',
  'light("b")': 'a yellow ring lights each pink bun, the one that moved over among them (any other ring goes)',
  'light("ab")': 'a yellow ring lights every bun on both trays',
  'light("gap")': "a yellow ring lights the first tray's one empty place (any other ring goes)",
  'light("first")': 'a yellow ring lights every bun on the first tray (any other ring goes)',
  'light("second")': 'a yellow ring lights every bun on the second tray (any other ring goes)',
  'light("moved")': 'a yellow ring lights the pink bun that moved over, and it hops (any other ring goes)',
  'light(null)': 'the yellow rings go; the numbers stay',
  showLeft: 'a red ring comes on what is left over: each bun that has no candle, or each candle that has no bun',
  moveOver: "the last pink bun on the second tray lifts and crosses in an arc into the first tray's empty place, and stays pink; the trays' numbers go as it lifts, and a ring that was on goes as it lands",
  tapMove: "the child taps a pink bun on the second tray and it moves over into the first tray's empty place, as above; a tap on anything else shakes it, and the first time of each kind a short line says why. Nothing is lit and no hand points: which bun to tap is the child's to work out. \"Show me\" comes after 12 s, or at once after a second wrong tap, and moves the last pink bun",
  tapMoved: 'the child taps one bun: the pink bun that moved gets a yellow ring, any other bun shakes, and either way the tap is over. No hand points at a bun; "Show me" rings the bun',
  finish: '("Show me" does it)',
  clear: 'the trays slide away with everything on them',
};
const colour = (c: unknown) => (c === 'a' ? 'first' : 'second');
/** (`moved`: a bun has moved over on the trays on the table, so the first tray's number is in neither colour) */
const picture = (key: string, a: unknown[], l: string, moved: boolean) =>
  key === 'trays' ? `any trays on the table slide away with everything on them; two bun trays of 2 rows of 5 places slide in, side by side (one under the other on a phone): ${a[0]} blue buns in the first tray's first places, ${a[1]} pink buns in the second tray's first places${a[3] ? ", with the last pink bun already moved over into the first tray's empty place, as the child left them" : ''}`
  : key === 'known' ? `the number ${a[1]} stands by the ${colour(a[0])} tray, written in ${a[0] === 'b' ? 'pink' : moved ? 'plain dark ink, neither blue nor pink (that tray holds a pink bun now)' : 'blue'}; it stays there`
  : key === 'top' || key === 'dress' ? (a[0] ? `${a[0]} candle${a[0] === 1 ? ' comes' : 's come one after another'}, one onto each bun that has none, in the order of the places (the first tray's first); a candle with no bun stops in a row in front of the trays (at most 10 are shown there, with a card saying how many were asked for)` : 'no candle comes')
  : key === 'writeSum' ? sumPicture(a[0] as number, a[1] as number, a[2] as string[], a[3] as number | undefined)
  : PICTURE[l] ?? PICTURE[key] ?? l;
/** the written sum as far as it is written: its first row without the answer, the line under it, then the answer */
const sumPicture = (a: number, b: number, under: string[], rows = under.length + 2) =>
  rows === 1 ? `the sum begins over the trays: ${a} + ${b}, the ${a} in blue and the ${b} in pink, with no answer yet; the trays' numbers go`
  : rows <= under.length + 1 ? `under ${a} + ${b} comes the next line: "${under[rows - 2]}"`
  : `the answer comes: the sum reads ${a} + ${b} = ${a + b}, with ${under.map(x => `"${x}"`).join(' and ')} under it`;
/** a real try: candles for a number someone gave, whose result the child is then told about (rules 6 to 8) */
const TRY = /^top\(/;
/** the lines in which the answer is worked out on the trays (rules 10 and 11) */
const WORKING = /\.(p14|p15)\.show$|\.buddy\.(found|look)$|\.pal\.(ten|nine)$|\.alone\.why$/;
/** what the log keeps of a call (what happens), and how long it takes (the kit's business; the cold read says it) */
const kept = (key: string, a: unknown[]): [unknown[], unknown] =>
  key === 'trays' ? [[a[0], a[1], ...(a[3] ? [true] : [])], a[2]] : key === 'top' || key === 'dress' ? [[a[0]], a[1]] : key === 'moveOver' || key === 'clear' ? [[], a[0]] : [a, undefined];
/** the lines that say what's about to be tried, and whose try it is */
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [], heard: string[] = [];
  /** the run as a reader would follow it: each line as it shows on screen (its numbers filled in), and what the
   *  picture or the child does */
  const film: string[] = [];
  let cue: number | null = null, job = '', moves = 0, moved = false;
  const shown = (id: string, n?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? ''));
  const world = new Proxy({} as NineWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const [args, over] = kept(key, a);
      const l = `${key}(${args.map(x => JSON.stringify(x)).join(',')})`;
      // (a picture that goes with a line, acted out while it is said, is a 'show'; a real try is itself wherever it happens)
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      if (key === 'trays') moved = !!a[3];
      film.push(cue == null ? `(picture: ${picture(key, a, l, moved)})` : `(picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${picture(key, a, l, moved)})`);
      if (key === 'moveOver' || key === 'tapMove') moved = true;
      if (key === 'tapMove' || key === 'tapMoved') job = key;
      if (key === 'tapMove' && moves++ === 0) for (const s of child.slips ?? []) {
        const line = NINE_SLIPS.move![s]!;
        film.push(`(the child first taps ${s === 'blue' ? 'a blue bun: it shakes' : "the first tray's empty place"}, and a short line is heard once, not shown: "${shown(line)}")`);
        heard.push(line);
      }
      if (key !== 'tapMoved') return Promise.resolve();
      const how = child.taps?.shift() ?? 'found';
      film.push(`(the child ${how === 'found' ? 'taps the pink bun that moved' : how === 'missed' ? 'taps another bun' : 'waits, and then taps "Show me"'})`);
      return Promise.resolve(how);
    },
  });
  const speak = (id: string, n?: number) => { said.push(id); heard.push(id); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n)}`); };
  const teller: Teller = {
    say: async (id, n) => { speak(id, n); },
    // (a line said with its pictures: marked as one, then each picture in the order of its second, as the player does)
    sayWith: async (id, cues, n) => { log.push('with pictures'); speak(id, n); for (const [at, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = at; await act(); } cue = null; },
    num: async (q, id, k) => { if (id) speak(id, k); const n = child.nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async (q, choices, id) => { if (id) speak(id); const p = child.picks?.shift() ?? choices[0].id; log.push(`pick ${p}`); film.push(`(asked "${q}", with the buttons ${choices.map(c => `"${c.text}"`).join(' and ')}: the child picks "${choices.find(c => c.id === p)?.text ?? p}")`); return p as never; },
    hands: async (words, work, showMe) => {
      log.push('hands'); film.push(`(the child's hands: ${words})`);
      const done = work();
      if (job === 'tapMove' && child.moves?.shift() === 'shown') { film.push('(the child waits, and then taps "Show me")'); showMe(); }
      await done;
    },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => { if (text) { log.push(`${who} thinks ${text}`); film.push(`(${cue == null ? '' : `${cue} s into that line, `}a thought over ${who === 'pal' ? "Sprout Bunny's" : "the buddy's"} head: ${text})`); } },
    myBet: () => {}, beat: () => {},
  };
  return { log, said, heard, world, teller, film };
}
/** The run as the rules see it. */
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    // (the working shown inside a line is an answer: rules 10 and 11)
    const worked: Step[] = shown && WORKING.test(l) ? [{ k: 'answer', v: 'the working' }] : [];
    return [...worked, { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  // (the child's hands at work are a wait for the child, as a question is)
  if (l.startsWith('num ') || l.startsWith('pick ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (TRY.test(l)) return [{ k: 'act', v: l }];
  return [];
});
const play = async (c: Child) => { const p = pretend(c); const notes = await NINE_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await NINE_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.nine.${k}`;
const text = (k: string) => BEAT_LINES.find(l => l.id === id(k))!.text;
/** the pictures of a line said with pictures: the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string) => { const at = log.indexOf(`say ${id(k)}`); let end = at + 1; while (end < log.length && (log[end].startsWith('show ') || / thinks /.test(log[end]))) end++; return log.slice(at + 1, end); };
/** the working on trays [9, b] as the log has it: the full tray and its 10, the bun that moved, the other tray and its number, both */
const worked = (t: readonly [number, number]) => ['show light("first")', `show known("a",${TEN})`, 'show light("moved")', 'show light("second")', `show known("b",${rest(t)})`, 'show light("ab")'];
/** what is on the trays at a point of the run, as the log has it: what the rings are on, which trays' numbers
 *  stand, and whether a candle is on the table */
function stateAt(log: string[], end: number) {
  let lit: string | null = null, chips = false, pins: string[] = [];
  for (const raw of log.slice(0, end)) {
    const l = raw.replace(/^show /, ''), light = l.match(/^light\((.*)\)$/), known = l.match(/^known\("(a|b)",(\d+)\)$/);
    if (l.startsWith('trays(')) { lit = null; pins = []; chips = false; }
    else if (light) lit = JSON.parse(light[1]);
    else if (known) pins = [...pins.filter(p => p[0] !== known[1]), `${known[1]}${known[2]}`];
    else if (l === 'moveOver()' || l === 'tapMove()') { lit = null; pins = []; }
    else if (/^(top|dress)\(/.test(l)) { lit = null; chips ||= !/^(top|dress)\(0[,)]/.test(l); }
    else if (l === 'topOff()') { lit = null; chips = false; }
    else if (l === 'showLeft()') lit = 'left';
    else if (l === 'tapMoved()') lit = null;
    else if (l.startsWith('writeSum(')) pins = [];
  }
  return { lit, pins: pins.sort(), candles: chips };
}

describe('plus 10 and plus 9, in numbers', () => {
  it("each friend's number is one away from the right one, the buddy's leaves one candle over and Sprout Bunny's one bun bare", () => {
    expect([countedTwice(FIRST), total(FIRST), leftOut(FIRST)]).toEqual([15, 14, 13]);
    expect([countedTwice(BUDDY), total(BUDDY)]).toEqual([18, 17]);
    expect(candled(countedTwice(BUDDY), BUDDY)).toEqual({ bare: [], spare: 1 });
    expect([leftOut(PAL), total(PAL)]).toEqual([11, 12]);
    // (candles go on in place order, so the bun left bare is the last pink bun on the second tray, not the one that moved)
    expect(candled(leftOut(PAL), PAL)).toEqual({ bare: [TEN + 1], spare: 0 });
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes straight through, and still sees the working, the candles lifted first', async () => {
    const { notes, said, log } = await play({ nums: [14], picks: ['ten'] });
    expect(notes).toEqual({ first: 14 });
    expect(said).toContain(id('right'));
    expect(said).not.toContain(id('alone'));
    expect(said).toContain(id('sum.5'));
    expect(said.at(-1)).toBe(id('off'));
    expect(after(log, 'p14.show')).toEqual(['show topOff()', ...worked(FIRST)]);
    expect(log[log.indexOf(`say ${id('p14.show')}`) + 8]).toBe('go Next');
  });
  it('the move is shown once, its purpose said before it, with the empty place lit, and slowly, so it ends with its line; then the full tray and the other tray are named', async () => {
    const { log, film } = await play({ nums: [14] });
    expect(after(log, 'intro')).toEqual(['show trays(9,7)', 'show dress(1)', 'show light("ab")']);
    expect(after(log, 'demo')).toEqual(['show topOff()', 'show known("a",9)', 'show known("b",7)', 'show light("gap")', 'show moveOver()']);
    // (rule 54: "A full tray is 10, and adding more to 10 is easy" comes before "moves one pink bun over")
    expect(text('demo').indexOf('adding more to 10 is easy')).toBeLessThan(text('demo').indexOf('moves one pink bun over'));
    // (rule 45: the move starts at "So Sprout Bunny moves one pink bun over" and takes about 4 s, so it ends with
    // "to fill the first tray")
    expect(film.find(l => l.includes('lifts and crosses'))).toMatch(/taking 3\.9 s/);
    expect(after(log, 'demo.full')).toEqual(['show light("first")', 'show known("a",10)', 'show light("second")', `show known("b",${rest(DEMO)})`, 'show light("ab")']);
  });
  it("the child is told only to make the buns easy to add, with no ring and no hand, makes the move with a tap, and the question opens with nothing lit and no number on the table", async () => {
    const { log, said } = await play({ nums: [14] });
    expect(after(log, 'turn')).toEqual(['show trays(9,5)', 'show known("a",9)', 'show known("b",5)']);
    expect(text('turn')).toContain('Make them easy to add');
    expect(text('turn')).not.toMatch(/\btap\b|\bfill\b|\bmove\b/i);
    const turn = log.indexOf(`say ${id('turn')}`);
    expect(log.slice(turn + 4, turn + 6)).toEqual(['hands', 'tapMove()']);
    expect(said[said.indexOf(id('turn')) + 1]).toBe(id('how'));
    expect(stateAt(log, log.findIndex(l => l.startsWith('num ')))).toEqual({ lit: null, pins: [], candles: false });
  });
  it('if "Show me" made the move, the child hears only the plain lines, and the ending does not thank them for it', async () => {
    const mine = await play({ nums: [14] }), shown = await play({ nums: [14], moves: ['shown'] });
    expect(shown.said).toContain(id('right'));
    expect(shown.said).not.toContain(id('alone.right'));
    expect([mine.said.at(-1), shown.said.at(-1)]).toEqual(['off', 'off.shown'].map(id));
    expect(text('off')).toMatch(/^You moved/);
    expect(text('off.shown')).not.toMatch(/\byou\b/i);
    expect(after(shown.log, 'off.shown')).toEqual(['show light(null)', `show dress(${total(FIRST)})`]);
  });
  it('every number is acted out, even a silly one, and zero gets its own words', async () => {
    expect((await play({ nums: [9999, 9999] })).log).toContain('top(9999)');
    const zero = await play({ nums: [0, 13] });
    expect(zero.log).toContain('top(0)');
    expect(zero.said).toContain(id('try.zero'));
    expect(zero.said).toContain(id('zero'));
    expect(zero.said).not.toContain(id('few'));
  });
  it('a wrong number is worked through together and not asked again; too few and too many each hear what it showed, after the try', async () => {
    const few = await play({ nums: [12, 13] }), over = await play({ nums: [20, 13] });
    expect(few.said).toContain(id('few'));
    expect(over.said).toContain(id('over'));
    for (const p of [few, over]) {
      const tried = p.log.indexOf(`say ${id('try.you')}`), at = p.log.indexOf(`say ${id('p14.show')}`);
      // the try is laid in its line and its red ring comes in the next line, never in the same one
      expect(p.log[tried + 1]).toMatch(TRY);
      expect(p.log.slice(tried, at).filter(l => l === 'show showLeft()')).toHaveLength(1);
      expect(p.log[at - 2]).toBe('show showLeft()');
      expect(after(p.log, 'p14.show')).toEqual(['show topOff()', ...worked(FIRST)]);
      expect(p.log[at + 8]).toBe('go Next');
    }
  });
  it('a child who says 10 on the first trays hears that the full tray was counted right and the other tray needs candles too; 10 elsewhere is too few like any other', async () => {
    const ten = await play({ nums: [10, 10] });
    const at = ten.said.indexOf(id('ten.why'));
    expect(ten.said.slice(at - 1, at + 2)).toEqual(['try.you', 'ten.why', 'p14.show'].map(id));
    expect(after(ten.log, 'ten.why')).toEqual(['show showLeft()']);
    expect(ten.said.filter(l => l === id('ten.why'))).toHaveLength(1);
    expect(ten.said.slice(ten.said.indexOf(id('alone.how')))).toContain(id('few'));
    expect((await nextDay({ nums: [10] })).said).toEqual(['check', 'check.how', 'try.you', 'few', 'p15.show'].map(id));
  });
  it("a child who says 15, the buddy's answer, has it tried once for both, hears the whole reason and the working, gets no buddy trays, and moves alone later", async () => {
    const { log, said } = await play({ nums: [15, 13] });
    const tried = log.indexOf(`say ${id('try.both')}`);
    expect(log.slice(tried + 1, tried + 3)).toEqual(['buddy thinks 15', 'top(15)']);
    expect(said.slice(said.indexOf(id('try.both')), said.indexOf(id('try.both')) + 4)).toEqual(['try.both', 'over', 'both.why', 'p14.show'].map(id));
    expect(after(log, 'both.why')).toEqual(['show topOff()', 'show light("moved")', 'show light("first")', 'show light("second")']);
    for (const k of ['try.buddy', 'buddy.over', 'buddy.ask', 'try.palboth']) expect(said, k).not.toContain(id(k));
    expect(said).toContain(id('try.pal'));
    expect(said).toContain(id('alone'));
  });
  it("a child who says 13, Sprout Bunny's answer, has it tried once for both, hears the whole reason and the working, gets no Sprout Bunny trays, and moves alone later", async () => {
    const { log, said } = await play({ nums: [13, 13] });
    const tried = log.indexOf(`say ${id('try.palboth')}`);
    expect(log.slice(tried + 1, tried + 3)).toEqual(['pal thinks 13', 'top(13)']);
    expect(said.slice(said.indexOf(id('try.palboth')), said.indexOf(id('try.palboth')) + 4)).toEqual(['try.palboth', 'few', 'palboth.why', 'p14.show'].map(id));
    expect(after(log, 'palboth.why')).toEqual(['show topOff()', 'show light("moved")', 'show light("first")']);
    for (const k of ['try.pal', 'pal.bare', 'pal.ask', 'try.both']) expect(said, k).not.toContain(id(k));
    expect(said).toContain(id('try.buddy'));
    expect(said).toContain(id('alone'));
    expect(said.at(-2)).toBe(id('sum.4'));
  });
  it("the buddy moves one over and its 18 is really tried: one candle has no bun; the candles go before the child taps, and nothing is lit or numbered", async () => {
    const { log, said } = await play({ nums: [14] });
    expect(after(log, 'try.buddy')).toEqual(['show trays(9,8)', 'show known("a",9)', 'show known("b",8)', 'show moveOver()', 'buddy thinks 10 + 8 = 18']);
    const tried = log.indexOf(`say ${id('try.buddy')}`) + 6;
    expect(log.slice(tried, tried + 4)).toEqual(['top(18)', 'with pictures', `say ${id('buddy.over')}`, 'show showLeft()']);
    expect(said.indexOf(id('buddy.ask'))).toBe(said.indexOf(id('buddy.over')) + 1);
    expect(after(log, 'buddy.ask')).toEqual(['show topOff()']);
    const at = log.indexOf(`say ${id('buddy.ask')}`) + 2;
    expect(log.slice(at, at + 2)).toEqual(['hands', 'tapMoved()']);
    expect(stateAt(log, at)).toEqual({ lit: null, pins: [], candles: false });
  });
  it('the tap can be wrong: a first wrong tap gets a hint and a second go; a second, or Show me, gets the bun shown; each way the trays are worked', async () => {
    const run = async (taps: Found[]) => { const p = await play({ nums: [14], taps }); return { ...p, part: p.said.slice(p.said.indexOf(id('buddy.ask')) + 1, p.said.indexOf(id('try.pal'))), taps: p.log.filter(l => l === 'tapMoved()').length }; };
    const buddyWorked = ['show light("first")', 'show known("a",10)', 'show light("b")', 'show light("second")', `show known("b",${rest(BUDDY)})`, 'show light("ab")'];
    const found = await run(['found']);
    expect([found.part, found.taps]).toEqual([['buddy.found'].map(id), 1]);
    expect(after(found.log, 'buddy.found')).toEqual(buddyWorked);
    const second = await run(['missed', 'found']);
    expect([second.part, second.taps]).toEqual([['twice.hint', 'buddy.found'].map(id), 2]);
    const hint = second.log.indexOf(`say ${id('twice.hint')}`);
    expect(second.log.slice(hint - 3, hint + 4)).toEqual(['hands', 'tapMoved()', 'with pictures', `say ${id('twice.hint')}`, 'show light("first")', 'hands', 'tapMoved()']);
    const twice = await run(['missed', 'missed']);
    expect([twice.part, twice.taps]).toEqual([['twice.hint', 'buddy.look'].map(id), 2]);
    const shown = await run(['shown']);
    expect([shown.part, shown.taps]).toEqual([['buddy.look'].map(id), 1]);
    // "It is this pink bun": the light goes to it first
    expect(after(shown.log, 'buddy.look')).toEqual(['show light("moved")', ...buddyWorked]);
    for (const p of [found, second, twice, shown]) {
      const k = p.part.at(-1)!.slice(8);
      expect(p.log[p.log.indexOf(`say ${id(k)}`) + after(p.log, k).length + 1]).toBe('go Next');
    }
  });
  it("Sprout Bunny moves one over and its 11 is really tried: one bun has none; the child picks 9 or 10 while the candles and rings stay, and either way hears the reason on the trays", async () => {
    for (const pick of ['nine', 'ten']) {
      const { log, said } = await play({ nums: [14], picks: [pick] });
      expect(after(log, 'try.pal')).toEqual(['show trays(9,3)', 'show known("a",9)', 'show known("b",3)', 'show moveOver()', 'pal thinks 9 + 2 = 11', 'show light("a")', 'show light("second")', 'show light(null)']);
      const tried = log.indexOf(`say ${id('try.pal')}`) + 9;
      expect(log.slice(tried, tried + 4)).toEqual(['top(11)', 'with pictures', `say ${id('pal.bare')}`, 'show showLeft()']);
      const asked = log.indexOf(`pick ${pick}`);
      expect(log.slice(tried + 4, asked)).toEqual([`say ${id('pal.ask')}`]);
      expect(stateAt(log, asked)).toEqual({ lit: 'left', pins: [], candles: true });
      const tail = ['show light("first")', 'show known("a",10)', 'show light("second")', `show known("b",${rest(PAL)})`];
      expect(after(log, `pal.${pick}`)).toEqual(['show topOff()', ...(pick === 'nine' ? ['show light("a")'] : []), 'show light("moved")', ...tail]);
      expect(log[log.indexOf(`say ${id(`pal.${pick}`)}`) + after(log, `pal.${pick}`).length + 1]).toBe('go Next');
      expect(said).toContain(id(`pal.${pick}`));
    }
  });
  it('a child who was not right at first makes the move alone, told only to make the buns easy to add, then says how many with nothing lit and no number on the table; the 10 comes only in the working; one who was right does not', async () => {
    for (const n of [15, 13, 10, 0, 20]) {
      const wrong = await play({ nums: [n, 13] });
      const at = wrong.log.indexOf(`say ${id('alone')}`);
      expect(wrong.log.slice(at + 1, at + 7), String(n)).toEqual(['show trays(9,4)', 'show known("a",9)', 'show known("b",4)', 'hands', 'tapMove()', `say ${id('alone.how')}`]);
      const ask = wrong.log.findIndex((l, i) => i > at && l.startsWith('num '));
      expect(stateAt(wrong.log, ask)).toEqual({ lit: null, pins: [], candles: false });
      expect(wrong.said.slice(-5)).toEqual(['try.you', 'alone.right', 'alone.why', 'sum.4', 'off'].map(id));
      // (the bun that moved hops at "with the pink bun that moved")
      expect(after(wrong.log, 'alone.why')).toEqual(['show topOff()', ...worked(EXTRA)]);
    }
    // "Show me" made the move: being right is not credited as filling the tray, and the ending is the plain one
    const shown = await play({ nums: [12, 13], moves: ['tap', 'shown'] });
    expect(shown.said.slice(-5)).toEqual(['try.you', 'right', 'alone.why', 'sum.4', 'off.shown'].map(id));
    // wrong here too: no more trays that day (the next day is the second try)
    const again = await play({ nums: [12, 14] });
    expect(again.said.slice(-5)).toEqual(['try.you', 'over', 'alone.why', 'sum.4', 'off'].map(id));
    expect(again.log.filter(l => /^(show )?trays\(/.test(l)).at(-1)).toBe('show trays(9,4)');
    expect((await play({ nums: [14] })).said).not.toContain(id('alone'));
  });
  it("the sum is written last on the child's own last trays (a child who was right gets their 9 and 5 back as they left them), row by row as it is said, the answer last of all, with each part lit as it is read; it waits for the child; then every bun gets its candle", async () => {
    const right = await play({ nums: [14] }), wrong = await play({ nums: [12, 13] });
    const rows = (a: number, b: number) => { const w = (k: number) => `show writeSum(${a},${b},["10 + ${b - 1}"],${k})`; return [w(1), 'show light("ab")', w(2), 'show light("first")', 'show light("moved")', w(3), 'show light("ab")']; };
    expect(after(right.log, 'sum.5')).toEqual(['show trays(9,5,true)', 'show light("a")', 'show light("b")', ...rows(...FIRST)]);
    expect(after(wrong.log, 'sum.4')).toEqual(rows(...EXTRA));
    for (const [p, n] of [[right, total(FIRST)], [wrong, total(EXTRA)]] as const) {
      const sum = p.log.findIndex(l => l.startsWith('show writeSum('));
      expect(p.log.slice(sum).filter(l => l.startsWith('go '))).toHaveLength(1);
      expect(p.log.slice(sum).some(l => l.startsWith('num ') || l === 'hands')).toBe(false);
      expect(after(p.log, 'off')).toEqual(['show light(null)', `show dress(${n})`]);
      // (the candles were lifted before the sum, so the ending's find every bun bare)
      expect(stateAt(p.log, sum).candles).toBe(false);
    }
  });
  it('the next day is asked cold: the trays come with their numbers and no move, and the working makes the move after, right or wrong', async () => {
    for (const n of [15, 14, 16, 0]) {
      const p = await nextDay({ nums: [n] });
      expect(after(p.log, 'check')).toEqual(['show trays(9,6)', 'show known("a",9)', 'show known("b",6)']);
      const ask = p.log.findIndex(l => l.startsWith('num '));
      expect(p.log.slice(0, ask).some(l => /moveOver|tapMove|light/.test(l))).toBe(false);
      expect(stateAt(p.log, ask)).toEqual({ lit: null, pins: ['a9', 'b6'], candles: false });
      expect(p.log).toContain(`top(${n})`);
      expect(p.said).toContain(id(n === 15 ? 'right' : n === 14 ? 'few' : n === 16 ? 'over' : 'zero'));
      for (const k of ['try.both', 'try.palboth', 'ten.why', 'alone.right']) expect(p.said).not.toContain(id(k));
      expect(after(p.log, 'p15.show')).toEqual(['show topOff()', 'show moveOver()', 'show light("first")', 'show known("a",10)', 'show light("second")', `show known("b",${rest(NEXT_DAY)})`, 'show light("ab")']);
      expect(p.log.filter(l => l === 'hands')).toEqual([]);
      expect(p.log.slice(-2)).toEqual(['go Next', 'clear()']);
    }
    expect(NINE_LESSON.card({ first: 15 })[0]).toBe('Your first answer: 15 buns for 9 blue and 5 pink');
  });
});

describe('a tap that goes wrong while the child moves a pink bun over', () => {
  it('has a short kind line for each way: a blue bun, and the empty place', () => {
    expect(slipIds(NINE_SLIPS)).toEqual(['slip.blue', 'slip.place'].map(id));
    expect(BEAT_LINES.find(l => l.id === NINE_SLIPS.move?.blue)?.text).toMatch(/^The blue buns are on the first tray already/);
    expect(BEAT_LINES.find(l => l.id === NINE_SLIPS.move?.place)?.text).toMatch(/^That is the empty place/);
  });
  it('is told why once in a lesson, and after that only the shake', () => {
    const heard: string[] = [], once = new OnceEach(x => heard.push(x));
    for (let i = 0; i < 3; i++) for (const x of slipIds(NINE_SLIPS)) once.say(x);
    expect(heard).toEqual(slipIds(NINE_SLIPS));
  });
  it('the trays ask for these lines only that way, keep them with their count words, point no hand, bring "Show me" at the second wrong tap, and change the table before the bun slides', () => {
    const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    const kit = src('../../three/frameKit.ts');
    const uses = kit.split('\n').filter(l => /this\.slips\.move/.test(l));
    expect(uses.length).toBeGreaterThan(0);
    for (const l of uses) expect(l).toContain('this.once.say(');
    expect(kit).toContain('...slipIds(this.slips)];');
    expect(src('./nineLesson.ts')).toContain('slips: NINE_SLIPS');
    // (with the voice off every picture of a line comes at once: the bun is on the first tray before it slides,
    // and the trays' numbers go with it)
    const move = kit.slice(kit.indexOf('private moveOne('), kit.indexOf('async moveOver('));
    expect(move.indexOf('t.at[to] = k')).toBeLessThan(move.indexOf('this.go('));
    expect(move).toContain("this.unpin(p => p.id.startsWith('k-'))");
    // (no hand points at a bun to move, and the second wrong tap brings "Show me" at once)
    expect(kit).toContain("this.job?.kind === 'moved' || this.job?.kind === 'move') return null;");
    expect(kit).toContain('if ((j.miss = (j.miss ?? 0) + 1) === 2) this.onStuck?.();');
    // (once a bun has moved, the full tray's number is in neither colour: in blue it would read as 10 blue buns)
    expect(kit).toContain("...(byTray && c === 'a' ? {} : { c })");
    // (a candle is tall: it is left out of the box the friends keep clear of, as a cherry is)
    expect(kit).toContain('((this.cherry || this.candle) && m.geometry === this.geo.topper)');
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  const kids: Record<string, Child> = {
    'right every time': { nums: [14], picks: ['ten'] },
    'wrong every time': { nums: [10, 14], picks: ['nine'], taps: ['missed', 'missed'], slips: ['blue', 'place'] },
    'too many (20)': { nums: [20, 13] },
    "giving the buddy's 15": { nums: [15, 13], picks: ['ten'] },
    "giving Sprout Bunny's 13": { nums: [13, 13], taps: ['missed', 'found'] },
    'sure there are zero': { nums: [0, 0], taps: ['shown'], moves: ['shown', 'shown'] },
    'typing a silly number': { nums: [9999, 9999] },
    'right at first, then wrong about the bun and the tray': { nums: [14], picks: ['nine'], taps: ['missed', 'missed'] },
    'wrong at first, then right alone': { nums: [12, 13] },
    'asking to be shown each time': { nums: [12, 12], taps: ['shown'], moves: ['shown', 'shown'] },
    'right, with "Show me" making the move': { nums: [14], picks: ['ten'], moves: ['shown'] },
  };
  const again = (c: Child): Child => ({ ...c, nums: [...c.nums], picks: c.picks && [...c.picks], taps: c.taps && [...c.taps], moves: c.moves && [...c.moves] });
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    const { log } = await play(again(kid));
    expect(scriptProblems({ steps: stepsOf(log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [15, 14, 0, 16, 10, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (line: string) => BEAT_LINES.find(l => l.id === line)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const [name, kid] of Object.entries(kids)) expect(stillStretches(stepsOf((await play(again(kid))).log), words), name).toEqual([]);
    for (const n of [15, 14, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    // every call that moves something on the table (not the child's own taps, not a light or a number)
    const move = /^(show )?(trays|moveOver|top|dress|topOff|showLeft|clear)\(/;
    /** the line a move is made in (the line said with pictures that it follows), or null when it is made in silence */
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. the questions "How many buns?" (twice for a child not right at first) and "How many on the first tray?":
    //    every question waits;
    // 2. the child's tap that moves a pink bun over, on the first trays and on the child's own last trays: a job
    //    for the hands, nothing moving until the child taps;
    // 3. "Your buddy added one bun two times. Which bun was it? Tap it.", then the child's tap, and the hint
    //    before a second tap: a question and a job for the hands;
    // 4. each real try stands a moment between the line that lays it and the line that marks what it showed;
    // 5. zero: nothing is coming, so nothing moves under "Zero is none at all, so no candles are brought";
    // 6. the next day's trays leave after the last line, with nothing left to say over them.
    // None of the first five is a move made by the world outside a line, so in the lesson no move stands alone:
    for (const kid of Object.values(kids)) expect(alone((await play(again(kid))).log)).toEqual([]);
    expect(alone((await nextDay({ nums: [15] })).log)).toEqual(['clear()']);
    // each move is in the line that names it
    const wrong = await play({ nums: [12, 14], picks: ['nine'] });
    const where = (l: string, from = 0) => lineOf(wrong.log, wrong.log.indexOf(l, from));
    expect(where('show trays(9,7)')).toBe(id('intro'));
    expect(where('show dress(1)')).toBe(id('intro'));
    expect(where('show moveOver()')).toBe(id('demo'));
    expect(where('show trays(9,5)')).toBe(id('turn'));
    expect(where('top(12)')).toBe(id('try.you'));
    expect(where('show moveOver()', wrong.log.indexOf(`say ${id('try.buddy')}`))).toBe(id('try.buddy'));
    expect(where('top(18)')).toBe(id('try.buddy'));
    expect(where('show moveOver()', wrong.log.indexOf(`say ${id('try.pal')}`))).toBe(id('try.pal'));
    expect(where('top(11)')).toBe(id('try.pal'));
    expect(where('show trays(9,4)')).toBe(id('alone'));
    expect(where('top(14)')).toBe(id('try.you'));
    expect(where('show dress(13)')).toBe(id('off'));
    const day = await nextDay({ nums: [14] });
    expect(lineOf(day.log, day.log.indexOf('show moveOver()'))).toBe(id('p15.show'));
    // a real try made inside its line is still a try: said whose it is, acted out, and what it showed said after
    const steps = stepsOf(wrong.log).filter(x => x.k !== 'show');
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('top(12)')).toEqual([`say ${id('try.you')}`, `say ${id('few')}`]);
    expect(around('top(18)')).toEqual([`say ${id('try.buddy')}`, `say ${id('buddy.over')}`]);
    expect(around('top(11)')).toEqual([`say ${id('try.pal')}`, `say ${id('pal.bare')}`]);
  });
  it('nothing said, lit or numbered before a question gives its answer away', async () => {
    const { log } = await play({ nums: [12, 14] });
    const line = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    const says = (from: number, to: number) => log.slice(from, to).filter(l => l.startsWith('say ')).map(line);
    const turn = log.indexOf(`say ${id('turn')}`), ask = log.findIndex(l => l.startsWith('num '));
    for (const l of says(turn, ask)) expect(l).not.toMatch(/\b(10|14)\b/);
    const extra = log.indexOf(`say ${id('alone')}`), asked = log.findIndex((l, i) => i > extra && l.startsWith('num '));
    for (const l of says(extra, asked)) expect(l).not.toMatch(/\b13\b/);
    const day = (await nextDay({ nums: [14] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b(10|15)\b/);
    // Sprout Bunny's question names her 9 and not the 10 that is its answer, and its buttons go as numbers go
    expect(text('pal.ask')).not.toMatch(/\b10\b/);
    // the find-it taps open with no candle and no red ring on the trays (the kit takes the hint's light away as
    // the tap opens, and points no hand at the bun)
    for (const kid of Object.values(kids)) {
      const p = await play(again(kid));
      p.log.forEach((l, i) => { if (l !== 'tapMoved()') return; const st = stateAt(p.log, i); expect([st.candles, st.lit === 'left']).toEqual([false, false]); });
    }
  });
  it('every child has at least two jobs for the hands, and moves a bun over at least once', async () => {
    for (const [name, kid] of Object.entries(kids)) {
      const { log } = await play(again(kid));
      expect(log.filter(l => l === 'tapMove()').length, name).toBeGreaterThanOrEqual(1);
      expect(log.filter(l => l === 'tapMove()' || l === 'tapMoved()').length, name).toBeGreaterThanOrEqual(2);
    }
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.nine.')))).toEqual([]);
  });
  const spoken = (line: string) => wordsOf(BEAT_LINES.find(l => l.id === line)?.said ?? '').split(/\s+/).length;
  const talk = (lines: string[]) => { const n = lines.reduce((sum, line) => sum + spoken(line), 0); return { n, s: Math.round(lines.length * 0.3 + n / 2.6) }; };
  it('the child who is right every time is through in 210 s by estimate, with 25 s for the waits (401 spoken words as built)', async () => {
    const { said } = await play(again(kids['right every time']));
    const { n, s } = talk(said);
    console.log(`right every time: ${n} spoken words, about ${s} s of talking at 2.6 words a second`);
    expect(s + 25).toBeLessThanOrEqual(210);
    expect(n).toBeLessThanOrEqual(410);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.nine.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (moves a pink bun; says 14 for 9 blue and 5 pink; taps the bun that moved; picks "10")', kids['right every time']],
      ['A CHILD WHO IS RIGHT, BUT WAITS FOR "SHOW ME" TO MOVE THE BUN (says 14; taps the bun that moved; picks "10")', kids['right, with "Show me" making the move']],
      ['A CHILD WHO IS WRONG EVERY TIME (taps a blue bun, then the empty place, then a pink bun; says 10; taps a wrong bun twice for the buddy; picks "9"; says 14 on the last trays)', kids['wrong every time']],
      ["A CHILD WHO SAYS 15, AS THE BUDDY WOULD (so there are no buddy trays); PICKS \"10\"; MOVES A BUN ON THE LAST TRAYS AND SAYS 13", kids["giving the buddy's 15"]],
      ["A CHILD WHO SAYS 13, AS SPROUT BUNNY WOULD (so there are no Sprout Bunny trays); TAPS A WRONG BUN, THEN THE RIGHT ONE; SAYS 13 ON THE LAST TRAYS", kids["giving Sprout Bunny's 13"]],
      ['A CHILD WHO SAYS 0, TWICE, AND ASKS TO BE SHOWN EACH TIME', kids['sure there are zero']],
    ];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), { n, s } = talk(p.heard);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID: ${n}, about ${s} s of talking at 2.6 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const n of [15, 14]) {
      const p = await nextDay({ nums: [n] });
      parts.push(`THE NEXT DAY, A CHILD WHO SAYS ${n} FOR 9 BLUE BUNS AND 6 PINK`, '', ...p.film, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.nine.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  const said = (line: string) => BEAT_LINES.find(l => l.id === line)?.said ?? BEAT_LINES.find(l => l.id === line)!.text;
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.nine.')).map(l => l.id).sort()).toEqual([...NINE_LINES].sort());
    expect(NINE_LINES).toHaveLength(41);
    for (const line of NINE_LINES) expect(LEARN_LINES.some(l => l.id === line), line).toBe(true);
  });
  it('every line the script can say is said by some child; only the two for a wrong tap are left to the trays', async () => {
    const heard = new Set<string>();
    const all: Child[] = [{ nums: [14], picks: ['ten'] }, { nums: [15, 13], picks: ['nine'], taps: ['missed', 'missed'] }, { nums: [13, 12], taps: ['missed', 'found'] }, { nums: [10, 20] }, { nums: [0, 0], taps: ['shown'], moves: ['shown', 'shown'] }];
    for (const c of all) for (const line of (await play(c)).said) heard.add(line);
    for (const n of [15, 14]) for (const line of (await nextDay({ nums: [n] })).said) heard.add(line);
    expect(NINE_LINES.filter(line => !heard.has(line))).toEqual(slipIds(NINE_SLIPS));
  });
  it('a line explains in a sentence or three, and never runs on; a feeling tag opens each spoken form and is in no words on screen', () => {
    for (const line of NINE_LINES) {
      expect(wordsOf(said(line)).split(/\s+/).length, line).toBeGreaterThanOrEqual(6);
      expect(wordsOf(said(line)).split(/\s+/).length, line).toBeLessThanOrEqual(40);
      expect(said(line), line).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/[[\]]/);
    }
  });
  it('no ending about learning, and the voice never reads a digit or a blank it should say as a word', () => {
    for (const line of NINE_LINES) { expect(wordsOf(said(line)), line).not.toMatch(/learn|explain|great job|well done|thank you/i); expect(wordsOf(said(line)), line).not.toMatch(/\d|\{/); }
  });
  it('"how" is said on both days and after "Show me": it never says "you filled", and only the solo tray\'s, asked after its move, says "now"; a line that fits any number says "not every"', () => {
    for (const k of ['how', 'check.how', 'alone.how']) expect(text(k), k).not.toMatch(/you filled/i);
    for (const k of ['how', 'check.how']) expect(text(k), k).not.toMatch(/\bnow\b/i);
    expect(text('alone.how')).toBe('How many buns are on the two trays now?');
    expect(text('few')).toContain('not every bun');
    expect(text('over')).toContain('not all of your');
  });
  it('one meaning per word: the friends added, so no friend line says "counted"; a tray "now has" what is on it; "adding more to 10", never "to 10 is easy to add to"; the six in sixteen only where it is true', () => {
    for (const k of ['both.why', 'try.buddy', 'buddy.ask', 'twice.hint', 'buddy.found', 'buddy.look', 'try.pal', 'pal.ask', 'pal.ten', 'pal.nine']) expect(text(k), k).not.toMatch(/count/i);
    for (const line of NINE_LINES) {
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/still has|easy to add to/);
      if (line !== id('demo.full')) expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/hear the/);
    }
  });
  it('the numbers in the lines are the numbers on the trays', () => {
    const has = (k: string, ...parts: string[]) => { for (const p of parts) expect(text(k), `${k}: ${p}`).toContain(p); };
    const [d, f, b, p, e, n] = [DEMO, FIRST, BUDDY, PAL, EXTRA, NEXT_DAY];
    has('demo', `${d[0]} blue buns and ${d[1]} pink`);
    has('demo.full', `has ${TEN}`, `other tray has ${rest(d)}`, `${TEN} and ${rest(d)} make ${total(d)}`);
    has('turn', `${f[0]} blue buns and ${f[1]} pink`);
    has('try.both', `said ${countedTwice(f)}`);
    has('try.palboth', `said ${leftOut(f)}`);
    has('both.why', `${countedTwice(f)} is one too many`);
    has('palboth.why', `${leftOut(f)} is one too few`);
    has('p14.show', `now has ${rest(f)}`, `${TEN} and ${rest(f)} make ${total(f)}`);
    has('try.buddy', `${b[0]} blue buns and ${b[1]} pink`, `${TEN} on the full tray, and ${b[1]} pink buns, make ${countedTwice(b)}`);
    has('buddy.over', `${countedTwice(b)} is one too many`);
    has('twice.hint', `added ${b[1]} pink buns`);
    for (const k of ['buddy.found', 'buddy.look']) has(k, `only ${rest(b)}`, `${TEN} and ${rest(b)} make ${total(b)}`);
    has('try.pal', `${p[0]} blue buns and ${p[1]} pink`, `${p[0]} on the first tray, and ${rest(p)} on the other, make ${leftOut(p)}`);
    has('pal.bare', `${leftOut(p)} is one too few`);
    has('pal.ask', `thought the first tray had ${p[0]}`);
    for (const k of ['pal.ten', 'pal.nine']) has(k, `${TEN} and ${rest(p)} make ${total(p)}`);
    has('alone', `${e[0]} blue buns and ${e[1]} pink`);
    has('alone.why', `now has ${rest(e)}`, `${TEN} and ${rest(e)} make ${total(e)}`);
    has('sum.5', `your ${f[0]} and ${f[1]} again`, `${f[0]} + ${f[1]} is the same as ${TEN} + ${rest(f)}`, `makes ${total(f)}`);
    has('sum.4', `${e[0]} + ${e[1]} is the same as ${TEN} + ${rest(e)}`, `makes ${total(e)}`);
    has('check', `${n[0]} blue buns and ${n[1]} pink`);
    has('p15.show', `now has ${rest(n)}`, `${TEN} and ${rest(n)} make ${total(n)}`);
  });
});
