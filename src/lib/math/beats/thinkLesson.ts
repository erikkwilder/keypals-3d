// Think Addition, grade 1: to take away, think of the adding (1.OA.B.4). 13 take away 5 asks "5 and how many more
// make 13?", and the part added on is the answer; filling the first tray to 10 finds it (5 and 5 make 10, 13 is 10
// and 3, so 3 more, and 5 and 3 make 8). The arithmetic, the parties and the two wrong ideas are in think.ts.
//
// The need: Sprout Bunny bakes for a party. Each bun sits in its own paper case, so the party's number of buns is
// its number of cases, and some blue buns are baked already. Every empty case needs a bun: how many more should
// Sprout Bunny bake? It is shown once (7 and 3 make 10, so 3 fill the first tray; 12 is 10 and 2, so 2 more; 3 and
// 2 make 5). The child answers for 13 with 5 baked: that many pink buns land together in the empty cases, so too
// few leave a case empty and too many leave a bun with no case. Right or wrong, the working follows, and the child's
// own taps fill the first tray. The buddy's idea keeps only the buns past ten (12 with 5 baked: "so 2"): his 2 go
// into the other tray's cases and the first tray's stay empty, and the child taps a case where a bun should go.
// Sprout Bunny's idea adds the two numbers (11 and 3 make 14): 14 buns leave 6 with no case, and the child says
// whether the 3 baked buns are part of the 11 already. A child not right at first gets trays of their own, asked
// cold with the cases and buns under a cloth that lifts as the buns are tried, and one more go; wrong on both, two
// more trays the same way (11 with 6 baked). The sum is written last, a part at a time as it is said, the blue buns
// are taken away with the child's tap to see what is left, and the take-away is written under the sum and asked
// again as an adding. The next day shows "13 − 6 = ?" over the trays, under the cloth, before the keys open.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import type { Gap } from './bridgeLesson';
import { type Party, PARTIES, bothAdded, fillTen, lastStepOnly, meaning, toBake } from './think';

/** each party, as [the buns it needs, the blue buns baked] */
export const DEMO: Party = PARTIES.demo, FIRST: Party = PARTIES.first, BUDDY: Party = PARTIES.buddy, PAL: Party = PARTIES.pal, ALONE: Party = PARTIES.alone, MORE: Party = PARTIES.more, NEXT_DAY: Party = PARTIES.nextDay;

/** what a light can go to: the blue buns, the pink buns, every paper case, every empty case, the first tray's empty
 *  cases, every bun on the first tray, every bun on the other tray, the pink buns on the first tray (null: no light) */
export type ThinkLit = 'a' | 'b' | 'cases' | 'empty' | 'gap' | 'first' | 'second' | 'firstB' | null;

/** the short lines the trays ask for when a tap goes wrong (three/slips.ts), each heard once in the lesson: while
 *  the first tray is filled, a tap on the other tray's empty case or on a case with a bun; a tap where there is no
 *  case; and a tap on a pink bun while the blue buns are to be sent */
export const THINK_SLIPS: Slips = { fill: { other: 'ep.think.slip.other', bun: 'ep.think.slip.bun', none: 'ep.think.slip.none' }, take: { small: 'ep.think.slip.pink' } };

/** What's on the table in this lesson (three/frameKit.ts with two frames as two trays and paper cases): the first
 *  tray's ten places and the other tray's, side by side (one under the other on a phone, the first tray on top), a
 *  paper case in as many places as the party needs buns, blue buns baked in the first cases. A place with no case is
 *  not a place. Each call plays and resolves when it's over. */
