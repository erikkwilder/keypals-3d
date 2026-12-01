// Count On, in numbers, with no pictures in it: what counting on says for two groups of buns, what any number
// a child gives means when that many cherries are put one on each bun, and the two ways children really go
// wrong or go the long way round, each as a function, so the world can act them out and the test can check
// them without a screen.
//
// Where the two ideas come from (named from memory of the research, not checked against the vault's notes):
// - The slip (the buddy's): the number you start from is said again for the first new thing, so 6 and 3 more
//   are counted "6, 7, 8" and the answer is one too small. It is the old Count On lesson's own teaching line,
//   and the mistake Fuson describes in her study of how children count on (Fuson 1982, "An analysis of the
//   counting-on solution procedure in addition"): the last word of the first group and the first word of the
//   second have to be kept apart.
// - The long way (the Glimmer's): counting on from the first number whichever it is, so 2 and 6 more take six
//   count words where starting from 6 takes two. It is not wrong, only slow: Carpenter and Moser (1984)
//   found children count on from the first number before they learn to count on from the larger, and Groen
//   and Parkman (1972) call counting on from the larger the "min" way, because the smaller number is counted.

/** two groups of buns on a tray: the blue ones that were there, and the pink ones that came */
export type Tray = readonly [blue: number, pink: number];

export const total = ([a, b]: Tray) => a + b;
/** the number to start from: the bigger group, whichever colour it is */
export const start = ([a, b]: Tray) => Math.max(a, b);
/** the colour that is counted on: the smaller group's ('b', the pink buns, when the blue group is the bigger or the same) */
export const counted = ([a, b]: Tray): 'a' | 'b' => (a >= b ? 'b' : 'a');
/** the count words of counting on `more` things from `from`: one for each new thing, the first one more than `from` */
export const countOn = (from: number, more: number) => Array.from({ length: more }, (_, i) => from + i + 1);
/** the slip: `from` is said again for the first new thing, so every word is one too small */
export const slipCount = (from: number, more: number) => Array.from({ length: more }, (_, i) => from + i);
/** the number the slip ends on */
export const slipIdea = ([a, b]: Tray) => a + b - 1;
/** the long way: counting on from the first number even when it is the smaller one; right, with more words */
export const fromFirst = ([a, b]: Tray) => countOn(a, b);

/** What a number of cherries means for the buns: one each, buns with none, or cherries with no bun. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; loose: number };
export function meaning(cherries: number, buns: number): Meaning {
  return cherries === buns ? { kind: 'right' } : cherries < buns ? { kind: 'few', bare: buns - cherries } : { kind: 'over', loose: cherries - buns };
}
