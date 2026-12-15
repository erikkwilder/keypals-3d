// The 2s: doubles. Pebble Tortoise builds toy bikes in the workshop, every bike needs 2 wheels, and Pebble must make
// just enough: too few and a bike can't roll, too many and some are left over. That need is the whole story. Pebble
// gives 4 bikes their wheels counting by twos, and 4 groups of 2 is called 4 times 2. Then the child says how many
// wheels 7 bikes need, and that many are made and put on, two on each bike from the top, so a wrong number shows a
// bike short or wheels left in front. The child taps each bike to give it its two wheels and hears the count by twos,
// then taps a front wheel: 7 front wheels and 7 back wheels, 7 and 7 make 14, a double. The friends bring two ideas
// children really have: the two numbers added (the buddy's 8 + 2, which leaves 3 bikes bare), and a count by twos
// that says two numbers at one bike (Pebble's 14 for 6 bikes, which leaves 2 wheels over). A child whose first
// number was not right works out 9 bikes alone, and after two misses one more bike. The written form, 7 × 2 = 14
// and 7 + 7 = 14, comes from the bikes. The arithmetic is in twos.ts.
// docs/lesson-rules.md holds the rules for every lesson's words and pacing; rules.ts checks the ones a test can.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import { GROUP, PAL_SLIP, PROBLEMS, asked, isBuddyIdea, meaning, palCount, palThinks, buddyThinks, wheels, written } from './twos';

/** what is lit: a ring round each bike's two places; the front or back wheels in their colour (both stay lit
 *  together); the handlebars; one bike; nothing */
export type Lit = 'groups' | 'front' | 'back' | 'bars' | `bike:${number}` | null;

/** What's on the table in this lesson (three/groupKit.ts): toy bikes in a rack, one above another, front ends to
 *  the left, and wheels from Pebble's bench. Each call plays and resolves when it's over. `over` (here and below):
 *  the seconds the move may take when the narrator is talking over it; it goes more slowly to end with the words,
 *  never quicker than usual (rule 45). */
export interface GroupWorld extends World {
  /** n bikes with no wheels roll into the rack (`filled`: with both wheels each); bikes there roll off first */
  bikesIn(n: number, over?: number, filled?: boolean): Promise<void>;
  /** one more bike with no wheels rolls in below the others */
  addBike(over?: number): Promise<void>;
  /** a faint ring on every empty wheel place (false: gone) */
  places(on: boolean): void;
  /** see-through wheels: `few` on every bike but the last, whose places are ringed; `many` on every bike and two
   *  more in front, ringed (null: gone) */
  pretend(kind: 'few' | 'many' | null): void;
  /** the narrator's count: bike k gets what it lacks of its wheels from the bench, and its number of the count by twos */
  pairOn(k: number, over?: number, count?: boolean): Promise<void>;
  /** a try: n wheels roll out together and land at once, two on each bike from the top, front first; any more stop
   *  in a row in front (at most 10, and a pin with the number past that) */
  tryWheels(n: number, over?: number): Promise<void>;
  /** the wheels on the rack become n, and only the difference moves: more roll out and land after those on, fewer
   *  roll back, those in front first, then from the bottom bike up */
  setWheels(n: number, over?: number): Promise<void>;
  /** a red ring on every empty place and every wheel in front: the mark of a mistake (false: gone) */
  showLeft(on?: boolean): void;
  /** every wheel goes back to the bench, the red rings with it; with 'count' Pebble's numbers stay */
  wheelsOff(keep?: 'count'): Promise<void>;
  /** the last bike rolls away with its wheels and numbers */
  dropBike(over?: number): Promise<void>;
  /** a wheel on every empty place of that kind, together, and every wheel of that kind lit in its colour */
  fillRow(which: 'front' | 'back', over?: number): Promise<void>;
  /** a wheel on every empty place, together */
  fillAll(over?: number): Promise<void>;
  light(what: Lit): void;
  /** a number over the front wheels, the back wheels, or the whole rack (null: gone) */
  known(where: 'front' | 'back' | 'all', n: number | null): void;
  /** the count's numbers that are these values glow (null: none) */
  glow(values: number[] | null): void;
  /** the count's numbers go */
  countOff(): void;
  /** Pebble's pointer on bike k, and the number n on it beside any number there already */
  palCount(k: number, n: number): void;
  /** the child's job: a tap on a bike with no wheels gives it both, the next number of the count by twos and its
   *  count word; a tap on a bike that has them shakes it. Show me gives the rest, one bike after another */
  tapPairs(): Promise<void>;
  /** one tap on a front wheel lights every front wheel (how many is put over them by the line that names them, with
   *  `known`); a back wheel shakes. Show me does the same as the right tap */
  tapRow(which: 'front'): Promise<void>;
  /** one tap on a bike: 'yes' on the bike with two of Pebble's numbers. Show me lights that bike and its numbers */
  tapSlip(): Promise<'yes' | 'no' | 'shown'>;
  /** the sum card over the rack, "7 × 2 = 14", and under it "7 + 7 = 14" with the first 7 blue and the second pink,
   *  written up to its `upTo`th piece (1: the first number, 3: and the second, 5: all); the count's numbers go */
  writeSum(times: string, plus?: string, upTo?: number): void;
  /** a question where the sum card goes, "8 × 2 = ?" (writeSum takes its place) */
  writeAsk(text: string): void;
  /** the bikes roll away with their wheels; the sum stays */
  rollOff(over?: number): Promise<void>;
  /** everything leaves the table, the sum too */
  clear(over?: number): Promise<void>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
}

