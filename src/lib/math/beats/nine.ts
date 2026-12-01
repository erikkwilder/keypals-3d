// The arithmetic of Plus 10 and Plus 9 (nineLesson.ts) with no pictures in it: two trays of ten places, what
// moving one bun over does to them, what any number a child gives for "how many buns are on the two trays?"
// means when one candle is stood on each bun, and the two wrong ideas the friends bring, each as a function,
// so the world can act them out and the test can check them without a screen.
//
// The idea (1.NBT.B.2b and 1.OA.C.6): a full tray and some more is a teen number that needs no counting
// (10 + 4 = 14), and 9 and some more becomes that when one bun is moved over to fill the tray
// (9 + 5 = 9 + 1 + 4 = 10 + 4 = 14). Moving a bun changes where it is, and not how many buns there are.
//
// The wrong ideas, as they are met in classrooms. The buddy's: the bun that moved over is counted on both
// trays, in the full tray's 10 and again with the pink buns (9 + 5: "10, and 5 more is 15"); it is the old
// Make Ten First lesson's own wrong idea. The Glimmer's: the bun that moved over is counted on neither tray,
// the first tray still called 9 and only the pink buns that stayed added to it (9 + 5: "9 and 4 make 13").

/** a tray's places; the first tray's places are 0 to 9, the second tray's 10 to 19 */
export const TEN = 10;

/** Two trays before any bun has moved: the blue buns on the first, the pink buns on the second. */
export type Trays = readonly [blue: number, pink: number];

/** how many buns are on the two trays */
export const total = (t: Trays) => t[0] + t[1];
/** the empty places on the first tray */
export const gap = (t: Trays) => TEN - t[0];
/** one bun moved over fills the first tray: it has one empty place and there is a pink bun to move */
export const oneFills = (t: Trays) => gap(t) === 1 && t[1] >= 1;
/** the trays after one pink bun has moved over: how many buns each tray holds now */
export const moved = (t: Trays): readonly [first: number, second: number] => [t[0] + 1, t[1] - 1];
/** the pink buns still on the second tray after the move */
export const rest = (t: Trays) => moved(t)[1];
/** a full tray and `more` buns: the teen number that needs no counting */
export const teen = (more: number) => TEN + more;
/** the worked answer in its steps: the full tray, the buns still on the other tray, how many in all */
export const worked = (t: Trays): readonly [ten: number, rest: number, all: number] => [TEN, rest(t), teen(rest(t))];

/** The place the moved bun lands in (the first tray's last place), and the places that hold a bun after the
 *  last pink bun has moved over, in the kit's order: the full tray's first. */
export const LANDS = TEN - 1;
export const placesAfter = (t: Trays): number[] => [...Array.from({ length: TEN }, (_, p) => p), ...Array.from({ length: rest(t) }, (_, k) => TEN + k)];

/** The buddy's idea: the full tray's 10 and every pink bun there was, so the bun that moved is counted twice. */
export const countedTwice = (t: Trays) => TEN + t[1];
/** The Glimmer's idea: the blue buns and the pink buns that stayed, so the bun that moved is left out. */
export const leftOut = (t: Trays) => t[0] + rest(t);

/** What `n` candles mean on `buns` buns, one stood on each: every bun has one and none is left, some buns
 *  have none, or some candles have no bun. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; spare: number };
export function meaning(n: number, buns: number): Meaning {
  return n === buns ? { kind: 'right' } : n < buns ? { kind: 'few', bare: buns - n } : { kind: 'over', spare: n - buns };
}
/** After the last pink bun has moved over, `n` candles go on in place order: the places of the buns left
 *  bare, and the candles left with no bun. */
export function candled(n: number, t: Trays): { bare: number[]; spare: number } {
  const ps = placesAfter(t);
  return { bare: ps.slice(Math.max(0, n)), spare: Math.max(0, n - ps.length) };
}

/** The lesson's trays. Every first tray has 9 blue buns, so one bun moved over fills it. */
export const TRAYS = {
  /** shown once: Sprout Bunny moves one over, and 10 and 6 make 16 */
  demo: [9, 7],
  /** the child's try: 10 and 4 make 14 (the buddy's idea gives 15, the Glimmer's 13) */
  first: [9, 5],
  /** the buddy says 18; there are 17 */
  buddy: [9, 8],
  /** the Glimmer says 11; there are 12 */
  pal: [9, 3],
  /** the child alone: 13 */
  extra: [9, 4],
  /** the next day: 15 */
  nextDay: [9, 6],
} as const satisfies Record<string, Trays>;
