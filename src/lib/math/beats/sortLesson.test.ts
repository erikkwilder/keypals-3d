// Sort and Count played with a pretend child and a pretend world: every kind of child gets to the end, the
// child says which there are more of before anything is sorted, their own hands sort and count before their
// answer is tried, neither friend's wrong idea is given away before the child has judged it, and the words keep
// to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { tagsOf, wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { DEMO, EXTRA, LATE, MAIN, NEXT_DAY, SLIPS, SLIP_LINES, SORT_LESSON, SORT_LINES, type SortWorld } from './sortLesson';
import { OnceEach, slipIds } from '../../three/slips';
import { readFileSync } from 'node:fs';
import type { Teller } from './types';
import { left, longer, more, reach, tally, tallyByHue, type Kind, type Prize } from './sort';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: `picks`, the answers to "which are there more of?", in order (none left: balls); `finds`,
 *  what the one tap on the prize in the wrong row does (none left: found). */
type Tap = 'found' | 'missed' | 'shown';
type Child = { picks?: Kind[]; finds?: Tap[] };

const name = (p: Prize) => `${p.hue} ${p.kind}`;
/** What a reader of the cold read is told each picture is, by the world's call. */
function picture(key: string, a: unknown[]): string | null {
  switch (key) {
    case 'rowsIn': return 'two rows slide onto the table, one behind the other, lined up place for place: the far row has a white ball at its head, the near row a white block';
    case 'jumble': return `any prizes from before slide away, and ${(a[0] as Prize[]).length} prizes tumble onto the table in front of the rows, all mixed up: ${(a[0] as Prize[]).map(name).join(', ')}`;
    case 'light': return a[0] ? `a yellow circle lights every ${a[0]}, wherever it lies` : 'the yellow circles go';
    case 'lightRow': return `a yellow circle lights the white ${a[0]} at the head of the row for ${a[0]}s`;
    case 'toRow': return `each loose ${a[0]} hops into the row for ${a[0]}s, one after another, each to the next place`;
    case 'sortAll': return 'the child drags each prize to its row (or taps it, then taps its row); one dropped on the wrong row shakes and goes back to where it lay (the first time, the narrator says why: "That one is a ball, so it goes in the row for balls.")';
    case 'tapCount': return `each ${a[0]} the child taps gets the next number on it, and the number is heard; one tapped twice, or one in the other row, shakes (the first time each happens, the narrator says why: "You already counted that one. Tap one with no number yet.")`;
    case 'match': return 'pair by pair, a yellow bar joins each prize to the one right across from it in the other row';
    case 'tryMore': return `a white circle marks the sign of the row for ${a[0]}s, the row the child chose; then, as the words turn to partners, pair by pair, a yellow bar joins each prize to the one right across from it in the other row`;
    case 'showLeft': return 'a red circle comes round each prize that has no partner, and it makes one small hop';
    case 'count': return `in the row for ${a[0]}s, any prize with no number gets the next one, and a ring lights that row's last number`;
    case 'spread': return `the bars and circles go, and the ${a[0]}s are pushed apart along their row until it reaches further than the other row; none is added, and each keeps its number`;
    case 'lineUp': return 'every prize slides back to its own place, one across from one';
    case 'late': return `one more prize, a ${name(a[0] as Prize)}, drops in front of the rows, waits there, and is put in the next place of the row for ${a[1]}s`;
    case 'tapOdd': return 'the child taps one prize in the rows: the one in the wrong row, or another, which shakes';
    case 'fix': return 'a yellow circle comes round the prize that is in the wrong row, and at the end of the line it hops over to the next place of its own row';
    case 'writeMore': return `a card over the rows: ${a[0]} is more than ${a[1]}`;
    case 'clear': return 'everything on the table slides away to the side';
  }
  return null;
}
/** a real try: something whose result the child is then told about (rules 6 to 8 hold it, inside a line or not).
 *  (The demonstration's partners are `match`, not `tryMore`, so they are not taken for a try.) */
