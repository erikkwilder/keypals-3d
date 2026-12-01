// Count Back, in numbers, with no pictures in it: what counting back says when a few buns go from a tray, what
// any number a child gives means when that many strawberries are put one on each bun that is left, and the two
// ways children really go wrong, each as a function, so the world can act them out and the test can check them
// without a screen.
//
// Counting back is the "counting down from" way of taking away that Carpenter and Moser describe (The
// Acquisition of Addition and Subtraction Concepts in Grades One through Three, 1984): count back from the
// number you have, one number for each thing that goes. Each number said is how many are left once that thing
// has gone, so the last number said is how many are left at the end. When only one thing goes, one number is
// said; when nothing goes, no number is said and the number you have stays.
//
// The two wrong ideas:
// - The slip (the buddy's): the number you have is said for the first thing that goes, so 9 take away 3 is
//   counted "9, 8, 7" and the answer is one too many. It is the old Count Back lesson's own teaching line.
//   9 is how many there are with none gone yet; when the first one goes, 8 are left, so 8 is said.
// - Counting on (the Glimmer's): the count goes on from the number you have, as it did when buns came in the
//   lesson before, so 9 take away 2 is counted "10, 11". Things go, so fewer are left and the numbers get
//   smaller. It is acted on the child's first tray again, where the child has just counted back themselves.

/** a tray of buns and how many of them go: the buns that go are the pink ones */
export type Tray = readonly [start: number, away: number];

/** the lesson's trays; the blue buns of each are the ones that are left. `first`, `alone` and `nextDay` are asked
 *  with a cloth over their blue buns. `one` is only for the child whose number on `alone` was wrong: it takes away
 *  1, and the written sum is then made from it. The buddy's wrong number on `buddy` is no tray's right number. */
export const TRAYS = {
  demo: [7, 2],
  first: [9, 2],
  buddy: [6, 3],
  alone: [8, 2],
  one: [6, 1],
  nextDay: [10, 3],
} as const satisfies Record<string, Tray>;

/** how many are left */
export const left = ([start, away]: Tray) => start - away;
/** the count words of counting back: one for each thing that goes, each one how many are left once it has gone */
export const countBack = (start: number, away: number) => Array.from({ length: away }, (_, i) => start - i - 1);
/** the slip: `start` is said for the first thing that goes, so every word is one too big */
export const slipCount = (start: number, away: number) => Array.from({ length: away }, (_, i) => start - i);
/** the number the slip ends on: one too many (with nothing going, nothing is said and there is no slip) */
export const slipIdea = ([start, away]: Tray) => (away > 0 ? start - away + 1 : start);
/** counting on: the count goes on from `start`, one number for each thing that goes */
export const onCount = (start: number, away: number) => Array.from({ length: away }, (_, i) => start + i + 1);
/** the number counting on ends on: more than there were before anything went */
export const onIdea = ([start, away]: Tray) => start + away;

/** What a number of strawberries means for the buns that are left: one each, buns with none, or strawberries with no bun. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; loose: number };
export function meaning(strawberries: number, buns: number): Meaning {
  return strawberries === buns ? { kind: 'right' } : strawberries < buns ? { kind: 'few', bare: buns - strawberries } : { kind: 'over', loose: strawberries - buns };
}
