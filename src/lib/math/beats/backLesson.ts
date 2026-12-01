// Count Back, grade 1: to take a few away, count back from the number you have, one number for each thing that
// goes (1.OA.C.5). Each number said is how many are left once that thing has gone, so the last number said is how
// many are left. The arithmetic, the trays and the two wrong ideas are in back.ts.
//
// The need: Sprout Bunny baked buns, the pink ones go to the neighbours, and each bun that stays gets a
// strawberry, so someone has to know how many will be left. It is shown once in the open (7 buns, 2 go: 6, 5).
// Then the child's tray has its blue buns under a flat cloth over every place, with the pink buns standing on top
// of it at its far end, so a child cannot count them and has to count back from the number on the tray (9, and 2
// go). The child's number is tried: the pink buns go, the cloth lifts, and
// that many strawberries come, one onto each bun, so a number too small leaves buns bare and one too big leaves
// strawberries with no bun. Right or wrong, the count back is then made by the child's own taps: each pink bun
// tapped hops off with the number of buns left on it. Sprout Bunny counts on by habit on the same nine buns
// ("10, 11"); the child says which way the count goes when buns go, 11 is tried as strawberries, and the right
// count is made again, with zero's sentence over a tray that holds still. The buddy's slip (the number you have
// said for the first bun that goes: 6, 5, 4) is tried with 4 strawberries, the child taps the bun where the count
// first went wrong, hears why, and finishes the count back with their own taps. A child who was not right at first
// gets a tray of their own under the cloth, and one more under the cloth with one pink bun if that number was wrong.
// The take-away sum is written last, from the last tray.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import type { Same } from './countonLesson';
import { type Tray, TRAYS, countBack, left, meaning, onCount, onIdea, slipCount, slipIdea } from './back';

/** each tray, as [buns on it, pink buns that go] */
export const DEMO: Tray = TRAYS.demo, FIRST: Tray = TRAYS.first, BUDDY: Tray = TRAYS.buddy, ALONE: Tray = TRAYS.alone, ONE: Tray = TRAYS.one, NEXT_DAY: Tray = TRAYS.nextDay;

/** what a light can go to: the blue buns, the pink buns, every bun on the tray, the buns that have gone, every bun
 *  on the tray and gone, or the sum's minus sign alone (null: none) */
export type BackLit = 'a' | 'b' | 'ab' | 'gone' | 'every' | 'sign' | null;
/** how the child's taps that send the pink buns off ended: all by the child, or with "Show me" */
export type Sent = 'done' | 'shown';

/** the short lines for a wrong tap while the buns go (three/slips.ts): heard once each, then only the shake */
export const BACK_SLIPS: Slips = { back: { stay: 'ep.back.slip.stay', gone: 'ep.back.slip.gone', find: 'ep.back.slip.find' } };

/** What's on the table in this lesson (three/frameKit.ts with strawberries): one bun tray of 10 places, the blue
 *  buns in its first places and the pink buns that will go in the next, a flat cloth that can cover the whole tray,
 *  and strawberries. Each call plays and resolves when it's over. */
