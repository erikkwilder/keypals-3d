// Doubles Back, grade 1: a double can be run backwards (1.OA.B.4, 1.OA.C.6). When two trays that match make 14
// and one tray goes, the other is left: 14 take away 7 is 7. Knowing the double is knowing the take-away. The
// arithmetic, the trays and the two wrong ideas are in dback.ts.
//
// The need: Sprout Bunny baked two trays that match, the pink tray goes to the picnic, and each bun that stays
// gets a candle, so someone has to know how many will be left. It is shown once in the open (counting back from 10
// is the long way, each pink bun lit with its number; 5 and 5 make 10 is quicker; the whole pink tray goes; 5 are
// left). Then the child's trays come with the blue buns under a flat cloth and only
// the number of all the buns in sight (12), so the double is needed to know how many stay. The child's number is
// tried: the pink tray goes, the cloth lifts, and that many candles land at once, one on each bun that stays, so a
// number too small leaves buns bare and one too big leaves candles with no bun. Right or wrong, both trays come
// again, the double is named on them, and the child sends the pink tray off with one tap. Sprout Bunny says 5 are
// left on trays of 11 that do not match (6 blue under the cloth, 5 pink): 5 candles leave one bun bare, and the
// child taps the blue bun with no pink partner (5 and 5 make 10, but there are 11). The buddy gives the double's
// total for what is left (7 and 7 make 14, so 14): 14 candles leave 7 with no bun, and the child says which has 14
// buns, one tray or both trays together. A child who was not right at first gets trays of their own under the
// cloth, and one more pair under the cloth if that number was wrong too. The double and its take-away are written
// last, from the last trays.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import { type Trays, TRAYS, gone, left, meaning, missedOn, sameAsGone, total, wholeForPart } from './dback';

/** each pair of trays, as [blue buns, which stay; pink buns, which go] */
export const DEMO: Trays = TRAYS.demo, FIRST: Trays = TRAYS.first, PAL: Trays = TRAYS.pal, BUDDY: Trays = TRAYS.buddy, ALONE: Trays = TRAYS.alone, MORE: Trays = TRAYS.more, NEXT_DAY: Trays = TRAYS.nextDay;

/** what a light can go to: the blue buns, the pink buns, every bun, the buns with a partner in the same place on
 *  the other tray, the bun with none, or the bun a find-it tap last missed and its partner (null: no light) */
export type DbackLit = 'a' | 'b' | 'ab' | 'pairs' | 'odd' | 'missed' | null;
/** how the child's one tap for the blue bun with no partner ended: on that bun, on another, or with "Show me" */
export type Odd = 'found' | 'missed' | 'shown';
/** how the child's tap that sends the pink tray off ended: by their own tap, or with "Show me" */
export type Off = 'done' | 'shown';

/** the short line for a wrong tap while the child sends the pink tray off (three/slips.ts): heard once, then
 *  only the shake */
export const DBACK_SLIPS: Slips = { off: { blue: 'ep.dback.slip.blue' } };

/** What's on the table in this lesson (three/frameKit.ts with two frames as two trays, the second a tray of its
 *  own, and candles): a tray of 10 places for blue buns and one for pink buns, side by side (one under the other
 *  on a phone), and a place's partner is the same place on the other tray. Each call plays and resolves when it's
 *  over. */
