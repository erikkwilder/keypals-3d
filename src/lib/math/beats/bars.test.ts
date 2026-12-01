import { describe, it, expect } from 'vitest';
import { DEMO, MAIN, SOLO, NEXT_DAY, PLACES, countedFrom, fewer, fromEnd, howMany, lit, meaning, more, pairedLit, shownWhole, stickOut, wholeBar, type Graph } from './bars';

const ALL: Graph[] = [DEMO, MAIN, SOLO, NEXT_DAY];
const short = (g: Graph) => Math.min(g.blue, g.pink);

describe('Build a Bar Graph, in numbers', () => {
  it('how many more is the cubes that stick out past the shorter bar', () => {
    expect(howMany(MAIN)).toBe(3);
    expect(stickOut(MAIN)).toEqual([3, 4, 5]);
    expect(more(MAIN)).toBe('pink');
    expect([DEMO, SOLO, NEXT_DAY].map(more)).toEqual(['blue', 'blue', 'blue']);
    expect(ALL.map(howMany)).toEqual([2, 3, 2, 4]);
  });

  it('the team said to have fewer is the other one, short by the same cubes: blue on the first day, pink after', () => {
    expect(fewer(MAIN)).toBe('blue');
    expect([DEMO, SOLO, NEXT_DAY].map(fewer)).toEqual(['pink', 'pink', 'pink']);
    expect(fewer({ blue: 3, pink: 3 })).toBeNull();
  });

  it('every bar fits its places, and so do both bars once the shorter one is made as long', () => {
    for (const g of ALL) expect(Math.max(g.blue, g.pink)).toBeLessThanOrEqual(PLACES);
    for (const g of ALL) expect(short(g)).toBeGreaterThan(0);
  });

  it('no answer is right by accident: the right number is never the whole longer bar or the shorter bar', () => {
    for (const g of ALL) {
      expect(howMany(g)).not.toBe(wholeBar(g));
      expect(howMany(g)).not.toBe(short(g));
    }
  });

  it("on the child's own bars the two wrong ideas give two different numbers, and neither is right", () => {
    const ideas = [howMany(MAIN), wholeBar(MAIN), fromEnd(MAIN), short(MAIN)];
    expect(ideas).toEqual([3, 5, 4, 2]);
    expect(new Set(ideas).size).toBe(4);
    expect(countedFrom(MAIN)).toEqual([2, 3, 4, 5]);
  });

  it("each friend's idea, lit on the bars, leaves lit cubes with a partner for the child to find", () => {
    // the buddy's 5: the whole pink bar, two of its cubes across from blue ones
    expect(meaning(wholeBar(MAIN), MAIN)).toEqual({ kind: 'over', paired: 2 });
    expect(pairedLit(wholeBar(MAIN), MAIN)).toEqual([1, 2]);
    // the Glimmer's 4: one lit cube with a partner, at 2, where the blue bar ends
    expect(meaning(fromEnd(MAIN), MAIN)).toEqual({ kind: 'over', paired: 1 });
    expect(pairedLit(fromEnd(MAIN), MAIN)).toEqual([2]);
    // the Glimmer's count word one falls on the number where the blue bar ends, under a cube with a partner
    expect(countedFrom(MAIN)[0]).toBe(short(MAIN));
  });

  it("the cube shown to a child who misses the buddy's is not the one the Glimmer's question asks for", () => {
    expect(shownWhole(MAIN)).toBe(1);
    expect(pairedLit(fromEnd(MAIN), MAIN)).not.toContain(shownWhole(MAIN));
  });

  it('any number a child types is acted out: zero, too few, too many, more than the whole bar', () => {
    expect(meaning(3, MAIN)).toEqual({ kind: 'right' });
    expect(meaning(0, MAIN)).toEqual({ kind: 'zero' });
    expect(meaning(1, MAIN)).toEqual({ kind: 'few', unlit: 2 });
    expect(meaning(2, MAIN)).toEqual({ kind: 'few', unlit: 1 });
    expect(meaning(7, MAIN)).toEqual({ kind: 'beyond', paired: 2, missing: 2 });
    expect(meaning(9999, MAIN)).toEqual({ kind: 'beyond', paired: 2, missing: 9994 });
    expect(lit(0, MAIN)).toEqual([]);
    expect(lit(2, MAIN)).toEqual([4, 5]);
    expect(lit(9999, MAIN)).toEqual([1, 2, 3, 4, 5]);
    expect(meaning(5, NEXT_DAY)).toEqual({ kind: 'over', paired: 1 });
    expect(meaning(1, SOLO)).toEqual({ kind: 'few', unlit: 1 });
  });

  it('the right number lit leaves the unlit part of the longer bar exactly as long as the shorter bar', () => {
    for (const g of ALL) {
      const unlit = Math.max(g.blue, g.pink) - lit(howMany(g), g).length;
      expect(unlit).toBe(short(g));
      expect(pairedLit(howMany(g), g)).toEqual([]);
    }
  });
});
