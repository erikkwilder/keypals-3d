// The 2s' arithmetic: groups of 2 counted by twos and seen as a double, the two wrong ideas, and what a number of
// wheels means on the bikes.
import { describe, it, expect } from 'vitest';
import { PROBLEMS, ASKED, GROUP, RACK, FRONT, wheels, double, byTwos, lands, spots, kept, moves, meaning, buddyThinks, isBuddyIdea, PAL_SLIP, palCount, palThinks, written, asked } from './twos';

const all = Object.entries(PROBLEMS) as [string, number][];

describe('times 2: groups of 2, counted by twos, and a double', () => {
  it('counts every part\'s bikes by twos to the same number as the double', () => {
    for (const [k, bikes] of all) {
      expect(bikes, k).toBeLessThanOrEqual(RACK);
      const count = byTwos(bikes);
      expect(count.length, k).toBe(bikes);
      expect(count.at(-1), k).toBe(wheels(bikes));
      count.forEach((c, i) => expect(c - (i ? count[i - 1] : 0), k).toBe(GROUP));
      const d = double(bikes);
      expect(d.front + d.back, k).toBe(wheels(bikes));
      expect(d.all, k).toBe(bikes + bikes);
    }
    expect(written(PROBLEMS.first)).toEqual({ times: '7 × 2 = 14', plus: '7 + 7 = 14' });
    expect(written(PROBLEMS.alone)).toEqual({ times: '9 × 2 = 18', plus: '9 + 9 = 18' });
    expect(asked(PROBLEMS.nextDay)).toBe('8 × 2 = ?');
  });
  it('one more bike is two more wheels (the 2s go up by two)', () => {
    expect(wheels(PROBLEMS.more) - wheels(PROBLEMS.alone)).toBe(GROUP);
    expect(PROBLEMS.more).toBe(PROBLEMS.alone + 1);
  });
});

describe('what a number of wheels means on the bikes', () => {
  const B = PROBLEMS.first;
  it('fits, falls short or runs over, and zero is its own', () => {
    expect(meaning(14, B)).toEqual({ kind: 'fit' });
    expect(meaning(0, B)).toEqual({ kind: 'zero' });
    expect(meaning(9, B)).toEqual({ kind: 'few', missing: 5 });
    expect(meaning(16, B)).toEqual({ kind: 'over', extra: 2 });
  });
  it('puts two wheels on each bike from the top, the front wheel first', () => {
    expect(lands(14, B)).toEqual({ full: 7, half: false, bare: 0, extra: 0, inFront: 0 });
    expect(lands(13, B)).toEqual({ full: 6, half: true, bare: 0, extra: 0, inFront: 0 });
    expect(lands(7, B)).toEqual({ full: 3, half: true, bare: 3, extra: 0, inFront: 0 });
    expect(lands(0, B)).toEqual({ full: 0, half: false, bare: 7, extra: 0, inFront: 0 });
    expect(lands(9999, B)).toEqual({ full: 7, half: false, bare: 0, extra: 9985, inFront: FRONT });
    for (let n = 0; n <= 40; n++) {
      const l = lands(n, B);
      expect(l.full + (l.half ? 1 : 0) + l.bare, `${n}`).toBe(B);
      expect(l.full * GROUP + (l.half ? 1 : 0) + l.extra, `${n}`).toBe(n);
      const s = spots(n, B), on = (k: number) => s.filter(x => 'bike' in x && x.bike === k).length;
      expect(s.filter(x => 'over' in x).length, `${n}`).toBe(l.extra);
      for (let k = 0; k < B; k++) expect(on(k), `${n} bike ${k}`).toBe(k < l.full ? 2 : k === l.full && l.half ? 1 : 0);
    }
  });
  it('on the ten bikes the eighteen worked out stay, and only the difference moves', () => {
    const B = PROBLEMS.more, from = kept('more');
    expect(from).toBe(18);
    expect(lands(from, B)).toEqual({ full: 9, half: false, bare: 1, extra: 0, inFront: 0 });
    for (const k of ASKED) if (k !== 'more') expect(kept(k), k).toBe(0);
    for (let n = 0; n <= 40; n++) {
      const m = moves(from, n), a = spots(from, B), b = spots(n, B);
      expect(from + m.out - m.back, `${n}`).toBe(n);
      // what stays is where it was: the shorter landing is the start of the longer one
      const [short, long] = n >= from ? [a, b] : [b, a];
      expect(long.slice(0, short.length), `${n}`).toEqual(short);
    }
    expect(moves(from, 22)).toEqual({ out: 4, back: 0 });
    expect(lands(22, B)).toMatchObject({ full: 10, bare: 0, extra: 2, inFront: 2 });
    expect(moves(from, 12)).toEqual({ out: 0, back: 6 });
    expect(lands(12, B)).toMatchObject({ full: 6, bare: 4, extra: 0 });
  });
});