export interface DbackWorld extends World {
  /** two trays slide onto the table, `a` blue buns in the first one's first places and `b` pink buns in the
   *  second one's; with 'cloth', a flat cloth lies over the whole blue tray and its buns cannot be seen. Trays
   *  that were there leave at once, with everything on and beside them (`over`: never quicker than usual) */
  trays(a: number, b: number, over?: number, how?: 'cloth'): Promise<void>;
  /** the pink tray slides away whole, its buns riding on it; the lights go, and so do the pink tray's number and
   *  the number of all the buns (the blue tray's stays). Nothing when it is away already (`over`). `dim`: the
   *  number of all the buns stays, dimmed, for a take-away said from it, until `known('ab', null)` */
  trayOff(over?: number, dim?: boolean): Promise<void>;
  /** the candles lift and the rings go, and the pink tray slides in again with the same buns in the same places
   *  (`over`). No cloth comes back and no number. When the pink tray is there, only the candles lift */
  trayAgain(over?: number): Promise<void>;
  /** the cloth lifts and fades, and the blue buns stand in the open; nothing when there is none */
  clothOff(over?: number): Promise<void>;
  /** a number that is known and not counted stands by its tray in its colour ('ab': all the buns, in no colour,
   *  between the trays; null: it goes) */
  known(c: 'a' | 'b' | 'ab', n: number | null): void;
  /** the light goes to the `k`th bun of a colour, in the order of the places, and the number `n` stands on it (a
   *  count said in a line); the numbers stay until `uncount` */
  count(k: number, n: number, c?: 'a' | 'b'): void;
  /** a count's numbers and its light go */
  uncount(): void;
  /** a real try: `n` candles land at once, one on each bun on the table that has none, those with no bun in a row
   *  in front at the same moment (`over`). 'last': they go onto the last buns, so a bun left bare is the first.
   *  After a cloth, they wait until it has gone */
  top(n: number, over?: number, order?: 'last'): Promise<void>;
  /** the story's own candles: the same movement as `top` */
  dress(n: number, over?: number): Promise<void>;
  /** every candle lifts away, from the buns and from the row in front; the rings go */
  topOff(): Promise<void>;
  /** yellow rings (nothing under the cloth is lit); the bun with no partner hops as it is lit */
  light(what: DbackLit): void;
  /** a red ring on what is left over: each bun with no candle, or each candle with no bun */
  showLeft(): Promise<void>;
  /** the child's one tap on the pink tray sends it off whole, as `trayOff` does (`over`, `dim`); a tap on the blue
   *  tray shakes it, and the first time a short line says why (DBACK_SLIPS) */
  tapOff(over?: number, dim?: boolean): Promise<Off>;
  /** the child's one tap for the bun with no partner; a tap on any other bun shakes it and ends it too */
  tapOdd(): Promise<Odd>;
  /** the place of the bun the last wrong find-it tap was on (0 to 9 the blue tray, 10 to 19 the pink), or null */
  missedAt(): number | null;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the sum stands over the trays: a + b = their total, each number in its buns' colour; the numbers by the
   *  trays go */
  writeSum(a: number, b: number): void;
  /** the take-away: start − away = what is left, the part that went in pink and the part left in blue; `under`:
   *  as a second line under the sum */
  writeTake(start: number, away: number, under?: boolean): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line. A picture: the second its words begin. A movement: [the
// second it begins, how many seconds it takes], so that it ends with the line. Nothing is recorded yet: every
// second is an estimate at 2.6 words a second after 0.3 s, to be read off the clip's word times once it is. A
// known number stands at a fixed place by the trays, so it comes when they have come to rest.
const AT = {
  /** "Sprout Bunny baked", at rest by "five blue buns"; "five pink"; "Each blue bun" */
  intro: { trays: [0.3, 1.2], a: 1.5, b: 3, pairs: 3.8 }, // TODO retime after recording
  /** "The pink tray"; "Each bun that stays"; "gets a candle"; "Sprout Bunny must know" */
  need: { pink: 0.3, stay: 3.4, candle: [4.9, 0.8], act: 6.5 }, // TODO retime after recording
  /** "Counting back"; "from ten"; "Nine", "Eight", "Seven", "Six", "Five", each on its pink bun from the last;
   *  "The double is quicker" */
  demo: { pink: 0.3, all: 1.5, count: [3.4, 3.8, 4.1, 4.5, 4.9], pairs: 5.3 }, // TODO retime after recording
  /** "goes" (ten take away five is said first, with its numbers standing); "five are left" */
  demoGo: { off: [3.4, 1.4], a: 6.5 }, // TODO retime after recording
  /** "These two trays", at rest by "twelve buns" */
  turn: { trays: [1.1, 1.2], all: 3.8 }, // TODO retime after recording
  /** how long every tray takes to slide (the demo's first going excepted), and the candles' one drop */
  drop: { off: 1.2, top: 0.5 }, // TODO retime after recording
  /** a try's two cues: "goes", where the pink tray goes and the cloth lifts; "candles", where they land */
  you: [1.5, 6.8], // TODO retime after recording
  /** "You and your buddy"; "goes"; "candles" */
  both: { thinks: 0.3, go: [4.2, 9.9] }, // TODO retime after recording
  /** "goes"; "zero candles" */
  zero: [2.6, 5.3], // TODO retime after recording
  /** the words that point at what is left over: "not every bun", "not every candle", "the blue buns" */
  left: { few: 2.6, over: 2.6, zero: 0.7 }, // TODO retime after recording
  /** "Six candles are on"; "The other six"; "the pink tray went" */
  bothWhy: { a: 3.4, loose: 6.1, down: 9.9 }, // TODO retime after recording
  /** first.show and alone.show: "Here are both trays"; "Six and six" (or four and four); "make" */
  show: { again: [4.1, 1.2], pairs: 6.1, all: 7.2 }, // TODO retime after recording
  /** first.again: the same without its first sentence */
  showAgain: { again: [0.3, 1.2], pairs: 2.2, all: 3.4 }, // TODO retime after recording
  /** first.left and alone.left: "six are left" (or four) */
  leftOn: 3, // TODO retime after recording
  /** "Here are", at rest by "eleven buns"; "The pink tray will go" */
  palIn: { trays: [0, 1.2], all: 1.4, pink: 4.5 }, // TODO retime after recording
  /** "Sprout Bunny thinks"; "goes" (the cloth lifts at "Let's lift the cloth"); "candles" */
  pal: { thinks: 0.3, go: [5.7, 9.5] }, // TODO retime after recording
  /** "One bun has no candle" */
  bare: 0.3, // TODO retime after recording
  /** "Here is the pink tray again" */
  palAsk: [0, 1.2], // TODO retime after recording
  /** each miss line: where the tapped bun and its partner light ("has a blue partner", "has a pink partner", "it
   *  has a pink partner"), and "For one blue bun", where that light goes */
  miss: { 'odd.hint': [1.5, 8.4], 'odd.blue': [1.5, 6.8], 'odd.first': [2.6, 8.4] }, // TODO retime after recording
  /** pal.found: "That bun has no partner"; "make ten"; "there are eleven"; "When five go"; "five and one more"; "Six" */
  found: { odd: 0.7, pairs: 3.8, all: 4.9, off: [8.4, 1.2], a: 9.5, left: 11.8 }, // TODO retime after recording
  /** pal.look: "This blue bun"; then as in `found` */
  look: { odd: 1.5, pairs: 5.3, all: 6.5, off: [9.9, 1.2], a: 11.1, left: 13.4 }, // TODO retime after recording
  /** "Here are", at rest by "fourteen buns" */
  buddyIn: { trays: [0, 1.2], all: 1.4 }, // TODO retime after recording
  /** "seven and seven"; "goes" (the cloth lifts at "Let's lift the cloth"); "candles" */
  buddy: { thinks: 1.5, go: [6.8, 10.7] }, // TODO retime after recording
  /** "Seven candles" */
  buddyOver: 0.3, // TODO retime after recording
  /** "Here are both trays" */
  buddyAgain: [2.2, 1.2], // TODO retime after recording
  /** buddy.both: "Fourteen is how many"; "Seven go"; "seven are left" */
  buddyBoth: { all: 1.8, off: [4.9, 1.2], a: 6.1 }, // TODO retime after recording
  /** buddy.one: "One tray has"; "Fourteen is both"; "Seven go"; "seven are left" */
  buddyOne: { a: 1.1, all: 3, off: [6.8, 1.2], left: 8 }, // TODO retime after recording
  /** "These two trays", at rest by "eight buns" */
  alone: { trays: [0.3, 1.2], all: 3.8 }, // TODO retime after recording
  /** "One more pair", at rest by "six buns" */
  more: { trays: [0.3, 1.2], all: 4.2 }, // TODO retime after recording
  /** "Let's look once more" (the trays as they were); "Each blue bun" */
  moreLook: { again: [0, 1.2], pairs: 1.8 }, // TODO retime after recording
  /** sum.7, sum.4, sum.3: "Here is the double"; "Seven plus" (or four, or three) */
  sum: { again: [2.6, 1.2], write: 4.5 }, // TODO retime after recording
  /** take.7, take.4, take.3: "When one"; "the other"; "take away" */
  take: { off: [0.3, 1.2], a: 1.8, write: 4.1 }, // TODO retime after recording
  /** "Each bun gets" */
  off: [6.1, 0.5], // TODO retime after recording
  /** "These two trays", at rest by "sixteen buns" */
  check: { trays: [3.4, 1.2], all: 4.9 }, // TODO retime after recording
  /** next.show: the trays as they were; "Each blue bun"; "Eight and eight"; "make sixteen" */
  nextShow: { again: [0, 1.2], pairs: 1.5, parts: 5.7, all: 6.8 }, // TODO retime after recording
  /** next.left: "The pink tray goes"; "eight are left" */
  nextLeft: { off: [0.3, 1.2], a: 3 }, // TODO retime after recording
};

/** the words a run of the lesson can say, all of them: the script's lines, and the one the kit asks for when a
 *  tap goes wrong while the child sends the pink tray off (DBACK_SLIPS) */
export const DBACK_LINES = ['intro', 'need', 'demo', 'demo.go', 'turn', 'how', 'try.you', 'try.both', 'right', 'few', 'over', 'try.zero', 'zero', 'both.why',
  'first.show', 'first.again', 'tap.off', 'first.left', 'pal.in', 'try.pal', 'pal.bare', 'pal.ask', 'odd.hint', 'odd.blue', 'odd.first', 'pal.found', 'pal.look',
  'buddy.in', 'try.buddy', 'buddy.over', 'buddy.again', 'buddy.ask', 'buddy.both', 'buddy.one', 'alone', 'alone.right', 'alone.show', 'alone.left', 'more', 'more.look',
  'sum.7', 'take.7', 'sum.4', 'take.4', 'sum.3', 'take.3', 'off', 'off.we', 'check', 'next.show', 'next.left', 'slip.blue'].map(k => `ep.dback.${k}`);

/** a try, in two cues: at the first the pink tray goes and then the cloth lifts; at the second `n` candles land at
 *  once on the buns that stay, never before the cloth has gone, so that with every cue of a line at once it still
 *  ends so. `dim`: the number of all the buns stays, dimmed, for a line said from it */
const tryCues = (w: DbackWorld, n: number, [go, land]: readonly number[], o: { order?: 'last'; dim?: boolean } = {}): Cue[] => {
  let gone = () => {};
  const open = new Promise<void>(res => { gone = res; });
  return [[go, async () => { await (o.dim ? w.trayOff(AT.drop.off, true) : w.trayOff(AT.drop.off)); await w.clothOff(); gone(); }],
    [land, async () => { await open; await (o.order ? w.top(n, AT.drop.top, o.order) : w.top(n, AT.drop.top)); }]];
};

/** The child's number of buns that will be left: say whose it is, act it out whatever it is (the pink tray goes,
 *  the cloth lifts, and that many candles land, one on each bun that stays), and say what it showed. On the first
 *  trays a number that is the buddy's too is tried once for the two of them; on the child's own trays being right
 *  gets its own words. True when every bun has a candle and every candle is on a bun. */
async function tryIt(t: Teller, w: DbackWorld, n: number, trays: Trays, where: 'first' | 'alone' | 'day'): Promise<boolean> {
  if (n === 0) {
    // (a stop kept on purpose: no candle comes, so nothing moves under the next line's start)
    await t.sayWith('ep.dback.try.zero', tryCues(w, 0, AT.zero));
    t.buddy('shrug');
    await t.sayWith('ep.dback.zero', [[AT.left.zero, () => w.showLeft()]]);
    return false;
  }
  if (where === 'first' && n === wholeForPart(trays)) {
    t.buddy('think');
    // (the number of all the buns stays, dimmed, until "Twelve is how many buns both trays had" has been said)
    await t.sayWith('ep.dback.try.both', [[AT.both.thinks, () => t.thought('buddy', String(n))], ...tryCues(w, n, AT.both.go, { dim: true })]);
  } else await t.sayWith('ep.dback.try.you', tryCues(w, n, AT.you), n);
  // (a stop kept on purpose: the try stands a moment, and its result is marked in the next line)
  const m = meaning(n, trays);
  if (m.kind === 'right') { t.buddy('cheer'); t.pal('happy'); await t.say(where === 'alone' ? 'ep.dback.alone.right' : 'ep.dback.right', n); return true; }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  // (what is left over is ringed at the words that point to it, not before: the line is its picture's reason)
  await t.sayWith(`ep.dback.${m.kind}`, [[AT.left[m.kind], () => w.showLeft()]], n);
  return false;
}

/** the child's tap that sends the pink tray off, and how it ended */
async function sendOff(t: Teller, w: DbackWorld): Promise<Off> {
  const got: { how: Off } = { how: 'shown' };
  // (a stop kept on purpose: a job for the child's hands. A tap on the blue tray shakes it, and the first time a
  // short line from the kit says why)
  // (the number of all the buns stays, dimmed, for the take-away said next)
  await t.hands('Tap the pink tray', async () => { got.how = await w.tapOff(AT.drop.off, true); }, () => w.finish());
  return got.how;
}

/** The working on trays that match, for every child, right or wrong: both trays come again, the double is named
 *  on its buns with each tray's number, the child's own tap sends the pink tray off, and what is left is lit as it
 *  is said. Returns how the tap ended. */
async function working(t: Teller, w: DbackWorld, trays: Trays, line: 'first.show' | 'first.again' | 'alone.show', after: 'first.left' | 'alone.left'): Promise<Off> {
  const [a, b] = trays, s = line === 'first.again' ? AT.showAgain : AT.show;
  await t.sayWith(`ep.dback.${line}`, [[s.again[0], () => w.trayAgain(s.again[1])], [s.pairs, () => { w.light('pairs'); w.known('a', a); w.known('b', b); }], [s.all, () => w.known('ab', total(trays))]]);
  await t.sayWith('ep.dback.tap.off', [[0, () => w.light(null)]]);
  const how = await sendOff(t, w);
  await t.sayWith(`ep.dback.${after}`, [[AT.leftOn, () => w.light('a')]]);
  // (the take-away has been said from it: the number of all the buns goes)
  w.known('ab', null);
  return how;
}

/** the child's one tap for the bun with no partner, and how it ended */
async function findOdd(t: Teller, w: DbackWorld): Promise<Odd> {
  const got: { how: Odd } = { how: 'shown' };
  await t.hands('Tap that blue bun', async () => { got.how = await w.tapOdd(); }, () => w.finish());
  return got.how;
}

/** the line that answers a wrong tap for the bun with no partner by what it was on: a pink bun, the blue bun that
 *  had no candle a moment before (Sprout Bunny's candles went on from the last bun back), or another blue bun */
const missLine = (w: DbackWorld) => {
  const on = missedOn(w.missedAt() ?? -1, PAL, sameAsGone(PAL));
  return on === 'pink' ? 'odd.hint' : on === 'bare' ? 'odd.first' : 'odd.blue';
};
/** a miss line, with the tapped bun and its partner lit as it names them, and the light gone as it turns to the
 *  bun still to be found */
const sayMiss = (t: Teller, w: DbackWorld, line: keyof typeof AT.miss) =>
  t.sayWith(`ep.dback.${line}`, [[AT.miss[line][0], () => w.light('missed')], [AT.miss[line][1], () => w.light(null)]]);

/** Sprout Bunny's check, said whole on both endings and lit as it is said: the bun with no partner, the five pairs
 *  ("make ten"), the eleven, the pink tray going, and what is left */
const palWorking = (t: Teller, w: DbackWorld, s: typeof AT.found): Cue[] => [[0, () => t.thought('pal', null)], [s.odd, () => w.light('odd')], [s.pairs, () => w.light('pairs')],
  [s.all, () => w.known('ab', total(PAL))], [s.off[0], () => w.trayOff(s.off[1])], [s.a, () => w.light('a')], [s.left, () => w.known('a', left(PAL))]];

async function play(t: Teller, w: DbackWorld): Promise<Notes> {
  // The need: two trays that match, the pink tray going to the picnic, and a candle for each bun that stays.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith('ep.dback.intro', [[AT.intro.trays[0], () => w.trays(DEMO[0], DEMO[1], AT.intro.trays[1])], [AT.intro.a, () => w.known('a', DEMO[0])], [AT.intro.b, () => w.known('b', DEMO[1])],
    [AT.intro.pairs, () => w.light('pairs')]]);
  await t.sayWith('ep.dback.need', [[AT.need.pink, () => w.light('b')], [AT.need.stay, () => w.light('a')], [AT.need.candle[0], () => w.dress(1, AT.need.candle[1])], [AT.need.act, () => t.pal('act')]]);

