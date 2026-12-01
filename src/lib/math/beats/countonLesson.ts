// Count On, grade 1: to add two groups, start at the bigger number and count on the smaller one, one number for
// each thing (1.OA.C.5, 1.OA.C.6). The idea has two halves: a group whose number is known is not counted
// again, and the count starts from the bigger group.
//
// The need: Sprout Bunny is baking for a party where every bun wears a cherry, so someone has to know how many
// buns are on the tray. It is shown once (5 blue buns and 2 pink: 5, then 6, 7). Then the child sees 6 blue
// buns and 3 pink ones and says how many: that many cherries really come, one onto each bun, so a number too
// small leaves buns with none and a number too big leaves cherries with no bun. Right or wrong, the count is
// then shown on the tray: the blue buns are 6, and each pink bun gets the next number. The buddy's wrong idea
// (the start number is said again for the first new bun: 4 and 3 more counted "4, 5, 6") is tried on its own
// tray with 6 cherries, and the child taps the pink bun where the count went wrong. A child who made that slip
// themselves hears the reason on their own tray and gets no buddy tray. The Glimmer's idea is not wrong, only
// long (2 blue and 6 pink counted on from 2, six count words): the child picks the quicker number to start
// from and counts on the two blue buns with their own taps. A child who was not right at first counts on one
// more tray with their own taps and types the number. The sum is written last, from the tray then on the
// table, and the buns go to the party with a cherry each.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import { type Tray, countOn, counted, fromFirst, meaning, slipCount, slipIdea, start, total } from './counton';

/** each tray's buns, as [blue, pink] */
export const DEMO: Tray = [5, 2], FIRST: Tray = [6, 3], BUDDY: Tray = [4, 3], PAL: Tray = [2, 6], EXTRA: Tray = [7, 3], NEXT_DAY: Tray = [3, 5];
type Shown = 'p9' | 'p8';

/** what a light can go to: the blue buns, the pink buns, or every bun (null: none) */
export type OnLit = 'a' | 'b' | 'ab' | null;
/** how the child's one tap for the bun where a count went wrong ended: on that bun, on another, or with "Show me" */
export type Same = 'found' | 'missed' | 'shown';

/** the short lines for a wrong tap while the child counts (three/slips.ts): heard once each, then only the shake */
export const COUNTON_SLIPS: Slips = { twice: 'ep.counton.slip.twice', count: { b: 'ep.counton.slip.blue', a: 'ep.counton.slip.pink' } };

/** What's on the table in this lesson (three/frameKit.ts with cherries): one bun tray of 10 places, blue buns
 *  in its first places and pink buns after them, and dark red cherries. Each call plays and resolves when
 *  it's over. */
