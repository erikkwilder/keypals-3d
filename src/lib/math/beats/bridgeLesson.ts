// Make Ten First, grade 1: to add across ten, fill the ten first. Pink buns move over until the first tray is
// full, and the pink buns still on the other tray are added to 10: 8 + 5 = 8 + 2 + 3 = 10 + 3 = 13 (1.OA.C.6,
// making ten). The buns that move stay pink, so the buns that moved can always be seen on the full tray, where
// the 10 has them already.
//
// The need: Sprout Bunny baked buns for a picnic, and each bun gets one raisin, so someone must know how many buns
// there are in all. It is shown once (8 blue and 3 pink: a full tray is 10, and adding to 10 is easy, so the 2 pink
// buns the first tray has room for move over; 10 and 1 make 11). Then the child taps pink buns over until the first
// tray of 7 is full and says how many: that many raisins really come, one onto each bun, so a number too small
// leaves buns bare and one too big leaves raisins with no bun. Right or wrong, the working is then shown on the
// trays. The buddy's wrong idea (one bun moved, as a tray of 9 is filled, and the tray called 10: 8 and 7 as 10 and
// 6, 16) is tried with 16 raisins, and the child taps what the buddy missed: the empty place, or a pink bun that
// should have moved. Sprout Bunny's (the tray filled rightly, and then the buns that moved added to the 10: 6 and 5
// as 10 and 4, 14) is tried with 14 raisins, and the child picks how many buns Sprout Bunny should add to the 10.
// A child who was not right at first gets 8 and 5 of their own, told they can move pink buns as before to make
// them easy to add, and then say how many: the number keys are up at once and the trays still take taps, so how
// many buns move, if any, is the child's to decide. A wrong first answer there gets one more go before the
// working, the first try's raisins lifted as the keys come back up. The sum is written last on the child's own
// trays (a child who was right gets their 7 and 5 back, and the 5 is broken into 3 and 2 as it is said), row by
// row, and every bun gets its raisin. The next day asks cold, the trays taking taps while the keys are up, and the
// working moves any bun still needed after.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import { type Trays, TEN, TRAYS, gap, meaning, movedAdded, oneMoved, rest, total } from './bridge';

/** the buns that moved counted on both trays: 10, and every pink bun (15 for 7 and 5) */
const bothTrays = (t: Trays) => TEN + t[1];

/** each pair of trays, as [blue buns, pink buns] before any bun has moved */
export const DEMO: Trays = TRAYS.demo, FIRST: Trays = TRAYS.first, BUDDY: Trays = TRAYS.buddy, PAL: Trays = TRAYS.pal, EXTRA: Trays = TRAYS.extra, NEXT_DAY: Trays = TRAYS.nextDay;

/** what a light can go to: the blue buns, the pink buns (the ones that moved among them), every bun, the first
 *  tray's empty places, every bun on the first tray, every bun on the second tray, or the buns that moved over
 *  (null: no light) */
export type BridgeLit = 'a' | 'b' | 'ab' | 'gap' | 'first' | 'second' | 'moved' | null;
/** how the child's one tap for what the buddy missed ended: on the empty place, on a pink bun that should have
 *  moved, on anything else, or with "Show me" */
export type Gap = 'gap' | 'bun' | 'missed' | 'shown';

/** the short lines for a wrong tap while the child moves pink buns over (three/slips.ts): heard once each, then
 *  only the shake */
export const BRIDGE_SLIPS: Slips = { move: { blue: 'ep.bridge.slip.blue', place: 'ep.bridge.slip.place', full: 'ep.bridge.slip.full' } };

/** What's on the table in this lesson (three/frameKit.ts with two frames as two trays, and raisins): a tray of 10
 *  places with blue buns in its first places, and one with pink buns in its first places, side by side (one under
 *  the other on a phone). Each call plays and resolves when it's over. */
