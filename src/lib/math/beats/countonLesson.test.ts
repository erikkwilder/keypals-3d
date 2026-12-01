// Count On played with a pretend child and a pretend world: every kind of child gets to the end, every number
// the child gives is acted out, each friend's idea is tried on the tray, nothing gives an answer away before
// it's asked, and the words keep to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { BUDDY, COUNTON_LESSON, COUNTON_LINES, COUNTON_SLIPS, DEMO, EXTRA, FIRST, NEXT_DAY, PAL, type OnWorld, type Same } from './countonLesson';
import type { Teller } from './types';
import { countOn, counted, fromFirst, meaning, slipCount, slipIdea, start, total } from './counton';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { OnceEach, slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked, in order (none left: the first choice);
 *  and how each tap for the bun where the buddy's count went wrong ends (none left: on that bun). The two
 *  counting jobs for the hands end the same way whatever is tapped (a wrong tap only shakes). */
type Child = { nums: number[]; picks?: string[]; taps?: Same[] };

/** what a reader of the cold read is told each picture is, by the world's call */
const PICTURE: Record<string, string> = {
  topOff: 'every cherry lifts away, from the buns and from the row in front; the rings go',
  uncount: "the count's numbers on the buns go, and its yellow ring; the known numbers over the tray stay",
  'light("a")': 'a yellow ring lights each blue bun (any other ring goes)',
  'light("b")': 'a yellow ring lights each pink bun (any other ring goes)',
  'light("ab")': 'a yellow ring lights every bun on the tray',
  'light(null)': 'the yellow ring goes; the numbers stay',
  showLeft: 'a red ring comes on what is left over: each bun that has no cherry, or each cherry that has no bun',
  clear: 'the tray slides away with everything on it',
};
const s = (n: unknown) => (n === 1 ? '' : 's');
const colour = (c: unknown) => (c === 'a' ? 'blue' : 'pink');
const picture = (key: string, a: unknown[], l: string) =>
  key === 'trayIn' ? `any tray on the table slides away with everything on it and beside it; a bun tray (2 rows of 5 places) slides in with ${a[0]} blue buns in its first places${a[2] ? ` and ${a[2]} pink buns in the next places` : ''}`
  : key === 'more' ? `${a[0]} pink bun${s(a[0])} come one after another onto the tray, into the next empty places`
  : key === 'known' ? `the number ${a[1]} stands over the tray's far edge, behind the ${colour(a[0])} buns and written in ${colour(a[0])}; it stays there`
  : key === 'count' ? `the yellow ring goes to ${colour(a[2] ?? 'b')} bun number ${a[0]} alone, and the number ${a[1]} stands on that bun, in place of any number it had`
  : key === 'top' || key === 'dress' ? (a[0] ? `${a[0]} dark red cherr${a[0] === 1 ? 'y comes' : 'ies come one after another'}, one onto each bun that has none, in the order of the places; a cherry with no bun stops in a row in front of the tray (at most 10 are shown there, with a card saying how many were asked for). Any count numbers on the buns go` : 'no cherry comes')
  : key === 'tapSame' ? 'the child taps one bun: the first pink bun gets a yellow ring, any other bun shakes, and either way the tap is over. No hand points at a bun'
  : key === 'tapCount' ? `each ${colour(a[1] ?? 'b')} bun the child taps gets the next number after ${a[0]} on it, and the number is heard; a bun of the other colour, or one already counted, shakes, and the first time a short line says why. ${a[2] ? 'The numbers stay on the buns' : 'A moment after the last one the numbers on the buns go'}`
  : key === 'writeSum' ? `the sum stands over the tray: ${a[0]} + ${a[1]} = ${Number(a[0]) + Number(a[1])}, the ${a[0]} in blue and the ${a[1]} in pink; the numbers on the buns and over the tray go`
  : PICTURE[l] ?? PICTURE[key] ?? l;
/** a real try: cherries for a number someone gave, whose result the child is then told about (rules 6 to 8).
 *  A friend's count put on the buns as it is said is a picture, not a try */
const TRY = /^top\(/;
/** the lines in which the answer is worked out on the tray, a light going to each bun as its number is said (rules 10 and 11) */
const WORKING = /\.show$|\.buddy\.so$|\.alone\.why$/;
/** what the log keeps of a call (what happens), and how long it takes (the kit's business; the cold read says it) */
const kept = (key: string, a: unknown[]): [unknown[], unknown] =>
  key === 'trayIn' ? [[a[0], a[2] ?? 0], a[1]] : key === 'more' || key === 'top' || key === 'dress' ? [[a[0]], a[1]] : key === 'clear' ? [[], a[0]]
  : key === 'count' ? [[a[0], a[1], a[2] ?? 'b'], undefined] : key === 'tapCount' ? [[a[0], a[1] ?? 'b', !!a[2]], undefined] : [a, undefined];
/** the lines that say what's about to be tried, and whose try it is */
const announces = /\.try\.|\.buddy\.six$/;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [];
  /** the run as a reader would follow it: each line as it shows on screen (its numbers filled in), and what the
   *  picture or the child does */
  const film: string[] = [];
  /** inside a line's picture: the second of the line it comes at */
  let cue: number | null = null;
  const shown = (id: string, n?: number, m?: number, k?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? '')).replaceAll('{m}', String(m ?? '')).replaceAll('{k}', String(k ?? ''));
  const world = new Proxy({} as OnWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const [args, over] = kept(key, a);
      const l = `${key}(${args.map(x => JSON.stringify(x)).join(',')})`;
      // (a picture that goes with a line, acted out while it is said, is a 'show'; a real try is itself wherever it happens)
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      film.push(cue == null ? `(picture: ${picture(key, a, l)})` : `(picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${picture(key, a, l)})`);
      if (key !== 'tapSame') return Promise.resolve();
      const how = child.taps?.shift() ?? 'found';
      film.push(`(the child ${how === 'found' ? 'taps the first pink bun' : how === 'missed' ? 'taps another bun' : 'waits, and then taps "Show me"'})`);
      return Promise.resolve(how);
    },
  });
  const speak = (id: string, n?: number, m?: number, k?: number) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n, m, k)}`); };
  const teller: Teller = {
    say: async (id, n, m, k) => { speak(id, n, m, k); },
    // (a line said with its pictures: marked as one, then each picture in the order of its second, as the player does)
    sayWith: async (id, cues, n, m, k) => { log.push('with pictures'); speak(id, n, m, k); for (const [at, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = at; await act(); } cue = null; },
    num: async (q, id, k) => { if (id) speak(id, k); const n = child.nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async (q, choices, id) => { if (id) speak(id); const p = child.picks?.shift() ?? choices[0].id; log.push(`pick ${p}`); film.push(`(asked "${q}", with the buttons ${choices.map(c => `"${c.text}"`).join(' and ')}: the child picks "${choices.find(c => c.id === p)?.text ?? p}")`); return p as never; },
    hands: async (words, job) => { log.push('hands'); film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => { if (text) { log.push(`${who} thinks ${text}`); film.push(`(${cue == null ? '' : `${cue} s into that line, `}a thought over ${who === 'pal' ? "the Glimmer's" : "the buddy's"} head: ${text})`); } },
    myBet: () => {}, beat: () => {},
  };
  return { log, said, world, teller, film };
}
/** The run as the rules see it. */
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    // (the working shown inside a line, a light going to each bun as its number is said, is an answer: rules 10 and 11)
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
const play = async (c: Child) => { const p = pretend(c); const notes = await COUNTON_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await COUNTON_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.counton.${k}`;
const text = (k: string) => BEAT_LINES.find(l => l.id === id(k))!.text;
/** the pictures of a line said with pictures: the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string) => { const at = log.indexOf(`say ${id(k)}`); let end = at + 1; while (end < log.length && (log[end].startsWith('show ') || / thinks /.test(log[end]))) end++; return log.slice(at + 1, end); };
/** a count shown on the buns of one colour: the log's words for it */
const counts = (ns: number[], c: 'a' | 'b' = 'b') => ns.map((n, i) => `show count(${i + 1},${n},"${c}")`);