const H = (k: string) => `ep.twos.${k}`;
/** the words a run of the lesson can say, all of them */
export const TWOS_LINES = ['intro', 'need', 'demo', 'demo.groups', 'demo.double', 'turn', 'how', 'try.you', 'right', 'few', 'over', 'over.again', 'try.zero', 'zero', 'zero.again',
  'plus.why', 'plus.why.9', 'plus.why.10', 'plus.why.8', 'back', 'count', 'count.end', 'front', 'slip.back', 'slip.done', 'double.7', 'try.buddy', 'buddy.few',
  'buddy.ask', 'buddy.groups', 'buddy.plus', 'buddy.double', 'try.pal', 'pal.over', 'pal.ask', 'pal.hint', 'pal.found', 'pal.look', 'pal.double', 'alone',
  'alone.right', 'alone.again', 'alone.then', 'alone.see', 'alone.why', 'alone.more', 'alone.more.right', 'more.why', 'sum.7', 'sum.add.7', 'sum.9', 'sum.9.ten',
  'sum.add.9', 'off', 'off.we', 'check', 'next.show', 'next.why'].map(H);
/** the short lines for a wrong tap, which the kit says once a lesson (slips.ts): a bike that has its wheels, a back wheel */
export const TWOS_SLIPS = { full: H('slip.done'), place: H('slip.back') };
/** Show me's pace: a bike every second, so each count word (the longest, "six" and "twelve", 0.8 s) is heard to
 *  its end; and the wrong tap's line (slip.done 3.8 s, slip.back 3.7 s, with a little for the clip to start) heard
 *  to its end before Show me's hand starts */
export const SHOW_ME = { gap: 1000, slipLen: 4.4 };
/** the ten bikes' wheels on "twenty": the nine bikes' front and back counts (9 and 9) go, so no 9 and 9 stand
 *  beside the 20 */
const tenOn = (w: GroupWorld, bikes: number) => { w.known('front', null); w.known('back', null); w.known('all', wheels(bikes)); };
/** the line after `few` for a child who added the two numbers, by the bikes it was tried on */
const PLUS_WHY: Record<number, string> = { 7: 'plus.why', 9: 'plus.why.9', 10: 'plus.why.10', 8: 'plus.why.8' };

/** The second of its line each picture comes at: the moment the words in its comment begin, read off the clips.
 *  [from, takes]: a move that begins at `from` and may take `takes` seconds, ending with the words (rule 45). The kit
 *  runs its moves one after another, so a move given while another runs begins when that one ends. */