const TRY = /^(tryMore|spread|late)\(/;
/** the answer being worked out on the thing (rules 10 and 11 hold it) */
const WORKING = /^(count|lineUp|fix)\(/;
/** how many of a call's arguments say what happens; any after those say how long it takes, which is the kit's
 *  business: the log keeps what happens, and the cold read says how long */
const KEPT: Record<string, number> = { rowsIn: 0, jumble: 1, toRow: 1, match: 0, tryMore: 1, spread: 1, lineUp: 0, late: 2, fix: 0, clear: 0 };
/** the lines that say what's about to be tried, and whose try it is */
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [];
  /** the run as a reader would follow it: each line as it shows on screen, and what the picture or the child does */
  const film: string[] = [];
  /** inside a line's picture: the second of the line it comes at */
  let cue: number | null = null;
  const shown = (id: string) => BEAT_LINES.find(l => l.id === id)?.text ?? id;
  const world = new Proxy({} as SortWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const keep = KEPT[key], over = keep == null ? undefined : a[keep];
      const l = `${key}(${(keep == null ? a : a.slice(0, keep)).map(x => JSON.stringify(x)).join(',')})`;
      const what = picture(key, a) ?? l;
      // (a picture that goes with a line, acted out while it is said, is a 'show'; a real try is itself wherever it happens)
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      film.push(cue == null ? `(picture: ${what})` : `(picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${what})`);
      // (what the child's one tap did)
      if (key === 'tapOdd') return Promise.resolve(child.finds?.shift() ?? 'found');
      return Promise.resolve();
    },
  });
  const speak = (id: string) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${shown(id)}`); };
  const teller: Teller = {
    say: async id => { speak(id); },
    // (a line said with its pictures: marked as one, then each picture in the order of its second, as the player does)
    sayWith: async (id, cues) => { log.push('with pictures'); speak(id); for (const [at, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = at; await act(); } cue = null; },
    num: async () => { throw new Error('this lesson never asks for a typed number'); },
    pick: async (q, choices, id) => { if (id) speak(id); const p = child.picks?.shift() ?? choices[0].id; log.push(`pick ${p}`); film.push(`(asked "${q}": the child picks "${choices.find(c => c.id === p)?.text ?? p}")`); return p as never; },
    hands: async (words, job) => { log.push('hands'); film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => { if (text) { log.push(`${who} thinks ${text}`); film.push(`(a thought over ${who === 'pal' ? "the Glimmer's" : "the buddy's"} head: ${text})`); } },
    myBet: () => {}, beat: () => {},
  };
  return { log, said, world, teller, film };
}
/** The run as the rules see it. */
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    // (the working shown inside a line, the light going to a row's last number as its count is said, is an answer: rules 10 and 11)
    const next = log.slice(i + 1), end = next.findIndex(x => !x.startsWith('show ')), pics = next.slice(0, end < 0 ? next.length : end);
    const worked: Step[] = shown && pics.some(x => WORKING.test(x.slice(5))) ? [{ k: 'answer', v: 'the working' }] : [];
    return [...worked, { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  // (the child's hands at work are a wait for the child, as a question is)
  if (l.startsWith('pick ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (TRY.test(l)) return [{ k: 'act', v: l }];
  if (WORKING.test(l)) return [{ k: 'answer', v: l }];
  return [];
});
const again = (c: Child): Child => ({ picks: c.picks ? [...c.picks] : undefined, finds: c.finds ? [...c.finds] : undefined });
const play = async (c: Child) => { const p = pretend(again(c)); const notes = await SORT_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(again(c)); await SORT_LESSON.check(p.teller, p.world, null); return p; };
const text = (id: string) => BEAT_LINES.find(l => l.id === id)!.text;
const jumbled = (things: Prize[]) => `show jumble(${JSON.stringify(things)})`;
const LATE_IN = `late(${JSON.stringify(LATE)},"block")`;
/** the place of the `k`th answer the child picks (from 0) */
const pickAt = (log: string[], k: number) => log.map((l, i) => (l.startsWith('pick ') ? i : -1)).filter(i => i >= 0)[k];

const kids: Record<string, Child> = {
  'right every time': { picks: ['ball', 'ball'], finds: ['found'] },
  'wrong every time': { picks: ['block', 'block', 'ball'], finds: ['missed'] },
  'wrong, then right': { picks: ['block', 'ball', 'block'] },
  'thinking like the buddy': { picks: ['ball', 'block'] },
  'thinking like the Glimmer': { picks: ['ball', 'ball'], finds: ['missed'] },
  'wrong, and asks to be shown': { picks: ['block', 'block', 'ball'], finds: ['shown'] },
};
const days: Child[] = [{ picks: ['block'] }, { picks: ['ball'] }];

describe('sorting and counting, in numbers', () => {
  it('sorting by what a thing is gives a count for each kind, and the bigger count is the kind there is more of', () => {
    expect(tally(DEMO)).toEqual({ ball: 2, block: 1 });
    expect(tally(MAIN)).toEqual({ ball: 4, block: 3 });
    expect(more(tally(MAIN))).toBe('ball');
    expect(left(tally(MAIN))).toBe(1);
    expect(more(tally(EXTRA))).toBe('block');
    expect(tally(EXTRA)).toEqual({ ball: 2, block: 3 });
    expect(tally(NEXT_DAY)).toEqual({ ball: 3, block: 4 });
    expect(more({ ball: 3, block: 3 })).toBeNull();
  });
  it('no pile puts more than five in a row, the places a row has', () => {
    for (const pile of [DEMO, MAIN, [...MAIN, LATE], EXTRA, NEXT_DAY]) expect(Math.max(...Object.values(tally(pile)))).toBeLessThanOrEqual(5);
  });
  it("the buddy's idea: three blocks pushed apart reach further than four balls, and there are still more balls", () => {
    const n = tally(MAIN);
    expect(reach(n.block, 5, false)).toBe(3);
    expect(reach(n.block, 5, true)).toBe(5);
    expect(longer({ ball: reach(n.ball, 5, false), block: reach(n.block, 5, true) })).toBe('block');
    expect(more(n)).toBe('ball');
    expect(reach(1, 5, true)).toBe(1);
  });
  it("the Glimmer's idea: sorted by colour the late blue ball goes with the blocks, and the answer is lost", () => {
    const byHue = { red: 'ball', blue: 'block' } as const;
    // (until the late prize comes, colour and kind say the same, which is why the idea looks right)
    expect(tallyByHue(MAIN, byHue)).toEqual(tally(MAIN));
    expect(tallyByHue([...MAIN, LATE], byHue)).toEqual({ ball: 4, block: 4 });
    expect(more(tallyByHue([...MAIN, LATE], byHue))).toBeNull();
    expect(tally([...MAIN, LATE])).toEqual({ ball: 5, block: 3 });
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes straight through, and still hears where the answer comes from', async () => {
    const { notes, said } = await play(kids['right every time']);
    expect(notes).toEqual({ first: 1, kept: 1, found: 1, alone: -1 });
    expect(said).toContain('ep.sort.right.ball');
    expect(said).toContain('ep.sort.why.m');
    expect(said).toContain('ep.sort.sum.m');
    expect(said).not.toContain('ep.sort.extra');
    expect(said).not.toContain('ep.sort.why.x');
  });
  it('the child says which there are more of while the prizes are still mixed up, before anything is sorted', async () => {
    const { log } = await play(kids['right every time']);
    const mixed = log.indexOf(jumbled(MAIN)), asked = pickAt(log, 0);
    expect(mixed).toBeGreaterThan(0);
    // (nothing between the prizes coming and the answer but the question itself)
    expect(log.slice(mixed + 1, asked)).toEqual(['say ep.sort.guess']);
    expect(log.indexOf('sortAll()')).toBeGreaterThan(asked);
  });
  it('their own hands sort, then count each row, before their answer is tried on the rows', async () => {
    for (const g of ['ball', 'block'] as Kind[]) {
      const { log, said } = await play({ picks: [g] });
      const at = ['sortAll()', 'tapCount("ball")', 'tapCount("block")', `tryMore("${g}")`].map(l => log.indexOf(l));
      expect(at.every(i => i > 0), g).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
      // the red circle on what is left over comes after the try, in the line that says what it showed
      expect(log.slice(0, at[3]).filter(l => l === 'show showLeft()')).toHaveLength(1); // (the one in the demonstration)
      expect(log[at[3] + 1]).toBe('with pictures');
      expect(log.slice(at[3] + 2, at[3] + 4)).toEqual([`say ep.sort.${g === 'ball' ? 'right' : 'wrong'}.ball`, 'show showLeft()']);
      // right or wrong, the working on their own counts, and the question is not asked again
      expect(said).toContain('ep.sort.why.m');
      expect(said.filter(id => id === 'ep.sort.guess')).toHaveLength(1);
    }
  });
  it("the buddy's idea shows as a thought, is tried, and the child judges it with nothing said or shown that answers", async () => {
    for (const pick of ['ball', 'block'] as Kind[]) {
      const { log, said, notes } = await play({ picks: ['ball', pick] });
      expect(log).toContain('buddy thinks More ■ now?');
      const tried = log.indexOf('say ep.sort.try.buddy'), asked = pickAt(log, 1);
      const before = log.slice(tried, asked);
      expect(before).toContain('spread("block")');
      expect(before.filter(l => /^show (showLeft|count|lineUp|match)\(/.test(l))).toEqual([]);
      for (const l of before.filter(x => x.startsWith('say '))) expect(text(l.slice(4)), l).not.toMatch(/still|\d/i);
      const after = log.slice(asked);
      expect(after.indexOf('show count("block")')).toBeGreaterThan(0);
      expect(after.indexOf('show lineUp()')).toBeGreaterThan(after.indexOf('show count("block")'));
      expect(after.indexOf('show match()')).toBeGreaterThan(after.indexOf('show lineUp()'));
      expect(said).toContain(`ep.sort.buddy.${pick === 'ball' ? 'right' : 'wrong'}`);
      expect(said).toContain('ep.sort.buddy.back');
      expect(notes.kept).toBe(pick === 'ball' ? 1 : 0);
    }
  });
  it("the Glimmer's idea: nothing says the late prize is a ball, the child's tap can be wrong, and the circle comes with the answer", async () => {
    for (const id of ['ep.sort.try.pal', 'ep.sort.pal.ask']) { expect(text(id), id).not.toMatch(/ball/i); expect(BEAT_LINES.find(l => l.id === id)!.said ?? '', id).not.toMatch(/ball/i); }
    for (const find of ['found', 'missed', 'shown'] as Tap[]) {
      const { log, said, notes } = await play({ picks: ['ball', 'ball'], finds: [find] });
      expect(log).toContain('pal thinks Blue with blue!');
      const came = log.indexOf(LATE_IN), tapped = log.indexOf('tapOdd()');
      expect(came).toBeGreaterThan(0);
      expect(tapped).toBeGreaterThan(came);
      expect(log.slice(came + 1, tapped).filter(l => l.startsWith('show ') || WORKING.test(l))).toEqual([]);
      const after = log.slice(tapped);
      expect(after.indexOf('show fix()')).toBeGreaterThan(0);
      expect(after.indexOf('show count("ball")')).toBeGreaterThan(after.indexOf('show fix()'));
      expect(said).toContain(find === 'found' ? 'ep.sort.pal.found' : 'ep.sort.pal.look');
      expect(said).toContain('ep.sort.pal.so');
      expect(notes.found).toBe(find === 'found' ? 1 : 0);
    }
  });
  it('a child who was wrong sorts and counts a new pile alone before the end, and one who was right does not', async () => {
    for (const [last, alone] of [['ball', 0], ['block', 1]] as [Kind, number][]) {
      const { log, said, notes } = await play({ picks: ['block', 'ball', last] });
      expect(notes).toMatchObject({ first: 0, alone });
      const came = log.indexOf(jumbled(EXTRA)), rest = log.slice(came);
      expect(came).toBeGreaterThan(0);
      const at = ['sortAll()', 'tapCount("ball")', 'tapCount("block")', `pick ${last}`, `tryMore("${last}")`].map(l => rest.indexOf(l));
      expect(at.every(i => i > 0), last).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
      expect(said).toContain('ep.sort.extra');
      expect(said).toContain(`ep.sort.${alone ? 'right' : 'wrong'}.block`);
      expect(said.filter(id => id === 'ep.sort.why.x')).toHaveLength(1);
    }
    const right = await play(kids['right every time']);
    expect(right.log).not.toContain(jumbled(EXTRA));
    expect(right.log.filter(l => l === 'sortAll()')).toHaveLength(1);
  });
  it('the written form comes last, from the counts: it is the last picture before the booth opens', async () => {
    for (const [who, kid] of Object.entries(kids)) {
      const { log } = await play(kid);
      const off = log.indexOf('say ep.sort.off'), pics = log.slice(0, off).filter(l => l.startsWith('show '));
      expect(pics[pics.length - 1], who).toBe(kid.picks![0] === 'ball' ? 'show writeMore(5,3)' : 'show writeMore(3,2)');
      expect(log.filter(l => l.startsWith('show writeMore(')), who).toHaveLength(1);
      expect(log[log.length - 1], who).toBe('show clear()');
    }
  });
  it('the next day: new prizes, sorted and counted by hand, then which there are more of', async () => {
    for (const day of days) {
      const p = await nextDay(day), said = day.picks![0];
      expect(p.log).toContain(jumbled(NEXT_DAY));
      const at = ['sortAll()', 'tapCount("ball")', 'tapCount("block")', `pick ${said}`, `tryMore("${said}")`].map(l => p.log.indexOf(l));
      expect(at.every(i => i > 0), said).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
      expect(p.said).toContain(said === 'block' ? 'ep.sort.right.block' : 'ep.sort.wrong.block');
      expect(p.said).toContain('ep.sort.why.c');
      expect(p.log).toContain('show writeMore(4,3)');
    }
    expect(SORT_LESSON.card({ first: 1, kept: 1, found: 1, alone: -1 })[0]).toContain('5 balls and 3 blocks');
    expect(SORT_LESSON.card({ first: 0, kept: 0, found: 0, alone: 1 })[0]).toContain('3 blocks and 2 balls');
    expect(SORT_LESSON.card({ first: 0, kept: 0, found: 0, alone: 0 })[0]).not.toMatch(/\d/);
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  for (const [who, kid] of Object.entries(kids)) it(`a child who is ${who}: every try named, explained, and every answer waits`, async () => {
    const { log } = await play(kid);
    expect(scriptProblems({ steps: stepsOf(log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const day of days) expect(scriptProblems({ steps: stepsOf((await nextDay(day)).log), announces })).toEqual([]);
  });
  const words = (id: string) => text(id).split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const [who, kid] of Object.entries(kids)) expect(stillStretches(stepsOf((await play(kid)).log), words), who).toEqual([]);
    for (const day of days) expect(stillStretches(stepsOf((await nextDay(day)).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    // every call that moves something on the table (not the child's own drags and taps, not a light or a number)
    const move = /^(show )?(rowsIn|jumble|toRow|match|tryMore|showLeft|spread|lineUp|late|fix|writeMore|clear)\(/;
    /** the line a move is made in (the line said with pictures that it follows), or null when it is made in silence */
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept: every job for the child's hands and every question (they are not moves). One move is made
    // in silence: the table clears after the next day's last line, with nothing left to say over it.
    for (const [who, kid] of Object.entries(kids)) expect(alone((await play(kid)).log), who).toEqual([]);
    for (const day of days) expect(alone((await nextDay(day)).log)).toEqual(['clear()']);
    // each move is in the line that names it
    const right = await play(kids['right every time']);
    const inLine = (l: string) => lineOf(right.log, right.log.indexOf(l));
    expect(inLine(jumbled(DEMO))).toBe('ep.sort.intro');
    expect(inLine('show toRow("block")')).toBe('ep.sort.demo.sort');
    expect(inLine(jumbled(MAIN))).toBe('ep.sort.again');
    expect(inLine('tryMore("ball")')).toBe('ep.sort.try.you.ball');
    expect(inLine('spread("block")')).toBe('ep.sort.try.buddy');
    expect(inLine('show lineUp()')).toBe('ep.sort.buddy.back');
    expect(inLine(LATE_IN)).toBe('ep.sort.try.pal');
    expect(inLine('show fix()')).toBe('ep.sort.pal.found');
    expect(inLine('show writeMore(5,3)')).toBe('ep.sort.sum.m');
    expect(lineOf(right.log, right.log.lastIndexOf('show clear()'))).toBe('ep.sort.off');
    // a real try made inside its line is still a try: said whose it is, acted out, and what it showed said after
    const steps = stepsOf(right.log);
    for (const [act, before, after] of [['tryMore("ball")', 'ep.sort.try.you.ball', 'ep.sort.right.ball'], ['spread("block")', 'ep.sort.try.buddy', 'ep.sort.buddy.ask'], [LATE_IN, 'ep.sort.try.pal', 'ep.sort.pal.ask']]) {
      const at = steps.findIndex(x => x.k === 'act' && x.v === act);
      expect([steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`), act).toEqual([`say ${before}`, `say ${after}`]);
    }
  });
  it('nothing said or shown before a question gives its answer away', async () => {
    // From the child's sorting to "are there more balls, or more blocks?": no line says a number or which is left
    // over, and no partners, counts or circles are shown. (The numbers the child's own taps put on are theirs.)
    const runs = [(await play(kids['wrong every time'])).log, ...(await Promise.all(days.map(async d => (await nextDay(d)).log)))];
    for (const log of runs) {
      const from = log.lastIndexOf('sortAll()'), ask = log.findIndex((l, i) => i > from && l.startsWith('pick '));
      expect(ask).toBeGreaterThan(from);
      const between = log.slice(from, ask);
      expect(between.filter(l => /^(show )?(match|tryMore|showLeft|count|writeMore)\(/.test(l))).toEqual([]);
      for (const l of between.filter(x => x.startsWith('say '))) expect(text(l.slice(4)), l).not.toMatch(/\d|\b(two|three|four|five)\b|partner|left|longer/i);
    }
  });
  it('every line can stand up to the words rules, and a feeling in square brackets is never in the words shown', () => {
    const lines = BEAT_LINES.filter(l => l.id.startsWith('ep.sort.'));
    expect(lineProblems(lines)).toEqual([]);
    expect(lineProblems([{ ...lines[0], text: `[warmly] ${lines[0].text}` }]).join(' ')).toMatch(/rule 19/);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.sort.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, () => Promise<{ log: string[]; film: string[] }>][] = [
      ['A CHILD WHO IS WRONG EVERY TIME (says more blocks; says more blocks when their row is pushed apart; taps a prize that is in its right row; says more balls of the new pile)', () => play(kids['wrong every time'])],
      ['A CHILD WHO IS RIGHT EVERY TIME (says more balls, twice, and taps the blue ball)', () => play(kids['right every time'])],
      ['THE NEXT DAY, A CHILD WHO IS RIGHT (says more blocks)', () => nextDay(days[0])],
    ];
    const parts: string[] = [];
    for (const [who, run] of runs) {
      const p = await run();
      const still = stillStretches(stepsOf(p.log), words);
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.sort.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  const said = (id: string) => BEAT_LINES.find(l => l.id === id)?.said ?? '';
  /** the spoken form as it is heard: without the feelings in square brackets, which the voice does not say */
  const heard = (id: string) => wordsOf(said(id)) as string;
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.sort.')).map(l => l.id).sort()).toEqual([...SORT_LINES, ...SLIP_LINES].sort());
    for (const id of [...SORT_LINES, ...SLIP_LINES]) expect(LEARN_LINES.some(l => l.id === id), id).toBe(true);
  });
  it('every line the script can say is said by some child (none is written and never reached)', async () => {
    const all = new Set<string>();
    for (const kid of Object.values(kids)) for (const id of (await play(kid)).said) all.add(id);
    for (const day of days) for (const id of (await nextDay(day)).said) all.add(id);
    expect(SORT_LINES.filter(id => !all.has(id))).toEqual([]);
  });
  it('a line explains in a sentence or three, and never runs on', () => {
    for (const id of [...SORT_LINES, ...SLIP_LINES]) expect(heard(id).split(/\s+/).length, id).toBeLessThanOrEqual(40);
  });
  it('no ending about learning, and the voice never reads a digit, a bracket or a blank it should say as a word', () => {
    for (const id of [...SORT_LINES, ...SLIP_LINES]) { expect(heard(id), id).not.toMatch(/learn|explain|great job|well done|thank you/i); expect(heard(id), id).not.toMatch(/\d|\{|\[|\]/); }
  });
  it('every spoken form says how to feel it, in lower-case words and commas, and is the shown words but for its numbers', () => {
    const NUM: Record<string, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five' };
    const plain = (s: string) => s.toLowerCase().replace(/\d/g, d => NUM[d] ?? d).replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
    for (const id of [...SORT_LINES, ...SLIP_LINES]) {
      const tags = tagsOf(said(id)) as string[];
      expect(tags.length, id).toBeGreaterThan(0);
      for (const tag of tags) expect(tag, id).toMatch(/^[a-z]+(, [a-z]+)*$/);
      expect(plain(heard(id)), id).toBe(plain(text(id)));
    }
  });
});

