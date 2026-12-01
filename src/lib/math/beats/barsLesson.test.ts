// Build a Bar Graph played with a pretend child and a pretend world: every kind of child gets to the end, the
// child's hands build the bars and they say how many more before anything is lit, every number is tried on the
// bars, the friends' ideas are found with a tap that can be wrong, a child who was wrong counts the cubes that
// stick out alone, and the words keep to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { tagsOf, wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { BARS_LESSON, BARS_LINES, DEMO_PILE, MAIN_PILE, NEXT_PILE, SLIPS, SLIP_LINES, type BarsWorld, type Cube } from './barsLesson';
import { DEMO, MAIN, NEXT_DAY, SOLO, countedFrom, fewer, meaning, stickOut, type Graph } from './bars';
import { slipIds } from '../../three/slips';
import type { Teller } from './types';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

type Tap = 'found' | 'missed' | 'shown';
/** The pretend child: `nums`, the numbers typed, in order; `finds`, what each find-it tap does (none left:
 *  found); `shows`, for each count of the cubes that stick out, whether "Show me" finished it (none left: no). */
type Child = { nums: number[]; finds?: Tap[]; shows?: boolean[] };

const cubes = (p: Cube[]) => p.map(c => c.kind).join(', ');
/** What a reader of the cold read is told each picture is, by the world's call. */
function picture(key: string, a: unknown[]): string | null {
  const places = (p: unknown) => (p as number[]).join(', ');
  switch (key) {
    case 'rowsIn': return 'two empty rows slide onto the table, the blue row behind the pink row, lined up place for place; each has a flat tile in its colour at its head, and a white line runs across both where the first place begins';
    case 'jumble': return `any cubes from before slide away, and ${(a[0] as Cube[]).length} cubes tumble onto the table in front of the rows, all mixed up: ${cubes(a[0] as Cube[])}`;
    case 'lightRow': return a[0] === 'both' ? 'a white circle lights both tiles' : `a white circle lights the ${a[0]} tile`;
    case 'lightLine': return 'the white line glows, breathing wider';
    case 'toRow': return `each loose ${a[0]} cube slides into the ${a[0]} row, one after another, from the white line, with no gaps`;
    case 'light': return a[0] == null ? 'the white frames and circles go' : a[1] ? `a white frame round the ${a[0]} cube at ${a[1]}` : a[0] === 'both' ? 'a white frame round each bar' : `a white frame round the ${a[0]} bar (any loose ${a[0]} cubes get a white circle)`;
    case 'numbers': return 'the numbers 1 to 5 come under the pink row, one under each place';
    case 'lightNum': return a[0] == null ? 'the rings on the numbers go' : `a ring on the number ${a[0]} under the bars${a[1] ? ' (the ones lit stay lit)' : ''}`;
    case 'match': return 'pair by pair, a white bar joins each pink cube to the blue cube right across from it';
    case 'lightCubes': return `an amber light on the ${a[0]} cubes at ${places(a[1])}; the rest of that bar unlit`;
    case 'unlight': return `the light goes from the ${a[0]} cube at ${places(a[1])}`;
    case 'sortAll': return 'the child drags each cube to its row (or taps it, then taps its row); it lands in the next place from the line; one dropped in the other row shakes and goes back (the first time for each colour, the narrator says why, naming the colour of the cube dropped: "That cube is blue, so it goes in the blue row." or "That cube is pink, so it goes in the pink row.")';
    case 'tryMany': return `${a[1]} ${a[0]} cubes at the end of the ${a[0]} bar light yellow, all at once${(a[1] as number) > 5 ? ' (the whole bar: it has only 5)' : ''}`;
    case 'markTry': return 'after the line, a red frame comes round each lit cube that has a partner across from it, and if the number was more than the bar, the words "only 5" at the bar\'s head; it all stands a moment';
    case 'unmarkAll': return 'the lights, frames, partner bars and numbers on cubes go; the bars, the line and the numbers under them stay';
    case 'tapStick': return `the child taps each ${a[0]} cube with no partner: it gets the next number, 1, 2, 3, the number is heard, and it turns amber; a cube with a partner, or one already counted, shakes (the first time each happens, the narrator says why: "${text(SLIPS.partner)}" or "${text(SLIPS.twice)}")`;
    case 'tapFind': return `the child taps a lit ${a[0]} cube: one with a partner is the answer; one that sticks out shakes (the first time the narrator says: "${BEAT_LINES.find(l => l.id === a[1])?.text}"), and a second wrong tap ends it`;
    case 'ringCubes': return `a red frame round the ${a[0]} cube at ${places(a[1])}`;
    case 'lightFound': return `a white frame round the ${a[0]} cube the child tapped`;
    case 'finish': return 'the child taps "Show me": the rest is done for them';
    case 'barsIn': return `any cubes from before slide away, and new cubes drop straight into their places: ${(a[0] as Graph).blue} blue, then ${(a[0] as Graph).pink} pink`;
    case 'outlineEmpty': return `a thin white outline on each of the next ${a[1]} empty places of the ${a[0]} row, across from the cubes that stick out of the other bar`;
    case 'addCubes': return `${a[1]} new ${a[0]} cubes slide in along the ${a[0]} row into its empty places, each outline going as its cube lands`;
    case 'tug': return 'a rope comes across the heads of the two bars, from the blue tile to the pink tile, with a knot at its middle, and both teams give it one pull: it slides toward blue, then toward pink, and comes back to the middle';
    case 'hop': return 'every cube makes one small hop, all together: both bars end at the same place';
    case 'writeMoreBy': return `a card in front of the bars: ${a[0]} is ${a[1]} more than ${a[2]} (the ${a[0]} in ${a[3]}, the ${a[1]} in amber, the ${a[2]} in ${a[4]})`;
    case 'unwrite': return 'the card goes';
  }
  return null;
}
/** a real try: something whose result the child is then told about */
const TRY = /^tryMany\(/;
/** how many of a call's arguments say what happens; any after those say how long it takes */
const KEPT: Record<string, number> = { rowsIn: 0, jumble: 1, toRow: 1, match: 0, barsIn: 1, addCubes: 2 };
const announces = /\.try\./;

function pretend(child: Child) {
  const nums = [...child.nums], finds = [...(child.finds ?? [])], shows = [...(child.shows ?? [])];
  const log: string[] = [], said: string[] = [], film: string[] = [];
  /** each picture inside a line: the line, its second, and the call */
  const timed: { line: string; at: number; call: string }[] = [];
  let cue: number | null = null, line = '';
  const shown = (id: string, n?: number, m?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? '')).replaceAll('{m}', String(m ?? ''));
  const world = new Proxy({} as BarsWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const keep = KEPT[key], args = keep == null ? [...a] : a.slice(0, keep), over = keep == null ? undefined : a[keep];
      while (args.length && args[args.length - 1] === undefined) args.pop();
      const l = `${key}(${args.map(x => JSON.stringify(x)).join(',')})`, what = picture(key, a) ?? l;
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      if (cue != null) timed.push({ line, at: cue, call: l });
      film.push(cue == null ? `(picture: ${what})` : `(picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${what})`);
      if (key !== 'tapFind') return Promise.resolve();
      const how = finds.shift() ?? 'found';
      film.push(`(the child ${how === 'found' ? 'taps a lit cube that has a partner' : how === 'missed' ? 'taps a lit cube that sticks out, then another' : 'waits, and then taps "Show me"'})`);
      return Promise.resolve(how);
    },
  });
  const speak = (id: string, n?: number, m?: number) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n, m)}`); };
  const teller: Teller = {
    say: async (id, n, m) => { speak(id, n, m); },
    // (a line said with its pictures: marked as one, then each picture in the order of its second, as the player does)
    sayWith: async (id, cues, n, m) => { log.push('with pictures'); speak(id, n, m); line = id; for (const [at, act] of [...cues].sort((p, q) => p[0] - q[0])) { cue = at; await act(); } cue = null; },
    num: async (q, id) => { if (id) speak(id); const n = nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async () => { throw new Error('this lesson never asks for a choice'); },
    hands: async (words, job, showMe) => {
      log.push('hands'); film.push(`(the child's hands: ${words})`);
      const p = job();
      if (/no partner/.test(words) && shows.shift()) showMe();
      await p;
    },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => { if (text) { log.push(`${who} thinks ${text}`); film.push(`(a thought over ${who === 'pal' ? "Popcorn Puffling's" : "the buddy's"} head: ${text})`); } },
    myBet: text => { if (text) film.push(`(a card at the side: YOU ${text})`); }, beat: () => {},
  };
  return { log, said, world, teller, film, timed };
}
/** The run as the rules see it. The child's own working is shown in `so` (the counted cubes amber), and waits for Next. */
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    const worked: Step[] = shown && l === 'say ep.bars.so' ? [{ k: 'answer', v: 'the working' }] : [];
    return [...worked, { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  if (l.startsWith('num ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (TRY.test(l)) return [{ k: 'act', v: l }];
  return [];
});
const play = async (c: Child) => { const p = pretend(c); const notes = await BARS_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await BARS_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.bars.${k}`;
const text = (i: string) => BEAT_LINES.find(l => l.id === i)!.text;
const spoken = (i: string) => BEAT_LINES.find(l => l.id === i)?.said ?? '';
const heard = (i: string) => wordsOf(spoken(i)) as string;
/** the pictures of a line said with pictures */
const picsOf = (log: string[], k: string, from = 0) => { const at = log.indexOf(`say ${id(k)}`, from); let end = at + 1; while (end < log.length && log[end].startsWith('show ')) end++; return at < 0 ? [] : log.slice(at + 1, end).map(x => x.slice(5)); };
const nth = (log: string[], test: (l: string) => boolean, k = 0) => log.map((l, i) => (test(l) ? i : -1)).filter(i => i >= 0)[k] ?? -1;

const kids: Record<string, Child> = {
  'right every time': { nums: [3], finds: ['found', 'found'] },
  'wrong every time': { nums: [1, 4], finds: ['missed', 'missed'], shows: [false, true] },
  'wrong, then right alone, shown the last taps': { nums: [2, 2], shows: [false, true] },
  'wrong at first and alone, every tap their own': { nums: [6, 3] },
  'thinking like the buddy': { nums: [5, 2] },
  'thinking like the Glimmer': { nums: [4, 2] },
  'saying zero': { nums: [0, 0] },
  'saying 7': { nums: [7, 1] },
  'saying 9999': { nums: [9999, 9999] },
  'right, then missing both finds': { nums: [3], finds: ['missed', 'missed'] },
  'right, and shown everything': { nums: [3], finds: ['shown', 'shown'], shows: [true] },
};
const days: Child[] = [{ nums: [4] }, { nums: [5] }, { nums: [1] }, { nums: [0] }, { nums: [9999] }];

describe('the bars, in numbers', () => {
  const tally = (p: Cube[]): Graph => ({ blue: p.filter(c => c.kind === 'blue').length, pink: p.filter(c => c.kind === 'pink').length });
  it('each pile of cubes is the graph its lines speak of, and every cube is its team\'s colour', () => {
    expect(tally(DEMO_PILE)).toEqual(DEMO);
    expect(tally(MAIN_PILE)).toEqual(MAIN);
    expect(tally(NEXT_PILE)).toEqual(NEXT_DAY);
    for (const c of [...DEMO_PILE, ...MAIN_PILE, ...NEXT_PILE]) expect(c.hue).toBe(c.kind);
    // (mixed up: neither pile comes sorted)
    for (const p of [MAIN_PILE, NEXT_PILE]) expect(cubes(p)).not.toBe(cubes([...p].sort((x, y) => x.kind.localeCompare(y.kind))));
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes straight through, sees why with their own taps, and meets both friends', async () => {
    const { notes, said } = await play(kids['right every time']);
    expect(notes).toEqual({ first: 1, said: 3, buddy: 1, pal: 1, alone: -1, shown: 0 });
    for (const k of ['right', 'work.right', 'so', 'buddy.found', 'pal.found', 'sum.m', 'end', 'off']) expect(said, k).toContain(id(k));
    for (const k of ['alone', 'sum.x', 'off.x', 'end.shown', 'work.wrong']) expect(said, k).not.toContain(id(k));
  });
  it('every child gets to the end, and the closing is for the bars on the table', async () => {
    for (const [who, kid] of Object.entries(kids)) {
      const { said, notes } = await play(kid);
      const x = notes.alone >= 0;
      expect(said[said.length - 1], who).toBe(id(x ? 'off.x' : 'off'));
      expect(said, who).toContain(id(x ? 'sum.x' : 'sum.m'));
      expect(notes.first === 1, who).toBe(!x);
    }
  });
  it('the child\'s hands build the bars, and they say how many more before anything is lit or joined', async () => {
    for (const kid of Object.values(kids)) {
      const { log } = await play(kid);
      const came = log.indexOf(`show jumble(${JSON.stringify(MAIN_PILE)})`), built = log.indexOf('sortAll()'), asked = nth(log, l => l.startsWith('num '));
      expect(came).toBeGreaterThan(0);
      expect(built).toBeGreaterThan(came);
      expect(asked).toBeGreaterThan(built);
      const between = log.slice(came, asked);
      expect(between.filter(l => /^(show )?(match|lightCubes|ringCubes|tryMany|markTry|tapStick)\(/.test(l) || /lightNum\(\d/.test(l))).toEqual([]);
      for (const l of between.filter(x => x.startsWith('say '))) expect(text(l.slice(4)), l).not.toMatch(/\d|partner|stick/i);
    }
  });
  it('every number is tried on the bars and what it showed is said with it: 0, 1, 2, 3, 4, 5, 6, 7 and 9999', async () => {
    const line: Record<number, string> = { 0: 'zero', 1: 'few', 2: 'few', 3: 'right', 4: 'from', 5: 'whole', 6: 'beyond', 7: 'beyond', 9999: 'beyond' };
    for (const [n, result] of Object.entries(line).map(([k, v]) => [Number(k), v] as const)) {
      const { log, said } = await play({ nums: [n, 2] });
      expect(said, String(n)).toContain(id(result));
      if (n === 0) {
        expect(said.slice(said.indexOf(id('ask')) + 1, said.indexOf(id('work.wrong')))).toEqual([id('try.zero'), id('zero')]);
        expect(log.slice(0, log.indexOf(`say ${id('work.wrong')}`)).filter(l => TRY.test(l))).toEqual([]);
        continue;
      }
      const tried = log.indexOf(`tryMany("pink",${n})`);
      expect(log[tried - 1], String(n)).toBe(`say ${id('try.you')}`);
      expect(log[tried + 1], String(n)).toBe('markTry()');
      expect(log.slice(tried + 2).find(l => l.startsWith('say ')), String(n)).toBe(`say ${id(result)}`);
    }
    // (on new bars, too many has its own line, and 4 and 5 are not the friends' numbers there)
    for (const [s, result] of [[1, 'few'], [2, 'right'], [3, 'over'], [4, 'over'], [5, 'over'], [6, 'beyond']] as const) {
      const { said } = await play({ nums: [1, s] });
      const after = said.slice(said.indexOf(id('try.solo')) + 1);
      expect(after[0], String(s)).toBe(id(result));
      expect(meaning(s, SOLO).kind === 'right', String(s)).toBe(result === 'right');
    }
  });
  it('right or wrong, the partners are joined and the child counts each cube that sticks out, then Next', async () => {
    for (const kid of Object.values(kids)) {
      const { log, said } = await play(kid);
      const work = kid.nums[0] === 3 ? 'work.right' : 'work.wrong';
      expect(said).toContain(id(work));
      expect(picsOf(log, work)).toEqual(['unmarkAll()', 'match()']);
      const at = log.indexOf(`say ${id(work)}`), tap = log.indexOf('tapStick("pink")');
      expect(tap).toBeGreaterThan(at);
      expect(log.slice(tap).find(l => l.startsWith('say '))).toBe(`say ${id('so')}`);
      expect(picsOf(log, 'so')).toEqual([`lightCubes("pink",${JSON.stringify(stickOut(MAIN))},"found")`]);
      expect(log[log.indexOf(`say ${id('so')}`) + 2]).toBe('go Next');
    }
  });
  it("the buddy's 5 is lit on the bars and the child finds a lit cube with a partner; a child who said 5 hears its reason in their own line", async () => {
    for (const find of ['found', 'missed', 'shown'] as Tap[]) {
      const { log, said, notes } = await play({ nums: [3], finds: [find, 'found'] });
      expect(log).toContain('buddy thinks 5');
      expect(picsOf(log, 'try.buddy')[0]).toBe('unmarkAll()');
      const ask = log.indexOf('tapFind("pink","ep.bars.slip.find")');
      expect(ask).toBeGreaterThan(log.indexOf('tryMany("pink",5)'));
      const end = find === 'found' ? 'buddy.found' : 'buddy.look';
      expect(said).toContain(id(end));
      // (a cube the child found gets a white frame, never red: red is only for a lit cube with a partner shown to them)
      expect(picsOf(log, end)).toEqual([find === 'found' ? 'lightFound("pink")' : 'ringCubes("pink",[1])', 'light("pink")', `lightCubes("pink",${JSON.stringify(stickOut(MAIN))},"found")`]);
      expect(notes.buddy).toBe(find === 'found' ? 1 : 0);
    }
    const five = await play(kids['thinking like the buddy']);
    expect(five.said).toContain(id('whole'));
    expect(five.said.filter(i => /buddy/.test(i))).toEqual([]);
    expect(five.notes.buddy).toBe(-1);
    expect(text(id('whole'))).toMatch(/whole pink bar.*partner.*do not stick out/);
  });
  it("Popcorn Puffling's count starts on the 2 and is lit number by number; the child finds the one lit cube with a partner", async () => {
    for (const find of ['found', 'missed', 'shown'] as Tap[]) {
      const { log, said, notes, timed } = await play({ nums: [3], finds: ['found', find] });
      expect(log).toContain('pal thinks 4');
      const pics = timed.filter(x => x.line === id('try.pal'));
      expect(pics[0].call).toBe('unmarkAll()');
      // (rule 42: the four count words light the numbers 2, 3, 4, 5 one after another, each a cue of its own, after
      // the ring that showed where it starts has gone, and the lit cubes come after the count)
      // (where the blue bar ends, the whole blue bar is framed, never its cube at 2: that is the answer asked for next)
      expect(pics.map(x => x.call)).toContain('light("blue")');
      expect(pics.filter(x => /^light\("blue",/.test(x.call))).toEqual([]);
      const counts = pics.filter(x => /^lightNum\(\d,true\)$/.test(x.call));
      expect(counts.map(x => x.call)).toEqual(countedFrom(MAIN).map(k => `lightNum(${k},true)`));
      const clear = pics.findIndex(x => x.call === 'lightNum(null)'), lit = pics.findIndex(x => x.call === 'tryMany("pink",4)');
      expect(pics.findIndex(x => x.call === 'lightNum(2)')).toBeLessThan(clear);
      expect(pics.indexOf(counts[0])).toBeGreaterThan(clear);
      expect(lit).toBeGreaterThan(pics.indexOf(counts[3]));
      for (let i = 1; i < 4; i++) expect(counts[i].at).toBeGreaterThan(counts[i - 1].at);
      // the rings and the frame go as the cubes light, before the question
      expect(pics.slice(pics.findIndex(x => x.call === 'tryMany("pink",4)') - 2).map(x => x.call)).toEqual(['lightNum(null)', 'light(null)', 'tryMany("pink",4)']);
      expect(picsOf(log, 'pal.ask')).toEqual([]);
      expect(log).toContain('tapFind("pink","ep.bars.slip.find.one")');
      const end = find === 'found' ? 'pal.found' : 'pal.look';
      expect(said).toContain(id(end));
      expect(picsOf(log, end)).toEqual([find === 'found' ? 'lightFound("pink")' : 'ringCubes("pink",[2])', 'lightNum(2)', 'unlight("pink",[2])', `lightCubes("pink",${JSON.stringify(stickOut(MAIN))},"found")`]);
      expect(notes.pal).toBe(find === 'found' ? 1 : 0);
    }
    const four = await play(kids['thinking like the Glimmer']);
    expect(four.said).toContain(id('from'));
    expect(four.said.filter(i => /pal/.test(i))).toEqual([]);
    expect(four.notes.pal).toBe(-1);
  });
  it('a child whose first answer was wrong gets new bars, says how many more first, and counts the cubes that stick out after', async () => {
    for (const [who, kid] of Object.entries(kids).filter(([, k]) => k.nums[0] !== 3)) {
      const { log, said, notes } = await play(kid);
      const came = log.indexOf(`show barsIn(${JSON.stringify(SOLO)})`);
      const order = [came, nth(log, l => l.startsWith('num '), 1), log.indexOf('tapStick("blue")')];
      expect(order.every(i => i > 0), who).toBe(true);
      expect([...order].sort((a, b) => a - b), who).toEqual(order);
      // nothing is joined, lit, framed or counted between the new bars and the question (rule 47)
      expect(log.slice(came + 1, order[1]).filter(l => /^(show )?(match|lightCubes|ringCubes|tryMany|tapStick|light|lightNum)\(./.test(l)), who).toEqual([]);
      const right = kid.nums[1] === 2;
      expect(notes.alone, who).toBe(right ? 1 : 0);
      // "all by yourself" only for a number said alone that was right
      expect(said, who).toContain(id(right ? 'solo.so' : 'solo.so.wrong'));
      expect(said, who).not.toContain(id(right ? 'solo.so.wrong' : 'solo.so'));
      expect(picsOf(log, right ? 'solo.so' : 'solo.so.wrong'), who).toEqual([`lightCubes("blue",${JSON.stringify(stickOut(SOLO))},"found")`]);
    }
    for (const kid of [kids['right every time'], kids['right, then missing both finds']]) expect((await play(kid)).log.some(l => l.includes('barsIn('))).toBe(false);
  });
  it('the closing says what this child really did: "together" only when "Show me" finished a count of the cubes that stick out', async () => {
    for (const [who, kid] of Object.entries(kids)) {
      const { said, notes, log } = await play(kid);
      const helped = (kid.shows ?? []).some(Boolean);
      expect(said, who).toContain(id(helped ? 'end.shown' : 'end'));
      expect(notes.shown, who).toBe(helped ? 1 : 0);
      // a child wrong all the way still counts the first bar's cubes that stick out with their own taps
      if (kid.shows?.[0] === false) expect(log[log.indexOf('tapStick("pink")') + 1], who).not.toBe('finish()');
    }
  });
  it('the written form comes last, from the cubes that stick out, and the shorter team\'s new children join', async () => {
    for (const [who, kid] of Object.entries(kids)) {
      const { log, notes } = await play(kid);
      const x = notes.alone >= 0, cards = log.filter(l => l.startsWith('show writeMoreBy('));
      expect(cards, who).toEqual([x ? 'show writeMoreBy(5,2,3,"blue","pink")' : 'show writeMoreBy(5,3,2,"pink","blue")']);
      // (the empty places across from the cubes that stick out are outlined, the new cubes slide into them, and the
      // tug of war begins with the tile's ring gone, so no ring stays on the card)
      expect(picsOf(log, x ? 'off.x' : 'off'), who).toEqual(x ? ['lightRow("pink")', 'outlineEmpty("pink",2)', 'addCubes("pink",2)', 'light(null)', 'tug()'] : ['lightRow("blue")', 'outlineEmpty("blue",3)', 'addCubes("blue",3)', 'light(null)', 'tug()']);
      expect(fewer(x ? SOLO : MAIN), who).toBe(x ? 'pink' : 'blue');
    }
  });
  it('the next day: new cubes built by hand, the question turned round ("how many fewer"), asked before anything is shown', async () => {
    for (const day of days) {
      const p = await nextDay(day), n = day.nums[0];
      const order = [p.log.indexOf(`show jumble(${JSON.stringify(NEXT_PILE)})`), p.log.indexOf('sortAll()'), p.log.indexOf(`num ${n}`), p.log.indexOf('tapStick("blue")'), p.log.indexOf(`say ${id('day.so')}`)];
      expect(order.every(i => i > 0), String(n)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(p.said).toContain(id('day.ask'));
      expect(p.said).not.toContain(id('alone.ask'));
      // (the try says pink is missing one cube for each blue cube that sticks out, with pink's tile lit, and then lights)
      if (n) expect(p.timed.filter(x => x.line === id('try.day')).map(x => x.call)).toEqual(['lightRow("pink")', `tryMany("blue",${n})`]);
      else expect(p.said).not.toContain(id('try.day'));
      expect(picsOf(p.log, 'day.so')).toEqual([`lightCubes("blue",${JSON.stringify(stickOut(NEXT_DAY))},"found")`, 'lightRow("pink")', 'outlineEmpty("pink",4)', 'writeMoreBy(5,4,1,"blue","pink")', 'addCubes("pink",4)', 'hop()']);
    }
    expect(BARS_LESSON.card({ first: 1, said: 3, buddy: 1, pal: 1, alone: -1, shown: 0 })[0]).toContain('5 is 3 more than 2');
    expect(BARS_LESSON.card({ first: 0, said: 1, buddy: 0, pal: 0, alone: 1, shown: 0 })[0]).toContain('5 is 2 more than 3');
    expect(BARS_LESSON.card({ first: 0, said: 1, buddy: 0, pal: 0, alone: 0, shown: 1 })[0]).not.toMatch(/\d/);
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  for (const [who, kid] of Object.entries(kids)) it(`a child who is ${who}: every try named, explained, and the working waits`, async () => {
    expect(scriptProblems({ steps: stepsOf((await play(kid)).log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const day of days) expect(scriptProblems({ steps: stepsOf((await nextDay(day)).log), announces })).toEqual([]);
  });
  const words = (i: string) => text(i).split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const [who, kid] of Object.entries(kids)) expect(stillStretches(stepsOf((await play(kid)).log), words), who).toEqual([]);
    for (const day of days) expect(stillStretches(stepsOf((await nextDay(day)).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only one left on its own is the try\'s result, marked after its line', async () => {
    // (inside a line every picture is logged as shown, but for a try: a try is in the line it follows)
    const move = /^(show )?(rowsIn|jumble|toRow|match|tryMany|markTry|barsIn|addCubes|hop|tug)\(/;
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const alone = (log: string[]) => log.flatMap((l, i) => (move.test(l) && (TRY.test(l) ? lineOf(log, i) == null : !l.startsWith('show ')) ? [`${l} after ${log.slice(0, i).reverse().find(x => x.startsWith('say '))}`] : []));
    const tries = (nums: number[], lines: string[]) => nums.flatMap((n, i) => (n ? [`markTry() after say ${id(lines[i])}`] : []));
    for (const [who, kid] of Object.entries(kids)) expect(alone((await play(kid)).log), who).toEqual(tries(kid.nums, ['try.you', 'try.solo']));
    for (const day of days) expect(alone((await nextDay(day)).log)).toEqual(tries(day.nums, ['try.day']));
    // each try is made inside the line that says whose it is, and is one light, all at once
    const right = await play(kids['right every time']);
    for (const [k, call] of [['try.you', 'tryMany("pink",3)'], ['try.buddy', 'tryMany("pink",5)'], ['try.pal', 'tryMany("pink",4)']]) {
      expect(lineOf(right.log, right.log.indexOf(call)), call).toBe(id(k));
      expect(right.timed.filter(x => x.line === id(k) && /^(tryMany|lightCubes)\(/.test(x.call)).map(x => x.call), k).toEqual([call]);
    }
    const inLine = (l: string) => lineOf(right.log, right.log.indexOf(l));
    expect(inLine(`show jumble(${JSON.stringify(DEMO_PILE)})`)).toBe(id('intro'));
    expect(inLine(`show jumble(${JSON.stringify(MAIN_PILE)})`)).toBe(id('turn'));
    expect(inLine('show addCubes("blue",3)')).toBe(id('off'));
    const solo = await play(kids['wrong every time']);
    expect(lineOf(solo.log, solo.log.indexOf(`show barsIn(${JSON.stringify(SOLO)})`))).toBe(id('alone'));
  });
  it('colours: yellow only for a number being tried, and every line that says cubes stick out lights them amber', async () => {
    const graphOf: Record<string, Graph> = { 'demo.more': DEMO, so: MAIN, 'buddy.found': MAIN, 'buddy.look': MAIN, 'pal.found': MAIN, 'pal.look': MAIN, 'sum.m': MAIN, 'sum.x': SOLO, 'solo.so': SOLO, 'solo.so.wrong': SOLO, 'day.so': NEXT_DAY };
    const runs = [...await Promise.all(Object.values(kids).map(play)), ...await Promise.all(days.map(nextDay))];
    const seen = new Set<string>();
    for (const r of runs) {
      expect(r.log.filter(l => /"try"\)$/.test(l))).toEqual([]);
      for (const [k, g] of Object.entries(graphOf)) {
        if (!r.said.includes(id(k))) continue;
        seen.add(k);
        expect(picsOf(r.log, k).filter(c => c.startsWith('lightCubes(')), k).toEqual([`lightCubes(${JSON.stringify(g.blue > g.pink ? 'blue' : 'pink')},${JSON.stringify(stickOut(g))},"found")`]);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(graphOf).sort());
    for (const k of Object.keys(graphOf)) expect(text(id(k)), k).toMatch(/stick out|no partner| more than /);
  });
  it('rules 41 and 52: a red frame is only ever on a lit cube with a partner, and nothing points at the next answer before it is asked', async () => {
    for (const [who, kid] of Object.entries(kids)) {
      const { log } = await play(kid);
      for (const l of log.filter(x => /ringCubes\("pink",\[/.test(x))) for (const p of JSON.parse(l.slice(l.indexOf('['), l.lastIndexOf(']') + 1)) as number[]) expect(p, who).toBeLessThanOrEqual(MAIN.blue);
      // the cube shown for the buddy is never the one the Glimmer's question asks for, before it is asked
      const palAsk = log.indexOf('tapFind("pink","ep.bars.slip.find.one")');
      if (palAsk > 0) {
        const before = log.slice(0, palAsk);
        expect(before.filter(l => l.includes('ringCubes("pink",[2])')), who).toEqual([]);
        expect([...before].reverse().find(l => /lightNum\(/.test(l)), who).toBe('show lightNum(null)');
        expect([...before].reverse().find(l => /^show light\(/.test(l)), who).toBe('show light(null)');
      }
      // the try's marks are gone before each find (the find's own try is the first light after them)
      for (const k of ['try.buddy', 'try.pal']) if (log.includes(`say ${id(k)}`)) expect(picsOf(log, k)[0], `${who} ${k}`).toBe('unmarkAll()');
    }
  });
  it('rule 52: every frame, circle and ring is down before each find and before "How many more?"; only the lit cubes stay', async () => {
    const marks = /^(show )?(light|lightRow|lightNum|lightFound|ringCubes|unmarkAll)\(/;
    /** the marks still up at log line `at`: since the last unmarkAll, each kind's last call unless it took them down */
    const up = (log: string[], at: number) => {
      const since = log.slice(0, at).filter(l => marks.test(l)).map(l => l.replace(/^show /, ''));
      const from = since.lastIndexOf('unmarkAll()') + 1, last = new Map<string, string>();
      for (const l of since.slice(from)) last.set(/^light(Row)?\(/.test(l) ? 'light' : l.slice(0, l.indexOf('(')), l);
      return [...last.values()].filter(l => l !== 'light(null)' && l !== 'lightNum(null)');
    };
    for (const [who, kid] of Object.entries(kids)) {
      const { log } = await play(kid);
      expect(up(log, nth(log, l => l.startsWith('num '))), `${who}: the question`).toEqual([]);
      log.forEach((l, i) => { if (l.startsWith('tapFind(')) expect(up(log, i), `${who}: ${l}`).toEqual([]); });
    }
    for (const day of days) { const { log } = await nextDay(day); expect(up(log, nth(log, l => l.startsWith('num ')))).toEqual([]); }
  });
  it('too few: the other bar is framed as the line says the cubes that stick out, so the unlit ones past its end are seen', async () => {
    for (const n of [1, 2]) expect(picsOf((await play({ nums: [n, 2] })).log, 'few'), String(n)).toEqual(['light("blue")']);
    expect(picsOf((await play({ nums: [3] })).log, 'few')).toEqual([]);
    const solo = await play({ nums: [1, 1] });
    expect(picsOf(solo.log, 'few', solo.log.indexOf(`say ${id('try.solo')}`))).toEqual(['light("pink")']);
    expect(picsOf((await nextDay({ nums: [2] })).log, 'few')).toEqual(['light("pink")']);
  });
  it('"fewer" is said where the new children join and asked once, on the next day, with the team that has fewer', () => {
    const all = BEAT_LINES.filter(l => l.id.startsWith('ep.bars.'));
    expect(all.filter(l => /fewer/i.test(l.text)).map(l => l.id).sort()).toEqual(['off', 'off.x', 'day.ask', 'day.so'].map(id).sort());
    expect(all.filter(l => /fewer/i.test(l.said ?? '')).map(l => l.id).sort()).toEqual(['off', 'off.x', 'day.ask', 'day.so', 'beyond'].map(id).sort());
    const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
    expect(text(id('off'))).toMatch(new RegExp(`^${cap(fewer(MAIN)!)} has 3 fewer`));
    expect(text(id('off.x'))).toMatch(new RegExp(`^${cap(fewer(SOLO)!)} has 2 fewer`));
    expect(text(id('day.ask'))).toMatch(new RegExp(`^${cap(fewer(NEXT_DAY)!)} has fewer`));
    expect(text(id('day.so'))).toContain(`${fewer(NEXT_DAY)} has 4 fewer`);
  });
  it('every line can stand up to the words rules, and a feeling in square brackets is never in the words shown', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.bars.')))).toEqual([]);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.bars.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, () => Promise<{ log: string[]; film: string[]; said: string[] }>][] = [
      ['A CHILD WHO IS WRONG EVERY TIME (types 1; misses both finds; types 4 on the new bars; taps "Show me" in counting them)', () => play(kids['wrong every time'])],
      ['A CHILD WHO IS RIGHT EVERY TIME (types 3, and finds both lit cubes with a partner)', () => play(kids['right every time'])],
      ['THE NEXT DAY, A CHILD WHO IS RIGHT (types 4)', () => nextDay(days[0])],
      ['THE NEXT DAY, A CHILD WHO TYPES THE BIGGER NUMBER (5)', () => nextDay(days[1])],
    ];
    const parts: string[] = [];
    for (const [who, run] of runs) {
      const p = await run(), still = stillStretches(stepsOf(p.log), words);
      const n = p.said.reduce((s, i) => s + heard(i).trim().split(/\s+/).length, 0);
      parts.push(who, '', ...p.film, '', `WORDS SAID: ${n}, about ${Math.round(n / 2.6)} s of talking at 2.6 words a second`, `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.bars.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.bars.')).map(l => l.id).sort()).toEqual([...BARS_LINES, ...SLIP_LINES].sort());
    expect(BARS_LINES.length + SLIP_LINES.length).toBe(50);
    for (const i of [...BARS_LINES, ...SLIP_LINES]) expect(LEARN_LINES.some(l => l.id === i), i).toBe(true);
  });
  it('every line the script can say is said by some child (none is written and never reached)', async () => {
    const all = new Set<string>();
    for (const kid of Object.values(kids)) for (const i of (await play(kid)).said) all.add(i);
    for (const day of days) for (const i of (await nextDay(day)).said) all.add(i);
    expect(BARS_LINES.filter(i => !all.has(i))).toEqual([]);
  });
  it('the child who is right every time hears under 400 words', async () => {
    const { said } = await play(kids['right every time']);
    expect(said).toHaveLength(21);
    expect(said.reduce((s, i) => s + heard(i).trim().split(/\s+/).length, 0)).toBeLessThan(400);
  });
  it('a line explains in a sentence or three, never runs on, and the voice never reads a digit, a bracket or a blank', () => {
    for (const i of [...BARS_LINES, ...SLIP_LINES]) {
      expect(heard(i).trim().split(/\s+/).length, i).toBeLessThanOrEqual(40);
      expect(heard(i), i).not.toMatch(/learn|explain|great job|well done|thank you/i);
      expect(heard(i), i).not.toMatch(/\d|\{|\[|\]/);
    }
  });
  it('every spoken form says how to feel it, in lower-case words and commas, and is the shown words but for its numbers', () => {
    const NUM: Record<string, string> = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' };
    const plain = (s: string) => s.toLowerCase().replace(/\d/g, d => NUM[d] ?? d).replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
    for (const i of [...BARS_LINES, ...SLIP_LINES]) {
      const tags = tagsOf(spoken(i)) as string[];
      expect(tags.length, i).toBeGreaterThan(0);
      for (const tag of tags) expect(tag, i).toMatch(/^[a-z]+(, [a-z]+)*$/);
      // (a line with the child's number in it says "as you said" or "your number" instead: the voice is recorded once)
      if (/\{[nm]\}/.test(text(i))) continue;
      expect(plain(heard(i)), i).toBe(plain(text(i)));
    }
  });
});