const AT = {
  // "who builds toy bikes" [from, takes] / "needs two wheels"
  intro: { bikes: [1.8, 1.6], places: 4.1 },
  // "Too few" / "Too many" / the line's end
  need: [2.4, 4.9, 6.9],
  // "Pebble gives" / "Two," "four," "six," "eight.", one cue for each number
  demo: { pal: 1.8, count: [5.6, 6.3, 7.2, 8.2] },
  // "four groups" / "four times two"
  demoGroups: [0.5, 2.9],
  // the start / "Four front" / "Four back" / "eight" (of "four and four make eight")
  demoDouble: [0.0, 0.0, 1.7, 4.6],
  // the start (the four bikes go) / "seven new bikes" [from, takes]
  turn: { off: 0.0, bikes: [0.8, 1.2] },
  // "number of wheels you said" [from, takes]: the wheels land two on each bike on "two on each bike"
  you: [0.7, 2.6],
  // "Look" in few and over; "Some wheels" in over.again; "with no wheels" in zero and zero.again
  few: 1.8, over: 2.0, overAgain: 1.7, zero: 0.2,
  // "Have another go" in zero.again
  zeroAgain: 5.4,
  // "seven (eight, nine, ten) groups" in plus.why, plus.why.8, plus.why.9, plus.why.10, by the bikes
  plusWhy: { 7: 6.2, 8: 6.1, 9: 6.3, 10: 6.1 } as Record<number, number>,
  // "fourteen"
  countEnd: 1.5,
  // the start (the numbers go) / "handlebars"
  front: [0.0, 4.4],
  // "Seven front" / "seven back" / "fourteen" (of "seven and seven make fourteen")
  double7: [1.2, 2.7, 6.2],
  // the start / "Here are eight" / "Your buddy thinks" / "Let's try" [from, takes]: the ten land on "ten wheels"
  buddy: { off: 0.0, bikes: 0.3, think: 1.9, wheels: [5.5, 1.4] },
  // "three bikes"
  buddyFew: 0.9,
  // "eight groups"
  buddyGroups: 2.1,
  // "three bikes" / "eight groups"
  buddyPlus: [4.0, 6.8],
  // "get theirs" / "Eight front" / "Eight back" / "sixteen"
  buddyDouble: [0.8, 2.1, 3.5, 6.0],
  // the start / "Here are six" / "Pebble counts" / "Two," to "fourteen.", one cue for each number / "Let's try"
  // [from, takes]
  pal: { off: 0.0, bikes: 0.3, act: 1.8, count: [4.4, 5.1, 6.0, 6.8, 7.5, 8.2, 9.0], wheels: [10.2, 1.2] },
  // "Two wheels"
  palOver: 0.0,
  // "six and eight", in pal.found and in pal.look
  palFound: { found: 2.8, look: 2.5 },
  // "That made two wheels too many", in pal.found and in pal.look
  palMade: { found: 6.0, look: 7.8 },
  // the start / "Six front" / "six back" / "twelve"
  palDouble: [0.0, 3.2, 4.7, 7.3],
  // the start / "Here are nine"
  alone: [0.0, 0.3],
  // "nine front" / "nine back" / "eighteen", in alone.see (the wheels are on)
  see: [1.0, 2.5, 5.5],
  // in alone.why the front and back wheels come out first, so: "Nine bikes have" (they land on "nine front wheels") /
  // "nine back" (just before it, landing on "back wheels") / "eighteen"
  why: [2.0, 4.5, 7.6],
  // "one more bike"
  more: 0.7,
  // "twenty"
  moreRight: 5.8,
  // the start / "needs two more wheels" / "Eighteen" / "twenty"
  moreWhy: [0.0, 0.9, 2.7, 4.0],
  // "Seven groups" / "seven times two"
  sum7: [3.4, 5.1],
  // "Nine groups" / "nine times two", in sum.9 and in sum.9.ten
  sum9: [2.7, 4.3],
  sum9ten: [5.0, 6.4],
  // the first number / the second number / "fourteen" ("eighteen"), in sum.add.7 and sum.add.9
  sumAdd: { 7: [0.0, 0.7, 1.5], 9: [0.0, 0.6, 1.4] } as Record<number, number[]>,
  // "for every bike", in off and off.we
  off: 5.5,
  // the start / the end (the question stands as the keys open)
  check: [0.0, 4.4],
  // "Eight front" / "Eight back" / "So eight times", in next.show (the wheels are on) and in next.why (the front and
  // back wheels come out as they are named)
  nextShow: [0.0, 1.1, 4.7],
  nextWhy: [1.8, 3.1, 6.9],
};
/** A stop kept on purpose (rule 45): a try's wheels have just landed, and they stand this long, ms, before the
 *  narrator says what they showed. */