export interface ThinkWorld extends World {
  /** two trays slide onto the table, with a case in each of the first `whole` places and `made` blue buns in the
   *  first cases; trays that were there leave at once, with everything on and beside them (`over`: never quicker
   *  than usual). `filled`: a pink bun in every other case. `cloth`: one flat cloth lies over both trays, so neither
   *  the cases nor the buns can be counted */
  casesIn(whole: number, made: number, over?: number, filled?: boolean, cloth?: boolean): Promise<void>;
  /** the cloth lifts and fades, and the cases and buns under it are seen (no cloth: nothing happens) */
  clothOff(over?: number): Promise<void>;
  /** a number, known and not counted, stands by the trays: 'cases' the number of cases (between the trays, in no
   *  colour), 'a' by the first tray, 'b' by the other (null: it goes) */
  known(c: 'a' | 'b' | 'cases', n: number | null): void;
  /** `n` pink buns slide in, one into each empty case, the first tray's first ('other': the other tray's first); a
   *  bun with no case stops in a row in front, and a silly number is capped with its number in words. `together`:
   *  they all land at once, with one sound, so nothing looks like a count (`over`) */
  more(n: number, over?: number, from?: 'first' | 'other', together?: boolean): Promise<void>;
  /** every pink bun goes, from the cases and from in front; every ring and every number standing goes with them */
  moreOff(): Promise<void>;
  /** yellow rings (see ThinkLit); a light takes the other rings away */
  light(what: ThinkLit): void;
  /** a red ring on what is left over: each empty case, and each bun with no case */
  showLeft(): Promise<void>;
  /** the child's taps fill the first tray: each empty case tapped there gets a pink bun, with the next number and
   *  its count word; a tap on the other tray's empty case, on a bun or where there is no case shakes it, with a short
   *  line the first time (THINK_SLIPS). Over when the first tray is full; resolves with how many the child's own
   *  taps filled */
  tapFill(only: 'first'): Promise<number>;
  /** the child's one tap for a case where a bun should go: an empty case on the first tray gets a ring and the bell
   *  ('gap'); a tap on a bun shakes it and ends it ('missed'); a tap where there is no case only shakes, with a short
   *  line the first time. `bun` false: a pink bun is a miss like any other */
  tapGap(bun: false): Promise<Gap>;
  /** the child's one tap on a blue bun sends every blue bun to the party, each with its case, and their places are
   *  left bare; a tap on a pink bun shakes it, with a short line the first time. `hint`: a hand points at them */
  tapTake(n: number, hint: boolean, which: 'a'): Promise<'done' | 'shown'>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the sum over the trays, a + b = whole, the blue buns' number in blue and the pink's in pink; the numbers by the
   *  trays go. `rows`: written as it is said, 0 the blue number alone, 1 with the pink, unset all of it */
  writeSum(a: number, b: number, under?: string[], rows?: number): void;
  /** the sum's number in a colour glows (it goes out with the next light) */
  lightSum(c: 'a' | 'b'): void;
  /** the take-away written whole under the sum (`then` true), the number that went in blue and what is left in pink */
  writeTake(start: number, away: number, then: true, o: { away: 'a'; left: 'b' }): void;
  /** the take-away still to be answered, start − away = ?, where the sum goes; the sum takes its place */
  writeAsk(start: number, away: number): void;
  /** everything on the table slides away; the sum stays (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line, read off the clips' word times. A picture: the second its
// words begin; a movement: [the second it begins, how many seconds it takes], so that it ends with its words or with
// the line. A number standing by the trays comes when they have come to rest.
const AT = {
  /** "Sprout Bunny is baking for a party", the trays at rest by its end; "paper case"; "twelve buns"; "Seven are
   *  baked", the ring moving to the blue buns; "How many more" */
  intro: { trays: [0.1, 1.8], ring: 4.2, cases: 6.3, a: 9.6, empty: 11.1 },
  /** "Seven and how many"; "fill the first tray" */
  demo: { a: 0.1, gap: 5.8 },
  /** "so three pink buns", ending with "fill the first tray"; "two," ending with "so two more"; "Three and two",
   *  once they have landed */
  demoTen: { fill: [2.0, 2.4], more: [6.0, 1.6], b: 8.0 },
  /** "Now it's your turn", at rest by "This party"; "thirteen buns"; "five are baked" */
  turn: { trays: [0.1, 1.6], cases: 2.5, a: 4.0 },
  /** try.you: "bring that many pink buns", the buns landing together */
  you: [0.4, 1.4],
  /** the cloth lifting: as try.you begins, before the buns come; try.zero's "Let's look at the cases" */
  lift: { you: 0, zero: 3.5 },
  /** try.rest: "bring three pink buns for the cases", the buns landing together */
  rest: [1.8, 1.5],
  /** the words that point at what is left over: rest's and ten.only's "But look", few's "Look", over's "Look" */
  left: { rest: 2.7, 'ten.only': 3.2, few: 1.9, over: 2.1 },
  /** zero: "the empty cases", a yellow ring (no red ring: nothing was tried) */
  zero: 1.5,
  /** both.why: "Thirteen is every bun"; "the five baked buns"; "only for the empty cases" */
  bothWhy: { cases: 0.1, a: 3.1, empty: 6.6 },
  /** fill: "Fill the first tray"; fill.look: "Fill the first tray" */
  fill: { gap: 3.3, look: 1.6 },
  /** ten: "Five"; "five" again; "make ten"; "three," ending with "so three more" */
  ten: { a: 0.1, b: 0.6, made: 1.0, more: [3.8, 1.6] },
  /** eight: "Five", the pink buns on the first tray; "and three", those on the other tray; "make eight" */
  eight: { first: 0.1, second: 0.4, b: 1.0 },
  /** try.buddy: "This party needs", at rest by "twelve"; "twelve"; "five are baked"; "Your buddy thinks"; "Let's try
   *  two", landing together with the line's end */
  buddy: { trays: [0.0, 0.9], cases: 0.9, a: 1.9, thinks: 3.4, try: [9.3, 1.0] },
  /** buddy.few: "Your buddy's two buns"; "But not every case" */
  buddyFew: { second: 0.1, none: 2.8 },
  /** buddy.found: "Yes"; "Here come the five", ending with "that make ten"; "With your buddy's two" */
  found: { gap: 0.1, more: [0.9, 1.9], b: 3.2 },
  /** buddy.look: "Here they are"; "Here come the five", ending with "that make ten"; "With your buddy's two" */
  look: { gap: 0.1, more: [3.4, 1.5], b: 5.3 },
  /** try.pal: "This party needs", at rest by "eleven"; "eleven"; "three are baked"; "Sprout Bunny adds them"; "Let's
   *  try fourteen", landing together with the line's end */
  pal: { trays: [0.0, 1.0], cases: 1.0, a: 2.0, thinks: 3.3, try: [7.3, 1.3] },
  /** pal.over: "Look, six buns" */
  palOver: 2.2,
  /** pal.ask: "the three baked buns"; "Are they" */
  palAsk: { a: 1.1, none: 2.8 },
  /** pal.yes: "Eleven is every bun"; "the baked ones too"; "only for the empty cases" */
  palYes: { cases: 0.9, a: 3.7, empty: 6.2 },
  /** pal.no: "Each baked bun"; "so the three are part"; "only for the empty cases" */
  palNo: { a: 1.2, cases: 4.3, empty: 10.5 },
  /** alone: "These trays are just for you", at rest by its end; "fourteen"; "eight are baked" */
  alone: { trays: [0.1, 1.6], cases: 3.1, a: 4.5 },
  /** more: "Here are two more trays just for you", at rest by its end; "eleven"; "six are baked" */
  more: { trays: [0.1, 1.6], cases: 3.6, a: 4.8 },
  /** alone.why and more.why: "Eight and two" (or six and four); "So two fill", ending with "the first tray"; "four,"
   *  ending with "so four more" (more.why: its one bun from "one", ending with "So one more"); "Two and four", once
   *  they have landed */
  why: { alone: { gap: 2.0, fill: [4.0, 1.9], more: [7.7, 1.7], b: 9.8 }, more: { gap: 2.2, fill: [4.2, 1.9], more: [8.8, 0.8], b: 10.0 } },
  /** sum.13: "Here are your first trays again", at rest by its end; "blue buns"; "pink buns"; "make" */
  sum13: { trays: [0.1, 1.5], a: 2.4, b: 3.7, whole: 4.6 },
  /** sum.14 and sum.11: "blue buns"; "pink buns"; "make" */
  sum: { a: 2.3, b: 3.7, whole: 4.6 },
  /** send: "the blue buns" */
  send: { a: 0.5 },
  /** take.13, take.14 and take.11: "the eight pink buns" (or six, or five); "Thirteen take away five" (or fourteen
   *  and eight, or eleven and six), by the party's buns */
  take: { b: 0.8, write: { 13: 3.1, 14: 2.9, 11: 2.9 } as Record<number, number> },
  /** ask.13, ask.14 and ask.11: "So when you need"; "five and" (or eight, or six), the sum's blue number; "how
   *  many more", the pink buns and the sum's pink number */
  ask: { none: 0.1, a: 3.5, b: 4.6 },
  /** off and off.we: "Now they go to the party", ending with the line */
  off: [4.3, 1.4],
  /** check: "Sprout Bunny is baking for another party", at rest by its end; "thirteen"; "six are baked"; "thirteen
   *  take away six" */
  check: { trays: [0.1, 1.6], cases: 3.3, a: 4.6, ask: 10.1 },
  /** next.show: "so four fill", ending with "the first tray"; "three," ending with "so three more"; "Four and three",
   *  once they have landed */
  nextShow: { fill: [3.5, 1.9], more: [7.2, 1.8], b: 9.5 },
  /** next.take: "six"; "seven"; "make"; "thirteen take away six" */
  nextTake: { a: 0.4, b: 1.1, whole: 1.6, take: 3.5 },
};

