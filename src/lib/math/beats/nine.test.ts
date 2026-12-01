// The arithmetic of Plus 10 and Plus 9: the move keeps every bun, the two wrong ideas stand one each side of
// the right number, and each is seen on the trays when its candles are tried.
import { describe, it, expect } from 'vitest';
import { TEN, LANDS, TRAYS, total, gap, oneFills, moved, rest, teen, worked, placesAfter, countedTwice, leftOut, meaning, candled, type Trays } from './nine';

const ALL = Object.entries(TRAYS) as [string, Trays][];

describe('the trays of Plus 10 and Plus 9', () => {
  it('every first tray has 9 blue buns and one empty place, and there is a pink bun to move over', () => {
    for (const [name, t] of ALL) {
      expect(t[0], name).toBe(9);
      expect(gap(t), name).toBe(1);
      expect(oneFills(t), name).toBe(true);
    }
    expect(oneFills([8, 5])).toBe(false);
    expect(oneFills([9, 0])).toBe(false);
  });

  it('moving one bun over fills the first tray and keeps every bun', () => {
    for (const [name, t] of ALL) {
      const [first, second] = moved(t);
      expect(first, name).toBe(TEN);
      expect(second, name).toBe(t[1] - 1);
      expect(first + second, name).toBe(total(t));
      expect(worked(t), name).toEqual([TEN, rest(t), total(t)]);
      expect(teen(rest(t)), name).toBe(total(t));
    }
    expect(worked(TRAYS.first)).toEqual([10, 4, 14]);
  });

  it('every answer of the lesson is a teen number, and no two trays have the same one', () => {
    const answers = ALL.map(([, t]) => total(t));
    for (const n of answers) { expect(n).toBeGreaterThan(TEN); expect(n).toBeLessThan(20); }
    expect(new Set(answers).size).toBe(answers.length);
    expect(answers).toEqual([16, 14, 17, 12, 13, 15]);
  });

  it('after the move the buns are in the full tray and the first places of the other, and the moved bun is in the first tray', () => {
    expect(placesAfter(TRAYS.pal)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const [name, t] of ALL) {
      expect(placesAfter(t).length, name).toBe(total(t));
      expect(placesAfter(t), name).toContain(LANDS);
    }
    expect(LANDS).toBeLessThan(TEN);
  });
});

describe('the two wrong ideas', () => {
  it('the buddy counts the moved bun twice and the Glimmer leaves it out: one more and one fewer than there are', () => {
    for (const [name, t] of ALL) {
      expect(countedTwice(t), name).toBe(total(t) + 1);
      expect(leftOut(t), name).toBe(total(t) - 1);
      expect(countedTwice(t), name).not.toBe(leftOut(t));
    }
    expect(countedTwice(TRAYS.first)).toBe(15);
    expect(leftOut(TRAYS.first)).toBe(13);
    expect(countedTwice(TRAYS.buddy)).toBe(18);
    expect(leftOut(TRAYS.pal)).toBe(11);
  });

  it("a friend's number is never the right answer of another tray of the lesson", () => {
    const answers = ALL.map(([, t]) => total(t));
    expect(answers).not.toContain(countedTwice(TRAYS.buddy));
    expect(answers).not.toContain(leftOut(TRAYS.pal));
  });

  it("the buddy's candles leave one candle with no bun, and the Glimmer's leave one bun bare", () => {
    expect(candled(countedTwice(TRAYS.buddy), TRAYS.buddy)).toEqual({ bare: [], spare: 1 });
    // candles go on in place order, so the bare bun is the last one on the second tray
    expect(candled(leftOut(TRAYS.pal), TRAYS.pal)).toEqual({ bare: [11], spare: 0 });
    expect(candled(countedTwice(TRAYS.first), TRAYS.first)).toEqual({ bare: [], spare: 1 });
    expect(candled(leftOut(TRAYS.first), TRAYS.first)).toEqual({ bare: [13], spare: 0 });
  });
});

describe('what a number of candles means', () => {
  it('the right number, too few and too many', () => {
    expect(meaning(14, 14)).toEqual({ kind: 'right' });
    expect(meaning(13, 14)).toEqual({ kind: 'few', bare: 1 });
    expect(meaning(15, 14)).toEqual({ kind: 'over', spare: 1 });
    expect(meaning(0, 14)).toEqual({ kind: 'few', bare: 14 });
    expect(meaning(9999, 14)).toEqual({ kind: 'over', spare: 9985 });
  });

  it('every candle is put somewhere: on a bun in place order, or left with no bun', () => {
    for (const [name, t] of ALL) for (const n of [0, 1, 9, 10, total(t) - 1, total(t), total(t) + 1, 61, 9999]) {
      const { bare, spare } = candled(n, t);
      expect(total(t) - bare.length + spare, `${name} ${n}`).toBe(n);
      const m = meaning(n, total(t));
      expect(bare.length, `${name} ${n}`).toBe(m.kind === 'few' ? m.bare : 0);
      expect(spare, `${name} ${n}`).toBe(m.kind === 'over' ? m.spare : 0);
    }
    expect(candled(0, TRAYS.first).bare).toEqual(placesAfter(TRAYS.first));
  });
});