export interface OnWorld extends World {
  /** a tray slides onto the table with `n` blue buns in its first places and `more` pink buns in the next;
   *  a tray that was there leaves at once, with everything on it and beside it (`over`: it takes that many
   *  seconds, never quicker than usual) */
  trayIn(n: number, over?: number, more?: number): Promise<void>;
  /** `n` pink buns come one after another, each into the next empty place (`over`) */
  more(n: number, over?: number): Promise<void>;
  /** the number of one colour's buns, which is known and not counted, stands over the tray behind them in
   *  their colour */
  known(c: 'a' | 'b', n: number): void;
  /** the light goes to the `k`th bun of a colour (the pink ones unless said), and the number `n` stands on it */
  count(k: number, n: number, c?: 'a' | 'b'): void;
  /** a count's numbers and its light go (a known number stays) */
  uncount(): void;
  /** a real try: `n` cherries come one after another, one onto each bun that has none; a cherry with no bun
   *  stops in a row in front of the tray (`over`). A count's numbers go */
  top(n: number, over?: number): Promise<void>;
  /** the story's own cherries, put on by Sprout Bunny: the same movement as `top` */
  dress(n: number, over?: number): Promise<void>;
  /** every cherry lifts away, from the buns and from the row in front */
  topOff(): Promise<void>;
  /** yellow rings on the blue buns, the pink buns, or every bun (null: none) */
  light(what: OnLit): void;
  /** a red ring on what is left over: each bun with no cherry, or each cherry with no bun */
  showLeft(): Promise<void>;
  /** the child's one tap for the first pink bun; any other bun shakes and ends it too */
  tapSame(): Promise<Same>;
  /** the child's taps: each bun of colour `c` (pink unless said) tapped gets the next number after `from`,
   *  and the number is heard; a bun of the other colour or one already counted shakes. When the last is
   *  counted the numbers go (a question follows), unless `keep` */
  tapCount(from: number, c?: 'a' | 'b', keep?: boolean): Promise<void>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the sum stands over the tray: a + b = their total, each number in its buns' colour */
  writeSum(a: number, b: number): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line. A picture: the second its words begin. A movement: [the
// second it begins, how many seconds it takes]. No line is recorded yet, so every second below is an estimate
// from the words at 2.5 words a second (a count word said alone: 0.7 s), to be read off the clips' word times.
const AT = {
  /** "Here are five blue buns"; "blue buns on the tray", the tray at rest; "and here come two pink buns" */
  intro: { tray: [2.8, 1.2], known: 4.2, more: [6.4, 1.6] }, // TODO retime after recording
  /** "wears a cherry" */
  need: [2, 0.8], // TODO retime after recording
  /** "five blue buns" */
  demo: 2.4, // TODO retime after recording
  /** each count word after "for each pink bun" */
  demoCount: [6.2, 6.9], // TODO retime after recording
  /** "five buns"; "two more"; "gets seven cherries" */
  full: { a: 2.4, b: 3.6, top: [6.4, 2.4] }, // TODO retime after recording
  /** "Here is a new tray"; "six blue buns"; "now three pink buns come" */
  turn: { tray: [1.6, 1.4], known: 4.4, more: [6, 1.6] }, // TODO retime after recording
  /** "get as many cherries as you said, and put one on each bun, and see" */
  you: [0.5, 3.2], // TODO retime after recording
  /** "Let's get eight cherries and put one on each bun, and see" */
  both: [4, 3], // TODO retime after recording
  /** the words that point at what is left over: "Look, not every bun", "Look, not every cherry", "Look, each of these buns" */
  left: { few: 3.2, over: 3.2, zero: 2.4 }, // TODO retime after recording
  /** each of the buddy's count words; "we already said six for the blue buns"; "the first pink bun"; "Seven" */
  bothWhy: { count: [4.8, 5.5, 6.2], blue: 7.4, first: 11, more: 15.8 }, // TODO retime after recording
  /** the buns whose number is known ("The blue buns are six", "The bigger number is five, the pink buns"); each count word; "There are nine buns" */
  show: {
    p9: { known: 1.6, count: [8.8, 9.5, 10.2], all: 11 }, // TODO retime after recording
    p8: { known: 1.6, count: [10, 10.7, 11.4], all: 12.2 }, // TODO retime after recording
  } as Record<Shown, { known: number; count: number[]; all: number }>,
  /** "Here is another tray"; "four blue buns" */
  buddyIn: { tray: [0.2, 1.4], known: 2.4 }, // TODO retime after recording
  /** each count word after "your buddy's count" */
  buddy: [5.2, 5.9, 6.6], // TODO retime after recording
  /** "get six cherries and put one on each bun, and see" */
  six: [3.2, 3], // TODO retime after recording
  /** "one bun has none" */
  bare: 2, // TODO retime after recording
  /** the buddy's numbers come back onto the pink buns under "The count went wrong on one pink bun"; the light is off before "Tap" */
  ask: { count: [0.5, 0.9, 1.3], dark: 2 }, // TODO retime after recording
  /** "We already said four for the blue buns"; "the first pink bun"; "Five" */
  found: { blue: 1.2, first: 4.8, more: 9.6 }, // TODO retime after recording
  /** "this one"; then as in `found`, one word later */
  look: { one: 0.4, blue: 1.6, first: 5.2, more: 10 }, // TODO retime after recording
  /** each count word after "like this"; "There are seven buns" */
  so: { count: [3.2, 3.9, 4.6], all: 5.4 }, // TODO retime after recording
  /** the tray comes under "has an idea too"; "two blue buns"; "six pink buns" */
  palIn: { tray: [1.2, 1.4], a: 3.6, b: 5.2 }, // TODO retime after recording
  /** "starts at two, the blue buns"; each count word */
  pal: { blue: 1.2, count: [6.8, 7.5, 8.2, 8.9, 9.6, 10.3] }, // TODO retime after recording
  /** "six pink buns already"; "the two blue buns" */
  big: { b: 3.2, a: 5.6 }, // TODO retime after recording
  /** "left six buns to count"; "If we start at six"; "the two blue buns" */
  small: { six: 2, start: 4.4, a: 6.4 }, // TODO retime after recording
  /** "Start at six" */
  palTap: 1.6, // TODO retime after recording
  /** "only two numbers"; "the same buns either way"; "the bigger number" */
  done: { two: 0.4, same: 5, bigger: 8.4 }, // TODO retime after recording
  /** "This last tray"; "seven blue buns"; "Start at seven" */
  extra: { tray: [0.2, 1.6], known: 3.6, start: 7.2 }, // TODO retime after recording
  /** "started at seven"; "eight, nine, ten"; "how many buns there are" */
  why: { start: 2, count: [4, 4.5, 5], all: 7.6 }, // TODO retime after recording
  /** "write"; the blue buns' number; the pink buns' number; the total; "the bigger number"; "count on" the smaller one */
  sum: { write: 0.4, a: 2.8, b: 3.6, all: 4.4, bigger: 7.4, more: 9 }, // TODO retime after recording
  /** "Each bun gets its cherry"; "the tray is carried out" */
  off: { top: [4.6, 2.6], go: [7.6, 1.6] }, // TODO retime after recording
  /** "a new tray"; "three blue buns"; "five pink buns" */
  check: { tray: [0.6, 1.6], a: 4.8, b: 6.4 }, // TODO retime after recording
};

/** the words a run of the lesson can say, all of them: the script's lines, and the three the kit asks for
 *  when a tap goes wrong in a count (COUNTON_SLIPS) */
export const COUNTON_LINES = ['intro', 'need', 'demo', 'demo.count', 'demo.full', 'turn', 'how', 'try.you', 'try.both', 'right', 'few', 'over', 'try.zero', 'zero',
  'both.why', 'p9.show', 'p8.show', 'buddy.in', 'try.buddy', 'buddy.six', 'buddy.bare', 'buddy.ask', 'buddy.hint', 'buddy.found', 'buddy.look', 'buddy.so',
  'pal.in', 'try.pal', 'pal.ask', 'pal.big', 'pal.small', 'pal.tap', 'pal.done', 'extra', 'alone.how', 'alone.why', 'sum.2', 'sum.7', 'off', 'check',
  'slip.twice', 'slip.blue', 'slip.pink'].map(k => `ep.counton.${k}`);

/** The child's number of buns: say whose it is, act it out whatever it is (that many cherries, one onto each
 *  bun), say what it showed. `both`: the buddy has the same number, so it is tried once for the two of them.
 *  True when every bun has a cherry and none is left. */
async function tryIt(t: Teller, w: OnWorld, n: number, tray: Tray, both = false): Promise<boolean> {
  if (n === 0) {
    // (a stop kept on purpose: nothing is coming, so there is no movement to put under these words)
    await t.sayWith('ep.counton.try.zero', [[0, () => w.top(0)]]);
    t.buddy('shrug');
    await t.sayWith('ep.counton.zero', [[AT.left.zero, () => w.showLeft()]]);
    return false;
  }
  if (both) { t.thought('buddy', String(n)); t.buddy('think'); await t.sayWith('ep.counton.try.both', [[AT.both[0], () => w.top(n, AT.both[1])]]); }
  else await t.sayWith('ep.counton.try.you', [[AT.you[0], () => w.top(n, AT.you[1])]], n);
  const m = meaning(n, total(tray));
  if (m.kind === 'right') { t.buddy('cheer'); t.pal('happy'); await t.say('ep.counton.right', n); return true; }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  // (what is left over is ringed at the words that point to it, not before: the line is its picture's reason)
  await t.sayWith(`ep.counton.${m.kind}`, [[AT.left[m.kind], () => w.showLeft()]], n);
  return false;
}

/** "How many buns?": the child's number is acted out, and then, right or wrong, the count is shown on the
 *  tray: the bigger group's buns are lit as their known number is said, and each bun of the other group is lit
 *  and numbered as its number is said (one cue for each number, rule 42). It stays until the child taps Next.
 *  `friend`: on this tray the buddy's slip is a number the child may give too. Returns their number. */
async function howMany(t: Teller, w: OnWorld, tray: Tray, shown: Shown, friend = false): Promise<number> {
  const n = await t.num('How many buns?', 'ep.counton.how');
  t.myBet(String(n));
  const both = friend && n === slipIdea(tray);
  const right = await tryIt(t, w, n, tray, both);
  t.myBet(null);
  if (both) {
    // (this child made the buddy's slip themselves and gets no buddy tray, so the whole reason is given here,
    // on their own tray: the cherries go, the slip's numbers come onto the pink buns as they are said, the blue
    // buns are lit at "we already said 6", the first pink bun at its words, and its number turns into 7)
    const [blue, pink] = tray;
    await t.sayWith('ep.counton.both.why', [[0, () => w.topOff()], ...slipCount(blue, pink).map((k, i): Cue => [AT.bothWhy.count[i], () => w.count(i + 1, k)]),
      [AT.bothWhy.blue, () => w.light('a')], [AT.bothWhy.first, () => w.count(1, blue)], [AT.bothWhy.more, () => w.count(1, blue + 1)]]);
    t.thought('buddy', null);
  }
  const c = counted(tray), from = start(tray), s = AT.show[shown];
  // (a wrong number's cherries go at the line's start, or the slip's numbers when the cherries have gone
  // already; the right child's cherries stay on their buns)
  const off: Cue[] = right ? [] : [[0, () => (both ? w.uncount() : w.topOff())]];
  await t.sayWith(`ep.counton.${shown}.show`, [...off, [s.known, () => w.light(c === 'b' ? 'a' : 'b')],
    ...countOn(from, total(tray) - from).map((k, i): Cue => [s.count[i], () => w.count(i + 1, k, c)]), [s.all, () => w.light('ab')]]);
  await t.go('Next');
  return n;
}

/** the child's one tap for the pink bun where the buddy's count went wrong, and how it ended */
async function tapWrong(t: Teller, w: OnWorld): Promise<Same> {
  const got: { how: Same } = { how: 'shown' };
  await t.hands('Tap that pink bun', async () => { got.how = await w.tapSame(); }, () => w.finish());
  return got.how;
}

async function play(t: Teller, w: OnWorld): Promise<Notes> {
  // The need: why anyone wants to know how many buns, each thing coming as it is named. The blue buns' number
  // is given with them: it is known from here on, and never counted.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith('ep.counton.intro', [[AT.intro.tray[0], () => w.trayIn(DEMO[0], AT.intro.tray[1])], [AT.intro.known, () => w.known('a', DEMO[0])], [AT.intro.more[0], () => w.more(DEMO[1], AT.intro.more[1])]]);
  await t.sayWith('ep.counton.need', [[AT.need[0], () => w.dress(1, AT.need[1])]]);

  // Shown once, on a small case: 5 and 2 more.
  t.beat(1);
  await t.sayWith('ep.counton.demo', [[0, () => w.topOff()], [AT.demo, () => w.light('a')]]);
  await t.sayWith('ep.counton.demo.count', countOn(DEMO[0], DEMO[1]).map((k, i): Cue => [AT.demoCount[i], () => w.count(i + 1, k)]));
  t.pal('happy');
  await t.sayWith('ep.counton.demo.full', [[AT.full.a, () => w.light('a')], [AT.full.b, () => w.light('b')], [AT.full.top[0], () => w.dress(total(DEMO), AT.full.top[1])]]);

  // The child's try, and the working. Nothing is lit or counted before the question: the child counts on in
  // their head from the 6 that stands over the blue buns.
  t.beat(2);
  await t.sayWith('ep.counton.turn', [[AT.turn.tray[0], () => w.trayIn(FIRST[0], AT.turn.tray[1])], [AT.turn.known, () => w.known('a', FIRST[0])], [AT.turn.more[0], () => w.more(FIRST[1], AT.turn.more[1])]]);
  const first = await howMany(t, w, FIRST, 'p9', true);

  // The buddy's idea: the start number is said again for the first pink bun, so 4 and 3 more are counted
  // "4, 5, 6". The count is put on the buns as it is said (a picture), and its 6 is really tried: 6 cherries
  // leave one bun bare. Then the child finds the bun where the count went wrong with a tap that can be wrong
  // (any other bun shakes); the ring that answers comes with the line that answers, never while the question
  // is open (rule 41). A child whose own first number was this slip has heard the reason on their own tray.
  if (first !== slipIdea(FIRST)) {
    t.beat(3);
    await t.sayWith('ep.counton.buddy.in', [[AT.buddyIn.tray[0], () => w.trayIn(BUDDY[0], AT.buddyIn.tray[1], BUDDY[1])], [AT.buddyIn.known, () => w.known('a', BUDDY[0])]]);
    t.buddy('think');
    const slip = slipCount(BUDDY[0], BUDDY[1]);
    await t.sayWith('ep.counton.try.buddy', slip.map((k, i): Cue => [AT.buddy[i], () => { w.count(i + 1, k); if (i === slip.length - 1) t.thought('buddy', String(slipIdea(BUDDY))); }]));
    await t.sayWith('ep.counton.buddy.six', [[AT.six[0], () => w.top(slipIdea(BUDDY), AT.six[1])]]);
    t.buddy('shrug');
    await t.sayWith('ep.counton.buddy.bare', [[AT.bare, () => w.showLeft()]]);
    // (the cherries and the red ring go as the question begins: the ring is on the last pink bun and would be
    // tapped. The cherries took the count's numbers with them, so the buddy's numbers come back onto the pink
    // buns, and the light is off before the child is told to tap)
    await t.sayWith('ep.counton.buddy.ask', [[0, () => w.topOff()], ...slip.map((k, i): Cue => [AT.ask.count[i], () => w.count(i + 1, k)]), [AT.ask.dark, () => w.light(null)]]);
    // (a stop kept on purpose: a question, and then a job for the child's hands. A first wrong tap gets a hint
    // and a second go; after a second, or "Show me", the bun is pointed out)
    let how = await tapWrong(t, w);
    if (how === 'missed') { await t.say('ep.counton.buddy.hint'); how = await tapWrong(t, w); }
    t.buddy('oops');
    if (how === 'found') await t.sayWith('ep.counton.buddy.found', [[AT.found.blue, () => w.light('a')], [AT.found.first, () => w.count(1, BUDDY[0])], [AT.found.more, () => w.count(1, BUDDY[0] + 1)]]);
    else await t.sayWith('ep.counton.buddy.look', [[AT.look.one, () => w.count(1, BUDDY[0])], [AT.look.blue, () => w.light('a')], [AT.look.first, () => w.count(1, BUDDY[0])], [AT.look.more, () => w.count(1, BUDDY[0] + 1)]]);
    // (the idea is closed, rules 2 and 26: the count is said from 4, each pink bun's number put right as it is said)
    t.thought('buddy', null);
    await t.sayWith('ep.counton.buddy.so', [...countOn(BUDDY[0], BUDDY[1]).map((k, i): Cue => [AT.so.count[i], () => w.count(i + 1, k)]), [AT.so.all, () => w.light('ab')]]);
    t.buddy('nod');
    await t.go('Next');
  }

  // The Glimmer's idea: counts on from the first number though it is the smaller, six count words. It is right
  // and long. The child picks the quicker number to start from (a pick that can be wrong), and then does the
  // short count with their own taps on the two blue buns; their 7 and 8 stay for the line about them.
  t.beat(4);
  await t.sayWith('ep.counton.pal.in', [[AT.palIn.tray[0], () => w.trayIn(PAL[0], AT.palIn.tray[1], PAL[1])], [AT.palIn.a, () => w.known('a', PAL[0])], [AT.palIn.b, () => w.known('b', PAL[1])]]);
  t.pal('act');
  const long = fromFirst(PAL);
  await t.sayWith('ep.counton.try.pal', [[AT.pal.blue, () => w.light('a')], ...long.map((k, i): Cue => [AT.pal.count[i], () => { w.count(i + 1, k); if (i === long.length - 1) t.thought('pal', String(total(PAL))); }])]);
  const from = await t.pick('Quicker to start from?', [{ id: 'small', text: `Start at ${PAL[0]}` }, { id: 'big', text: `Start at ${PAL[1]}` }], 'ep.counton.pal.ask');
  if (from === 'big') { t.buddy('nod'); t.pal('happy'); await t.sayWith('ep.counton.pal.big', [[0, () => w.uncount()], [AT.big.b, () => w.light('b')], [AT.big.a, () => w.light('a')]]); }
  // (the six numbers are still on the pink buns as "left 6 buns to count" is said, and go at "If we start at 6")
  else { t.buddy('shrug'); await t.sayWith('ep.counton.pal.small', [[AT.small.six, () => w.light('b')], [AT.small.start, () => { w.uncount(); w.light('b'); }], [AT.small.a, () => w.light('a')]]); }
  t.thought('pal', null);
  await t.sayWith('ep.counton.pal.tap', [[AT.palTap, () => w.light('b')]]);
  await t.hands('Tap each blue bun', () => w.tapCount(PAL[1], 'a', true), () => w.finish());
  t.buddy('clap');
  await t.sayWith('ep.counton.pal.done', [[AT.done.two, () => w.light('a')], [AT.done.same, () => w.light('ab')], [AT.done.bigger, () => w.light('b')]]);
  await t.go('Next');

  // The child alone (rule 12a): a child who was not right at first counts on one more tray with their own taps,
  // a count word heard at each, and types the number, which is tried like any other. Right or wrong, the count
  // was theirs and was right, and is shown again with the credit for it. A child who was right goes on.
  t.beat(5);
  let last = PAL;
  if (first !== total(FIRST)) {
    await t.sayWith('ep.counton.extra', [[AT.extra.tray[0], () => w.trayIn(EXTRA[0], AT.extra.tray[1], EXTRA[1])], [AT.extra.known, () => w.known('a', EXTRA[0])], [AT.extra.start, () => w.light('a')]]);
    await t.hands('Tap each pink bun', () => w.tapCount(EXTRA[0]), () => w.finish());
    const n = await t.num('How many buns?', 'ep.counton.alone.how');
    t.myBet(String(n));
    const right = await tryIt(t, w, n, EXTRA);
    t.myBet(null);
    if (right) t.buddy('clap');
    // (the cherries go at the line's start whatever the number was: the count's numbers stand on the buns, and
    // in the ending every bun gets its cherry from Sprout Bunny)
    await t.sayWith('ep.counton.alone.why', [[0, () => w.topOff()], [AT.why.start, () => w.light('a')], ...countOn(EXTRA[0], EXTRA[1]).map((k, i): Cue => [AT.why.count[i], () => w.count(i + 1, k)]), [AT.why.all, () => w.light('ab')]]);
    last = EXTRA;
  }

  // The written form comes last, from the tray on the table: each number is lit on its buns as it is read,
  // then the bigger group at "the bigger number" and the smaller at "count on". It stays until the child moves on.
  t.beat(6);
  const small = counted(last), big = small === 'b' ? 'a' : 'b';
  await t.sayWith(`ep.counton.sum.${last[0]}`, [[AT.sum.write, () => w.writeSum(last[0], last[1])], [AT.sum.a, () => w.light('a')], [AT.sum.b, () => w.light('b')], [AT.sum.all, () => w.light('ab')],
    [AT.sum.bigger, () => w.light(big)], [AT.sum.more, () => w.light(small)]]);
  await t.go('Next');

  // This story's own ending: every bun gets its cherry, and the tray goes to the party.
  t.pal('happy'); t.buddy('jump');
  await t.sayWith('ep.counton.off', [[AT.off.top[0], () => w.dress(total(last), AT.off.top[1])], [AT.off.go[0], () => w.clear(AT.off.go[1])]]);
  await t.wait(400);
  return { first };
}

/** The next day: one new tray, with the bigger group second, so the count goes on over the blue buns. */
async function check(t: Teller, w: OnWorld) {
  await t.sayWith('ep.counton.check', [[AT.check.tray[0], () => w.trayIn(NEXT_DAY[0], AT.check.tray[1], NEXT_DAY[1])], [AT.check.a, () => w.known('a', NEXT_DAY[0])], [AT.check.b, () => w.known('b', NEXT_DAY[1])]]);
  await howMany(t, w, NEXT_DAY, 'p8');
  // (a stop kept on purpose: the tray leaves after the last line, with nothing left to say over it)
  await w.clear();
}

export const COUNTON_LESSON: BeatLesson<OnWorld> = {
  id: 'count-on', title: 'Count On', blurb: 'Start at the bigger number and count on the smaller one.', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a painted card of its own)
  art: 'learn/ep/card-buns.webp', voice: 'counton', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { topper: 'cherries', cherry: true, slips: COUNTON_SLIPS }); },
  play, check,
  card: n => [`Your first answer: ${n.first ?? '?'} buns for ${FIRST[0]} blue and ${FIRST[1]} pink`, 'To add, start at the bigger number and count on the smaller one.'],
};
