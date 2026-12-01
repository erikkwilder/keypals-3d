// Count Back, in numbers, with no pictures in it: what counting back says when a few buns go from a tray, what
// any number a child gives means when that many strawberries are put one on each bun that is left, and the two
// ways children really go wrong, each as a function, so the world can act them out and the test can check them
// without a screen.
//
// Counting back is the "counting down from" way of taking away that Carpenter and Moser describe (The
// Acquisition of Addition and Subtraction Concepts in Grades One through Three, 1984): start at the number you
// have, say one number for each thing that goes, and the last number said is how many are left.
//
// The two wrong ideas:
// - The slip (the buddy's): the number you start from is said for the first thing that goes, so 9 take away 3
//   is counted "9, 8, 7" and the answer is one too many. It is the old Count Back lesson's own teaching line.
//   The start number is how many there are with none gone yet; the first thing that goes takes the count to
//   the number just before it.
// - Zero (the Glimmer's): taking away 0 is thought to leave 0, as if "zero" told how many are left and not
//   how many go. Nothing goes, so no number is said and the start number stays.

/** a tray of buns and how many of them go: the buns that go are the pink ones */
export type Tray = readonly [start: number, away: number];

/** the lesson's trays; the blue buns of each are the ones that are left */
export const TRAYS = {
  demo: [7, 2],
  first: [9, 2],
  buddy: [9, 3],
  pal: [5, 0],
  alone: [8, 2],
  nextDay: [10, 3],
} as const satisfies Record<string, Tray>;

/** how many are left */
export const left = ([start, away]: Tray) => start - away;
/** the count words of counting back: one for each thing that goes, the first the number just before `start` */
export const countBack = (start: number, away: number) => Array.from({ length: away }, (_, i) => start - i - 1);
/** the slip: `start` is said for the first thing that goes, so every word is one too big */
export const slipCount = (start: number, away: number) => Array.from({ length: away }, (_, i) => start - i);
/** the number the slip ends on: one too many (with nothing going, nothing is said and there is no slip) */
export const slipIdea = ([start, away]: Tray) => (away > 0 ? start - away + 1 : start);
/** the Glimmer's idea: taking away 0 leaves 0 (for any other tray it says nothing new) */
export const zeroIdea = ([start, away]: Tray) => (away === 0 ? 0 : start - away);

/** What a number of strawberries means for the buns that are left: one each, buns with none, or strawberries with no bun. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; loose: number };
export function meaning(strawberries: number, buns: number): Meaning {
  return strawberries === buns ? { kind: 'right' } : strawberries < buns ? { kind: 'few', bare: buns - strawberries } : { kind: 'over', loose: strawberries - buns };
}