  // Shown once, in the open: counting back from 10 is named as the long way and said, each pink bun lit with its
  // number from the last (rules 54 and 42), the double is lit on its pairs, and once "ten take away five" is said
  // the whole pink tray goes in one move: 5 went and 5 are left.
  t.beat(1);
  await t.sayWith('ep.dback.demo', [[0, () => w.topOff()], [AT.demo.pink, () => w.light('b')], [AT.demo.all, () => w.known('ab', total(DEMO))],
    ...AT.demo.count.map((at, i): Cue => [at, () => w.count(DEMO[1] - i, total(DEMO) - 1 - i, 'b')]), [AT.demo.pairs, () => { w.uncount(); w.light('pairs'); }]]);
  await t.sayWith('ep.dback.demo.go', [[AT.demoGo.off[0], () => { w.light(null); return w.trayOff(AT.demoGo.off[1]); }], [AT.demoGo.a, () => w.light('a')]]);

  // The child's try, with the blue buns under the cloth and only the number of all the buns in sight, so the
  // double is needed (rule 47): nothing is lit. Then the working on the trays, and the child's own tap.
  t.beat(2);
  await t.sayWith('ep.dback.turn', [[AT.turn.trays[0], () => w.trays(FIRST[0], FIRST[1], AT.turn.trays[1], 'cloth')], [AT.turn.all, () => w.known('ab', total(FIRST))]]);
  const first = await t.num('How many will be left?', 'ep.dback.how');
  t.myBet(String(first));
  const right = await tryIt(t, w, first, FIRST, 'first');
  if (first === wholeForPart(FIRST)) {
    // (this child gave the buddy's answer themselves and gets no buddy trays, so the whole reason is given here,
    // on their own trays: the six candles on the blue buns, the six with no bun, and the pink tray that went)
    await t.sayWith('ep.dback.both.why', [[AT.bothWhy.a, () => { w.known('ab', null); w.light('a'); }], [AT.bothWhy.loose, () => w.showLeft()], [AT.bothWhy.down, () => t.thought('buddy', null)]]);
  }
  const offs = [await working(t, w, FIRST, right ? 'first.again' : 'first.show', 'first.left')];
  t.myBet(null);
  await t.go('Next');

