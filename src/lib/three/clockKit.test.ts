// The little clock's hands in numbers (three/clockModel.ts, which ClockKit drags and draws with): the two hands are
// geared, a hand let go settles on the nearest half hour, the right hand is judged where the answer has it, "Show
// me" turns a hand the short way, and a run's shade covers what the long hand swept, with the short hand's sweep
// too when the run is an hour or more.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dragLong, dragShort, handRight, handTarget, pickHand, snapTo, sweepOf } from './clockModel';
import { T } from '../math/beats/clock';

describe('the geared hands', () => {
  it('the long hand dragged forward over the 12 moves the short hand on an hour, and back over it, back an hour', () => {
    expect(dragLong(T(3, 50), 0)).toBe(T(4));
    expect(dragLong(T(3, 50), 10 * 6)).toBe(T(4, 10));
    expect(dragLong(T(4, 10), 50 * 6)).toBe(T(3, 50));
    expect(dragLong(T(3, 30), 15 * 6)).toBe(T(3, 15));
  });
  it('the short hand dragged turns the long hand twelve times as fast', () => {
    // (the short hand from the 3 to halfway between the 3 and the 4: 15 degrees, and the long hand half way round)
    expect(dragShort(T(3), 105)).toBe(T(3, 30));
    expect(dragShort(T(3), 120)).toBe(T(4));
    expect(dragShort(T(11), 15)).toBe(T(12, 30) + 720);
  });
  it('a touch near the short hand takes it; out along the long hand takes the long hand', () => {
    expect(pickHand(105, 0.3, T(3, 30))).toBe('short');
    expect(pickHand(180, 0.7, T(3, 30))).toBe('long');
    expect(pickHand(180, 0.8, T(12, 30))).toBe('long');
  });
});

describe('a drag let go', () => {
  it('settles on the nearest half hour, also when it ends between two', () => {
    expect(snapTo(T(3, 20), 30)).toBe(T(3, 30));
    expect(snapTo(T(3, 10), 30)).toBe(T(3));
    expect(snapTo(T(3, 44), 30)).toBe(T(3, 30));
    expect(snapTo(T(3, 46), 30)).toBe(T(4));
    expect(snapTo(T(3, 12), 5)).toBe(T(3, 10));
  });
  it('is done when that hand stands where the answer has it: the long hand by its minutes, the short hand by the whole time', () => {
    expect(handRight(T(4), 'long', T(3))).toBe(true);
    expect(handRight(T(4), 'short', T(3))).toBe(false);
    expect(handRight(T(5), 'short', T(5, 30))).toBe(false);
    expect(handRight(T(5, 30), 'short', T(5, 30))).toBe(true);
  });
  it('"Show me" turns the long hand to the answer itself when either way gets there, else the short way', () => {
    expect(handTarget(T(3, 30), 'long', T(3))).toBe(T(3));
    expect(handTarget(T(2, 30), 'long', T(3))).toBe(T(3));
    expect(handTarget(T(7, 30), 'long', T(3))).toBe(T(8));
    expect(handTarget(T(9), 'long', T(5, 30))).toBe(T(9, 30));
    expect(handTarget(T(4), 'short', T(3))).toBe(T(3));
    expect(handTarget(T(11), 'short', T(1))).toBe(T(11) + 120);
  });
});

describe('the shade a run leaves', () => {
  it('half an hour shades half the face from where the long hand was, and nothing of the short hand', () => {
    expect(sweepOf(T(3), T(3, 30), T(3, 30))).toEqual({ long: { from: 0, len: 180 }, short: null });
    expect(sweepOf(T(3), T(3, 30), T(2))).toBeNull();
  });
  it('an hour or more covers the whole face, and the short hand\'s sweep shows how far', () => {
    expect(sweepOf(T(12), T(3), T(3))).toEqual({ long: { from: 0, len: 360 }, short: { from: 0, len: 90 } });
    expect(sweepOf(T(3, 30), T(5, 30), T(4))).toEqual({ long: { from: 180, len: 180 }, short: { from: 105, len: 15 } });
  });
});

describe('the kit', () => {
  it('waits on the scene\'s clock and gives each wrong hand its step\'s line once (slips.ts)', () => {
    const src = readFileSync(new URL('./clockKit.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/\bset(Timeout|Interval)\(/);
    expect(src).toMatch(/this\.once\.say\(this\.slips\.clock\?\.\[j\.slip\]\)/);
    expect(src).toMatch(/if \(\+\+j\.misses === 2\) this\.onStuck\?\.\(\)/);
  });
});
