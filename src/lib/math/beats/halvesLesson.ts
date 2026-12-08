// Equal Parts: Sprout Bunny made a sandwich for snack time, and it is shared, so it must be cut into parts the
// same size or one friend gets less. That need is the whole story. Sprout Bunny cuts the first one; then the
// child chooses where the knife cuts a round pancake, by a tap, first into 2 parts and later into 4. The parts go
// one to each plate and are put on top of each other, so whether they match is seen before it is said. Only then
// do the parts get their names, one half and one quarter, from what the hands just made. The friends bring two
// ideas children really have: any 2 parts are halves (the buddy's sandwich, cut a third of the way along), and
// one quarter is bigger than one half because 4 is more than 2 (Sprout Bunny's quarter is laid on a half, and
// the rest of the half shows). A child whose 4 parts were not right cuts a sandwich alone, and then one more
// sandwich for 2 friends, again until it is cut through the middle.
// docs/lesson-rules.md holds the rules for every lesson's words and pacing; rules.ts checks the ones a test can.
import type { BeatLesson, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import { MIDDLE, TRAYS, lastSandwich, through, type Go, type Place, type Shape } from './halves';

export type Dir = 'down' | 'side';
/** whose plate it is: the buddy's, Sprout Bunny's, or one of the two friends who come with their own */
export type Owner = 'buddy' | 'pal' | 'friend';
/** what is lit: these parts, in the two pin colours by turns; the right half of a thing in 4 as one piece; its
 *  two halves; every quarter; or nothing */
export type Light = number[] | 'half' | 'halves' | 'quarters' | null;

/** What's on the table in this lesson (three/partsKit.ts). Each call plays and resolves when it's over. A place
 *  is where a cut goes across the thing: 1 to 5, a sixth of the way apart, 3 the very middle. */
export interface HalvesWorld extends World {
  /** a whole sandwich (a plain rectangle) or a round pancake slides into the middle of the table; any thing there
   *  leaves first. `over` (here and below): the seconds the move may take when the narrator is talking over it;
   *  it goes more slowly to end with the words, never quicker than usual (rule 45). `cutInto` 4: it comes cut in 4 */
  thingIn(shape: Shape, over?: number, cutInto?: 4): Promise<void>;
  /** the thing leaves, wherever its parts are */
  thingOut(): Promise<void>;
  /** plates in a row along the front, one for each friend; new plates of friends who come are carried in by them */
  plates(n: number, owners?: readonly Owner[]): Promise<void>;
  /** the knife lies at the thing's edge, pointing the way it will cut (null: it goes). Never over the middle */
  knife(dir: Dir | null): void;
  /** Sprout Bunny's, the buddy's or the working's knife cuts straight across at that place; the parts open a little */
  cutAt(dir: Dir, place: number, over?: number): Promise<void>;
  /** the child's cut: a tap on the thing cuts across it at the nearest of the 5 places, and resolves with the
   *  place; "Show me" cuts at `hint` (null: it cuts nothing) and resolves with 'shown'. `offer`: "Show me" is there at
   *  once, as the narrator has just said the child can tap it */
  cut(dir: Dir, hint: number | null, offer?: boolean): Promise<number | 'shown'>;
  /** the cuts close up (both ways when no `dir`) */
  uncut(dir?: Dir): Promise<void>;
  /** the parts go one to each plate (nothing, when they are there already) */
  serve(over?: number): Promise<void>;
  /** the parts are put in one pile on the plate of the biggest, smallest on top, each turned so its straight edges
   *  lie along the bottom one's: what is bigger shows round the edge */
  lay(over?: number): Promise<void>;
  /** the pile goes back onto the plates */
  unlay(over?: number): Promise<void>;
  /** the parts go back together in the middle, the cuts still showing */
  join(over?: number): Promise<void>;
  /** (a pancake in 4) the far left quarter is turned over onto the right half, covering one of its quarters */
  quarterOnHalf(over?: number): Promise<void>;
  /** and back */
  quarterBack(): Promise<void>;
  /** a red ring round what shows round the edge of a pile, or of the half under a quarter: a mistake's mark */
  showOver(on: boolean): void;
  /** a tick over a pile where nothing shows */
  match(on: boolean): void;
  /** a cut line glows */
  lightCut(dir: Dir | null): void;
  light(what: Light): void;
  /** the words on each part, on one, or over the right half's two (null: gone) */
  label(text: string | null, where?: 'each' | 'one' | 'half'): void;
  /** see-through parts of these sizes on the first two plates, with a cross or a tick (null: they go) */
  pretend(sizes: number[] | null, mark?: 'yes' | 'no'): Promise<void>;
  /** a small dot at the very middle of the thing's far edge (null: gone) */
  markMiddle(dir: Dir | null): void;
  /** every friend eats the part on its plate */
  eat(): Promise<void>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
}

const H = (k: string) => `ep.halves.${k}`;
/** the words a run of the lesson can say, all of them */
export const HALVES_LINES = ['intro', 'need', 'demo', 'turn', 'try.you', 'try.shown', 'right', 'wrong', 'why.right', 'why.wrong', 'why.so', 'name',
  'try.buddy', 'buddy.ask', 'buddy.no', 'buddy.yes', 'four', 'four.cut', 'try.four', 'try.four.shown', 'four.right', 'four.wrong', 'four.part.down',
  'four.part.side', 'four.shown.down', 'four.shown.side', 'four.redo.down', 'four.redo.side', 'four.why', 'four.fix', 'four.so', 'four.name', 'try.pal',
  'pal.ask', 'pal.half', 'pal.quarter', 'pal.same', 'alone', 'alone.miss', 'alone.so', 'alone.right', 'one', 'one.miss', 'one.third', 'one.again', 'one.shown',
  'one.marked', 'one.right', 'one.right.marked', 'words.cut', 'words', 'words.half', 'off', 'off.last', 'off.pancake', 'off.pancake.shown', 'off.shown',
  'off.shown.four', 'check', 'check.call', 'check.quarter', 'check.half', 'slip.off'].map(H);
/** the short line for a tap off the thing, which the kit says once a lesson (slips.ts) */
export const HALVES_SLIPS = { off: H('slip.off') };

/** The second of its line each picture comes at: the moment the words in its comment begin, from the recorded
 *  clips' word times. [from, takes]: a move that begins at `from` and may take `takes` seconds, ending with the
 *  words (rule 45). */
const AT = {
  // "a sandwich" / "Your buddy"
  intro: [1.0, 2.7],
  // "If one part" / "2 parts the same" / the end
  need: [0.0, 4.7, 6.4],
  // "cuts the sandwich" / "through the middle" [from, takes] / "lays one" [from, takes] / "match"
  demo: { knife: 0.7, cut: [1.6, 1.3], lay: [2.9, 2.0], match: 6.5 },
  // "Tap where"
  turn: 3.2,
  // "One part goes" / "then they go" [from, takes]
  you: { serve: [1.5, 1.9], lay: [3.4, 1.7] },
  // the same, after Show me
  shown: { serve: [2.5, 1.9], lay: [4.4, 1.5] },
  // "so the 2 parts" (the pile comes apart and the parts together)
  right: 0.9,
  // "through the very middle" / "each side has"
  whyRight: [0.4, 2.2],
  // "it sticks out"
  wrong: 2.8,
  // "Your cut closes" / "The knife cuts" [from, takes]
  whyWrong: { uncut: 1.7, cut: [3.6, 1.5] },
  // "just as much" / "then they go" / "nothing sticks out"
  whySo: { light: 1.3, pile: 2.7, match: 4.7 },
  // "one half"
  name: 3.6,
  // "Your buddy cuts" / "thinks any" / "Let's see"
  buddy: { cut: 1.9, think: 3.4, pile: 5.7 },
  // "One part is bigger" (No) / "one part sticks out" (Yes)
  buddyRing: { no: 1.3, yes: 1.5 },
  // "Two more friends" / "a new pancake"
  four: [0.0, 3.9],
  // "up and down" / "side to side" / the end
  fourCut: [0.7, 2.4, 5.4],
  // "One part goes" / "then they go", 4 parts
  tryFour: { serve: [1.8, 1.9], lay: [3.7, 1.6] },
  // the same, after Show me
  tryFourShown: { serve: [2.0, 2.0], lay: [4.0, 1.6] },
  // "each friend gets"
  fourRight: 1.9,
  // "The first made" / "2 halves" / "the second" / "2 parts from each half"
  fourWhy: [2.1, 2.8, 4.0, 4.8],
  // per cut that went through: "not every part matches"
  fourPart: { down: 6.4, side: 6.4 },
  // per Show me's cut: "not every part matches"
  fourShown: { down: 6.2, side: 6.1 },
  // per missed cut: "Your cut closes" / "The knife cuts" [from, takes]
  fourRedo: { down: { uncut: 0.0, cut: [1.8, 1.5] }, side: { uncut: 0.0, cut: [1.8, 1.5] } },
  // "not every part matches"
  fourWrong: 3.6,
  // "Your cuts close up" / "first up and down" / "then side to side"
  fourFix: [1.8, 5.6, 6.9],
  // "2 halves" / "2 parts the same size" / "from each half" (served and laid, 1.5 s and 1.6 s) / "match"
  fourSo: [1.1, 3.2, 4.8, 7.7],
  // "one quarter"
  fourName: 3.7,
  // "thinks" / "because 4" / "one half of the pancake" / "of the pancake" [from, takes]
  pal: { think: 0.8, idea: 3.3, half: 7.5, lay: [8.1, 1.0] },
  // "does not cover" / "With 4 parts" / the idea goes: "one half is bigger", "so the half is bigger" or "so they are not"
  palWhy: { half: [2.9, 4.8, 0.8], quarter: [1.7, 5.4, 3.8], same: [1.7, 6.0, 3.9] },
  // "a sandwich" / "Tap where each"
  alone: [0.4, 3.0],
  // "Both cuts went" / "each friend gets"
  aloneRight: [2.1, 4.1],
  // "missed the middle" / "not every part matches"
  aloneMiss: [0.7, 2.4],
  // the start / "both ways" / "one part goes" / "match"
  aloneSo: [0, 0.7, 1.8, 5.0],
  // "Tap where"
  one: 3.5,
  // "each friend gets"
  oneRight: { plain: 3.9, marked: 2.4 },
  // "one part sticks out" / "sticks out" (back from the plates, closed) / "Through the middle" / "each side has"
  oneMiss: [2.0, 2.6, 3.7, 4.6],
  // the end
  again: 5.5,
  // "It sticks out" / "Let's try another"
  third: [0.0, 3.6],
  // "through the very middle" / "each side has"
  oneShown: [1.8, 3.8],
  // "The dot" / the end
  marked: [2.9, 4.8],
  // "through" / "both ways"
  wordsCut: [1.7, 2.8],
  // "one quarter of" / "4 quarters"
  words: [0.9, 3.0],
  // "Two quarters together" / "one half of" / "2 halves"
  wordsHalf: [0.0, 1.7, 3.7],
  // "every friend gets" / "each time" / "each friend got"; the parts served, taking 1.5 s
  off: { off: 2.3, 'off.last': 1.4, 'off.pancake': 1.4, 'off.shown': 2.6, 'off.shown.four': 3.3, 'off.pancake.shown': 3.4, takes: 1.5 },
  // "Here is a sandwich" / "for 4 friends" / "Tap where each"
  check: [0.0, 1.0, 2.5],
  // "one quarter of it"
  checkName: { quarter: 4.6, half: 7.3 },
};
/** A stop kept on purpose (rule 45): parts that have just been put on top of each other are the moment of
 *  comparing, so the pile stands this long, ms, before the narrator says what it showed. */
const REST = 800;
const TAP = 'Tap where to cut';
const BUDDY_IDEA = '2 parts: halves!', PAL_IDEA = '4 is more than 2!';

/** the parts go back together before a name is put on each (the pile, or the plates, first) */
const together = async (w: HalvesWorld) => { await w.unlay(); await w.join(); };
/** the parts go one to each plate, then are put on top of each other, as the narrator says so; then the pile stands */
async function tryParts(t: Teller, w: HalvesWorld, id: string, at: { serve: number[]; lay: number[] }) {
  await t.sayWith(H(id), [[at.serve[0], () => w.serve(at.serve[1])], [at.lay[0], () => w.lay(at.lay[1])]]);
  await t.wait(REST);
}
/** one cut by the child; Show me cuts at `hint`, and comes at once when `offer` (the narrator has just said so) */
async function cutOne(t: Teller, w: HalvesWorld, dir: Dir, hint: Place | null, offer = false): Promise<Place | 'shown'> {
  let got: number | 'shown' = MIDDLE;
  await t.hands(TAP, async () => { got = await w.cut(dir, hint, offer); }, () => w.finish());
  return got as Place | 'shown';
}
/** two cuts by the child, up and down and then side to side, each one the child's to place */
async function cutTwo(t: Teller, w: HalvesWorld) {
  const down = await cutOne(t, w, 'down', MIDDLE);
  w.knife('side');
  const side = await cutOne(t, w, 'side', MIDDLE);
  return { down, side, shown: down === 'shown' || side === 'shown', cuts: { down: down === 'shown' ? MIDDLE : down, side: side === 'shown' ? MIDDLE : side } };
}
type Four = Awaited<ReturnType<typeof cutTwo>>;
/** the one cut the child made, when Show me made the other through the middle and the child's missed it */
const missedOf = (f: Four): Dir | null => (f.shown && through(f.cuts) === 'down' ? 'side' : f.shown && through(f.cuts) === 'side' ? 'down' : null);
/** what 4 parts showed, when not every part matched: which cut went through the middle, and the ring.
 *  (the parts lie in a pile on a plate, so the cut that went through is named and not lit: a lit cut line would lie
 *  on the bare cloth where the thing was) */
async function fourResult(t: Teller, w: HalvesWorld, f: Four) {
  const way = through(f.cuts), missed = missedOf(f);
  t.buddy('shrug');
  if (missed) {
    const good = missed === 'down' ? 'side' : 'down';
    await t.sayWith(H(`four.shown.${good}`), [[AT.fourShown[good], () => w.showOver(true)]]);
  } else if (!f.shown && (way === 'down' || way === 'side')) {
    await t.sayWith(H(`four.part.${way}`), [[AT.fourPart[way], () => w.showOver(true)]]);
  } else await t.sayWith(H('four.wrong'), [[AT.fourWrong, () => w.showOver(true)]]);
}
/** Show me's cut stays; the child's missed cut closes up alone, and the knife makes it again through the middle.
 *  (the ring goes, the pile comes off, and the parts come back from the plates with that cut closing, as "Your cut
 *  closes up" is said) */
async function fourRedo(t: Teller, w: HalvesWorld, missed: Dir) {
  const at = AT.fourRedo[missed];
  await t.sayWith(H(`four.redo.${missed}`), [[at.uncut, async () => { w.showOver(false); await w.unlay(); await w.uncut(missed); }],
    [at.cut[0], () => w.cutAt(missed, MIDDLE, at.cut[1])]]);
}
/** what both cuts through the middle made: the halves light, then the quarters; then the parts are served and put on
 *  top of each other, and match */
async function fourSo(t: Teller, w: HalvesWorld) {
  await t.sayWith(H('four.so'), [[0, async () => { await w.unlay(); await w.join(); }], [AT.fourSo[0], () => w.light('halves')], [AT.fourSo[1], () => w.light('quarters')],
    [AT.fourSo[2], async () => { w.light(null); await w.serve(1.5); await w.lay(1.6); }], [AT.fourSo[3], () => w.match(true)]]);
}
/** The 4 parts' working, for every child: why they match, or the cuts done again through the middle. */
async function fourWorking(t: Teller, w: HalvesWorld, f: Four) {
  const right = f.cuts.down === MIDDLE && f.cuts.side === MIDDLE, missed = missedOf(f);
  if (right && !f.shown) {
    // (the pile goes back onto the plates and the parts come together, then each cut lights as it is named, and
    // the halves and then the quarters it made)
    await t.sayWith(H('four.why'), [[0, async () => { await w.unlay(); await w.join(1); }], [AT.fourWhy[0], () => w.lightCut('down')], [AT.fourWhy[1], () => w.light('halves')],
      [AT.fourWhy[2], () => w.lightCut('side')], [AT.fourWhy[3], () => { w.lightCut(null); w.light('quarters'); }]]);
    return;
  }
  if (missed) await fourRedo(t, w, missed);
  else if (!right) {
    // (the ring goes, the parts come together and the cuts close up; the knife cuts through the very middle, first
    // up and down, then side to side, as the narrator says it)
    await t.sayWith(H('four.fix'), [[0, async () => { w.showOver(false); await w.unlay(); await w.join(0.8); }], [AT.fourFix[0], () => w.uncut()],
      [AT.fourFix[1], () => w.cutAt('down', MIDDLE, 1)], [AT.fourFix[2], () => w.cutAt('side', MIDDLE, 1)]]);
  }
  await fourSo(t, w);
}

async function play(t: Teller, w: HalvesWorld): Promise<Notes> {
  // the need: a sandwich, two friends, and sharing it means parts the same size
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith(H('intro'), [[AT.intro[0], () => w.thingIn(TRAYS.demo.shape, 1.2)], [AT.intro[1], () => w.plates(2, ['buddy', 'pal'])]]);
  // (see-through parts on the two plates: one bigger with a cross, then two the same with a tick. Plain, with no
  // lines, so they show what the same size is and not where to cut)
  await t.sayWith(H('need'), [[AT.need[0], () => w.pretend([0.7, 0.3], 'no')], [AT.need[1], () => w.pretend([0.5, 0.5], 'yes')], [AT.need[2], () => w.pretend(null)]]);

  // shown once: Sprout Bunny cuts it through the middle, and the parts are put on top of each other
  t.beat(1);
  await t.sayWith(H('demo'), [[AT.demo.knife, () => w.knife('down')], [AT.demo.cut[0], () => { t.pal('act'); return w.cutAt('down', TRAYS.demo.cuts.down, AT.demo.cut[1]); }],
    [AT.demo.lay[0], () => w.lay(AT.demo.lay[1])], [AT.demo.match, () => w.match(true)]]);

  // the child's cut: a round pancake, the knife at its edge, nothing lit and no middle marked
  t.beat(2);
  await t.sayWith(H('turn'), [[0, async () => { await w.thingOut(); await w.thingIn(TRAYS.first.shape, 1.2); }], [AT.turn, () => w.knife('down')]]);
  const got = await cutOne(t, w, 'down', MIDDLE);
  const shown = got === 'shown', first = shown ? 0 : got;
  await tryParts(t, w, shown ? 'try.shown' : 'try.you', shown ? AT.shown : AT.you);
  if (first === MIDDLE) {
    t.buddy('cheer'); t.pal('happy');
    await t.sayWith(H('right'), [[0, () => w.match(true)], [AT.right, () => together(w)]]);
    // (the pile went back and the parts came together in the line before; the cut lights, then the two sides in
    // their two colours)
    await t.sayWith(H('why.right'), [[AT.whyRight[0], () => w.lightCut('down')], [AT.whyRight[1], () => { w.lightCut(null); w.light([0, 1]); }]]);
  } else {
    if (!shown) {
      t.buddy('shrug');
      await t.sayWith(H('wrong'), [[AT.wrong, () => w.showOver(true)]]);
      await t.sayWith(H('why.wrong'), [[0, async () => { w.showOver(false); await w.unlay(); await w.join(0.8); }], [AT.whyWrong.uncut, () => w.uncut()],
        [AT.whyWrong.cut[0], () => w.cutAt('down', MIDDLE, AT.whyWrong.cut[1])]]);
    }
    // (after Show me the pile comes off first, so the two sides light whole on their plates and are put on top of
    // each other again)
    await t.sayWith(H('why.so'), [[0, () => w.unlay()], [AT.whySo.light, () => w.light([0, 1])], [AT.whySo.pile, async () => { w.light(null); await w.serve(0.8); await w.lay(1.2); }],
      [AT.whySo.match, () => w.match(true)]]);
  }
  // only now does a part get a name, from what the hands just made, on the parts together again
  await t.sayWith(H('name'), [[0, () => together(w)], [AT.name, () => w.label('one half', 'each')]]);
  await t.go('Next');

  // the buddy's idea: any 2 parts are halves
  t.beat(3);
  await t.sayWith(H('try.buddy'), [[0, async () => { w.label(null); w.light(null); w.match(false); await w.thingOut(); await w.thingIn(TRAYS.buddy.shape, 1); }],
    [AT.buddy.cut, () => { t.buddy('point'); return w.cutAt('down', TRAYS.buddy.cuts.down, 1); }], [AT.buddy.think, () => t.thought('buddy', BUDDY_IDEA)],
    [AT.buddy.pile, async () => { await w.serve(); await w.lay(); }]]);
  await t.wait(REST);
  const buddy = await t.pick('Is each part one half?', [{ id: 'yes', text: 'Yes' }, { id: 'no', text: 'No' }], H('buddy.ask'));
  if (buddy === 'no') t.buddy('nod'); else t.buddy('oops');
  await t.sayWith(H(buddy === 'no' ? 'buddy.no' : 'buddy.yes'), [[AT.buddyRing[buddy as 'yes' | 'no'], () => w.showOver(true)]]);
  t.thought('buddy', null);

  // four parts: two more friends, a new pancake, and two cuts the child places
  t.beat(4);
  await t.sayWith(H('four'), [[0, async () => { w.showOver(false); await w.thingOut(); }], [AT.four[0], () => w.plates(4, ['buddy', 'pal', 'friend', 'friend'])],
    [AT.four[1], () => w.thingIn(TRAYS.four.shape, 1.2)]]);
  await t.sayWith(H('four.cut'), [[AT.fourCut[0], () => w.knife('down')], [AT.fourCut[1], () => w.knife('side')], [AT.fourCut[2], () => w.knife('down')]]);
  const four = await cutTwo(t, w);
  const fourOwn = !four.shown && four.cuts.down === MIDDLE && four.cuts.side === MIDDLE;
  await tryParts(t, w, four.shown ? 'try.four.shown' : 'try.four', four.shown ? AT.tryFourShown : AT.tryFour);
  if (fourOwn) {
    t.buddy('cheer'); t.pal('happy');
    // (the tick, then a part goes back to each plate as the narrator says each friend gets the same)
    await t.sayWith(H('four.right'), [[0, () => w.match(true)], [AT.fourRight, () => w.unlay()]]);
  } else if (four.shown && four.cuts.down === MIDDLE && four.cuts.side === MIDDLE) w.match(true);
  else await fourResult(t, w, four);
  await fourWorking(t, w, four);
  // (the parts come together again before each is named, and stay so behind the Next tap)
  await t.sayWith(H('four.name'), [[0, () => together(w)], [AT.fourName, () => w.label('one quarter', 'each')]]);
  await t.go('Next');

  // Sprout Bunny's idea: one quarter is bigger than one half, because 4 is more than 2
  t.beat(5);
  await t.sayWith(H('try.pal'), [[0, () => { w.label(null); w.light(null); w.match(false); }], [AT.pal.think, () => t.pal('hop')],
    [AT.pal.idea, () => t.thought('pal', PAL_IDEA)], [AT.pal.half, () => w.light('half')], [AT.pal.lay[0], () => w.quarterOnHalf(AT.pal.lay[1])]]);
  const pal = await t.pick('Which is bigger?', [{ id: 'half', text: 'One half' }, { id: 'quarter', text: 'One quarter' }, { id: 'same', text: 'The same' }], H('pal.ask'));
  // (the ring goes round the blue part of the half that the quarter does not cover; then every quarter lights.
  // Sprout Bunny's idea leaves its head as the narrator says the half is bigger; only a right pick is cheered)
  const pw = AT.palWhy[pal as 'half' | 'quarter' | 'same'];
  if (pal === 'half') { t.buddy('clap'); t.pal('happy'); }
  await t.sayWith(H(`pal.${pal}`), [[pw[0], () => w.showOver(true)], [pw[1], () => { w.showOver(false); w.light('quarters'); }], [pw[2], () => t.thought('pal', null)]]);
  await t.go('Next');

  // by yourself, only for a child whose 4 parts were not right by their own taps
  // (shown: Show me cut something somewhere; lastFour: the child's last cuts were the sandwich in 4, by themselves)
  let alone = 0, wentAlone = false, lastFour = false, shownAny = shown || four.shown;
  if (!fourOwn) {
    wentAlone = true;
    t.beat(6);
    // (the pancake leaves with the quarter where it lies, so the sandwich comes as it is named)
    await t.sayWith(H('alone'), [[0, async () => { w.showOver(false); w.light(null); w.label(null); await w.thingOut(); }], [AT.alone[0], () => w.thingIn(TRAYS.alone.shape, 1)], [AT.alone[1], () => w.knife('down')]]);
    const own = await cutTwo(t, w);
    shownAny ||= own.shown;
    await tryParts(t, w, own.shown ? 'try.four.shown' : 'try.four', own.shown ? AT.tryFourShown : AT.tryFour);
    const way = through(own.cuts);
    if (way === 'both' && !own.shown) {
      alone = 1; lastFour = true;
      t.buddy('cheer'); t.pal('happy');
      await t.sayWith(H('alone.right'), [[0, () => w.match(true)], [AT.aloneRight[0], () => w.light('quarters')], [AT.aloneRight[1], () => w.unlay()]]);
    } else if (way === 'both') await fourSo(t, w); // (Show me cut it: what it showed, and on to the last sandwich)
    else if (missedOf(own)) { await fourResult(t, w, own); await fourRedo(t, w, missedOf(own)!); }
    else if ((way === 'down' || way === 'side') && !own.shown) await fourResult(t, w, own);
    else {
      // (the ring; once it is said, the parts come back from the plates and the cuts close up. Then the knife cuts through
      // the middle both ways, and the parts are served and put on top of each other, and match)
      t.buddy('shrug');
      await t.sayWith(H('alone.miss'), [[AT.aloneMiss[0], () => w.showOver(true)], [AT.aloneMiss[1], async () => { w.showOver(false); await w.unlay(); await w.uncut(); }]]);
      await t.sayWith(H('alone.so'), [[AT.aloneSo[0], () => w.cutAt('down', MIDDLE, 0.75)], [AT.aloneSo[1], () => w.cutAt('side', MIDDLE, 0.75)],
        [AT.aloneSo[2], async () => { await w.serve(1.5); await w.lay(1.6); }], [AT.aloneSo[3], () => w.match(true)]]);
    }
    await t.go('Next');

    // the last sandwich, for 2 friends: it comes again, whole, until the child cuts it through the middle
    if (!alone) {
      const goes: Go[] = [];
      for (;;) {
        const marked = lastSandwich([...goes, MIDDLE]).at(-1)!.marked;
        // (the old thing leaves and a whole new sandwich comes, nothing on it; with the dot only once Show me was
        // used and two more cuts missed)
        const fresh = async () => { w.showOver(false); w.light(null); w.label(null); w.match(false); await w.thingOut(); await w.thingIn(TRAYS.one.shape, 1); };
        if (!goes.length) await t.sayWith(H('one'), [[0, fresh], [AT.one, () => w.knife('down')]]);
        else if (marked) await t.sayWith(H('one.marked'), [[0, fresh], [AT.marked[0], () => w.markMiddle('down')], [AT.marked[1], () => w.knife('down')]]);
        else await t.sayWith(H('one.again'), [[0, fresh], [AT.again, () => w.knife('down')]]);
        // ("You can tap Show me": it is there at once, even after Show me reset the misses)
        const g = await cutOne(t, w, 'down', null, goes.length > 0 && !marked);
        goes.push(g);
        if (g === 'shown') {
          shownAny = true;
          // (Show me: Sprout Bunny cuts a different sandwich through the middle; the child's next one comes whole)
          await t.sayWith(H('one.shown'), [[0, async () => { t.pal('act'); await w.thingOut(); await w.thingIn(TRAYS.shown.shape, 0.8); }], [AT.oneShown[0], () => w.cutAt('down', TRAYS.shown.cuts.down, 1)], [AT.oneShown[1], () => w.light([0, 1])]]);
          await t.go('Next');
          continue;
        }
        await tryParts(t, w, 'try.you', AT.you);
        if (g === MIDDLE) {
          if (!marked) alone = 1;
          t.buddy('cheer'); t.pal('happy');
          await t.sayWith(H(marked ? 'one.right.marked' : 'one.right'), [[0, () => w.match(true)], [marked ? AT.oneRight.marked : AT.oneRight.plain, () => w.unlay()]]);
          await t.go('Next');
          break;
        }
        t.buddy('shrug');
        if (goes.filter(x => x !== 'shown').length === 1) {
          // (the ring; the parts come back from the plates and the cut closes up; the knife cuts through the middle as
          // it is said, and each side lights)
          await t.sayWith(H('one.miss'), [[AT.oneMiss[0], () => w.showOver(true)], [AT.oneMiss[1], async () => { w.showOver(false); await w.unlay(); await w.uncut(); }],
            [AT.oneMiss[2], () => w.cutAt('down', MIDDLE, 0.6)], [AT.oneMiss[3], () => w.light([0, 1])]]);
          await t.go('Next');
        } else await t.sayWith(H('one.third'), [[AT.third[0], () => w.showOver(true)], [AT.third[1], async () => { w.showOver(false); await w.thingOut(); }]]);
      }
    }
  }

  // the words, last: one quarter and one half of the pancake, and 4 quarters or 2 halves make the whole
  t.beat(6);
  const clear = () => { w.showOver(false); w.light(null); w.label(null); w.match(false); w.knife(null); };
  // (a child who went on to the sandwiches sees a whole pancake come and be cut through the middle both ways)
  if (wentAlone) await t.sayWith(H('words.cut'), [[0, async () => { clear(); await w.thingOut(); await w.thingIn('circle'); }],
    [AT.wordsCut[0], () => w.cutAt('down', MIDDLE)], [AT.wordsCut[1], () => w.cutAt('side', MIDDLE)]]);
  await t.sayWith(H('words'), [[0, async () => { if (!wentAlone) { clear(); await w.quarterBack(); } }], [AT.words[0], () => w.label('one quarter of the pancake', 'one')],
    [AT.words[1], () => w.light('quarters')]]);
  await t.sayWith(H('words.half'), [[AT.wordsHalf[0], () => w.light('half')], [AT.wordsHalf[1], () => w.label('one half of the pancake', 'half')],
    [AT.wordsHalf[2], () => w.light('halves')]]);
  // the closing says what this child did (rule 48), and claims no choice where Show me cut; then every friend eats
  // (a stop kept: nothing more is said)
  const firstOwn = first === MIDDLE;
  const off = wentAlone ? (!shownAny ? 'off.last' : lastFour ? 'off.shown.four' : 'off.shown') : firstOwn ? 'off' : shown ? 'off.pancake.shown' : 'off.pancake';
  await t.sayWith(H(off), [[AT.off[off], async () => { w.label(null); w.light(null); await w.serve(AT.off.takes); }]]);
  t.buddy('cheer'); t.pal('happy');
  await w.eat();
  return { first, down: four.down === 'shown' ? 0 : four.down, side: four.side === 'shown' ? 0 : four.side, buddy: buddy === 'no' ? 1 : 0, pal: pal === 'half' ? 1 : pal === 'quarter' ? 2 : 3, alone };
}

async function check(t: Teller, w: HalvesWorld, notes: Notes | null) {
  void notes;
  await t.wait(700);
  await t.sayWith(H('check'), [[AT.check[0], () => w.thingIn(TRAYS.nextDay.shape, 1)], [AT.check[1], () => w.plates(4)], [AT.check[2], () => w.knife('down')]]);
  const f = await cutTwo(t, w);
  await tryParts(t, w, f.shown ? 'try.four.shown' : 'try.four', f.shown ? AT.tryFourShown : AT.tryFour);
  const right = f.cuts.down === MIDDLE && f.cuts.side === MIDDLE;
  if (right && !f.shown) { t.buddy('cheer'); await t.sayWith(H('four.right'), [[0, () => w.match(true)], [AT.fourRight, () => w.unlay()]]); }
  else if (right) w.match(true);
  else await fourResult(t, w, f);
  await fourWorking(t, w, f);
  await t.go('Next');
  w.light(null); w.match(false);
  // (a part goes back to each plate as the question says each friend gets one; then they come together to be named.
  // The question is asked in the line just said)
  await t.sayWith(H('check.call'), [[0, () => w.unlay()]]);
  const call = await t.pick('Is each part one half, or one quarter?', [{ id: 'half', text: 'One half' }, { id: 'quarter', text: 'One quarter' }]);
  if (call === 'quarter') t.buddy('clap');
  await t.sayWith(H(`check.${call}`), [[0, () => together(w)], [AT.checkName[call as 'half' | 'quarter'], () => w.label('one quarter', 'each')]]);
  await t.go('Next');
  w.label(null);
}

export const HALVES_LESSON: BeatLesson<HalvesWorld> = {
  id: 'sh-halves', title: 'Equal Parts', blurb: 'Cut it into 2 or 4 parts the same size: each part is one half or one quarter.', set: 'kitchen', star: 'sproutbun', color: '#2fb3a0',
  // (a stand-in: the old lesson's own card, until a kitchen card exists)
  art: 'learn/shapes/card-halves.webp', voice: 'halves', beats: 7, keys: false,
  world: async (sc: EpisodeScene) => { const { PartsKit } = await import('../../three/partsKit'); return new PartsKit(sc, HALVES_SLIPS); },
  play, check,
  card: n => [...(n.first === MIDDLE ? ['Your first cut went right through the middle.'] : n.first ? ['Your first cut was not in the middle, so one part was bigger.'] : []),
    'One half is one of 2 parts the same size. One quarter is one of 4 parts the same size, and it is smaller.'],
};
