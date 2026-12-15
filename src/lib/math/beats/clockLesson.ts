// O'clock and Half Past: in the clock shop there is a party at 3 o'clock, and
// Sunny Snail can't read a clock yet. So Sunny Snail goes when the shop's big clock looks just like a little clock
// the child sets. The big clock at the back goes on by itself; the little clock in front is the child's, its two
// hands geared like a real clock's. A time the child sets is tried by running the big clock on until it looks like
// the little one, and the face is shaded where the long hand ran between Sunny Snail going and the party, so too
// early or too late is seen before it is said. The short hand tells the hour and the long hand the minutes: the
// long hand on the 12 is o'clock, on the 6 half past, and at half past the short hand has gone past the hour.
// The friends read the same half past 3 two ways children really do: the buddy reads the short hand by the
// number it is going to (half past 4), and Sunny Snail takes the long hand for the hour (6 o'clock). Each
// reading is put on the little clock beside the big one, and the child taps what tells the truth on the big one.
// A child who sets home time wrong sets one more time, supper, alone, and after a miss is shown it and sets it once more.
// docs/lesson-rules.md holds the rules for every lesson's words and pacing; rules.ts checks the ones a test can.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import { T, TIMES, buddyReads, goesBack, hourOf, meaning, minuteOf, nameOf, palReads, runTo, setOff, tapSide, timeClip } from './clock';

export type Which = 'big' | 'little';
export type Hand = 'short' | 'long';
/** what happens at the time Sunny Snail is waiting for: the party starts (the balloons rise), the party ends (they
 *  float off), supper is ready (the bowl steams), the picnic (the basket opens) */
export type ClockEvent = 'start' | 'end' | 'supper' | 'picnic';
/** which step's short line a wrong hand gets (slips.ts): the long hand to the 12, the short hand to the 3, the long
 *  hand to the 6, the short hand halfway between two numbers */
export type SlipKey = 'twelve' | 'three' | 'six' | 'half';

/** What's on the table in this lesson (three/clockKit.ts). A time is minutes after 12 o'clock (clock.ts `T`).
 *  Each call that takes time resolves when it's over. `over`: the seconds a move may take while the narrator
 *  talks over it; it goes more slowly to end with the words, never quicker than usual (rule 45). */
export interface ClockWorld extends World {
  /** the shop's big brass clock comes onto the back of the table, showing `t` */
  bigIn(t: number): Promise<void>;
  /** the little painted clock, the child's, comes onto the front of the table, showing `t` */
  littleIn(t: number, over?: number): Promise<void>;
  /** a small party table comes in at the side, three balloons lying on it */
  partyIn(): Promise<void>;
  /** a clock's hands turn to `t`, geared (the long hand goes round, the short hand follows), forward when `t` is
   *  later the short way, else back. A picture, never the child's hands */
  turn(which: Which, t: number, over?: number): Promise<void>;
  /** the big clock goes on to `to`, never back. When it reaches `go` (at once if that has passed) Sunny Snail hops
   *  to the event's place; at `at` the event happens. While the long hand runs between the two, the face is shaded
   *  behind it, and when they are an hour or more apart the short hand's sweep is shaded too; the shades stay */
  run(to: number, when: { go?: number; at?: number; event?: ClockEvent }, over?: number): Promise<void>;
  /** Sunny Snail hops to the party table, home, the supper bowl or the picnic basket, or back into the shop */
  palTo(where: 'party' | 'home' | 'supper' | 'picnic' | 'shop'): void;
  /** a clock's hand lights (or both hands, or both clocks'), or a part of the written time on the card; null: nothing lit */
  light(which: Which | 'both' | 'card' | null, what?: Hand | 'both' | '00' | '30' | null): void;
  /** yellow rings round these numbers on a clock's face, or on both clocks (null: none) */
  ring(which: Which | 'both' | null, nums?: number[] | null): void;
  /** a short pulse on a clock, the party table, or the run's shades */
  glow(what: Which | 'party' | 'sweep'): void;
  /** both clocks ring together, with a chime, once their hands have stopped and show the same time (false: it goes) */
  match(on: boolean): Promise<void>;
  /** the little clock's hands can be dragged (either hand, the long hand settling on whole `snap` minutes when let
   *  go), or no longer; it returns the time the little clock shows. `guide`: a finger on the long hand shows it dragged
   *  round, until the child takes a hand */
  free(on: boolean, snap?: number, guide?: boolean): number;
  /** the child drags one hand of the little clock (the other follows, geared) until it is where `to` has it. The
   *  other hand, taken, shakes and asks for its step's short line once a lesson. "Show me" turns it: 'shown' */
  dragHand(which: Hand, to: number, slip: SlipKey): Promise<'done' | 'shown'>;
  /** the child taps a number on the big clock: `want` rings, 'found'; another shakes, 'missed' with the number */
  tapNumber(want: number): Promise<{ kind: 'found' | 'missed' | 'shown'; n?: number }>;
  /** the child taps the big clock's hand that tells the hour: the short hand lights, 'found'; the long hand shakes */
  tapHand(): Promise<'found' | 'missed' | 'shown'>;
  /** a card beside the little clock with the time written in numbers, 3:00; a second card stands under the first */
  writeTime(t: number): void;
  /** a shade sweeps round the little clock's face from the 12, `minutes` of it (60: all of it; null: it goes) */
  shade(which: 'little', minutes: number | null, over?: number): Promise<void>;
  /** the run's shades go */
  sweep(on: null): void;
  /** supper's bowl comes onto the party table (already there, it stops steaming), or a picnic basket */
  prop(what: 'supper' | 'picnic'): void;
  /** everything leaves the table */
  clear(over?: number): Promise<void>;
  /** the time each clock shows */
  readonly bigNow: number;
  readonly littleNow: number;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
}

