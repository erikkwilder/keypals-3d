import { describe, expect, it } from 'vitest';
import { TRAYS, countBack, left, meaning, onCount, onIdea, slipCount, slipIdea, type Tray } from './back';

const all = Object.values(TRAYS) as Tray[];

describe('Count Back in numbers', () => {
  it('counting back says one number for each bun that goes, and ends on how many are left', () => {
    expect(countBack(9, 2)).toEqual([8, 7]);
    expect(countBack(7, 2)).toEqual([6, 5]);
    expect(countBack(10, 3)).toEqual([9, 8, 7]);
    for (const t of all) {
      const said = countBack(t[0], t[1]);
      expect(said.length).toBe(t[1]);
      expect(said[said.length - 1]).toBe(left(t));
    }
  });

  it('each number said is how many are left once that bun has gone', () => {
    for (const [start, away] of all) countBack(start, away).forEach((n, i) => expect(n).toBe(left([start, i + 1])));
  });

  it('when one bun goes one number is said, and when no bun goes no number is said and nothing changes', () => {
    for (let n = 1; n <= 10; n++) expect(countBack(n, 1)).toEqual([n - 1]);
    expect(countBack(...TRAYS.one)).toEqual([5]);
    // (the lesson says this of the 7 buns left on the first tray, and writes no sum for it)
    expect(countBack(left(TRAYS.first), 0)).toEqual([]);
    expect(left([left(TRAYS.first), 0])).toBe(7);
  });

  it("the buddy's slip says the number you have first and ends one too many", () => {
    expect(slipCount(9, 3)).toEqual([9, 8, 7]);
    expect(slipCount(9, 2)).toEqual([9, 8]);
    expect(slipCount(...TRAYS.buddy)).toEqual([6, 5, 4]);
    expect(slipIdea(TRAYS.buddy)).toBe(4);
    expect(slipIdea(TRAYS.first)).toBe(8);
    for (const t of all) {
      expect(slipCount(t[0], t[1])[0]).toBe(t[0]);
      expect(slipIdea(t)).toBe(left(t) + 1);
      // (every number of the slip is one too big, so only the first bun is where it first went wrong)
      slipCount(t[0], t[1]).forEach((n, i) => expect(n).toBe(countBack(t[0], t[1])[i] + 1));
    }
  });

  it("Sprout Bunny's counting on goes the wrong way: more than there were, on the child's first tray again", () => {
    expect(onCount(...TRAYS.first)).toEqual([10, 11]);
    expect(onIdea(TRAYS.first)).toBe(11);
    // (11 strawberries for the 7 buns that are left: 4 find no bun)
    expect(meaning(onIdea(TRAYS.first), left(TRAYS.first))).toEqual({ kind: 'over', loose: 4 });
    for (const t of all) {
      expect(onIdea(t)).toBeGreaterThan(t[0]);
      expect(left(t)).toBeLessThan(t[0]);
    }
    // (11 is no tray's right number and no tray's slip, so it cannot be taken for either)
    for (const t of all) expect([left(t), slipIdea(t)]).not.toContain(onIdea(TRAYS.first));
  });

  it('the trays differ, fit one tray of ten, and take away 1 to 3', () => {
    expect(new Set(all.map(t => t.join('-'))).size).toBe(all.length);
    for (const [start, away] of all) {
      expect(start).toBeLessThanOrEqual(10);
      expect(away).toBeGreaterThanOrEqual(1);
      expect(away).toBeLessThanOrEqual(3);
      expect(start - away).toBeGreaterThan(0);
    }
    // (only the extra tray takes away 1)
    expect(all.filter(t => t[1] === 1)).toEqual([TRAYS.one]);
  });

  it("the buddy's wrong number is not the right number of the tray just before, nor of any tray", () => {
    expect(slipIdea(TRAYS.buddy)).not.toBe(left(TRAYS.first));
    for (const t of all) expect(slipIdea(TRAYS.buddy)).not.toBe(left(t));
    // (and the buddy's tray's right number is no tray's slip)
    for (const t of all) expect(left(TRAYS.buddy)).not.toBe(slipIdea(t));
  });

  it('no wrong idea gives the right number on any tray, and the two ideas never agree', () => {
    for (const t of all) {
      expect(slipIdea(t)).not.toBe(left(t));
      expect(onIdea(t)).not.toBe(left(t));
      expect(onIdea(t)).not.toBe(slipIdea(t));
    }
  });

  it('any number of strawberries is too few, too many or just enough for the buns that are left', () => {
    const buns = left(TRAYS.first);
    expect(meaning(7, buns)).toEqual({ kind: 'right' });
    expect(meaning(8, buns)).toEqual({ kind: 'over', loose: 1 });
    expect(meaning(5, buns)).toEqual({ kind: 'few', bare: 2 });
    expect(meaning(0, buns)).toEqual({ kind: 'few', bare: 7 });
    expect(meaning(9999, buns)).toEqual({ kind: 'over', loose: 9992 });
  });
});