describe('the two wrong ideas', () => {
  it('the buddy adds the two numbers: on 8 bikes, 10 wheels give 5 bikes their wheels and 3 none', () => {
    expect(buddyThinks(PROBLEMS.buddy)).toBe(10);
    expect(lands(10, PROBLEMS.buddy)).toMatchObject({ full: 5, half: false, bare: 3 });
    expect(isBuddyIdea(9, PROBLEMS.first)).toBe(true);
    expect(isBuddyIdea(14, PROBLEMS.first)).toBe(false);
  });
  it('on every part the child is asked, the buddy\'s idea is not enough wheels, as its reason says', () => {
    expect(ASKED.map(k => buddyThinks(PROBLEMS[k]))).toEqual([9, 11, 12, 10]);
    for (const k of ASKED) {
      const b = PROBLEMS[k];
      expect(isBuddyIdea(b + GROUP, b), k).toBe(true);
      expect(meaning(buddyThinks(b), b).kind, k).toBe('few');
    }
  });
  it('Pebble says two numbers at the third bike, so 6 bikes are counted to 14 and 2 wheels are over', () => {
    const c = palCount(PROBLEMS.pal);
    expect(c.map(x => x.says)).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(c.filter(x => x.bike === PAL_SLIP).map(x => x.says)).toEqual([6, 8]);
    for (let b = 0; b < PROBLEMS.pal; b++) if (b !== PAL_SLIP) expect(c.filter(x => x.bike === b).length).toBe(1);
    expect(c.at(-1)!.bike).toBe(PROBLEMS.pal - 1);
    expect(PAL_SLIP).toBeGreaterThan(0);
    expect(PAL_SLIP).toBeLessThan(PROBLEMS.pal - 1);
    expect(palThinks(PROBLEMS.pal)).toBe(14);
    expect(lands(14, PROBLEMS.pal)).toMatchObject({ full: 6, bare: 0, extra: 2 });
  });
  it('no friend\'s number is the answer for the bikes it is tried on, and the two ideas differ on every part', () => {
    for (const [k, bikes] of all) {
      expect(buddyThinks(bikes), k).not.toBe(wheels(bikes));
      if (bikes > PAL_SLIP + 1) expect(palThinks(bikes), k).not.toBe(wheels(bikes));
      if (bikes > PAL_SLIP + 1) expect(buddyThinks(bikes), k).not.toBe(palThinks(bikes));
    }
  });
  it('the answers asked alone were never said before them', () => {
    const said = new Set([...byTwos(PROBLEMS.demo), ...byTwos(PROBLEMS.first), buddyThinks(PROBLEMS.buddy), wheels(PROBLEMS.buddy),
      ...palCount(PROBLEMS.pal).map(x => x.says), wheels(PROBLEMS.pal)]);
    expect(said.has(wheels(PROBLEMS.alone))).toBe(false);
    expect(said.has(wheels(PROBLEMS.more))).toBe(false);
    expect(said.has(wheels(PROBLEMS.first))).toBe(true); // said in the working, after the child has answered
  });
});
