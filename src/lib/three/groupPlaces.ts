// Equal groups in rows (groupKit.ts), with no pictures in it: where a number of things goes when it is put out on
// the groups, what moves when that number changes, the count as each group is filled, and the columns a group's
// places make across every row. The group's size and the number of groups are always given: nothing here is
// only for twos.

/** Where one thing goes: a place of a row (`place` 0 at the left), or the `over`th thing with no row, in front */
export type Spot = { row: number; place: number } | { over: number };
/** the `i`th thing put out lands here: row by row from the top, each row's places from the left, then in front */
export const spotOf = (i: number, groups: number, size: number): Spot =>
  i < groups * size ? { row: Math.floor(i / size), place: i % size } : { over: i - groups * size };
export const keyOf = (s: Spot) => ('over' in s ? `f${s.over}` : `r${s.row}p${s.place}`);
/** the order a key's thing lands in (the same order as `spotOf`) */
export const orderOf = (key: string, groups: number, size: number) => {
  const f = /^f(\d+)$/.exec(key), r = /^r(\d+)p(\d+)$/.exec(key);
  return f ? groups * size + Number(f[1]) : r ? Number(r[1]) * size + Number(r[2]) : Infinity;
};

/** What a number of things looks like on the rows: how many on each row (a short row, or rows with none, when there
 *  are too few), how many have no row, how many of those stand in front (at most `most`), and whether the rest
 *  must be said in words. Zero, a fraction or a negative number put nothing out. */
export function landing(n: number, groups: number, size: number, most: number) {
  const k = Math.max(0, Math.floor(n)), on = Math.min(k, groups * size), extra = k - on;
  const rows = Array.from({ length: groups }, (_, r) => Math.max(0, Math.min(size, on - r * size)));
  return { rows, extra, inFront: Math.min(extra, most), many: extra > most };
}
/** the spots that can be seen for a number of things */
export function seen(n: number, groups: number, size: number, most: number): Spot[] {
  const l = landing(n, groups, size, most), on = l.rows.reduce((a, b) => a + b, 0);
  return Array.from({ length: on + l.inFront }, (_, i) => spotOf(i, groups, size));
}
/** From the things on (their keys) to a number of them: only the difference moves. `back` go back, those in front
 *  first and then from the bottom row up; `out` come out and land in order after those that stay. */
export function change(on: readonly string[], n: number, groups: number, size: number, most: number) {
  const want = seen(n, groups, size, most).map(keyOf), keep = new Set(want), has = new Set(on);
  const back = on.filter(k => !keep.has(k)).sort((a, b) => orderOf(b, groups, size) - orderOf(a, groups, size));
  return { back, out: want.filter(k => !has.has(k)) };
}

/** the count when `done` groups have been filled one at a time: the next number of a count by the group's size */
export const runningCount = (done: number, size: number) => done * size;
/** the columns a group's places make across all the rows: place k of every row, so `groups` in each */
export const columns = (groups: number, size: number) => Array.from({ length: size }, (_, place) => Array.from({ length: groups }, (_, row) => keyOf({ row, place })));

/** Wrong taps in one job of the child's hands: true on the second, when "Show me" comes without its wait. */
export class Misses {
  private n = 0;
  miss() { return ++this.n === 2; }
  reset() { this.n = 0; }
}
