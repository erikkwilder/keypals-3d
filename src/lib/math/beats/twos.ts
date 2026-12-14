// The 2s: the arithmetic of the lesson with no pictures in it. What any number of wheels a child gives means on
// the bikes, and the wrong ideas children bring, each as a function, so the world can act them out and the test
// can check them without a screen.
//
// The idea (3.OA.A.1, 3.OA.C.7): 7 × 2 is 7 groups of 2. Pebble Tortoise builds toy bikes, and every bike needs 2
// wheels, a front wheel and a back wheel, so 7 bikes are 7 groups of 2 wheels: 7 × 2. Counted by twos, each bike
// adds 2 more (2, 4, 6 ... 14): the 2s go up by two each time. Seen the other way, the bikes have 7 front wheels
// and 7 back wheels, so 7 × 2 is 7 + 7, a double: 14.
//
// How × is read, here and in every times-table lesson after it: the first number counts the groups, the second
// says how many are in each group (5 × 7 is 5 groups of 7). The table's own number is the size of a group.
//
// The two wrong ideas, as they are met in classrooms:
//   the two numbers added (the buddy): "8 × 2? That's 8 + 2, so 10!" Tried on 8 bikes, 10 wheels give 5 bikes
//     their two wheels and leave 3 bikes with none.
//   a count by twos that loses its place (Pebble): the count goes on after the groups have run out because two
//     numbers were said at one group, so 6 bikes are counted 2, 4, 6, 8, 10, 12, 14. Tried on the bikes, 14
//     wheels leave 2 wheels over, and one bike carries two numbers.

/** the number in each group: the wheels on one bike */
export const GROUP = 2;
/** the most bikes the rack holds */
export const RACK = 10;
/** the most wheels with no bike that can stand in a row in front of the rack (more: a "many" pin) */
export const FRONT = 10;

/** the bikes of each part of the lesson */
export const PROBLEMS = {
  /** shown once: Pebble counts them by twos, then the double (8) */
  demo: 4,
  /** the child's first try: 14 */
  first: 7,
  /** the buddy's: he thinks 8 + 2 = 10; right 16 */
  buddy: 8,
  /** Pebble's: a count by twos with two numbers at one bike, 14; right 12 */
  pal: 6,
  /** the child alone, only after a wrong first answer: 18 */
  alone: 9,
  /** one more bike, only after two wrong answers alone: 20 */
  more: 10,
  /** the next day, asked as 8 × 2 = ? */
  nextDay: 8,
} as const;
export type Part = keyof typeof PROBLEMS;
/** the parts where the child types how many wheels: on each, a child with the buddy's idea is told why it falls short */
export const ASKED = ['first', 'alone', 'more', 'nextDay'] as const satisfies readonly Part[];

/** the wheels some bikes need: the answer */
export const wheels = (bikes: number) => bikes * GROUP;
/** the same, as the double: the front wheels and the back wheels, one of each for every bike */
export const double = (bikes: number) => ({ front: bikes, back: bikes, all: bikes + bikes });
/** the count by twos, one number for each bike: 2, 4, 6 ... */
export const byTwos = (bikes: number) => Array.from({ length: bikes }, (_, k) => GROUP * (k + 1));

/** Where a number of wheels goes on the bikes: two on each bike from the top, the front wheel first. `full` bikes
 *  have both, `half` is true when the next bike has only its front wheel, `bare` bikes have none, and `extra`
 *  wheels have no bike (`inFront` of them stand in front of the rack). */
export type Lands = { full: number; half: boolean; bare: number; extra: number; inFront: number };
export function lands(n: number, bikes: number): Lands {
  const on = Math.min(n, wheels(bikes)), full = Math.floor(on / GROUP), half = on % GROUP === 1;
  const extra = Math.max(0, n - wheels(bikes));
  return { full, half, bare: bikes - full - (half ? 1 : 0), extra, inFront: Math.min(extra, FRONT) };
}

/** Where each of a number of wheels goes, in the order they land: bike by bike from the top, the front wheel
 *  (`wheel` 0) before the back wheel (1), then the `over`th wheel with no bike. `lands()` counts the same thing. */
export type Spot = { bike: number; wheel: 0 | 1 } | { over: number };
export const spots = (n: number, bikes: number): Spot[] =>
  Array.from({ length: n }, (_, i) => (i < wheels(bikes) ? { bike: Math.floor(i / GROUP), wheel: (i % GROUP) as 0 | 1 } : { over: i - wheels(bikes) }));

/** the wheels already on when the child tries: on the ten bikes, the nine bikes keep their eighteen from the working */
export const kept = (part: Part) => (part === 'more' ? wheels(PROBLEMS.alone) : 0);
/** a try from wheels already on: only the difference moves, so what was on stays. `out` roll out from the bench and
 *  land after them; `back` go back to the bench, the last to land first. */
export const moves = (from: number, to: number) => ({ out: Math.max(0, to - from), back: Math.max(0, from - to) });

/** what a number of wheels means for the bikes, as the result lines say it */
export type Meaning = { kind: 'zero' } | { kind: 'fit' } | { kind: 'few'; missing: number } | { kind: 'over'; extra: number };
export function meaning(n: number, bikes: number): Meaning {
  const need = wheels(bikes);
  return n === 0 ? { kind: 'zero' } : n === need ? { kind: 'fit' } : n < need ? { kind: 'few', missing: need - n } : { kind: 'over', extra: n - need };
}

/** the buddy's idea: the two numbers added, as if × 2 were 2 more */
export const buddyThinks = (bikes: number) => bikes + GROUP;
/** a child's number that is the buddy's idea for these bikes */
export const isBuddyIdea = (n: number, bikes: number) => n === buddyThinks(bikes) && n !== wheels(bikes);

/** the bike where Pebble's count says two numbers (the third bike, never the first or the last) */
export const PAL_SLIP = 2;
/** Pebble's count by twos: each number with the bike it is said at. Two numbers are said at bike `slip`, so the
 *  count runs one bike past the end and stops on the last bike. */
export function palCount(bikes: number, slip = PAL_SLIP) {
  return Array.from({ length: bikes + 1 }, (_, k) => ({ bike: k <= slip ? k : k - 1, says: GROUP * (k + 1) }));
}
/** Pebble's answer: the last number of the count */
export const palThinks = (bikes: number, slip = PAL_SLIP) => palCount(bikes, slip).at(-1)!.says;

/** the written forms that end the lesson, from the bikes: 7 × 2 = 14 and 7 + 7 = 14 */
export const written = (bikes: number) => ({ times: `${bikes} × ${GROUP} = ${wheels(bikes)}`, plus: `${bikes} + ${bikes} = ${wheels(bikes)}` });
/** the next day's question, shown over the bikes before the keys open */
export const asked = (bikes: number) => `${bikes} × ${GROUP} = ?`;
