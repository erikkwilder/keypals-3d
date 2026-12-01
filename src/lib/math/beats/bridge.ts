// The arithmetic of Make Ten First with no pictures in it. Two trays of ten places: the first has blue buns and
// some empty places, the second has pink buns. Pink buns move over until the first tray is full, and what is left
// on the second tray is added to 10 (8 + 5 = 8 + 2 + 3 = 10 + 3 = 13). Here is what any number a child gives for
// "how many buns in all?" means when one raisin is put on each bun, and the two wrong ideas the friends bring,
// each as a function, so the world can act them out and the test can check them without a screen.
//
// The wrong ideas, as they are met in classrooms. The buddy's: one bun is moved over whatever the tray needs, the
// way a tray of 9 is filled, and the first tray is then called 10 though a place on it is still empty. The
// Glimmer's: the tray is filled rightly, and then the buns that moved are added to the 10, in place of the buns
// that are left.

/** a full tray's buns */
export const TEN = 10;

/** the buns on the two trays before any bun moves: blue on the first tray, pink on the second */
export type Trays = readonly [blue: number, pink: number];

/** how many buns there are in all */
export const total = ([blue, pink]: Trays) => blue + pink;
/** the first tray's empty places: how many pink buns must move over to fill it */
export const gap = ([blue]: Trays) => TEN - blue;
/** the pink buns still on the second tray when the first is full: what is added to 10 */
export const rest = (t: Trays) => t[1] - gap(t);

/** The buns on each tray after `n` pink buns have moved over (all the first tray needs, unless told otherwise).
 *  Never more than the first tray has room for, and never more than there are pink buns. */
export function after(t: Trays, n = gap(t)): [first: number, second: number] {
  const m = Math.max(0, Math.min(n, gap(t), t[1]));
  return [t[0] + m, t[1] - m];
}

/** The sum as the move makes it: the second number broken into the buns that move and the buns that are left
 *  (8 + 5: 2 move, 3 are left, 13 in all). */
export const worked = (t: Trays) => ({ moves: gap(t), left: rest(t), total: total(t) });

/** The buddy's idea: one bun moves over, whatever the tray needs, and the first tray is called 10. */
export const oneMoved = ([, pink]: Trays) => TEN + (pink - 1);
/** The Glimmer's idea: the tray is filled, and the buns that moved are added to the 10, not the buns left. */
export const movedAdded = (t: Trays) => TEN + gap(t);

/** What `raisins` raisins mean on `buns` buns, one put on each: every bun has one and none is left, some buns
 *  have none, or some raisins have no bun. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; spare: number };
export function meaning(raisins: number, buns: number): Meaning {
  return raisins === buns ? { kind: 'right' } : raisins < buns ? { kind: 'few', bare: buns - raisins } : { kind: 'over', spare: raisins - buns };
}

/** How many buns of each tray get no raisin when `raisins` raisins go on in place order, the first tray's buns
 *  first, after `moved` pink buns have moved over. Ten raisins on a filled first tray leave that tray with none
 *  bare and every bun of the second tray bare. */
export function bare(raisins: number, t: Trays, moved = gap(t)): [first: number, second: number] {
  const [first, second] = after(t, moved);
  const n = Math.max(0, raisins);
  return [first - Math.min(n, first), second - Math.min(Math.max(n - first, 0), second)];
}

/** The trays of the lesson. The buddy moves one bun on `buddy`, Sprout Bunny fills `pal` and adds the wrong
 *  buns, `extra` is for the child who has not yet been right alone, and `nextDay` is asked the day after. */
export const TRAYS: Record<'demo' | 'first' | 'buddy' | 'pal' | 'extra' | 'nextDay', Trays> = {
  demo: [8, 3], first: [7, 5], buddy: [8, 7], pal: [6, 5], extra: [8, 5], nextDay: [7, 4],
};
