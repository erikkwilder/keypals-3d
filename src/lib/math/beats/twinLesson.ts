// Doubles, grade 1: a double is the same number two times (6 and 6), and when one group has one more (6 and 7)
// the sum is the double and one more: 6 + 7 = 6 + 6 + 1 = 12 + 1 = 13 (1.OA.C.6, whose own example this is).
//
// The need: Sprout Bunny is baking for a party where every friend gets one blue bun and one pink bun, so the
// child taps a pink partner onto the second tray for each blue bun, in the same place. Each bun needs one
// chocolate chip, so someone has to know how many buns there are. It is shown once (4 and 4, counted on to 8: a
// double; one more pink bun, 9; 9 chips, one for each bun). Then new trays of 6 and 6 come, with nothing counted,
// one more pink bun comes, and the child says how many: that many chips really come, one onto each bun, so a
// number too small leaves buns with none and a number too big leaves chips with no bun. Right or wrong, the
// working is then shown on the trays: the buns with a partner are the double, 6 and 6, 12, and the pink bun with
// no partner is one more, 13. The buddy's wrong idea (the double given as the answer, the one more forgotten: 7
// and 8 as 14) is tried with 14 chips, and the child taps the pink bun the buddy left out. Sprout Bunny's (the
// bigger number doubled and one more still added: 5 and 6 as 6 and 6 and one more, 13) is tried with 13 chips,
// two left over, and the child picks which double is really on the trays. A child who was not right at first
// finds the one more on a last pair of trays with a tap, and then works out how many. The sum is written last,
// row by row as it is said, and every bun gets its chip.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import { type Trays, TRAYS, bigDouble, countOn, double, forgotOne, meaning, pairs, total } from './twin';

/** each pair of trays, as [blue buns, pink buns] */
export const DEMO: Trays = TRAYS.demo, FIRST: Trays = TRAYS.first, BUDDY: Trays = TRAYS.buddy, PAL: Trays = TRAYS.pal, EXTRA: Trays = TRAYS.extra, NEXT_DAY: Trays = TRAYS.nextDay;
type Shown = 'p13' | 'p9';

/** what a light can go to: the blue buns, the pink buns, every bun, the buns with a partner in the same place on
 *  the other tray, the bun with none, or the bun a find-it tap last missed and its partner (null: no light) */
export type TwinLit = 'a' | 'b' | 'ab' | 'pairs' | 'odd' | 'missed' | null;
/** how the child's one tap for the pink bun with no partner ended: on that bun, on another, or with "Show me" */
export type Odd = 'found' | 'missed' | 'shown';

/** the short lines for a wrong tap while the child gives each blue bun a partner (three/slips.ts): heard once
 *  each, then only the shake */
export const TWIN_SLIPS: Slips = { match: { place: 'ep.twin.slip.place', first: 'ep.twin.slip.blue' } };

/** What's on the table in this lesson (three/frameKit.ts with two frames as two trays, and chocolate chips): a
 *  tray of 10 places for blue buns and one for pink buns, side by side (one under the other on a phone), and a
 *  place's partner is the same place on the other tray. Each call plays and resolves when it's over. */