const C = (k: string) => `ep.clock.${k}`;
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
/** the words a run of the lesson can say, all of them: 68 lines and a clip for each time a child can set */
export const CLOCK_LINES = ['intro', 'demo', 'demo.round', 'demo.half', 'turn', 'try.you', 'right', 'early', 'early.half', 'late', 'late.half', 'show',
  'show.oclock', 'show.short', 'show.on', 'show.with', 'fixed', 'fixed.still', 'friends', 'try.buddy', 'buddy.ask', 'buddy.ahead', 'buddy.behind', 'buddy.found', 'buddy.look',
  'try.pal', 'pal.ask', 'pal.hint', 'pal.found', 'pal.look', 'alone', 'try.alone', 'end.right', 'end.gone', 'end.early', 'end.late', 'alone.show',
  'alone.half', 'alone.short', 'alone.with', 'alone.fixed', 'alone.fixed.still', 'one', 'try.one', 'one.right', 'go.early', 'go.late', 'one.hour', 'one.half', 'one.oclock', 'one.show',
  'one.show.back', 'one.again', 'write', 'write.half',
  'off', 'check', 'try.check', 'next.right', 'next.hour', 'next.half', 'next.oclock', 'next.show', 'next.show.back', 'slip.twelve', 'slip.three', 'slip.six', 'slip.half',
  ...HOURS.map(h => `at.${h}`), ...HOURS.map(h => `half.${h}`)].map(C);
/** the time clips: a time alone, said after a line that ends just before it */
export const TIME_CLIPS = CLOCK_LINES.filter(id => /\.(at|half)\.\d+$/.test(id));
/** the short lines for the wrong hand taken in each drag, which the kit says once a lesson (slips.ts) */
export const CLOCK_SLIPS = { clock: { twelve: C('slip.twelve'), three: C('slip.three'), six: C('slip.six'), half: C('slip.half') } };

/** The second of its line each picture comes at: the moment the words in its comment begin. [from, takes]: a move
 *  that begins at `from` and may take `takes` seconds, ending with the words (rule 45). */