const REST = 800;
const HOW = 'How many wheels?';

/** What happened in a lesson, for the lines that depend on it */
type Run = { overSaid: boolean; plusSaid: Set<number> };

/** One try of a number of wheels on some bikes, said, acted out, and what it showed said. On the ten bikes the
 *  eighteen already on stay, and only the difference moves. `alone`: the tries on the nine bikes, first or second. */
async function tryIt(t: Teller, w: GroupWorld, run: Run, n: number, bikes: number, alone = 0) {
  const ten = bikes === PROBLEMS.more;
  // (on the ten bikes, a number under the eighteen takes wheels off the nine: the numbers over them go as they do)
  const under = (k: number) => { if (k < wheels(PROBLEMS.alone)) { w.known('front', null); w.known('back', null); w.known('all', null); } };
  if (n === 0) {
    // (nothing comes: a stop kept. On the ten bikes the eighteen go back as Pebble makes no wheels)
    if (ten) await t.sayWith(H('try.zero'), [[0, () => { under(0); return w.setWheels(0); }]]);
    else await t.say(H('try.zero'));
    t.buddy('shrug');
    // (a first 0 alone: no wheels came, so its second go is asked here, and the red rings go with the words)
    if (alone === 1) await t.sayWith(H('zero.again'), [[AT.zero, () => w.showLeft()], [AT.zeroAgain, () => w.showLeft(false)]]);
    else await t.sayWith(H('zero'), [[AT.zero, () => w.showLeft()]]);
    return false;
  }
  await t.sayWith(H('try.you'), [[AT.you[0], () => { if (!ten) return w.tryWheels(n, AT.you[1]); under(n); return w.setWheels(n, AT.you[1]); }]], n);
  await t.wait(REST);
  const m = meaning(n, bikes);
  if (m.kind === 'fit') {
    t.buddy('cheer'); t.pal('happy');
    if (ten) await t.sayWith(H('alone.more.right'), [[AT.moreRight, () => tenOn(w, bikes)]]);
    else await t.say(H(alone === 1 ? 'alone.right' : alone === 2 ? 'alone.then' : 'right'), n);
    return true;
  }
  t.buddy('shrug');
  if (m.kind === 'few') {
    await t.sayWith(H('few'), [[AT.few, () => w.showLeft()]], n);
    // (the same bikes plus 2 typed again for the same bikes: the why was just heard, and is not said twice)
    if (isBuddyIdea(n, bikes) && !run.plusSaid.has(bikes)) {
      run.plusSaid.add(bikes);
      await t.sayWith(H(PLUS_WHY[bikes]), [[AT.plusWhy[bikes], () => w.light('groups')]]);
    }
  } else {
    const again = run.overSaid;
    run.overSaid = true;
    await t.sayWith(H(again ? 'over.again' : 'over'), [[again ? AT.overAgain : AT.over, () => w.showLeft()]], n);
  }
  return false;
}

/** the front wheels and the back wheels of some bikes lit as the line names them, and the double over them */
const double = (w: GroupWorld, bikes: number, at: number[], fill: boolean): Cue[] => [
  [at[0], async () => { w.light(null); w.known('all', null); if (fill) await w.fillRow('front'); else w.light('front'); w.known('front', bikes); }],
  [at[1], async () => { if (fill) await w.fillRow('back'); else w.light('back'); w.known('back', bikes); }],
  [at[2], () => w.known('all', wheels(bikes))],
];

