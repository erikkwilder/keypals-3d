// The arithmetic of Build a Bar Graph (barsLesson.ts) with no pictures in it: what a bar graph of two teams
// shows, what any number a child gives for "how many more" means when that many cubes are lit at the end of the
// longer bar, and the two wrong ideas children really bring, each as a function, so the world can act them out
// and the test can check them without a screen.
//
// A bar is one team's cubes in a row, one cube for each child, side by side with no gaps from the same white
// line. Lined up like that, each cube of the shorter bar has a partner across from it in the longer bar, and the
// cubes of the longer bar past the shorter bar's end have none: they stick out, and how many of them there are
// is how many more children that team has, and how many fewer the other team has. A cube's place is counted from the line: place 1 is next to it, and
// the numbers under the bars are the places.
//
// The two wrong ideas:
// - The buddy's: how many more is where the longer bar ends, so its whole count (5 for bars of 5 and 2). The
//   child is answering "how many" for one bar when the question compares two.
// - The Glimmer's: starting on the number under the bars where the shorter bar ends and counting the numbers
//   from there to where the longer bar ends, the first one counted as one (2, 3, 4, 5 counted one, two, three,
//   four). The number the shorter bar ends at belongs to a cube that has a partner, so the count is one too many.

/** a team, and the colour of its cubes; the far row is blue, the near row pink */
export type Team = 'blue' | 'pink';
export const TEAMS: Team[] = ['blue', 'pink'];
/** how many children picked each team: one cube each */
export type Graph = Record<Team, number>;
/** how many places a bar has (the numbers under the bars go from 1 to this) */
export const PLACES = 5;

export const other = (t: Team): Team => (t === 'blue' ? 'pink' : 'blue');
/** the team with more children (null: as many on each) */
export function more(g: Graph): Team | null {
  return g.blue > g.pink ? 'blue' : g.pink > g.blue ? 'pink' : null;
}
/** the team with fewer children, short by as many as the other has more (null: as many on each) */
export function fewer(g: Graph): Team | null {
  const m = more(g);
  return m && other(m);
}
const longest = (g: Graph) => Math.max(g.blue, g.pink);
const shortest = (g: Graph) => Math.min(g.blue, g.pink);
const places = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
/** how many more children the longer bar's team has: the cubes that stick out past the shorter bar */
export const howMany = (g: Graph) => longest(g) - shortest(g);
/** the places of the longer bar's cubes that stick out, which have no partner */
export const stickOut = (g: Graph) => places(shortest(g) + 1, longest(g));

/** The places lit when `n` is tried: the last `n` cubes of the longer bar, or the whole bar when `n` is more. */
export const lit = (n: number, g: Graph) => places(Math.max(1, longest(g) - n + 1), longest(g));

/** What `n` cubes lit at the end of the longer bar show. `few`: how many cubes that stick out are left unlit;
 *  `over`: how many lit cubes have a partner; `beyond`: more than the whole bar, so every cube is lit and
 *  `missing` of the number has no cube at all. */
export type Meaning =
  | { kind: 'right' }
  | { kind: 'zero' }
  | { kind: 'few'; unlit: number }
  | { kind: 'over'; paired: number }
  | { kind: 'beyond'; paired: number; missing: number };
export function meaning(n: number, g: Graph): Meaning {
  const d = howMany(g), long = longest(g);
  if (n === d) return { kind: 'right' };
  if (n === 0) return { kind: 'zero' };
  if (n < d) return { kind: 'few', unlit: d - n };
  if (n <= long) return { kind: 'over', paired: n - d };
  return { kind: 'beyond', paired: long - d, missing: n - long };
}
/** the lit places that have a partner: what is wrong with a number that is too many */
export const pairedLit = (n: number, g: Graph) => lit(n, g).filter(p => p <= shortest(g));

/** The buddy's idea: how many more is where the longer bar ends, its whole count. */
export const wholeBar = (g: Graph) => longest(g);
/** The Glimmer's idea: the numbers under the bars, counted from where the shorter bar ends to where the longer
 *  one ends, both counted. */
export const countedFrom = (g: Graph) => places(shortest(g), longest(g));
export const fromEnd = (g: Graph) => countedFrom(g).length;
/** The lit cube with a partner shown to a child who has not found one in the buddy's lit bar: the one nearest the
 *  line that the Glimmer's lit cubes do not share, so showing it does not answer the Glimmer's question next. */
export const shownWhole = (g: Graph) => {
  const glimmer = pairedLit(fromEnd(g), g);
  return pairedLit(wholeBar(g), g).find(p => !glimmer.includes(p)) ?? pairedLit(wholeBar(g), g)[0];
};

/** shown once: 3 blue and 1 pink, so 2 more for blue */
export const DEMO: Graph = { blue: 3, pink: 1 };
/** the child's own, built by their hands: 2 blue and 5 pink, so 3 more for pink (the buddy says 5, the Glimmer 4) */
export const MAIN: Graph = { blue: 2, pink: 5 };
/** for a child who has not yet been right alone: 5 blue and 3 pink, so 2 more for blue */
export const SOLO: Graph = { blue: 5, pink: 3 };
/** the next day: 5 blue and 1 pink, so 4 more for blue */
export const NEXT_DAY: Graph = { blue: 5, pink: 1 };
