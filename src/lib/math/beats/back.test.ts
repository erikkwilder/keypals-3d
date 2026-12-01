import { describe, expect, it } from 'vitest';
import { TRAYS, countBack, left, meaning, slipCount, slipIdea, zeroIdea, type Tray } from './back';

const all = Object.values(TRAYS) as Tray[];

describe('Count Back in numbers', () => {
  it('counting back says one number for each bun that goes, and ends on how many are left', () => {
    expect(countBack(9, 2)).toEqual([8, 7]);
    expect(countBack(7, 2)).toEqual([6, 5]);
    expect(countBack(10, 3)).toEqual([9, 8, 7]);
    for (const t of all) {
      const said = countBack(t[0], t[1]);
      expect(said.length).toBe(t[1]);
      expect(said.length ? said[said.length - 1] : t[0]).toBe(left(t));
    }
  });

  it('taking away 1 is the number just before, and taking away 0 says no number', () => {
    for (let n = 1; n <= 10; n++) expect(countBack(n, 1)).toEqual([n - 1]);
    expect(countBack(5, 0)).toEqual([]);
    expect(left([5, 0])).toBe(5);
  });

  it("the buddy's slip says the start number first and ends one too many", () => {
    expect(slipCount(9, 3)).toEqual([9, 8, 7]);
    expect(slipIdea(TRAYS.buddy)).toBe(7);
    expect(slipIdea(TRAYS.first)).toBe(8);
    for (const t of all) if (t[1] > 0) {
      expect(slipCount(t[0], t[1])[0]).toBe(t[0]);
      expect(slipIdea(t)).toBe(left(t) + 1);
    }
  });

  it("the Glimmer's idea is wrong only where nothing goes", () => {
    expect(zeroIdea(TRAYS.pal)).toBe(0);
    expect(zeroIdea(TRAYS.pal)).not.toBe(left(TRAYS.pal));
    for (const t of all) if (t[1] > 0) expect(zeroIdea(t)).toBe(left(t));
  });

  it('the trays differ, fit one tray of ten, and take away 0 to 3', () => {
    expect(new Set(all.map(t => t.join('-'))).size).toBe(all.length);
    for (const [start, away] of all) {
      expect(start).toBeGreaterThanOrEqual(1);
      expect(start).toBeLessThanOrEqual(10);
      expect(away).toBeGreaterThanOrEqual(0);
      expect(away).toBeLessThanOrEqual(3);
      expect(start - away).toBeGreaterThan(0);
    }
    // (only the Glimmer's tray takes away nothing)
    expect(all.filter(t => t[1] === 0)).toEqual([TRAYS.pal]);
  });

  it('no wrong idea gives the right number on its own tray, and the two ideas never agree there', () => {
    expect(slipIdea(TRAYS.buddy)).not.toBe(left(TRAYS.buddy));
    expect(slipIdea(TRAYS.first)).not.toBe(left(TRAYS.first));
    expect(zeroIdea(TRAYS.pal)).not.toBe(slipIdea(TRAYS.pal));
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
