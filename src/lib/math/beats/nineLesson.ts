// Plus 10 and Plus 9, grade 1: a full tray and some more is a teen number that needs no counting (10 + 4 = 14),
// and 9 and some more becomes that when one bun is moved over to fill the tray: 9 + 5 = 9 + 1 + 4 = 10 + 4 = 14
// (1.OA.C.6, making ten; 1.NBT.B.2b). A bun that moves is still one bun, counted once, on the tray where it is now.
//
// The need: Sprout Bunny is baking birthday buns, and each bun gets one candle, so someone has to know how many
// buns are on the two trays. It is shown once (9 blue and 7 pink: a full tray is 10, and adding more to 10 is
// easy, so one pink bun moves over; 10 and 6 make 16). Then the child has 9 and 5, told only to make them easy to
// add and say how many, with nothing lit and no hand: the move is theirs to choose, and "Show me" can make it.
// That many candles really come, one onto each bun, so a number too small leaves buns with none and a number too
// big leaves candles with no bun. Right or wrong, the working is then shown on the trays: the full tray is 10,
// with the pink bun that moved, and the other tray now has 4. The buddy's wrong idea (the bun that moved added
// twice: 9 and 8 as 10 and 8, 18) is tried with 18 candles, and the child taps the bun added two times. Sprout
// Bunny's (the bun that moved left out: 9 and 3 as 9 and 2, 11) is tried with 11 candles, and the child picks
// how many buns are on the first tray now. A child who was not right at first makes the move alone on 9 and 4,
// the same way, and then says how many. The sum is written last on the child's own last trays (a child who was
// right gets their 9 and 5 back), row by row as it is said, and every bun gets its candle. The next day asks
// cold: the move is the child's to think of, and the working makes it after. A child who is wrong on 9 and 4
// gets no more trays that day: the next day is their second try.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import { type Trays, TEN, TRAYS, countedTwice, leftOut, meaning, rest, total } from './nine';

/** each pair of trays, as [blue buns, pink buns] before any bun has moved */
export const DEMO: Trays = TRAYS.demo, FIRST: Trays = TRAYS.first, BUDDY: Trays = TRAYS.buddy, PAL: Trays = TRAYS.pal, EXTRA: Trays = TRAYS.extra, NEXT_DAY: Trays = TRAYS.nextDay;

/** what a light can go to: the blue buns, the pink buns (the one that moved among them), every bun, the first
 *  tray's empty place, every bun on the first tray, every bun on the second tray, or the bun that moved over
 *  (null: no light) */
export type NineLit = 'a' | 'b' | 'ab' | 'gap' | 'first' | 'second' | 'moved' | null;
/** how the child's one tap for the bun that moved ended: on that bun, on another, or with "Show me" */
export type Found = 'found' | 'missed' | 'shown';

/** the short lines for a wrong tap while the child moves a pink bun over (three/slips.ts): heard once each, then
 *  only the shake */
export const NINE_SLIPS: Slips = { move: { blue: 'ep.nine.slip.blue', place: 'ep.nine.slip.place' } };

/** What's on the table in this lesson (three/frameKit.ts with two frames as two trays, and birthday candles): a
 *  tray of 10 places with 9 blue buns, and one with pink buns in its first places, side by side (one under the
 *  other on a phone). Each call plays and resolves when it's over. */
