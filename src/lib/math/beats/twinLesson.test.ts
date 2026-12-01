// Doubles played with a pretend child and a pretend world: every kind of child gets to the end, every number the
// child gives is acted out, each friend's idea is tried on the trays, nothing gives an answer away before it's
// asked, and the words keep to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { BUDDY, DEMO, EXTRA, FIRST, NEXT_DAY, PAL, TWIN_LESSON, TWIN_LINES, TWIN_SLIPS, type Odd, type TwinWorld } from './twinLesson';
import type { Teller } from './types';
import { TRAY, bigDouble, countOn, double, forgotOne, odd, pairs, partner, total } from './twin';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { OnceEach, slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked, in order (none left: the first choice);
 *  how each tap for the pink bun with no partner ends (none left: on that bun); and `slip`: while giving each
 *  blue bun a partner, a first tap on an empty place with no blue bun across from it (the kit's short line, heard
 *  once; the job ends the same way whatever is tapped). */
type Child = { nums: number[]; picks?: string[]; taps?: Odd[]; slip?: boolean };

/** what a reader of the cold read is told each picture is, by the world's call */
const PICTURE: Record<string, string> = {
  topOff: 'every chip lifts away, from the buns and from the row in front; the rings go',
  'light("a")': 'a yellow ring lights each blue bun (any other ring goes)',
  'light("b")': 'a yellow ring lights each pink bun (any other ring goes)',
  'light("ab")': 'a yellow ring lights every bun on both trays',
  'light("pairs")': 'a yellow ring lights every bun that has a partner in the same place on the other tray (any other ring goes)',
  'light("odd")': 'a yellow ring lights the pink bun with no partner, and it hops (any other ring goes)',
  'light("missed")': 'a yellow ring lights the bun the child just tapped and its partner in the same place on the other tray (any other ring goes)',
  'light(null)': 'the yellow rings go; the numbers stay',
  showLeft: 'a red ring comes on what is left over: each bun that has no chip, or each chip that has no bun',
  oneMore: 'one more pink bun slides onto the pink tray, into its next empty place; the numbers and the rings stay',
  tapOdd: 'the child taps one bun: the pink bun with no partner gets a yellow ring, any other bun shakes, and either way the tap is over. No hand points at a bun; "Show me" rings the bun',
  tapMatch: 'each empty place across from a blue bun that the child taps gets a pink bun, with the next number by it, heard as it lands; a tap anywhere else shakes what is there, and the first time of each kind a short line says why. A moment after the last pink bun the numbers go',
  clear: 'the trays slide away with everything on them',
};
const s = (n: unknown) => (n === 1 ? '' : 's');
const colour = (c: unknown) => (c === 'a' ? 'blue' : 'pink');
const picture = (key: string, a: unknown[], l: string) =>
  key === 'trays' ? `any trays on the table slide away with everything on them; two bun trays of 2 rows of 5 places slide in, side by side (one under the other on a phone): ${a[0] ? `${a[0]} blue buns in the first tray's first places` : 'the first tray empty'}, ${a[1] ? `${a[1]} pink buns in the second tray's first places` : 'the second tray empty'}`
  : key === 'fill' ? `${a[0]} blue bun${s(a[0])} come one after another onto the first tray, into its first empty places`
  : key === 'known' ? `the number ${a[1]} stands by the tray of the ${colour(a[0])} buns, written in ${colour(a[0])}; it stays there`
  : key === 'count' ? `the yellow ring goes to ${colour(a[2] ?? 'b')} bun number ${a[0]} alone, and the number ${a[1]} stands by that bun, in place of any number it had`
  : key === 'top' || key === 'dress' ? (a[0] ? `${a[0]} chocolate chip${a[0] === 1 ? ' comes' : 's come one after another'}, one onto each bun that has none, ${a[2] === 'b' ? 'the pink buns first and then the blue ones' : 'the blue buns first, in the order of the places'}; a chip with no bun stops in a row in front of the trays (at most 10 are shown there, with a card saying how many were asked for). Any count numbers by the buns go` : 'no chip comes')
  : key === 'writeSum' ? sumPicture(a[0] as number, a[1] as number, a[2] as string[], a[3] as number | undefined)
  : PICTURE[l] ?? PICTURE[key] ?? l;
/** the written sum as far as it is written: its first row without the answer, each line under it in turn, then the answer */
const sumPicture = (a: number, b: number, under: string[], rows = under.length + 2) =>
  rows === 1 ? `the sum begins over the trays: ${a} + ${b}, the ${a} in blue and the ${b} in pink, with no answer yet; the numbers by the buns and the trays go`
  : rows <= under.length + 1 ? `under ${a} + ${b} comes the next line: "${under[rows - 2]}"`
  : `the answer comes: the sum reads ${a} + ${b} = ${a + b}, with ${under.map(x => `"${x}"`).join(' and ')} under it`;
/** a real try: chips for a number someone gave, whose result the child is then told about (rules 6 to 8) */
const TRY = /^top\(/;
/** the lines in which the answer is worked out on the trays, a light going to the double and then to the one more as they are said (rules 10 and 11) */
const WORKING = /\.(p13|p9)\.show$|\.both\.why$|\.buddy\.(found|look)$|\.pal\.(small|big)$|\.alone\.why$/;
/** what the log keeps of a call (what happens), and how long it takes (the kit's business; the cold read says it) */
const kept = (key: string, a: unknown[]): [unknown[], unknown] =>
  key === 'trays' ? [[a[0], a[1]], a[2]] : key === 'fill' || key === 'dress' ? [[a[0]], a[1]] : key === 'top' ? [a[2] === 'b' ? [a[0], 'b'] : [a[0]], a[1]]
  : key === 'oneMore' || key === 'clear' ? [[], a[0]] : key === 'count' ? [[a[0], a[1], a[2] ?? 'b'], undefined] : [a, undefined];
/** the lines that say what's about to be tried, and whose try it is */
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [];
  /** the run as a reader would follow it: each line as it shows on screen (its numbers filled in), and what the
   *  picture or the child does */
  const film: string[] = [];
  /** inside a line's picture: the second of the line it comes at; and whether a bun slid in earlier in the same
   *  picture, so what comes after it in that picture waits for it to land */
  let cue: number | null = null, matched = false, landing = false;
  const shown = (id: string, n?: number, m?: number, k?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? '')).replaceAll('{m}', String(m ?? '')).replaceAll('{k}', String(k ?? ''));
  const world = new Proxy({} as TwinWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const [args, over] = kept(key, a);
      const l = `${key}(${args.map(x => JSON.stringify(x)).join(',')})`;
      // (a picture that goes with a line, acted out while it is said, is a 'show'; a real try is itself wherever it happens)
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      film.push(cue == null ? `(picture: ${picture(key, a, l)})` : `(picture, ${cue} s into that line${landing ? ', as that bun lands' : over ? `, taking ${over} s` : ''}: ${picture(key, a, l)})`);
      if (key === 'oneMore') landing = true;
      if (key === 'tapMatch' && child.slip && !matched) film.push(`(the child first taps an empty place with no blue bun across from it: nothing comes, and a short line is heard once, not shown: "${shown(TWIN_SLIPS.match!.place!)}")`);
      if (key === 'tapMatch') matched = true;
      if (key !== 'tapOdd') return Promise.resolve();
      const how = child.taps?.shift() ?? 'found';
      film.push(`(the child ${how === 'found' ? 'taps the pink bun with no partner' : how === 'missed' ? 'taps another bun' : 'waits, and then taps "Show me"'})`);
      return Promise.resolve(how);
    },
  });
  const speak = (id: string, n?: number, m?: number, k?: number) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n, m, k)}`); };
  const teller: Teller = {
    say: async (id, n, m, k) => { speak(id, n, m, k); },
    // (a line said with its pictures: marked as one, then each picture in the order of its second, as the player does)
    sayWith: async (id, cues, n, m, k) => { log.push('with pictures'); speak(id, n, m, k); for (const [at, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = at; landing = false; await act(); } cue = null; landing = false; },
    num: async (q, id, k) => { if (id) speak(id, k); const n = child.nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async (q, choices, id) => { if (id) speak(id); const p = child.picks?.shift() ?? choices[0].id; log.push(`pick ${p}`); film.push(`(asked "${q}", with the buttons ${choices.map(c => `"${c.text}"`).join(' and ')}: the child picks "${choices.find(c => c.id === p)?.text ?? p}")`); return p as never; },
    hands: async (words, job) => { log.push('hands'); film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => { if (text) { log.push(`${who} thinks ${text}`); film.push(`(${cue == null ? '' : `${cue} s into that line, `}a thought over ${who === 'pal' ? "Sprout Bunny's" : "the buddy's"} head: ${text})`); } },
    myBet: () => {}, beat: () => {},
  };
  return { log, said, world, teller, film };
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
const play = async (c: Child) => { const p = pretend(c); const notes = await TWIN_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await TWIN_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.twin.${k}`;
const text = (k: string) => BEAT_LINES.find(l => l.id === id(k))!.text;
/** the pictures of a line said with pictures: the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string) => { const at = log.indexOf(`say ${id(k)}`); let end = at + 1; while (end < log.length && (log[end].startsWith('show ') || / thinks /.test(log[end]))) end++; return log.slice(at + 1, end); };
/** a count shown by the buns of one colour, from the `from`th: the log's words for it */
const counts = (ns: number[], from = 1, c: 'a' | 'b' = 'b') => ns.map((n, i) => `show count(${from + i},${n},"${c}")`);
/** the working as the log has it, on trays [a, b]: the double lit, its number by its last pink bun, the one more lit, the total by it */
const worked = (t: readonly [number, number]) => ['show light("pairs")', ...counts([double(t)], pairs(t)), 'show light("odd")', ...counts([total(t)], pairs(t) + 1)];
/** what is on the trays at a point of the run, as the log has it: what the rings are on, whether a bun has a
 *  count's number by it, and whether a chip is on the table */