async function play(t: Teller, w: GroupWorld): Promise<Notes> {
  const run: Run = { overSaid: false, plusSaid: new Set() };
  // the need: Pebble builds toy bikes, every bike needs 2 wheels, and Pebble must make just enough
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith(H('intro'), [[AT.intro.bikes[0], () => w.bikesIn(PROBLEMS.demo, AT.intro.bikes[1])], [AT.intro.places, () => w.places(true)]]);
  // (see-through wheels: a bike short, then two wheels left over, each ringed)
  await t.sayWith(H('need'), [[AT.need[0], () => w.pretend('few')], [AT.need[1], () => w.pretend('many')], [AT.need[2], () => { w.pretend(null); w.places(false); }]]);

  // shown once: Pebble counts 4 bikes by twos, the narrator saying each number as its bike gets its wheels; the
  // groups and "times" are named after the bikes and wheels are seen; then the front and back wheels, a double
  t.beat(1);
  await t.sayWith(H('demo'), [[AT.demo.pal, () => t.pal('act')], ...AT.demo.count.map((s, k): Cue => [s, () => w.pairOn(k)])]);
  await t.sayWith(H('demo.groups'), [[AT.demoGroups[0], () => w.light('groups')], [AT.demoGroups[1], () => w.glow([wheels(PROBLEMS.demo)])]]);
  await t.sayWith(H('demo.double'), [[AT.demoDouble[0], () => w.countOff()], ...double(w, PROBLEMS.demo, AT.demoDouble.slice(1), false)]);

  // the child's try: 7 bikes with no wheels, nothing lit and no number of wheels shown
  t.beat(2);
  await t.sayWith(H('turn'), [[AT.turn.off, () => w.rollOff()], [AT.turn.bikes[0], () => w.bikesIn(PROBLEMS.first, AT.turn.bikes[1])]]);
  const first = await t.num(HOW, H('how'));
  t.myBet(String(first));
  await tryIt(t, w, run, first, PROBLEMS.first);
  t.myBet(null);
  // the working, for every child: the wheels go back, the child counts by twos, then finds the double
  let shownMe = false;
  if (first > 0) await t.sayWith(H('back'), [[0, () => w.wheelsOff()]]);
  // (after a first 0 the red rings of "not one bike can roll" go as the count begins)
  if (first > 0) await t.say(H('count'));
  else await t.sayWith(H('count'), [[0, () => w.showLeft(false)]]);
  await t.hands('Tap each bike', () => w.tapPairs(), () => { shownMe = true; w.finish(); });
  await t.sayWith(H('count.end'), [[AT.countEnd, () => w.glow([wheels(PROBLEMS.first)])]]);
  await t.sayWith(H('front'), [[AT.front[0], () => { w.glow(null); w.countOff(); }], [AT.front[1], () => w.light('bars')]]);
  await t.hands('Tap a front wheel', () => w.tapRow('front'), () => { shownMe = true; w.finish(); });
  // (the front wheels stay blue from the tap; their number comes as the line names them)
  await t.sayWith(H('double.7'), [[AT.double7[0], () => w.known('front', PROBLEMS.first)], [AT.double7[1], () => { w.light('back'); w.known('back', PROBLEMS.first); }],
    [AT.double7[2], () => w.known('all', wheels(PROBLEMS.first))]]);
  await t.go('Next');

  // the buddy's idea: the two numbers added (a child who typed it has heard why already, and skips it)
  if (!isBuddyIdea(first, PROBLEMS.first)) {
    t.beat(3);
    const b = PROBLEMS.buddy;
    await t.sayWith(H('try.buddy'), [[AT.buddy.off, () => w.rollOff()], [AT.buddy.bikes, () => w.bikesIn(b)],
      [AT.buddy.think, () => { t.thought('buddy', `${b} + ${GROUP} = ${buddyThinks(b)}`); t.buddy('think'); }], [AT.buddy.wheels[0], () => w.tryWheels(buddyThinks(b), AT.buddy.wheels[1])]]);
    await t.wait(REST);
    await t.sayWith(H('buddy.few'), [[AT.buddyFew, () => w.showLeft()]]);
    const pick = await t.pick(`What does ${b} times ${GROUP} mean?`, [{ id: 'plus', text: `${b} and ${GROUP} more` }, { id: 'groups', text: `${b} groups of ${GROUP}` }], H('buddy.ask'));
    if (pick === 'groups') { t.buddy('nod'); await t.sayWith(H('buddy.groups'), [[0, () => w.showLeft(false)], [AT.buddyGroups, () => w.light('groups')]]); }
    else { t.buddy('oops'); await t.sayWith(H('buddy.plus'), [[0, () => w.showLeft(false)], [AT.buddyPlus[0], () => w.showLeft()], [AT.buddyPlus[1], () => { w.showLeft(false); w.light('groups'); }]]); }
    // (the idea goes as the bare bikes get theirs)
    await t.sayWith(H('buddy.double'), [[0, () => { t.thought('buddy', null); w.showLeft(false); w.light(null); }], [AT.buddyDouble[0], () => w.fillAll()],
      ...double(w, b, AT.buddyDouble.slice(1), false)]);
    await t.go('Next');
  }

  // Pebble's idea: a count by twos that says two numbers at one bike
  t.beat(4);
  const p = PROBLEMS.pal, count = palCount(p);
  await t.sayWith(H('try.pal'), [[AT.pal.off, () => w.rollOff()], [AT.pal.bikes, () => w.bikesIn(p)],
    [AT.pal.act, () => t.pal('act')],
    ...count.map((c, k): Cue => [AT.pal.count[k], () => { w.palCount(c.bike, c.says); if (k === count.length - 1) t.thought('pal', String(palThinks(p))); }]),
    [AT.pal.wheels[0], () => w.tryWheels(palThinks(p), AT.pal.wheels[1])]]);
  await t.wait(REST);
  await t.sayWith(H('pal.over'), [[AT.palOver, () => w.showLeft()]]);
  // (Pebble's wheels stay on, the two over in front of the bikes, while the child reads the numbers)
  await t.say(H('pal.ask'));
  const find = async () => { let r = 'shown' as 'yes' | 'no' | 'shown'; await t.hands('Tap where the count went wrong', async () => { r = await w.tapSlip(); }, () => w.finish()); return r; };
  let found = await find();
  if (found === 'no') { await t.say(H('pal.hint')); found = await find(); }
  if (found === 'yes') t.pal('happy');
  const nums = count.filter(c => c.bike === PAL_SLIP).map(c => c.says);
  // (the two wheels over go back to the bench as the line says they were too many)
  await t.sayWith(H(found === 'yes' ? 'pal.found' : 'pal.look'), [[0, () => w.light(`bike:${PAL_SLIP}`)], [found === 'yes' ? AT.palFound.found : AT.palFound.look, () => w.glow(nums)],
    [found === 'yes' ? AT.palMade.found : AT.palMade.look, () => w.setWheels(wheels(p))]]);
  // (the six bikes have their twelve wheels: the rows light)
  await t.sayWith(H('pal.double'), [[AT.palDouble[0], () => { w.countOff(); w.light(null); t.thought('pal', null); }], ...double(w, p, AT.palDouble.slice(1), false)]);
  await t.go('Next');

  // by yourself, only for a child whose first number was not right: asked cold, nothing lit, the working after
  let tenth = false;
  if (first !== wheels(PROBLEMS.first)) {
    t.beat(5);
    const nine = PROBLEMS.alone;
    await t.sayWith(H('alone'), [[AT.alone[0], () => w.rollOff()], [AT.alone[1], () => w.bikesIn(nine)]]);
    const a = await t.num(HOW, H('how'));
    t.myBet(String(a));
    let right = await tryIt(t, w, run, a, nine, 1);
    t.myBet(null);
    if (!right) {
      // (after a 0 nothing comes off: "Have another go" ended its line)
      if (a > 0) await t.sayWith(H('alone.again'), [[0, () => w.wheelsOff()]]);
      const b2 = await t.num(HOW);
      t.myBet(String(b2));
      right = await tryIt(t, w, run, b2, nine, 2);
      t.myBet(null);
    }
    if (right) await t.sayWith(H('alone.see'), double(w, nine, AT.see, true));
    else {
      // ("Let's work this one out together": the wrong try's wheels roll back as it starts)
      await t.sayWith(H('alone.why'), [[0, () => w.wheelsOff()], ...double(w, nine, AT.why, true)]);
      await t.go('Next');
      // one more bike: the eighteen and their numbers stay through the try
      tenth = true;
      const ten = PROBLEMS.more;
      await t.sayWith(H('alone.more'), [[AT.more, () => w.addBike()]]);
      const c = await t.num(HOW);
      t.myBet(String(c));
      const good = await tryIt(t, w, run, c, ten);
      t.myBet(null);
      // (a try under the eighteen took them off: they come back on "Eighteen", with their number)
      const gone = c < wheels(nine);
      if (!good) await t.sayWith(H('more.why'), [[AT.moreWhy[0], () => { w.showLeft(false); return gone ? undefined : w.setWheels(Math.min(c, wheels(ten))); }],
        [AT.moreWhy[1], () => w.pairOn(ten - 1, undefined, false)], [AT.moreWhy[2], async () => { if (gone) await w.fillAll(); w.known('all', wheels(nine)); }],
        [AT.moreWhy[3], () => tenOn(w, ten)]]);
    }
    await t.go('Next');
  }

  // the written form, from the bikes, and the ending (what this child's hands did: rule 48)
  t.beat(6);
  const clearAll = () => { w.showLeft(false); w.known('front', null); w.known('back', null); w.known('all', null); };
  const add = async (bikes: number) => {
    const f = written(bikes);
    const at = AT.sumAdd[bikes];
    await t.sayWith(H(`sum.add.${bikes}`), [[at[0], () => { w.light('front'); w.writeSum(f.times, f.plus, 1); }], [at[1], () => { w.light('back'); w.writeSum(f.times, f.plus, 3); }],
      [at[2], () => w.writeSum(f.times, f.plus, 5)]]);
  };
  if (first === wheels(PROBLEMS.first)) {
    const f = written(PROBLEMS.first);
    await t.sayWith(H('sum.7'), [[0, () => { clearAll(); return w.bikesIn(PROBLEMS.first, 1.5, true); }], [AT.sum7[0], () => w.light('groups')], [AT.sum7[1], () => w.writeSum(f.times)]]);
    await add(PROBLEMS.first);
  } else {
    const f = written(PROBLEMS.alone);
    if (tenth) await t.sayWith(H('sum.9.ten'), [[0, () => { clearAll(); return w.dropBike(); }], [AT.sum9ten[0], () => w.light('groups')], [AT.sum9ten[1], () => w.writeSum(f.times)]]);
    else await t.sayWith(H('sum.9'), [[0, clearAll], [AT.sum9[0], () => w.light('groups')], [AT.sum9[1], () => w.writeSum(f.times)]]);
    await add(PROBLEMS.alone);
  }
  await t.sayWith(H(shownMe ? 'off.we' : 'off'), [[0, () => { w.light(null); t.pal('happy'); }], [AT.off, () => w.rollOff()]]);
  t.buddy('cheer');
  await t.wait(400);
  return { first };
}

