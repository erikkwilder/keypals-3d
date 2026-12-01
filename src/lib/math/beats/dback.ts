// Doubles Back: the arithmetic of the lesson with no pictures in it. What any number a child gives means on
// the tray that is left, and the wrong ideas children bring, each as a function, so the world can act them out
// and the test can check them without a screen.
//
// The idea (1.OA.B.4, 1.OA.C.6): a double can be run backwards. Two trays that match hold the same number of
// buns, each blue bun with a pink partner in the same place on the other tray. When the pink tray goes, the
// blue tray is left, and it has as many buns as went: 7 and 7 make 14, so 14 take away 7 is 7. Taking away is
// finding the other part, and in a double the other part is the same as the part that goes.
//
// The two wrong ideas, as they are met in classrooms:
//   the whole for the part (the buddy): the double is remembered, and its total is given as the answer, "7 and
//     7 make 14, so 14". Tried with a candle for each bun that is left, as many candles find no bun as buns went.
//   a double where there is none (Sprout Bunny): "5 go, so 5 are left", said of trays that do not match (6 blue
//     and 5 pink). It is true of a double and only of a double: here one blue bun has no partner, so one more
//     bun is left than went, and it gets no candle.

/** two trays, as [the blue buns, which are left, and the pink buns, which go] */
export type Trays = readonly [blue: number, pink: number];

/** the places on one tray. The blue tray's places are 0 to 9, the pink tray's 10 to 19 */
export const TRAY = 10;
/** the same place on the other tray */
export const partner = (place: number) => (place < TRAY ? place + TRAY : place - TRAY);

/** the buns on both trays: the number the take-away starts with */
export const total = ([a, b]: Trays) => a + b;
/** the buns that go with the pink tray */
export const gone = ([, b]: Trays) => b;
/** the buns that are left when the pink tray has gone */
export const left = ([a]: Trays) => a;
/** the trays match: every bun has a partner, so the two trays are a double */
export const isDouble = ([a, b]: Trays) => a === b;
/** how many buns on each tray have a partner (the double inside any two trays) */
export const pairs = ([a, b]: Trays) => Math.min(a, b);
/** the places of the buns that have no partner on the other tray */
export function odd([a, b]: Trays): number[] {
  const out: number[] = [];
  for (let p = Math.min(a, b); p < Math.max(a, b); p++) out.push(a > b ? p : p + TRAY);
  return out;
}

/** the buddy's idea: the double's total is given for the part that is left */
export const wholeForPart = (t: Trays) => total(t);
/** Sprout Bunny's idea: as many are left as go. Right when the trays match, and only then */
export const sameAsGone = (t: Trays) => gone(t);

/** What a number of candles means for the buns that are left: one each, buns with none, or candles with no bun. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; loose: number };
export function meaning(candles: number, t: Trays): Meaning {
  const buns = left(t);
  return candles === buns ? { kind: 'right' } : candles < buns ? { kind: 'few', bare: buns - candles } : { kind: 'over', loose: candles - buns };
}

/** The places of the buns that get no candle when `candles` go onto the buns that are left, one each, from the
 *  first place on or from the last place back. */
export function bare(candles: number, t: Trays, from: 'first' | 'last' = 'first'): number[] {
  const buns = left(t), short = Math.max(0, buns - Math.max(0, candles));
  const places = Array.from({ length: buns }, (_, p) => p);
  return from === 'first' ? places.slice(buns - short) : places.slice(0, short);
}

/** What a wrong tap was on, when the child is asked for the blue bun with no partner on trays that do not
 *  match, so the words can answer that tap: a bun on the tray that goes (it has a blue partner), the blue bun
 *  that had no candle a moment before in a try of `candles` laid from the last place back (it has a partner:
 *  no candle is not no partner), or another blue bun. */
export function missedOn(place: number, t: Trays, candles: number): 'pink' | 'bare' | 'blue' {
  if (place >= TRAY) return 'pink';
  return bare(candles, t, 'last').includes(place) ? 'bare' : 'blue';
}

/** The written form, which comes last: the double as a sum, and the same three numbers as a take-away. */
export const written = (t: Trays) => ({ sum: [left(t), gone(t), total(t)] as const, take: [total(t), gone(t), left(t)] as const });

/** The lesson's trays. Every double on the first day is one the lesson before this one (Doubles) put on the
 *  table. The next day's, 8 and 8, is one no lesson has shown, so the child finds it rather than remembers it. */
export const TRAYS = {
  /** shown once: 10 take away 5 */
  demo: [5, 5],
  /** the child's first try: 12 take away 6 */
  first: [6, 6],
  /** Sprout Bunny's trays, which do not match: 11 take away 5 */
  pal: [6, 5],
  /** the buddy's trays: 14 take away 7 */
  buddy: [7, 7],
  /** the child alone: 8 take away 4 */
  alone: [4, 4],
  /** one more for the child who was wrong alone: 6 take away 3 */
  more: [3, 3],
  /** the next day: 16 take away 8 */
  nextDay: [8, 8],
} as const satisfies Record<string, Trays>;

/** The trays whose blue buns are under a cloth when the question is asked: the buns that stay cannot be counted,
 *  so the double is needed. The demo (the one time the idea is shown) and the one more tray stay in the open. */
export const CLOTHED: readonly (keyof typeof TRAYS)[] = ['first', 'pal', 'buddy', 'alone', 'nextDay'];