// Read off the clips' word times (whisper, one row a clip: the clip, its end, each word and the second it starts).
const AT = {
  // "the party" / "the big clock" / "a little clock that you set" [from, takes]
  intro: [0.2, 6.4, 7.8, 1.2],
  // "The short hand" / "on the one" / "The long hand" / "on the twelve" / "One o'clock"
  demo: [0.0, 2.6, 3.7, 4.3, 6.6],
  // "goes all the way round ... moves on to the two" [from, takes] / "the two" / "Two o'clock"
  round: { turn: [0.8, 3.5], two: 4.1, hour: 5.0 },
  // "Halfway round, the long hand is on the six" [from, takes] / "on the six" / "gone past the two" / "halfway to the three"
  half: { turn: [0.0, 2.3], six: 2.0, past: 4.1, to: 5.6 },
  // "The little clock is on another time now" [from, takes] / "Drag its hands"
  turn: { jump: [0.0, 2.0], drag: 6.6 },
  // the runs: "The big clock keeps going" / "goes home" / "goes to supper" / "goes to the picnic" [from, the rest of the clip]
  run: { 'try.you': [0.0, 4.4], 'try.alone': [0.8, 2.5], 'try.one': [0.8, 2.7], 'try.check': [1.0, 2.7] } as Record<string, number[]>,
  // "long hand was on" / "on the twelve" / "short hand on"
  right: [2.2, 2.9, 4.8],
  // "waited" / "three o'clock"
  early: [2.4, 4.5],
  // "The long hand had to go halfway round" / "long hand was on the six" / "short hand was past the two" / "not the three"
  earlyHalf: [2.3, 6.3, 9.5, 11.5],
  // "The party started" / "waited"
  late: [0.0, 3.5],
  // "After three o'clock, the long hand went halfway round" / "short hand had gone past" / "long hand on the six"
  lateHalf: [2.3, 6.6, 10.1],
  // "on the twelve. Drag"
  show: 3.5,
  // "long hand was on the twelve" / "short hand was on another number" / "at three o'clock"
  showOclock: [2.2, 7.5, 10.3],
  // "The short hand" / "to the three"
  showShort: [0.1, 2.7],
  // "The short hand went on" / "to the four" / "back to the three"
  showOn: [0.1, 1.7, 5.3],
  // "took the short hand" / "to the three"
  showWith: [0.8, 2.4],
  // "That is three" / "goes back to then" [from, takes] / "just like this"
  fixed: { lit: 0.0, back: [3.7, 1.5], match: 5.5 },
  // "That is three" / "still shows it" / "just like this"
  fixedStill: [0.0, 3.7, 4.8],
  // "keeps going, halfway round" [from, takes] / (the run over)
  friends: { run: [0.7, 2.0], think: 2.7 },
  // "Here it is" [from, takes]
  tryBuddy: [2.6, 1.3],
  // "short hands" / "Tap it"
  buddyAsk: [0.2, 5.9],
  // "the three" / "The short hand" / "your buddy's four" / "half past three"
  buddyFound: [0.8, 1.9, 3.0, 5.8],
  // "The short hand" / "to the four" / "Tap the number"
  buddyAhead: [0.0, 1.3, 2.7],
  // "gone past the three" / "at the four" / "half past three"
  buddyLook: [1.0, 3.3, 5.2],
  // "Here it is" [from, takes]
  tryPal: [3.6, 1.2],
  // "the long hand" / "On the six" / "Tap the hand"
  palHint: [0.4, 1.6, 3.9],
  // "a hand on the six" / "Tap the"
  palAsk: [0.9, 3.7],
  // "the short hand" / "gone past the three" / "looked at the long hand" / "on the six" / "Half past three"
  palFound: [0.9, 2.4, 5.1, 7.3, 9.7],
  // "the short hand" / "past the three" / "looked at the long hand" / "on the six" / "Half past three"
  palLook: [0.4, 2.2, 4.7, 6.9, 9.3],
  // "The party ends" / "Set the little clock" / "goes home"
  alone: [0.0, 2.6, 6.0],
  // "long hand was on" / "short hand passed"
  endRight: [2.2, 5.0],
  // "went home at once" / "before the party ended"
  endGone: [0.9, 2.0],
  // "before the party ended"
  endEarly: 1.3,
  // "The party ended" / "waited"
  endLate: [0.0, 3.4],
  // "on the six. Drag"
  aloneShow: 3.6,
  // "long hand was on the six" / "its short hand was not" / "halfway from the five"
  aloneHalf: [2.1, 7.2, 8.5],
  // "halfway from the five"
  aloneShort: 1.0,
  // "took the short hand" / "halfway from the five"
  aloneWith: [0.7, 2.6],
  // "That is half past five" / "goes back to then" [from, takes] / "just like this"
  aloneFixed: { lit: 0.0, back: [3.9, 1.4], match: 5.6 },
  // "That is half past five" / "still shows it" / "just like this"
  aloneFixedStill: [0.0, 3.9, 5.1],
  // "Supper" / "Set the little clock"
  one: [2.0, 5.2],
  // "long hand was on" / "short hand past"
  oneRight: [2.6, 5.3],
  // "too early" / "got there late"
  goEarly: 1.3, goLate: 0.9,
  // the child's hands after a last setting's miss: "Your clock's ... hand" / "its ... hand"
  yours: { oclock: [0.7, 3.3], half: [0.6, 5.6], hour: [0.6, 3.6] } as Record<string, number[]>,
  // a half past shown: "the long hand" [from, takes, ending with the line] / "on the six" / "the short hand halfway"; and
  // after "The big clock goes back" [from, takes]
  shown: { turn: [1.3, 4.5], six: 2.0, short: 3.2 }, shownBack: { big: [0.0, 2.2], turn: [4.3, 4.4], six: 4.9, short: 6.1 },
  // "The little clock goes back" [from, takes] / "and the big clock" [from, takes] / "Now you set it"
  again: { little: [0.0, 2.0], big: [2.2, 2.0], set: 4.9 },
  // "like this" / "The zeros" / "not gone round" / "on the twelve"
  write: [1.2, 4.6, 6.5, 8.6],
  // "is five thirty" / "All the way round" [from, takes] / "halfway is thirty"
  writeHalf: { card: 0.9, all: [2.7, 2.0], half: 5.1 },
  // "You set" / "the long hand" / "the short hand" / "the hour" [from, takes: everything leaves]
  off: [0.0, 2.6, 5.4, 6.2, 1.0],
  // "Set the little clock"
  check: 3.4,
  // "long hand was on" / "short hand passed"
  nextRight: [2.7, 5.4],
};
/** A stop kept on purpose (rule 45): a try, the big clock's run or a friend's time on the little clock, stands this
 *  long, ms, before the narrator says what it showed. */