/** the words a run of the lesson can say, all of them: the script's lines, and the four the trays ask for when a tap
 *  goes wrong (THINK_SLIPS) */
export const THINK_LINES = ['intro', 'demo', 'demo.ten', 'turn', 'how', 'try.you', 'right', 'few', 'over', 'try.zero', 'zero', 'try.rest', 'rest', 'ten.only', 'both.why',
  'fill', 'fill.look', 'ten', 'eight', 'try.buddy', 'buddy.few', 'buddy.ask', 'gap.hint', 'buddy.found', 'buddy.look', 'try.pal', 'pal.over', 'pal.ask', 'pal.yes', 'pal.no', 'alone',
  'alone.right', 'alone.again', 'alone.once', 'alone.then', 'alone.why', 'more', 'more.why', 'sum.13', 'sum.14', 'sum.11', 'send', 'take.13', 'ask.13', 'take.14', 'ask.14',
  'take.11', 'ask.11', 'off', 'off.we', 'check', 'next.show', 'next.take', 'slip.other', 'slip.bun', 'slip.none', 'slip.pink'].map(k => `ep.think.${k}`);

const id = (k: string) => `ep.think.${k}`;

/** A line's pictures, each begun only once the one before it has begun. Each world call changes the table at once,
 *  before its movement, so with every cue of a line at once (no clip, the voice off) the table still ends as the
 *  words say: the trays come before anything is done on them, the first tray fills before the other. */
