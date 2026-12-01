// The arithmetic of Sort and Count (sortLesson.ts) with no pictures in it: what sorting a pile of prizes by what
// they are gives, which kind there is more of, and the two wrong ideas children really bring, each as a
// function, so the world can act them out and the test can check them without a screen.
//
// Where the wrong ideas come from (named from memory of the literature, not checked against the vault's notes):
// - "The longer row has more." Piaget's conservation of number (The Child's Conception of Number, 1952): a child
//   who agreed two rows had the same number says the one pushed apart has more, without counting. Clements and
//   Sarama's learning trajectories call this child a perceptual comparer; the next step is matching one to one
//   and counting (Learning and Teaching Early Math, 2014, the chapter on comparing).
// - "It goes with the ones it looks like." Sorting by the property that stands out (colour) when the groups are
//   by another (kind): Inhelder and Piaget, The Early Growth of Logic in the Child (1964), on children who change
//   what they sort by in the middle of a sort; and colour winning over shape in young children's sorting (the
//   card sort of Zelazo, 2006).

/** what a prize is: the property the rows are for */
export type Kind = 'ball' | 'block';
/** what colour it is: the property the rows are not for */
export type Hue = 'red' | 'blue';
export type Prize = { kind: Kind; hue: Hue };
export const KINDS: Kind[] = ['ball', 'block'];

/** How many of each kind: the prizes sorted by what they are. */
export function tally(things: Prize[]): Record<Kind, number> {
  return { ball: things.filter(p => p.kind === 'ball').length, block: things.filter(p => p.kind === 'block').length };
}
/** The kind there is more of (null: as many of one as of the other). */
export function more(n: Record<Kind, number>): Kind | null {
  return n.ball > n.block ? 'ball' : n.block > n.ball ? 'block' : null;
}
/** How many are left with no partner when the two rows are lined up one to one. */
export const left = (n: Record<Kind, number>) => Math.abs(n.ball - n.block);

/** The buddy's idea: the longer row has more. `places`: how many places each row reaches across (a row pushed
 *  apart reaches further with nothing added). */
export function longer(places: Record<Kind, number>): Kind | null {
  return more(places);
}
/** How far a row of `n` things reaches when it is pushed apart across `cols` places (and when it is not: n). */
export const reach = (n: number, cols: number, apart: boolean) => (apart && n > 1 ? cols : n);

/** The Glimmer's idea: a prize goes with the ones it looks like. `rowOf`: the row most things of a colour are in. */
export function tallyByHue(things: Prize[], rowOf: Record<Hue, Kind>): Record<Kind, number> {
  const n = { ball: 0, block: 0 };
  for (const p of things) n[rowOf[p.hue]]++;
  return n;
}