export interface NineWorld extends World {
  /** two trays slide onto the table, `a` blue buns in the first one's first places and `b` pink buns in the
   *  second one's first places; trays that were there leave at once, with everything on and beside them (`over`:
   *  it takes that many seconds, never quicker than usual; `moved`: they come back as the child left them, the
   *  last pink bun already in the first tray's empty place) */
  trays(a: number, b: number, over?: number, moved?: boolean): Promise<void>;
  /** the last pink bun on the second tray lifts and crosses into the first tray's empty place, and stays pink;
   *  the trays' numbers go as it lifts, and a light that was on goes as it lands (`over`: up to 3 s) */
  moveOver(over?: number): Promise<void>;
  /** a tray's number, which is known and not counted, stands by it ('a': the first tray, 'b': the second), in
   *  its buns' colour; once a bun has moved, the full tray's number is in neither colour */
  known(c: 'a' | 'b', n: number): void;
  /** a real try: `n` candles come one after another, one onto each bun that has none, in the order of the
   *  places (the first tray's first); a candle with no bun stops in a row in front of the trays (`over`) */
  top(n: number, over?: number): Promise<void>;
  /** the story's own candles, put on by Sprout Bunny: the same movement as `top` */
  dress(n: number, over?: number): Promise<void>;
  /** every candle lifts away, from the buns and from the row in front; the rings go */
  topOff(): Promise<void>;
  /** yellow rings on the blue buns, the pink buns, every bun, the first tray's empty place, the first tray's
   *  buns, the second tray's buns, or the bun that moved, which hops (null: none) */
  light(what: NineLit): void;
  /** a red ring on what is left over: each bun with no candle, or each candle with no bun */
  showLeft(): Promise<void>;
  /** the child's tap on a pink bun on the second tray moves it over, as `moveOver` does; any other tap shakes,
   *  and the first time of each kind a short line says why (NINE_SLIPS). No hand points at a bun, and a second
   *  wrong tap brings "Show me" at once. Over when the bun has landed */
  tapMove(): Promise<void>;
  /** the child's one tap for the bun that moved; any other bun shakes and ends it too */
  tapMoved(): Promise<Found>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the sum stands over the trays: a + b = their total, each number in its buns' colour, and `under` it the full
   *  tray and the rest; the trays' numbers go. `rows`: how much is written so far (1: a + b alone; 2: the line
   *  under it; 3: the answer) */
  writeSum(a: number, b: number, under?: string[], rows?: number): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line. A picture: the second its words begin. A movement: [the
// second it begins, how many seconds it takes], so that it ends with the line. Nothing is recorded yet: every
// second is an estimate at 2.6 words a second after 0.3 s, to be read off the clip's word times once it is. A
// known number stands at a fixed place by its tray, so it comes when its tray has come to rest.
const AT = {
  /** "is baking", the two trays; "one candle"; "on the two trays" */
  intro: { trays: [1.1, 1.4], candle: [3.8, 0.8], both: 7.6 }, // TODO retime after recording
  /** "nine blue buns"; "seven pink"; "A full tray" (the empty place it needs); "moves one pink bun over", slowly,
   *  to end with the line */
  demo: { a: 1.8, b: 3.4, gap: 4.1, move: [9.9, 3] }, // TODO retime after recording
  /** "The first tray is full"; "so it has ten"; "The other tray"; "Ten and six" */
  demoFull: { first: 0.3, ten: 2.6, second: 4.1, both: 6.1 }, // TODO retime after recording
  /** "Your turn", at rest by "nine blue buns"; "five pink" */
  turn: { trays: [0.3, 1.4], a: 1.8, b: 3.4 }, // TODO retime after recording
  /** "Let's bring as many candles as you said, and stand one on each bun" */
  you: [0.3, 5.4], // TODO retime after recording
  /** "your buddy thinks" or "Sprout Bunny thinks"; "Let's bring fifteen (thirteen) candles" */
  both: { thinks: 1.8, top: [3.8, 3.8] }, // TODO retime after recording
  palboth: { thinks: 1.8, top: [3.8, 3.8] }, // TODO retime after recording
  /** the words that point at what is left over: "look", "look at all the buns", ten.why's "the other tray" */
  left: { few: 3, over: 3, zero: 0.7, ten: 5.7 }, // TODO retime after recording
  /** "one bun was counted"; "in the full tray now"; "not on the other tray" */
  bothWhy: { moved: 2.6, first: 7.2, second: 10.3 }, // TODO retime after recording
  /** "one bun was left out"; "in the first tray now" */
  palbothWhy: { moved: 2.6, first: 8.8 }, // TODO retime after recording
  /** p14.show: "The full tray is ten"; "the pink bun that moved"; "The other tray"; "Ten and four" */
  p14: { ten: 0.3, moved: 2.6, second: 4.5, both: 6.8 }, // TODO retime after recording
  /** p15.show: "One pink bun moves over"; "so it has ten"; "The other tray"; "Ten and five" */
  p15: { move: [2.2, 1.2], ten: 6.1, second: 7.6, both: 9.9 }, // TODO retime after recording
  /** "Here are", at rest by "nine blue buns"; "eight pink"; "moves one over"; "thinks"; "Let's try your buddy's eighteen candles" */
  buddy: { trays: [0.2, 0.9], a: 1.1, b: 2.6, move: [4.1, 1.2], idea: 5.7, top: [10.3, 2.3] }, // TODO retime after recording
  /** buddy.over: "look" */
  over: 2.6, // TODO retime after recording
  /** "on the full tray" */
  hint: 8.8, // TODO retime after recording
  /** "with the full tray"; "again with the pink buns"; "The other tray has only"; "Ten and seven" */
  found: { first: 3, b: 4.9, second: 6.8, both: 9.1 }, // TODO retime after recording
  /** "It is this pink bun"; then as in `found` */
  look: { moved: 0.3, first: 3.8, b: 5.7, second: 7.6, both: 9.9 }, // TODO retime after recording
  /** "Here are", at rest by "nine blue buns"; "three pink"; "moves one over"; "thinks nine on the first tray";
   *  "two on the other"; "Let's try Sprout Bunny's eleven candles" */
  pal: { trays: [0.2, 0.9], a: 1.1, b: 2.6, move: [4.1, 1.2], idea: 5.7, second: 8.4, top: [10.7, 2.3] }, // TODO retime after recording
  /** pal.bare: "look" */
  bare: 3.4, // TODO retime after recording
  /** "The pink bun that moved in"; "filled the tray"; "Ten and two" */
  palTen: { moved: 1.1, first: 3.4, second: 6.8 }, // TODO retime after recording
  /** "There were nine"; "a pink bun moved in"; "it has ten now"; "Ten and two" */
  palNine: { a: 0.3, moved: 2.2, first: 6.1, second: 9.9 }, // TODO retime after recording
  /** "This one is all yours", at rest by "nine blue buns"; "four pink" */
  alone: { trays: [0.3, 1.4], a: 3, b: 4.5 }, // TODO retime after recording
  /** alone.why, as p14.show: "The full tray is ten"; "the pink bun that moved"; "the other tray"; "Ten and three" */
  why: { ten: 0.3, moved: 2.6, second: 4.9, both: 7.2 }, // TODO retime after recording
  /** sum.4, each row written as it is said: "Nine plus four"; "ten plus three"; "one bun moved"; "That makes" */
  sum: { ab: 2.6, ten: 5.3, moved: 6.8, all: 8 }, // TODO retime after recording
  /** sum.5: "Here are your", at rest by "nine and five"; "nine"; "five"; then as in sum.4: "Nine plus five";
   *  "ten plus four"; "one bun moved"; "That makes" */
  sum5: { trays: [0.3, 1.2], a: 1.5, b: 2.2, ab: 4.1, ten: 6.8, moved: 8.4, all: 9.5 }, // TODO retime after recording
  /** off and off.shown: "Now each one gets its birthday candle" */
  off: { mine: [6.5, 2.6], shown: [6.8, 2.6] }, // TODO retime after recording
  /** "Sprout Bunny is baking", at rest by "nine blue buns"; "six pink" */
  check: { trays: [0.3, 1.6], a: 3.8, b: 5.3 }, // TODO retime after recording
};

/** the words a run of the lesson can say, all of them: the script's lines, and the two the kit asks for when a
 *  tap goes wrong while the child moves a pink bun over (NINE_SLIPS) */
export const NINE_LINES = ['intro', 'demo', 'demo.full', 'turn', 'how', 'try.you', 'try.both', 'try.palboth', 'try.zero', 'zero', 'right', 'few', 'ten.why', 'over',
  'both.why', 'palboth.why', 'p14.show', 'try.buddy', 'buddy.over', 'buddy.ask', 'twice.hint', 'buddy.found', 'buddy.look', 'try.pal', 'pal.bare', 'pal.ask', 'pal.ten', 'pal.nine',
  'alone', 'alone.how', 'alone.right', 'alone.why', 'sum.5', 'sum.4', 'off', 'off.shown', 'check', 'check.how', 'p15.show', 'slip.blue', 'slip.place'].map(k => `ep.nine.${k}`);

/** The child's number of buns: say whose it is, act it out whatever it is (that many candles, one onto each bun),
 *  say what it showed. On the first trays a number that is a friend's too is tried once for the two of them, and
 *  10 (the full tray alone) gets its own words; on the child's own last trays being right, with the move their
 *  own, gets its own words. True when every bun has a candle and none is left. */
async function tryIt(t: Teller, w: NineWorld, n: number, trays: Trays, where: 'first' | 'alone' | 'day', made = true): Promise<boolean> {
  if (n === 0) {
    // (a stop kept on purpose: nothing is coming, so there is no movement to put under these words)
    await t.sayWith('ep.nine.try.zero', [[0, () => w.top(0)]]);
    t.buddy('shrug');
    await t.sayWith('ep.nine.zero', [[AT.left.zero, () => w.showLeft()]]);
    return false;
  }
  const friend = where !== 'first' ? null : n === countedTwice(trays) ? 'both' : n === leftOut(trays) ? 'palboth' : null;
  if (friend) {
    const who = friend === 'both' ? 'buddy' : 'pal', s = AT[friend];
    if (who === 'buddy') t.buddy('think'); else t.pal('act');
    await t.sayWith(`ep.nine.try.${friend}`, [[s.thinks, () => t.thought(who, String(n))], [s.top[0], () => w.top(n, s.top[1])]]);
  } else await t.sayWith('ep.nine.try.you', [[AT.you[0], () => w.top(n, AT.you[1])]], n);
  const m = meaning(n, total(trays));
  if (m.kind === 'right') { t.buddy('cheer'); t.pal('happy'); await t.say(where === 'alone' && made ? 'ep.nine.alone.right' : 'ep.nine.right', n); return true; }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  // (what is left over is ringed at the words that point to it, not before: the line is its picture's reason)
  if (where === 'first' && n === TEN) await t.sayWith('ep.nine.ten.why', [[AT.left.ten, () => w.showLeft()]]);
  else await t.sayWith(`ep.nine.${m.kind}`, [[AT.left[m.kind], () => w.showLeft()]], n);
  return false;
}

/** the working on the trays after the move, lit as it is said: the full tray and its 10, the pink bun that moved
 *  in it (it hops), the other tray and its number, then both. The candles go at the line's start, the right
 *  child's too, so the ending's candles find every bun bare */
const working = (w: NineWorld, trays: Trays, s: { ten: number; moved: number; second: number; both: number }): Cue[] => [[0, () => w.topOff()], [s.ten, () => { w.light('first'); w.known('a', TEN); }],
  [s.moved, () => w.light('moved')], [s.second, () => { w.light('second'); w.known('b', rest(trays)); }], [s.both, () => w.light('ab')]];

/** the child's own move of a pink bun over (rule 47): nothing lit and no hand, so which bun moves, and that one
 *  does, is theirs to choose. A wrong tap shakes and the first of each kind gets a short line from the kit;
 *  "Show me" comes after its wait, or at once after a second wrong tap, and makes the move. True when the
 *  child's own tap made it */
async function move(t: Teller, w: NineWorld): Promise<boolean> {
  // (a stop kept on purpose: a job for the child's hands)
  let made = true;
  await t.hands('Tap a bun', () => w.tapMove(), () => { made = false; w.finish(); });
  return made;
}

/** "How many buns?" on the first trays, after the child's own move: the number is acted out, a child who gave a
 *  friend's number hears that friend's reason whole, and then, right or wrong, the working is shown on the
 *  trays. It stays until the child taps Next. Returns their number. */
async function firstTry(t: Teller, w: NineWorld): Promise<number> {
  const n = await t.num('How many buns?', 'ep.nine.how');
  t.myBet(String(n));
  await tryIt(t, w, n, FIRST, 'first');
  // (this child gave a friend's answer and gets no trays of that friend's, so the friend's whole reason is given
  // here, on their own trays: the bun that moved lit as it is named, and the tray it is on)
  if (n === countedTwice(FIRST)) {
    await t.sayWith('ep.nine.both.why', [[0, () => { t.thought('buddy', null); return w.topOff(); }], [AT.bothWhy.moved, () => w.light('moved')], [AT.bothWhy.first, () => w.light('first')], [AT.bothWhy.second, () => w.light('second')]]);
  } else if (n === leftOut(FIRST)) {
    await t.sayWith('ep.nine.palboth.why', [[0, () => { t.thought('pal', null); return w.topOff(); }], [AT.palbothWhy.moved, () => w.light('moved')], [AT.palbothWhy.first, () => w.light('first')]]);
  }
  await t.sayWith('ep.nine.p14.show', working(w, FIRST, AT.p14));
  t.myBet(null);
  await t.go('Next');
  return n;
}

/** the child's one tap for the bun that moved, with its second go: a first wrong tap gets a hint, the full tray
 *  lit as it names it; a second wrong tap, or "Show me", ends it */
async function findMoved(t: Teller, w: NineWorld): Promise<Found> {
  // (a stop kept on purpose: a question and a job for the child's hands, with nothing moving until the child
  // taps. After a second wrong tap, or "Show me", the bun is shown kindly in the next line)
  const tap = async () => { const got: { how: Found } = { how: 'shown' }; await t.hands('Tap that bun', async () => { got.how = await w.tapMoved(); }, () => w.finish()); return got.how; };
  const how = await tap();
  if (how !== 'missed') return how;
  await t.sayWith('ep.nine.twice.hint', [[AT.hint, () => w.light('first')]]);
  return tap();
}

async function play(t: Teller, w: NineWorld): Promise<Notes> {
  // The need: one candle for each bun, so someone must know how many buns are on the two trays.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith('ep.nine.intro', [[AT.intro.trays[0], () => w.trays(DEMO[0], DEMO[1], AT.intro.trays[1])], [AT.intro.candle[0], () => w.dress(1, AT.intro.candle[1])], [AT.intro.both, () => w.light('ab')]]);

  // Shown once: what is there, then the purpose of the move (a full tray is 10, and 10 is easy to add to: rule
  // 54) with the empty place lit, then the move, then the full tray and the other tray named with their numbers.
  t.beat(1);
  await t.sayWith('ep.nine.demo', [[0, () => w.topOff()], [AT.demo.a, () => w.known('a', DEMO[0])], [AT.demo.b, () => w.known('b', DEMO[1])], [AT.demo.gap, () => w.light('gap')],
    [AT.demo.move[0], () => w.moveOver(AT.demo.move[1])]]);
  t.pal('happy');
  await t.sayWith('ep.nine.demo.full', [[AT.demoFull.first, () => w.light('first')], [AT.demoFull.ten, () => w.known('a', TEN)],
    [AT.demoFull.second, () => { w.light('second'); w.known('b', rest(DEMO)); }], [AT.demoFull.both, () => w.light('ab')]]);

  // The child's own move, not ordered (rule 47): told only to make the buns easy to add, with no ring on the empty
  // place, then the try and the working. The trays' numbers go as the bun lifts, so the question opens with
  // nothing lit and no number on the table: the 10 is the child's to bring. A move made by "Show me" is never
  // credited to the child.
  t.beat(2);
  await t.sayWith('ep.nine.turn', [[AT.turn.trays[0], () => w.trays(FIRST[0], FIRST[1], AT.turn.trays[1])], [AT.turn.a, () => w.known('a', FIRST[0])], [AT.turn.b, () => w.known('b', FIRST[1])]]);
  let made = await move(t, w);
  const first = await firstTry(t, w);

  // The buddy's idea: the bun that moved is added twice (10 on the full tray, and all 8 pink buns: 18). Its 18
  // is really tried: one candle has no bun. The candles and the red ring go as the question begins, and the child
  // finds the bun added two times with a tap that can be wrong. A child whose own first number was 15 has heard
  // the reason on their own trays.
  if (first !== countedTwice(FIRST)) {
    t.beat(3);
    t.buddy('think');
    await t.sayWith('ep.nine.try.buddy', [[AT.buddy.trays[0], () => w.trays(BUDDY[0], BUDDY[1], AT.buddy.trays[1])], [AT.buddy.a, () => w.known('a', BUDDY[0])], [AT.buddy.b, () => w.known('b', BUDDY[1])],
      [AT.buddy.move[0], () => w.moveOver(AT.buddy.move[1])], [AT.buddy.idea, () => t.thought('buddy', `${TEN} + ${BUDDY[1]} = ${countedTwice(BUDDY)}`)],
      [AT.buddy.top[0], () => w.top(countedTwice(BUDDY), AT.buddy.top[1])]]);
    t.buddy('shrug');
    await t.sayWith('ep.nine.buddy.over', [[AT.over, () => w.showLeft()]]);
    await t.sayWith('ep.nine.buddy.ask', [[0, () => w.topOff()]]);
    const how = await findMoved(t, w);
    t.buddy('oops');
    const s = how === 'found' ? AT.found : AT.look;
    // ("with the pink buns" lights every pink bun, the one that moved among them: that is the buddy's 8)
    await t.sayWith(`ep.nine.buddy.${how === 'found' ? 'found' : 'look'}`, [[0, () => t.thought('buddy', null)], ...(how === 'found' ? [] : [[AT.look.moved, () => w.light('moved')] as Cue]),
      [s.first, () => { w.light('first'); w.known('a', TEN); }], [s.b, () => w.light('b')], [s.second, () => { w.light('second'); w.known('b', rest(BUDDY)); }], [s.both, () => w.light('ab')]]);
    t.buddy('nod');
    await t.go('Next');
  }

  // Sprout Bunny's idea: the bun that moved is left out (the first tray still called 9, and only the 2 pink buns
  // that stayed added: 11). Its 11 is really tried: one bun has none. The candles and the red ring stay while the
  // child picks how many buns are on the first tray now (they do not say 9 or 10); then the reason, lit as it is
  // said. A child whose own first number was 13 has heard the reason on their own trays.
  if (first !== leftOut(FIRST)) {
    t.beat(4);
    t.pal('act');
    await t.sayWith('ep.nine.try.pal', [[AT.pal.trays[0], () => w.trays(PAL[0], PAL[1], AT.pal.trays[1])], [AT.pal.a, () => w.known('a', PAL[0])], [AT.pal.b, () => w.known('b', PAL[1])],
      [AT.pal.move[0], () => w.moveOver(AT.pal.move[1])], [AT.pal.idea, () => { t.thought('pal', `${PAL[0]} + ${rest(PAL)} = ${leftOut(PAL)}`); w.light('a'); }],
      [AT.pal.second, () => w.light('second')], [AT.pal.top[0], () => { w.light(null); return w.top(leftOut(PAL), AT.pal.top[1]); }]]);
    t.buddy('gasp');
    await t.sayWith('ep.nine.pal.bare', [[AT.bare, () => w.showLeft()]]);
    const pick = await t.pick('How many on the first tray?', [{ id: 'nine', text: String(PAL[0]) }, { id: 'ten', text: String(TEN) }], 'ep.nine.pal.ask');
    if (pick === 'ten') { t.buddy('nod'); t.pal('happy'); } else t.buddy('shrug');
    const clear: Cue = [0, () => { t.thought('pal', null); return w.topOff(); }];
    if (pick === 'ten') {
      await t.sayWith('ep.nine.pal.ten', [clear, [AT.palTen.moved, () => w.light('moved')], [AT.palTen.first, () => { w.light('first'); w.known('a', TEN); }],
        [AT.palTen.second, () => { w.light('second'); w.known('b', rest(PAL)); }]]);
    } else {
      await t.sayWith('ep.nine.pal.nine', [clear, [AT.palNine.a, () => w.light('a')], [AT.palNine.moved, () => w.light('moved')], [AT.palNine.first, () => { w.light('first'); w.known('a', TEN); }],
        [AT.palNine.second, () => { w.light('second'); w.known('b', rest(PAL)); }]]);
    }
    await t.go('Next');
  }

  // The child alone (rule 47): a child who was not right at first gets new trays and makes the move the same way,
  // told only to make them easy to add, with no hand; then works out how many, with nothing lit and no number on
  // the table. Right or wrong, the working comes after, and the full tray's 10 is put on it only there. A child
  // who was right goes on. A child who is wrong here gets no more trays: the next day is their second try.
  t.beat(5);
  let last: Trays = FIRST;
  if (first !== total(FIRST)) {
    await t.sayWith('ep.nine.alone', [[AT.alone.trays[0], () => w.trays(EXTRA[0], EXTRA[1], AT.alone.trays[1])], [AT.alone.a, () => w.known('a', EXTRA[0])], [AT.alone.b, () => w.known('b', EXTRA[1])]]);
    made = await move(t, w);
    const n = await t.num('How many buns?', 'ep.nine.alone.how');
    t.myBet(String(n));
    const right = await tryIt(t, w, n, EXTRA, 'alone', made);
    if (right) t.buddy('clap');
    await t.sayWith('ep.nine.alone.why', working(w, EXTRA, AT.why));
    t.myBet(null);
    last = EXTRA;
  }

  // The written form comes last, from the child's own last trays, led in by words on every path: a child who was
  // right gets their 9 and 5 back as they left them, each colour lit as it is named. Then the sum with the full
  // tray and the rest under it, each row written as it is said and each part lit on its buns as it is read, the
  // answer last of all. It stays until the child moves on.
  t.beat(6);
  const [a, b] = last, rows = [`${TEN} + ${rest(last)}`];
  const written = (s: { ab: number; ten: number; moved: number; all: number }): Cue[] => [[s.ab, () => { w.writeSum(a, b, rows, 1); w.light('ab'); }], [s.ten, () => { w.writeSum(a, b, rows, 2); w.light('first'); }],
    [s.moved, () => w.light('moved')], [s.all, () => { w.writeSum(a, b, rows, 3); w.light('ab'); }]];
  await t.sayWith(`ep.nine.sum.${b}`, last === FIRST
    ? [[AT.sum5.trays[0], () => w.trays(a, b, AT.sum5.trays[1], true)], [AT.sum5.a, () => w.light('a')], [AT.sum5.b, () => w.light('b')], ...written(AT.sum5)]
    : written(AT.sum));
  await t.go('Next');

  // This story's own ending: each bun gets its birthday candle. It thanks the child for the move only when their
  // own tap made the move on these trays (rule 48).
  t.buddy('jump');
  const off = made ? AT.off.mine : AT.off.shown;
  await t.sayWith(made ? 'ep.nine.off' : 'ep.nine.off.shown', [[0, () => w.light(null)], [off[0], () => { t.pal('happy'); return w.dress(total(last), off[1]); }]]);
  await t.wait(400);
  return { first };
}

/** The next day: new trays of 9 and 6, asked cold, with no move made for the child (rule 47): thinking of the
 *  move is theirs. Right or wrong, the working makes the move after. */
async function check(t: Teller, w: NineWorld) {
  await t.sayWith('ep.nine.check', [[AT.check.trays[0], () => w.trays(NEXT_DAY[0], NEXT_DAY[1], AT.check.trays[1])], [AT.check.a, () => w.known('a', NEXT_DAY[0])], [AT.check.b, () => w.known('b', NEXT_DAY[1])]]);
  const n = await t.num('How many buns?', 'ep.nine.check.how');
  t.myBet(String(n));
  await tryIt(t, w, n, NEXT_DAY, 'day');
  await t.sayWith('ep.nine.p15.show', [[0, () => w.topOff()], [AT.p15.move[0], () => w.moveOver(AT.p15.move[1])], [AT.p15.ten, () => { w.light('first'); w.known('a', TEN); }],
    [AT.p15.second, () => { w.light('second'); w.known('b', rest(NEXT_DAY)); }], [AT.p15.both, () => w.light('ab')]]);
  t.myBet(null);
  await t.go('Next');
  // (a stop kept on purpose: the trays leave after the last line, with nothing left to say over them)
  await w.clear();
}

export const NINE_LESSON: BeatLesson<NineWorld> = {
  id: 'plus-ten-nine', title: 'Plus 10 and Plus 9', blurb: 'Move one over to fill the tray, then say ten and some more.', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a painted card of its own)
  art: 'learn/ep/card-buns.webp', voice: 'nine', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { frames: 2, topper: 'candles', candle: true, slips: NINE_SLIPS }); },
  play, check,
  card: n => [`Your first answer: ${n.first ?? '?'} buns for ${FIRST[0]} blue and ${FIRST[1]} pink`, 'Move one over to fill the tray. A full tray and some more needs no counting.'],
};
