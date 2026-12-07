// Think Addition: the arithmetic of the lesson with no pictures in it. What any number of buns a child gives
// means on the trays, and the wrong ideas children bring, each as a function, so the world can act them out and
// the test can check them without a screen.
//
// The idea (1.OA.B.4, subtraction as an unknown addend): taking away can be thought of as adding. 13 take away 5
// asks "5 and what make 13?", and the part that is added on is the answer. On the trays a party needs 13 buns,
// one in each paper case: the first tray's ten cases, then the first three of the other tray. 5 blue buns are
// baked. The pink buns still to bake are found by filling the first tray first: 5 and 5 make 10, and 13 is 10
// and 3, so 3 more. 5 and 3 make 8, so 5 and 8 make 13. When the 5 blue buns go, the 8 pink buns are left:
// 13 take away 5 is 8. So when you need 13 take away 5, you can ask: 5 and how many more make 13? The next day
// the take-away is shown first, 13 − 6 = ?, and the child finds it by the adding.
//
// The two wrong ideas, as they are met in classrooms:
//   only the last step (the buddy): the ten is filled in the head and then forgotten, and only the buns past 10
//     are given: "5 and 5 make 10, then 2 more. So it's 2!" for a party of 12 with 5 baked. Tried on the other
//     tray, where those 2 go, the first tray's empty cases stay empty.
//   the two numbers added (Sprout Bunny): "think of the adding" heard as "add the numbers you see": 11 and 3 make
//     14. The 3 baked buns are already among the 11, so 14 buns are too many: every case gets one and the rest
//     have none.

/** a party, as [the buns it needs, one for each paper case; the blue buns already baked] */
export type Party = readonly [whole: number, made: number];

/** the places on one tray. The first tray's places are 0 to 9, the other tray's 10 to 19 */
export const TRAY = 10;
/** the most buns with no case the trays can stand in front of them (the frame kit's `MOST_SPARE`) */
export const FRONT = 10;

/** the places that have a paper case: one for each bun the party needs, the first tray's first */
export const cases = ([whole]: Party) => Array.from({ length: whole }, (_, p) => p);
/** the places whose case has no bun yet: the cases after the baked buns */
export const empty = ([whole, made]: Party) => Array.from({ length: whole - made }, (_, i) => made + i);

/** the buns still to bake: the answer, and the take-away whole − made */
export const toBake = ([whole, made]: Party) => whole - made;
/** the pink buns that fill the first tray to 10: the partner of the baked buns */
export const fillTen = ([, made]: Party) => TRAY - made;
/** the buns past 10: the other tray's cases */
export const past = ([whole]: Party) => whole - TRAY;

/** the buddy's idea: the ten is filled in the head and forgotten, and only the buns past 10 are given */
export const lastStepOnly = (p: Party) => past(p);
/** Sprout Bunny's idea: the two numbers seen are added, the baked buns counted again */
export const bothAdded = ([whole, made]: Party) => whole + made;

/** what a number of pink buns means on the trays: every case filled, some cases still empty, or buns with no case */
export type Meaning = { kind: 'right' } | { kind: 'few'; empty: number } | { kind: 'over'; spare: number };
export function meaning(buns: number, p: Party): Meaning {
  const need = toBake(p);
  return buns === need ? { kind: 'right' } : buns < need ? { kind: 'few', empty: need - buns } : { kind: 'over', spare: buns - need };
}

/** where `buns` pink buns go, one into each empty case: in place order (the first tray first), or with
 *  'other' the other tray's cases first (the buddy's "then 2 more"). The rest stand in front with no case */
export function lands(buns: number, p: Party, order: 'first' | 'other' = 'first') {
  const free = empty(p), here = order === 'other' ? [...free.filter(q => q >= TRAY), ...free.filter(q => q < TRAY)] : free;
  const places = here.slice(0, Math.max(0, buns));
  return { places, stillEmpty: free.filter(q => !places.includes(q)), front: Math.max(0, buns - free.length) };
}

/** the take-away a party asks, as the next day shows it over the trays before the number keys open, so the child
 *  meets "13 − 6" and answers it by the adding: 6 and how many more make 13? */
export const asked = ([whole, made]: Party) => `${whole} − ${made} = ?`;

/** the sum the full trays write, and the take-away the blue buns going leaves */
export const written = (p: Party) => ({ sum: [p[1], toBake(p), p[0]] as const, take: [p[0], p[1], toBake(p)] as const });

/** the lesson's parties. `demo` is the narrator's, `buddy` and `pal` the friends', `first`, `alone`, `more` (for a
 *  child wrong on both goes alone) and `nextDay` the child's */
export const PARTIES = {
  demo: [12, 7],
  first: [13, 5],
  buddy: [12, 5],
  pal: [11, 3],
  alone: [14, 8],
  more: [11, 6],
  nextDay: [13, 6],
} as const satisfies Record<string, Party>;