function stateAt(log: string[], end: number) {
  let lit: string | null = null, numbered = false, chips = false;
  for (const raw of log.slice(0, end)) {
    const l = raw.replace(/^show /, ''), light = l.match(/^light\((.*)\)$/);
    if (l.startsWith('trays(')) { lit = null; numbered = false; chips = false; }
    else if (light) lit = JSON.parse(light[1]);
    else if (l.startsWith('count(')) { lit = 'count'; numbered = true; }
    else if (l === 'uncount()') { lit = null; numbered = false; }
    else if (/^(top|dress)\(/.test(l)) { lit = null; numbered = false; chips ||= !/^(top|dress)\(0[,)]/.test(l); }
    else if (l === 'topOff()') { lit = null; chips = false; }
    else if (l === 'showLeft()') lit = 'left';
    else if (l === 'tapMatch()' || l === 'tapOdd()') lit = null;
    else if (l.startsWith('writeSum(')) numbered = false;
  }
  return { lit, numbered, chips };
}

describe('doubles, in numbers', () => {
  it("the buddy's 14 chips go on the pink buns first, so the one bun left bare is a blue bun with a partner: the pink bun the child then looks for is not the one ringed", () => {
    const [a, b] = BUDDY;
    const pinkFirst = [...Array.from({ length: b }, (_, i) => i + TRAY), ...Array.from({ length: a }, (_, i) => i)];
    const bare = pinkFirst.slice(forgotOne(BUDDY));
    expect(bare).toEqual([a - 1]);
    expect(partner(bare[0])).toBeLessThan(TRAY + b);
    expect(odd(BUDDY)).toEqual([TRAY + a]);
    expect(bare).not.toContain(odd(BUDDY)[0]);
  });
  it("Sprout Bunny's 13 leaves two chips over on 5 and 6, and the buddy's 12 is one too few on the first trays", () => {
    expect([bigDouble(PAL), total(PAL)]).toEqual([13, 11]);
    expect([forgotOne(FIRST), total(FIRST)]).toEqual([12, 13]);
    expect(countOn(FIRST[0], FIRST[0])).toEqual([7, 8, 9, 10, 11, 12]);
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes straight through, and still sees the working with their chips left on the buns', async () => {
    const { notes, said, log } = await play({ nums: [13], picks: ['small'] });
    expect(notes).toEqual({ first: 13 });
    expect(said).toContain(id('right'));
    expect(said).not.toContain(id('alone'));
    expect(said).toContain(id('sum.5'));
    expect(after(log, 'p13.show')).toEqual(worked(FIRST));
    expect(log[log.indexOf(`say ${id('p13.show')}`) + 5]).toBe('go Next');
  });
  it('the child gives each blue bun a partner with their own taps; the idea is shown once, on 4 and 4 and one more, with a chip for each bun, before the child is asked anything', async () => {
    const { log } = await play({ nums: [13] });
    expect(after(log, 'intro')).toEqual(['show trays(0,0)', 'show fill(4)']);
    const match = log.indexOf(`say ${id('match')}`);
    expect(log.slice(match + 1, match + 4)).toEqual(['show light("a")', 'hands', 'tapMatch()']);
    expect(after(log, 'need')).toEqual(['show dress(1)', 'show light("ab")']);
    // what is there is shown, then named; the double is counted on, a light going to each pink bun as its number is said
    expect(after(log, 'demo')).toEqual(['show topOff()', 'show light("a")', 'show known("a",4)', 'show light("b")', 'show known("b",4)', 'show light("pairs")', 'show light("a")', ...counts([5, 6, 7, 8]), 'show light("pairs")']);
    // the one more comes, the pink tray's number changing as it lands, and its 9 stands beside the 8
    expect(after(log, 'demo.more')).toEqual(['show oneMore()', 'show known("b",5)', 'show light("pairs")', 'show light("odd")', ...counts([9], 5)]);
    // the need paid off: 9 chips, one for each bun, none left over
    expect(after(log, 'demo.chips')).toEqual([`show dress(${total(DEMO)})`]);
    const ask = log.findIndex(l => l.startsWith('num '));
    expect(log.indexOf(`say ${id('demo.more')}`)).toBeLessThan(log.indexOf(`say ${id('demo.chips')}`));
    expect(log.indexOf(`say ${id('demo.chips')}`)).toBeLessThan(ask);
  });
  it('the first try is asked cold: nothing is counted or lit on 6 and 6, one more pink bun comes, and the numbers by the trays say 6 and 7', async () => {
    const { log, said } = await play({ nums: [13] });
    expect(after(log, 'turn')).toEqual(['show trays(6,6)', 'show known("a",6)', 'show known("b",6)']);
    // the pink tray's number changes as the bun lands
    expect(after(log, 'turn.more')).toEqual(['show oneMore()', 'show known("b",7)']);
    expect(said.slice(said.indexOf(id('turn')), said.indexOf(id('turn')) + 3)).toEqual(['turn', 'turn.more', 'how'].map(id));
    expect(stateAt(log, log.findIndex(l => l.startsWith('num ')))).toEqual({ lit: null, numbered: false, chips: false });
  });
  it('every number is acted out, even a silly one, and zero gets its own words', async () => {
    expect((await play({ nums: [9999, 9999] })).log).toContain('top(9999)');
    const zero = await play({ nums: [0, 7] });
    expect(zero.log).toContain('top(0)');
    expect(zero.said).toContain(id('try.zero'));
    expect(zero.said).toContain(id('zero'));
    expect(zero.said).not.toContain(id('few'));
  });
  it('a wrong number is worked through together and not asked again; its chips go first; too few and too many each hear what it showed, after the try', async () => {
    const few = await play({ nums: [10, 7] }), over = await play({ nums: [20, 7] });
    expect(few.said).toContain(id('few'));
    expect(over.said).toContain(id('over'));
    for (const p of [few, over]) {
      const tried = p.log.indexOf(`say ${id('try.you')}`), at = p.log.indexOf(`say ${id('p13.show')}`);
      // the try is laid in its line and its red ring comes in the next line, never in the same one
      expect(p.log[tried + 1]).toMatch(TRY);
      expect(p.log.slice(tried, at).filter(l => l === 'show showLeft()')).toHaveLength(1);
      expect(p.log[at - 2]).toBe('show showLeft()');
      expect(after(p.log, 'p13.show')).toEqual(['show topOff()', ...worked(FIRST)]);
      expect(p.log[at + 6]).toBe('go Next');
    }
  });
  it("a child who says 12, the buddy's answer, has it tried once for both, hears the whole reason on their own trays, gets no buddy trays, and finds the one more alone later", async () => {
    const { log, said } = await play({ nums: [12, 7] });
    const tried = log.indexOf(`say ${id('try.both')}`);
    expect(log.slice(tried + 1, tried + 3)).toEqual(['buddy thinks 12', 'top(12)']);
    // the reason is the working, so the working line is not said after it: the double is not heard twice in a row
    expect(said.slice(said.indexOf(id('try.both')), said.indexOf(id('try.both')) + 3)).toEqual(['try.both', 'few', 'both.why'].map(id));
    expect(said).not.toContain(id('p13.show'));
    expect(after(log, 'both.why')).toEqual(['show topOff()', ...worked(FIRST)]);
    expect(log[log.indexOf(`say ${id('both.why')}`) + 6]).toBe('go Next');
    for (const k of ['try.buddy', 'buddy.bare', 'buddy.ask']) expect(said, k).not.toContain(id(k));
    expect(said).toContain(id('alone'));
    expect(log.filter(l => l === 'tapOdd()')).toHaveLength(1);
    // any other number is the child's alone; a child who says 15 takes the too-many path and still meets Sprout Bunny's idea
    expect((await play({ nums: [10, 7] })).said).not.toContain(id('try.both'));
    const fifteen = await play({ nums: [15, 7] });
    expect(fifteen.said).not.toContain(id('try.both'));
    expect(fifteen.said).toContain(id('over'));
    expect(fifteen.said).toContain(id('try.pal'));
  });
  it("the buddy's double is lit on the blue buns as it is said, its 14 is really tried with the chips on the pink buns first, and one bun is left bare", async () => {
    const { log, said } = await play({ nums: [13] });
    // (not every bun with a partner: that would leave the answer as the one bun without a ring)
    expect(after(log, 'try.buddy')).toEqual(['show trays(7,8)', 'show known("a",7)', 'show known("b",8)', 'show light("a")', 'buddy thinks 7 + 7 = 14', 'show light(null)']);
    const tried = log.indexOf(`say ${id('try.buddy')}`) + 7;
    expect(log.slice(tried, tried + 4)).toEqual(['top(14,"b")', 'with pictures', `say ${id('buddy.bare')}`, 'show showLeft()']);
    // only the buddy's chips go on pink first
    expect(log.filter(l => /^(show )?top\(.*"b"/.test(l))).toEqual(['top(14,"b")']);
    expect(said.indexOf(id('buddy.ask'))).toBe(said.indexOf(id('buddy.bare')) + 1);
  });
  it('before the child taps, the chips and the red ring go, and no bun is lit or numbered', async () => {
    const { log } = await play({ nums: [13] });
    expect(after(log, 'buddy.ask')).toEqual(['show topOff()']);
    const at = log.indexOf(`say ${id('buddy.ask')}`) + 2;
    expect(log.slice(at, at + 2)).toEqual(['hands', 'tapOdd()']);
    expect(stateAt(log, at)).toEqual({ lit: null, numbered: false, chips: false });
  });
  it('the tap can be wrong: a first wrong tap gets a hint and a second go; a second, or Show me, gets the bun shown; each way the double and the one more are worked on the trays', async () => {
    const run = async (taps: Odd[]) => { const p = await play({ nums: [13], taps }); return { ...p, part: p.said.slice(p.said.indexOf(id('buddy.ask')) + 1, p.said.indexOf(id('try.pal'))), taps: p.log.filter(l => l === 'tapOdd()').length }; };
    const found = await run(['found']);
    expect([found.part, found.taps]).toEqual([['buddy.found'].map(id), 1]);
    expect(after(found.log, 'buddy.found')).toEqual(worked(BUDDY));
    const second = await run(['missed', 'found']);
    expect([second.part, second.taps]).toEqual([['odd.hint', 'buddy.found'].map(id), 2]);
    const hint = second.log.indexOf(`say ${id('odd.hint')}`);
    // the hint rings the tapped bun and its partner only, so the answer is not the one bun left without a ring
    expect(second.log.slice(hint - 3, hint + 4)).toEqual(['hands', 'tapOdd()', 'with pictures', `say ${id('odd.hint')}`, 'show light("missed")', 'hands', 'tapOdd()']);
    const twice = await run(['missed', 'missed']);
    expect([twice.part, twice.taps]).toEqual([['odd.hint', 'buddy.look'].map(id), 2]);
    const shown = await run(['shown']);
    expect([shown.part, shown.taps]).toEqual([['buddy.look'].map(id), 1]);
    // "This pink bun": the light goes to it first
    expect(after(shown.log, 'buddy.look')).toEqual(['show light("odd")', ...worked(BUDDY)]);
    for (const p of [found, second, twice, shown]) {
      const k = p.part.at(-1)!.slice(8);
      expect(p.log[p.log.indexOf(`say ${id(k)}`) + after(p.log, k).length + 1]).toBe('go Next');
    }
  });
  it("Sprout Bunny's 13 is really tried, two chips over; the child picks the double while the chips and rings stay, and either way hears the reason on the trays", async () => {
    for (const pick of ['small', 'big']) {
      const { log, said } = await play({ nums: [13], picks: [pick] });
      expect(after(log, 'try.pal')).toEqual(['show trays(5,6)', 'show known("a",5)', 'show known("b",6)', 'show light("b")', 'pal thinks 6 + 6 + 1 = 13', 'show light(null)']);
      const tried = log.indexOf(`say ${id('try.pal')}`) + 7;
      expect(log.slice(tried, tried + 4)).toEqual(['top(13)', 'with pictures', `say ${id('pal.over')}`, 'show showLeft()']);
      const asked = log.indexOf(`pick ${pick}`);
      expect(log.slice(tried + 4, asked)).toEqual([`say ${id('pal.ask')}`]);
      expect(said).toContain(id(`pal.${pick}`));
      expect(after(log, `pal.${pick}`)).toEqual(['show topOff()', 'show light("a")', ...worked(PAL)]);
      expect(log[log.indexOf(`say ${id(`pal.${pick}`)}`) + 7]).toBe('go Next');
    }
    // every child meets Sprout Bunny's idea
    for (const n of [13, 12, 15, 10, 0]) expect((await play({ nums: [n, 7] })).said, String(n)).toContain(id('try.pal'));
  });
  it('a child who was not right at first finds the one more on new trays with a tap, and then works out how many with only that bun lit and the double not named; one who was right does not', async () => {
    for (const n of [12, 10, 0, 20, 15]) {
      const wrong = await play({ nums: [n, 7] });
      const at = wrong.log.indexOf(`say ${id('alone')}`);
      expect(wrong.log.slice(at + 1, at + 6), String(n)).toEqual(['show trays(3,4)', 'show known("a",3)', 'show known("b",4)', 'hands', 'tapOdd()']);
      expect(after(wrong.log, 'alone.found')).toEqual(['show light("odd")']);
      const ask = wrong.log.findIndex((l, i) => i > at && l.startsWith('num '));
      expect(stateAt(wrong.log, ask)).toEqual({ lit: 'odd', numbered: false, chips: false });
      expect(wrong.log.slice(at)).toContain('top(7)');
      expect(wrong.said.slice(-5)).toEqual(['try.you', 'alone.right', 'alone.why', 'sum.3', 'off'].map(id));
    }
    // wrong again: tried like any other, and the working either way, its chips gone at the start
    const twice = await play({ nums: [10, 9], taps: ['found', 'missed', 'missed'] });
    expect(twice.said.slice(-5)).toEqual(['try.you', 'over', 'alone.why', 'sum.3', 'off'].map(id));
    expect(twice.said.slice(twice.said.indexOf(id('alone')) + 1, twice.said.indexOf(id('alone.how')))).toEqual(['odd.hint', 'alone.look'].map(id));
    expect(after(twice.log, 'alone.look')).toEqual(['show light("odd")']);
    for (const p of [twice, await play({ nums: [10, 7] })]) {
      expect(after(p.log, 'alone.why')).toEqual(['show topOff()', ...worked(EXTRA)]);
      expect(p.log.slice(p.log.lastIndexOf('show topOff()')).filter(l => /^(show )?(top|dress)\(/.test(l))).toEqual(['show dress(7)']);
    }
    const right = await play({ nums: [13] });
    expect(right.said).not.toContain(id('alone'));
    expect(right.log.slice(right.log.lastIndexOf('show topOff()')).filter(l => /^(show )?(top|dress)\(/.test(l))).toEqual(['show dress(11)']);
  });
  it('the sum is written last, row by row as it is said, the answer last of all, with each part lit as it is read; it waits for the child; then every bun gets its chip', async () => {
    const right = await play({ nums: [13] }), wrong = await play({ nums: [10, 7] });
    const rows = (a: number, b: number) => { const w = (k: number) => `show writeSum(${a},${b},["${a} + ${a} + 1","${2 * a} + 1"],${k})`; return [w(1), 'show light("ab")', w(2), 'show light("pairs")', 'show light("odd")', w(3), w(4), 'show light("ab")']; };
    expect(after(right.log, 'sum.5')).toEqual(rows(5, 6));
    expect(after(wrong.log, 'sum.3')).toEqual(rows(3, 4));
    for (const [p, n] of [[right, 11], [wrong, 7]] as const) {
      const sum = p.log.findIndex(l => l.startsWith('show writeSum('));
      expect(p.log.slice(sum).filter(l => l.startsWith('go '))).toHaveLength(1);
      expect(p.log.slice(sum).some(l => l.startsWith('num ') || l === 'hands')).toBe(false);
      expect(after(p.log, 'off')).toEqual([`show dress(${n})`, 'show light("odd")']);
    }
  });
  it('the next day: the demo\'s trays come whole, nothing lit or counted before the question, and the working either way', async () => {
    for (const n of [9, 8, 10, 0]) {
      const p = await nextDay({ nums: [n] });
      expect(after(p.log, 'check')).toEqual(['show trays(4,5)', 'show known("a",4)', 'show known("b",5)']);
      expect(stateAt(p.log, p.log.findIndex(l => l.startsWith('num ')))).toEqual({ lit: null, numbered: false, chips: false });
      expect(p.log).toContain(`top(${n})`);
      expect(p.said).toContain(id(n === 9 ? 'right' : n === 8 ? 'few' : n === 10 ? 'over' : 'zero'));
      expect(p.said).not.toContain(id('try.both'));
      expect(after(p.log, 'p9.show')).toEqual([...(n === 9 ? [] : ['show topOff()']), ...worked(NEXT_DAY)]);
      expect(p.log.slice(-2)).toEqual(['go Next', 'clear()']);
    }
    expect(TWIN_LESSON.card({ first: 12 })[0]).toBe('Your first answer: 12 buns for 6 blue and 7 pink');
    expect(TWIN_LESSON.card({ first: 12 }).join(' ')).not.toMatch(/near/i);
  });
});

describe('a tap that goes wrong while the child gives each blue bun a partner', () => {
  it('has a short kind line for each way: an empty place with no blue bun across from it, and the blue buns\' tray', () => {
    expect(slipIds(TWIN_SLIPS)).toEqual(['slip.place', 'slip.blue'].map(id));
    expect(BEAT_LINES.find(l => l.id === TWIN_SLIPS.match?.place)?.text).toMatch(/^No blue bun is in that place on the other tray/);
    expect(BEAT_LINES.find(l => l.id === TWIN_SLIPS.match?.first)?.text).toMatch(/^This tray is for the blue buns/);
  });
  it('is told why once in a lesson, and after that only the shake', () => {
    const heard: string[] = [], once = new OnceEach(x => heard.push(x));
    for (let i = 0; i < 3; i++) for (const x of slipIds(TWIN_SLIPS)) once.say(x);
    expect(heard).toEqual(slipIds(TWIN_SLIPS));
  });
  it('the trays ask for these lines only that way, keep them with their count words, and only this lesson hands them over', () => {
    const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    const kit = src('../../three/frameKit.ts');
    const uses = kit.split('\n').filter(l => /this\.slips\.match/.test(l));
    expect(uses.length).toBeGreaterThan(0);
    for (const l of uses) expect(l).toContain('this.once.say(');
    expect(kit).toContain('...slipIds(this.slips)];');
    expect(src('./twinLesson.ts')).toContain('slips: TWIN_SLIPS');
    for (const f of ['./tenLesson.ts', './teenLesson.ts', './countonLesson.ts']) expect(src(f), f).not.toMatch(/match\s*:/);
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  const kids: Record<string, Child> = {
    'right every time': { nums: [13], picks: ['small'] },
    'wrong every time': { nums: [10, 9], picks: ['big'], taps: ['missed', 'missed', 'missed', 'missed'], slip: true },
    'too many (20)': { nums: [20, 7] },
    "giving the buddy's 12": { nums: [12, 7], picks: ['small'] },
    "giving Sprout Bunny's 15": { nums: [15, 8], picks: ['big'] },
    'sure there are zero': { nums: [0, 0], taps: ['shown', 'shown'] },
    'typing a silly number': { nums: [9999, 9999] },
    'right at first, then wrong about the bun and the double': { nums: [13], picks: ['big'], taps: ['missed', 'missed'] },
    'asking to be shown each time': { nums: [10, 7], taps: ['shown', 'shown'] },
  };
  const again = (c: Child): Child => ({ ...c, nums: [...c.nums], picks: c.picks ? [...c.picks] : undefined, taps: c.taps ? [...c.taps] : undefined });
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    const { log } = await play(again(kid));
    expect(scriptProblems({ steps: stepsOf(log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [9, 8, 0, 10, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (line: string) => BEAT_LINES.find(l => l.id === line)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const [name, kid] of Object.entries(kids)) expect(stillStretches(stepsOf((await play(again(kid))).log), words), name).toEqual([]);
    for (const n of [9, 8, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    // every call that moves something on the table (not the child's own taps, not a light or a number)
    const move = /^(show )?(trays|fill|oneMore|top|dress|topOff|showLeft|clear)\(/;
    /** the line a move is made in (the line said with pictures that it follows), or null when it is made in silence */
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. the questions "How many buns?" (twice for a child not right at first) and "Which double is on the trays?":
    //    every question waits;
    // 2. the child's taps giving each blue bun a pink partner (a count word is heard at each: a count can't be said
    //    under a line);
    // 3. "Tap the pink bun that has no blue partner", then the child's tap, and the hint before a second tap, for the
    //    buddy's trays and the child's own last trays: a question and a job for the hands, nothing moving until the
    //    child taps;
    // 4. each real try stands a moment between the line that lays it and the line that marks what it showed;
    // 5. zero: nothing is coming, so nothing moves under "Zero chips means that no bun gets a chip";
    // 6. the next day's trays leave after the last line, with nothing left to say over them.
    // None of the first five is a move made by the world outside a line, so in the lesson no move stands alone:
    for (const kid of Object.values(kids)) expect(alone((await play(again(kid))).log)).toEqual([]);
    expect(alone((await nextDay({ nums: [9] })).log)).toEqual(['clear()']);
    // each move is in the line that names it
    const wrong = await play({ nums: [10, 9], picks: ['big'] });
    const where = (l: string, from = 0) => lineOf(wrong.log, wrong.log.indexOf(l, from));
    expect(where('show trays(0,0)')).toBe(id('intro'));
    expect(where('show fill(4)')).toBe(id('intro'));
    expect(where('show dress(1)')).toBe(id('need'));
    expect(where('show oneMore()')).toBe(id('demo.more'));
    expect(where('show oneMore()', wrong.log.indexOf(`say ${id('turn.more')}`))).toBe(id('turn.more'));
    expect(where('show trays(6,6)')).toBe(id('turn'));
    expect(where('top(10)')).toBe(id('try.you'));
    expect(where('top(14,"b")')).toBe(id('try.buddy'));
    expect(where('top(13)')).toBe(id('try.pal'));
    expect(where('show trays(3,4)')).toBe(id('alone'));
    expect(where('top(9)')).toBe(id('try.you'));
    expect(where('show dress(7)')).toBe(id('off'));
    const slip = await play({ nums: [12, 7] });
    expect(lineOf(slip.log, slip.log.indexOf('top(12)'))).toBe(id('try.both'));
    // a real try made inside its line is still a try: said whose it is, acted out, and what it showed said after
    // (the pictures of the same line are part of saying it)
    const steps = stepsOf(wrong.log).filter(x => x.k !== 'show');
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('top(10)')).toEqual([`say ${id('try.you')}`, `say ${id('few')}`]);
    expect(around('top(14,"b")')).toEqual([`say ${id('try.buddy')}`, `say ${id('buddy.bare')}`]);
    expect(around('top(13)')).toEqual([`say ${id('try.pal')}`, `say ${id('pal.over')}`]);
  });
  it('nothing said, lit or numbered before a question gives its answer away', async () => {
    const { log } = await play({ nums: [10, 9] });
    const line = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    const turn = log.indexOf(`say ${id('turn')}`), ask = log.findIndex(l => l.startsWith('num '));
    // the first try is asked cold: neither the double's total nor the answer is said, and nothing is counted or lit
    for (const l of log.slice(turn, ask)) { if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b(12|13)\b/); expect(l).not.toMatch(/light|count\(/); }
    const day = (await nextDay({ nums: [8] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) { if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b(8|9)\b/); expect(l).not.toMatch(/light|count\(|showLeft/); }
    // on the child's own last trays the double is named by its pair, never its total, and no number is put by a bun
    const extra = log.indexOf(`say ${id('alone')}`), asked = log.findIndex((l, i) => i > extra && l.startsWith('num '));
    for (const l of log.slice(extra, asked)) { if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b(6|7)\b/); expect(l).not.toMatch(/count\(/); }
    // the find-it taps open with no chip and no ring on the trays
    for (const kid of Object.values(kids)) {
      const p = await play(again(kid));
      p.log.forEach((l, i) => { if (l !== 'tapOdd()') return; const st = stateAt(p.log, i); expect([st.chips, st.numbered, st.lit === 'left']).toEqual([false, false, false]); });
    }
    // Sprout Bunny's question names her double and neither as the answer
    expect(text('pal.ask')).not.toMatch(/\b5\b/);
  });
  it('every child has at least two jobs for the hands: the partners, and finding the one more', async () => {
    for (const [name, kid] of Object.entries(kids)) {
      const { log } = await play(again(kid));
      expect(log.filter(l => l === 'tapMatch()'), name).toHaveLength(1);
      expect(log.filter(l => l === 'tapOdd()').length, name).toBeGreaterThanOrEqual(1);
    }
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.twin.')))).toEqual([]);
  });
  const spoken = (line: string) => wordsOf(BEAT_LINES.find(l => l.id === line)?.said ?? '').split(/\s+/).length;
  it('the child who is right every time hears at most 400 words (396 as built; the first draft was 380), about 160 s of talking', async () => {
    const { said } = await play(again(kids['right every time']));
    const n = said.reduce((sum, line) => sum + spoken(line), 0);
    console.log(`right every time: ${n} spoken words, about ${Math.round(said.length * 0.3 + n / 2.6)} s of talking at 2.6 words a second`);
    expect(n).toBeLessThanOrEqual(400);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.twin.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (says 13 for 6 blue and 7 pink; taps the right pink bun; picks "5 and 5")', kids['right every time']],
      ['A CHILD WHO IS WRONG EVERY TIME (a wrong place while matching; says 10; taps a wrong bun twice for the buddy; picks "6 and 6"; taps a wrong bun twice on the last trays, then says 9)', kids['wrong every time']],
      ["A CHILD WHO SAYS 12, AS THE BUDDY WOULD (so there are no buddy trays); PICKS \"5 and 5\"; FINDS THE BUN ON THE LAST TRAYS AND SAYS 7", kids["giving the buddy's 12"]],
      ['A CHILD WHO SAYS 0, TWICE, AND ASKS TO BE SHOWN THE BUN EACH TIME', kids['sure there are zero']],
    ];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), heard = [...p.said, ...(kid.slip ? [TWIN_SLIPS.match!.place!] : [])], n = heard.reduce((sum, line) => sum + spoken(line), 0);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID: ${n}, about ${Math.round(heard.length * 0.3 + n / 2.6)} s of talking at 2.6 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const n of [9, 8]) {
      const p = await nextDay({ nums: [n] });
      parts.push(`THE NEXT DAY, A CHILD WHO SAYS ${n} FOR 4 BLUE BUNS AND 5 PINK`, '', ...p.film, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.twin.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  const said = (line: string) => BEAT_LINES.find(l => l.id === line)?.said ?? BEAT_LINES.find(l => l.id === line)!.text;
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.twin.')).map(l => l.id).sort()).toEqual([...TWIN_LINES].sort());
    expect(TWIN_LINES).toHaveLength(42);
    for (const line of TWIN_LINES) expect(LEARN_LINES.some(l => l.id === line), line).toBe(true);
  });
  it('every line the script can say is said by some child; only the two for a wrong tap are left to the trays', async () => {
    const heard = new Set<string>();
    const all: Child[] = [{ nums: [13], picks: ['small'] }, { nums: [12, 9], picks: ['big'], taps: ['missed', 'missed'] }, { nums: [10, 7], taps: ['missed', 'missed', 'missed', 'found'] }, { nums: [20, 20] }, { nums: [0, 0], taps: ['shown', 'shown'] }];
    for (const c of all) for (const line of (await play(c)).said) heard.add(line);
    for (const n of [9, 8]) for (const line of (await nextDay({ nums: [n] })).said) heard.add(line);
    expect(TWIN_LINES.filter(line => !heard.has(line))).toEqual(slipIds(TWIN_SLIPS));
  });
  it('a line explains in a sentence or three, and never runs on; a feeling tag opens each spoken form and is in no words on screen', () => {
    for (const line of TWIN_LINES) {
      expect(wordsOf(said(line)).split(/\s+/).length, line).toBeGreaterThanOrEqual(6);
      expect(wordsOf(said(line)).split(/\s+/).length, line).toBeLessThanOrEqual(40);
      expect(said(line), line).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/[[\]]/);
    }
  });
  it('no ending about learning, and the voice never reads a digit or a blank it should say as a word', () => {
    for (const line of TWIN_LINES) { expect(wordsOf(said(line)), line).not.toMatch(/learn|explain|great job|well done|thank you/i); expect(wordsOf(said(line)), line).not.toMatch(/\d|\{/); }
  });
  it('a count said in a line has a full stop after each count word, so the voice does not run them together', () => {
    const WORD = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
    const stops = (ns: number[]) => ns.map(n => `${WORD[n]}.`).join(' ');
    expect(said(id('demo'))).toContain(stops(countOn(DEMO[0], DEMO[0])));
    // (the first trays are not counted: their try is asked cold)
    expect(said(id('turn'))).not.toMatch(/Seven\./);
  });
  it('"the double" is always the pair, never its total; "near double" is said nowhere', () => {
    for (const line of TWIN_LINES) {
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/\d+ is the double|double, \d+[,.:]|near double/i);
      expect(said(line), line).not.toMatch(/near double/i);
    }
  });
  it('the numbers in the lines are the numbers on the trays', () => {
    const has = (k: string, ...parts: string[]) => { for (const p of parts) expect(text(k), `${k}: ${p}`).toContain(p); };
    const [d, f, b, p, e, n] = [DEMO, FIRST, BUDDY, PAL, EXTRA, NEXT_DAY];
    has('intro', `${d[0]} blue buns`);
    has('demo', `${d[0]} blue buns and ${d[0]} pink buns`, countOn(d[0], d[0]).join(', '), `${d[0]} and ${d[0]} make ${double(d)}`);
    has('demo.more', `double, ${d[0]} and ${d[0]}, makes ${double(d)}, and one more is ${total(d)}`);
    has('demo.chips', `brings ${total(d)} chips, one for each bun`);
    has('turn', `${f[0]} buns on each`);
    expect(text('turn')).not.toMatch(new RegExp(`\\b(${double(f)}|${total(f)})\\b`));
    has('try.both', `said ${forgotOne(f)}`, `${forgotOne(f)} chips`);
    has('both.why', `double, ${pairs(f)} and ${pairs(f)}, makes ${double(f)}`, `${double(f)} and one more is ${total(f)}`);
    has('p13.show', `double, ${pairs(f)} and ${pairs(f)}, makes ${double(f)}`, `${double(f)} and one more is ${total(f)}`);
    has('try.buddy', `${b[0]} blue buns and ${b[1]} pink`, `${pairs(b)} and ${pairs(b)} make ${forgotOne(b)}`, `buddy's ${forgotOne(b)} chips`);
    has('buddy.bare', `${forgotOne(b)} is too few`);
    has('buddy.ask', `double was ${pairs(b)} and ${pairs(b)}, but there are ${b[1]} pink buns`);
    for (const k of ['buddy.found', 'buddy.look']) has(k, `${pairs(b)} and ${pairs(b)} make ${double(b)}`, `one more: ${total(b)}`);
    has('try.pal', `${p[0]} blue buns and ${p[1]} pink`, `${p[1]} and ${p[1]} make ${2 * p[1]}, and one more is ${bigDouble(p)}`, `${bigDouble(p)} chips`);
    has('pal.over', `${bigDouble(p) - total(p)} chips are left over`, `${bigDouble(p)} is too many`);
    has('pal.ask', `thought ${p[1]} and ${p[1]}`);
    has('pal.small', `${p[0]} and ${p[0]}`, `only ${p[0]} blue buns`, `make ${double(p)}, and one more is ${total(p)}`);
    has('pal.big', `${p[1]} and ${p[1]} would need ${p[1]} blue buns`, `only ${p[0]}`, `double here is ${p[0]} and ${p[0]}`, `makes ${double(p)}, and one more is ${total(p)}`);
    has('alone', `${e[0]} blue buns and ${e[1]} pink`);
    // (the double on the child's own last trays is theirs to find: the find-it lines name the one more only)
    for (const k of ['alone.found', 'alone.look']) { has(k, 'the one more'); expect(text(k), k).not.toMatch(/double|\d/); }
    has('alone', 'find the one more');
    has('alone.why', `double, ${pairs(e)} and ${pairs(e)}, makes ${double(e)}`, `${double(e)} and one more is ${total(e)}`);
    has('sum.5', `${p[0]} + ${p[1]} is ${p[0]} + ${p[0]} and 1 more`, `${double(p)} + 1 = ${total(p)}`);
    has('sum.3', `${e[0]} + ${e[1]} is ${e[0]} + ${e[0]} and 1 more`, `${double(e)} + 1 = ${total(e)}`);
    has('check', `${n[0]} blue buns and ${n[1]} pink`);
    has('p9.show', `double, ${pairs(n)} and ${pairs(n)}, makes ${double(n)}`, `${double(n)} and one more is ${total(n)}`);
  });
});