  // Sprout Bunny's idea: as many are left as go, on trays that do not match (6 blue under the cloth, 5 pink). Its
  // reason is said and its 5 is tried, from the last bun back, so the bun left bare is not the one the child is
  // then asked to find. Both trays come again, the candles lift, and the child taps the blue bun with no pink
  // partner; a wrong tap is answered by what it was on, and after a second the bun is shown kindly.
  t.beat(3);
  await t.sayWith('ep.dback.pal.in', [[AT.palIn.trays[0], () => { t.pal('hop'); return w.trays(PAL[0], PAL[1], AT.palIn.trays[1], 'cloth'); }], [AT.palIn.all, () => w.known('ab', total(PAL))],
    [AT.palIn.pink, () => { w.light('b'); w.known('b', gone(PAL)); }]]);
  t.pal('act');
  await t.sayWith('ep.dback.try.pal', [[AT.pal.thinks, () => t.thought('pal', String(sameAsGone(PAL)))], ...tryCues(w, sameAsGone(PAL), AT.pal.go, { order: 'last' })]);
  t.buddy('gasp');
  await t.sayWith('ep.dback.pal.bare', [[AT.bare, () => w.showLeft()]]);
  await t.sayWith('ep.dback.pal.ask', [[AT.palAsk[0], () => w.trayAgain(AT.palAsk[1])]]);
  // (a stop kept on purpose: a question and a job for the child's hands, with nothing moving until the child taps)
  let how = await findOdd(t, w);
  if (how === 'missed') {
    const line = missLine(w);
    await sayMiss(t, w, line);
    how = await findOdd(t, w);
    // (a second miss on the bun that had no candle is answered once, if it was not the first miss's line)
    if (how === 'missed' && line !== 'odd.first' && missLine(w) === 'odd.first') await sayMiss(t, w, 'odd.first');
  }
  if (how === 'found') { t.buddy('clap'); t.pal('happy'); await t.sayWith('ep.dback.pal.found', palWorking(t, w, AT.found)); }
  else await t.sayWith('ep.dback.pal.look', palWorking(t, w, AT.look));
  t.buddy('nod');
  await t.go('Next');

