// The rows of equal groups (groupKit.ts, groupPlaces.ts): a number of things tried on the rows shows too few as a
// short row or bare rows and too many as things in front; filling the rows one at a time counts by the group's
// size; a group's places make columns of equal size; and a second wrong tap brings Show me.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Misses, change, columns, keyOf, landing, runningCount, seen } from './groupPlaces';

describe('a number of things tried on equal groups', () => {
  it('too few: a row is short, and the rows after it are bare', () => {
    expect(landing(13, 7, 2, 10)).toEqual({ rows: [2, 2, 2, 2, 2, 2, 1], extra: 0, inFront: 0, many: false });
    expect(landing(10, 8, 2, 10).rows).toEqual([2, 2, 2, 2, 2, 0, 0, 0]);
  });
  it('just enough: every row full, nothing in front', () => {
    expect(landing(14, 7, 2, 10)).toEqual({ rows: Array(7).fill(2), extra: 0, inFront: 0, many: false });
  });
  it('too many: every row full and the rest in front', () => {
    expect(landing(16, 7, 2, 10)).toEqual({ rows: Array(7).fill(2), extra: 2, inFront: 2, many: false });
    expect(seen(16, 7, 2, 10).slice(-2)).toEqual([{ over: 0 }, { over: 1 }]);
  });
  it('zero puts nothing out, and nor does a number below it', () => {
    expect(landing(0, 7, 2, 10)).toEqual({ rows: Array(7).fill(0), extra: 0, inFront: 0, many: false });
    expect(seen(0, 7, 2, 10)).toEqual([]);
    expect(seen(-3, 7, 2, 10)).toEqual([]);
  });
  it('a silly number stands at most 10 in front and says the rest in words', () => {
    expect(landing(9999, 7, 2, 10)).toEqual({ rows: Array(7).fill(2), extra: 9985, inFront: 10, many: true });
    expect(seen(9999, 7, 2, 10)).toHaveLength(24);
  });
  it('is not only for twos: 3 rows of 4, and rows of one', () => {
    expect(landing(10, 3, 4, 10).rows).toEqual([4, 4, 2]);
    expect(landing(9, 7, 1, 10)).toEqual({ rows: Array(7).fill(1), extra: 2, inFront: 2, many: false });
  });
});

describe('changing the number on the rows', () => {
  const on = (n: number, g: number) => seen(n, g, 2, 10).map(keyOf);
  it('more: only the rest come out, landing after those that stay', () => {
    expect(change(on(18, 10), 22, 10, 2, 10)).toEqual({ back: [], out: ['r9p0', 'r9p1', 'f0', 'f1'] });
  });
  it('fewer: those in front go back first, then from the bottom row up', () => {
    expect(change(on(16, 7), 11, 7, 2, 10)).toEqual({ back: ['f1', 'f0', 'r6p1', 'r6p0', 'r5p1'], out: [] });
    expect(change(on(18, 10), 12, 10, 2, 10).back).toHaveLength(6);
  });
  it('the same number moves nothing, and none at all takes every one back', () => {
    expect(change(on(14, 7), 14, 7, 2, 10)).toEqual({ back: [], out: [] });
    expect(change(on(14, 7), 0, 7, 2, 10).back).toHaveLength(14);
  });
});

describe('the count and the columns', () => {
  it('counts by the group\'s size as each group is filled: 2, 4 ... 14, and 3, 6, 9', () => {
    expect(Array.from({ length: 7 }, (_, k) => runningCount(k + 1, 2))).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect([1, 2, 3].map(k => runningCount(k, 3))).toEqual([3, 6, 9]);
  });
  it('the front places and the back places are two equal halves of the whole', () => {
    const [front, back] = columns(7, 2);
    expect(front).toHaveLength(7); expect(back).toHaveLength(7);
    expect(new Set([...front, ...back])).toEqual(new Set(on14()));
  });
  const on14 = () => seen(14, 7, 2, 10).map(keyOf);
});

describe('the child\'s hands', () => {
  it('Show me comes on its own at the second wrong tap of a job', () => {
    const m = new Misses();
    expect(m.miss()).toBe(false); expect(m.miss()).toBe(true); expect(m.miss()).toBe(false);
    m.reset(); expect(m.miss()).toBe(false);
  });
  it('every wait in the kit is on the scene\'s clock', () => {
    expect(readFileSync(new URL('./groupKit.ts', import.meta.url), 'utf8')).not.toMatch(/setTimeout|setInterval/);
  });
});
