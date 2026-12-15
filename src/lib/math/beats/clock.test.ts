import { describe, expect, it } from 'vitest';
import { BEAT_LINES, CLOCK_TIMES } from '../../content/voice';
import { T, TIMES, buddyReads, buddySets, goesBack, hands, hourOf, laps, meaning, minuteOf, nameOf, numberAt, palReads, runTo, setOff, tapSide, timeClip, written } from './clock';

const answers = [TIMES.party.event, TIMES.home.event, TIMES.supper.event, TIMES.picnic.event];

describe("O'clock and Half Past, in numbers", () => {
  it('names and writes a time', () => {
    expect([nameOf(T(3)), nameOf(T(5, 30)), nameOf(T(12)), nameOf(T(12, 30))]).toEqual(["3 o'clock", 'half past 5', "12 o'clock", 'half past 12']);
    expect([written(T(3)), written(T(5, 30)), written(T(12))]).toEqual(['3:00', '5:30', '12:00']);
    expect([hourOf(T(12, 30)), minuteOf(T(12, 30)), T(15), T(-1)]).toEqual([12, 30, T(3), T(11)]);
  });

  it('puts the short hand halfway to the next number at half past, and on the number at o\'clock', () => {
    expect(hands(T(3))).toEqual({ short: 90, long: 0 });
    expect(hands(T(2, 30))).toEqual({ short: 75, long: 180 });
    expect(numberAt(hands(T(2, 30)).short)).toBeNull();
    expect(numberAt(hands(T(2, 30)).long)).toBe(6);
    expect(numberAt(hands(T(12)).short)).toBe(12);
    // all the way round is an hour, halfway round is half an hour
    expect([laps(T(1), T(2)), laps(T(2), T(2, 30))]).toEqual([1, 0.5]);
  });

  it('tells what a time set for the party means', () => {
    const { now, event } = TIMES.party;
    expect(meaning(T(3), event, now)).toEqual({ kind: 'right' });
    expect(meaning(T(2, 30), event, now)).toEqual({ kind: 'early', by: 30, gone: false });
    expect(meaning(T(3, 30), event, now)).toEqual({ kind: 'late', by: 30 });
    expect(meaning(T(12), event, now)).toEqual({ kind: 'early', by: 180, gone: false });
    expect(meaning(T(11, 30), event, now)).toEqual({ kind: 'late', by: 510 });
    expect(runTo(T(2), event, now)).toBe(T(3));
    expect(runTo(T(4, 30), event, now)).toBe(T(4, 30));
  });

  it('sends Sunny Snail at once for a time that has already come', () => {
    const { now, event } = TIMES.home;
    expect(setOff(now, T(3))).toBe(now);
    expect(meaning(T(3), event, now)).toEqual({ kind: 'early', by: 120, gone: true });
    expect(meaning(T(4), event, now)).toEqual({ kind: 'early', by: 90, gone: false });
    expect(meaning(T(5, 30), event, now)).toEqual({ kind: 'right' });
  });

  it("reads the clock as the buddy and Sunny Snail do", () => {
    expect(buddyReads(T(3, 30))).toBe(T(4, 30));
    expect(buddyReads(T(2, 30))).toBe(T(3, 30));
    expect(buddyReads(T(3))).toBe(T(3));
    expect(buddySets(T(5, 30))).toBe(T(4, 30));
    expect(palReads(T(3, 30))).toBe(T(6));
    expect(palReads(T(4))).toBe(T(12));
  });

  it("keeps the friends' readings apart from the true time and from every answer", () => {
    const t = TIMES.friends, b = buddyReads(t), p = palReads(t);
    expect(new Set([t, b, p]).size).toBe(3);
    for (const a of answers) { expect(b).not.toBe(a); expect(p).not.toBe(a); }
    // the buddy's reading differs only in the short hand, Sunny Snail's in both hands
    expect(hands(b).long).toBe(hands(t).long);
    expect(hands(p).long).not.toBe(hands(t).long);
  });

  it('asks with neither hand already where the answer has it, and shows no answer before it is asked', () => {
    for (const { from, event } of [TIMES.party, TIMES.home, TIMES.supper, TIMES.picnic]) {
      expect(hands(from).long).not.toBe(hands(event).long);
      expect(numberAt(hands(from).short)).not.toBe(hourOf(event));
      expect(Math.floor(hands(from).short / 30)).not.toBe(Math.floor(hands(event).short / 30));
    }
    for (const d of TIMES.demo) expect(answers).not.toContain(d);
    expect(answers).not.toContain(TIMES.friends);
  });
  it('has a clip for every time a child can set, and says it in words', () => {
    const ids = new Set([...BEAT_LINES, ...CLOCK_TIMES].map((l) => l.id));
    for (let t = 0; t < 720; t += 30) {
      const id = timeClip(t), line = CLOCK_TIMES.find((l) => l.id === id);
      expect(ids.has(id)).toBe(true);
      expect(line?.text).toBe(nameOf(t));
      expect(line?.said).toMatch(/^\[lightly, kindly\] [A-Z][a-z' ]+\.$/);
    }
    expect([timeClip(T(4)), timeClip(T(5, 30)), timeClip(T(12))]).toEqual(['ep.clock.at.4', 'ep.clock.half.5', 'ep.clock.at.12']);
  });

  it('tells a tap behind the short hand from a tap ahead of it, at half past 3', () => {
    const t = TIMES.friends;
    expect(tapSide(t, 3)).toBe('found');
    expect([12, 1, 2].map((n) => tapSide(t, n))).toEqual(['behind', 'behind', 'behind']);
    expect([4, 5, 9, 11].map((n) => tapSide(t, n))).toEqual(['ahead', 'ahead', 'ahead', 'ahead']);
    // the buddy's 4 is ahead
    expect(tapSide(t, hourOf(buddyReads(t)))).toBe('ahead');
  });

  it('turns the big clock back after a late try, and leaves it at the event after an early one', () => {
    const { now, event } = TIMES.party, home = TIMES.home;
    expect([goesBack(T(4), event, now), goesBack(T(3, 30), event, now)]).toEqual([true, true]);
    expect([goesBack(T(2), event, now), goesBack(T(2, 30), event, now), goesBack(T(3), event, now)]).toEqual([false, false, false]);
    expect([goesBack(T(6), home.event, home.now), goesBack(T(4, 30), home.event, home.now), goesBack(T(3), home.event, home.now)]).toEqual([true, false, false]);
  });
});
