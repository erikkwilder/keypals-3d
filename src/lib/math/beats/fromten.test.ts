import { describe, expect, it } from 'vitest';
import { DAY_ONE, OWN, TEN, TRAYS, bare, idea, left, meaning, start, stays, tenOnly, wholeTen, type Tray } from './fromten';

const all = Object.values(TRAYS) as Tray[];
const asked = [TRAYS.first, TRAYS.alone, TRAYS.more, TRAYS.nextDay];

describe('Take from Ten in numbers', () => {
  it('takes the buns from the full tray: its ten pair stays, and the ones are added to it', () => {
    expect(left(TRAYS.first)).toBe(5);
    expect(stays(TRAYS.first)).toBe(1);
    expect(left(TRAYS.nextDay)).toBe(6);
    expect(stays(TRAYS.nextDay)).toBe(1);
    for (const t of all) {
      expect(left(t)).toBe(start(t) - t.away);
      expect(stays(t) + t.away).toBe(TEN);
    }
  });

  it('every tray is a teen number, takes away 9, and has fewer ones than go, so they cannot all come from the other tray', () => {
    for (const t of all) {
      expect(start(t)).toBeGreaterThan(TEN);
      expect(start(t)).toBeLessThan(20);
      expect(t.away).toBe(9);
      expect(t.ones).toBeLessThan(t.away);
    }
  });

  it('every tray starts from a different number', () => {
    expect(new Set(all.map(start)).size).toBe(all.length);
  });

  it("the friends' ideas are never the right number, and never each other's where a friend's part is played", () => {
    for (const t of all) {
      expect(wholeTen(t)).toBe(left(t) - stays(t));
      expect(wholeTen(t)).not.toBe(left(t));
      expect(tenOnly(t)).not.toBe(left(t));
      // (on `more`, 11 take away 9, both ideas give 1: no friend's part is played there, and 1 is a plain too few)
      if (t !== TRAYS.more) expect(tenOnly(t)).not.toBe(wholeTen(t));
    }
    expect(wholeTen(TRAYS.first)).toBe(4);
    expect(tenOnly(TRAYS.first)).toBe(1);
  });

  it("the numbers the friends say are no first-day tray's right number", () => {
    const rights = DAY_ONE.map(k => left(TRAYS[k]));
    expect(rights).not.toContain(wholeTen(TRAYS.buddy));
    expect(rights).not.toContain(tenOnly(TRAYS.pal));
  });

  it('each tray the child answers on the first day has a right number not heard before it', () => {
    const heard: number[] = [];
    for (const k of DAY_ONE) {
      const t = TRAYS[k];
      if (k === 'first' || k === 'alone' || k === 'more') expect(heard).not.toContain(left(t));
      heard.push(left(t));
      if (k === 'buddy') heard.push(wholeTen(t));
      if (k === 'pal') heard.push(tenOnly(t));
    }
  });

  it("the next day's tray: the buddy's way gives 5, Sprout Bunny's 1, the right number 6", () => {
    expect(start(TRAYS.nextDay)).toBe(15);
    expect(idea(6, TRAYS.nextDay)).toBe('right');
    expect(idea(5, TRAYS.nextDay)).toBe('wholeTen');
    expect(idea(1, TRAYS.nextDay)).toBe('tenOnly');
  });

  it("the child's own trays come after the friends' and have different right numbers", () => {
    expect(DAY_ONE.indexOf(OWN[0])).toBeGreaterThan(DAY_ONE.indexOf('pal'));
    expect(DAY_ONE.indexOf(OWN[1])).toBeGreaterThan(DAY_ONE.indexOf(OWN[0]));
    expect(left(TRAYS[OWN[0]])).not.toBe(left(TRAYS[OWN[1]]));
  });

  it('no asked tray has the number that goes for its answer', () => {
    for (const t of asked) expect(left(t)).not.toBe(t.away);
  });

  it('a number tells which idea it shows', () => {
    expect(idea(5, TRAYS.first)).toBe('right');
    expect(idea(4, TRAYS.first)).toBe('wholeTen');
    expect(idea(1, TRAYS.first)).toBe('tenOnly');
    expect(idea(0, TRAYS.first)).toBe('zero');
    expect(idea(3, TRAYS.first)).toBe('few');
    expect(idea(9999, TRAYS.first)).toBe('over');
  });

  it("the buddy's cherries leave a pink bun bare, never the bun on the full tray the child is then asked to find", () => {
    expect(meaning(wholeTen(TRAYS.buddy), left(TRAYS.buddy))).toEqual({ kind: 'few', bare: 1 });
    expect(bare(wholeTen(TRAYS.buddy), TRAYS.buddy)).toEqual({ full: 0, other: 1 });
    // (a child who says 4 on the first trays plays the buddy's idea there)
    expect(bare(wholeTen(TRAYS.first), TRAYS.first)).toEqual({ full: 0, other: 1 });
  });

  it("Sprout Bunny's cherry goes on the bun on the full tray, and every bun on the other tray is bare", () => {
    expect(bare(tenOnly(TRAYS.pal), TRAYS.pal)).toEqual({ full: 0, other: TRAYS.pal.ones });
    expect(bare(tenOnly(TRAYS.first), TRAYS.first)).toEqual({ full: 0, other: TRAYS.first.ones });
  });

  it('too many cherries leave some with no bun, and none leaves every bun bare', () => {
    expect(meaning(8, left(TRAYS.first))).toEqual({ kind: 'over', loose: 3 });
    expect(bare(0, TRAYS.first)).toEqual({ full: 1, other: 4 });
    expect(bare(9999, TRAYS.first)).toEqual({ full: 0, other: 0 });
  });
});