const inOrder = (cues: Cue[]): Cue[] => {
  let before: Promise<void> = Promise.resolve();
  return [...cues].sort((a, b) => a[0] - b[0]).map(([at, act]): Cue => {
    const prev = before;
    let begun = () => {};
    before = new Promise<void>(res => { begun = res; });
    return [at, async () => { await prev; const p = act(); begun(); await p; }];
  });
};
const say = (t: Teller, k: string, cues: Cue[], n?: number) => t.sayWith(id(k), inOrder(cues), n);

/** the trays coming in with a party's numbers by them, the cases' number first (`cloth`: under the cloth) */
const partyCues = (w: ThinkWorld, [whole, made]: Party, s: { trays: number[]; cases: number; a: number }, cloth = false): Cue[] =>
  [[s.trays[0], () => (cloth ? w.casesIn(whole, made, s.trays[1], false, true) : w.casesIn(whole, made, s.trays[1]))], [s.cases, () => w.known('cases', whole)], [s.a, () => w.known('a', made)]];
/** a sum written as it is said: the blue number with the blue buns lit, the pink number with the pink buns, then
 *  the whole sum */
const sumCues = (w: ThinkWorld, a: number, b: number, s: { a: number; b: number; whole: number }): Cue[] =>
  [[s.a, () => { w.writeSum(a, b, [], 0); w.light('a'); }], [s.b, () => { w.writeSum(a, b, [], 1); w.light('b'); }], [s.whole, () => w.writeSum(a, b)]];