const REST = 800;
const BUDDY_IDEA = 'half past 4', PAL_IDEA = "6 o'clock";

/** the child sets the little clock, then taps Done: the time set */
async function setClock(t: Teller, w: ClockWorld) {
  await t.go('Done');
  const set = w.free(false);
  t.myBet(nameOf(set));
  return set;
}
/** the big clock goes on from `now` until it looks like the child's clock and until the event, whichever is later,
 *  as the try's line is said; then the try stands a moment */
async function tryRun(t: Teller, w: ClockWorld, line: string, set: number, now: number, event: number, ev: ClockEvent) {
  const [from, rest] = AT.run[line];
  await t.sayWith(C(line), [[from, () => w.run(runTo(set, event, now), { go: setOff(now, set), at: event, event: ev }, rest)]]);
  await t.wait(REST);
}
/** a line whose shown words end in ":", then the child's own time said as its clip, the little clock glowing */
async function andTime(t: Teller, w: ClockWorld, set: number) {
  await t.sayWith(timeClip(set), [[0, () => w.glow('little')]]);
}
/** one hand of the little clock dragged by the child, from wherever it stands; the time it shows after */
async function drag(t: Teller, w: ClockWorld, hand: Hand, to: number, slip: SlipKey) {
  await t.hands(hand === 'long' ? 'Drag the long hand' : 'Drag the short hand', async () => { await w.dragHand(hand, to, slip); }, () => w.finish());
  return w.littleNow;
}
/** the marks of a try go, before a working's first line (the shades, the lights, the rings, the bet card) */
const unmark = (t: Teller, w: ClockWorld) => { w.sweep(null); w.light(null); w.ring(null); t.myBet(null); };
/** the numbers a time's short hand stands on (o'clock) or between (half past) */
const numsOf = (t: number) => { const h = hourOf(t); return minuteOf(t) ? [h, (h % 12) + 1] : [h]; };

/** The working of a setting, by the child's clock, which is never set back first: a long hand already where the
 *  answer has it gets credit and the short hand goes straight on; else the long hand is dragged first. The short hand
 *  goes with it either way round: when that already made the answer, the line says so and the short hand is left
 *  out; when it took a short hand off the right hour, the line says so before the short hand is asked for. Then the
 *  big clock goes back to the event, only after a late run (Sunny Snail hops back into the shop, and the words say
 *  so first), or still shows it after an early one. */
async function working(t: Teller, w: ClockWorld, set: number, p: { now: number; event: number },
  lines: { credit: string; show: string; short: string; on?: string; with: string; fixed: string },
  slips: { long: SlipKey; short: SlipKey }, at: { show: number; credit: number[]; short: number[]; on?: number[]; with: number[] }) {
  let cur = set;
  const want = numsOf(p.event), longAt = [minuteOf(p.event) ? 6 : 12];
  if (minuteOf(set) === minuteOf(p.event)) {
    await t.sayWith(C(lines.credit), [[0, () => unmark(t, w)], [at.credit[0], () => { w.light('little', 'long'); w.ring('little', longAt); }],
      [at.credit[1], () => { w.light('little', 'short'); w.ring('little', numsOf(set)); }], [at.credit[2], () => w.ring('little', want)]]);
  } else {
    await t.sayWith(C(lines.show), [[0, () => unmark(t, w)], [at.show, () => w.ring('little', longAt)]]);
    cur = await drag(t, w, 'long', p.event, slips.long);
    if (cur % 720 === p.event) await t.sayWith(C(lines.with), [[at.with[0], () => w.light('little', 'short')], [at.with[1], () => w.ring('little', want)]]);
  }
  if (cur % 720 !== p.event) {
    // ("went on with it, to the 4" is said only when the short hand stands on the next number: after wrong drags,
    // or Show me from there, it can stand anywhere, and then the short hand is simply asked for)
    if (lines.on && at.on && cur !== set && hourOf(set) === hourOf(p.event) && cur % 720 === (p.event + 60) % 720) {
      const a = at.on;
      await t.sayWith(C(lines.on), [[a[0], () => w.light('little', 'short')], [a[1], () => w.ring('little', numsOf(cur))], [a[2], () => w.ring('little', want)]]);
    } else {
      await t.sayWith(C(lines.short), at.short.length > 1
        ? [[at.short[0], () => w.light('little', 'short')], [at.short[1], () => w.ring('little', want)]]
        : [[at.short[0], () => { w.light('little', 'short'); w.ring('little', want); }]]);
    }
    await drag(t, w, 'short', p.event, slips.short);
  }
  if (goesBack(set, p.event, p.now)) {
    const a = lines.fixed === 'fixed' ? AT.fixed : AT.aloneFixed;
    await t.sayWith(C(lines.fixed), [[a.lit, () => { w.palTo('shop'); w.light('little', 'both'); }], [a.back[0], () => w.turn('big', p.event, a.back[1])], [a.match, () => w.match(true)]]);
  } else {
    const a = lines.fixed === 'fixed' ? AT.fixedStill : AT.aloneFixedStill;
    await t.sayWith(C(`${lines.fixed}.still`), [[a[0], () => w.light('little', 'both')], [a[1], () => w.glow('big')], [a[2], () => w.match(true)]]);
  }
  await t.go('Next');
}
/** the right time set, said with both clocks' hands lit and ringed: the long hand, then the short hand */
async function rightLine(t: Teller, w: ClockWorld, id: string, at: number[], short: number[], run: (() => Promise<void>) | null = null) {
  t.buddy('cheer'); t.pal('happy');
  await t.sayWith(C(id), [...(run ? [[0, run] as Cue] : []), [at[0], () => { w.light('both', 'long'); w.ring('both', [6]); }], [at[1], () => { w.light('both', 'short'); w.ring('both', short); return w.match(true); }]]);
  await t.go('Next');
}
/** after a last setting's miss, the child's own hands on the little clock, each lit as it is named: the right hour
 *  with the long hand on the 12, a half past with another hour, or an o'clock with another hour */
