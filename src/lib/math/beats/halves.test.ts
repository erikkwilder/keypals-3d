import { describe, expect, it } from 'vitest';
import { MIDDLE, PLACES, TRAYS, bigger, buddyName, equal, lastSandwich, nameOf, palBigger, parts, sticksOut, through, type Place, type Shape } from './halves';

const SHAPES: Shape[] = ['rect', 'circle'];
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('Equal Parts: what a cut makes', () => {
  it('the parts of every cut add up to the whole thing', () => {
    for (const shape of SHAPES) for (const down of PLACES) {
      expect(sum(parts(shape, { down })), `${shape} ${down}`).toBeCloseTo(1, 9);
      for (const side of PLACES) expect(sum(parts(shape, { down, side })), `${shape} ${down} ${side}`).toBeCloseTo(1, 6);
    }
  });

  it('one cut makes 2 parts the same size only through the middle', () => {
    for (const shape of SHAPES) for (const down of PLACES) expect(equal(parts(shape, { down })), `${shape} ${down}`).toBe(down === MIDDLE);
  });

  it('two cuts make 4 parts the same size only when both go through the middle', () => {
    for (const shape of SHAPES) for (const down of PLACES) for (const side of PLACES)
      expect(equal(parts(shape, { down, side })), `${shape} ${down} ${side}`).toBe(down === MIDDLE && side === MIDDLE);
  });

  it('a cut one place from the middle leaves a part that clearly sticks out', () => {
    // a sixth of the way off: the sandwich is cut 1/3 and 2/3, the pancake about 29 and 71 parts in a hundred
    expect(parts('rect', { down: 2 })[0]).toBeCloseTo(1 / 3, 9);
    expect(parts('circle', { down: 2 })[0]).toBeCloseTo(0.2918, 3);
    for (const shape of SHAPES) for (const p of [2, 4] as Place[]) expect(sticksOut(parts(shape, { down: p }))).toBeGreaterThan(0.3);
    expect(sticksOut(parts('circle', { down: 3, side: 2 }))).toBeGreaterThan(0.1);
  });

  it('says which cut went through the middle, for the credit', () => {
    expect(through({ down: 3, side: 3 })).toBe('both');
    expect(through({ down: 3, side: 1 })).toBe('down');
    expect(through({ down: 5, side: 3 })).toBe('side');
    expect(through({ down: 2, side: 4 })).toBe('none');
  });
});

describe('Equal Parts: the names and the two wrong ideas', () => {
  it('a part is one half or one quarter only when the parts are the same size', () => {
    expect(nameOf(parts('circle', { down: 3 }))).toBe('half');
    expect(nameOf(parts('circle', { down: 3, side: 3 }))).toBe('quarter');
    expect(nameOf(parts('rect', { down: 3, side: 3 }))).toBe('quarter');
    expect(nameOf(parts('rect', { down: 2 }))).toBeNull();
  });

  it("the buddy's cut makes 2 parts that are not halves, though the buddy calls them halves", () => {
    const b = parts(TRAYS.buddy.shape, TRAYS.buddy.cuts);
    expect(buddyName(b)).toBe('half');
    expect(nameOf(b)).toBeNull();
    expect(sticksOut(b)).toBeCloseTo(1 / 3, 9);
  });

  it("Sprout Bunny's idea picks the quarter; the half is bigger", () => {
    expect(palBigger(2, 4)).toBe(4);
    expect(bigger(2, 4)).toBe(2);
    expect(bigger(4, 4)).toBe('same');
    const half = parts('circle', { down: 3 })[0], quarter = parts('circle', { down: 3, side: 3 })[0];
    expect(half).toBeCloseTo(2 * quarter, 6);
  });

  it("Sprout Bunny's demo cut is right, and every tray the child cuts asks for 2 or 4 parts", () => {
    expect(equal(parts(TRAYS.demo.shape, TRAYS.demo.cuts))).toBe(true);
    for (const t of [TRAYS.first, TRAYS.four, TRAYS.alone, TRAYS.one, TRAYS.nextDay]) expect([2, 4]).toContain(t.pieces);
    // a round thing and a rectangle are both cut by the child on the first day
    expect(new Set([TRAYS.first.shape, TRAYS.four.shape, TRAYS.alone.shape])).toEqual(new Set(['circle', 'rect']));
  });
});

describe('Equal Parts: the last sandwich comes again until it is right', () => {
  const was = (goes: Parameters<typeof lastSandwich>[0]) => lastSandwich(goes).map((g) => g.was + (g.marked ? '+dot' : ''));

  it('ends at the first cut through the middle, however many misses come first', () => {
    expect(was([3])).toEqual(['right']);
    expect(was([2, 4, 1, 5, 3])).toEqual(['miss', 'miss', 'miss', 'miss', 'right']);
    expect(was([2, 3, 4])).toEqual(['miss', 'right']);
    expect(TRAYS.one.untilRight).toBe(true);
  });

  it('marks the middle only after Show me and two more misses', () => {
    expect(was(['shown', 2, 4, 3])).toEqual(['shown', 'miss', 'miss', 'right+dot']);
    expect(was([1, 'shown', 5, 3])).toEqual(['miss', 'shown', 'miss', 'right']);
    expect(was(['shown', 2, 4, 1, 3])).toEqual(['shown', 'miss', 'miss', 'miss+dot', 'right+dot']);
    // a child who never uses Show me is never given the dot
    expect(lastSandwich([1, 2, 4, 5, 1, 2, 4, 5, 3]).some((g) => g.marked)).toBe(false);
  });

  it('Show me there cuts a different sandwich through the middle', () => {
    expect(TRAYS.shown.shape).toBe(TRAYS.one.shape);
    expect(equal(parts(TRAYS.shown.shape, TRAYS.shown.cuts))).toBe(true);
  });
});