  // The buddy's idea: the double's total given for what is left (7 and 7 make 14, so 14). The double is right; its
  // 14 is tried, and 7 candles have no bun. Both trays come again in the open, the bubble comes down, and with no
  // number anywhere the child says which has 14 buns. A child whose own first number was 12 heard the reason on
  // their own trays and skips this.
  let last: Trays = BUDDY;
  if (first !== wholeForPart(FIRST)) {
    t.beat(4);
    await t.sayWith('ep.dback.buddy.in', [[AT.buddyIn.trays[0], () => w.trays(BUDDY[0], BUDDY[1], AT.buddyIn.trays[1], 'cloth')], [AT.buddyIn.all, () => w.known('ab', total(BUDDY))]]);
    t.buddy('think');
    await t.sayWith('ep.dback.try.buddy', [[AT.buddy.thinks, () => t.thought('buddy', `${left(BUDDY)} + ${gone(BUDDY)} = ${total(BUDDY)}`)], ...tryCues(w, wholeForPart(BUDDY), AT.buddy.go)]);
    t.buddy('shrug');
    await t.sayWith('ep.dback.buddy.over', [[AT.buddyOver, () => w.showLeft()]]);
    await t.sayWith('ep.dback.buddy.again', [[AT.buddyAgain[0], () => { t.thought('buddy', null); return w.trayAgain(AT.buddyAgain[1]); }]]);
    // (a stop kept on purpose: a question, with both trays in the open and no number standing)
    const pick = await t.pick(`Which has ${total(BUDDY)} buns?`, [{ id: 'one', text: 'One tray' }, { id: 'both', text: 'Both trays' }], 'ep.dback.buddy.ask');
    if (pick === 'both') {
      t.buddy('nod');
      await t.sayWith('ep.dback.buddy.both', [[AT.buddyBoth.all, () => { w.light('ab'); w.known('ab', total(BUDDY)); }], [AT.buddyBoth.off[0], () => w.trayOff(AT.buddyBoth.off[1])],
        [AT.buddyBoth.a, () => { w.light('a'); w.known('a', left(BUDDY)); }]]);
    } else {
      t.buddy('shrug');
      await t.sayWith('ep.dback.buddy.one', [[AT.buddyOne.a, () => { w.light('a'); w.known('a', left(BUDDY)); }], [AT.buddyOne.all, () => { w.light('ab'); w.known('ab', total(BUDDY)); }],
        [AT.buddyOne.off[0], () => w.trayOff(AT.buddyOne.off[1])], [AT.buddyOne.left, () => w.light('a')]]);
    }
    await t.go('Next');
  }

