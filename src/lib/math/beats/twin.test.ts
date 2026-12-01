// Doubles and near doubles: the arithmetic the trays act out, and the two wrong ideas.
import { describe, it, expect } from 'vitest';
import { TRAY, TRAYS, bigDouble, chipped, countOn, double, doubleOf, forgotOne, isDouble, isNear, meaning, odd, pairs, partner, toMatch, total, worked, type Trays } from './twin';

const ALL: [string, Trays][] = Object.entries(TRAYS);

describe('a double and a near double', () => {
  it('a double is the same number two times, and a near double is the double and one more', () => {
    expect(isDouble([6, 6])).toBe(true);
    expect(isNear([6, 6])).toBe(false);
    expect(isNear([6, 7])).toBe(true);
    expect(pairs([6, 7])).toBe(6);
    expect(doubleOf([6, 7])).toEqual([6, 6]);
    expect(double([6, 7])).toBe(12);
    expect(worked([6, 7])).toEqual([12, 1, 13]);
    expect(worked([7, 8])).toEqual([14, 1, 15]);
    expect(worked([4, 4])).toEqual([8, 0, 8]);
  });
  it('the bun with no partner is the last one on the bigger tray', () => {
    expect(odd([6, 6])).toEqual([]);
    expect(odd([6, 7])).toEqual([TRAY + 6]);
    expect(odd([7, 6])).toEqual([6]);
    expect(partner(3)).toBe(13);
    expect(partner(13)).toBe(3);
  });
  it('counting on over the second tray of a double ends on the double', () => {
    expect(countOn(4, 4)).toEqual([5, 6, 7, 8]);
    expect(countOn(6, 6)).toEqual([7, 8, 9, 10, 11, 12]);
    for (const [, t] of ALL) expect(countOn(pairs(t), pairs(t)).at(-1)).toBe(double(t));
  });
  it('the places to tap so that every blue bun has a pink partner', () => {
    expect(toMatch([4, 0])).toEqual([10, 11, 12, 13]);
    expect(toMatch([4, 2])).toEqual([12, 13]);
    expect(toMatch([4, 4])).toEqual([]);
    expect(toMatch([4, 5])).toEqual([]);
  });
});

describe('the two wrong ideas', () => {
  it('the buddy forgets the one more, and Sprout Bunny doubles the bigger number and still adds one', () => {
    expect(forgotOne([7, 8])).toBe(14);
    expect(bigDouble([6, 7])).toBe(15);
    expect(bigDouble([5, 6])).toBe(13);
  });
  it('on every tray of the lesson neither idea is right, and the two give different numbers', () => {
    for (const [name, t] of ALL) {
      expect(forgotOne(t), name).toBe(total(t) - 1);
      expect(bigDouble(t), name).toBe(total(t) + 2);
      expect(new Set([total(t), forgotOne(t), bigDouble(t)]).size, name).toBe(3);
    }
  });
  it("the buddy's chips leave bare the one bun with no partner, and Sprout Bunny's leave two chips over", () => {
    for (const [name, t] of ALL) {
      expect(chipped(forgotOne(t), t), name).toEqual({ bare: odd(t), left: 0 });
      expect(chipped(bigDouble(t), t), name).toEqual({ bare: [], left: 2 });
    }
  });
});

describe('a number of chips tried on the buns', () => {
  it('one each, buns with none, or chips left over', () => {
    expect(meaning(13, 13)).toEqual({ kind: 'right' });
    expect(meaning(12, 13)).toEqual({ kind: 'few', bare: 1 });
    expect(meaning(0, 13)).toEqual({ kind: 'few', bare: 13 });
    expect(meaning(15, 13)).toEqual({ kind: 'over', left: 2 });
    expect(chipped(13, [6, 7])).toEqual({ bare: [], left: 0 });
    expect(chipped(0, [3, 4]).bare).toHaveLength(7);
    expect(chipped(9999, [3, 4])).toEqual({ bare: [], left: 9992 });
  });
});

describe("the lesson's trays", () => {
  it('each is a near double that fits its trays, with the one more among the pink buns, and no two of the first day are the same', () => {
    for (const [name, [a, b]] of ALL) {
      expect(isNear([a, b]), name).toBe(true);
      expect(b, name).toBe(a + 1);
      expect(b, name).toBeLessThanOrEqual(TRAY);
    }
    // (the next day's trays are the demo's own, on purpose: what was shown once is now the child's to work out,
    // with a double in reach)
    const day1 = ALL.filter(([name]) => name !== 'nextDay');
    expect(new Set(day1.map(([, t]) => total(t))).size).toBe(day1.length);
    expect(TRAYS.nextDay).toEqual(TRAYS.demo);
  });
  it("Sprout Bunny's double on its own tray is one the child has already seen: the first trays' 6 and 6", () => {
    expect(bigDouble(TRAYS.pal) - 1).toBe(double(TRAYS.first));
  });
});