async function check(t: Teller, w: GroupWorld, notes: Notes | null) {
  void notes;
  const run: Run = { overSaid: false, plusSaid: new Set() }, b = PROBLEMS.nextDay, f = written(b);
  await t.wait(700);
  // (the question stands over the bikes as the keys open)
  await t.sayWith(H('check'), [[AT.check[0], () => w.bikesIn(b)], [AT.check[1], () => w.writeAsk(asked(b))]]);
  const n = await t.num(HOW, H('how'));
  t.myBet(String(n));
  const right = await tryIt(t, w, run, n, b);
  t.myBet(null);
  // (a wrong answer: "Let's work it out together" ends the turn, and the try's wheels roll back as it is said)
  const at = right ? AT.nextShow : AT.nextWhy, off: Cue[] = right ? [] : [[0, () => { w.showLeft(false); w.light(null); return n === 0 ? undefined : w.wheelsOff(); }]];
  await t.sayWith(H(right ? 'next.show' : 'next.why'), [...off,
    [at[0], async () => { await w.fillRow('front'); w.known('front', b); }], [at[1], async () => { await w.fillRow('back'); w.known('back', b); }],
    [at[2], () => w.writeSum(f.times, f.plus)]]);
  await t.go('Next');
  // (the one stop kept here: the bikes go when the child has looked)
  await w.clear();
}

export const TWOS_LESSON: BeatLesson<GroupWorld> = {
  id: 'times-2', title: 'The 2s: Doubles', blurb: '7 × 2 is 7 groups of 2. It is 7 + 7, a double.', set: 'workshop', star: 'pebbletort', color: '#b8743a',
  // (a stand-in: the workshop's only card, until a card of toy bikes exists)
  art: 'learn/frac/card-choc.webp', voice: 'twos', beats: 7,
  world: async (sc: EpisodeScene) => { const { GroupKit } = await import('../../three/groupKit'); return new GroupKit(sc, { size: GROUP, look: 'bike', many: 'wheels', slips: TWOS_SLIPS, showMe: SHOW_ME }); },
  play, check,
  card: n => [`Your first answer: ${n.first} wheels for ${PROBLEMS.first} bikes.`, `${PROBLEMS.first} × ${GROUP} is ${PROBLEMS.first} groups of ${GROUP}. It is ${written(PROBLEMS.first).plus}, a double.`],
};