async function yourHands(t: Teller, w: ClockWorld, k: 'one' | 'next', set: number, event: number) {
  const id = minuteOf(set) ? 'half' : hourOf(set) === hourOf(event) ? 'hour' : 'oclock', [a, b] = AT.yours[id];
  const long = () => { w.light('little', 'long'); w.ring('little', [minuteOf(set) ? 6 : 12]); };
  const short = () => { w.light('little', 'short'); w.ring('little', numsOf(set)); };
  await t.sayWith(C(`${k}.${id}`), [[0, () => unmark(t, w)], [a, id === 'hour' ? short : long], [b, id === 'hour' ? long : short]]);
}
/** a half past shown on both clocks, the hands turning from "the long hand" to the end of the line; when the big
 *  clock has gone past the time it goes back first, said, Sunny Snail hopping back into the shop */
async function showHalf(t: Teller, w: ClockWorld, k: 'one' | 'next', set: number, p: { now: number; event: number }) {
  const back = goesBack(set, p.event, p.now), a = back ? AT.shownBack : AT.shown, want = numsOf(p.event);
  await t.sayWith(C(back ? `${k}.show.back` : `${k}.show`), [
    [0, () => { w.light(null); w.ring(null); if (back) { w.palTo('shop'); return w.turn('big', p.event, AT.shownBack.big[1]); } }],
    [a.turn[0], () => { w.light('both', 'long'); return w.turn('little', p.event, a.turn[1]); }], [a.six, () => w.ring('both', [6])],
    [a.short, () => { w.light('both', 'short'); w.ring('both', want); return w.match(true); }]]);
  await t.go('Next');
}
/** a setting the child does alone after home time (supper) or the next day (the picnic): tried, then said right, or
 *  too early or late with the child's time, the child's hands and the answer shown on both clocks. After supper's
 *  answer the child sets it once more, the clocks put back first (said); a second miss is shown, and the lesson goes on */
async function lastSetting(t: Teller, w: ClockWorld, first: number, p: { now: number; event: number; from: number }, k: 'one' | 'next', tryLine: string, ev: ClockEvent,
  rightAt: number[], again: boolean) {
  let set = first;
  for (let n = 0; ; n++) {
    // (the second try has no line before it, the child has just heard it: the big clock runs as its result begins)
    const run = n ? () => w.run(runTo(set, p.event, p.now), { go: setOff(p.now, set), at: p.event, event: ev }, 0.8) : null;
    if (!run) await tryRun(t, w, tryLine, set, p.now, p.event, ev);
    if (meaning(set, p.event, p.now).kind === 'right') return rightLine(t, w, `${k}.right`, rightAt, numsOf(p.event), run);
    t.buddy('shrug');
    const early = meaning(set, p.event, p.now).kind === 'early';
    await t.sayWith(C(early ? 'go.early' : 'go.late'), [...(run ? [[0, run] as Cue] : []), [early ? AT.goEarly : AT.goLate, () => w.glow('sweep')]]);
    await andTime(t, w, set);
    await yourHands(t, w, k, set, p.event);
    await showHalf(t, w, k, set, p);
    if (!again || n) return;
    const a = AT.again;
    await t.sayWith(C(`${k}.again`), [[a.little[0], () => {
      unmark(t, w); w.palTo('shop'); if (ev === 'supper') w.prop('supper');
      return Promise.all([w.match(false), w.turn('little', p.from, a.little[1])]).then(() => {});
    }], [a.big[0], () => w.turn('big', p.now, a.big[1])], [a.set, () => { w.free(true); }]]);
    set = await setClock(t, w);
  }
}