  // The child alone (rule 47): a child who was not right at first gets trays of their own under the cloth, asked
  // cold, and the working after with their own tap. Right there, the sum follows from those trays; wrong there,
  // one more pair, under the cloth too, so every child gets one right alone.
  if (first !== left(FIRST)) {
    t.beat(5);
    await t.sayWith('ep.dback.alone', [[AT.alone.trays[0], () => w.trays(ALONE[0], ALONE[1], AT.alone.trays[1], 'cloth')], [AT.alone.all, () => w.known('ab', total(ALONE))]]);
    const n = await t.num('How many will be left?', 'ep.dback.how');
    t.myBet(String(n));
    const ok = await tryIt(t, w, n, ALONE, 'alone');
    offs.push(await working(t, w, ALONE, 'alone.show', 'alone.left'));
    t.myBet(null);
    last = ALONE;
    if (!ok) {
      await t.go('Next');
      await t.sayWith('ep.dback.more', [[AT.more.trays[0], () => w.trays(MORE[0], MORE[1], AT.more.trays[1], 'cloth')], [AT.more.all, () => w.known('ab', total(MORE))]]);
      const m = await t.num('How many will be left?', 'ep.dback.how');
      t.myBet(String(m));
      // (wrong here too: the trays as they were, and the pairs lit; the working is in the sum's own two lines)
      if (!(await tryIt(t, w, m, MORE, 'alone'))) await t.sayWith('ep.dback.more.look', [[AT.moreLook.again[0], () => w.trayAgain(AT.moreLook.again[1])], [AT.moreLook.pairs, () => w.light('pairs')]]);
      t.myBet(null);
      last = MORE;
    }
  }

