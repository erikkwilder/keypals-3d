// Equal Parts, the arithmetic with no pictures. A sandwich (a rectangle) or a pancake (a circle) is cut with a
// straight knife: up and down, side to side, or both. A tap chooses where: one of five places across the thing,
// a sixth of the way apart, place 3 being the very middle. Each part's size is a share of the whole, so a part
// laid on another tells how much the bigger one sticks out. The two wrong ideas the friends bring are here too:
// any 2 parts are halves (the parts are counted and their sizes never looked at), and one quarter is bigger than
// one half because 4 is more than 2 (the number of parts taken for the size of a part).

export type Shape = 'rect' | 'circle';
/** where a cut goes across the thing: 1 to 5, a sixth of the way apart; 3 is the very middle */
export type Place = 1 | 2 | 3 | 4 | 5;
export const MIDDLE: Place = 3;
export const PLACES: readonly Place[] = [1, 2, 3, 4, 5];

/** The child's or a friend's cuts: `down` is where the up and down cut goes (counted from the left), `side` where
 *  the side to side cut goes (counted from the far edge). One of them, or both. */
export interface Cuts { down?: Place; side?: Place }

/** the place as a point across the thing, from -1 (one edge) to 1 (the other): the middle is 0 */
const across = (p: Place) => (p - 3) / 3;

/** the share of a round thing (a unit circle) that lies before `a` (from -1 to 1) */
function before(a: number): number {
  return (Math.PI - Math.acos(a) + a * Math.sqrt(1 - a * a)) / Math.PI;
}

/** the share of a round thing that lies before `a` one way and before `b` the other way (one corner part) */
function corner(a: number, b: number): number {
  const n = 20000, x0 = -1, dx = (a - x0) / n;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * dx, s = Math.sqrt(Math.max(0, 1 - x * x));
    sum += Math.max(0, Math.min(b, s) + s) * dx;
  }
  return sum / Math.PI;
}

/** The size of each part, as a share of the whole (they add up to 1). One cut: [left, right] or [far, near];
 *  both cuts: [far left, far right, near left, near right]. No cut: [1]. */
export function parts(shape: Shape, cuts: Cuts): number[] {
  const { down, side } = cuts;
  if (shape === 'rect') {
    const l = down ? down / 6 : 1, f = side ? side / 6 : 1;
    if (down && side) return [l * f, (1 - l) * f, l * (1 - f), (1 - l) * (1 - f)];
    if (down) return [l, 1 - l];
    if (side) return [f, 1 - f];
    return [1];
  }
  if (down && side) {
    const a = across(down), b = across(side);
    const fl = corner(a, b), fr = before(b) - fl, nl = before(a) - fl;
    return [fl, fr, nl, 1 - fl - fr - nl];
  }
  if (down) { const l = before(across(down)); return [l, 1 - l]; }
  if (side) { const f = before(across(side)); return [f, 1 - f]; }
  return [1];
}

/** every part is the same size */
export const equal = (sizes: number[]) => sizes.every((s) => Math.abs(s - 1 / sizes.length) < 1e-6);

/** how much shows round the smallest part when it is laid on the biggest (0 when they all match) */
export const sticksOut = (sizes: number[]) => Math.max(...sizes) - Math.min(...sizes);

/** what each part is called: one half (2 parts the same size), one quarter (4), or nothing */
export function nameOf(sizes: number[]): 'half' | 'quarter' | null {
  if (!equal(sizes)) return null;
  return sizes.length === 2 ? 'half' : sizes.length === 4 ? 'quarter' : null;
}

/** The buddy's idea: any 2 parts are halves and any 4 are quarters. The parts are counted; how big each one is
 *  is never looked at. */
export function buddyName(sizes: number[]): 'half' | 'quarter' | null {
  return sizes.length === 2 ? 'half' : sizes.length === 4 ? 'quarter' : null;
}

/** Of one part of the same thing cut into `a` equal parts and one part of it cut into `b`: the number of parts
 *  whose part is bigger. Fewer parts, bigger parts. */
export function bigger(a: number, b: number): number | 'same' {
  return a === b ? 'same' : a < b ? a : b;
}

/** Sprout Bunny's idea: the part of the thing cut into more parts is the bigger one, because 4 is more than 2. */
export function palBigger(a: number, b: number): number | 'same' {
  return a === b ? 'same' : a > b ? a : b;
}

/** For a cut into 4: which of the two cuts went through the middle. */
export function through(cuts: Cuts): 'both' | 'down' | 'side' | 'none' {
  const d = cuts.down === MIDDLE, s = cuts.side === MIDDLE;
  return d && s ? 'both' : d ? 'down' : s ? 'side' : 'none';
}

/** The things on the table, in the order they come. `cuts` are made by Sprout Bunny's or the buddy's knife;
 *  `pieces` are asked of the child (2: the up and down cut alone; 4: both cuts). `one` is the last sandwich: a new
 *  one comes again until the child cuts it through the middle. `shown` is what Show me does there: Sprout Bunny
 *  cuts a different sandwich through the middle, and the child's next sandwich comes with nothing on it. */
export const TRAYS = {
  demo: { shape: 'rect', cuts: { down: 3 } },
  first: { shape: 'circle', pieces: 2 },
  buddy: { shape: 'rect', cuts: { down: 2 } },
  four: { shape: 'circle', pieces: 4 },
  alone: { shape: 'rect', pieces: 4 },
  one: { shape: 'rect', pieces: 2, untilRight: true },
  shown: { shape: 'rect', cuts: { down: 3 } },
  nextDay: { shape: 'rect', pieces: 4 },
} as const;

/** One go at the last sandwich: the place the child's cut went, or Show me. */
export type Go = Place | 'shown';

/** The last sandwich, go by go, until the first cut through the middle. `marked`: a dot shows the middle on that
 *  sandwich, which happens only once Show me has been used and two more cuts after it missed. A child who never
 *  uses Show me is never given the dot. */
export function lastSandwich(goes: readonly Go[]): { was: 'right' | 'miss' | 'shown'; marked: boolean }[] {
  const out: { was: 'right' | 'miss' | 'shown'; marked: boolean }[] = [];
  let shown = false, missed = 0;
  for (const g of goes) {
    const marked = shown && missed >= 2;
    if (g === 'shown') { out.push({ was: 'shown', marked }); shown = true; continue; }
    const right = equal(parts(TRAYS.one.shape, { down: g }));
    out.push({ was: right ? 'right' : 'miss', marked });
    if (right) break;
    if (shown) missed++;
  }
  return out;
}
