// Think Addition's arithmetic: a take-away found by adding on, through 10, the two wrong ideas, and what a number
// of pink buns means on the trays.
import { describe, it, expect } from 'vitest';
import { minusGroup } from '../course';
import { PARTIES, TRAY, FRONT, cases, empty, toBake, fillTen, past, lastStepOnly, bothAdded, meaning, lands, written, asked, type Party } from './think';

const all = Object.entries(PARTIES) as [keyof typeof PARTIES, Party][];

describe('a take-away found by adding on through 10', () => {
  it('fills the first tray and then the cases past 10, and what was added is the take-away', () => {
    for (const [k, p] of all) {
      const [whole, made] = p;
      expect(made, k).toBeLessThan(TRAY);
      expect(whole, k).toBeGreaterThan(TRAY);
      expect(fillTen(p) + past(p), k).toBe(toBake(p));
      expect(made + toBake(p), k).toBe(whole);
      expect(cases(p).length, k).toBe(whole);
      expect(empty(p).length, k).toBe(toBake(p));
    }
    expect(written(PARTIES.first)).toEqual({ sum: [5, 8, 13], take: [13, 5, 8] });
    expect(written(PARTIES.alone)).toEqual({ sum: [8, 6, 14], take: [14, 8, 6] });
  });
  it('shows the next day\'s take-away before the keys open, and its answer is the buns to bake', () => {
    expect(asked(PARTIES.nextDay)).toBe('13 − 6 = ?');
    for (const [k, p] of all) expect(written(p).take, k).toEqual([p[0], p[1], toBake(p)]);
  });
  it('leaves only the other tray\'s cases empty when the first trays get just the buns that fill the first tray', () => {
    const p = PARTIES.first, l = lands(fillTen(p), p);
    expect(fillTen(p)).toBe(5);
    expect(l.stillEmpty).toEqual(empty(p).filter(q => q >= TRAY));
    expect(l.stillEmpty.length).toBe(past(p));
    expect([lastStepOnly(p), bothAdded(p), toBake(p)]).not.toContain(fillTen(p));
  });
  it('uses only facts of the path lesson\'s own group', () => {
    for (const [k, [a, b]] of all) expect(minusGroup({ a, b, op: '-' }), k).toBe('-b');
  });
  it('never fills the first tray with as many as go past 10, or the buddy\'s number would be the fill too', () => {
    for (const [k, p] of all) expect(fillTen(p), k).not.toBe(past(p));
  });
});

describe('the two wrong ideas', () => {
  it('gives the buddy\'s 2 on his party, and leaves exactly the first tray\'s fill empty when tried on the other tray', () => {
    expect(lastStepOnly(PARTIES.buddy)).toBe(2);
    for (const [k, p] of all) {
      const l = lands(lastStepOnly(p), p, 'other');
      expect(l.places.every(q => q >= TRAY), k).toBe(true);
      expect(l.stillEmpty, k).toEqual(empty(p).filter(q => q < TRAY));
      expect(l.stillEmpty.length, k).toBe(fillTen(p));
      expect(meaning(lastStepOnly(p), p).kind, k).toBe('few');
    }
  });
  it('gives Sprout Bunny\'s 14, too many by twice the baked buns, and the buns with no case fit in front', () => {
    expect(bothAdded(PARTIES.pal)).toBe(14);
    for (const [k, p] of all) expect(meaning(bothAdded(p), p), k).toEqual({ kind: 'over', spare: 2 * p[1] });
    expect(lands(bothAdded(PARTIES.pal), PARTIES.pal).front).toBeLessThanOrEqual(FRONT);
    expect(lands(bothAdded(PARTIES.first), PARTIES.first).front).toBeLessThanOrEqual(FRONT);
  });
  it('never gives the right answer of any party, or the number already there', () => {
    const friends = all.flatMap(([, p]) => [lastStepOnly(p), bothAdded(p)]);
    for (const [k, p] of all) {
      expect(friends, k).not.toContain(toBake(p));
      expect(p[1], k).not.toBe(toBake(p));
    }
  });
  it('asks the child for an answer nobody has said before it, on the first day', () => {
    const before = (...ks: (keyof typeof PARTIES)[]) => ks.flatMap(k => [toBake(PARTIES[k]), lastStepOnly(PARTIES[k]), bothAdded(PARTIES[k])]);
    expect(before('demo')).not.toContain(toBake(PARTIES.first));
    expect(before('demo', 'first', 'buddy', 'pal')).not.toContain(toBake(PARTIES.alone));
  });
});

describe('what a number of pink buns means', () => {
  it('fills every case, leaves some empty, or leaves some with no case; zero and silly numbers too', () => {
    const p = PARTIES.first;
    expect(meaning(8, p)).toEqual({ kind: 'right' });
    expect(meaning(5, p)).toEqual({ kind: 'few', empty: 3 });
    expect(meaning(0, p)).toEqual({ kind: 'few', empty: 8 });
    expect(meaning(9999, p)).toEqual({ kind: 'over', spare: 9991 });
    expect(lands(3, p)).toEqual({ places: [5, 6, 7], stillEmpty: [8, 9, 10, 11, 12], front: 0 });
    expect(lands(3, p, 'other')).toEqual({ places: [10, 11, 12], stillEmpty: [5, 6, 7, 8, 9], front: 0 });
    expect(lands(0, p).places).toEqual([]);
    expect(lands(9999, p).front).toBe(9991);
  });
});