async function play(t: Teller, w: ClockWorld): Promise<Notes> {
  // the need: a party at 3 o'clock, and Sunny Snail goes when the big clock looks like a little clock the child sets
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith(C('intro'), [[0, () => Promise.all([w.bigIn(T(12)), w.partyIn()]).then(() => {})], [AT.intro[0], () => w.glow('party')], [AT.intro[1], () => w.glow('big')],
    [AT.intro[2], () => w.littleIn(TIMES.demo[0], AT.intro[3])]]);

  // shown once, on the little clock: what each hand tells, all the way round, and halfway round
  t.beat(1);
  const d = AT.demo;
  await t.sayWith(C('demo'), [[d[0], () => w.light('little', 'short')], [d[1], () => w.ring('little', [1])], [d[2], () => w.light('little', 'long')],
    [d[3], () => w.ring('little', [1, 12])], [d[4], () => w.light('little', 'both')]]);
  await t.sayWith(C('demo.round'), [[0, () => w.ring('little', null)], [AT.round.turn[0], () => w.turn('little', TIMES.demo[1], AT.round.turn[1])],
    [AT.round.two, () => w.ring('little', [2])], [AT.round.hour, () => w.light('little', 'both')]]);
  await t.sayWith(C('demo.half'), [[0, () => { w.ring('little', null); return w.turn('little', TIMES.demo[2], AT.half.turn[1]); }], [AT.half.six, () => w.ring('little', [6])],
    [AT.half.past, () => { w.light('little', 'short'); w.ring('little', [2]); }], [AT.half.to, () => w.ring('little', [2, 3])]]);

  // the child's first setting: the party at 3 o'clock, the little clock turned to half past 7 as that is said, its
  // hands locked till "Drag its hands"; a finger shows the long hand dragged round, on this setting only
  t.beat(2);
  const party = TIMES.party;
  await t.sayWith(C('turn'), [[AT.turn.jump[0], () => { w.light(null); w.ring(null); return w.turn('little', party.from, AT.turn.jump[1]); }],
    [AT.turn.drag, () => { w.free(true, 30, true); }]]);
  const first = await setClock(t, w);
  await tryRun(t, w, 'try.you', first, party.now, party.event, 'start');
  if (first === party.event) {
    t.buddy('cheer'); t.pal('happy');
    await t.sayWith(C('right'), [[AT.right[0], () => w.light('both', 'long')], [AT.right[1], () => w.ring('both', [12])],
      [AT.right[2], () => { w.light('both', 'short'); w.ring('both', [3]); return w.match(true); }]]);
    await t.go('Next');
  } else {
    t.buddy('shrug');
    if (first === T(2, 30)) {
      await t.sayWith(C('early.half'), [[AT.earlyHalf[0], () => w.glow('sweep')], [AT.earlyHalf[1], () => { w.light('little', 'long'); w.ring('little', [6]); }],
        [AT.earlyHalf[2], () => { w.light('little', 'short'); w.ring('little', [2]); }], [AT.earlyHalf[3], () => w.ring('little', [2, 3])]]);
    } else if (first === T(3, 30)) {
      await t.sayWith(C('late.half'), [[AT.lateHalf[0], () => w.glow('sweep')], [AT.lateHalf[1], () => { w.light('little', 'short'); w.ring('little', [3]); }],
        [AT.lateHalf[2], () => { w.light('little', 'long'); w.ring('little', [6]); }]]);
    } else if (meaning(first, party.event, party.now).kind === 'early') {
      await t.sayWith(C('early'), [[AT.early[0], () => w.glow('sweep')], [AT.early[1], () => w.ring('big', [3])]]);
      await andTime(t, w, first);
    } else {
      await t.sayWith(C('late'), [[AT.late[0], () => w.glow('party')], [AT.late[1], () => w.glow('sweep')]]);
      await andTime(t, w, first);
    }
    await working(t, w, first, party, { credit: 'show.oclock', show: 'show', short: 'show.short', on: 'show.on', with: 'show.with', fixed: 'fixed' },
      { long: 'twelve', short: 'three' }, { show: AT.show, credit: AT.showOclock, short: AT.showShort, on: AT.showOn, with: AT.showWith });
  }

  // the friends read the big clock at half past 3, each reading put on the little clock beside it
  t.beat(3);
  await t.sayWith(C('friends'), [[0, () => { w.sweep(null); w.light(null); w.ring(null); w.palTo('shop'); return w.match(false); }], [AT.friends.run[0], () => w.run(TIMES.friends, {}, AT.friends.run[1])],
    [AT.friends.think, () => { t.buddy('think'); t.pal('act'); }]]);
  await t.sayWith(C('try.buddy'), [[0, () => t.thought('buddy', BUDDY_IDEA)], [AT.tryBuddy[0], () => w.turn('little', buddyReads(TIMES.friends), AT.tryBuddy[1])]]);
  await t.wait(REST);
  await t.sayWith(C('buddy.ask'), [[AT.buddyAsk[0], () => w.light('both', 'short')], [AT.buddyAsk[1], () => w.light(null)]]);
  let buddy = 0, missed = 0;
  for (;;) {
    let got: { kind: string; n?: number } = { kind: 'shown' };
    await t.hands('Tap the number', async () => { got = await w.tapNumber(3); }, () => w.finish());
    if (got.kind === 'found') {
      buddy = missed ? 0 : 1;
      t.buddy('nod');
      const a = AT.buddyFound;
      await t.sayWith(C('buddy.found'), [[a[0], () => w.ring('big', [3])], [a[1], () => w.light('big', 'short')], [a[2], () => w.ring('big', [3, 4])],
        [a[3], async () => { await w.turn('little', TIMES.friends, 0.8); t.thought('buddy', null); await w.match(true); }]]);
      break;
    }
    if (got.kind === 'missed' && !missed++) {
      // (ahead: the big clock's short hand lit and the 4 ringed as they are named, both gone before the child taps)
      if (tapSide(TIMES.friends, got.n ?? 4) === 'behind') await t.say(C('buddy.behind'));
      else await t.sayWith(C('buddy.ahead'), [[AT.buddyAhead[0], () => w.light('big', 'short')], [AT.buddyAhead[1], () => w.ring('big', [4])], [AT.buddyAhead[2], () => w.light(null)]]);
      continue;
    }
    const a = AT.buddyLook;
    await t.sayWith(C('buddy.look'), [[a[0], () => { w.light('big', 'short'); w.ring('big', [3]); }], [a[1], () => w.ring('big', [3, 4])],
      [a[2], async () => { await w.turn('little', TIMES.friends, 0.8); t.thought('buddy', null); await w.match(true); }]]);
    break;
  }
  await t.go('Next');

  // Sunny Snail's reading: the long hand taken for the hour
  t.beat(4);
  await t.sayWith(C('try.pal'), [[0, () => { w.ring(null); w.light(null); t.thought('pal', PAL_IDEA); return w.match(false); }], [AT.tryPal[0], () => w.turn('little', palReads(TIMES.friends), AT.tryPal[1])]]);
  await t.wait(REST);
  await t.sayWith(C('pal.ask'), [[AT.palAsk[0], () => w.ring('both', [6])], [AT.palAsk[1], () => w.ring(null)]]);
  let pal = 0, slipped = 0;
  for (;;) {
    let got = 'shown' as 'found' | 'missed' | 'shown';
    await t.hands('Tap the hand', async () => { got = await w.tapHand(); }, () => w.finish());
    if (got === 'found') {
      pal = slipped ? 0 : 1;
      t.pal('happy');
      const a = AT.palFound;
      await t.sayWith(C('pal.found'), [[a[0], () => w.light('big', 'short')], [a[1], () => w.ring('big', [3])], [a[2], () => w.light('big', 'long')], [a[3], () => w.ring('big', [3, 6])],
        [a[4], async () => { await w.turn('little', TIMES.friends, 0.8); t.thought('pal', null); await w.match(true); }]]);
      break;
    }
    if (got === 'missed' && !slipped++) {
      await t.sayWith(C('pal.hint'), [[AT.palHint[0], () => w.light('big', 'long')], [AT.palHint[1], () => w.ring('big', [6])], [AT.palHint[2], () => { w.light(null); w.ring(null); }]]);
      continue;
    }
    const a = AT.palLook;
    await t.sayWith(C('pal.look'), [[a[0], () => w.light('big', 'short')], [a[1], () => w.ring('big', [3])], [a[2], () => w.light('big', 'long')], [a[3], () => w.ring('big', [3, 6])],
      [a[4], async () => { await w.turn('little', TIMES.friends, 0.8); t.thought('pal', null); await w.match(true); }]]);
    break;
  }
  await t.go('Next');

  // by yourself: home time, the first half past the child sets
  t.beat(5);
  const home = TIMES.home;
  await t.sayWith(C('alone'), [[0, () => { w.light(null); w.ring(null); w.glow('party'); return w.match(false); }], [AT.alone[1], () => w.turn('little', home.from, 0.8)],
    [AT.alone[2], () => { w.free(true); }]]);
  const alone = await setClock(t, w);
  await tryRun(t, w, 'try.alone', alone, home.now, home.event, 'end');
  const aloneRight = alone === home.event;
  if (aloneRight) await rightLine(t, w, 'end.right', AT.endRight, [5, 6]);
  else {
    t.buddy('shrug');
    // (a time that has already come, half past 3 itself included, sends Sunny Snail home at once)
    if (setOff(home.now, alone) === home.now) await t.sayWith(C('end.gone'), [[AT.endGone[0], () => w.glow('sweep')], [AT.endGone[1], () => w.glow('party')]]);
    else if (meaning(alone, home.event, home.now).kind === 'early') await t.sayWith(C('end.early'), [[AT.endEarly, () => w.glow('sweep')]]);
    else await t.sayWith(C('end.late'), [[AT.endLate[0], () => w.glow('party')], [AT.endLate[1], () => w.glow('sweep')]]);
    await andTime(t, w, alone);
    await working(t, w, alone, home, { credit: 'alone.half', show: 'alone.show', short: 'alone.short', with: 'alone.with', fixed: 'alone.fixed' },
      { long: 'six', short: 'half' }, { show: AT.aloneShow, credit: AT.aloneHalf, short: [AT.aloneShort], with: AT.aloneWith });

    // one more, just for this child: supper, set alone again
    const supper = TIMES.supper;
    await t.sayWith(C('one'), [[0, () => { w.light(null); w.ring(null); return w.match(false); }], [AT.one[0], () => w.prop('supper')],
      [AT.one[1], async () => { await w.turn('little', supper.from, 0.8); w.free(true); }]]);
    const one = await setClock(t, w);
    await lastSetting(t, w, one, supper, 'one', 'try.one', 'supper', AT.oneRight, true);
  }

  // the written form, from the two times every child set with their own hands
  t.beat(6);
  await t.sayWith(C('write'), [[0, () => { w.sweep(null); w.light(null); w.ring(null); t.myBet(null); return Promise.all([w.match(false), w.turn('little', T(3), 0.8)]).then(() => {}); }],
    [AT.write[0], () => w.writeTime(T(3))], [AT.write[1], () => w.light('card', '00')], [AT.write[2], () => w.light('little', 'long')], [AT.write[3], () => w.ring('little', [12])]]);
  await t.sayWith(C('write.half'), [[0, () => { w.ring(null); return w.turn('little', T(5, 30), 0.8); }], [AT.writeHalf.card, () => w.writeTime(T(5, 30))],
    [AT.writeHalf.all[0], () => w.shade('little', 60, AT.writeHalf.all[1])], [AT.writeHalf.half, () => { w.light('card', '30'); return w.shade('little', 30); }]]);
  await t.go('Next');
  await t.sayWith(C('off'), [[AT.off[0], () => { w.shade('little', null); w.light(null); t.pal('happy'); }], [AT.off[1], () => w.light('little', 'long')],
    [AT.off[2], () => w.light('little', 'short')], [AT.off[3], () => w.clear(AT.off[4])]]);
  return { first, alone };
}