describe('count on, in numbers', () => {
  it('a number of cherries means one for each bun, buns with none, or cherries with no bun', () => {
    expect(meaning(9, 9)).toEqual({ kind: 'right' });
    expect(meaning(8, 9)).toEqual({ kind: 'few', bare: 1 });
    expect(meaning(0, 9)).toEqual({ kind: 'few', bare: 9 });
    expect(meaning(9999, 9)).toEqual({ kind: 'over', loose: 9990 });
  });
  it('the six trays are all different, each fits one tray of ten, and the slip never lands on the right number', () => {
    const all = [DEMO, FIRST, BUDDY, PAL, EXTRA, NEXT_DAY];
    expect(new Set(all.map(t => t.join('+'))).size).toBe(6);
    for (const t of all) { expect(total(t)).toBeLessThanOrEqual(10); expect(slipIdea(t)).toBe(total(t) - 1); expect(slipCount(t[0], t[1]).at(-1)).toBe(slipIdea(t)); expect(countOn(t[0], t[1]).at(-1)).toBe(total(t)); }
    expect([slipIdea(FIRST), slipIdea(BUDDY)]).toEqual([8, 6]);
    expect(slipCount(...BUDDY)).toEqual([4, 5, 6]);
    expect(countOn(...FIRST)).toEqual([7, 8, 9]);
  });
  it("the Glimmer's tray and the next day's have the bigger group second, so the quick count goes over the blue buns; the others count the pink ones", () => {
    expect(fromFirst(PAL)).toEqual([3, 4, 5, 6, 7, 8]);
    expect([start(PAL), counted(PAL)]).toEqual([6, 'a']);
    expect([start(NEXT_DAY), counted(NEXT_DAY)]).toEqual([5, 'a']);
    for (const t of [DEMO, FIRST, BUDDY, EXTRA]) expect([start(t), counted(t)]).toEqual([t[0], 'b']);
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes straight through, and still sees the count from 6 with their cherries left on the buns', async () => {
    const { notes, said, log } = await play({ nums: [9], picks: ['big'] });
    expect(notes).toEqual({ first: 9 });
    expect(said).toContain(id('right'));
    expect(said).not.toContain(id('extra'));
    expect(said).toContain(id('sum.2'));
    expect(after(log, 'p9.show')).toEqual(['show light("a")', ...counts([7, 8, 9]), 'show light("ab")']);
    expect(log[log.indexOf(`say ${id('p9.show')}`) + 6]).toBe('go Next');
  });
  it('the idea is shown once, on 5 and 2 more, before the child is asked anything; the 5 comes with the blue buns and is never counted', async () => {
    const { log } = await play({ nums: [9] });
    const ask = log.findIndex(l => l.startsWith('num '));
    const order = ['show trayIn(5,0)', 'show known("a",5)', 'show more(2)', 'show dress(1)', 'show topOff()', 'show light("a")', 'show count(1,6,"b")', 'show count(2,7,"b")', 'show dress(7)'].map(l => log.indexOf(l));
    expect(order.every(i => i > 0 && i < ask)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(after(log, 'intro')).toEqual(['show trayIn(5,0)', 'show known("a",5)', 'show more(2)']);
    // no number is ever put on a blue bun in the showing: the count goes over the pink ones only
    expect(log.slice(0, ask).some(l => /count\(\d+,\d+,"a"\)/.test(l))).toBe(false);
  });
  it('every number is acted out, even a silly one, and zero gets its own words', async () => {
    expect((await play({ nums: [9999, 9999] })).log).toContain('top(9999)');
    const zero = await play({ nums: [0, 10] });
    expect(zero.log).toContain('top(0)');
    expect(zero.said).toContain(id('try.zero'));
    expect(zero.said).toContain(id('zero'));
    expect(zero.said).not.toContain(id('few'));
  });
  it('a wrong number is counted together and not asked again; its cherries go before the count; too few and too many each hear what it showed', async () => {
    const few = await play({ nums: [7, 10] }), over = await play({ nums: [10, 10] });
    expect(few.said).toContain(id('few'));
    expect(over.said).toContain(id('over'));
    for (const p of [few, over]) {
      const at = p.log.indexOf(`say ${id('p9.show')}`);
      expect(p.log[at - 2]).toBe('show showLeft()');
      expect(after(p.log, 'p9.show')).toEqual(['show topOff()', 'show light("a")', ...counts([7, 8, 9]), 'show light("ab")']);
      expect(p.log[at + 7]).toBe('go Next');
      // the next number question is the one on the child's own last tray, after both friends
      expect(p.log.slice(at).findIndex(l => l.startsWith('num '))).toBeGreaterThan(p.log.slice(at).indexOf(`say ${id('pal.done')}`));
    }
  });
  it("a child who says 8, the buddy's slip, has it tried once for both, hears the whole reason on their own tray, and gets no buddy tray", async () => {
    const { log, said } = await play({ nums: [8, 10] });
    const tried = log.indexOf(`say ${id('try.both')}`);
    expect(log[tried - 2]).toBe('buddy thinks 8');
    expect(log[tried + 1]).toBe('top(8)');
    expect(said.slice(said.indexOf(id('try.both')), said.indexOf(id('try.both')) + 4)).toEqual(['try.both', 'few', 'both.why', 'p9.show'].map(id));
    // the cherries go, the slip's 6, 7, 8 come onto the pink buns as they are said, the blue buns are lit at
    // "we already said 6", and the first pink bun is ringed again and its number turns into 7
    expect(after(log, 'both.why')).toEqual(['show topOff()', ...counts([6, 7, 8]), 'show light("a")', 'show count(1,6,"b")', 'show count(1,7,"b")']);
    // then the count together starts clean: the slip's numbers go at its first second
    expect(after(log, 'p9.show')).toEqual(['show uncount()', 'show light("a")', ...counts([7, 8, 9]), 'show light("ab")']);
    for (const k of ['buddy.in', 'try.buddy', 'buddy.six', 'buddy.ask']) expect(said, k).not.toContain(id(k));
    expect(log).not.toContain('tapSame()');
    // any other number is the child's alone
    expect((await play({ nums: [7, 10] })).said).not.toContain(id('try.both'));
  });
  it("the buddy's count is put on the buns as it is said, its 6 is really tried with cherries, and one bun is left bare", async () => {
    const { log, said } = await play({ nums: [9] });
    expect(after(log, 'buddy.in')).toEqual(['show trayIn(4,3)', 'show known("a",4)']);
    expect(after(log, 'try.buddy')).toEqual([...counts([4, 5, 6]), 'buddy thinks 6']);
    const six = log.indexOf(`say ${id('buddy.six')}`);
    expect(log.slice(six + 1, six + 5)).toEqual(['top(6)', 'with pictures', `say ${id('buddy.bare')}`, 'show showLeft()']);
    expect(meaning(slipIdea(BUDDY), total(BUDDY))).toEqual({ kind: 'few', bare: 1 });
    expect(said.indexOf(id('buddy.ask'))).toBe(said.indexOf(id('buddy.bare')) + 1);
  });
  it('before the child taps, the cherries and the red ring go, the numbers 4, 5, 6 are back on the pink buns, and no bun is lit', async () => {
    const { log } = await play({ nums: [9] });
    const ask = after(log, 'buddy.ask');
    expect(ask).toEqual(['show topOff()', ...counts([4, 5, 6]), 'show light(null)']);
    const at = log.indexOf(`say ${id('buddy.ask')}`) + ask.length + 1;
    expect(log.slice(at, at + 2)).toEqual(['hands', 'tapSame()']);
  });
  it('the tap can be wrong: a first wrong tap gets a hint and a second go; a second, or Show me, gets the bun pointed out; each way the first pink bun turns into 5', async () => {
    const run = async (taps: Same[]) => { const p = await play({ nums: [9], taps }); return { ...p, part: p.said.slice(p.said.indexOf(id('buddy.ask')) + 1, p.said.indexOf(id('buddy.so')) + 1), taps: p.log.filter(l => l === 'tapSame()').length }; };
    const found = await run(['found']);
    expect([found.part, found.taps]).toEqual([['buddy.found', 'buddy.so'].map(id), 1]);
    expect(after(found.log, 'buddy.found')).toEqual(['show light("a")', 'show count(1,4,"b")', 'show count(1,5,"b")']);
    const second = await run(['missed', 'found']);
    expect([second.part, second.taps]).toEqual([['buddy.hint', 'buddy.found', 'buddy.so'].map(id), 2]);
    const hint = second.log.indexOf(`say ${id('buddy.hint')}`);
    expect(second.log.slice(hint - 2, hint + 3)).toEqual(['hands', 'tapSame()', `say ${id('buddy.hint')}`, 'hands', 'tapSame()']);
    const twice = await run(['missed', 'missed']);
    expect([twice.part, twice.taps]).toEqual([['buddy.hint', 'buddy.look', 'buddy.so'].map(id), 2]);
    const shown = await run(['shown']);
    expect([shown.part, shown.taps]).toEqual([['buddy.look', 'buddy.so'].map(id), 1]);
    // "Look at this one": the ring goes to that bun first
    expect(after(shown.log, 'buddy.look')).toEqual(['show count(1,4,"b")', 'show light("a")', 'show count(1,4,"b")', 'show count(1,5,"b")']);
    // then the idea is closed with the count from 4, which waits for Next
    for (const p of [found, second, twice, shown]) {
      expect(after(p.log, 'buddy.so')).toEqual([...counts([5, 6, 7]), 'show light("ab")']);
      expect(p.log[p.log.indexOf(`say ${id('buddy.so')}`) + 5]).toBe('go Next');
    }
  });
  it('the Glimmer counts on from 2, six numbers, and is right; the child picks the quicker start before anything shows it, then counts the two blue buns by taps', async () => {
    for (const pick of ['small', 'big']) {
      const { log, said } = await play({ nums: [9], picks: [pick] });
      expect(after(log, 'pal.in')).toEqual(['show trayIn(2,6)', 'show known("a",2)', 'show known("b",6)']);
      expect(after(log, 'try.pal')).toEqual(['show light("a")', ...counts([3, 4, 5, 6, 7, 8]), 'pal thinks 8']);
      const tried = log.indexOf(`say ${id('try.pal')}`), asked = log.indexOf(`pick ${pick}`);
      expect(log.slice(tried, asked).some(l => /uncount|light\("b"\)|top\(/.test(l))).toBe(false);
      expect(said).toContain(id(`pal.${pick}`));
      expect(after(log, `pal.${pick}`)).toEqual(pick === 'big' ? ['show uncount()', 'show light("b")', 'show light("a")'] : ['show light("b")', 'show uncount()', 'show light("b")', 'show light("a")']);
      const tap = log.indexOf(`say ${id('pal.tap')}`);
      // the child's 7 and 8 stay on the blue buns for the line about them
      expect(log.slice(tap + 1, tap + 4)).toEqual(['show light("b")', 'hands', 'tapCount(6,"a",true)']);
      expect(after(log, 'pal.done')).toEqual(['show light("a")', 'show light("ab")', 'show light("b")']);
      expect(log[log.indexOf(`say ${id('pal.done')}`) + 4]).toBe('go Next');
    }
  });
  it('a child who was not right at first counts on a last tray with their own taps and types the number, which is tried; one who was right does not', async () => {
    for (const n of [8, 3, 0, 10]) {
      const wrong = await play({ nums: [n, 10] });
      const at = wrong.log.indexOf(`say ${id('extra')}`);
      expect(wrong.log.slice(at + 1, at + 6), String(n)).toEqual(['show trayIn(7,3)', 'show known("a",7)', 'show light("a")', 'hands', 'tapCount(7,"b",false)']);
      expect(wrong.log.slice(at)).toContain('top(10)');
      expect(wrong.said.slice(-5)).toEqual(['try.you', 'right', 'alone.why', 'sum.7', 'off'].map(id));
      expect(wrong.log).toContain('show writeSum(7,3)');
    }
    // a number typed wrong after a right count: tried like any other, and the credit for the count either way
    const twice = await play({ nums: [8, 11] });
    expect(twice.said.slice(-5)).toEqual(['try.you', 'over', 'alone.why', 'sum.7', 'off'].map(id));
    // the cherries go at the line's start whatever the number was, so the ending's cherries find every bun bare
    for (const p of [twice, await play({ nums: [7, 10] })]) {
      expect(after(p.log, 'alone.why')).toEqual(['show topOff()', 'show light("a")', ...counts([8, 9, 10]), 'show light("ab")']);
      expect(p.log.slice(p.log.lastIndexOf('show topOff()')).filter(l => /^(show )?(top|dress)\(/.test(l))).toEqual(['show dress(10)']);
    }
    const right = await play({ nums: [9] });
    expect(right.log.some(l => l.startsWith('tapCount(7'))).toBe(false);
    expect(right.log).toContain('show writeSum(2,6)');
    expect(right.log.slice(right.log.lastIndexOf('show topOff()')).filter(l => /^(show )?(top|dress)\(/.test(l))).toEqual(['show dress(8)']);
  });
  it('the sum is written last, from the tray on the table, the bigger group lit at "the bigger number"; it waits for the child; then every bun gets its cherry and the tray goes', async () => {
    const right = await play({ nums: [9] }), wrong = await play({ nums: [7, 10] });
    expect(after(right.log, 'sum.2')).toEqual(['show writeSum(2,6)', 'show light("a")', 'show light("b")', 'show light("ab")', 'show light("b")', 'show light("a")']);
    expect(after(wrong.log, 'sum.7')).toEqual(['show writeSum(7,3)', 'show light("a")', 'show light("b")', 'show light("ab")', 'show light("a")', 'show light("b")']);
    for (const [p, n] of [[right, 8], [wrong, 10]] as const) {
      const sum = p.log.findIndex(l => l.startsWith('show writeSum('));
      expect(p.log.slice(sum).filter(l => l.startsWith('go '))).toHaveLength(1);
      expect(p.log.slice(sum).some(l => l.startsWith('num ') || l === 'hands')).toBe(false);
      expect(p.log.slice(-2)).toEqual([`show dress(${n})`, 'show clear()']);
    }
  });
  it('the next day: a new tray with the bigger group second, how many, and the count on from 5 over the blue buns either way', async () => {
    for (const n of [8, 7, 9, 0]) {
      const p = await nextDay({ nums: [n] });
      expect(after(p.log, 'check')).toEqual(['show trayIn(3,5)', 'show known("a",3)', 'show known("b",5)']);
      expect(p.log).toContain(`top(${n})`);
      expect(p.said).toContain(id(n === 8 ? 'right' : n === 7 ? 'few' : n === 9 ? 'over' : 'zero'));
      expect(p.said).not.toContain(id('try.both'));
      expect(after(p.log, 'p8.show')).toEqual([...(n === 8 ? [] : ['show topOff()']), 'show light("b")', ...counts([6, 7, 8], 'a'), 'show light("ab")']);
      expect(p.log.slice(-2)).toEqual(['go Next', 'clear()']);
    }
    expect(COUNTON_LESSON.card({ first: 8 })[0]).toBe('Your first answer: 8 buns for 6 blue and 3 pink');
  });
});

describe('a tap that goes wrong while the child counts', () => {
  it('has a short kind line for each way: a bun counted already, and a bun of the colour that is not being counted', () => {
    expect(slipIds(COUNTON_SLIPS)).toEqual(['slip.twice', 'slip.blue', 'slip.pink'].map(id));
    // while the pink buns are counted a blue one is the wrong colour, and the other way round
    expect(BEAT_LINES.find(l => l.id === COUNTON_SLIPS.count?.b)?.text).toMatch(/blue buns are counted already\. Tap a pink bun/);
    expect(BEAT_LINES.find(l => l.id === COUNTON_SLIPS.count?.a)?.text).toMatch(/pink buns are counted already\. Tap a blue bun/);
    expect(BEAT_LINES.find(l => l.id === COUNTON_SLIPS.twice)?.text).toMatch(/has its number already/);
  });
  it('is told why once in a lesson, and after that the bun only shakes', () => {
    const heard: string[] = [], once = new OnceEach(x => heard.push(x));
    for (let i = 0; i < 3; i++) for (const x of slipIds(COUNTON_SLIPS)) once.say(x);
    once.say(undefined);
    expect(heard).toEqual(slipIds(COUNTON_SLIPS));
  });
  it('the tray asks for these lines only that way, keeps them with its count words, and the other lessons on the tray give it none', () => {
    const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    const kit = src('../../three/frameKit.ts');
    expect(kit).toContain('private once = new OnceEach(id => this.onWord?.(id));');
    expect(kit).toContain('...slipIds(this.slips)];');
    const uses = kit.split('\n').filter(l => /this\.slips\.(twice|count|drop)/.test(l));
    expect(uses.length).toBeGreaterThan(0);
    for (const l of uses) expect(l).toContain('this.once.say(');
    for (const f of ['./tenLesson.ts', './teenLesson.ts']) expect(src(f), f).not.toMatch(/slips\s*:/);
    expect(src('./countonLesson.ts')).toContain('slips: COUNTON_SLIPS');
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  const kids: Record<string, Child> = {
    'right every time': { nums: [9], picks: ['big'] }, 'wrong every time, thinking like the buddy (8)': { nums: [8, 11], picks: ['small'] }, 'too many by one': { nums: [10, 10], taps: ['missed', 'found'] },
    'too few by two, and wrong twice about the bun': { nums: [7, 10], picks: ['small'], taps: ['missed', 'missed'] }, 'sure there are zero': { nums: [0, 0], picks: ['small'], taps: ['shown'] },
    'saying only the pink buns (3)': { nums: [3, 3] }, 'typing a silly number': { nums: [9999, 9999] },
  };
  const again = (c: Child): Child => ({ nums: [...c.nums], picks: c.picks ? [...c.picks] : undefined, taps: c.taps ? [...c.taps] : undefined });
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    const { log } = await play(again(kid));
    expect(scriptProblems({ steps: stepsOf(log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [8, 7, 0, 9, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (line: string) => BEAT_LINES.find(l => l.id === line)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const [name, kid] of Object.entries(kids)) expect(stillStretches(stepsOf((await play(again(kid))).log), words), name).toEqual([]);
    for (const n of [8, 7, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    // every call that moves something on the table (not the child's own taps, not a light or a number)
    const move = /^(show )?(trayIn|more|top|dress|topOff|showLeft|clear)\(/;
    /** the line a move is made in (the line said with pictures that it follows), or null when it is made in silence */
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. the questions "How many buns?" (twice for a child not right at first) and "Quicker to start from?": every question waits;
    // 2. "Tap the pink bun where it went wrong", then the child's tap, and the hint before a second tap: a question
    //    and a job for the hands, with nothing moving until the child does;
    // 3. the child's own taps on the blue buns and on the last tray's pink buns (a count word is heard at each: a
    //    count can't be said under a line);
    // 4. zero: nothing is coming, so nothing moves under "gets no cherries at all";
    // 5. the next day's tray leaves after the last line, with nothing left to say over it.
    // None of the first four is a move made by the world outside a line, so in the lesson no move stands alone:
    for (const kid of Object.values(kids)) expect(alone((await play(again(kid))).log)).toEqual([]);
    expect(alone((await nextDay({ nums: [8] })).log)).toEqual(['clear()']);
    // each move is in the line that names it
    const wrong = await play({ nums: [7, 11], picks: ['small'] });
    const where = (l: string) => lineOf(wrong.log, wrong.log.indexOf(l));
    expect(where('show more(2)')).toBe(id('intro'));
    expect(where('show dress(1)')).toBe(id('need'));
    expect(where('show dress(7)')).toBe(id('demo.full'));
    expect(where('show trayIn(6,0)')).toBe(id('turn'));
    expect(where('top(7)')).toBe(id('try.you'));
    expect(where('top(6)')).toBe(id('buddy.six'));
    expect(where('top(11)')).toBe(id('try.you'));
    expect(where('show dress(10)')).toBe(id('off'));
    expect(lineOf(wrong.log, wrong.log.lastIndexOf('show clear()'))).toBe(id('off'));
    const slip = await play({ nums: [8, 10] });
    expect(lineOf(slip.log, slip.log.indexOf('top(8)'))).toBe(id('try.both'));
    // a real try made inside its line is still a try: said whose it is, acted out, and what it showed said after
    const steps = stepsOf(wrong.log);
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('top(7)')).toEqual([`say ${id('try.you')}`, `say ${id('few')}`]);
    expect(around('top(6)')).toEqual([`say ${id('buddy.six')}`, `say ${id('buddy.bare')}`]);
  });
  it('nothing said, lit or numbered before a question gives its answer away', async () => {
    const { log } = await play({ nums: [7, 11] });
    const line = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    const turn = log.indexOf(`say ${id('turn')}`), ask = log.findIndex(l => l.startsWith('num '));
    for (const l of log.slice(turn, ask)) {
      if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b9\b/);
      expect(l).not.toMatch(/light|count\(|showLeft/);
    }
    const day = (await nextDay({ nums: [7] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) {
      if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b8\b/);
      expect(l).not.toMatch(/light|count\(|showLeft/);
    }
    // on the child's own last tray the count is theirs: no number is put on a bun by the world before the
    // question, and no line says the total
    const extra = log.indexOf(`say ${id('extra')}`), asked = log.findIndex((l, i) => i > extra && l.startsWith('num '));
    for (const l of log.slice(extra, asked)) { if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b10\b|\bten\b/); expect(l).not.toMatch(/count\(/); }
    // the Glimmer's question names both numbers and neither as the answer
    expect(text('pal.ask')).not.toMatch(/start at|bigger/i);
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.counton.')))).toEqual([]);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.counton.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (says 9 for 6 blue and 3 pink; taps the right pink bun; picks "Start at 6")', kids['right every time']],
      ['A CHILD WHO SAYS 8, AS THE BUDDY WOULD (so there is no buddy tray); PICKS "Start at 2"; COUNTS THE LAST TRAY BY TAPS, THEN TYPES 11', kids['wrong every time, thinking like the buddy (8)']],
      ['A CHILD WHO SAYS 7, TAPS A WRONG BUN TWICE, PICKS "Start at 2", AND TYPES 10 RIGHT AFTER COUNTING ON ALONE', kids['too few by two, and wrong twice about the bun']],
      ['A CHILD WHO SAYS 0, TWICE, AND ASKS TO BE SHOWN THE BUN', kids['sure there are zero']],
    ];
    const spoken = (line: string) => wordsOf(BEAT_LINES.find(l => l.id === line)?.said ?? '').split(/\s+/).length;
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), n = p.said.reduce((sum, line) => sum + spoken(line), 0);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID: ${n}, about ${Math.round(n / 2.5)} s of talking at 2.5 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const n of [7, 8]) {
      const p = await nextDay({ nums: [n] });
      parts.push(`THE NEXT DAY, A CHILD WHO SAYS ${n} FOR 3 BLUE BUNS AND 5 PINK`, '', ...p.film, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.counton.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  const said = (line: string) => BEAT_LINES.find(l => l.id === line)?.said ?? BEAT_LINES.find(l => l.id === line)!.text;
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.counton.')).map(l => l.id).sort()).toEqual([...COUNTON_LINES].sort());
    for (const line of COUNTON_LINES) expect(LEARN_LINES.some(l => l.id === line), line).toBe(true);
  });
  it('every line the script can say is said by some child; only the three for a wrong tap are left to the tray', async () => {
    const heard = new Set<string>();
    const all: Child[] = [{ nums: [9], picks: ['big'] }, { nums: [8, 11], picks: ['small'] }, { nums: [7, 10], taps: ['missed', 'missed'] }, { nums: [10, 10], taps: ['missed', 'found'] }, { nums: [0, 0], taps: ['shown'] }];
    for (const c of all) for (const line of (await play(c)).said) heard.add(line);
    for (const n of [8, 7]) for (const line of (await nextDay({ nums: [n] })).said) heard.add(line);
    expect(COUNTON_LINES.filter(line => !heard.has(line))).toEqual(slipIds(COUNTON_SLIPS));
  });
  it('a line explains in a sentence or three, and never runs on; a feeling tag opens each spoken form and is in no words on screen', () => {
    for (const line of COUNTON_LINES) {
      expect(wordsOf(said(line)).split(/\s+/).length, line).toBeLessThanOrEqual(40);
      expect(said(line), line).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/[[\]]/);
    }
  });
  it('no ending about learning, and the voice never reads a digit or a blank it should say as a word', () => {
    for (const line of COUNTON_LINES) { expect(wordsOf(said(line)), line).not.toMatch(/learn|explain|great job|well done|thank you/i); expect(wordsOf(said(line)), line).not.toMatch(/\d|\{/); }
  });
  it('a count said in a line has a full stop after each count word, so the voice does not run them together', () => {
    const WORD = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
    const stops = (ns: number[]) => ns.map(n => `${WORD[n]}.`).join(' ');
    const lines: [string, number[]][] = [['demo.count', countOn(...DEMO)], ['both.why', slipCount(...FIRST)], ['p9.show', countOn(...FIRST)], ['p8.show', countOn(start(NEXT_DAY), total(NEXT_DAY) - start(NEXT_DAY))],
      ['try.buddy', slipCount(...BUDDY)], ['buddy.so', countOn(...BUDDY)], ['try.pal', fromFirst(PAL)]];
    for (const [k, ns] of lines) expect(said(id(k)), k).toContain(stops(ns));
  });
  it('the numbers in the lines are the numbers on the trays', () => {
    const has = (k: string, ...parts: string[]) => { for (const p of parts) expect(text(k), `${k}: ${p}`).toContain(p); };
    has('intro', `${DEMO[0]} blue`, `${DEMO[1]} pink`);
    has('demo', `${DEMO[0]} blue`);
    has('demo.count', `start at ${DEMO[0]}`, countOn(...DEMO).join(', '));
    has('demo.full', `${total(DEMO)} cherries`);
    has('turn', `${FIRST[0]} blue`, `${FIRST[1]} pink`);
    has('try.both', `said ${slipIdea(FIRST)}`, `${slipIdea(FIRST)} cherries`);
    has('both.why', slipCount(...FIRST).join(', '), `one more: ${FIRST[0] + 1}`);
    has('p9.show', `start at ${start(FIRST)}`, countOn(...FIRST).join(', '), `${total(FIRST)} buns`);
    has('buddy.in', `${BUDDY[0]} blue`, `${BUDDY[1]} pink`);
    has('try.buddy', `from ${BUDDY[0]}`, slipCount(...BUDDY).join(', '));
    has('buddy.six', `${slipIdea(BUDDY)} buns`, `${slipIdea(BUDDY)} cherries`);
    has('buddy.bare', `more than ${slipIdea(BUDDY)} buns`);
    for (const k of ['buddy.found', 'buddy.look']) has(k, `said ${BUDDY[0]} for the blue buns`, `one more: ${BUDDY[0] + 1}`);
    has('buddy.so', `from ${BUDDY[0]}`, countOn(...BUDDY).join(', '), `${total(BUDDY)} buns`, `not ${slipIdea(BUDDY)}`);
    has('pal.in', `${PAL[0]} blue`, `${PAL[1]} pink`);
    has('try.pal', `starts at ${PAL[0]}`, fromFirst(PAL).join(', '));
    has('pal.ask', `${total(PAL)} buns`, `${PAL[0]} and ${PAL[1]}`);
    has('pal.big', `start at ${start(PAL)}`, `${PAL[0]} blue`);
    has('pal.small', `start at ${start(PAL)}`, `${PAL[0]} blue`);
    has('pal.tap', `Start at ${start(PAL)}`);
    has('pal.done', `only ${PAL[0]} numbers`, `got to ${total(PAL)}`);
    has('extra', `${EXTRA[0]} blue`, `${EXTRA[1]} pink`, `Start at ${EXTRA[0]}`);
    has('alone.why', `started at ${EXTRA[0]}`, countOn(...EXTRA).join(', '));
    has('sum.2', `${PAL[0]} + ${PAL[1]} = ${total(PAL)}`, `bigger number, ${start(PAL)}`, `count on ${PAL[0]} more`);
    has('sum.7', `${EXTRA[0]} + ${EXTRA[1]} = ${total(EXTRA)}`, `bigger number, ${start(EXTRA)}`, `count on ${EXTRA[1]} more`);
    has('check', `${NEXT_DAY[0]} blue`, `${NEXT_DAY[1]} pink`);
    has('p8.show', `bigger number is ${start(NEXT_DAY)}`, `start at ${start(NEXT_DAY)}`, countOn(start(NEXT_DAY), total(NEXT_DAY) - start(NEXT_DAY)).join(', '), `${total(NEXT_DAY)} buns`);
  });
});
