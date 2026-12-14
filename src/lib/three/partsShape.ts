// The shapes on Equal Parts' table (three/partsKit.ts), with no pictures: a round thing (a pancake) or a
// rectangle 3 by 2 (a sandwich), cut with a straight knife at any of the places across it, up and down, side to
// side, or both, as many times as wanted. A part is what lies between two cuts each way, so the same few lines
// give 2 halves, 4 quarters, 3 thirds, or parts that are not the same size at all. Kept apart from the kit so a
// test can read the shapes without a screen.
//
// Thing units: x from -1 (the left edge) to 1 (the right edge); z from -depth (the far edge) to +depth (the near
// edge). A place is counted in sixths across the thing: 3 is the very middle, 2 and 4 are a third of the way in.

export type Shape = 'rect' | 'circle';
export type Dir = 'down' | 'side';
export type Pt = [number, number];
/** half the thing's depth against half its width: a sandwich is 3 by 2, a pancake round */
export const DEPTH: Record<Shape, number> = { rect: 2 / 3, circle: 1 };
/** a part: its outline, its column (from the left) and row (from the far edge), its share of the whole thing,
 *  and the middle of its area */
export type Cell = { poly: Pt[]; col: number; row: number; size: number; c: Pt };

/** the whole thing's outline (a round thing as a many-sided one) */
export function outline(shape: Shape, n = 144): Pt[] {
  if (shape === 'rect') { const d = DEPTH.rect; return [[-1, -d], [1, -d], [1, d], [-1, d]]; }
  return Array.from({ length: n }, (_, i): Pt => { const a = (i / n) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
}

/** where a cut at `place` lies across the thing: an up and down cut is an x, a side to side cut a z */
export const across = (shape: Shape, dir: Dir, place: number) => (place / 3 - 1) * (dir === 'down' ? 1 : DEPTH[shape]);

/** the place of a tap, from -1 to 1 across the thing: 5 bands of the same width, so the middle band is a fifth
 *  of the thing wide. `wide`: the middle band is a third of the thing, for a side to side cut, where the thing is
 *  only as deep as it is and a fifth of it is too narrow a place for a finger on a phone */
export function placeAt(u: number, wide = false): 1 | 2 | 3 | 4 | 5 {
  if (wide && Math.abs(u) < 1 / 3) return 3;
  return Math.min(5, Math.max(1, Math.floor((u + 1) / 0.4) + 1)) as 1 | 2 | 3 | 4 | 5;
}

/** the part of an outline on one side of a line x = at (axis 0) or z = at (axis 1) */
function clip(poly: Pt[], axis: 0 | 1, at: number, above: boolean): Pt[] {
  const out: Pt[] = [], inside = (p: Pt) => (above ? p[axis] >= at : p[axis] <= at);
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const k = (at - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  });
  return out;
}
export function area(poly: Pt[]): number {
  let s = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; });
  return Math.abs(s) / 2;
}
function centroid(poly: Pt[]): Pt {
  let s = 0, x = 0, z = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], k = a[0] * b[1] - b[0] * a[1]; s += k; x += (a[0] + b[0]) * k; z += (a[1] + b[1]) * k; });
  return Math.abs(s) < 1e-12 ? [0, 0] : [x / (3 * s), z / (3 * s)];
}
/** a point inside an outline */
export function inside(poly: Pt[], p: Pt): boolean {
  let n = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) n = !n;
  }
  return n;
}

/** the cuts as lines across the thing, each way, in order (a cut made twice is one cut) */
export function cutsOf(shape: Shape, downs: readonly number[], sides: readonly number[]) {
  const line = (dir: Dir, ps: readonly number[]) => [...new Set(ps)].sort((a, b) => a - b).map(p => across(shape, dir, p));
  return { xs: line('down', downs), zs: line('side', sides) };
}

/** The parts the cuts make, row by row from the far edge, each row from the left: one cut up and down gives
 *  [left, right]; one side to side, [far, near]; both, [far left, far right, near left, near right]. */
