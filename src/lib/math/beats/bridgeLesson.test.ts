// Make Ten First played with a pretend child and a pretend world: every kind of child gets to the end, every
// number the child gives is acted out, each friend's idea is tried on the trays, nothing gives an answer away
// before it's asked, and the words keep to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { BRIDGE_LESSON, BRIDGE_LINES, BRIDGE_SLIPS, BUDDY, DEMO, EXTRA, FIRST, NEXT_DAY, PAL, type BridgeWorld, type Gap } from './bridgeLesson';
import type { Teller } from './types';
import { TEN, gap, movedAdded, oneMoved, rest, total } from './bridge';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { OnceEach, slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked, in order (none left: the first choice);
 *  how each tap for what the buddy missed ends (none left: on the empty place); `fill`: on the first trays, how
 *  many pink buns the child's own taps move before "Show me" moves the rest (unset: all of them, no "Show me");
 *  `own`: on the child's own trays and the next day's, how many pink buns the child taps while the keys are up for
 *  each answer (none left: all the tray needs; a tap past that is on a full tray, and shakes); and `slips`: while
 *  moving the first pink buns over, the wrong taps made first (a blue bun, an empty place), each heard once as the
 *  kit's short line. */
type Child = { nums: number[]; picks?: ('one' | 'four')[]; taps?: Gap[]; fill?: number; own?: number[]; slips?: ('blue' | 'place')[] };

/** what a reader of the cold read is told each picture is, by the world's call */
const PICTURE: Record<string, string> = {
  topOff: 'every raisin lifts away, from the buns and from the row in front; the rings go',
  'light("a")': 'a yellow ring lights each blue bun (any other ring goes)',
  'light("b")': 'a yellow ring lights each pink bun, the ones that moved over among them (any other ring goes)',
  'light("ab")': 'a yellow ring lights every bun on both trays',
  'light("gap")': "a yellow ring lights each empty place of the first tray (any other ring goes)",
  'light("first")': 'a yellow ring lights every bun on the first tray (any other ring goes)',
  'light("second")': 'a yellow ring lights every bun on the second tray (any other ring goes)',
  'light("moved")': 'a yellow ring lights each pink bun that moved over, and they hop (any other ring goes)',
  'light(null)': 'the yellow rings go; the numbers stay',
  showLeft: 'a red ring comes on what is left over: each bun that has no raisin, or each raisin that has no bun',
  tapToFill: "the child taps pink buns on the second tray, and each moves over in an arc into the first tray's next empty place, and stays pink; the trays' numbers go as the first lifts. No ring is on the empty places. A tap on anything else shakes it, and the first time of each kind a short line says why. A hand points at the last pink bun. The taps go on until the first tray is full; \"Show me\" moves the rest",
  freeMove: "the number keys come up, and while they are up the trays take taps too: a tap on a pink bun on the second tray moves it over into the first tray's next empty place (the trays' numbers go as it lifts); a full first tray takes no more: the bun shakes; a tap on anything else shakes it; the first time of each kind a short line says why. Nothing is lit, no hand points, and nothing ends by itself",
  stopMove: 'the trays stop taking taps',
  tapGap: 'the child taps once: the first tray\'s empty place, or a pink bun still on the second tray, gets a yellow ring on the empty place and a bell; anything else shakes, and either way the tap is over. No hand points; "Show me" rings the empty place',
  finish: '("Show me" does it)',
  clear: 'the trays slide away with everything on them',
};
const colour = (c: unknown) => (c === 'a' ? 'first' : 'second');
/** (`moved`: a bun has moved over on the trays on the table, so the first tray's number is in neither colour; for a
 *  move over, `a[1]` is how many buns really move, never more than the first tray has room for) */
const picture = (key: string, a: unknown[], l: string, moved: boolean) =>
  key === 'trays' ? `any trays on the table slide away with everything on them; two bun trays of 2 rows of 5 places slide in, side by side (one under the other on a phone): ${a[0]} blue buns in the first tray's first places, ${a[1]} pink buns in the second tray's first places`
  : key === 'moveOver' && !a[1] ? 'no bun moves: the first tray is full already'
  : key === 'moveOver' ? `${(a[1] as number) > 1 ? `${a[1]} pink buns lift from the second tray, the last first, and cross one after another` : 'the last pink bun on the second tray lifts and crosses'} in an arc into the first tray's empty place${(a[1] as number) > 1 ? 's' : ''} (never more than it has room for), and stay${(a[1] as number) > 1 ? '' : 's'} pink; the trays' numbers go as it lifts, and a ring that was on goes as the last lands`
  : key === 'known' ? `the number ${a[1]} stands by the ${colour(a[0])} tray, written in ${a[0] === 'b' ? 'pink' : moved ? 'plain dark ink, neither blue nor pink (that tray holds pink buns now)' : 'blue'}; it stays there`
  : key === 'top' || key === 'dress' ? (a[0] ? `${a[0]} raisin${a[0] === 1 ? ' comes' : 's come one after another'}, one onto each bun that has none, in the order of the places (the first tray's first); a raisin with no bun stops in a row in front of the trays (at most 10 are shown there, with a card saying how many were asked for)` : 'no raisin comes')
  : key === 'writeSum' ? sumPicture(a[0] as number, a[1] as number, a[2] as string[], a[3] as number | undefined)
  : PICTURE[l] ?? PICTURE[key] ?? l;
/** the written sum as far as it is written: its first row without the answer, each line under it, then the answer */
const sumPicture = (a: number, b: number, under: string[], rows = under.length + 2) =>
  rows === 1 ? `the sum begins over the trays: ${a} + ${b}, the ${a} in blue and the ${b} in pink, with no answer yet; the trays' numbers go`
  : rows <= under.length + 1 ? `under ${a} + ${b} comes ${rows === 2 ? 'a line' : 'more of that line'}: "${under.slice(0, rows - 1).join(' = ')}"`
  : `the answer comes: the sum reads ${a} + ${b} = ${a + b}, with "${under.join(' = ')}" under it`;
/** a real try: raisins for a number someone gave, whose result the child is then told about (rules 6 to 8) */
const TRY = /^top\(/;
/** the lines in which the answer is worked out on the trays (rules 10 and 11) */
const WORKING = /\.(p12|p11)\.show$|\.p12\.short$|\.buddy\.two$|\.pal\.(one|four)$|\.alone\.why$/;
/** what the log keeps of a call (what happens), and how long it takes (the kit's business; the cold read says it) */
const kept = (key: string, a: unknown[]): [unknown[], unknown] =>
  key === 'trays' ? [[a[0], a[1]], a[2]] : key === 'top' || key === 'dress' ? [[a[0]], a[1]] : key === 'moveOver' ? [(a[1] as number) > 1 ? [a[1]] : [], a[0]] : key === 'clear' ? [[], a[0]] : [a, undefined];
/** the lines that say what's about to be tried, and whose try it is */
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [], heard: string[] = [];
  /** the run as a reader would follow it: each line as it shows on screen (its numbers filled in), and what the
   *  picture or the child does */
  const film: string[] = [];
  let cue: number | null = null, job = '', moved = false, slipped = false, fullHeard = false, on: [number, number] = [0, 0], placed = 0;
  const shown = (id: string, n?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? ''));
  const world = new Proxy({} as BridgeWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const [args, over] = kept(key, a);
      const l = `${key}(${args.map(x => JSON.stringify(x)).join(',')})`;
      // (a picture that goes with a line, acted out while it is said, is a 'show'; a real try is itself wherever it happens)
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      if (key === 'trays') { moved = false; on = [a[0] as number, a[1] as number]; placed = 0; }
      // (the buns a move over really moves: those the first tray still has room for)
      const real = key === 'moveOver' ? Math.min((a[1] as number | undefined) ?? 1, gap(on) - placed) : 0;
      placed += real;
      const pa = key === 'moveOver' ? [a[0], real] : a;
      film.push(cue == null ? `(picture: ${picture(key, pa, l, moved)})` : `(picture, ${cue} s into that line${over && (key !== 'moveOver' || real) ? `, taking ${over} s` : ''}: ${picture(key, pa, l, moved)})`);
      if (key === 'moveOver' || key === 'tapToFill') moved = true;
      if (key === 'tapToFill' || key === 'tapGap') job = key;
      if ((key === 'tapToFill' || key === 'freeMove') && !slipped) {
        slipped = true;
        for (const s of child.slips ?? []) {
          const line = BRIDGE_SLIPS.move![s]!;
          film.push(`(the child first taps ${s === 'blue' ? 'a blue bun: it shakes' : "an empty place of the first tray"}, and a short line is heard once, not shown: "${shown(line)}")`);
          heard.push(line);
        }
      }
      if (key === 'tapToFill') {
        placed = gap(on);
        const f = child.fill ?? gap(FIRST);
        film.push(f >= gap(FIRST) ? `(the child taps ${f} pink buns, one after another, until the first tray is full)` : `(the child taps ${f} pink bun${f === 1 ? '' : 's'}, then waits, and then taps "Show me", which moves the rest over until the first tray is full)`);
        return Promise.resolve(f);
      }
      if (key === 'stopMove') {
        const room = gap(on), taps = child.own?.shift() ?? room, m = Math.min(taps, room);
        if (m) moved = true;
        placed = m;
        film.push(m ? `(while the keys were up, the child tapped ${m} pink bun${m === 1 ? '' : 's'} over: the first tray has ${on[0] + m} buns${m >= room ? ', and is full' : ''})` : '(while the keys were up, the child moved no bun)');
        if (taps > room) {
          film.push(`(then the child taps one more pink bun: the first tray is full, so it shakes${fullHeard ? '' : `, and a short line is heard once, not shown: "${shown(BRIDGE_SLIPS.move!.full!)}"`})`);
          if (!fullHeard) heard.push(BRIDGE_SLIPS.move!.full!);
          fullHeard = true;
        }
        return m;
      }
      if (key === 'tapGap') {
        const how = child.taps?.shift() ?? 'gap';
        film.push(`(the child ${how === 'gap' ? "taps the first tray's empty place" : how === 'bun' ? 'taps a pink bun still on the second tray' : how === 'missed' ? 'taps a blue bun' : 'waits, and then taps "Show me"'})`);
        return Promise.resolve(how);
      }
      return Promise.resolve();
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
      if (job === 'tapToFill' && (child.fill ?? gap(FIRST)) < gap(FIRST)) showMe();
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
const play = async (c: Child) => { const p = pretend(c); const notes = await BRIDGE_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await BRIDGE_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.bridge.${k}`;
const text = (k: string) => BEAT_LINES.find(l => l.id === id(k))!.text;
/** the pictures of a line said with pictures: the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string, from = 0) => { const at = log.indexOf(`say ${id(k)}`, from); let end = at + 1; while (end < log.length && (log[end].startsWith('show ') || / thinks /.test(log[end]))) end++; return log.slice(at + 1, end); };
/** the working on full trays as the log has it: the buns that moved, the full tray and its 10, the other tray and its number, both */
const worked = (t: readonly [number, number]) => ['show light("moved")', 'show light("first")', `show known("a",${TEN})`, 'show light("second")', `show known("b",${rest(t)})`, 'show light("ab")'];
/** what is on the trays at a point of the run, as the log has it: what the rings are on, which trays' numbers
 *  stand, and whether a raisin is on the table */
function stateAt(log: string[], end: number) {
  let lit: string | null = null, raisins = false, pins: string[] = [];
  for (const raw of log.slice(0, end)) {
    const l = raw.replace(/^show /, ''), light = l.match(/^light\((.*)\)$/), known = l.match(/^known\("(a|b)",(\d+)\)$/);
    if (l.startsWith('trays(')) { lit = null; pins = []; raisins = false; }
    else if (light) lit = JSON.parse(light[1]);
    else if (known) pins = [...pins.filter(p => p[0] !== known[1]), `${known[1]}${known[2]}`];
    else if (l.startsWith('moveOver(') || l === 'tapToFill()') { lit = null; pins = []; }
    else if (/^(top|dress)\(/.test(l)) { lit = null; raisins ||= !/^(top|dress)\(0[,)]/.test(l); }
    else if (l === 'topOff()') { lit = null; raisins = false; }
    else if (l === 'showLeft()') lit = 'left';
    else if (l === 'tapGap()') lit = null;
    else if (l.startsWith('writeSum(')) pins = [];
  }
  return { lit, pins: pins.sort(), raisins };
}

describe('make ten first, in numbers', () => {
  it("each friend's number is too many, and the child's trays each have their own answer", () => {
    expect([total(FIRST), movedAdded(FIRST)]).toEqual([12, 13]);
    expect([oneMoved(BUDDY), total(BUDDY)]).toEqual([16, 15]);
    expect([movedAdded(PAL), total(PAL)]).toEqual([14, 11]);
    expect([total(EXTRA), total(NEXT_DAY), total(DEMO)]).toEqual([13, 11, 11]);
    expect([gap(DEMO), gap(FIRST), gap(PAL), gap(EXTRA), gap(NEXT_DAY)]).toEqual([2, 3, 4, 2, 3]);
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes straight through, and still sees the working, the raisins lifted first', async () => {
    const { notes, said, log } = await play({ nums: [12], picks: ['one'] });
    expect(notes).toEqual({ first: 12 });
    expect(said).toContain(id('right'));
    expect(said).not.toContain(id('alone'));
    expect(said).toContain(id('sum.75'));
    expect(said.at(-1)).toBe(id('off'));
    expect(after(log, 'p12.show')).toEqual(['show topOff()', ...worked(FIRST)]);
    expect(log[log.indexOf(`say ${id('p12.show')}`) + 8]).toBe('go Next');
  });
  it('the move is shown once, its purpose said before it, with the empty places lit, and two buns move as it is said; then the full tray and the other tray are named', async () => {
    const { log, film } = await play({ nums: [12] });
    expect(after(log, 'intro')).toEqual(['show trays(8,3)', 'show dress(1)', 'show light("ab")']);
    expect(after(log, 'demo')).toEqual(['show light(null)', 'show topOff()', 'show known("a",8)', 'show known("b",3)', 'show light("gap")', 'show moveOver(2)']);
    // (rule 54: "A full tray is 10, and adding to 10 is easy" comes before the buns move)
    expect(text('demo').indexOf('adding to 10 is easy')).toBeLessThan(text('demo').indexOf('move over'));
    // (the two buns cross as "two pink buns move over" is said, each in 1.2 s, ending with the words)
    expect(film.find(l => l.includes('2 pink buns lift'))).toMatch(/taking 2\.1 s/);
    expect(after(log, 'demo.full')).toEqual(['show light("first")', 'show known("a",10)', 'show light("second")', `show known("b",${rest(DEMO)})`, 'show light("ab")']);
  });
  it("on the first trays the move is named, but not how many buns, and no ring lights the empty places: the taps fill the tray, and the question opens with nothing lit and no number on the table", async () => {
    const { log, said } = await play({ nums: [12] });
    expect(after(log, 'turn')).toEqual(['show trays(7,5)', 'show known("a",7)', 'show known("b",5)']);
    expect(text('turn')).not.toMatch(/\b3\b|three/i);
    const turn = log.indexOf(`say ${id('turn')}`);
    expect(log.slice(turn + 4, turn + 6)).toEqual(['hands', 'tapToFill()']);
    expect(log.slice(turn, log.indexOf('tapToFill()'))).not.toContain('show light("gap")');
    expect(said[said.indexOf(id('turn')) + 1]).toBe(id('how'));
    expect(stateAt(log, log.findIndex(l => l.startsWith('num ')))).toEqual({ lit: null, pins: [], raisins: false });
  });
  it('the ending credits the child with filling a tray only when a bun was moved by their own tap', async () => {
    const all = await play({ nums: [12] }), one = await play({ nums: [12], fill: 1 }), none = await play({ nums: [12], fill: 0 });
    expect([all.said.at(-1), one.said.at(-1), none.said.at(-1)]).toEqual(['off', 'off', 'off.shown'].map(id));
    expect(text('off')).toMatch(/^You filled/);
    expect(text('off.shown')).not.toMatch(/\byou\b/i);
    expect(after(none.log, 'off.shown')).toEqual(['show light(null)', `show dress(${total(FIRST)})`]);
    // (a child who pressed "Show me" on the first trays but moved buns on their own trays is credited)
    expect((await play({ nums: [11, 13], fill: 0, own: [1] })).said.at(-1)).toBe(id('off'));
    expect((await play({ nums: [11, 13], fill: 0, own: [0] })).said.at(-1)).toBe(id('off.shown'));
  });
  it('every number is acted out, even a silly one, and zero gets its own words', async () => {
    expect((await play({ nums: [9999, 9999, 9999] })).log).toContain('top(9999)');
    const zero = await play({ nums: [0, 13] });
    expect(zero.log).toContain('top(0)');
    expect(zero.said).toContain(id('try.zero'));
    expect(zero.said).toContain(id('zero'));
    expect(zero.said).not.toContain(id('few'));
  });
  it('a wrong number is worked through together and not asked again; too few and too many each hear what it showed, after the try', async () => {
    const few = await play({ nums: [11, 13] }), over = await play({ nums: [20, 13] }), fourteen = await play({ nums: [14, 13] });
    expect(few.said).toContain(id('few'));
    expect(over.said).toContain(id('over'));
    // (14 is not the buddy's mistake: no number typed on a tray the child's taps filled is; it is a plain too-many)
    expect(fourteen.said.slice(fourteen.said.indexOf(id('how')) + 1, fourteen.said.indexOf(id('p12.show')))).toEqual(['try.you', 'over'].map(id));
    for (const p of [few, over, fourteen]) {
      const tried = p.log.indexOf(`say ${id('try.you')}`), at = p.log.indexOf(`say ${id('p12.show')}`);
      // the try is laid in its line and its red ring comes in the next line, never in the same one
      expect(p.log[tried + 1]).toMatch(TRY);
      expect(p.log.slice(tried, at).filter(l => l === 'show showLeft()')).toHaveLength(1);
      expect(p.log[at - 2]).toBe('show showLeft()');
      expect(after(p.log, 'p12.show')).toEqual(['show topOff()', ...worked(FIRST)]);
      expect(p.log[at + 8]).toBe('go Next');
      expect(p.said).toContain(id('try.buddy'));
      expect(p.said).toContain(id('try.pal'));
    }
    // (15, every pink bun added to the 10: why the buns that moved are not added again, lit as it is said, then the working)
    const fifteen = await play({ nums: [15, 13] });
    expect(fifteen.said.slice(fifteen.said.indexOf(id('how')) + 1, fifteen.said.indexOf(id('p12.show')) + 1)).toEqual(['try.you', 'over', 'fifteen.why', 'p12.show'].map(id));
    expect(after(fifteen.log, 'fifteen.why')).toEqual(['show topOff()', 'show light("moved")', 'show light("first")', 'show known("a",10)']);
    for (const p of [few, over, fourteen]) expect(p.said).not.toContain(id('fifteen.why'));
  });
  it('a child who says 10 on the full first tray hears that the full tray is right and the other tray must be added; 10 where no tray is full is too few like any other', async () => {
    const ten = await play({ nums: [10, 13] });
    const at = ten.said.indexOf(id('ten'));
    expect(ten.said.slice(at - 1, at + 2)).toEqual(['try.you', 'ten', 'p12.show'].map(id));
    expect(after(ten.log, 'ten')).toEqual(['show light("first")', 'show showLeft()']);
    // (on the child's own trays, 10 is "ten" only when their taps have filled the first tray)
    expect((await play({ nums: [11, 10, 13], own: [2, 2] })).said).toContain(id('ten'));
    const part = await play({ nums: [11, 10, 13], own: [1, 2] });
    expect(part.said.slice(part.said.indexOf(id('alone')))).toEqual(expect.arrayContaining([id('few')]));
    expect(part.said).not.toContain(id('ten'));
    expect((await nextDay({ nums: [10], own: [0] })).said).toEqual(['check', 'how', 'try.you', 'few', 'p11.show'].map(id));
    expect((await nextDay({ nums: [10], own: [3] })).said).toEqual(['check', 'how', 'try.you', 'ten', 'p11.show'].map(id));
  });
  it("a child who says 13, Sprout Bunny's answer, has it tried once for both, hears her whole reason and the working, gets no Sprout Bunny trays, and still gets the buddy's", async () => {
    const { log, said } = await play({ nums: [13, 13] });
    const tried = log.indexOf(`say ${id('try.palboth')}`);
    expect(log.slice(tried + 1, tried + 5)).toEqual(['pal thinks 10 + 3 = 13', 'show light("moved")', 'show light(null)', 'top(13)']);
    // (rule 44: after her reason, only the end of the working: the other tray, and 10 and 2)
    expect(said.slice(said.indexOf(id('try.palboth')), said.indexOf(id('try.palboth')) + 4)).toEqual(['try.palboth', 'over', 'palboth.why', 'p12.short'].map(id));
    expect(after(log, 'palboth.why')).toEqual(['show topOff()', 'show light("moved")', 'show light("first")', 'show known("a",10)', 'show light("second")', `show known("b",${rest(FIRST)})`]);
    expect(after(log, 'p12.short')).toEqual(['show light("second")', `show known("b",${rest(FIRST)})`, 'show light("ab")']);
    expect(log[log.indexOf(`say ${id('p12.short')}`) + 4]).toBe('go Next');
    expect(said).not.toContain(id('p12.show'));
    for (const k of ['try.pal', 'pal.over', 'pal.ask']) expect(said, k).not.toContain(id(k));
    expect(said).toContain(id('try.buddy'));
    expect(said).toContain(id('alone'));
    // (13 is right on the child's own trays, and there it is tried plainly)
    expect(said.slice(said.indexOf(id('alone')))).not.toContain(id('try.palboth'));
  });
  it("the buddy moves one bun over and his 16 is really tried: one raisin has no bun; the raisins go before the child taps, nothing is lit, and the empty place is never lit before the tap", async () => {
    const { log, said } = await play({ nums: [12] });
    expect(after(log, 'try.buddy')).toEqual(['show trays(8,7)', 'show known("a",8)', 'show known("b",7)', 'show moveOver()', 'buddy thinks 10 + 6 = 16']);
    const tried = log.indexOf(`say ${id('try.buddy')}`) + 6;
    expect(log.slice(tried, tried + 4)).toEqual(['top(16)', 'with pictures', `say ${id('buddy.over')}`, 'show showLeft()']);
    expect(said.indexOf(id('buddy.ask'))).toBe(said.indexOf(id('buddy.over')) + 1);
    expect(after(log, 'buddy.ask')).toEqual(['show topOff()']);
    const at = log.indexOf(`say ${id('buddy.ask')}`) + 2;
    expect(log.slice(at, at + 2)).toEqual(['hands', 'tapGap()']);
    expect(stateAt(log, at)).toEqual({ lit: null, pins: [], raisins: false });
    expect(log.slice(log.indexOf(`say ${id('try.buddy')}`), at)).not.toContain('show light("gap")');
  });
  it('the tap has two right answers and can be wrong: a first wrong tap gets a hint and a second go; a second, or Show me, gets the place shown; each way one more bun moves', async () => {
    const run = async (taps: Gap[]) => { const p = await play({ nums: [12], taps }); return { ...p, part: p.said.slice(p.said.indexOf(id('buddy.ask')) + 1, p.said.indexOf(id('buddy.two'))), taps: p.log.filter(l => l === 'tapGap()').length }; };
    const nine = `show known("a",${BUDDY[0] + 1})`;
    const cases: [Gap[], string[], string[]][] = [
      [['gap'], ['buddy.found'], [nine]],
      [['bun'], ['buddy.bun'], ['show light("gap")', nine]],
      [['missed', 'gap'], ['gap.hint', 'buddy.found'], [nine]],
      [['missed', 'bun'], ['gap.hint', 'buddy.bun'], ['show light("gap")', nine]],
      [['missed', 'missed'], ['gap.hint', 'buddy.look'], ['show light("gap")', nine]],
      [['shown'], ['buddy.look'], ['show light("gap")', nine]],
    ];
    for (const [taps, part, pics] of cases) {
      const p = await run([...taps]);
      expect([p.part, p.taps], taps.join()).toEqual([part.map(id), taps.length]);
      expect(after(p.log, part.at(-1)!), taps.join()).toEqual(pics);
      expect(after(p.log, 'buddy.two')).toEqual(['show light("a")', 'show moveOver()', 'show light("ab")', 'show known("a",10)', `show known("b",${rest(BUDDY)})`]);
      expect(p.log[p.log.indexOf(`say ${id('buddy.two')}`) + 6]).toBe('go Next');
    }
    // (the hint is heard with nothing new on the table, then the hands again)
    const second = await run(['missed', 'gap']), hint = second.log.indexOf(`say ${id('gap.hint')}`);
    expect(second.log.slice(hint - 2, hint + 3)).toEqual(['hands', 'tapGap()', `say ${id('gap.hint')}`, 'hands', 'tapGap()']);
  });
  it("Sprout Bunny fills the tray and her 14 is really tried: three raisins have no bun; the raisins go, the buns that moved are lit as her idea is named, and the child picks 1 or 4 with nothing lit; either way the reason is lit as it is said", async () => {
    for (const pick of ['one', 'four'] as const) {
      const { log, said } = await play({ nums: [12], picks: [pick] });
      expect(after(log, 'try.pal')).toEqual(['show trays(6,5)', 'show known("a",6)', 'show known("b",5)', 'show moveOver(4)', 'pal thinks 10 + 4 = 14', 'show light("moved")', 'show light(null)']);
      const tried = log.indexOf(`say ${id('try.pal')}`) + 8;
      expect(log.slice(tried, tried + 4)).toEqual(['top(14)', 'with pictures', `say ${id('pal.over')}`, 'show showLeft()']);
      expect(after(log, 'pal.ask')).toEqual(['show topOff()', 'show light("moved")', 'show light(null)']);
      const asked = log.indexOf(`pick ${pick}`);
      expect(log[asked - 4]).toBe(`say ${id('pal.ask')}`);
      expect(stateAt(log, asked)).toEqual({ lit: null, pins: [], raisins: false });
      const tail = ['show light("first")', 'show known("a",10)', 'show light("second")', ...(pick === 'one' ? [`show known("b",${rest(PAL)})`] : [`show known("b",${rest(PAL)})`]), 'show light("ab")'];
      expect(after(log, `pal.${pick}`)).toEqual(['show light("moved")', ...tail]);
      expect(log[log.indexOf(`say ${id(`pal.${pick}`)}`) + after(log, `pal.${pick}`).length + 1]).toBe('go Next');
      expect(said).toContain(id(`pal.${pick}`));
    }
    expect(text('pal.ask')).toMatch(/How many buns should Sprout Bunny add to the 10\?$/);
    expect((await play({ nums: [12] })).film).toContain('(asked "How many to add to the 10?", with the buttons "1" and "4": the child picks "1")');
  });
  it("a child who was not right at first gets trays of their own, told they can move pink buns as before but not how many: the keys are up at once while the trays take taps, nothing is lit, and the 10 comes only in the working; one who was right does not", async () => {
    for (const n of [13, 11, 10, 0, 20]) {
      const wrong = await play({ nums: [n, 13] });
      const at = wrong.log.indexOf(`say ${id('alone')}`);
      expect(wrong.log.slice(at + 1, at + 6), String(n)).toEqual(['show trays(8,5)', 'show known("a",8)', 'show known("b",5)', 'freeMove()', 'num 13']);
      expect(wrong.log[at + 6]).toBe('stopMove()');
      expect(stateAt(wrong.log, at + 5)).toEqual({ lit: null, pins: ['a8', 'b5'], raisins: false });
      expect(wrong.said.slice(-6)).toEqual(['alone', 'try.you', 'alone.right', 'alone.why', 'sum.85', 'off'].map(id));
      // ("Two pink buns fill the first tray": those that moved hop, and any still needed move in)
      expect(after(wrong.log, 'alone.why')).toEqual(['show topOff()', 'show light("moved")', `show moveOver(${gap(EXTRA)})`, 'show light("first")', 'show known("a",10)', 'show light("second")', `show known("b",${rest(EXTRA)})`, 'show light("ab")']);
      expect(wrong.log[wrong.log.indexOf(`say ${id('alone.why')}`) + 9]).toBe('go Next');
    }
    expect((await play({ nums: [12] })).said).not.toContain(id('alone'));
    // (rule 47: how many to move is not said, nor that the tray is to be full, and no hand, pill or light comes with it)
    expect(text('alone')).toContain('You can move pink buns, like before, to make them easy to add.');
    expect(text('alone')).not.toMatch(/\b(tap|fill|full|ten|two)\b/i);
    expect(text('alone').match(/\d+/g)).toEqual([String(EXTRA[0]), String(EXTRA[1])]);
  });
  it("on their own trays, being right is credited as making the trays easy to add only when the child's taps filled the tray; otherwise the child found the number on their own", async () => {
    const said = async (own: number) => (await play({ nums: [11, 13], own: [own] })).said;
    expect(await said(2)).toContain(id('alone.right'));
    expect(await said(2)).not.toContain(id('alone.found'));
    for (const own of [0, 1]) { const s = await said(own); expect(s).toContain(id('alone.found')); expect(s).not.toContain(id('alone.right')); expect(s).not.toContain(id('right')); }
    expect(text('alone.found')).not.toMatch(/easy/);
  });
  it('a pink bun tapped when the first tray is full shakes, and the first time a short line says the tray is full and holds 10', async () => {
    const p = await play({ nums: [11, 13], own: [3] });
    expect(p.heard).toContain(id('slip.full'));
    expect(p.said).not.toContain(id('slip.full'));
    expect(p.said.slice(p.said.indexOf(id('alone')))).toEqual(['alone', 'try.you', 'alone.right', 'alone.why', 'sum.85', 'off'].map(id));
    expect(p.film).toContain(`(then the child taps one more pink bun: the first tray is full, so it shakes, and a short line is heard once, not shown: "${text('slip.full')}")`);
  });
  it('a wrong first answer on their own trays gets one more go, the raisins and red rings lifted as the keys come back up, with the trays still taking taps; a child who moved no bun hears first that a full tray is easy to add to; right then hears that the raisins are exactly right, wrong goes to the working', async () => {
    const again = await play({ nums: [11, 11, 13], own: [1, 2] });
    const from = again.log.indexOf(`say ${id('alone')}`), tail = again.log.slice(from);
    expect(tail.filter(l => l === 'freeMove()' || l === 'stopMove()' || l.startsWith('num '))).toEqual(['freeMove()', 'num 11', 'stopMove()', 'freeMove()', 'num 13', 'stopMove()']);
    expect(again.said.slice(again.said.indexOf(id('alone')))).toEqual(['alone', 'try.you', 'few', 'try.you', 'alone.then', 'alone.why', 'sum.85', 'off'].map(id));
    // (the first try's raisins and its red rings lift as the keys come back up, and the second try lays its own)
    const keys = again.log.lastIndexOf('freeMove()');
    expect(again.log.slice(keys - 2, keys + 1)).toEqual(['show showLeft()', 'topOff()', 'freeMove()']);
    const second = again.log.lastIndexOf(`say ${id('try.you')}`);
    expect(again.log[second + 1]).toBe('top(13)');
    expect(text('alone.then')).toMatch(/^Your 13 raisins are exactly right/);
    // (no bun moved: the hint, before the raisins lift and the keys come back up)
    for (const [nums, own, then] of [[[11, 10, 13], [0, 2], 'alone.then'], [[11, 11, 14], [0, 0], 'over']] as const) {
      const p = await play({ nums: [...nums], own: [...own] });
      expect(p.said.slice(p.said.indexOf(id('alone')))).toEqual(['alone', 'try.you', 'few', 'alone.hint', 'try.you', then, 'alone.why', 'sum.85', 'off'].map(id));
      const hint = p.log.indexOf(`say ${id('alone.hint')}`);
      expect(p.log.slice(hint, hint + 3)).toEqual([`say ${id('alone.hint')}`, 'topOff()', 'freeMove()']);
    }
    expect(again.said).not.toContain(id('alone.hint'));
    const wrong = await play({ nums: [11, 11, 14] });
    expect(wrong.said.slice(wrong.said.indexOf(id('alone')))).toEqual(['alone', 'try.you', 'few', 'try.you', 'over', 'alone.why', 'sum.85', 'off'].map(id));
    expect((await play({ nums: [11, 13] })).log.filter(l => l === 'freeMove()')).toHaveLength(1);
  });
  it("the sum is written last on the child's own last trays (a child who was right gets their 7 and 5 back, and three buns move as the 5 is broken), row by row as it is said, the answer last of all; it waits for the child; then every bun gets its raisin", async () => {
    const right = await play({ nums: [12] }), wrong = await play({ nums: [11, 13] });
    const w = (a: number, b: number, k: number) => `show writeSum(${a},${b},["${a} + ${TEN - a} + ${a + b - TEN}","${TEN} + ${a + b - TEN}"],${k})`;
    expect(after(right.log, 'sum.75')).toEqual(['show trays(7,5)', w(7, 5, 1), 'show light("ab")', w(7, 5, 2), 'show moveOver(3)', w(7, 5, 3), 'show light("first")', w(7, 5, 4), 'show light("ab")']);
    expect(after(wrong.log, 'sum.85')).toEqual([w(8, 5, 1), 'show light("ab")', w(8, 5, 2), 'show light("b")', w(8, 5, 3), 'show light("first")', w(8, 5, 4), 'show light("ab")']);
    for (const [p, n] of [[right, total(FIRST)], [wrong, total(EXTRA)]] as const) {
      const sum = p.log.findIndex(l => l.startsWith('show writeSum('));
      expect(p.log.slice(sum).filter(l => l.startsWith('go '))).toHaveLength(1);
      expect(p.log.slice(sum).some(l => l.startsWith('num ') || l === 'hands')).toBe(false);
      expect(after(p.log, 'off')).toEqual(['show light(null)', `show dress(${n})`]);
      // (the raisins were lifted before the sum, so the ending's find every bun bare)
      expect(stateAt(p.log, sum).raisins).toBe(false);
    }
  });
  it('the next day is asked cold: the trays come with their numbers and no move, and take taps while the keys are up, as the child\'s own trays do; the working moves any bun still needed after, right or wrong', async () => {
    for (const own of [0, 1, 3]) for (const n of [11, 10, 12, 0]) {
      const p = await nextDay({ nums: [n], own: [own] });
      expect(after(p.log, 'check')).toEqual(['show trays(7,4)', 'show known("a",7)', 'show known("b",4)']);
      const ask = p.log.findIndex(l => l.startsWith('num '));
      expect(p.log.slice(ask - 2, ask + 2)).toEqual(['freeMove()', `say ${id('how')}`, `num ${n}`, 'stopMove()']);
      expect(p.log.slice(0, ask).some(l => /moveOver|tapToFill|light/.test(l))).toBe(false);
      expect(stateAt(p.log, ask)).toEqual({ lit: null, pins: ['a7', 'b4'], raisins: false });
      expect(p.log).toContain(`top(${n})`);
      expect(p.said).toContain(id(n === 11 ? 'right' : n === 10 ? (own === 3 ? 'ten' : 'few') : n === 12 ? 'over' : 'zero'));
      for (const k of ['try.palboth', 'alone.right', 'alone.found', 'alone.then', 'alone.hint', 'fifteen.why']) expect(p.said).not.toContain(id(k));
      // ("Three pink buns fill the first tray": those the child moved hop, and any still needed move in)
      expect(after(p.log, 'p11.show')).toEqual(['show topOff()', 'show light("moved")', `show moveOver(${gap(NEXT_DAY)})`, 'show light("first")', 'show known("a",10)', 'show light("second")', `show known("b",${rest(NEXT_DAY)})`, 'show light("ab")']);
      expect(p.log.filter(l => l === 'hands')).toEqual([]);
      expect(p.log.slice(-2)).toEqual(['go Next', 'clear()']);
    }
    expect(BRIDGE_LESSON.card({ first: 13 })[0]).toBe('Your first answer: 13 buns for 7 blue and 5 pink');
    expect(BRIDGE_LESSON.card({ first: 13 })[1]).toContain('still on the other tray');
  });
});

describe('a tap that goes wrong while the child moves pink buns over', () => {
  it('has a short kind line for each way: a blue bun, an empty place, and a pink bun when the first tray is full', () => {
    expect(slipIds(BRIDGE_SLIPS)).toEqual(['slip.blue', 'slip.place', 'slip.full'].map(id));
    expect(BEAT_LINES.find(l => l.id === BRIDGE_SLIPS.move?.blue)?.text).toMatch(/^The blue buns stay on the first tray/);
    expect(BEAT_LINES.find(l => l.id === BRIDGE_SLIPS.move?.place)?.text).toMatch(/^That place is waiting for a bun/);
    expect(BEAT_LINES.find(l => l.id === BRIDGE_SLIPS.move?.full)?.text).toBe('The first tray is full. It holds 10.');
  });
  it('is told why once in a lesson, and after that only the shake', () => {
    const heard: string[] = [], once = new OnceEach(x => heard.push(x));
    for (let i = 0; i < 3; i++) for (const x of slipIds(BRIDGE_SLIPS)) once.say(x);
    expect(heard).toEqual(slipIds(BRIDGE_SLIPS));
  });
  it('the trays point no hand on the child\'s own trays or at what the buddy missed, end the free taps only when told, and change the table for several buns before the first slides', () => {
    const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    const kit = src('../../three/frameKit.ts');
    for (const l of kit.split('\n').filter(x => /this\.slips\.move/.test(x))) expect(l).toContain('this.once.say(');
    expect(src('./bridgeLesson.ts')).toContain('slips: BRIDGE_SLIPS');
    expect(kit).toContain("if (this.job?.kind === 'own' || this.job?.kind === 'gap') return null;");
    // (a full first tray refuses another bun, and only the 'moves' job ends when it is full)
    expect(kit).toContain("if (last && j.kind === 'moves') j.done();");
    expect(kit).toContain('bSfx.tick(0); this.once.say(this.slips.move?.full); return true;');
    // (several buns: each one's place is taken before any slides, the later ones only lifting later)
    const some = kit.slice(kit.indexOf('private moveSome('), kit.indexOf('async moveOver('));
    expect(some).toContain('ps.forEach((p, i) => this.moveOne(p, slide, i * gap, i < ps.length - 1));');
    // (a raisin sits no higher than a marshmallow, so it stays in the box the friends keep clear of)
    expect(kit).toContain('this.raisin ? new THREE.SphereGeometry(c * 0.16, 18, 12).scale(1, 0.5, 1)');
    expect(kit).toContain("((this.cherry || this.candle) && m.geometry === this.geo.topper)");
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  const kids: Record<string, Child> = {
    'right every time': { nums: [12], picks: ['one'] },
    'wrong every time': { nums: [15, 10, 14], picks: ['four'], taps: ['missed', 'missed'], slips: ['blue', 'place'], own: [0, 1] },
    "giving Sprout Bunny's 13": { nums: [13, 13], own: [3] },
    'saying 10 on the first trays': { nums: [10, 13] },
    'too few (9)': { nums: [9, 13], taps: ['bun'] },
    'sure there are zero': { nums: [0, 0, 0], taps: ['shown'], fill: 0, own: [0, 0] },
    'typing a silly number': { nums: [9999, 9999, 9999] },
    'right at first, then wrong about the tray and the buns': { nums: [12], picks: ['four'], taps: ['missed', 'missed'] },
    'wrong at first, then right alone': { nums: [11, 13] },
    'wrong at first, then right alone without moving a bun': { nums: [11, 13], own: [0] },
    'wrong at first, then right the second time alone': { nums: [11, 12, 13], own: [1, 2], taps: ['missed', 'bun'] },
    'asking to be shown each time': { nums: [11, 11, 11], taps: ['shown'], fill: 0, own: [0, 0] },
    'right, with "Show me" filling the tray': { nums: [12], picks: ['one'], fill: 0 },
  };
  const again = (c: Child): Child => ({ ...c, nums: [...c.nums], picks: c.picks && [...c.picks], taps: c.taps && [...c.taps], own: c.own && [...c.own] });
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    const { log } = await play(again(kid));
    expect(scriptProblems({ steps: stepsOf(log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [11, 10, 0, 12, 13, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (line: string) => BEAT_LINES.find(l => l.id === line)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const [name, kid] of Object.entries(kids)) expect(stillStretches(stepsOf((await play(again(kid))).log), words), name).toEqual([]);
    for (const n of [11, 10, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    // every call that moves something on the table (not the child's own taps, not a light or a number)
    const move = /^(show )?(trays|moveOver|top|dress|topOff|showLeft|clear)\(/;
    /** the line a move is made in (the line said with pictures that it follows), or null when it is made in silence */
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const silent = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. the questions "How many buns?" (on the first trays, on the child's own trays and once more there after a
    //    wrong answer, and the next day) and "How many buns go with the 10?": every question waits;
    // 2. the child's taps that fill the first tray, and the taps on the child's own trays while the keys are up:
    //    jobs for the hands, nothing moving until the child taps;
    // 3. "Tap what your buddy missed", then the child's tap, and the hint before a second tap: a question and a
    //    job for the hands;
    // 4. each real try stands a moment between the line that lays it and the line that marks what it showed;
    // 5. zero: nothing is coming, so nothing moves under "Zero means none, so no raisins are fetched at all";
    // 6. the next day's trays leave after the last line, with nothing left to say over them;
    // 7. on the child's own trays, after a wrong first answer, the first try's raisins and red rings lift as the
    //    keys come back up, so the second answer is not read off the first one's marks.
    // None of the first five is a move made by the world outside a line, so in the lesson the only move that
    // stands alone is the seventh, just before the keys come back up:
    for (const kid of Object.values(kids)) {
      const { log } = await play(again(kid));
      expect(silent(log).filter(l => l !== 'topOff()')).toEqual([]);
      log.forEach((l, i) => { if (l === 'topOff()' && lineOf(log, i) == null) expect(log[i + 1]).toBe('freeMove()'); });
    }
    expect(silent((await nextDay({ nums: [11] })).log)).toEqual(['clear()']);
    // each move is in the line that names it
    const wrong = await play({ nums: [11, 14, 14], picks: ['four'] });
    const where = (l: string, from = 0) => lineOf(wrong.log, wrong.log.indexOf(l, from));
    expect(where('show trays(8,3)')).toBe(id('intro'));
    expect(where('show dress(1)')).toBe(id('intro'));
    expect(where('show moveOver(2)')).toBe(id('demo'));
    expect(where('show trays(7,5)')).toBe(id('turn'));
    expect(where('top(11)')).toBe(id('try.you'));
    expect(where('show moveOver()', wrong.log.indexOf(`say ${id('try.buddy')}`))).toBe(id('try.buddy'));
    expect(where('top(16)')).toBe(id('try.buddy'));
    expect(where('show moveOver()', wrong.log.indexOf(`say ${id('buddy.two')}`))).toBe(id('buddy.two'));
    expect(where('show moveOver(4)')).toBe(id('try.pal'));
    expect(where('top(14)')).toBe(id('try.pal'));
    expect(where('show trays(8,5)')).toBe(id('alone'));
    expect(where('show moveOver(2)', wrong.log.indexOf(`say ${id('alone.why')}`))).toBe(id('alone.why'));
    expect(where('show dress(13)')).toBe(id('off'));
    const day = await nextDay({ nums: [11] });
    expect(lineOf(day.log, day.log.indexOf(`show moveOver(${gap(NEXT_DAY)})`))).toBe(id('p11.show'));
    // a real try made inside its line is still a try: said whose it is, acted out, and what it showed said after
    const steps = stepsOf(wrong.log).filter(x => x.k !== 'show');
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('top(11)')).toEqual([`say ${id('try.you')}`, `say ${id('few')}`]);
    expect(around('top(16)')).toEqual([`say ${id('try.buddy')}`, `say ${id('buddy.over')}`]);
    expect(around('top(14)')).toEqual([`say ${id('try.pal')}`, `say ${id('pal.over')}`]);
  });
  it('nothing said, lit or numbered before a question gives its answer away', async () => {
    const { log } = await play({ nums: [11, 14, 14] });
    const line = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    const says = (from: number, to: number) => log.slice(from, to).filter(l => l.startsWith('say ')).map(line);
    const turn = log.indexOf(`say ${id('turn')}`), ask = log.findIndex(l => l.startsWith('num '));
    for (const l of says(turn, ask)) expect(l).not.toMatch(/\b(10|12)\b/);
    const extra = log.indexOf(`say ${id('alone')}`), asked = log.findIndex((l, i) => i > extra && l.startsWith('num '));
    for (const l of says(extra, asked)) expect(l).not.toMatch(/\b(10|13)\b/);
    const day = (await nextDay({ nums: [11] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b(10|11)\b/);
    // Sprout Bunny's question names her 4 and not the 1 that is its answer
    expect(text('pal.ask')).not.toMatch(/\b1\b|\bone\b/i);
    // the find-it tap and the pick open with no raisin and no ring on the trays
    for (const kid of Object.values(kids)) {
      const p = await play(again(kid));
      p.log.forEach((l, i) => { if (l !== 'tapGap()' && !l.startsWith('pick ')) return; const st = stateAt(p.log, i); expect([st.raisins, st.lit]).toEqual([false, null]); });
    }
  });
  it('every child has at least two jobs for the hands: filling the first tray, and finding what the buddy missed', async () => {
    for (const [name, kid] of Object.entries(kids)) {
      const { log } = await play(again(kid));
      expect(log.filter(l => l === 'tapToFill()').length, name).toBe(1);
      expect(log.filter(l => l === 'tapGap()').length, name).toBeGreaterThanOrEqual(1);
    }
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.bridge.')))).toEqual([]);
  });
  const spoken = (line: string) => wordsOf(BEAT_LINES.find(l => l.id === line)?.said ?? '').split(/\s+/).length;
  const talk = (lines: string[]) => { const n = lines.reduce((sum, line) => sum + spoken(line), 0); return { n, s: Math.round(lines.length * 0.3 + n / 2.6) }; };
  it('the child who is right every time is through in 210 s by estimate, with 25 s for the waits, in 400 spoken words at most', async () => {
    const { said } = await play(again(kids['right every time']));
    const { n, s } = talk(said);
    console.log(`right every time: ${n} spoken words, about ${s} s of talking at 2.6 words a second`);
    expect(s + 25).toBeLessThanOrEqual(210);
    expect(n).toBeLessThanOrEqual(400);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.bridge.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (taps three pink buns over; says 12 for 7 blue and 5 pink; taps the empty place; picks "1")', kids['right every time']],
      ['A CHILD WHO IS RIGHT, BUT WAITS FOR "SHOW ME" TO FILL THE TRAY (says 12; taps the empty place; picks "1")', kids['right, with "Show me" filling the tray']],
      ['A CHILD WHO IS WRONG EVERY TIME (taps a blue bun, then an empty place, then pink buns; says 15; taps a blue bun twice for the buddy; picks "4"; on their own trays moves no bun and says 10, then moves one and says 14)', kids['wrong every time']],
      ["A CHILD WHO SAYS 13, AS SPROUT BUNNY WOULD (so there are no Sprout Bunny trays); ON THEIR OWN TRAYS MOVES TWO BUNS, TAPS A THIRD ON THE FULL TRAY, AND SAYS 13", kids["giving Sprout Bunny's 13"]],
      ['A CHILD WHO SAYS 11, THEN ON THEIR OWN TRAYS MOVES ONE BUN AND SAYS 12, THEN MOVES THE OTHER AND SAYS 13 (and taps a blue bun, then a pink bun, for the buddy)', kids['wrong at first, then right the second time alone']],
      ['A CHILD WHO SAYS 11, THEN ON THEIR OWN TRAYS MOVES NO BUN AND SAYS 13', kids['wrong at first, then right alone without moving a bun']],
      ['A CHILD WHO SAYS 0 EVERY TIME, AND ASKS TO BE SHOWN EACH TIME', kids['sure there are zero']],
    ];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), { n, s } = talk(p.heard);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID: ${n}, about ${s} s of talking at 2.6 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const [n, own, how] of [[11, 3, 'MOVES THREE BUNS'], [10, 0, 'MOVES NO BUN']] as const) {
      const p = await nextDay({ nums: [n], own: [own] });
      parts.push(`THE NEXT DAY, A CHILD WHO ${how} AND SAYS ${n} FOR 7 BLUE BUNS AND 4 PINK`, '', ...p.film, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.bridge.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  const said = (line: string) => BEAT_LINES.find(l => l.id === line)?.said ?? BEAT_LINES.find(l => l.id === line)!.text;
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.bridge.')).map(l => l.id).sort()).toEqual([...BRIDGE_LINES].sort());
    expect(BRIDGE_LINES).toHaveLength(45);
    for (const line of BRIDGE_LINES) expect(LEARN_LINES.some(l => l.id === line), line).toBe(true);
  });
  it('every line the script can say is said by some child; the three for a wrong tap are left to the trays', async () => {
    const heard = new Set<string>();
    const all: Child[] = [{ nums: [12], picks: ['one'] }, { nums: [15, 11, 13], picks: ['four'], taps: ['missed', 'missed'], own: [1, 2] }, { nums: [13, 10, 14], taps: ['bun'], own: [2, 2] },
      { nums: [0, 0, 0], taps: ['missed', 'gap'], fill: 0, own: [0, 0] }, { nums: [20, 13], taps: ['shown'], own: [0] }, { nums: [11, 13] }];
    for (const c of all) for (const line of (await play(c)).said) heard.add(line);
    for (const n of [11, 12]) for (const line of (await nextDay({ nums: [n] })).said) heard.add(line);
    expect(BRIDGE_LINES.filter(line => !heard.has(line))).toEqual([...slipIds(BRIDGE_SLIPS)]);
  });
  it('a line explains in a sentence or three, and never runs on; a feeling tag opens each spoken form and is in no words on screen', () => {
    for (const line of BRIDGE_LINES) {
      expect(wordsOf(said(line)).split(/\s+/).length, line).toBeGreaterThanOrEqual(6);
      expect(wordsOf(said(line)).split(/\s+/).length, line).toBeLessThanOrEqual(40);
      expect(said(line), line).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/[[\]]/);
    }
  });
  it('no ending about learning, and the voice never reads a digit or a blank it should say as a word', () => {
    for (const line of BRIDGE_LINES) { expect(wordsOf(said(line)), line).not.toMatch(/learn|explain|great job|well done|thank you/i); expect(wordsOf(said(line)), line).not.toMatch(/\d|\{/); }
  });
  it('"how" is asked on three trays and the next day: it says nothing of a full tray and has no "now"; a line that fits any number says "not every"; "raisin" never stands beside "reason"; the buns are "still on the other tray"', () => {
    expect(text('how')).not.toMatch(/\bnow\b|full|fill/i);
    expect(text('few')).toContain('not every bun');
    expect(text('over')).toContain('did not all get a bun');
    for (const line of BRIDGE_LINES) {
      const t = BEAT_LINES.find(l => l.id === line)!.text;
      expect(t, line).not.toMatch(/reason/i);
      expect(t, line).not.toMatch(/left on the other tray|buns? (is|are) left\b/);
    }
  });
  it('the numbers in the lines are the numbers on the trays', () => {
    const has = (k: string, ...parts: string[]) => { for (const p of parts) expect(text(k), `${k}: ${p}`).toContain(p); };
    const [d, f, b, p, e, n] = [DEMO, FIRST, BUDDY, PAL, EXTRA, NEXT_DAY];
    has('demo', `${d[0]} blue buns and ${d[1]} pink`, `has ${gap(d)} empty places, so ${gap(d)} pink buns move over`);
    has('demo.full', `${rest(d)} bun is still on the other tray`, `${TEN} and ${rest(d)} make ${total(d)}`);
    has('turn', `${f[0]} blue buns and ${f[1]} pink`);
    has('try.palboth', `said ${movedAdded(f)}`, `the ${gap(f)} that moved`);
    has('palboth.why', `${movedAdded(f)} is one too many`, `The ${gap(f)} buns that moved`);
    has('p12.show', `The ${gap(f)} pink buns that moved`, `${rest(f)} buns are still`, `${TEN} and ${rest(f)} make ${total(f)}`);
    has('try.buddy', `${b[0]} blue buns and ${b[1]} pink`, `${TEN} and ${b[1] - 1} make ${oneMoved(b)}`);
    has('buddy.over', `${oneMoved(b)} is one too many`);
    for (const k of ['buddy.found', 'buddy.bun', 'buddy.look']) has(k, `has ${b[0] + 1}, not ${TEN}`);
    has('fifteen.why', `The ${gap(f)} buns that moved are on the full tray`);
    has('p12.short', `${rest(f)} buns are still on the other tray`, `${TEN} and ${rest(f)} make ${total(f)}`);
    has('buddy.two', `${b[0]} blue buns need ${gap(b)} more to fill the tray, not 1`, `${TEN} and ${rest(b)} make ${total(b)}`);
    has('try.pal', `${p[0]} blue buns and ${p[1]} pink`, `with ${gap(p)} pink buns`, `${TEN} and those ${gap(p)} make ${movedAdded(p)}`);
    has('pal.ask', `added ${gap(p)} to the ${TEN}`);
    has('pal.one', `Yes, ${rest(p)}.`, `The ${gap(p)} that moved`, `${TEN} and the ${rest(p)} that stayed make ${total(p)}`);
    has('pal.four', `${gap(p)} buns moved`, `Only ${rest(p)} bun`, `${TEN} and ${rest(p)} make ${total(p)}`);
    has('alone', `${e[0]} blue buns and ${e[1]} pink`);
    has('alone.why', `${gap(e)} pink buns fill`, `${rest(e)} buns are still`, `${TEN} and ${rest(e)} make ${total(e)}`);
    for (const k of ['alone.found', 'alone.then']) has(k, `Your ${total(e)} raisins are exactly right`);
    has('sum.75', `your ${f[0]} and ${f[1]} again`, `The ${f[1]} is ${gap(f)} and ${rest(f)}`, `${f[0]} and ${gap(f)} make ${TEN}`, `${rest(f)} more make ${total(f)}`);
    has('sum.85', `${e[0]} + ${e[1]}`, `the ${e[1]} is ${gap(e)} and ${rest(e)}`, `${e[0]} and ${gap(e)} make ${TEN}`, `${rest(e)} more make ${total(e)}`);
    has('check', `${n[0]} blue buns and ${n[1]} pink`);
    has('p11.show', `${gap(n)} pink buns fill`, `${rest(n)} bun is still`, `${TEN} and ${rest(n)} make ${total(n)}`);
  });
});