/** a try's pink buns go back and every ring and number with them; the party's two numbers stand again at once */
const back = (w: ThinkWorld, [whole, made]: Party) => () => { const p = w.moreOff(); w.known('cases', whole); w.known('a', made); return p; };
/** the working on a party's trays, said as the line names it: the pink buns that fill the first tray, then those
 *  for the other tray, each landing one after another with that tray's number */
const fillThenMore = (w: ThinkWorld, p: Party, fill: number[], more: number[]): Cue[] =>
  [[fill[0], async () => { await w.more(fillTen(p), fill[1]); w.known('a', 10); }], [more[0], async () => { await w.more(toBake(p) - fillTen(p), more[1]); w.known('b', toBake(p) - fillTen(p)); }]];

/** where a child's number is tried: their first trays (where the friends' ideas have their own lines), their trays
 *  alone, or the next day's */
type Where = 'first' | 'alone' | 'nextDay';

/** The child's number of pink buns: say whose it is, act it out whatever it is (that many pink buns land together
 *  in the empty cases), and say what it showed, with what is left over ringed at the words that point to it. True
 *  when every case has a bun and no bun is left without one. */
async function tryIt(t: Teller, w: ThinkWorld, n: number, p: Party, where: Where, right: 'right' | 'alone.right' | 'alone.then', cloth = false): Promise<boolean> {
  if (n === 0) {
    // (a stop kept on purpose: no bun comes, so nothing moves under the line but a cloth lifting)
    if (cloth) await say(t, 'try.zero', [[AT.lift.zero, () => w.clothOff()]]);
    else await t.say(id('try.zero'));
    t.buddy('shrug');
    await say(t, 'zero', [[AT.zero, () => w.light('empty')]]);
    return false;
  }
  if (where === 'first' && n === lastStepOnly(p)) {
    // (the buddy's idea, the child's own: the buns go into the other tray's cases, and the first tray's stay empty)
    await say(t, 'try.rest', [[AT.rest[0], () => w.more(n, AT.rest[1], 'other', true)]]);
    t.buddy('think');
    await say(t, 'rest', [[AT.left.rest, () => w.showLeft()]]);
    return false;
  }
  await say(t, 'try.you', [...(cloth ? [[AT.lift.you, () => w.clothOff()] as Cue] : []), [AT.you[0], () => w.more(n, AT.you[1], 'first', true)]], n);
  // (a stop kept on purpose: the try stands a moment, and its result is marked in the next line)
  const m = meaning(n, p);
  if (m.kind === 'right') { t.buddy('cheer'); t.pal('happy'); await t.say(id(right), n); return true; }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  const line = where === 'first' && n === fillTen(p) ? 'ten.only' : m.kind;
  await say(t, line, [[AT.left[line], () => w.showLeft()]], n);
  if (where === 'first' && n === bothAdded(p)) {
    // (Sprout Bunny's idea, the child's own: the reason, on the trays, with the buns gone back)
    await say(t, 'both.why', [[0, back(w, p)], [AT.bothWhy.cases, () => w.light('cases')], [AT.bothWhy.a, () => w.light('a')], [AT.bothWhy.empty, () => w.light('empty')]]);
  }
  return false;
}

/** The working on the first trays, one for both children: the try's buns go back (after zero none came), the
 *  child's own taps fill the first tray (rule 54: the line says why first), then the rest is named and lands.
 *  Returns how many cases the child's own taps filled. */
async function working(t: Teller, w: ThinkWorld, first: number): Promise<number> {
  t.myBet(null);
  if (first === 0) await say(t, 'fill.look', [[0, back(w, FIRST)], [AT.fill.look, () => w.light('gap')]]);
  else await say(t, 'fill', [[0, back(w, FIRST)], [AT.fill.gap, () => w.light('gap')]]);
  let own = 0;
  // (a stop kept on purpose: a job for the child's hands, each bun counted as it lands)
  await t.hands('Fill the first tray', async () => { own += await w.tapFill('first'); }, () => w.finish());
  const rest = toBake(FIRST) - fillTen(FIRST);
  await say(t, 'ten', [[AT.ten.a, () => w.light('a')], [AT.ten.b, () => w.light('b')], [AT.ten.made, () => w.known('a', 10)],
    [AT.ten.more[0], async () => { await w.more(rest, AT.ten.more[1]); w.known('b', rest); }]]);
  await say(t, 'eight', [[AT.eight.first, () => w.light('firstB')], [AT.eight.second, () => w.light('second')], [AT.eight.b, () => w.light('b')]]);
  await t.go('Next');
  return own;
}

