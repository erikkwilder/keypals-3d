// Keep It Level (grade 1, 1.OA.D.8: the missing number in an adding sentence; again in grade 6 as x + 7 = 15).
// The arithmetic of the lesson with no pictures in it. A box taped shut and some loose weights sit on one side
// of a balance and hang level with weights on the other side. Every weight weighs the same and the box itself
// weighs nothing, so the box weighs as much as the weights inside it. What any number a child gives means on
// the balance (that many weights put where the box was), and the two wrong ideas children bring, each as a
// function of the balance's numbers, so the world can act them out and the test can check them.

/** A balance: a box and `loose` weights on one side, hanging level with `other` weights on the other side. */
export type Tray = { loose: number; other: number };

/** The balances of the lesson. `demo` is shown once by the narrator; `first` is the child's try, their hands'
 *  working and both friends' ideas; `alone` is the child's own; `one` only after a wrong number on `alone`;
 *  `nextDay` is the next day's check. */
export const TRAYS = {
  demo: { loose: 2, other: 6 },
  first: { loose: 3, other: 8 },
  alone: { loose: 4, other: 10 },
  one: { loose: 4, other: 7 },
  nextDay: { loose: 3, other: 10 },
} as const satisfies Record<string, Tray>;

/** The balances the child answers on the first day, in the order they can come. */
export const CHILD_TRAYS: readonly Tray[] = [TRAYS.first, TRAYS.alone, TRAYS.one];

/** How many weights are in the box: what is left on the other side when the loose weights come off both sides. */
export const inBox = (t: Tray) => t.other - t.loose;

/** Which way it hangs: 1 the box's side down, -1 the other side down, 0 level. */
export const tipOf = (boxSide: number, otherSide: number) => Math.sign(boxSide - otherSide) as -1 | 0 | 1;

/** The most weights that go where the box was; a bigger number is shown as a word on the balance. */
export const MOST = 12;

/** A number tried where the box was, with the loose weights still on: what that side weighs, and which way it hangs. */
export function tryIn(t: Tray, n: number) {
  const side = n + t.loose;
  return { side, tip: tipOf(side, t.other), shown: Math.min(n, MOST) };
}

/** What a child's number shows on the balance: level, the box's side up (too few) or down (too many), or zero. */
export type Result = 'right' | 'few' | 'over' | 'zero';
export function resultOf(t: Tray, n: number): Result {
  if (n === inBox(t)) return 'right';
  if (n === 0) return 'zero';
  return n < inBox(t) ? 'few' : 'over';
}

/** Weights taken off: `fromBox` off the box's side (only loose weights) and `fromOther` off the other side.
 *  Which way it then hangs. The same off both sides keeps it level; off one side only, that side goes up. */
export function takeOff(t: Tray, fromBox: number, fromOther: number) {
  return tipOf(inBox(t) + t.loose - Math.min(fromBox, t.loose), t.other - Math.min(fromOther, t.other));
}

/** The buddy's idea: the two numbers that can be seen are added (the box and 3 hang level with 8, so 11). */
export const added = (t: Tray) => t.loose + t.other;

/** The Comet Cat's idea: the loose weights come off the box's side only, and the number across is read as the
 *  box's, though the balance has tipped (the box and 3 hang level with 8; 3 off one side; 8). */
export const oneSide = (t: Tray) => t.other;

/** Which idea a child's number matches on a balance: the right number, the buddy's, the Comet Cat's, or another. */
export type Idea = 'right' | 'added' | 'oneSide' | 'other';
export function ideaOf(t: Tray, n: number): Idea {
  return n === inBox(t) ? 'right' : n === added(t) ? 'added' : n === oneSide(t) ? 'oneSide' : 'other';
}

/** The written form, from what the hands did: the box and 3 make 8; with 3 off both sides, the box makes 5. */
export const written = (t: Tray): [string, string] => [`□ + ${t.loose} = ${t.other}`, `□ = ${inBox(t)}`];

/** "1 weight" or "N weights": the words shown with a child's number (the voice never says the number). */
export const weightsText = (n: number) => (n === 1 ? '1 weight' : `${n} weights`);

/** Misses on one more box before a Show me button stands beside the keys. */
export const SHOW_ME_AFTER = 2;

/** One more box (the child who missed their own box) is asked until the right number comes: what each number
 *  tried shows, whether Show me stands beside the keys after it, and where the asking stops. Numbers after the
 *  right one are never asked. */
export function untilRight(t: Tray, tries: readonly number[]) {
  const asked: { n: number; result: Result; showMe: boolean }[] = [];
  let misses = 0;
  for (const n of tries) {
    const result = resultOf(t, n);
    if (result !== 'right') misses++;
    asked.push({ n, result, showMe: result !== 'right' && misses >= SHOW_ME_AFTER });
    if (result === 'right') break;
  }
  return { asked, done: asked.at(-1)?.result === 'right' };
}