export function cells(shape: Shape, downs: readonly number[], sides: readonly number[]): Cell[] {
  const { xs, zs } = cutsOf(shape, downs, sides), whole = outline(shape), total = area(whole), out: Cell[] = [];
  for (let row = 0; row <= zs.length; row++) for (let col = 0; col <= xs.length; col++) {
    let p = whole;
    if (col > 0) p = clip(p, 0, xs[col - 1], true);
    if (col < xs.length) p = clip(p, 0, xs[col], false);
    if (row > 0) p = clip(p, 1, zs[row - 1], true);
    if (row < zs.length) p = clip(p, 1, zs[row], false);
    out.push({ poly: p, col, row, size: area(p) / total, c: centroid(p) });
  }
  return out;
}

/** Where a part's straight edges are: on each axis, the cut it lies against, and which way it lies from that cut
 *  (a part between two cuts lies against the first; a part with no cut on that axis, its own middle). */
function anchorOf(cell: Cell, cuts: number[], axis: 0 | 1): { a: number; d: 1 | -1 } {
  const i = axis === 0 ? cell.col : cell.row;
  if (!cuts.length) return { a: cell.c[axis], d: 1 };
  if (i === 0) return { a: cuts[0], d: -1 };
  return { a: cuts[i - 1], d: 1 };
}

/** One part put on top of another, as a hand would: turned over if need be, so its straight edges lie along the
 *  other's. `m`: how it is turned (-1: over, on that axis); `at`: where its middle lands, in the bottom part's
 *  thing units; `map` takes any point of the top part to where it lands. */
export function onto(top: Cell, bottom: Cell, cuts: { xs: number[]; zs: number[] }) {
  const tx = anchorOf(top, cuts.xs, 0), tz = anchorOf(top, cuts.zs, 1), bx = anchorOf(bottom, cuts.xs, 0), bz = anchorOf(bottom, cuts.zs, 1);
  const m: Pt = [tx.d * bx.d, tz.d * bz.d];
  const map = (p: Pt): Pt => [bx.a + m[0] * (p[0] - tx.a), bz.a + m[1] * (p[1] - tz.a)];
  return { m, at: map(top.c), map };
}

/** What of the bottom part shows round the top one when it is put on top: points of the bottom part, on a grid
 *  `n` across, that the top part does not cover (none when the two match) */
export function shows(top: Cell, bottom: Cell, cuts: { xs: number[]; zs: number[] }, n = 48): Pt[] {
  const { map } = onto(top, bottom, cuts), laid = top.poly.map(map), out: Pt[] = [];
  const xs = bottom.poly.map(p => p[0]), zs = bottom.poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p: Pt = [x0 + ((i + 0.5) / n) * (x1 - x0), z0 + ((j + 0.5) / n) * (z1 - z0)];
    // (a hair inside the top part's edge still counts as covered: a match leaves nothing showing)
    if (inside(bottom.poly, p) && !inside(laid, p) && !near(laid, p, 0.02)) out.push(p);
  }
  return out;
}
/** a point within `r` of an outline's edge */
function near(poly: Pt[], p: Pt, r: number) {
  return poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
    const k = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)) : 0;
    return Math.hypot(a[0] + dx * k - p[0], a[1] + dz * k - p[1]) < r;
  });
}

/** The child's cuts that missed where they should go, in a row across jobs: from the second, "Show me" comes as
 *  soon as the next cut is asked for, so a thing that comes again until it is cut right cannot go round for ever
 *  with no help in sight. A cut where it should go, or Show me, starts the count again. Taps off the thing are
 *  counted in one job: the second brings Show me at once. */
export class Misses {
  private row = 0;
  private off = 0;
  /** a new cut is asked for: true when Show me should come at once */
  open() { this.off = 0; return this.row >= 2; }
  /** the cut went at `place`, and should have gone at `want` */
  cut(place: number, want: number) { this.row = place === want ? 0 : this.row + 1; }
  shown() { this.row = 0; }
  /** a tap off the thing: true on the second in one job */
  offThing() { return ++this.off === 2; }
}