/** the child's one tap for a case the buddy's idea left empty, with its second go: a first tap on a bun gets a
 *  hint, heard with nothing new on the table; a second, or "Show me", ends it */
async function findGap(t: Teller, w: ThinkWorld): Promise<Gap> {
  // (a stop kept on purpose: a question and a job for the child's hands, nothing marked until the child taps)
  const tap = async () => { const got: { how: Gap } = { how: 'shown' }; await t.hands('Tap where a bun should go', async () => { got.how = await w.tapGap(false); }, () => w.finish()); return got.how; };
  const how = await tap();
  if (how !== 'missed') return how;
  t.buddy('think');
  await t.say(id('gap.hint'));
  return (await tap()) === 'gap' ? 'gap' : 'shown';
}

/** The child's own trays (rule 47): asked cold, the cases and buns under the cloth, which lifts as the buns are
 *  tried. Wrong, one more go on the same trays (after zero, with no buns to go back); then the working, for every
 *  child. True when right on either go. */
async function own(t: Teller, w: ThinkWorld, p: Party, line: 'alone' | 'more', s: { trays: number[]; cases: number; a: number }): Promise<boolean> {
  await say(t, line, partyCues(w, p, s, true));
  // (a stop kept on purpose: a question)
  const n = await t.num('How many more buns?', id('how'));
  t.myBet(String(n));
  let right = await tryIt(t, w, n, p, 'alone', 'alone.right', true);
  if (!right) {
    if (n === 0) await say(t, 'alone.once', [[0, () => w.light(null)]]);
    else await say(t, 'alone.again', [[0, back(w, p)]]);
    // (a stop kept on purpose: the question again, asked in the line just said)
    const m = await t.num('How many more buns?');
    t.myBet(String(m));
    right = await tryIt(t, w, m, p, 'alone', 'alone.then');
  }
  if (right) t.buddy('clap');
  const y = AT.why[line];
  await say(t, `${line}.why`, [[0, back(w, p)], [y.gap, () => w.light('gap')], ...fillThenMore(w, p, y.fill, y.more), [y.b, () => w.light('b')]]);
  t.myBet(null);
  await t.go('Next');
  return right;
}