// A wrong move in a step for the child's own hands (a prize let go on the other row, a prize counted twice, a prize
// of the other row tapped in a count) gets one short kind line with its reason the first time, and after that only
// the shake. The kit says them, not the script: it is handed their ids and asks the player for one as it does for
// a count word, so they are heard and not shown.
describe('the lines for a wrong move', () => {
  const kit = readFileSync(new URL('../../three/sortKit.ts', import.meta.url), 'utf8');
  it('the script never says one: they are the kit\'s, handed to it by the lesson, and kept with the lesson\'s clips', async () => {
    expect(SLIP_LINES).toHaveLength(5);
    expect(slipIds(SLIPS).sort()).toEqual([...SLIP_LINES].sort());
    expect(SORT_LINES.filter(id => SLIP_LINES.includes(id))).toEqual([]);
    for (const kid of Object.values(kids)) expect((await play(kid)).said.filter(id => SLIP_LINES.includes(id))).toEqual([]);
    for (const day of days) expect((await nextDay(day)).said.filter(id => SLIP_LINES.includes(id))).toEqual([]);
    expect(readFileSync(new URL('./sortLesson.ts', import.meta.url), 'utf8')).toContain('new SortKit(sc, { slips: SLIPS })');
    expect(kit).toContain('...slipIds(this.slips)];');
    // (the kit is reusable: it names no lesson's lines)
    expect(kit).not.toMatch(/ep\.sort\./);
  });
  it('each is asked for once at most, however often the hand goes wrong', () => {
    const heard: string[] = [];
    const once = new OnceEach(id => heard.push(id));
    for (let i = 0; i < 3; i++) for (const id of [...SLIP_LINES, undefined]) once.say(id);
    expect(heard).toEqual(SLIP_LINES);
    // (and the kit has no other way to say one: a wrong drop and a wrong tap in a count each go through it, and
    // the only word asked for directly is a count word)
    expect(kit).toContain('private once = new OnceEach(id => this.onWord?.(id));');
    expect(kit).toContain('this.once.say(this.slips.drop?.[t.kind]);');
    expect(kit).toContain('this.once.say(t.row !== j.row ? this.slips.count?.[this.kinds[j.row]] : this.slips.twice);');
    expect(kit.match(/this\.onWord\?\.\(/g)).toHaveLength(2);
    expect(kit).toContain('this.onWord?.(countWord(n));');
  });
  it('the prize with no partner hops and never shakes: a shake is only for a wrong move', () => {
    const showLeft = kit.slice(kit.indexOf('async showLeft()'), kit.indexOf('count(kind: string)'));
    expect(showLeft).toContain('arc:');
    expect(showLeft).not.toContain('shakeUntil');
  });
});