  // The written form comes last, from the trays this child worked on last, led in by words on every path: the
  // double as a sum, then the pink tray goes and the take-away is written under it. It stays until the child
  // moves on. Then each bun that stays gets its candle, and the ending says who sent the pink tray off.
  t.beat(6);
  const [a, b] = last;
  await t.sayWith(`ep.dback.sum.${a}`, [[AT.sum.again[0], () => w.trayAgain(AT.sum.again[1])], [AT.sum.write, () => { w.writeSum(a, b); w.light('ab'); }]]);
  await t.sayWith(`ep.dback.take.${a}`, [[AT.take.off[0], () => w.trayOff(AT.take.off[1])], [AT.take.a, () => w.light('a')], [AT.take.write, () => w.writeTake(total(last), gone(last), true)]]);
  await t.go('Next');
  t.buddy('jump');
  await t.sayWith(offs.includes('done') ? 'ep.dback.off' : 'ep.dback.off.we', [[AT.off[0], () => { t.pal('happy'); return w.dress(left(last), AT.off[1]); }]]);
  await t.wait(400);
  return { first };
}

/** The next day: trays of 16 that match, 8 and 8 (a double no lesson has shown), the blue buns under the cloth,
 *  asked cold; the number is tried, and the working comes after. */
async function check(t: Teller, w: DbackWorld) {
  await t.sayWith('ep.dback.check', [[AT.check.trays[0], () => w.trays(NEXT_DAY[0], NEXT_DAY[1], AT.check.trays[1], 'cloth')], [AT.check.all, () => w.known('ab', total(NEXT_DAY))]]);
  const n = await t.num('How many will be left?', 'ep.dback.how');
  t.myBet(String(n));
  await tryIt(t, w, n, NEXT_DAY, 'day');
  t.myBet(null);
  const [a, b] = NEXT_DAY;
  await t.sayWith('ep.dback.next.show', [[AT.nextShow.again[0], () => w.trayAgain(AT.nextShow.again[1])], [AT.nextShow.pairs, () => w.light('pairs')],
    [AT.nextShow.parts, () => { w.known('a', a); w.known('b', b); }], [AT.nextShow.all, () => w.known('ab', total(NEXT_DAY))]]);
  // (the number of all the buns stays, dimmed, until the take-away has been said from it)
  await t.sayWith('ep.dback.next.left', [[AT.nextLeft.off[0], () => w.trayOff(AT.nextLeft.off[1], true)], [AT.nextLeft.a, () => w.light('a')]]);
  w.known('ab', null);
  await t.go('Next');
  // (a stop kept on purpose: the trays leave after the last line, with nothing left to say over them)
  await w.clear(AT.drop.off);
}

export const DBACK_LESSON: BeatLesson<DbackWorld> = {
  id: 'doubles-back', title: 'Doubles Back', blurb: 'When one tray of a double goes, the other is left.', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a painted card of its own)
  art: 'learn/ep/card-buns.webp', voice: 'dback', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { frames: 2, topper: 'candles', candle: true, together: true, trayGoes: true, slips: DBACK_SLIPS }); },
  play, check,
  // (a wrong first answer is never printed as a plain statement: the right working stands beside it)
  card: n => [`Your first answer: ${n.first ?? '?'}. ${total(FIRST)} take away ${gone(FIRST)} is ${left(FIRST)}.`, 'When two trays match and one goes, as many buns are left as went.'],
};
