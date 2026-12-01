// Doubles Back's arithmetic: a double run backwards, the two wrong ideas, and what a number of candles means.
import { describe, it, expect } from 'vitest';
import { TRAYS, CLOTHED, TRAY, partner, total, gone, left, isDouble, pairs, odd, wholeForPart, sameAsGone, meaning, bare, missedOn, written, type Trays } from './dback';

const all = Object.entries(TRAYS) as [keyof typeof TRAYS, Trays][];
const doubles = all.filter(([, t]) => isDouble(t));

describe('a double run backwards', () => {
  it('leaves as many buns as went when the trays match, and the take-away is the double read the other way', () => {
    expect(doubles.map(([k]) => k)).toEqual(['demo', 'first', 'buddy', 'alone', 'more', 'nextDay']);
    for (const [k, t] of doubles) {
      expect(left(t), k).toBe(gone(t));
      expect(total(t) - gone(t), k).toBe(left(t));
      expect(odd(t), k).toEqual([]);
      expect(pairs(t), k).toBe(left(t));
    }
    expect(written(TRAYS.buddy)).toEqual({ sum: [7, 7, 14], take: [14, 7, 7] });
    expect(written(TRAYS.alone)).toEqual({ sum: [4, 4, 8], take: [8, 4, 4] });
  });
  it('has a partner in the same place on the other tray', () => {
    expect(partner(0)).toBe(TRAY);
    expect(partner(TRAY + 6)).toBe(6);
    for (let p = 0; p < 2 * TRAY; p++) expect(partner(partner(p))).toBe(p);
  });
  it("leaves one more than went on Sprout Bunny's trays, where one blue bun has no partner", () => {
    const t = TRAYS.pal;
    expect(isDouble(t)).toBe(false);
    expect([total(t), gone(t), left(t)]).toEqual([11, 5, 6]);
    expect(pairs(t)).toBe(5);
    expect(odd(t)).toEqual([5]);
    expect(odd([5, 6])).toEqual([TRAY + 5]);
  });
});

describe('the two wrong ideas', () => {
  it("the buddy's total is never what is left, and its candles with no bun are as many as the buns that went", () => {
    for (const [k, t] of all) {
      expect(wholeForPart(t), k).not.toBe(left(t));
      expect(meaning(wholeForPart(t), t), k).toEqual({ kind: 'over', loose: gone(t) });
    }
    expect(wholeForPart(TRAYS.buddy)).toBe(14);
    expect(wholeForPart(TRAYS.first)).toBe(12);
  });
  it("Sprout Bunny's idea is right for every double and one too few where the trays do not match", () => {
    for (const [k, t] of doubles) expect(meaning(sameAsGone(t), t), k).toEqual({ kind: 'right' });
    expect(sameAsGone(TRAYS.pal)).toBe(5);
    expect(meaning(sameAsGone(TRAYS.pal), TRAYS.pal)).toEqual({ kind: 'few', bare: 1 });
  });
  it('the two ideas and the right number all differ on the trays where a friend is wrong', () => {
    for (const t of [TRAYS.pal, TRAYS.buddy]) expect(new Set([left(t), wholeForPart(t), sameAsGone(t)]).size).toBeGreaterThanOrEqual(2);
    expect(new Set([left(TRAYS.pal), wholeForPart(TRAYS.pal), sameAsGone(TRAYS.pal)]).size).toBe(3);
  });
});

describe('a number tried as candles', () => {
  it('says right, too few or too many for any number, zero and a silly one too', () => {
    expect(meaning(6, TRAYS.first)).toEqual({ kind: 'right' });
    expect(meaning(4, TRAYS.first)).toEqual({ kind: 'few', bare: 2 });
    expect(meaning(0, TRAYS.first)).toEqual({ kind: 'few', bare: 6 });
    expect(meaning(8, TRAYS.alone)).toEqual({ kind: 'over', loose: 4 });
    expect(meaning(9999, TRAYS.first)).toEqual({ kind: 'over', loose: 9993 });
  });
  it("puts Sprout Bunny's candles on from the last place, so the bun left bare is not the bun with no partner", () => {
    const t = TRAYS.pal, n = sameAsGone(t);
    expect(bare(n, t, 'last')).toEqual([0]);
    expect(odd(t)).not.toContain(bare(n, t, 'last')[0]);
    // (from the first place on, the bare bun would be the very bun the child is then asked to find)
    expect(bare(n, t, 'first')).toEqual(odd(t));
  });
  it('leaves no bun bare when the candles are enough, and every bun when there are none', () => {
    expect(bare(6, TRAYS.first)).toEqual([]);
    expect(bare(14, TRAYS.buddy)).toEqual([]);
    expect(bare(0, TRAYS.alone)).toEqual([0, 1, 2, 3]);
    expect(bare(4, TRAYS.first)).toEqual([4, 5]);
  });
});

describe('the trays of the lesson', () => {
  it('starts every tray from a different number, so no answer is one heard on another tray', () => {
    expect(new Set(all.map(([, t]) => total(t))).size).toBe(all.length);
    expect(TRAYS.nextDay).toEqual([8, 8]);
    expect(written(TRAYS.nextDay)).toEqual({ sum: [8, 8, 16], take: [16, 8, 8] });
  });
  it('hides the buns that stay on every tray but the demo and the one more', () => {
    expect([...CLOTHED].sort()).toEqual(['alone', 'buddy', 'first', 'nextDay', 'pal']);
    for (const k of ['demo', 'more'] as const) expect(CLOTHED, k).not.toContain(k);
  });
  it('uses on the first day only doubles the lesson before put on the table, the next day a new one, and trays that fit', () => {
    for (const [k, t] of all) {
      expect(pairs(t), k).toBeGreaterThanOrEqual(3);
      expect(pairs(t), k).toBeLessThanOrEqual(k === 'nextDay' ? 8 : 7);
      expect(Math.max(...t), k).toBeLessThanOrEqual(TRAY);
    }
  });
});

describe('a wrong tap when the bun with no partner is asked for', () => {
  it('tells a pink bun, the bun that had no candle, and another blue bun apart', () => {
    const t = TRAYS.pal;
    expect(bare(5, t, 'last')).toEqual([0]);
    expect(missedOn(0, t, 5)).toBe('bare');
    for (let p = 1; p < 5; p++) expect(missedOn(p, t, 5), String(p)).toBe('blue');
    for (let p = TRAY; p < TRAY + 5; p++) expect(missedOn(p, t, 5), String(p)).toBe('pink');
    // the bun asked for is never the one that had no candle
    expect(odd(t)).toEqual([5]);
    expect(missedOn(odd(t)[0], t, 5)).toBe('blue');
  });
});