async function check(t: Teller, w: ClockWorld, notes: Notes | null) {
  void notes;
  const picnic = TIMES.picnic;
  await t.wait(700);
  await t.sayWith(C('check'), [[0, async () => { w.prop('picnic'); await Promise.all([w.bigIn(picnic.now), w.littleIn(picnic.from)]); }], [AT.check, () => { w.free(true); }]]);
  const set = await setClock(t, w);
  await lastSetting(t, w, set, picnic, 'next', 'try.check', 'picnic', AT.nextRight, false);
  // (a stop kept: the clocks leave after the last line)
  await w.clear();
}

export const CLOCK_LESSON: BeatLesson<ClockWorld> = {
  id: 'ms-oclock', title: "O'clock and Half Past", blurb: "The short hand says the hour. The long hand on 12 is o'clock, on 6 is half past.", set: 'clockshop', star: 'sunsnail', color: '#d9a441',
  // (the old lesson's own card picture)
  art: 'math/measure/tile.webp', voice: 'clock', beats: 7, keys: false,
  world: async (sc: EpisodeScene) => { const { ClockKit } = await import('../../three/clockKit'); return new ClockKit(sc, CLOCK_SLIPS); },
  play, check,
  card: n => [`Your first clock said ${nameOf(n.first ?? T(3))}. The party started at 3 o'clock.`,
    'The short hand tells the hour. The long hand on the 12 is o\'clock, and on the 6 is half past.'],
};
