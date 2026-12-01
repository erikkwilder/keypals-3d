// The arithmetic of doubles and near doubles, with no pictures in it: two trays of buns, what a number of
// chocolate chips means for them, and the two wrong ideas children bring to a near double, each as a
// function, so the trays can act them out and the test can check them without a screen.
//
// A double is the same number two times (6 and 6). A near double has one more on one tray (6 and 7), and it
// is the double and one more: 6 + 7 = 6 + 6 + 1 = 12 + 1 = 13 (the standard's own example, 1.OA.C.6).
//
// The two wrong ideas, as they are met in classrooms. The double is given as the answer and the one more is
// forgotten (7 + 8: "7 and 7 make 14, so 14"). Or the bigger number is doubled and one more is still added
// (6 + 7: "7 and 7 make 14, and one more, 15"), which counts the one more twice: it is already inside the 7.

/** Two trays, as [blue buns on the first tray, pink buns on the second]. */
export type Trays = readonly [number, number];

/** A tray has ten places. The first tray's are 0 to 9 and the second tray's 10 to 19, and a place's partner
 *  is the same place on the other tray. */
export const TRAY = 10;
export const partner = (place: number) => (place < TRAY ? place + TRAY : place - TRAY);

export const total = ([a, b]: Trays) => a + b;
export const isDouble = ([a, b]: Trays) => a === b;
/** one tray has exactly one more bun than the other */
export const isNear = ([a, b]: Trays) => Math.abs(a - b) === 1;

/** The double inside the trays: the buns that have a partner, which is the smaller tray two times. */
export const pairs = ([a, b]: Trays) => Math.min(a, b);
export const doubleOf = (t: Trays): Trays => [pairs(t), pairs(t)];
export const double = (t: Trays) => pairs(t) * 2;
/** The buns with no partner on the other tray, by their places (a double has none, a near double one). */
export function odd([a, b]: Trays): number[] {
  const out: number[] = [];
  for (let i = Math.min(a, b); i < Math.max(a, b); i++) out.push(a > b ? i : i + TRAY);
  return out;
}
/** The lesson's way: the double first, then the buns with no partner. [the double, the more, the total] */
export const worked = (t: Trays): [number, number, number] => [double(t), odd(t).length, total(t)];

/** The numbers said when one tray is known and the other is counted on: from 6 over 6 buns, 7 to 12. */
export const countOn = (from: number, more: number) => Array.from({ length: more }, (_, i) => from + i + 1);

/** The places of the second tray that still need a pink bun for every blue bun to have a partner. */
export function toMatch([a, b]: Trays): number[] {
  const out: number[] = [];
  for (let i = b; i < a; i++) out.push(i + TRAY);
  return out;
}

// ---------- the two wrong ideas ----------
/** The buddy's: the double is the answer, and the one more is forgotten. */
export const forgotOne = (t: Trays) => double(t);
/** Sprout Bunny's: the bigger number is doubled, and one more is still added. */
export const bigDouble = ([a, b]: Trays) => Math.max(a, b) * 2 + 1;

// ---------- a number tried on the trays ----------
/** What a number of chips means for the buns: one each, buns with none, or chips left over. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; left: number };
export function meaning(chips: number, buns: number): Meaning {
  return chips === buns ? { kind: 'right' } : chips < buns ? { kind: 'few', bare: buns - chips } : { kind: 'over', left: chips - buns };
}
/** Chips go on in the order of the places, the first tray's buns before the second's: the places of the buns
 *  left bare, and how many chips found no bun. */
export function chipped(chips: number, [a, b]: Trays): { bare: number[]; left: number } {
  const buns = [...Array.from({ length: a }, (_, i) => i), ...Array.from({ length: b }, (_, i) => i + TRAY)];
  const n = Math.max(0, chips);
  return { bare: buns.slice(n), left: Math.max(0, n - buns.length) };
}

// ---------- the lesson's trays ----------
/** Each is a near double with the one more among the pink buns. `demo` and `first` come to the
 *  table as their double, and the one more pink bun comes after; the others come whole. The next day's trays
 *  are the demo's own: what was shown once is now the child's to work out. */
export const TRAYS = {
  demo: [4, 5],
  first: [6, 7],
  buddy: [7, 8],
  pal: [5, 6],
  extra: [3, 4],
  nextDay: [4, 5],
} as const satisfies Record<string, Trays>;