async function play(t: Teller, w: ThinkWorld): Promise<Notes> {
  // The need: a party's buns, one in each paper case, some baked, and every empty case needs a bun.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await say(t, 'intro', [[AT.intro.trays[0], () => w.casesIn(DEMO[0], DEMO[1], AT.intro.trays[1])], [AT.intro.ring, () => w.light('cases')], [AT.intro.cases, () => w.known('cases', DEMO[0])],
    [AT.intro.a, () => { w.known('a', DEMO[1]); w.light('a'); }], [AT.intro.empty, () => w.light('empty')]]);

  // Shown once: the question as an adding, and why the first tray is filled first (rule 54), then the working.
  t.beat(1);
  await say(t, 'demo', [[AT.demo.a, () => w.light('a')], [AT.demo.gap, () => w.light('gap')]]);
  await say(t, 'demo.ten', [...fillThenMore(w, DEMO, AT.demoTen.fill, AT.demoTen.more), [AT.demoTen.b, () => w.light('b')]]);

  // The child's try, asked with the party's two numbers standing and nothing lit (rule 47), then the working.
  t.beat(2);
  await say(t, 'turn', [[AT.turn.trays[0], () => w.casesIn(FIRST[0], FIRST[1], AT.turn.trays[1])], [AT.turn.cases, () => { w.known('cases', FIRST[0]); w.light('cases'); }],
    [AT.turn.a, () => { w.known('a', FIRST[1]); w.light(null); }]]);
  // (a stop kept on purpose: a question)
  const first = await t.num('How many more buns?', id('how'));
  t.myBet(String(first));
  await tryIt(t, w, first, FIRST, 'first', 'right');
  const filled = await working(t, w, first);

  // The buddy's idea: the ten filled in his head and forgotten, so only the buns past ten (12 with 5 baked: 2). His
  // 2 go into the other tray's cases, and the first tray's stay empty, with no ring on them (rule 52) until the
  // child has tapped. A child who said 3 heard this on their own trays.
  if (first !== lastStepOnly(FIRST)) {
    t.beat(3);
    t.buddy('think');
    await say(t, 'try.buddy', [...partyCues(w, BUDDY, AT.buddy), [AT.buddy.thinks, () => { t.thought('buddy', `5 + 5 = 10, 10 + 2 = 12, so ${lastStepOnly(BUDDY)}`); t.buddy('think'); }],
      [AT.buddy.try[0], () => w.more(lastStepOnly(BUDDY), AT.buddy.try[1], 'other', true)]]);
    t.buddy('shrug');
    await say(t, 'buddy.few', [[AT.buddyFew.second, () => w.light('second')], [AT.buddyFew.none, () => w.light(null)]]);
    await t.say(id('buddy.ask'));
    const how = await findGap(t, w);
    t.buddy('nod');
    if (how === 'gap') await say(t, 'buddy.found', [[AT.found.gap, () => w.light('gap')], [AT.found.more[0], () => { t.thought('buddy', null); return w.more(fillTen(BUDDY), AT.found.more[1]); }], [AT.found.b, () => w.light('b')]]);
    else await say(t, 'buddy.look', [[AT.look.gap, () => { t.thought('buddy', null); w.light('gap'); }], [AT.look.more[0], () => w.more(fillTen(BUDDY), AT.look.more[1])], [AT.look.b, () => w.light('b')]]);
    await t.go('Next');
  }

  // Sprout Bunny's idea: the two numbers seen added (11 and 3 make 14). 14 buns leave 6 with no case, and the child
  // says whether the 3 baked buns are part of the 11 already, with nothing lit as the buttons come. A child who said
  // 18 heard the reason on their own trays.
  if (first !== bothAdded(FIRST)) {
    t.beat(4);
    await say(t, 'try.pal', [...partyCues(w, PAL, AT.pal), [AT.pal.thinks, () => { t.thought('pal', `${PAL[0]} + ${PAL[1]} = ${bothAdded(PAL)}`); t.pal('act'); }],
      [AT.pal.try[0], () => w.more(bothAdded(PAL), AT.pal.try[1], 'first', true)]]);
    t.buddy('gasp');
    await say(t, 'pal.over', [[AT.palOver, () => w.showLeft()]]);
    await say(t, 'pal.ask', [[0, back(w, PAL)], [AT.palAsk.a, () => w.light('a')], [AT.palAsk.none, () => w.light(null)]]);
    // (a stop kept on purpose: a question, asked in the line just said)
    const pick = await t.pick(`Are the ${PAL[1]} part of the ${PAL[0]}?`, [{ id: 'yes', text: 'Yes' }, { id: 'no', text: 'No' }]);
    if (pick === 'yes') { t.buddy('nod'); t.pal('happy'); await say(t, 'pal.yes', [[0, () => t.thought('pal', null)], [AT.palYes.cases, () => w.light('cases')], [AT.palYes.a, () => w.light('a')], [AT.palYes.empty, () => w.light('empty')]]); }
    else { t.buddy('shrug'); await say(t, 'pal.no', [[0, () => t.thought('pal', null)], [AT.palNo.a, () => w.light('a')], [AT.palNo.cases, () => w.light('cases')], [AT.palNo.empty, () => w.light('empty')]]); }
    await t.go('Next');
  }

  // The child alone (rule 47), only when the first answer was not right: trays of their own, asked cold under the
  // cloth, a second go when wrong, and the working after for every child. Wrong on both goes, two more trays the
  // same way (rule 12a), and the working shows it after a second miss there.
  t.beat(5);
  let last = FIRST;
  if (first !== toBake(FIRST)) {
    last = ALONE;
    if (!(await own(t, w, ALONE, 'alone', AT.alone))) {
      last = MORE;
      await own(t, w, MORE, 'more', AT.more);
    }
  }

  // The written form, led in by words on every path: the sum on full trays, a part at a time as it is said, then
  // the blue buns taken away by the child's tap to see what is left, the take-away written under the sum, and the
  // idea asked as an adding, each number of the sum glowing as the question names it.
  t.beat(6);
  const [whole, made] = last, pink = toBake(last);
  if (last === FIRST) {
    const s = AT.sum13;
    await say(t, 'sum.13', [[s.trays[0], () => w.casesIn(whole, made, s.trays[1], true)], ...sumCues(w, made, pink, s)]);
  } else await say(t, `sum.${whole}`, sumCues(w, made, pink, AT.sum));
  await say(t, 'send', [[AT.send.a, () => w.light('a')]]);
  // (a stop kept on purpose: a job for the child's hands. A tap on a pink bun shakes it, and the first time a short
  // line from the trays says why)
  await t.hands('Send the blue buns', async () => { await w.tapTake(made, true, 'a'); }, () => w.finish());
  await say(t, `take.${whole}`, [[AT.take.b, () => w.light('b')], [AT.take.write[whole], () => w.writeTake(whole, made, true, { away: 'a', left: 'b' })]]);
  await say(t, `ask.${whole}`, [[AT.ask.none, () => w.light(null)], [AT.ask.a, () => w.lightSum('a')], [AT.ask.b, () => { w.light('b'); w.lightSum('b'); }]]);
  await t.go('Next');

  // The ending credits the child with filling the tray only when their own taps filled all of it (rule 48).
  t.buddy('jump');
  await say(t, filled >= fillTen(FIRST) ? 'off' : 'off.we', [[0, () => { w.light(null); t.pal('happy'); }], [AT.off[0], () => w.clear(AT.off[1])]]);
  await t.wait(400);
  return { first };
}

