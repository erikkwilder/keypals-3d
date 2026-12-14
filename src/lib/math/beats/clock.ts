// O'clock and Half Past, in numbers, with no pictures in it: where the two hands of a clock stand for a time,
// what any time a child sets on the little clock means for Sunny Snail (just in time, too early, too late), and
// the two ways children really read a clock wrong, each as a function, so the world can act them out and the
// test can check them without a screen.
//
// A time is the minutes after 12 o'clock on a 12-hour face: 0 is 12 o'clock, 180 is 3 o'clock, 330 is half past
// 5. The short hand tells the hour and the long hand the minutes. All the way round of the long hand is one
// hour, and the short hand moves on one number; halfway round, the long hand is on the 6 and the short hand
// has gone halfway to the next number. That is why half past 2 is read from the number the short hand has
// gone past, the 2, and not from the 3 it is going to.
//
// The two wrong ideas:
// - The buddy's: at half past, the short hand is read by the number it is going to, so half past 3 is read
//   "half past 4". It is the old O'clock lesson's own teaching line (half past 2 read as half past 3).
// - Sunny Snail's: the long hand is taken for the hour hand, so the long hand on the 6 is read "6 o'clock",
//   whatever the short hand says. It is the commonest way the two hands are mixed up at o'clock and half past.

/** minutes after 12 o'clock for h o'clock, or h and m minutes */
export const T = (h: number, m = 0) => ((((h % 12) + 12) % 12) * 60 + m + 720) % 720;
/** the hour the short hand tells (1 to 12) */
export const hourOf = (t: number) => Math.floor(norm(t) / 60) || 12;
/** the minutes the long hand tells (0 to 59) */
export const minuteOf = (t: number) => norm(t) % 60;
const norm = (t: number) => ((Math.round(t) % 720) + 720) % 720;

/** the time in words, as the narrator and the bet card name it: "3 o'clock", "half past 5" */
export function nameOf(t: number): string {
  const h = hourOf(t), m = minuteOf(t);
  return m === 0 ? `${h} o'clock` : m === 30 ? `half past ${h}` : written(t);
}
/** the time written with numbers: 3:00, 5:30 */
export const written = (t: number) => `${hourOf(t)}:${String(minuteOf(t)).padStart(2, '0')}`;

/** where the hands point, in degrees round from the 12: the short hand goes round once in 12 hours, the long
 *  hand once an hour */
export const hands = (t: number) => ({ short: (norm(t) / 720) * 360, long: (minuteOf(t) / 60) * 360 });
/** the number on the face a hand points at, or null when it stands between two numbers */
export const numberAt = (deg: number) => { const k = deg / 30; return Math.abs(k - Math.round(k)) < 1e-9 ? (Math.round(k) % 12) || 12 : null; };

/** when Sunny Snail sets off: the moment the big clock, going on from `now`, looks like the little clock set to
 *  `set`. The times on the clock are read from 12 o'clock on, the same day, so a time that has already come
 *  means at once. */
export const setOff = (now: number, set: number) => Math.max(norm(now), norm(set));

/** what a time set on the little clock means for an event at `event`, with the big clock at `now` */
export type Meaning =
  | { kind: 'right' }
  | { kind: 'early'; by: number; gone: boolean }
  | { kind: 'late'; by: number };
export function meaning(set: number, event: number, now: number): Meaning {
  const go = setOff(now, set), at = norm(event);
  if (go === at) return { kind: 'right' };
  return go < at ? { kind: 'early', by: at - go, gone: norm(set) < norm(now) } : { kind: 'late', by: go - at };
}
/** how far the big clock goes on in a try: to whichever comes later, Sunny Snail setting off or the event */
export const runTo = (set: number, event: number, now: number) => Math.max(setOff(now, set), norm(event));
/** how many times round the long hand goes between two times (a whole one is an hour) */
export const laps = (from: number, to: number) => (norm(to) - norm(from)) / 60;

/** the buddy's reading: at half past, the hour the short hand is going to */
export const buddyReads = (t: number) => (minuteOf(t) === 30 ? T(hourOf(t) + 1, 30) : norm(t));
/** the same idea when setting: half past is made with the short hand between the number before and the hour
 *  named, so half past 5 is set as half past 4 */
export const buddySets = (t: number) => (minuteOf(t) === 30 ? T(hourOf(t) - 1, 30) : norm(t));
/** Sunny Snail's reading: the long hand read as the hour hand, so the long hand on the 6 is "6 o'clock" */
export const palReads = (t: number) => T(minuteOf(t) / 5 || 12);

/** the lesson's times. `now` is the big clock when a try begins; `from` is where the little clock's hands
 *  stand when the child is asked, never where the answer has either hand. */
export const TIMES = {
  demo: [T(1), T(2), T(2, 30)],
  party: { now: T(12), event: T(3), from: T(7, 30) },
  friends: T(3, 30),
  home: { now: T(3, 30), event: T(5, 30), from: T(9) },
  supper: { now: T(5, 30), event: T(8, 30), from: T(2) },
  picnic: { now: T(12), event: T(1, 30), from: T(6) },
} as const;

/** the clip that says a time a child can set, after a result line that ends just before it: "four o'clock"
 *  (ep.clock.at.4) or "half past four" (ep.clock.half.4). The setting snaps to half hours, so there is one. */
export const timeClip = (t: number) => `ep.clock.${minuteOf(t) === 30 ? 'half' : 'at'}.${hourOf(t)}`;

/** where a number tapped on the big clock lies from the one its short hand has just gone past, the clock read
 *  from 12 o'clock on: 'found' for that number, 'behind' for one it went past before it (12 counts as 0),
 *  'ahead' for one it has not got to yet. */
export function tapSide(t: number, n: number): 'found' | 'behind' | 'ahead' {
  const h = hourOf(t) % 12, k = n % 12;
  return k === h ? 'found' : k < h ? 'behind' : 'ahead';
}

/** whether the big clock has to go back to the event when the child's time is set right: a run that went on
 *  past the event (Sunny Snail late) left it later; an early run stopped at the event and it still shows it. */
export const goesBack = (set: number, event: number, now: number) => runTo(set, event, now) !== norm(event);