// A wrong move in a step for the child's own hands gets one short kind line with its reason the first time, and
// after that only the shake. The kit says them, not the script: it is handed their ids.
describe('the lines for a wrong move', () => {
  const kit = readFileSync(new URL('../../three/sortKit.ts', import.meta.url), 'utf8');
  it("the script never says one: they are the kit's, handed to it by the lesson", async () => {
    expect(SLIP_LINES).toHaveLength(6);
    expect(slipIds(SLIPS).sort()).toEqual([...SLIP_LINES].sort());
    expect(BARS_LINES.filter(i => SLIP_LINES.includes(i))).toEqual([]);
    for (const kid of Object.values(kids)) expect((await play(kid)).said.filter(i => SLIP_LINES.includes(i))).toEqual([]);
    for (const day of days) expect((await nextDay(day)).said.filter(i => SLIP_LINES.includes(i))).toEqual([]);
    expect(readFileSync(new URL('./barsLesson.ts', import.meta.url), 'utf8')).toContain("slips: SLIPS, fill: 0.94, signs: 'tile', line: true");
    expect(kit).not.toMatch(/ep\.bars\./);
    // (the find's first wrong tap and a cube with a partner tapped in the count each go through the once-only lines)
    expect(kit).toContain('else this.once.say(j.slip);');
    expect(kit).toContain('this.once.say(t.num ? this.slips.twice : this.slips.partner);');
  });
});