/** The next day: 13 with 6 baked, under the cloth, shown as "13 − 6 = ?" over the trays and asked cold as an adding
 *  with no hands step (rule 47). The number is tried, and the working comes after, then the sum, written as it is
 *  said, and the take-away it answers. */
async function check(t: Teller, w: ThinkWorld) {
  const [whole, made] = NEXT_DAY, s = AT.check, pink = toBake(NEXT_DAY), x = AT.nextTake;
  await say(t, 'check', [...partyCues(w, NEXT_DAY, s, true), [s.ask, () => w.writeAsk(whole, made)]]);
  // (a stop kept on purpose: a question, asked in the line just said)
  const n = await t.num('How many more buns?');
  t.myBet(String(n));
  await tryIt(t, w, n, NEXT_DAY, 'nextDay', 'right', true);
  t.myBet(null);
  await say(t, 'next.show', [[0, back(w, NEXT_DAY)], ...fillThenMore(w, NEXT_DAY, AT.nextShow.fill, AT.nextShow.more), [AT.nextShow.b, () => w.light('b')]]);
  await say(t, 'next.take', [...sumCues(w, made, pink, x), [x.take, () => w.writeTake(whole, made, true, { away: 'a', left: 'b' })]]);
  await t.go('Next');
  // (a stop kept on purpose: the trays leave after the last line, with nothing left to say over them)
  await w.clear();
}

/** on a phone the trays come a little closer, so an empty case is big enough to tap (48 px or more at 390 wide) */
const TALL_ZOOM = 3.1;
export const THINK_LESSON: BeatLesson<ThinkWorld> = {
  id: 'think-plus', title: 'Think Addition', blurb: '13 − 5? Think: 5 and what make 13?', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a picture of its own)
  art: 'learn/ep/card-buns.webp', voice: 'think', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { frames: 2, tallZoom: TALL_ZOOM, cases: true, slips: THINK_SLIPS }); },
  play, check,
  // (a wrong first answer is never printed alone: the way to the right one stands beside it)
  card: n => [`Your first answer: ${n.first ?? '?'} more buns for ${FIRST[0]} with ${FIRST[1]} baked.`, 'Fill the ten, then add the rest. That is the take-away.'],
};
