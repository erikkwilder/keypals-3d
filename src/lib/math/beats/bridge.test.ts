import { describe, it, expect } from 'vitest';
import { TEN, TRAYS, type Trays, after, bare, gap, meaning, movedAdded, oneMoved, rest, total, worked } from './bridge';

const all: Trays[] = Object.values(TRAYS);
const { demo, first, buddy, pal, extra, nextDay } = TRAYS;

describe('Make Ten First: the arithmetic', () => {
  it('every tray crosses ten, and the move fills the first tray and keeps every bun', () => {
    for (const t of all) {
      expect(t[0], String(t)).toBeLessThan(TEN);
      expect(total(t), String(t)).toBeGreaterThan(TEN);
      expect(gap(t), String(t)).toBeLessThanOrEqual(t[1]);
      expect(after(t), String(t)).toEqual([TEN, rest(t)]);
      expect(TEN + rest(t), String(t)).toBe(total(t));
      // more than one bun moves: a tray that one bun fills is a tray of 9
      expect(gap(t), String(t)).toBeGreaterThan(1);
    }
  });

  it('breaks the second number into the buns that move and the buns that are left', () => {
    expect(worked(first)).toEqual({ moves: 3, left: 2, total: 12 });
    expect(worked(extra)).toEqual({ moves: 2, left: 3, total: 13 });
    for (const t of all) expect(worked(t).moves + worked(t).left, String(t)).toBe(t[1]);
  });

  it('never moves more buns than the first tray has room for, or than there are', () => {
    expect(after(first, 0)).toEqual([7, 5]);
    expect(after(first, 1)).toEqual([8, 4]);
    expect(after(first, 9)).toEqual([10, 2]);
    expect(after([8, 1], 2)).toEqual([9, 0]);
  });

  it('has first trays of 8, 7 and 6, the bigger number first, no double, and no tray of 9 on either side', () => {
    expect(new Set(all.map(t => t[0]))).toEqual(new Set([8, 7, 6]));
    for (const t of all) {
      expect(t[0], String(t)).toBeGreaterThan(t[1]);
      expect(t[1], String(t)).toBeLessThan(9);
    }
  });

  it('gives the child sums that are made by filling a ten: both numbers 3 or more, 2 or more apart, 8 at most', () => {
    for (const t of [demo, first, extra, nextDay]) {
      expect(Math.min(...t), String(t)).toBeGreaterThanOrEqual(3);
      expect(Math.max(...t), String(t)).toBeLessThanOrEqual(8);
      expect(Math.abs(t[0] - t[1]), String(t)).toBeGreaterThanOrEqual(2);
    }
  });

  it("the buddy's one bun never fills a tray of the lesson, and the number it gives is too many", () => {
    for (const t of all) {
      expect(after(t, 1)[0], String(t)).toBeLessThan(TEN);
      expect(oneMoved(t) - total(t), String(t)).toBe(TEN - 1 - t[0]);
      expect(oneMoved(t), String(t)).toBeGreaterThan(total(t));
    }
    expect(after(buddy, 1)).toEqual([9, 6]);
    expect(oneMoved(buddy)).toBe(16);
    expect(meaning(oneMoved(buddy), total(buddy))).toEqual({ kind: 'over', spare: 1 });
  });

  it("the Glimmer's number is wrong on every tray: the buns that moved are never as many as the buns left", () => {
    for (const t of all) {
      expect(gap(t), String(t)).not.toBe(rest(t));
      expect(movedAdded(t), String(t)).not.toBe(total(t));
    }
    expect(movedAdded(pal)).toBe(14);
    expect(meaning(movedAdded(pal), total(pal))).toEqual({ kind: 'over', spare: 3 });
    expect(movedAdded(first)).toBe(13);
    expect(meaning(movedAdded(first), total(first))).toEqual({ kind: 'over', spare: 1 });
  });

  it('keeps the two ideas apart, and apart from the full tray alone', () => {
    // on the child's first trays, where a number typed is matched to the Glimmer's idea
    expect(oneMoved(first)).not.toBe(movedAdded(first));
    // each friend's own number, on that friend's own trays
    expect(oneMoved(buddy)).not.toBe(movedAdded(pal));
    for (const t of all) {
      expect(oneMoved(t), String(t)).not.toBe(TEN);
      expect(movedAdded(t), String(t)).not.toBe(TEN);
    }
  });

  it("makes no friend's number the right answer of any tray", () => {
    const answers = all.map(total);
    expect(answers).not.toContain(oneMoved(buddy));
    expect(answers).not.toContain(movedAdded(pal));
    // the Glimmer's idea on the child's first trays is not an answer the child has heard by then
    expect([total(demo), total(first)]).not.toContain(movedAdded(first));
  });

  it("gives each of the child's own trays an answer nobody has said before it", () => {
    expect(total(first)).not.toBe(total(demo));
    expect([demo, first, buddy, pal].map(total)).not.toContain(total(extra));
    expect([first, extra].map(total)).not.toContain(total(nextDay));
  });

  it('says what a number of raisins means on the buns', () => {
    expect(meaning(12, total(first))).toEqual({ kind: 'right' });
    expect(meaning(9, total(first))).toEqual({ kind: 'few', bare: 3 });
    expect(meaning(15, total(first))).toEqual({ kind: 'over', spare: 3 });
    expect(meaning(0, total(first))).toEqual({ kind: 'few', bare: 12 });
    expect(meaning(9999, total(first))).toEqual({ kind: 'over', spare: 9987 });
  });

  it('leaves exactly the second tray bare when ten raisins go on a filled first tray', () => {
    expect(bare(TEN, first)).toEqual([0, rest(first)]);
    expect(bare(TEN, extra)).toEqual([0, rest(extra)]);
    expect(bare(12, first)).toEqual([0, 0]);
    expect(bare(4, first)).toEqual([6, 2]);
    expect(bare(0, first)).toEqual([10, 2]);
    // before any bun has moved (the next day, asked cold): the first tray's buns first, then the second's
    expect(bare(TEN, nextDay, 0)).toEqual([0, 1]);
    // the buddy's trays after one bun: 16 raisins cover all 15 buns
    expect(bare(oneMoved(buddy), buddy, 1)).toEqual([0, 0]);
  });
});
