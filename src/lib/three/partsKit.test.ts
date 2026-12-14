// Equal Parts' table without a screen: the parts the knife makes are the sizes the lesson's arithmetic says,
// a part put on top of another matches only when they are the same size, a tap lands in the place it should,
// and "Show me" comes at once after two missed cuts. (The pictures are checked by playing the lesson, by eye.)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Misses, area, cells, cutsOf, onto, placeAt, shows, type Shape } from './partsShape';
import { PLACES, parts } from '../math/beats/halves';

const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
const sizes = (shape: Shape, downs: number[], sides: number[]) => cells(shape, downs, sides).map(c => c.size);

describe('the parts the knife makes', () => {
  it('are the sizes the lesson works with, at every place, both ways, on both things', () => {
    for (const shape of ['rect', 'circle'] as const) for (const p of PLACES) {
      sizes(shape, [p], []).forEach((s, i) => expect(s).toBeCloseTo(parts(shape, { down: p })[i], 2));
      sizes(shape, [], [p]).forEach((s, i) => expect(s).toBeCloseTo(parts(shape, { side: p })[i], 2));
      for (const q of PLACES) sizes(shape, [p], [q]).forEach((s, i) => expect(s).toBeCloseTo(parts(shape, { down: p, side: q })[i], 2));
    }
  });
  it('come in the order the lesson names them: left, right; far left, far right, near left, near right', () => {
    const four = cells('circle', [3], [3]);
    expect(four.map(c => [c.col, c.row])).toEqual([[0, 0], [1, 0], [0, 1], [1, 1]]);
    expect(four[0].c[0]).toBeLessThan(0); expect(four[0].c[1]).toBeLessThan(0);
    expect(four[3].c[0]).toBeGreaterThan(0); expect(four[3].c[1]).toBeGreaterThan(0);
  });
  it('can be any number, the same size or not: thirds of a sandwich, or 2 parts and 1', () => {
    for (const s of sizes('rect', [2, 4], [])) expect(s).toBeCloseTo(1 / 3, 6);
    expect(sizes('rect', [2], [])).toEqual([expect.closeTo(1 / 3, 6), expect.closeTo(2 / 3, 6)]);
    expect(sizes('rect', [3, 3], [])).toHaveLength(2);
    expect(sizes('circle', [], [])).toEqual([expect.closeTo(1, 6)]);
  });
});

describe('one part put on top of another', () => {
  const fit = (shape: Shape, downs: number[], sides: number[]) => {
    const cs = cells(shape, downs, sides), cuts = cutsOf(shape, downs, sides), order = cs.map((_, i) => i).sort((a, b) => cs[b].size - cs[a].size);
    return { cs, cuts, bottom: cs[order[0]], top: cs[order.at(-1)!] };
  };
  it('halves match with nothing showing, on a sandwich and on a pancake', () => {
    for (const shape of ['rect', 'circle'] as const) { const f = fit(shape, [3], []); expect(shows(f.top, f.bottom, f.cuts)).toEqual([]); }
  });
  it('quarters match whichever is on top', () => {
    for (const shape of ['rect', 'circle'] as const) {
      const cs = cells(shape, [3], [3]), cuts = cutsOf(shape, [3], [3]);
      for (const a of cs) for (const b of cs) expect(shows(a, b, cuts)).toEqual([]);
    }
  });
  it('the buddy\'s 2 parts do not: the bigger sticks out by about the smaller\'s size again', () => {
    const f = fit('rect', [2], []), out = shows(f.top, f.bottom, f.cuts, 60);
    expect(out.length).toBeGreaterThan(0);
    // (each point stands for a 60th of the bottom part's width and depth)
    const bw = 4 / 3, bd = 4 / 3, shown = (out.length / 3600) * bw * bd, whole = area(cells('rect', [], [])[0].poly);
    expect(shown / whole).toBeCloseTo(1 / 3, 1);
  });
  it('a pancake cut off the middle, either way, sticks out too; so do quarters with one cut off the middle', () => {
    for (const p of [1, 2, 4, 5]) {
      const a = fit('circle', [p], []), b = fit('circle', [], [p]), c = fit('circle', [3], [p]), d = fit('rect', [p], [3]);
      for (const f of [a, b, c, d]) expect(shows(f.top, f.bottom, f.cuts).length).toBeGreaterThan(0);
    }
  });
  it('the smaller part is turned so its straight edges lie along the bigger one\'s, and lies inside it', () => {
    const f = fit('circle', [2], []), o = onto(f.top, f.bottom, f.cuts);
    expect(o.m).toEqual([-1, 1]);
    expect(o.at[0]).toBeGreaterThan(f.cuts.xs[0]);
  });
  it('a quarter laid on one half covers one of its two quarters, and the other shows', () => {
    const cs = cells('circle', [3], [3]), cuts = cutsOf('circle', [3], [3]), o = onto(cs[0], cs[1], cuts);
    expect(o.m).toEqual([-1, 1]);
    expect(o.at[0]).toBeCloseTo(cs[1].c[0], 6); expect(o.at[1]).toBeCloseTo(cs[1].c[1], 6);
    expect(shows(cs[0], cs[1], cuts)).toEqual([]);
  });
});

describe('the child\'s tap', () => {
  it('goes to one of 5 bands of the same width, the middle one a fifth of the thing wide', () => {
    expect([-1, -0.61, -0.59, -0.21, -0.19, 0, 0.19, 0.21, 0.59, 0.61, 1].map(u => placeAt(u))).toEqual([1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5]);
  });
  it('for a side to side cut, takes the middle third as the middle, so the place is wide enough for a finger on a phone', () => {
    expect([-1, -0.61, -0.4, -0.32, 0, 0.32, 0.4, 0.61, 1].map(u => placeAt(u, true))).toEqual([1, 1, 2, 3, 3, 3, 4, 5, 5]);
  });
  it('brings Show me at once after two missed cuts in a row, and after the second tap off the thing in one job', () => {
    const m = new Misses();
    expect(m.open()).toBe(false); m.cut(2, 3);
    expect(m.open()).toBe(false); m.cut(4, 3);
    expect(m.open()).toBe(true); m.cut(1, 3);
    expect(m.open()).toBe(true); m.shown();
    expect(m.open()).toBe(false); m.cut(3, 3);
    expect(m.open()).toBe(false); m.cut(5, 3);
    expect(m.open()).toBe(false);
    expect(m.offThing()).toBe(false); expect(m.offThing()).toBe(true); expect(m.offThing()).toBe(false);
    m.open(); expect(m.offThing()).toBe(false);
  });
});

describe('the kit itself', () => {
  const kit = src('./partsKit.ts');
  it('waits on the scene\'s clock, never a timer, and adds no lights mid-game', () => {
    expect(kit).not.toMatch(/setTimeout|setInterval/);
    expect(kit).not.toMatch(/new THREE\.\w*Light/);
  });
  it('never points at where to cut, and names no lesson\'s lines', () => {
    expect(kit).toMatch(/handPoint\(\) \{ return null; \}/);
    expect(kit).not.toMatch(/ep\.\w+\./);
  });
  it('leaves Fair Shares\' kit as it was: it copies from it and imports nothing of it', () => {
    expect(kit).not.toMatch(/from '\.\/shareKit'/);
  });
});