export interface BridgeWorld extends World {
  /** two trays slide onto the table, `a` blue buns in the first one's first places and `b` pink buns in the
   *  second one's first places; trays that were there leave at once, with everything on and beside them (`over`:
   *  it takes that many seconds, never quicker than usual) */
  trays(a: number, b: number, over?: number): Promise<void>;
  /** `n` pink buns (1 unless told) lift from the second tray, the last first, and cross one after another into
   *  the first tray's empty places, and stay pink; never more than the first tray has room for. The trays' numbers
   *  go as they lift, and a light that was on goes as the last lands (`over`: it may take that long) */
  moveOver(over?: number, n?: number): Promise<void>;
  /** a tray's number, which is known and not counted, stands by it ('a': the first tray, 'b': the second), in
   *  its buns' colour; once a bun has moved, the first tray's number is in neither colour */
  known(c: 'a' | 'b', n: number): void;
  /** a real try: `n` raisins come one after another, one onto each bun that has none, in the order of the places
   *  (the first tray's first); a raisin with no bun stops in a row in front of the trays (`over`) */
  top(n: number, over?: number): Promise<void>;
  /** the story's own raisins, put on by Sprout Bunny: the same movement as `top` */
  dress(n: number, over?: number): Promise<void>;
  /** every raisin lifts away, from the buns and from the row in front; the rings go */
  topOff(): Promise<void>;
  /** yellow rings on the blue buns, the pink buns, every bun, the first tray's empty places, the first tray's
   *  buns, the second tray's buns, or the buns that moved, which hop (null: none) */
  light(what: BridgeLit): void;
  /** a red ring on what is left over: each bun with no raisin, or each raisin with no bun */
  showLeft(): Promise<void>;
  /** the child's taps on pink buns of the second tray move them over one by one, until the first tray is full;
   *  any other tap shakes, and the first time of each kind a short line says why (BRIDGE_SLIPS). The hint hand
   *  points at the last pink bun, and a second wrong tap brings "Show me" at once. Resolves, when the last bun
   *  has landed, with how many the child's own taps moved */
  tapToFill(): Promise<number>;
  /** from now until `stopMove`, while the child does something else (the number keys), each tap on a pink bun of
   *  the second tray moves it over; a full first tray refuses another (the first time, a short line says why:
   *  BRIDGE_SLIPS), and nothing ends by itself. No hand */
  freeMove(): void;
  /** the trays stop taking taps; how many buns on the first tray have moved over */
  stopMove(): number;
  /** the child's one tap for what is missing on a first tray that is not full (see Gap); no hand points */
  tapGap(): Promise<Gap>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the sum stands over the trays: a + b = their total, each number in its buns' colour, and `under` it the
   *  second number broken in two, then the full tray and the rest; the trays' numbers go. `rows`: how much is
   *  written so far (1: a + b alone; then each line under it; then the answer) */
  writeSum(a: number, b: number, under?: string[], rows?: number): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line. A picture: the second its words begin. A movement: [the
// second it begins, how many seconds it may take], so that it ends with the line. Nothing is recorded yet: every
// second is an estimate at 2.6 words a second after 0.3 s, to be read off the clip's word times once it is. A
// known number stands at a fixed place by its tray, so it comes when its tray has come to rest.
const AT = {
  /** "Sprout Bunny baked buns", the two trays; "one raisin"; "how many buns" */
  intro: { trays: [0.3, 1.4], raisin: [4.1, 0.8], all: 6.5 }, // TODO retime after recording
  /** "eight blue buns"; "three pink"; "The first tray has" (its empty places); "two pink buns move over", ending
   *  with the words (two buns take 2.1 s at most, each crossing in 1.2 s) */
  demo: { a: 1.8, b: 3.4, gap: 8.4, move: [11.5, 2.1] }, // TODO retime after recording
  /** "Now the first tray is full"; "One bun is still"; "ten and one" */
  demoFull: { first: 0.3, second: 2.6, both: 6.1 }, // TODO retime after recording
  /** "Your turn", at rest by "seven blue buns"; "five pink" */
  turn: { trays: [0.3, 1.4], a: 1.8, b: 3.4 }, // TODO retime after recording
  /** "Let's fetch as many raisins as you said, and put one on every bun" */
  you: [0.3, 5.4], // TODO retime after recording
  /** "Sprout Bunny thinks"; "ten and the three that moved"; "Let's fetch thirteen raisins" */
  palboth: { thinks: 1.5, moved: 3.4, top: [5.7, 3.8] }, // TODO retime after recording
  /** the words that point at what is left over: few's and over's "look", zero's "Look at the trays", ten's "But look" */
  left: { few: 3, over: 3.4, zero: 0.3, ten: 5.7 }, // TODO retime after recording
  /** "Ten is right for the full tray" */
  ten: { first: 0.3 }, // TODO retime after recording
  /** "The three buns that moved"; "so the ten has them"; "Only the buns still on the other tray" */
  palbothWhy: { moved: 2.2, first: 6.1, second: 8.4 }, // TODO retime after recording
  /** fifteen.why: "The three buns that moved"; "so the ten has them" */
  fifteen: { moved: 0.3, first: 4.1 }, // TODO retime after recording
  /** p12.show: "The three pink buns that moved"; "so it has ten"; "Two buns are still"; "ten and two" */
  p12: { moved: 1.5, first: 5.3, second: 6.8, both: 10.3 }, // TODO retime after recording
  /** p12.short: "Two buns are still"; "ten and two" */
  p12short: { second: 0.3, both: 3.8 }, // TODO retime after recording
  /** "Here are", at rest by "eight blue buns"; "seven pink"; "moves one bun over"; "and thinks"; "Let's try your buddy's sixteen raisins" */
  buddy: { trays: [0.2, 0.9], a: 1.1, b: 2.6, move: [4.1, 1.2], idea: 5.7, top: [8.4, 2.3] }, // TODO retime after recording
  /** buddy.over: "Look" */
  over: 0.3, // TODO retime after recording
  /** buddy.ask: "Your buddy thinks the first tray has ten" */
  ask: 0.3, // TODO retime after recording
  /** buddy.found: "The first tray has nine" */
  found: { a: 2.2 }, // TODO retime after recording
  /** buddy.bun: "This place has no bun"; "so the first tray has nine" */
  bun: { gap: 2.6, a: 4.5 }, // TODO retime after recording
  /** buddy.look: "so the first tray has nine" */
  look: { a: 3.8 }, // TODO retime after recording
  /** "Eight blue buns"; "One more moves over"; "now ten and five" */
  two: { a: 0.3, move: [4.9, 1.2], both: 6.8 }, // TODO retime after recording
  /** "Here are", at rest by "six blue buns"; "five pink"; "fills the first tray with four pink buns"; "and thinks";
   *  "Let's try Sprout Bunny's fourteen raisins" */
  pal: { trays: [0.2, 0.9], a: 1.1, b: 2.6, move: [4.1, 2.4], idea: 7.2, top: [10.3, 2.3] }, // TODO retime after recording
  /** pal.over: "Look" */
  palOver: 0.3, // TODO retime after recording
  /** pal.ask: "added four"; "How many buns should" */
  palAsk: { moved: 1.1, how: 3 }, // TODO retime after recording
  /** pal.one: "The four that moved"; "so the ten has them"; "Ten and the one that stayed"; "make eleven" */
  palOne: { moved: 1.1, first: 4.5, second: 6.8, both: 9.1 }, // TODO retime after recording
  /** pal.four: "Four buns moved"; "so the ten has them"; "Look at the other tray"; "Only one bun"; "Ten and one" */
  palFour: { moved: 0.3, first: 4.1, second: 6.5, b: 8.4, both: 10.7 }, // TODO retime after recording
  /** "These trays are just for you", at rest by "eight blue buns"; "five pink" */
  alone: { trays: [0.3, 1.4], a: 3.4, b: 4.9 }, // TODO retime after recording
  /** alone.why: "Two pink buns fill the first tray" (any still needed move); "so it has ten"; "Three buns are still"; "ten and three" */
  why: { move: [0.3, 1.2], first: 3, second: 4.5, both: 8 }, // TODO retime after recording
  /** sum.75: "Here are your", at rest by "seven and five"; "written with numbers"; "The five is three and two",
   *  as three buns move; "Seven and three make ten"; "two more make twelve" */
  sum75: { trays: [0.3, 1.2], ab: 3, move: [4.1, 1.4], ten: 6.5, all: 8.8 }, // TODO retime after recording
  /** sum.85: "Eight plus five"; "The five is two and three"; "Eight and two make ten"; "three more make thirteen" */
  sum85: { ab: 3, b: 4.1, ten: 6.5, all: 8.8 }, // TODO retime after recording
  /** off and off.shown: "Now every bun gets its raisin" */
  off: { mine: [5.3, 3], shown: [4.5, 3] }, // TODO retime after recording
  /** "Sprout Bunny baked", at rest by "seven blue buns"; "four pink" */
  check: { trays: [0.3, 1.6], a: 3.8, b: 5.3 }, // TODO retime after recording
  /** p11.show: "Three pink buns fill the first tray" (any still needed move); "so it has ten"; "One bun is still";
   *  "ten and one" */
  p11: { move: [1.5, 2.6], first: 4.1, second: 5.7, both: 9.2 }, // TODO retime after recording
};

/** the words a run of the lesson can say, all of them: the script's lines, and the three the kit asks for when a
 *  tap goes wrong while the child moves pink buns over (BRIDGE_SLIPS). (On the child's own trays
 *  the number keys are up from the start, so no "Show me" is offered there: a child who does not move a bun answers
 *  as they are, and the working shows the move.) */
export const BRIDGE_LINES = ['intro', 'demo', 'demo.full', 'turn', 'how', 'try.you', 'try.palboth', 'try.zero', 'zero', 'right', 'few', 'ten', 'over', 'fifteen.why', 'palboth.why', 'p12.show',
  'p12.short', 'try.buddy', 'buddy.over', 'buddy.ask', 'gap.hint', 'buddy.found', 'buddy.bun', 'buddy.look', 'buddy.two', 'try.pal', 'pal.over', 'pal.ask', 'pal.one', 'pal.four',
  'alone', 'alone.hint', 'alone.right', 'alone.found', 'alone.why', 'alone.then', 'sum.75', 'sum.85', 'off', 'off.shown', 'check', 'p11.show', 'slip.blue', 'slip.place',
  'slip.full'].map(k => `ep.bridge.${k}`);

/** The child's number of buns: say whose it is, act it out whatever it is (that many raisins, one onto each bun),
 *  say what it showed. On the first trays Sprout Bunny's number is tried once for the two of them. 10 gets its own
 *  words when the first tray is full (`full`). On the child's own trays being right gets its own words: with the
 *  tray filled by their taps, without it, or as a second answer (`again`). True when every bun has a raisin and
 *  none is left. */
async function tryIt(t: Teller, w: BridgeWorld, n: number, trays: Trays, where: 'first' | 'alone' | 'day', o: { full?: boolean; again?: boolean } = {}): Promise<boolean> {
  if (n === 0) {
    // (a stop kept on purpose: nothing is coming, so there is no movement to put under these words)
    await t.sayWith('ep.bridge.try.zero', [[0, () => w.top(0)]]);
    t.buddy('shrug');
    await t.sayWith('ep.bridge.zero', [[AT.left.zero, () => w.showLeft()]]);
    return false;
  }
  if (where === 'first' && n === movedAdded(trays)) {
    t.pal('act');
    await t.sayWith('ep.bridge.try.palboth', [[AT.palboth.thinks, () => t.thought('pal', `${TEN} + ${gap(trays)} = ${n}`)], [AT.palboth.moved, () => w.light('moved')],
      [AT.palboth.top[0], () => { w.light(null); return w.top(n, AT.palboth.top[1]); }]]);
  } else await t.sayWith('ep.bridge.try.you', [[AT.you[0], () => w.top(n, AT.you[1])]], n);
  const m = meaning(n, total(trays));
  if (m.kind === 'right') {
    t.buddy('cheer'); t.pal('happy');
    await t.say(where !== 'alone' ? 'ep.bridge.right' : o.again ? 'ep.bridge.alone.then' : o.full ? 'ep.bridge.alone.right' : 'ep.bridge.alone.found', n);
    return true;
  }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  // (what is left over is ringed at the words that point to it, not before: the line is its picture's reason)
  if (n === TEN && o.full) await t.sayWith('ep.bridge.ten', [[AT.ten.first, () => w.light('first')], [AT.left.ten, () => w.showLeft()]]);
  else await t.sayWith(`ep.bridge.${m.kind}`, [[AT.left[m.kind], () => w.showLeft()]], n);
  return false;
}

/** the working on full trays, lit as it is said: the raisins go at the line's start (the right child's too, so
 *  the ending's raisins find every bun bare), then the buns that moved (they hop), the full tray and its 10, the
 *  other tray and its number, both */
const working = (w: BridgeWorld, trays: Trays, s: { moved: number; first: number; second: number; both: number }): Cue[] => [[0, () => w.topOff()], [s.moved, () => w.light('moved')],
  [s.first, () => { w.light('first'); w.known('a', TEN); }], [s.second, () => { w.light('second'); w.known('b', rest(trays)); }], [s.both, () => w.light('ab')]];

/** "How many buns?" on the first trays, after the child's own taps filled the first tray: the number is acted out,
 *  a child who gave Sprout Bunny's number hears her reason whole and then only the end of the working (rule 44:
 *  the buns that moved and the full tray have just been named), a child who added every pink bun to the 10 hears
 *  why the buns that moved are not added again, and then, right or wrong, the working is shown on the trays. It
 *  stays until the child taps Next. Returns their number. */
async function firstTry(t: Teller, w: BridgeWorld): Promise<number> {
  const n = await t.num('How many buns?', 'ep.bridge.how');
  t.myBet(String(n));
  await tryIt(t, w, n, FIRST, 'first', { full: true });
  // (this child gave Sprout Bunny's answer and gets no trays of hers, so her whole reason is given here, on their
  // own trays: the buns that moved lit as they are named, then the full tray, then the other tray)
  if (n === movedAdded(FIRST)) {
    await t.sayWith('ep.bridge.palboth.why', [[0, () => { t.thought('pal', null); return w.topOff(); }], [AT.palbothWhy.moved, () => w.light('moved')],
      [AT.palbothWhy.first, () => { w.light('first'); w.known('a', TEN); }], [AT.palbothWhy.second, () => { w.light('second'); w.known('b', rest(FIRST)); }]]);
    await t.sayWith('ep.bridge.p12.short', [[AT.p12short.second, () => { w.light('second'); w.known('b', rest(FIRST)); }], [AT.p12short.both, () => w.light('ab')]]);
  } else {
    // (10 and every pink bun: the buns that moved, lit as they are named, are on the full tray already)
    if (n === bothTrays(FIRST)) await t.sayWith('ep.bridge.fifteen.why', [[0, () => w.topOff()], [AT.fifteen.moved, () => w.light('moved')], [AT.fifteen.first, () => { w.light('first'); w.known('a', TEN); }]]);
    await t.sayWith('ep.bridge.p12.show', working(w, FIRST, AT.p12));
  }
  t.myBet(null);
  await t.go('Next');
  return n;
}

/** the child's one tap for what the buddy missed, with its second go: a first wrong tap gets a hint, heard with
 *  nothing new on the table; a second wrong tap, or "Show me", ends it */
async function findGap(t: Teller, w: BridgeWorld): Promise<Gap> {
  // (a stop kept on purpose: a question and a job for the child's hands, with nothing moving until the child
  // taps. After a second wrong tap, or "Show me", the empty place is shown kindly in the next line)
  const tap = async () => { const got: { how: Gap } = { how: 'shown' }; await t.hands('Tap what your buddy missed', async () => { got.how = await w.tapGap(); }, () => w.finish()); return got.how; };
  const how = await tap();
  if (how !== 'missed') return how;
  t.buddy('think');
  await t.say('ep.bridge.gap.hint');
  return tap();
}

/** The child's own trays (rule 47): the number keys are up at once and the trays take taps while they are, so
 *  whether to move buns, and how many, is the child's to decide; nothing ends by itself. A wrong first answer gets
 *  one more go, with the trays still taking taps, before any working (a child who moved no bun hears first that a
 *  full tray is easy to add to). Then the working, true from any state: any pink bun still needed moves as it is
 *  said. True when a bun was moved by the child's own tap. */
async function alone(t: Teller, w: BridgeWorld): Promise<boolean> {
  // (a stop kept on purpose: a question, while the trays wait for the child's hands too)
  const ask = async (q: string) => { w.freeMove(); const n = await t.num(q); return { n, moved: w.stopMove() }; };
  let { n, moved } = await ask('How many buns?');
  let mine = moved > 0;
  t.myBet(String(n));
  let right = await tryIt(t, w, n, EXTRA, 'alone', { full: moved >= gap(EXTRA) });
  if (!right) {
    if (!moved) await t.say('ep.bridge.alone.hint');
    // (a stop kept on purpose: the first try's raisins and red rings lift as the keys come back up, so the second
    // answer is not read off the first one's marks)
    await w.topOff();
    ({ n, moved } = await ask('Once more: how many buns?'));
    mine ||= moved > 0;
    t.myBet(String(n));
    right = await tryIt(t, w, n, EXTRA, 'alone', { full: moved >= gap(EXTRA), again: true });
  }
  if (right) t.buddy('clap');
  // ("Two pink buns fill the first tray": the buns the child moved hop, and any still needed move in as it is said)
  await t.sayWith('ep.bridge.alone.why', [[0, () => w.topOff()], [AT.why.move[0], () => { w.light('moved'); return w.moveOver(AT.why.move[1], gap(EXTRA)); }],
    [AT.why.first, () => { w.light('first'); w.known('a', TEN); }], [AT.why.second, () => { w.light('second'); w.known('b', rest(EXTRA)); }], [AT.why.both, () => w.light('ab')]]);
  t.myBet(null);
  await t.go('Next');
  return mine;
}

async function play(t: Teller, w: BridgeWorld): Promise<Notes> {
  // The need: one raisin for each bun, so someone must know how many buns there are in all.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith('ep.bridge.intro', [[AT.intro.trays[0], () => w.trays(DEMO[0], DEMO[1], AT.intro.trays[1])], [AT.intro.raisin[0], () => w.dress(1, AT.intro.raisin[1])], [AT.intro.all, () => w.light('ab')]]);

  // Shown once: what is there, the purpose of filling the tray (a full tray is 10, and adding to 10 is easy: rule
  // 54), the empty places lit, the two buns that fill them moving as it is said; then the full tray and the other
  // tray named with their numbers.
  t.beat(1);
  await t.sayWith('ep.bridge.demo', [[0, () => { w.light(null); return w.topOff(); }], [AT.demo.a, () => w.known('a', DEMO[0])], [AT.demo.b, () => w.known('b', DEMO[1])], [AT.demo.gap, () => w.light('gap')],
    [AT.demo.move[0], () => { t.pal('act'); return w.moveOver(AT.demo.move[1], gap(DEMO)); }]]);
  t.pal('happy');
  await t.sayWith('ep.bridge.demo.full', [[AT.demoFull.first, () => { w.light('first'); w.known('a', TEN); }], [AT.demoFull.second, () => { w.light('second'); w.known('b', rest(DEMO)); }], [AT.demoFull.both, () => w.light('ab')]]);

  // The child's turn: the move is named, but not how many buns, and the empty places are not lit (the demo showed
  // them; rule 47): the taps go on until the first tray is full, a hand pointing at a pink bun. The trays' numbers
  // go as the first bun lifts, so the question opens with nothing lit and no number on the table.
  t.beat(2);
  await t.sayWith('ep.bridge.turn', [[AT.turn.trays[0], () => w.trays(FIRST[0], FIRST[1], AT.turn.trays[1])], [AT.turn.a, () => w.known('a', FIRST[0])], [AT.turn.b, () => w.known('b', FIRST[1])]]);
  // (a stop kept on purpose: a job for the child's hands)
  const filled = { own: 0 };
  await t.hands('Tap pink buns to fill the first tray', async () => { filled.own = await w.tapToFill(); }, () => w.finish());
  let mine = filled.own > 0;
  const first = await firstTry(t, w);

  // The buddy's idea: one bun moved, as a tray of 9 is filled, and the tray called 10 (16). Its 16 is really
  // tried: one raisin has no bun. The raisins and the red ring go as the question begins, and the child taps what
  // the buddy missed: the empty place, or a pink bun that should have moved. Never skipped: no number a child
  // types on a tray their own taps filled is this mistake.
  t.beat(3);
  t.buddy('think');
  await t.sayWith('ep.bridge.try.buddy', [[AT.buddy.trays[0], () => w.trays(BUDDY[0], BUDDY[1], AT.buddy.trays[1])], [AT.buddy.a, () => w.known('a', BUDDY[0])], [AT.buddy.b, () => w.known('b', BUDDY[1])],
    [AT.buddy.move[0], () => { t.buddy('point'); return w.moveOver(AT.buddy.move[1]); }], [AT.buddy.idea, () => t.thought('buddy', `${TEN} + ${BUDDY[1] - 1} = ${oneMoved(BUDDY)}`)],
    [AT.buddy.top[0], () => w.top(oneMoved(BUDDY), AT.buddy.top[1])]]);
  t.buddy('shrug');
  await t.sayWith('ep.bridge.buddy.over', [[AT.over, () => w.showLeft()]]);
  await t.sayWith('ep.bridge.buddy.ask', [[0, () => w.topOff()], [AT.ask, () => t.buddy('think')]]);
  const how = await findGap(t, w);
  t.buddy('oops');
  const nine = BUDDY[0] + 1;
  if (how === 'gap') await t.sayWith('ep.bridge.buddy.found', [[0, () => t.thought('buddy', null)], [AT.found.a, () => w.known('a', nine)]]);
  else if (how === 'bun') await t.sayWith('ep.bridge.buddy.bun', [[0, () => t.thought('buddy', null)], [AT.bun.gap, () => w.light('gap')], [AT.bun.a, () => w.known('a', nine)]]);
  else await t.sayWith('ep.bridge.buddy.look', [[0, () => { t.thought('buddy', null); w.light('gap'); }], [AT.look.a, () => w.known('a', nine)]]);
  t.buddy('nod');
  // ("Eight blue buns": the blue buns lit; then the bun the tray still needs moves over as it is said)
  await t.sayWith('ep.bridge.buddy.two', [[AT.two.a, () => w.light('a')], [AT.two.move[0], () => w.moveOver(AT.two.move[1])],
    [AT.two.both, () => { w.light('ab'); w.known('a', TEN); w.known('b', rest(BUDDY)); }]]);
  await t.go('Next');

  // Sprout Bunny's idea: the tray filled rightly, and then the buns that moved added to the 10 in place of the buns
  // still on the other tray (14). Its 14 is really tried: three raisins have no bun. The raisins go, the buns that
  // moved are lit as her idea is named, and the child picks how many buns to add to the 10; then the reason, lit as
  // it is said. A child whose own first number was 13 has heard the reason on their own trays.
  if (first !== movedAdded(FIRST)) {
    t.beat(4);
    t.pal('act');
    await t.sayWith('ep.bridge.try.pal', [[AT.pal.trays[0], () => w.trays(PAL[0], PAL[1], AT.pal.trays[1])], [AT.pal.a, () => w.known('a', PAL[0])], [AT.pal.b, () => w.known('b', PAL[1])],
      [AT.pal.move[0], () => w.moveOver(AT.pal.move[1], gap(PAL))], [AT.pal.idea, () => { t.thought('pal', `${TEN} + ${gap(PAL)} = ${movedAdded(PAL)}`); w.light('moved'); }],
      [AT.pal.top[0], () => { w.light(null); return w.top(movedAdded(PAL), AT.pal.top[1]); }]]);
    t.buddy('gasp');
    await t.sayWith('ep.bridge.pal.over', [[AT.palOver, () => w.showLeft()]]);
    await t.sayWith('ep.bridge.pal.ask', [[0, () => w.topOff()], [AT.palAsk.moved, () => w.light('moved')], [AT.palAsk.how, () => w.light(null)]]);
    // (a stop kept on purpose: a question, asked in the line just said; its buttons go as numbers go)
    const pick = await t.pick('How many to add to the 10?', [{ id: 'one', text: String(rest(PAL)) }, { id: 'four', text: String(gap(PAL)) }]);
    if (pick === 'one') { t.buddy('nod'); t.pal('happy'); } else t.buddy('shrug');
    const clear: Cue = [0, () => t.thought('pal', null)];
    if (pick === 'one') {
      await t.sayWith('ep.bridge.pal.one', [clear, [AT.palOne.moved, () => w.light('moved')], [AT.palOne.first, () => { w.light('first'); w.known('a', TEN); }],
        [AT.palOne.second, () => { w.light('second'); w.known('b', rest(PAL)); }], [AT.palOne.both, () => w.light('ab')]]);
    } else {
      await t.sayWith('ep.bridge.pal.four', [clear, [AT.palFour.moved, () => w.light('moved')], [AT.palFour.first, () => { w.light('first'); w.known('a', TEN); }],
        [AT.palFour.second, () => w.light('second')], [AT.palFour.b, () => w.known('b', rest(PAL))], [AT.palFour.both, () => w.light('ab')]]);
    }
    await t.go('Next');
  }

  // The child alone (rule 47): a child who was not right at first gets new trays, told they can move pink buns as
  // before to make them easy to add, and then say how many, with nothing lit and no hand; whether to move buns, and
  // how many, is theirs. A child who was right goes on.
  t.beat(5);
  let last: Trays = FIRST;
  if (first !== total(FIRST)) {
    await t.sayWith('ep.bridge.alone', [[AT.alone.trays[0], () => w.trays(EXTRA[0], EXTRA[1], AT.alone.trays[1])], [AT.alone.a, () => w.known('a', EXTRA[0])], [AT.alone.b, () => w.known('b', EXTRA[1])]]);
    mine = (await alone(t, w)) || mine;
    last = EXTRA;
  }

  // The written form comes last, from the child's own last trays, led in by words on every path. A child who was
  // right gets their 7 and 5 back, and the 5 breaks into the 3 that move and the 2 that stay as it is said. Each
  // row is written as it is said and each part lit on its buns as it is read, the answer last of all. It stays
  // until the child moves on.
  t.beat(6);
  const [a, b] = last, rows = [`${a} + ${gap(last)} + ${rest(last)}`, `${TEN} + ${rest(last)}`];
  const write = (k: number) => w.writeSum(a, b, rows, k);
  if (last === FIRST) {
    const s = AT.sum75;
    await t.sayWith(`ep.bridge.sum.${a}${b}`, [[s.trays[0], () => w.trays(a, b, s.trays[1])], [s.ab, () => { write(1); w.light('ab'); }],
      [s.move[0], () => { write(2); return w.moveOver(s.move[1], gap(last)); }], [s.ten, () => { write(3); w.light('first'); }], [s.all, () => { write(4); w.light('ab'); }]]);
  } else {
    const s = AT.sum85;
    await t.sayWith(`ep.bridge.sum.${a}${b}`, [[s.ab, () => { write(1); w.light('ab'); }], [s.b, () => { write(2); w.light('b'); }], [s.ten, () => { write(3); w.light('first'); }], [s.all, () => { write(4); w.light('ab'); }]]);
  }
  await t.go('Next');

  // This story's own ending: every bun gets its raisin. It credits the child with filling a tray only when a bun
  // in the lesson was moved by their own tap (rule 48).
  t.buddy('jump');
  const off = mine ? AT.off.mine : AT.off.shown;
  await t.sayWith(mine ? 'ep.bridge.off' : 'ep.bridge.off.shown', [[0, () => w.light(null)], [off[0], () => { t.pal('happy'); return w.dress(total(last), off[1]); }]]);
  await t.wait(400);
  return { first };
}

/** The next day: new trays of 7 and 4, asked cold, with no move made for the child (rule 47): thinking of it is
 *  theirs. The trays take taps while the number keys are up, as on the child's own trays. Right or wrong, the
 *  working moves any bun still needed after. */
async function check(t: Teller, w: BridgeWorld) {
  await t.sayWith('ep.bridge.check', [[AT.check.trays[0], () => w.trays(NEXT_DAY[0], NEXT_DAY[1], AT.check.trays[1])], [AT.check.a, () => w.known('a', NEXT_DAY[0])], [AT.check.b, () => w.known('b', NEXT_DAY[1])]]);
  // (a stop kept on purpose: a question, while the trays wait for the child's hands too)
  w.freeMove();
  const n = await t.num('How many buns?', 'ep.bridge.how'), moved = w.stopMove();
  t.myBet(String(n));
  await tryIt(t, w, n, NEXT_DAY, 'day', { full: moved >= gap(NEXT_DAY) });
  // ("Three pink buns fill the first tray": the buns the child moved hop, and any still needed move in as it is said)
  await t.sayWith('ep.bridge.p11.show', [[0, () => w.topOff()], [AT.p11.move[0], () => { w.light('moved'); return w.moveOver(AT.p11.move[1], gap(NEXT_DAY)); }], [AT.p11.first, () => { w.light('first'); w.known('a', TEN); }],
    [AT.p11.second, () => { w.light('second'); w.known('b', rest(NEXT_DAY)); }], [AT.p11.both, () => w.light('ab')]]);
  t.myBet(null);
  await t.go('Next');
  // (a stop kept on purpose: the trays leave after the last line, with nothing left to say over them)
  await w.clear();
}

export const BRIDGE_LESSON: BeatLesson<BridgeWorld> = {
  id: 'bridge-ten', title: 'Make Ten First', blurb: 'Fill the ten, then add the rest.', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a painted card of its own)
  art: 'learn/ep/card-buns.webp', voice: 'bridge', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { frames: 2, topper: 'raisins', raisin: true, slips: BRIDGE_SLIPS }); },
  play, check,
  card: n => [`Your first answer: ${n.first ?? '?'} buns for ${FIRST[0]} blue and ${FIRST[1]} pink`, 'Fill the first tray to make 10, then add the buns still on the other tray.'],
};