export interface TwinWorld extends World {
  /** two trays slide onto the table, `a` blue buns in the first one's first places and `b` pink buns in the
   *  second one's first places; trays that were there leave at once, with everything on and beside them (`over`:
   *  it takes that many seconds, never quicker than usual) */
  trays(a: number, b: number, over?: number): Promise<void>;
  /** `n` blue buns come one after another into the first empty places (`over`) */
  fill(n: number, over?: number): Promise<void>;
  /** one more pink bun slides onto the second tray, into its next empty place; the lights and numbers stay (`over`) */
  oneMore(over?: number): Promise<void>;
  /** the number of one colour's buns, which is known and not counted, stands by their tray in their colour */
  known(c: 'a' | 'b', n: number): void;
  /** the light goes to the `k`th bun of a colour (the pink ones unless said), and the number `n` stands by it */
  count(k: number, n: number, c?: 'a' | 'b'): void;
  /** a real try: `n` chocolate chips come one after another, one onto each bun that has none, blue buns first
   *  (pink buns first with `order` 'b'); a chip with no bun stops in a row in front of the trays (`over`). A
   *  count's numbers go */
  top(n: number, over?: number, order?: 'a' | 'b'): Promise<void>;
  /** the story's own chips, put on by Sprout Bunny: the same movement as `top` */
  dress(n: number, over?: number): Promise<void>;
  /** every chip lifts away, from the buns and from the row in front; the rings go */
  topOff(): Promise<void>;
  /** yellow rings on the blue buns, the pink buns, every bun, the buns with a partner, the bun with none, which
   *  hops, or the bun a find-it tap last missed and its partner (null: none) */
  light(what: TwinLit): void;
  /** a red ring on what is left over: each bun with no chip, or each chip with no bun */
  showLeft(): Promise<void>;
  /** the child's taps give each blue bun a pink partner: a tap on an empty place across from a blue bun brings
   *  a pink bun there with the next number, heard; any other tap shakes, and the first time of each kind a short
   *  line says why (TWIN_SLIPS). A moment after the last the numbers go */
  tapMatch(): Promise<void>;
  /** the child's one tap for the pink bun with no partner; any other bun shakes and ends it too */
  tapOdd(): Promise<Odd>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the sum stands over the trays: a + b = their total, each number in its buns' colour, and `under` it the
   *  double and one more; the numbers by the buns and the trays go. `rows`: how much is written so far (1: a + b
   *  alone; each one more: the next line under it; then the answer) */
  writeSum(a: number, b: number, under?: string[], rows?: number): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line. A picture: the second its words begin. A movement: [the
// second it begins, how many seconds it takes], so that it ends with the line. Nothing is recorded yet: every
// second is an estimate at 2.6 words a second after 0.3 s, to be read off the clip's word times once it is. A
// known number stands at a fixed place by its tray, so it comes when its tray has come to rest.
const AT = {
  /** "is baking", the two empty trays; "Here are four blue buns" */
  intro: { trays: [1.1, 1.4], fill: [6.8, 2] }, // TODO retime after recording
  /** "every blue bun" */
  match: 2.6, // TODO retime after recording
  /** "one chocolate chip"; "on both trays" */
  need: { chip: [1.5, 0.8], both: 7.6 }, // TODO retime after recording
  /** "Four blue buns"; "four pink buns"; "two times"; "from four"; each count word; "Four and four make" */
  demo: { a: 0.3, b: 1.8, double: 4.1, from: 7.6, count: [8.4, 8.8, 9.1, 9.5], makes: 9.9 }, // TODO retime after recording
  /** "one more pink bun comes"; "The double"; "one more is"; "nine" */
  demoMore: { one: [3, 1.5], double: 4.9, more: 8, all: 9.1 }, // TODO retime after recording
  /** "brings nine chips, one for each bun" */
  demoChips: [1.5, 2.6], // TODO retime after recording
  /** "Here are new trays", at rest by "six buns on each", where the two 6s come */
  turn: { trays: [0.3, 1.4], known: 2.2 }, // TODO retime after recording
  /** "one more pink bun comes" */
  turnMore: [0.7, 1.5], // TODO retime after recording
  /** "get as many chips as you said, and put one on each bun" */
  you: [0.3, 5.4], // TODO retime after recording
  /** "your buddy thinks twelve"; "get twelve chips, and put one on each bun" */
  both: { thinks: 1.8, top: [3.8, 3.8] }, // TODO retime after recording
  /** the words that point at what is left over: "Look, not every bun", "look, not every chip", "each bun needs a chip" */
  left: { few: 3.4, over: 3.4, zero: 3.4 }, // TODO retime after recording
  /** "The double, six and six"; "makes twelve"; "one more pink bun came"; "thirteen" */
  bothWhy: { pairs: 0.3, double: 2.2, odd: 3.8, all: 9.9 }, // TODO retime after recording
  /** "Every blue bun has a pink partner"; "makes twelve" (or eight); "One pink bun has no partner"; "thirteen" (or nine) */
  show: {
    p13: { pairs: 1.5, double: 6.1, odd: 6.8, all: 11.1 }, // TODO retime after recording
    p9: { pairs: 1.5, double: 6.1, odd: 6.8, all: 11.1 }, // TODO retime after recording
  } as Record<Shown, { pairs: number; double: number; odd: number; all: number }>,
  /** "Here are", at rest by "seven blue buns"; "eight pink"; "seven and seven make fourteen"; "Let's try your buddy's fourteen chips" */
  buddy: { trays: [0.2, 0.9], a: 1.1, b: 2.6, idea: 4.5, top: [7.6, 2.3] }, // TODO retime after recording
  /** "one bun has none" */
  bare: 2.2, // TODO retime after recording
  /** "Not that one" */
  hint: 0.3, // TODO retime after recording
  /** "Seven and seven"; "make fourteen"; "this bun is one more"; "Fifteen" */
  found: { double: 0.7, makes: 1.8, odd: 3, all: 4.9 }, // TODO retime after recording
  /** "This pink bun"; then as in `found` */
  look: { odd: 1.5, double: 4.1, makes: 5.3, more: 6.5, all: 8.4 }, // TODO retime after recording
  /** "Here are", at rest by "five blue buns"; "six pink"; "six and six make twelve, and one more"; "Let's try Sprout Bunny's thirteen chips" */
  pal: { trays: [0.2, 0.9], a: 1.1, b: 2.6, idea: 4.5, top: [8.4, 2.3] }, // TODO retime after recording
  /** "two chips are left over" */
  palOver: 2.6, // TODO retime after recording
  /** "only five blue buns"; "Five and five make"; "ten"; "one more"; "eleven" */
  small: { a: 2.6, double: 4.1, makes: 5.7, odd: 6.5, all: 7.6 }, // TODO retime after recording
  /** "there are only five"; "So the double here"; "ten"; "one more"; "eleven" */
  big: { a: 4.5, double: 6.1, makes: 9.9, odd: 10.7, all: 11.8 }, // TODO retime after recording
  /** "Here are new trays", at rest by "Three blue buns"; "four pink" */
  alone: { trays: [0.3, 1.2], a: 3, b: 4.5 }, // TODO retime after recording
  /** "That pink bun" */
  aloneFound: 0.7, // TODO retime after recording
  /** "This pink bun" */
  aloneLook: 1.5, // TODO retime after recording
  /** "The double, three and three"; "makes six"; "The pink bun with no partner"; "seven" */
  why: { pairs: 0.3, double: 2.2, odd: 3, all: 8.8 }, // TODO retime after recording
  /** the same for sum.5 and sum.3, each row written as it is said: "Five plus six"; "five plus five"; "one more";
   *  "Ten plus one"; "makes eleven" */
  sum: { ab: 2.6, double: 4.1, odd: 5.7, ten: 6.5, all: 7.6 }, // TODO retime after recording
  /** "every bun gets its chip"; "Sprout Bunny's own" */
  off: { top: [5.3, 1.5], odd: 7.6 }, // TODO retime after recording
  /** "two new trays", at rest by "Four blue buns"; "five pink" */
  check: { trays: [1.5, 1.2], a: 3, b: 4.5 }, // TODO retime after recording
};

/** the words a run of the lesson can say, all of them: the script's lines, and the two the kit asks for when a
 *  tap goes wrong while the child gives each blue bun a partner (TWIN_SLIPS) */
export const TWIN_LINES = ['intro', 'match', 'need', 'demo', 'demo.more', 'demo.chips', 'turn', 'turn.more', 'how', 'try.you', 'try.both', 'right', 'few', 'over', 'try.zero', 'zero',
  'both.why', 'p13.show', 'try.buddy', 'buddy.bare', 'buddy.ask', 'odd.hint', 'buddy.found', 'buddy.look', 'try.pal', 'pal.over', 'pal.ask', 'pal.small', 'pal.big',
  'alone', 'alone.found', 'alone.look', 'alone.how', 'alone.right', 'alone.why', 'sum.5', 'sum.3', 'off', 'check', 'p9.show', 'slip.place', 'slip.blue'].map(k => `ep.twin.${k}`);

/** The child's number of buns: say whose it is, act it out whatever it is (that many chips, one onto each bun),
 *  say what it showed. On the first trays a number that is the buddy's too is tried once for the two of them; on
 *  the child's own last trays being right gets its own words. True when every bun has a chip and none is left. */
async function tryIt(t: Teller, w: TwinWorld, n: number, trays: Trays, where: 'first' | 'alone' | 'day'): Promise<boolean> {
  if (n === 0) {
    // (a stop kept on purpose: nothing is coming, so there is no movement to put under these words)
    await t.sayWith('ep.twin.try.zero', [[0, () => w.top(0)]]);
    t.buddy('shrug');
    await t.sayWith('ep.twin.zero', [[AT.left.zero, () => w.showLeft()]]);
    return false;
  }
  if (where === 'first' && n === forgotOne(trays)) {
    t.buddy('think');
    await t.sayWith('ep.twin.try.both', [[AT.both.thinks, () => t.thought('buddy', String(n))], [AT.both.top[0], () => w.top(n, AT.both.top[1])]]);
  } else await t.sayWith('ep.twin.try.you', [[AT.you[0], () => w.top(n, AT.you[1])]], n);
  const m = meaning(n, total(trays));
  if (m.kind === 'right') { t.buddy('cheer'); t.pal('happy'); await t.say(where === 'alone' ? 'ep.twin.alone.right' : 'ep.twin.right', n); return true; }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  // (what is left over is ringed at the words that point to it, not before: the line is its picture's reason)
  await t.sayWith(`ep.twin.${m.kind}`, [[AT.left[m.kind], () => w.showLeft()]], n);
  return false;
}

/** the working on trays that hold a double and one more, lit as it is said: the buns with a partner are the
 *  double, whose number stands by the double's last pink bun, and the pink bun with no partner is one more, the
 *  total by it. A wrong number's chips go at the line's start; the right child's stay on their buns */
const working = (w: TwinWorld, trays: Trays, s: { pairs: number; double: number; odd: number; all: number }, right: boolean): Cue[] => [
  ...(right ? [] : [[0, () => w.topOff()] as Cue]), [s.pairs, () => w.light('pairs')], [s.double, () => w.count(pairs(trays), double(trays))],
  [s.odd, () => w.light('odd')], [s.all, () => w.count(pairs(trays) + 1, total(trays))]];

/** "How many buns?" on trays whose double has been counted on (the first trays) or that came whole (the next
 *  day): the child's number is acted out, and then, right or wrong, the working is shown on the trays. It stays
 *  until the child taps Next. Returns their number. */
async function howMany(t: Teller, w: TwinWorld, trays: Trays, shown: Shown, where: 'first' | 'day'): Promise<number> {
  const n = await t.num('How many buns?', 'ep.twin.how');
  t.myBet(String(n));
  const right = await tryIt(t, w, n, trays, where);
  t.myBet(null);
  if (where === 'first' && n === forgotOne(trays)) {
    // (this child gave the buddy's answer themselves and gets no buddy trays, so the whole reason is given here,
    // on their own trays, and it is the working: the chips go, the double is lit and its number put by it as it
    // is named, then the pink bun that came after it, and the total by that bun. The working line is not said
    // after it, or this child would hear the double twice in a row)
    await t.sayWith('ep.twin.both.why', [[0, () => t.thought('buddy', null)], ...working(w, trays, AT.bothWhy, false)]);
  } else await t.sayWith(`ep.twin.${shown}.show`, working(w, trays, AT.show[shown], right));
  await t.go('Next');
  return n;
}

/** the child's one tap for the pink bun with no partner, and how it ended */
async function findOdd(t: Teller, w: TwinWorld): Promise<Odd> {
  const got: { how: Odd } = { how: 'shown' };
  await t.hands('Tap that pink bun', async () => { got.how = await w.tapOdd(); }, () => w.finish());
  return got.how;
}

/** the find-it tap with its second go: a first wrong tap gets a hint, with the tapped bun and its partner lit
 *  as it names them, and no other ring, so the hint does not leave the answer as the one bun without a ring */
async function findOddTwice(t: Teller, w: TwinWorld): Promise<Odd> {
  // (a stop kept on purpose: a question and a job for the child's hands, with nothing moving until the child
  // taps. After a second wrong tap, or "Show me", the bun is shown kindly in the next line)
  const how = await findOdd(t, w);
  if (how !== 'missed') return how;
  await t.sayWith('ep.twin.odd.hint', [[AT.hint, () => w.light('missed')]]);
  return findOdd(t, w);
}

async function play(t: Teller, w: TwinWorld): Promise<Notes> {
  // The need: every friend gets a blue bun and a pink bun, so the child gives each blue bun a pink partner in the
  // same place with their own taps (a count word heard at each). Then why anyone wants to know how many buns.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith('ep.twin.intro', [[AT.intro.trays[0], () => w.trays(0, 0, AT.intro.trays[1])], [AT.intro.fill[0], () => w.fill(DEMO[0], AT.intro.fill[1])]]);
  await t.sayWith('ep.twin.match', [[AT.match, () => w.light('a')]]);
  // (a stop kept on purpose: a job for the child's hands. A wrong tap shakes, and the first of each kind gets one
  // short line from the kit)
  await t.hands('Tap a place for each pink bun', () => w.tapMatch(), () => w.finish());
  t.buddy('clap');
  await t.sayWith('ep.twin.need', [[AT.need.chip[0], () => w.dress(1, AT.need.chip[1])], [AT.need.both, () => w.light('ab')]]);

  // Shown once, on the child's own trays: what is there, then its name (rule 49), then the double counted on, one
  // more pink bun, and that many chips, one for each bun. Each number is lit on its buns as it is said; the known
  // numbers come with the words.
  t.beat(1);
  await t.sayWith('ep.twin.demo', [[0, () => w.topOff()], [AT.demo.a, () => { w.light('a'); w.known('a', DEMO[0]); }], [AT.demo.b, () => { w.light('b'); w.known('b', DEMO[0]); }],
    [AT.demo.double, () => w.light('pairs')], [AT.demo.from, () => w.light('a')], ...countOn(DEMO[0], DEMO[0]).map((k, i): Cue => [AT.demo.count[i], () => w.count(i + 1, k)]),
    [AT.demo.makes, () => w.light('pairs')]]);
  t.pal('happy');
  // (the count's numbers stay as the one more pink bun comes: its 9 stands beside the 8. The pink tray's known
  // number changes as the bun lands, not before)
  await t.sayWith('ep.twin.demo.more', [[AT.demoMore.one[0], () => w.oneMore(AT.demoMore.one[1]).then(() => w.known('b', DEMO[1]))],
    [AT.demoMore.double, () => w.light('pairs')], [AT.demoMore.more, () => w.light('odd')], [AT.demoMore.all, () => w.count(DEMO[1], total(DEMO))]]);
  // (what knowing how many is for: that many chips, one on each bun and none left over)
  await t.sayWith('ep.twin.demo.chips', [[AT.demoChips[0], () => w.dress(total(DEMO), AT.demoChips[1])]]);

  // The child's try, asked cold, and the working. New trays of 6 and 6 come with nothing counted and nothing
  // lit, and one more pink bun comes: the double and the one more are the child's to work out (the demo has just
  // shown 4 and 4 and one more), and the working gives the double after.
  t.beat(2);
  await t.sayWith('ep.twin.turn', [[AT.turn.trays[0], () => w.trays(FIRST[0], FIRST[0], AT.turn.trays[1])], [AT.turn.known, () => { w.known('a', FIRST[0]); w.known('b', FIRST[0]); }]]);
  await t.sayWith('ep.twin.turn.more', [[AT.turnMore[0], () => w.oneMore(AT.turnMore[1]).then(() => w.known('b', FIRST[1]))]]);
  const first = await howMany(t, w, FIRST, 'p13', 'first');

  // The buddy's idea: the double is the answer and the one more is forgotten (7 and 8 as 7 and 7, 14). The
  // double is right, and the 7 blue buns are lit as the buddy says it (not every bun with a partner, which would
  // leave the answer as the one bun without a ring); then its 14 is really tried. The chips go on the pink buns
  // first, so the bun they leave bare is a blue one, not the pink bun the child is about to look for. The chips
  // and the red ring go as the question begins, and the child finds the pink bun with no partner with a tap that
  // can be wrong. A child whose own first number was 12 has heard the reason on their own trays.
  if (first !== forgotOne(FIRST)) {
    t.beat(3);
    t.buddy('think');
    await t.sayWith('ep.twin.try.buddy', [[AT.buddy.trays[0], () => w.trays(BUDDY[0], BUDDY[1], AT.buddy.trays[1])], [AT.buddy.a, () => w.known('a', BUDDY[0])], [AT.buddy.b, () => w.known('b', BUDDY[1])],
      [AT.buddy.idea, () => { w.light('a'); t.thought('buddy', `${pairs(BUDDY)} + ${pairs(BUDDY)} = ${forgotOne(BUDDY)}`); }],
      [AT.buddy.top[0], () => { w.light(null); return w.top(forgotOne(BUDDY), AT.buddy.top[1], 'b'); }]]);
    t.buddy('shrug');
    await t.sayWith('ep.twin.buddy.bare', [[AT.bare, () => w.showLeft()]]);
    await t.sayWith('ep.twin.buddy.ask', [[0, () => w.topOff()]]);
    const how = await findOddTwice(t, w);
    t.buddy('oops');
    if (how === 'found') {
      await t.sayWith('ep.twin.buddy.found', [[0, () => t.thought('buddy', null)], [AT.found.double, () => w.light('pairs')], [AT.found.makes, () => w.count(pairs(BUDDY), double(BUDDY))],
        [AT.found.odd, () => w.light('odd')], [AT.found.all, () => w.count(BUDDY[1], total(BUDDY))]]);
    } else {
      await t.sayWith('ep.twin.buddy.look', [[0, () => t.thought('buddy', null)], [AT.look.odd, () => w.light('odd')], [AT.look.double, () => w.light('pairs')],
        [AT.look.makes, () => w.count(pairs(BUDDY), double(BUDDY))], [AT.look.more, () => w.light('odd')], [AT.look.all, () => w.count(BUDDY[1], total(BUDDY))]]);
    }
    t.buddy('nod');
    await t.go('Next');
  }

  // Sprout Bunny's idea: the bigger number doubled, and one more still added (5 and 6 as 6 and 6 and one more,
  // 13), which counts the one more twice. Its 13 is really tried: two chips are left over. The chips and their
  // red rings stay while the child picks which double is really on the trays (they do not say which); then the
  // reason, lit as it is said. Every child meets it, a child who said 15 at first too.
  t.beat(4);
  t.pal('act');
  await t.sayWith('ep.twin.try.pal', [[AT.pal.trays[0], () => w.trays(PAL[0], PAL[1], AT.pal.trays[1])], [AT.pal.a, () => w.known('a', PAL[0])], [AT.pal.b, () => w.known('b', PAL[1])],
    [AT.pal.idea, () => { w.light('b'); t.thought('pal', `${PAL[1]} + ${PAL[1]} + 1 = ${bigDouble(PAL)}`); }], [AT.pal.top[0], () => { w.light(null); return w.top(bigDouble(PAL), AT.pal.top[1]); }]]);
  t.buddy('gasp');
  await t.sayWith('ep.twin.pal.over', [[AT.palOver, () => w.showLeft()]]);
  const pick = await t.pick('Which double is on the trays?', [{ id: 'small', text: `${PAL[0]} and ${PAL[0]}` }, { id: 'big', text: `${PAL[1]} and ${PAL[1]}` }], 'ep.twin.pal.ask');
  const s = pick === 'small' ? AT.small : AT.big;
  if (pick === 'small') { t.buddy('nod'); t.pal('happy'); } else t.buddy('shrug');
  await t.sayWith(`ep.twin.pal.${pick === 'small' ? 'small' : 'big'}`, [[0, () => { t.thought('pal', null); return w.topOff(); }], [s.a, () => w.light('a')], [s.double, () => w.light('pairs')],
    [s.makes, () => w.count(pairs(PAL), double(PAL))], [s.odd, () => w.light('odd')], [s.all, () => w.count(PAL[1], total(PAL))]]);
  await t.go('Next');

  // The child alone (rule 47): a child who was not right at first finds the one more on new trays with their own
  // tap, told first what the tap is for, and works out how many: the double is not named, and the bun found is
  // the only one lit while the question is open. Right or wrong, the working comes after. A child who was right
  // goes on.
  t.beat(5);
  let last: Trays = PAL;
  if (first !== total(FIRST)) {
    await t.sayWith('ep.twin.alone', [[AT.alone.trays[0], () => w.trays(EXTRA[0], EXTRA[1], AT.alone.trays[1])], [AT.alone.a, () => w.known('a', EXTRA[0])], [AT.alone.b, () => w.known('b', EXTRA[1])]]);
    const how = await findOddTwice(t, w);
    if (how === 'found') { t.buddy('clap'); await t.sayWith('ep.twin.alone.found', [[AT.aloneFound, () => w.light('odd')]]); }
    else await t.sayWith('ep.twin.alone.look', [[AT.aloneLook, () => w.light('odd')]]);
    const n = await t.num('How many buns?', 'ep.twin.alone.how');
    t.myBet(String(n));
    const right = await tryIt(t, w, n, EXTRA, 'alone');
    t.myBet(null);
    if (right) t.buddy('clap');
    // (the chips go at the line's start whatever the number was: the working stands by the buns, and in the
    // ending every bun gets its chip from Sprout Bunny)
    await t.sayWith('ep.twin.alone.why', working(w, EXTRA, AT.why, false));
    last = EXTRA;
  }

  // The written form comes last, from the trays on the table, led in by words on every path: the sum with the
  // double and one more under it, each row written as it is said and each part lit on its buns as it is read,
  // the answer last of all. It stays until the child moves on.
  t.beat(6);
  const [a, b] = last, rows = [`${a} + ${a} + 1`, `${double(last)} + 1`];
  await t.sayWith(`ep.twin.sum.${a}`, [[AT.sum.ab, () => { w.writeSum(a, b, rows, 1); w.light('ab'); }], [AT.sum.double, () => { w.writeSum(a, b, rows, 2); w.light('pairs'); }],
    [AT.sum.odd, () => w.light('odd')], [AT.sum.ten, () => w.writeSum(a, b, rows, 3)], [AT.sum.all, () => { w.writeSum(a, b, rows, 4); w.light('ab'); }]]);
  await t.go('Next');

  // This story's own ending: every bun gets its chip, the one more bun last of all lit, Sprout Bunny's own.
  t.buddy('jump');
  await t.sayWith('ep.twin.off', [[AT.off.top[0], () => w.dress(total(last), AT.off.top[1])], [AT.off.odd, () => { w.light('odd'); t.pal('happy'); }]]);
  await t.wait(400);
  return { first };
}

/** The next day: the demo's own trays come whole, 4 blue buns and 5 pink, with nothing counted for the child:
 *  what was shown once is theirs to work out. */
async function check(t: Teller, w: TwinWorld) {
  await t.sayWith('ep.twin.check', [[AT.check.trays[0], () => w.trays(NEXT_DAY[0], NEXT_DAY[1], AT.check.trays[1])], [AT.check.a, () => w.known('a', NEXT_DAY[0])], [AT.check.b, () => w.known('b', NEXT_DAY[1])]]);
  await howMany(t, w, NEXT_DAY, 'p9', 'day');
  // (a stop kept on purpose: the trays leave after the last line, with nothing left to say over them)
  await w.clear();
}

export const TWIN_LESSON: BeatLesson<TwinWorld> = {
  id: 'doubles', title: 'Doubles', blurb: 'The same number two times, and one more.', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a painted card of its own)
  art: 'learn/ep/card-buns.webp', voice: 'twin', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { frames: 2, topper: 'chocolate chips', chip: true, slips: TWIN_SLIPS }); },
  play, check,
  card: n => [`Your first answer: ${n.first ?? '?'} buns for ${FIRST[0]} blue and ${FIRST[1]} pink`, 'A double is the same number two times. A double and one more is one more than the double.'],
};