export interface BackWorld extends World {
  /** a tray slides onto the table with `n` blue buns in its first places and `more` pink buns in the next; with
   *  `cloth`, a flat cloth lies over all ten places, the same shape whatever the number, the blue buns under it
   *  where they cannot be seen, and the pink buns stand on top of it in the last places, at its far end. A tray
   *  that was there leaves at once, with everything on it and beside it (`over`: it takes that many seconds, never
   *  quicker than usual) */
  trayIn(n: number, over?: number, more?: number, cloth?: boolean): Promise<void>;
  /** the number of buns on the tray stands over its far edge, in no colour (null: it goes) */
  known(c: 'ab', n: number | null): void;
  /** the `j`th pink bun to go (from the last place) hops off the tray to stand in front, if it is still on it;
   *  `over` seconds on, a ring and the number `n` come onto it, and the tray's number, if it stands, turns into `n`.
   *  For a bun in front already, only the ring comes and its number is set */
  back(j: number, n: number, over?: number): Promise<void>;
  /** the first half of a try: the pink buns go to the neighbours (every number goes), then a cloth lifts */
  uncover(): Promise<void>;
  /** the tray as it was before any bun went, in the open, with its number `start`: strawberries lift, buns that
   *  went come to their places again (or `away` new pink buns come) and lose their numbers */
  again(start: number, away: number): Promise<void>;
  /** the buns in front slide well aside, with their numbers, in the order they went */
  aside(over?: number): Promise<void>;
  /** the buns standing in front slide away, with their numbers */
  spareOff(over?: number): Promise<void>;
  /** a real try: `n` strawberries come one after another, one onto each bun on the tray; one with no bun stops in a
   *  row in front (`over`). After a cloth, they wait until it has gone */
  top(n: number, over?: number): Promise<void>;
  /** the story's own strawberries, picked by Sprout Bunny: the same movement as `top` */
  dress(n: number, over?: number): Promise<void>;
  /** every strawberry lifts away */
  topOff(): Promise<void>;
  /** yellow rings (nothing under the cloth is lit); 'sign' lights the sum's minus sign alone */
  light(what: BackLit): void;
  /** a red ring on what is left over: each bun with no strawberry, or each strawberry with no bun */
  showLeft(): Promise<void>;
  /** the child's taps send each pink bun on the tray off, as `back` does, counting back from `from`, a count word
   *  heard at each; a blue bun, or one that has gone, shakes */
  tapBack(from: number): Promise<Sent>;
  /** the child's one tap for the bun where a count back first went wrong: the first that went ('found'), another
   *  that went ('missed', with the number on it as `n`), or "Show me" ('shown'). A blue bun tapped shakes, the
   *  first time a short line says why, and the tap goes on */
  tapFirst(): Promise<{ how: Same; n?: number }>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the take-away sum over the tray: start − away = what is left, written up to its `upto`th piece (1: the
   *  start; 2: and the sign; 3: and the number that went; 5: all of it) */
  writeTake(start: number, away: number, upto?: number): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line. A picture: the second its words begin. A movement: [the
// second it begins, how many seconds it takes], so that it ends with the line. The tray's number stands at a fixed
// place over the tray, so it comes when its tray has come to rest.
// TODO retime after recording: every second here is an estimate from the words, at 2.6 words a second.
const AT = {
  /** the tray, at rest by "seven"; "The two pink ones" */
  intro: { tray: [0.2, 1.2], known: 1.4, pink: 2.6 },
  /** "gets a strawberry"; Sprout Bunny acts it */
  need: { top: [2.6, 0.8], act: 5 },
  /** "Seven is all the buns" */
  demo: 1.2,
  /** "One bun goes" (the hop) and "six" (its number); "One more goes" and "five"; "That is counting back" */
  demoCount: { count: [[0.2, 1.4], [3.1, 1.4]], gone: 6 },
  /** "The last number"; "Sprout Bunny picks" */
  demoLeft: { last: 0.4, pick: [2, 2] },
  /** the tray, at rest by "nine buns"; "The two pink ones"; the light off at the line's end */
  turn: { tray: [0.6, 1.2], known: 2.7, pink: 3.4, dark: 7.8 },
  /** "The pink buns go" (the pink buns go, then the cloth lifts); "here come ... strawberries", to the line's end */
  you: { go: 1.2, top: [2.2, 4.3] },
  /** "The pink buns go"; "here come eight strawberries" */
  both: { go: 4.5, top: [5.5, 2.6] },
  /** "The pink buns go" (zero) */
  zero: 2.6,
  /** the words that point at what is left over: "not every bun", "not every strawberry", zero's "buns are still on the tray" */
  left: { few: 2.8, over: 2.6, zero: 0.4 },
  /** "Nine"; "Eight"; "Counting back" */
  bothCount: { count: [2.9, 3.7], gone: 4.6 },
  /** "said nine for the first bun"; "nine is all the buns"; "When the first bun goes" (the hop) and "eight are left" */
  bothWhy: { one: 0.8, all: 3, first: [7.6, 1.6] },
  /** "the other pink bun" */
  bothTap: 1.4,
  /** "your seven" or "Here are all nine buns"; "Tap each pink bun" */
  yours: { again: 0.4, pink: 3.8 },
  show: { again: 1.9, pink: 5.8 },
  /** "Each number"; "the last number"; "seven buns are left" */
  firstLeft: { gone: 0.3, last: 3.6, a: 5.6 },
  /** "Here are the nine buns again"; "The two pink buns"; "Sprout Bunny counts"; "Ten"; "Eleven" */
  palIn: { again: 0.3, pink: 2.6, dark: 4.2, count: [6.4, 7.3] },
  /** "Let's try", after "Sprout Bunny says eleven are left" or "You and Sprout Bunny counted on to eleven" */
  tryPal: { back: [2.3, 3], on: [3.3, 3] },
  /** "Four strawberries found no bun" */
  palOver: 0.3,
  /** "When buns go"; "Eight"; "Seven"; "Seven" over; "Still seven" */
  palBack: { again: 1.9, count: [6.4, 7.2], a: 8, still: 10.4 },
  palOn: { again: 4.6, count: [9.8, 10.6], a: 11.2, still: 13.6 },
  /** the tray, at rest by "six"; "three pink buns"; "Your buddy counts back"; "Six"; "Five"; "Four" */
  buddyIn: { tray: [0.2, 1.2], known: 1.8, pink: 3, dark: 5.2, count: [7.2, 8, 8.8] },
  /** "Let's try" */
  tryBuddy: [2.4, 3],
  /** "One strawberry found no bun" */
  buddyOver: 0.3,
  /** "You found it" or "Look at this one"; "Six is all the buns"; "When the first bun goes" (the hop) and "five are left" */
  found: { one: 0.2, all: 1.6, first: [5.4, 1.6] },
  look: { one: 0.4, all: 2, first: [5.8, 1.6] },
  /** "the other pink buns" */
  buddyTap: 1.4,
  /** "five"; "Four"; "Three"; "Three buns are left" */
  so: { count: [1.9, 2.7, 3.5], a: 4.3 },
  /** the tray, at rest by "eight buns"; "The two pink ones"; the light off at the line's end */
  alone: { tray: [0.2, 1.2], known: 3.4, pink: 4.2, dark: 8.4 },
  /** "Here are all eight buns"; "Tap each pink bun" */
  aloneShow: { again: 1.9, pink: 5.8 },
  /** "Each number"; "Seven"; "Six"; "So six buns are left" */
  aloneLeft: { gone: 2.2, count: [4.6, 5.4], a: 7 },
  aloneSeen: { count: [4.4, 5.2], a: 6.8 },
  /** the tray, at rest by "six buns"; "The pink bun"; the light off at the line's end */
  one: { tray: [0.6, 1.2], known: 2.2, pink: 3.4, dark: 7.3 },
  /** "Here are all six buns"; "Only the pink bun goes"; "we count back one number" (the hop) and "Five"; "Five buns are left" */
  oneLeft: { again: 0.2, pink: 4, first: [6, 1.2], a: 8.8 },
  /** the sum written piece by piece as it is read, each with its light: the first number (every bun); "take away"
   *  (the sign); the second number (the buns that went); "is" and what is left */
  sum: { every: 3, sign: 3.4, gone: 4, a: 4.7 },
  /** "one number for each bun that went" (the buns that went); the tray goes at the line's end */
  off: { gone: 1.4, go: [2.9, 1.2] },
  /** the tray, at rest by "ten buns"; "The three pink ones"; the light off at the line's end */
  check: { tray: [1.8, 1.2], known: 3.4, pink: 4.2, dark: 9.6 },
  /** "Here are all ten buns"; "When the first bun goes" (the hop) and "nine are left"; "Then eight"; "Then seven"; "seven buns are left" */
  next: { again: 2.3, first: [6.4, 1.6], count: [10, 10.9], a: 14.6 },
};

/** the words a run of the lesson can say, all of them: the script's lines, and the two the kit asks for when a tap
 *  goes wrong (BACK_SLIPS) */
export const BACK_LINES = ['intro', 'need', 'demo', 'demo.count', 'demo.left', 'turn', 'how', 'try.you', 'try.you.one', 'try.both', 'right', 'few', 'over', 'try.zero', 'try.zero.one', 'zero',
  'both.count', 'both.why', 'both.tap', 'first.show', 'first.yours', 'first.left', 'pal.in', 'pal.ask', 'try.pal', 'try.pal.you', 'pal.over', 'pal.back', 'pal.on',
  'buddy.in', 'try.buddy', 'buddy.over', 'buddy.ask', 'buddy.hint', 'buddy.found', 'buddy.look', 'buddy.tap', 'buddy.so', 'alone', 'alone.show', 'alone.left', 'alone.seen',
  'one', 'one.left', 'sum.buddy', 'sum.alone', 'sum.one', 'off', 'check', 'next.show', 'slip.stay', 'slip.gone', 'slip.find'].map(k => `ep.back.${k}`);

/** which of the child's trays a try is on: the first (the buddy's slip may be the child's), any other, or the extra
 *  tray with one pink bun (its lines say "the pink bun") */
type On = 'first' | 'plain' | 'one';

/** The child's number of buns left: say whose it is, act it out whatever it is (the pink buns go at "go", the cloth
 *  lifts, and that many strawberries come at "here come", one onto each bun), say what it showed. On the first tray the buddy's slip is
 *  tried once for the two of them. True when every bun has a strawberry and none is left over. */
async function tryIt(t: Teller, w: BackWorld, n: number, tray: Tray, on: On): Promise<boolean> {
  const one = on === 'one' ? '.one' : '';
  if (n === 0) {
    // (a stop kept on purpose: nothing is coming, so nothing moves under "picks no strawberries at all")
    await t.sayWith(`ep.back.try.zero${one}`, [[AT.zero, async () => { await w.uncover(); await w.top(0); }]]);
    t.buddy('shrug');
    await t.sayWith('ep.back.zero', [[AT.left.zero, () => w.showLeft()]]);
    return false;
  }
  if (on === 'first' && n === slipIdea(tray)) {
    t.thought('buddy', String(n)); t.buddy('think');
    await t.sayWith('ep.back.try.both', [[AT.both.go, () => w.uncover()], [AT.both.top[0], () => w.top(n, AT.both.top[1])]]);
  } else await t.sayWith(`ep.back.try.you${one}`, [[AT.you.go, () => w.uncover()], [AT.you.top[0], () => w.top(n, AT.you.top[1])]], n);
  const m = meaning(n, left(tray));
  if (m.kind === 'right') { t.buddy('cheer'); t.pal('happy'); await t.say('ep.back.right', n); return true; }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  // (what is left over is ringed at the words that point to it, not before: the line is its picture's reason)
  await t.sayWith(`ep.back.${m.kind}`, [[AT.left[m.kind], () => w.showLeft()]], n);
  return false;
}

/** the child's taps that send the pink buns off, counting back from `from`, and how they ended */
async function sendOff(t: Teller, w: BackWorld, words: string, from: number): Promise<Sent> {
  const got: { how: Sent } = { how: 'shown' };
  await t.hands(words, async () => { got.how = await w.tapBack(from); }, () => w.finish());
  return got.how;
}
/** the child's one tap for the bun where the buddy's count first went wrong, how it ended, and the number on a
 *  wrong bun */
async function tapFirst(t: Teller, w: BackWorld): Promise<{ how: Same; n?: number }> {
  let got: { how: Same; n?: number } = { how: 'shown' };
  await t.hands('Tap that bun', async () => { got = await w.tapFirst(); }, () => w.finish());
  return got;
}
/** a count back said in a line, a cue for each number: the `j`th bun to go gets its number (from `first`) */
const counting = (w: BackWorld, ns: number[], at: number[], first = 1): Cue[] => ns.map((n, i): Cue => [at[i], () => w.back(first + i, n)]);

async function play(t: Teller, w: BackWorld): Promise<Notes> {
  // The need: why anyone wants to know how many buns will be left, each thing coming as it is named. The tray's
  // number is given with it.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith('ep.back.intro', [[AT.intro.tray[0], () => w.trayIn(left(DEMO), AT.intro.tray[1], DEMO[1])], [AT.intro.known, () => w.known('ab', DEMO[0])], [AT.intro.pink, () => w.light('b')]]);
  await t.sayWith('ep.back.need', [[AT.need.top[0], () => w.dress(1, AT.need.top[1])], [AT.need.act, () => t.pal('act')]]);

  // Shown once, in the open: 7, and 2 go. Each bun hops off as it goes, and its number (how many are left) comes
  // onto it and over the tray as it is said (rule 42).
  t.beat(1);
  const demo = countBack(...DEMO);
  await t.sayWith('ep.back.demo', [[0, () => w.topOff()], [AT.demo, () => w.light('ab')]]);
  await t.sayWith('ep.back.demo.count', [...demo.map((n, i): Cue => [AT.demoCount.count[i][0], () => w.back(i + 1, n, AT.demoCount.count[i][1])]), [AT.demoCount.gone, () => w.light('gone')]]);
  t.pal('happy');
  // (the last bun to go is ringed at "the last number"; then the buns in front go, and Sprout Bunny's strawberries come)
  await t.sayWith('ep.back.demo.left', [[AT.demoLeft.last, () => w.back(DEMO[1], demo[demo.length - 1])], [AT.demoLeft.pick[0], async () => { await w.spareOff(); await w.dress(left(DEMO), AT.demoLeft.pick[1]); }]]);

  // The child's try, under the cloth, and the working. Nothing is lit when the question opens, no bun has a
  // number, and the blue buns cannot be seen: only the tray's 9 stands, so the child counts back from it.
  t.beat(2);
  await t.sayWith('ep.back.turn', [[AT.turn.tray[0], () => w.trayIn(left(FIRST), AT.turn.tray[1], FIRST[1], true)], [AT.turn.known, () => w.known('ab', FIRST[0])], [AT.turn.pink, () => w.light('b')], [AT.turn.dark, () => w.light(null)]]);
  const first = await t.num('How many will be left?', 'ep.back.how');
  t.myBet(String(first));
  const right = await tryIt(t, w, first, FIRST, 'first');
  t.myBet(null);
  const count = countBack(...FIRST), both = first === slipIdea(FIRST);
  if (both) {
    // (this child made the buddy's slip themselves and gets no buddy tray, so the whole reason is given here: the
    // buns come back with no number over the tray, the slip's 9, 8 come onto them as they hop, then the tray is put
    // back with a true 9 over it and the first bun hops off with 8. That bun stays off, and the child sends the other)
    const slip = slipCount(...FIRST);
    await t.sayWith('ep.back.both.count', [[0, () => { const p = w.again(...FIRST); w.known('ab', null); return p; }], ...counting(w, slip, AT.bothCount.count), [AT.bothCount.gone, () => w.light('gone')]]);
    await t.sayWith('ep.back.both.why', [[AT.bothWhy.one, () => w.back(1, slip[0])], [AT.bothWhy.all, () => { const p = w.again(...FIRST); w.light('ab'); return p; }], [AT.bothWhy.first[0], () => w.back(1, count[0], AT.bothWhy.first[1])]]);
    t.thought('buddy', null);
    await t.sayWith('ep.back.both.tap', [[AT.bothTap, () => w.light('b')]]);
    await sendOff(t, w, 'Tap the pink bun', count[0]);
  } else {
    // (every bun in the open together for the first time; the strawberries lift for the right child too)
    if (right) await t.sayWith('ep.back.first.yours', [[AT.yours.again, () => w.again(...FIRST)], [AT.yours.pink, () => w.light('b')]]);
    else await t.sayWith('ep.back.first.show', [[AT.show.again, () => w.again(...FIRST)], [AT.show.pink, () => w.light('b')]]);
    // (a stop kept on purpose: a count heard number by number, at the child's own taps)
    await sendOff(t, w, 'Tap each pink bun', FIRST[0]);
  }
  await t.sayWith('ep.back.first.left', [[AT.firstLeft.gone, () => w.light('gone')], [AT.firstLeft.last, () => w.back(FIRST[1], count[count.length - 1])], [AT.firstLeft.a, () => w.light('a')]]);
  await t.go('Next');

  // Sprout Bunny's idea: the count goes on by habit, on the same nine buns ("10, 11"). The tray's number goes as
  // Sprout Bunny counts (the numbers live on the buns and in the bubble). The child says which way the count goes
  // when buns go, before anything shows it; then 11 is tried as strawberries, and the right count is made again,
  // with zero's sentence over a tray that holds still.
  t.beat(3);
  t.pal('hop');
  const on = onCount(...FIRST);
  await t.sayWith('ep.back.pal.in', [[AT.palIn.again, () => w.again(...FIRST)], [AT.palIn.pink, () => w.light('b')], [AT.palIn.dark, () => { w.known('ab', null); w.light(null); }],
    ...on.map((n, i): Cue => [AT.palIn.count[i], () => { const p = w.back(i + 1, n); if (i === on.length - 1) t.thought('pal', String(onIdea(FIRST))); return p; }])]);
  t.pal('act');
  const way = await t.pick('Count on or count back?', [{ id: 'on', text: `Count on: ${on.join(', ')}` }, { id: 'back', text: `Count back: ${count.join(', ')}` }], 'ep.back.pal.ask');
  // (the child who picked "count on" counted on with Sprout Bunny, and is told so)
  const tp = AT.tryPal[way === 'back' ? 'back' : 'on'];
  await t.sayWith(way === 'back' ? 'ep.back.try.pal' : 'ep.back.try.pal.you', [[tp[0], async () => { await w.spareOff(); await w.top(onIdea(FIRST), tp[1]); }]]);
  t.pal('sad');
  await t.sayWith('ep.back.pal.over', [[AT.palOver, () => w.showLeft()]]);
  if (way === 'back') { t.buddy('nod'); t.pal('happy'); } else t.buddy('shrug');
  const pw = way === 'back' ? AT.palBack : AT.palOn;
  // (from "If no bun goes" to the line's end nothing moves; at "Still seven" the tray's number rings)
  await t.sayWith(`ep.back.pal.${way === 'back' ? 'back' : 'on'}`, [[0, () => t.thought('pal', null)], [pw.again, () => w.again(...FIRST)], ...counting(w, count, pw.count), [pw.a, () => w.light('a')], [pw.still, () => w.known('ab', left(FIRST))]]);
  await t.go('Next');

  // The buddy's idea: the number you have is said for the first bun that goes, so 6 take away 3 is counted "6, 5,
  // 4". It is put on the buns as it is said (a picture), with no number over the tray, and its 4 is really tried
  // with the three buns well aside: one strawberry finds no bun. The child taps the bun where the count first went
  // wrong; the reason is said on the tray put back; then the child's own taps finish the count back. A child whose
  // first number was this slip has heard the reason on their own tray.
  if (!both) {
    t.beat(4);
    t.buddy('think');
    const slip = slipCount(...BUDDY), bc = countBack(...BUDDY);
    await t.sayWith('ep.back.buddy.in', [[AT.buddyIn.tray[0], () => w.trayIn(left(BUDDY), AT.buddyIn.tray[1], BUDDY[1])], [AT.buddyIn.known, () => w.known('ab', BUDDY[0])], [AT.buddyIn.pink, () => w.light('b')],
      [AT.buddyIn.dark, () => { w.known('ab', null); w.light(null); }], ...slip.map((n, i): Cue => [AT.buddyIn.count[i], () => { const p = w.back(i + 1, n); if (i === slip.length - 1) t.thought('buddy', String(slipIdea(BUDDY))); return p; }])]);
    await t.sayWith('ep.back.try.buddy', [[AT.tryBuddy[0], async () => { await w.aside(); await w.top(slipIdea(BUDDY), AT.tryBuddy[1]); }]]);
    t.buddy('shrug');
    await t.sayWith('ep.back.buddy.over', [[AT.buddyOver, () => w.showLeft()]]);
    // (the strawberries and the red ring go as the question begins; the buddy's 6, 5, 4 stay on the buns aside)
    await t.sayWith('ep.back.buddy.ask', [[0, () => w.topOff()]]);
    // (a stop kept on purpose: a question, and then a job for the child's hands. A first wrong tap gets a hint and
    // a second go; after a second, or "Show me", the bun is pointed out)
    const tap = await tapFirst(t, w);
    let how = tap.how;
    if (how === 'missed') { await t.say('ep.back.buddy.hint', tap.n); how = (await tapFirst(t, w)).how; }
    t.buddy('oops');
    const at = how === 'found' ? AT.found : AT.look;
    await t.sayWith(how === 'found' ? 'ep.back.buddy.found' : 'ep.back.buddy.look', [[at.one, () => w.back(1, slip[0])], [at.all, () => { const p = w.again(...BUDDY); w.light('ab'); return p; }], [at.first[0], () => w.back(1, bc[0], at.first[1])]]);
    await t.sayWith('ep.back.buddy.tap', [[0, () => t.thought('buddy', null)], [AT.buddyTap, () => w.light('b')]]);
    await sendOff(t, w, 'Tap each pink bun', bc[0]);
    await t.sayWith('ep.back.buddy.so', [...counting(w, bc, AT.so.count), [AT.so.a, () => w.light('a')]]);
    t.buddy('nod');
    await t.go('Next');
  }

  // The child alone (rules 12a, 47): a child who was not right at first gets a tray under the cloth, asked cold, and
  // sends its pink buns off with their own taps. If that number was wrong too, one more tray under the cloth, with
  // one pink bun. A child who was right goes on.
  let last: Tray = BUDDY, sum = 'buddy';
  if (first !== left(FIRST)) {
    t.beat(5);
    await t.sayWith('ep.back.alone', [[AT.alone.tray[0], () => w.trayIn(left(ALONE), AT.alone.tray[1], ALONE[1], true)], [AT.alone.known, () => w.known('ab', ALONE[0])], [AT.alone.pink, () => w.light('b')], [AT.alone.dark, () => w.light(null)]]);
    const n = await t.num('How many will be left?', 'ep.back.how');
    t.myBet(String(n));
    const ok = await tryIt(t, w, n, ALONE, 'plain');
    t.myBet(null);
    if (ok) t.buddy('clap');
    await t.sayWith('ep.back.alone.show', [[AT.aloneShow.again, () => w.again(...ALONE)], [AT.aloneShow.pink, () => w.light('b')]]);
    const how = await sendOff(t, w, 'Tap each pink bun', ALONE[0]);
    const ac = countBack(...ALONE);
    if (how === 'done') await t.sayWith('ep.back.alone.left', [[AT.aloneLeft.gone, () => w.light('gone')], ...counting(w, ac, AT.aloneLeft.count), [AT.aloneLeft.a, () => w.light('a')]]);
    else await t.sayWith('ep.back.alone.seen', [...counting(w, ac, AT.aloneSeen.count), [AT.aloneSeen.a, () => w.light('a')]]);
    last = ALONE; sum = 'alone';
    if (!ok) {
      // (the working stays until the child moves on, before the next question: rule 11)
      await t.go('Next');
      await t.sayWith('ep.back.one', [[AT.one.tray[0], () => w.trayIn(left(ONE), AT.one.tray[1], ONE[1], true)], [AT.one.known, () => w.known('ab', ONE[0])], [AT.one.pink, () => w.light('b')], [AT.one.dark, () => w.light(null)]]);
      const m = await t.num('How many will be left?', 'ep.back.how');
      t.myBet(String(m));
      if (await tryIt(t, w, m, ONE, 'one')) t.buddy('clap');
      t.myBet(null);
      await t.sayWith('ep.back.one.left', [[AT.oneLeft.again, () => w.again(...ONE)], [AT.oneLeft.pink, () => w.light('b')], [AT.oneLeft.first[0], () => w.back(1, countBack(...ONE)[0], AT.oneLeft.first[1])], [AT.oneLeft.a, () => w.light('a')]]);
      last = ONE; sum = 'one';
    }
  }

  // The written form comes last, from the last tray, written piece by piece as it is read: each number as it is
  // lit on its buns, and the minus sign, alone lit, at "take away". It stays until the child moves on.
  t.beat(6);
  const write = (upto: number, lit: BackLit) => () => { w.writeTake(...last, upto); w.light(lit); };
  await t.sayWith(`ep.back.sum.${sum}`, [[AT.sum.every, write(1, 'every')], [AT.sum.sign, write(2, 'sign')], [AT.sum.gone, write(3, 'gone')], [AT.sum.a, write(5, 'a')]]);
  await t.go('Next');

  // This story's own ending, the same words for every child (each one counted back, by taps or by watching "Show
  // me"): the buns that went are lit with their numbers, and the tray goes with everything on it and beside it.
  t.pal('happy'); t.buddy('jump');
  await t.sayWith('ep.back.off', [[AT.off.gone, () => w.light('gone')], [AT.off.go[0], () => w.clear(AT.off.go[1])]]);
  await t.wait(400);
  return { first };
}

/** The next day: one new tray of 10 under the cloth, 3 go, asked cold; then the count back, one number a bun. */
async function check(t: Teller, w: BackWorld) {
  await t.sayWith('ep.back.check', [[AT.check.tray[0], () => w.trayIn(left(NEXT_DAY), AT.check.tray[1], NEXT_DAY[1], true)], [AT.check.known, () => w.known('ab', NEXT_DAY[0])], [AT.check.pink, () => w.light('b')], [AT.check.dark, () => w.light(null)]]);
  const n = await t.num('How many will be left?', 'ep.back.how');
  t.myBet(String(n));
  await tryIt(t, w, n, NEXT_DAY, 'plain');
  t.myBet(null);
  const nc = countBack(...NEXT_DAY);
  await t.sayWith('ep.back.next.show', [[AT.next.again, () => w.again(...NEXT_DAY)], [AT.next.first[0], () => w.back(1, nc[0], AT.next.first[1])], ...counting(w, nc.slice(1), AT.next.count, 2), [AT.next.a, () => w.light('a')]]);
  await t.go('Next');
  // (a stop kept on purpose: the tray leaves after the last line, with nothing left to say over it)
  await w.clear();
}

export const BACK_LESSON: BeatLesson<BackWorld> = {
  id: 'count-back', title: 'Count Back', blurb: 'Count back from the number you have, one number for each thing that goes.', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a painted card of its own)
  art: 'learn/ep/card-buns.webp', voice: 'back', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { topper: 'strawberries', berry: true, aside: true, slips: BACK_SLIPS }); },
  play, check,
  card: n => [`Your first answer was ${n.first ?? '?'}. When ${FIRST[1]} of ${FIRST[0]} buns go, ${left(FIRST)} are left.`, 'To take away, count back from the number you have, one number for each thing that goes. The last number is how many are left.'],
};
