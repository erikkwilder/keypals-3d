import { describe, expect, it } from 'vitest';
import { CHILD_TRAYS, MOST, SHOW_ME_AFTER, TRAYS, added, ideaOf, inBox, oneSide, resultOf, takeOff, tryIn, untilRight, weightsText, written } from './level';

describe('Keep It Level: the arithmetic', () => {
  it('has the numbers the lines say', () => {
    expect(Object.values(TRAYS).map(inBox)).toEqual([4, 5, 6, 3, 7]);
    expect(added(TRAYS.first)).toBe(11);
    expect(oneSide(TRAYS.first)).toBe(8);
    expect(written(TRAYS.first)).toEqual(['□ + 3 = 8', '□ = 5']);
  });

  it('gives every balance of the first day its own number in the box, within 10, and the next day another', () => {
    const day = [TRAYS.demo, ...CHILD_TRAYS].map(inBox);
    expect(new Set(day).size).toBe(day.length);
    for (const t of Object.values(TRAYS)) {
      expect(inBox(t)).toBeGreaterThan(0);
      expect(t.other).toBeLessThanOrEqual(10);
    }
    expect(inBox(TRAYS.nextDay)).not.toBe(inBox(TRAYS.first));
  });

  it('keeps the two wrong ideas apart from each other and from every right number the child is asked for', () => {
    const rights = CHILD_TRAYS.map(inBox);
    for (const t of CHILD_TRAYS) {
      expect(added(t)).not.toBe(oneSide(t));
      for (const wrong of [added(t), oneSide(t)]) expect(rights).not.toContain(wrong);
    }
    expect(ideaOf(TRAYS.first, 11)).toBe('added');
    expect(ideaOf(TRAYS.first, 8)).toBe('oneSide');
    expect(ideaOf(TRAYS.first, 5)).toBe('right');
    expect(ideaOf(TRAYS.first, 4)).toBe('other');
  });

  it('acts out any number where the box was: level when right, up when too few, down when too many', () => {
    for (const t of Object.values(TRAYS)) {
      const x = inBox(t);
      expect(tryIn(t, x).tip).toBe(0);
      expect(tryIn(t, x - 1).tip).toBe(-1);
      expect(tryIn(t, x + 1).tip).toBe(1);
      expect(resultOf(t, x)).toBe('right');
      expect(resultOf(t, x - 1)).toBe(x - 1 === 0 ? 'zero' : 'few');
      expect(resultOf(t, x + 1)).toBe('over');
      expect(resultOf(t, 0)).toBe('zero');
      expect(tryIn(t, 0).tip).toBe(-1);
    }
    expect(tryIn(TRAYS.first, 9999)).toEqual({ side: 10002, tip: 1, shown: MOST });
    expect(resultOf(TRAYS.first, 9999)).toBe('over');
  });

  it('tips when only one side loses weights, and stays level when both lose the same', () => {
    for (const t of Object.values(TRAYS)) {
      expect(takeOff(t, t.loose, 0)).toBe(-1);
      expect(takeOff(t, t.loose, t.loose)).toBe(0);
      expect(takeOff(t, t.loose, t.loose + 1)).toBe(1);
      expect(takeOff(t, t.loose, t.loose - 1)).toBe(-1);
      for (let k = 0; k <= t.loose; k++) expect(takeOff(t, k, k)).toBe(0);
    }
  });

  it('asks one more box until the right number comes, with Show me from the second miss', () => {
    const one = TRAYS.one;
    expect(SHOW_ME_AFTER).toBe(2);
    const wrongThenRight = untilRight(one, [1, 2, 3, 9]);
    expect(wrongThenRight.asked.map(a => [a.n, a.result, a.showMe])).toEqual([
      [1, 'few', false],
      [2, 'few', true],
      [3, 'right', false],
    ]);
    expect(wrongThenRight.done).toBe(true);
    expect(untilRight(one, [3]).asked).toEqual([{ n: 3, result: 'right', showMe: false }]);
    expect(untilRight(one, [0, 9999, 11, 7]).asked.map(a => [a.result, a.showMe])).toEqual([
      ['zero', false],
      ['over', true],
      ['over', true],
      ['over', true],
    ]);
    expect(untilRight(one, [0, 9999]).done).toBe(false);
  });

  it('shows one weight as "1 weight" and any other number as weights', () => {
    expect(weightsText(1)).toBe('1 weight');
    expect(weightsText(0)).toBe('0 weights');
    expect(weightsText(9)).toBe('9 weights');
    expect('Let\'s put {n} weights where the box was.'.replace('{n} weights', weightsText(1))).toBe('Let\'s put 1 weight where the box was.');
  });
});
