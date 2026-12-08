// Take from Ten, in numbers, with no pictures in it: what happens when 9 buns go from a full tray of 10
// and a few more on another tray, what any number a child gives means when that many cherries are put one on
// each bun that stays, and the two ways children really go wrong, each as a function, so the world can act them
// out and the test can check them without a screen.
//
// The idea (standard 1.OA.C.6): to take 9 from a teen number, take it from the ten. A ten pair
// run backwards says what stays on the ten (9 and 1 make 10, so when 9 go from 10, 1 stays), and the ones on the
// other tray never moved, so they stay as well: 14 take away 9 is 1 and 4, which is 5.
//
// The two wrong ideas, as they are met in classrooms (each is one half of the step, done and the other half lost):
// - Taking the whole ten (the buddy's, the old lesson's own): 9 is nearly 10, so the whole full tray is taken
//   away and the ones are the answer (14 take away 9 is 4). The 1 that stays on the ten is lost: one too few.
// - The ten alone (the Glimmer's): the 9 are taken from the ten, and what stays there is the answer (10 take away
//   9 is 1). The ones on the other tray are lost.

/** the full tray always has 10 buns */
export const TEN = 10;

/** two trays: a full tray of 10 blue buns, `ones` pink buns on the other tray, and how many buns go (`away`,
 *  always 9 here). The buns that go are taken from the full tray, from its last place back. */
export type Tray = { readonly ones: number; readonly away: number };

/** the lesson's trays. `demo` is the narrator's; `first`, `alone`, `more` and `nextDay` are asked. `alone` and
 *  `more` are the child's own trays: asked cold, the number first, then the child sends the buns. `more` is only for
 *  a child whose number on `alone` was wrong, so that a child wrong every time still gets one right alone. Every tray starts from a different number, and the buddy's and
 *  Sprout Bunny's numbers are no tray's right number. */
export const TRAYS = {
  demo: { ones: 2, away: 9 },
  first: { ones: 4, away: 9 },
  buddy: { ones: 6, away: 9 },
  pal: { ones: 7, away: 9 },
  alone: { ones: 3, away: 9 },
  more: { ones: 1, away: 9 },
  nextDay: { ones: 5, away: 9 },
} as const satisfies Record<string, Tray>;

/** the trays where the child sends the buns themselves, in order */
export const OWN = ['alone', 'more'] as const;

/** the first day's trays in the order they are met */
export const DAY_ONE = ['demo', 'first', 'buddy', 'pal', 'alone', 'more'] as const;

/** all the buns before any go */
export const start = (t: Tray) => TEN + t.ones;
/** what stays on the full tray: the ten pair of the number that goes */
export const stays = (t: Tray) => TEN - t.away;
/** how many are left: what stays on the full tray and the ones on the other tray */
export const left = (t: Tray) => stays(t) + t.ones;

/** the buddy's idea: the whole full tray is taken away, so the ones are the answer */
export const wholeTen = (t: Tray) => start(t) - TEN;
/** Sprout Bunny's idea: the buns go from the full tray, and what stays there is the answer */
export const tenOnly = (t: Tray) => stays(t);

/** which idea a number shows on a tray */
export type Idea = 'right' | 'zero' | 'wholeTen' | 'tenOnly' | 'few' | 'over';
export function idea(n: number, t: Tray): Idea {
  if (n === left(t)) return 'right';
  if (n === 0) return 'zero';
  if (n === wholeTen(t)) return 'wholeTen';
  if (n === tenOnly(t)) return 'tenOnly';
  return n < left(t) ? 'few' : 'over';
}

/** What a number of cherries means for the buns that stay: one each, buns with none, or cherries with no bun. */
export type Meaning = { kind: 'right' } | { kind: 'few'; bare: number } | { kind: 'over'; loose: number };
export function meaning(cherries: number, buns: number): Meaning {
  return cherries === buns ? { kind: 'right' } : cherries < buns ? { kind: 'few', bare: buns - cherries } : { kind: 'over', loose: cherries - buns };
}

/** after the buns have gone, the buns of each tray that get no cherry when `cherries` go on in place order (the
 *  full tray's buns first, then the other tray's) */
export function bare(cherries: number, t: Tray): { full: number; other: number } {
  const onFull = Math.min(cherries, stays(t));
  const onOther = Math.min(Math.max(cherries - onFull, 0), t.ones);
  return { full: stays(t) - onFull, other: t.ones - onOther };
}
