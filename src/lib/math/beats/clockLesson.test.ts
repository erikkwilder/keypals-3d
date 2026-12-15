// O'clock and Half Past played with a pretend child and a pretend world: every kind of child gets to the end, every
// time a child can set is tried on the big clock and gets its own result line and its own time said, the working
// starts from the child's own clock and leaves out what is already right, nothing gives an answer away before it's
// asked, and the lesson holds to the rules in docs/lesson-rules.md. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CLOCK_LESSON, CLOCK_LINES, CLOCK_SLIPS, TIME_CLIPS, type ClockWorld } from './clockLesson';
import type { Teller } from './types';
import { T, TIMES, goesBack, meaning, minuteOf, runTo, setOff, timeClip } from './clock';
import { handRight, handTarget } from '../../three/clockModel';
import { ALL_LINES, BEAT_LINES, CLOCK_TIMES } from '../../content/voice';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

type Drag = { wrong?: boolean; end: number | 'shown'; laps?: boolean };
/** a child: the times set, in order; each hand dragged (a wrong hand taken first, and where it ends, or Show me;
 *  none left: dragged right); the numbers tapped on the big clock; the hands tapped */
type Child = { sets: number[]; drags?: Drag[]; taps?: (number | 'shown')[]; hands?: ('short' | 'long' | 'shown')[] };
/** the things that move on the table, and where among its arguments each one's length in seconds is (-1: none) */
const MOVES: Record<string, number> = { bigIn: -1, littleIn: 1, partyIn: -1, turn: 2, run: 2, shade: 2, clear: 0 };
const C = (k: string) => `ep.clock.${k}`;
/** the lines whose pictures are the working shown */
const WORKING = ['right', 'show.with', 'alone.with', 'fixed', 'fixed.still', 'buddy.found', 'buddy.look', 'pal.found', 'pal.look', 'end.right', 'alone.fixed', 'alone.fixed.still',
  'one.right', 'one.show', 'one.show.back', 'next.right', 'next.show', 'next.show.back'].map(C);
const FRIENDS = [C('try.buddy'), C('try.pal')];
/** the lesson's lines, and its times said alone (kept apart from the lines, as the count words are) */
const LINES = [...BEAT_LINES, ...CLOCK_TIMES];
const norm = (t: number) => ((t % 720) + 720) % 720;
type Open = { kind: string; line: string; little: number; big: number; lit: Record<string, unknown>; rings: Record<string, number[]> };

function pretend(child: Child) {
  const log: string[] = [], apart: string[] = [], said: string[] = [], film: string[] = [], opened: Open[] = [], problems: string[] = [];
  let cue: number | null = null;
  const st = { big: 0, little: 0, lit: { big: null as unknown, little: null as unknown }, rings: { big: [] as number[], little: [] as number[] } };
  const text = (id: string) => LINES.find(l => l.id === id)?.text ?? id;
  const name = (t: number) => { const h = Math.floor(norm(t) / 60) || 12; return minuteOf(t) ? `half past ${h}` : `${h} o'clock`; };
  const open = (kind: string) => opened.push({ kind, line: said.at(-1) ?? '', little: st.little, big: st.big, lit: { ...st.lit }, rings: { big: [...st.rings.big], little: [...st.rings.little] } });
  const sides = (w: unknown) => (w === 'both' ? ['big', 'little'] : w === null ? ['big', 'little'] : [w as string]).filter(x => x === 'big' || x === 'little') as ('big' | 'little')[];
  const jobs: Record<string, (...a: never[]) => unknown> = {
    free: (on: boolean, _snap?: number, guide?: boolean) => {
      if (on) { open('set'); if (guide) { log.push('guide'); film.push("(a finger on the little clock's long hand shows it dragged round)"); } return st.little; }
      const s = child.sets.shift(); if (s === undefined) throw new Error('the lesson asked for more settings than this child has');
      st.little = s; log.push(`set ${s}`); film.push(`(the child drags the little clock's hands to ${name(s)}, then taps Done)`);
      return s;
    },
    dragHand: async (hand: 'short' | 'long', to: number, slip: 'twelve' | 'three' | 'six' | 'half') => {
      open('drag');
      const d = child.drags?.shift() ?? { end: norm(handTarget(st.little, hand, to)) };
      if (d.wrong) { const id = CLOCK_SLIPS.clock[slip]; if (!log.includes(`slip ${id}`)) { log.push(`slip ${id}`); film.push(`(the child takes the other hand, which shakes; heard: ${text(id)})`); } }
      if (d.end === 'shown') { st.little = norm(handTarget(st.little, hand, to)); log.push(`drag(${hand}) shown`); film.push(`(the child taps Show me: the ${hand} hand turns, and the little clock shows ${name(st.little)})`); return 'shown'; }
      if (!handRight(d.end, hand, to)) throw new Error(`a drag of the ${hand} hand can't end at ${d.end}`);
      if (hand === 'long' && !d.laps && Math.abs(d.end - st.little) > 30 && Math.abs(d.end - st.little) < 690) throw new Error(`the long hand can't take the clock from ${st.little} to ${d.end}`);
      st.little = norm(d.end); log.push(`drag(${hand}) ${d.end}`); film.push(`(the child drags the ${hand} hand: the little clock shows ${name(st.little)})`);
      return 'done';
    },
    tapNumber: async (want: number) => {
      open('number');
      const x = child.taps?.shift() ?? want; log.push(`tap ${x}`); film.push(x === 'shown' ? '(the child taps Show me)' : `(the child taps the ${x} on the big clock)`);
      return x === 'shown' ? { kind: 'shown' } : x === want ? { kind: 'found', n: x } : { kind: 'missed', n: x };
    },
    tapHand: async () => {
      open('hour');
      const h = child.hands?.shift() ?? 'short'; log.push(`hand ${h}`); film.push(h === 'shown' ? '(the child taps Show me)' : `(the child taps the big clock's ${h} hand)`);
      return h === 'shown' ? 'shown' : h === 'short' ? 'found' : 'missed';
    },
  };
  const world = new Proxy({} as ClockWorld, {
    get: (_, k: string) => {
      if (k === 'bigNow') return st.big;
      if (k === 'littleNow') return st.little;
      if (k in jobs) return jobs[k];
      return (...a: unknown[]) => {
        const at = MOVES[k] ?? -1, over = at >= 0 ? (a[at] as number | undefined) : undefined, args = at >= 0 ? a.slice(0, at) : a;
        while (args.length && args.at(-1) === undefined) args.pop();
        const l = `${k}(${args.map(x => JSON.stringify(x)).join(',')})`;
        if (k === 'bigIn') st.big = norm(a[0] as number);
        if (k === 'littleIn') st.little = norm(a[0] as number);
        if (k === 'turn') st[a[0] as 'big' | 'little'] = norm(a[1] as number);
        if (k === 'run') st.big = norm(a[0] as number);
        if (k === 'light' && a[0] !== 'card') for (const s of sides(a[0])) st.lit[s] = a[0] === null ? null : a[1];
        if (k === 'ring') for (const s of sides(a[0])) st.rings[s] = a[0] === null ? [] : ((a[1] as number[] | null) ?? []);
        if (k === 'match' && a[0] && st.big !== st.little) problems.push(`the clocks ring together but show ${st.big} and ${st.little}, in ${said.at(-1)}`);
        if (cue == null && k in MOVES) apart.push(l);
        log.push(cue == null ? l : `show ${l}`);
        film.push(cue == null ? `(picture: ${l})` : `   (picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${l})`);
        return Promise.resolve();
      };
    },
  });
  const speak = (id: string) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${text(id)}`); };
  const teller: Teller = {
    say: async id => { speak(id); },
    sayWith: async (id, cues) => { speak(id); log.push('(with pictures)'); for (const [s, act] of [...cues].sort((x, y) => x[0] - y[0])) { cue = s; await act(); } cue = null; },
    num: async () => { throw new Error('this lesson has no number questions'); },
    pick: async () => { throw new Error('this lesson has no choices'); },
    hands: async (words, job) => { film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async ms => { log.push('wait'); film.push(`(nothing moves and nothing is said for ${ms / 1000} s)`); },
    buddy: () => {}, pal: m => { log.push(`pal ${m}`); }, beat: () => {},
    myBet: b => { log.push(`bet ${b}`); if (b) film.push(`(a card at the side: ${b})`); },
    thought: (w, t) => { log.push(`${w} thinks ${t}`); if (t) film.push(`(a thought over ${w === 'pal' ? "Sunny Snail's" : "the buddy's"} head: ${t})`); },
  };
  return { log, said, world, teller, film, apart, opened, problems };
}
const ASKS = /^(set |drag\(|tap |hand )/;
/** The run as the rules see it: the big clock's run in a try line, and a friend's time put on the little clock, are
 *  tries; a working line's pictures are the answer, shown while it is said (so read as shown, then said) */
const stepsOf = (log: string[]): Step[] => {
  const out: Step[] = [];
  let line = '';
  for (const l of log) {
    if (l.startsWith('say ')) { line = l.slice(4); out.push({ k: 'say', v: line }); continue; }
    if (l.startsWith('go ')) { out.push({ k: 'go', v: l.slice(3) }); continue; }
    if (ASKS.test(l)) { out.push({ k: 'ask', v: l }); continue; }
    if (!l.startsWith('show ')) continue;
    const v = l.slice(5);
    const act = (/^run\(/.test(v) && /\.try\./.test(line)) || (/^turn\("little"/.test(v) && FRIENDS.includes(line));
    if (act) out.push({ k: 'act', v });
    else if (WORKING.includes(line)) {
      const i = out.length - 1;
      if (out[i] && (out[i].k === 'say' || out[i].k === 'answer')) out.splice(out.map(x => x.k).lastIndexOf('say'), 0, { k: 'answer', v }); else out.push({ k: 'answer', v });
    } else out.push({ k: 'show', v });
  }
  return out;
};
/** The run as the screen shows it, for rule 37 */
const screenOf = (log: string[]): Step[] => {
  const out: Step[] = [];
  for (const l of log) {
    if (l === '(with pictures)') out[out.length - 1].shown = true;
    else if (l.startsWith('say ')) out.push({ k: 'say', v: l.slice(4) });
    else if (l.startsWith('show ')) out.push({ k: 'show', v: l.slice(5) });
    else if (l.startsWith('go ')) out.push({ k: 'go', v: l });
    else if (ASKS.test(l)) out.push({ k: 'ask', v: l });
    else if (/^\w+\(/.test(l) && !/^\w+\((null|false)?\)$/.test(l)) out.push({ k: 'act', v: l });
  }
  return out;
};
const said = (id: string) => LINES.find(l => l.id === id)?.said ?? '';
const shown = (id: string) => LINES.find(l => l.id === id)?.text ?? '';
const wordsOf = (id: string) => shown(id).split(/\s+/).length;
const announces = /^ep\.clock\.try\./;

const RIGHT: Child = { sets: [T(3), T(5, 30)], taps: [3], hands: ['short'] };
const WRONG: Child = { sets: [T(3, 30), T(6), T(8), T(9)], drags: [{ wrong: true, end: T(4) }, { wrong: true, end: T(3) }, { wrong: true, end: T(6, 30) }, { wrong: true, end: T(5, 30) }],
  taps: [4, 2], hands: ['long', 'long'] };
const SHOWN: Child = { sets: [T(7, 30), T(9), T(8, 30)], drags: [{ end: 'shown' }, { end: 'shown' }, { end: 'shown' }, { end: 'shown' }], taps: ['shown'], hands: ['shown'] };
const KIDS: Record<string, Child> = {
  'right every time': RIGHT, 'wrong every time': WRONG, 'one who taps Show me in every job': SHOWN,
  "4 o'clock first": { sets: [T(4), T(5, 30)] },
  "2 o'clock first": { sets: [T(2), T(5, 30)] },
  'half past 2 first': { sets: [T(2, 30), T(5, 30)], drags: [{ end: T(3) }] },
  'half past 3 first, the long hand dragged back': { sets: [T(3, 30), T(5, 30)], drags: [{ end: T(3) }] },
  'one whose first tap is on the 2': { sets: [T(3), T(5, 30)], taps: [2, 3] },
  'one who taps Done without moving a hand': { sets: [T(7, 30), T(5, 30)] },
  "12 o'clock first": { sets: [T(12), T(5, 30)] },
  'half past 11 first': { sets: [T(11, 30), T(5, 30)] },
  "3 o'clock alone, then supper right": { sets: [T(3), T(3), T(8, 30)] },
  'half past 3 alone': { sets: [T(3), T(3, 30), T(8, 30)] },
  'half past 4 alone, as the buddy reads': { sets: [T(3), T(4, 30), T(8, 30)] },
  'late for supper, then right': { sets: [T(3), T(6), T(9), T(8, 30)] },
  'half past 7 for supper, twice': { sets: [T(3), T(6), T(7, 30), T(7, 30)] },
};
const NEXT_DAY: Child[] = [{ sets: [T(1, 30)] }, { sets: [T(2)] }, { sets: [T(12, 30)] }, { sets: [T(6)] }];
const run = async (c: Child) => { const p = pretend(structuredClone(c)); const notes = await CLOCK_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const day2 = async (c: Child) => { const p = pretend(structuredClone(c)); await CLOCK_LESSON.check(p.teller, p.world, { first: T(3) }); return p; };
const after = (ids: string[], id: string) => ids[ids.indexOf(id) + 1];

describe('the lesson, played by every kind of child', () => {
  for (const [n, kid] of Object.entries(KIDS)) it(`a child who is ${n}: every try named and explained, every answer waits, nothing still too long`, async () => {
    const p = await run(kid);
    expect(scriptProblems({ steps: stepsOf(p.log), announces })).toEqual([]);
    expect(stillStretches(screenOf(p.log), wordsOf)).toEqual([]);
    expect(p.problems).toEqual([]);
    // rule 45: no move outside a line (everything leaves inside the closing line)
    expect(p.apart).toEqual([]);
    expect(p.said.at(-1)).toBe(C('off'));
  });
  it('the next day too: right, late, early, and a time that has already come', async () => {
    for (const kid of NEXT_DAY) {
      const p = await day2(kid);
      expect(scriptProblems({ steps: stepsOf(p.log), announces })).toEqual([]);
      expect(stillStretches(screenOf(p.log), wordsOf)).toEqual([]);
      expect(p.problems).toEqual([]);
      // (a stop kept: the clocks leave after the last line)
      expect(p.apart).toEqual(['clear()']);
      const set = kid.sets[0], m = meaning(set, TIMES.picnic.event, TIMES.picnic.now);
      if (m.kind === 'right') expect(p.said).toContain(C('next.right'));
      else {
        expect(p.said).toContain(C(m.kind === 'early' ? 'go.early' : 'go.late')); expect(after(p.said, C(m.kind === 'early' ? 'go.early' : 'go.late'))).toBe(timeClip(set));
        // the child's own hands, then the answer, the big clock going back first (said) when it has gone past
        expect(after(p.said, timeClip(set))).toBe(C(minuteOf(set) ? 'next.half' : Math.floor(set / 60) === 1 ? 'next.hour' : 'next.oclock'));
        expect(p.said).toContain(C(goesBack(set, TIMES.picnic.event, TIMES.picnic.now) ? 'next.show.back' : 'next.show'));
        // no second try on the next day
        expect(p.said.filter(x => x === C('try.check'))).toHaveLength(1);
      }
    }
    expect((await day2(NEXT_DAY[1])).said).toContain(C('at.2'));
    expect((await day2(NEXT_DAY[2])).said).toContain(C('half.12'));
  });
  it('keeps the times this child set', async () => {
    expect((await run(RIGHT)).notes).toEqual({ first: T(3), alone: T(5, 30) });
    expect((await run(WRONG)).notes).toEqual({ first: T(3, 30), alone: T(6) });
  });
});

describe('every time a child can set', () => {
  const HALF_HOURS = Array.from({ length: 24 }, (_, i) => i * 30);
  it('is tried on the first try with its own result line, and its own time said after a line that ends before it', async () => {
    for (const set of HALF_HOURS) {
      const p = await run({ sets: [set, T(5, 30)] }), m = meaning(set, T(3), T(12));
      const id = set === T(3) ? 'right' : set === T(2, 30) ? 'early.half' : set === T(3, 30) ? 'late.half' : m.kind === 'early' ? 'early' : 'late';
      expect(p.said, String(set)).toContain(C(id));
      if (shown(C(id)).endsWith(':')) expect(after(p.said, C(id)), String(set)).toBe(timeClip(set));
      expect(p.said.filter(x => TIME_CLIPS.includes(x)), String(set)).toEqual(shown(C(id)).endsWith(':') ? [timeClip(set)] : []);
      // the big clock runs to the later of Sunny Snail going and the party, and sends Sunny Snail at the setting
      expect(p.log, String(set)).toContain(`show run(${runTo(set, T(3), T(12))},${JSON.stringify({ go: setOff(T(12), set), at: T(3), event: 'start' })})`);
      // the working by the child's own clock: credit for a long hand on the 12, else the long hand dragged first
      if (set !== T(3)) {
        expect(p.said.includes(C('show.oclock')), String(set)).toBe(minuteOf(set) === 0);
        expect(p.said.includes(C('show')), String(set)).toBe(minuteOf(set) === 30);
        expect(p.said.includes(C('fixed')), String(set)).toBe(goesBack(set, T(3), T(12)));
        expect(p.said.includes(C('fixed.still')), String(set)).toBe(!goesBack(set, T(3), T(12)));
        if (goesBack(set, T(3), T(12))) expect(p.log.slice(p.log.indexOf(`say ${C('fixed')}`))).toContain('show turn("big",180)');
        else expect(p.log.slice(p.log.indexOf(`say ${C('fixed.still')}`), p.log.indexOf('go Next', p.log.indexOf(`say ${C('fixed.still')}`)))).not.toContain('show turn("big",180)');
      }
    }
  });
  it('is tried at home time too: a time that has already come, half past 3 itself included, sends Sunny Snail home at once', async () => {
    for (const set of HALF_HOURS) {
      const p = await run({ sets: [T(3), set, T(8, 30)] }), home = TIMES.home, m = meaning(set, home.event, home.now);
      const id = set === home.event ? 'end.right' : setOff(home.now, set) === home.now ? 'end.gone' : m.kind === 'early' ? 'end.early' : 'end.late';
      expect(p.said, String(set)).toContain(C(id));
      if (id !== 'end.right') {
        expect(after(p.said, C(id)), String(set)).toBe(timeClip(set));
        expect(p.said.includes(C('alone.half')), String(set)).toBe(minuteOf(set) === 30);
        expect(p.said.includes(C('alone.show')), String(set)).toBe(minuteOf(set) === 0);
        expect(p.said.includes(C('alone.fixed')), String(set)).toBe(goesBack(set, home.event, home.now));
        // one more, only after a wrong home time
        expect(p.said, String(set)).toContain(C('one'));
      } else expect(p.said).not.toContain(C('one'));
    }
    const at330 = await run(KIDS['half past 3 alone']);
    expect(at330.said).toContain(C('end.gone')); expect(after(at330.said, C('end.gone'))).toBe(C('half.3'));
  });
  it('the short hand step is left out when the long hand step already made the answer, both ways round', async () => {
    const back = await run(KIDS['half past 3 first, the long hand dragged back']), fwd = await run(KIDS['half past 2 first']), on = await run(WRONG);
    for (const p of [back, fwd]) expect(p.said).not.toContain(C('show.short'));
    expect(back.said).toContain(C('fixed')); expect(fwd.said).toContain(C('fixed.still'));
    // either way round, the line after the drag says the short hand went with it
    for (const p of [back, fwd]) expect(after(p.said, C('show'))).toBe(C('show.with'));
    // half past 3, the long hand dragged on: the short hand went on off the 3, and that is said before it is asked for
    expect(on.said).toContain(C('show.on')); expect(on.said).not.toContain(C('show.short'));
    expect((await run(KIDS["4 o'clock first"])).said).toContain(C('show.oclock'));
    // the long hand dragged round and round (or Show me after that) left the short hand on the 6, not the 4: it is simply asked for
    const far = await run({ sets: [T(3, 30), T(5, 30)], drags: [{ end: T(6), laps: true }] });
    expect(far.said).not.toContain(C('show.on')); expect(after(far.said, C('show'))).toBe(C('show.short'));
    expect((await run({ sets: [T(7, 30), T(5, 30)] })).said).toContain(C('show.short'));
    const alone = await run({ sets: [T(3), T(6), T(8, 30)], drags: [{ end: T(5, 30) }] });
    expect(alone.said).toContain(C('alone.show')); expect(alone.said).not.toContain(C('alone.short')); expect(after(alone.said, C('alone.show'))).toBe(C('alone.with'));
  });
  it('a child who tapped Done without moving a hand set half past 7, and hears so', async () => {
    const p = await run(KIDS['one who taps Done without moving a hand']);
    expect(p.said).toContain(C('late')); expect(after(p.said, C('late'))).toBe(C('half.7'));
  });
});

describe('supper', () => {
  it('after a miss is shown, the child sets it once more, the clocks put back first; a second miss is shown, and the lesson goes on', async () => {
    const w = await run(WRONG), r = await run(KIDS['late for supper, then right']), twice = await run(KIDS['half past 7 for supper, twice']);
    for (const p of [w, r, twice]) {
      expect(p.said.filter(x => x === C('one.again'))).toHaveLength(1);
      // the line before the run is heard once: the second try runs the big clock without it
      expect(p.said.filter(x => x === C('try.one'))).toHaveLength(1);
      const i = p.log.indexOf(`say ${C('one.again')}`), j = p.log.findIndex((l, k) => k > i && l.startsWith('set '));
      expect(p.log.slice(i, j)).toContain('show turn("little",120)'); expect(p.log.slice(i, j)).toContain('show turn("big",330)');
    }
    expect(r.said).toContain(C('one.right'));
    // 8 o'clock: the right hour, then the long hand; 9 o'clock: late, so the big clock goes back first
    expect(after(w.said, C('at.8'))).toBe(C('one.hour')); expect(w.said).toContain(C('one.show')); expect(w.said).toContain(C('one.show.back'));
    expect(after(twice.said, C('half.7'))).toBe(C('one.half'));
    expect(after(r.said, C('at.9'))).toBe(C('one.oclock'));
  });
  it('a finger shows the long hand dragged round on the first setting only', async () => {
    const { log } = await run(WRONG);
    expect(log.filter(l => l === 'guide')).toHaveLength(1);
    expect(log.indexOf('guide')).toBeGreaterThan(log.indexOf(`say ${C('turn')}`)); expect(log.indexOf('guide')).toBeLessThan(log.indexOf(`say ${C('try.you')}`));
  });
});

describe('the friends and the taps', () => {
  it('each friend\'s time is put on the little clock and stands before its question', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid);
      for (const [line, ask, t] of [['try.buddy', 'buddy.ask', T(4, 30)], ['try.pal', 'pal.ask', T(6)]] as const) {
        const i = log.indexOf(`say ${C(line)}`), j = log.indexOf(`say ${C(ask)}`);
        expect(log.slice(i, j)).toContain(`show turn("little",${t})`);
        expect(log.slice(i, j)).toContain('wait');
      }
    }
  });
  it('a first wrong tap gets its hint by the side it fell on, a second the look', async () => {
    const p = await run(WRONG);
    expect(p.said).toContain(C('buddy.ahead')); expect(p.said).toContain(C('buddy.look')); expect(p.said).not.toContain(C('buddy.found'));
    expect(p.said).toContain(C('pal.hint')); expect(p.said).toContain(C('pal.look'));
    // the hints light what they name: the short hand and the 4 (never the 3), the long hand and the 6
    const i = p.log.indexOf(`say ${C('buddy.ahead')}`), ahead = p.log.slice(i, p.log.findIndex((l, k) => k > i && l.startsWith('tap ')));
    expect(ahead).toContain('show light("big","short")'); expect(ahead).toContain('show ring("big",[4])'); expect(ahead.join(' ')).not.toContain('[3');
    const hint = p.log.slice(p.log.indexOf(`say ${C('pal.hint')}`));
    expect(hint).toContain('show light("big","long")'); expect(hint).toContain('show ring("big",[6])');
    const q = await run(KIDS['one whose first tap is on the 2']);
    expect(q.said).toContain(C('buddy.behind')); expect(q.said).toContain(C('buddy.found'));
  });
  it('each wrong hand\'s line is heard once at most', async () => {
    const { log } = await run(WRONG);
    for (const id of Object.values(CLOCK_SLIPS.clock)) expect(log.filter(l => l === `slip ${id}`)).toHaveLength(1);
  });
});

describe('nothing gives an answer away', () => {
  it('when a setting opens neither hand of the little clock is where the answer has it, and the big clock doesn\'t show it', async () => {
    const answers: Record<string, number> = { [C('turn')]: T(3), [C('alone')]: T(5, 30), [C('one')]: T(8, 30), [C('one.again')]: T(8, 30), [C('check')]: T(1, 30) };
    for (const kid of [...Object.values(KIDS)]) for (const o of (await run(kid)).opened.filter(x => x.kind === 'set')) {
      const a = answers[o.line];
      expect(a, o.line).toBeDefined();
      expect(handRight(o.little, 'long', a), o.line).toBe(false); expect(handRight(o.little, 'short', a), o.line).toBe(false);
      expect(o.big, o.line).not.toBe(a);
    }
    for (const o of (await day2(NEXT_DAY[0])).opened.filter(x => x.kind === 'set')) { expect(handRight(o.little, 'long', T(1, 30))).toBe(false); expect(o.big).not.toBe(T(1, 30)); }
  });
  it('nothing rings the 3 or lights the short hand when the number tap opens, and no hand is lit when the hand tap opens', async () => {
    for (const kid of Object.values(KIDS)) for (const o of (await run(kid)).opened) {
      if (o.kind === 'number') { expect(o.rings.big).not.toContain(3); expect(o.lit.big).toBeNull(); }
      if (o.kind === 'hour') expect(o.lit.big).toBeNull();
    }
  });
});

describe('the right child\'s path', () => {
  it('is under 400 words', async () => {
    const { said: ids } = await run(RIGHT), n = ids.reduce((s, id) => s + wordsOf(id), 0);
    console.log(`the right child hears ${ids.length} lines, ${n} words, about ${Math.round(n / 2.6)} s of speech`);
    expect(n).toBeLessThan(400);
  });
});

describe('the words', () => {
  const ours = LINES.filter(l => l.id.startsWith('ep.clock.'));
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(ours.map(l => l.id).sort()).toEqual([...CLOCK_LINES].sort());
    expect(CLOCK_LINES).toHaveLength(92); expect(TIME_CLIPS).toHaveLength(24);
    for (const id of CLOCK_LINES) expect(ALL_LINES.some(l => l.id === id), id).toBe(true);
    expect(CLOCK_TIMES.map(l => l.id)).toEqual(TIME_CLIPS);
  });
  it('can stand up to the words rules: 6 to 40 words (a time alone excepted), a tag on every spoken form, no digit or colon spoken', () => {
    expect(lineProblems(ours.filter(l => !TIME_CLIPS.includes(l.id)))).toEqual([]);
    for (const id of CLOCK_LINES) {
      expect(said(id), id).toMatch(/^\[[^\]]+\] /);
      expect(said(id), id).not.toMatch(/[\d:]/);
      if (TIME_CLIPS.includes(id)) continue;
      const n = said(id).replace(/\[[^\]]*\]/g, '').trim().split(/\s+/).length;
      expect(n, id).toBeGreaterThanOrEqual(6); expect(n, id).toBeLessThanOrEqual(40);
    }
  });
  it('every line after a mistake is said lightly and kindly, and no line says what the lesson never says', () => {
    for (const k of ['early', 'early.half', 'late', 'late.half', 'show', 'show.oclock', 'buddy.ahead', 'buddy.behind', 'buddy.look', 'pal.hint', 'pal.look', 'end.gone', 'end.early',
      'end.late', 'alone.show', 'alone.half', 'go.early', 'go.late', 'one.hour', 'one.half', 'one.oclock', 'next.hour', 'next.half', 'next.oclock', 'slip.twelve', 'slip.three', 'slip.six', 'slip.half']) expect(said(C(k)), k).toMatch(/^\[lightly, kindly\]/);
    for (const id of CLOCK_LINES) for (const f of [shown(id), said(id)]) expect(f, id).not.toMatch(/big hand|little hand|sets? off|your long hand|read the long hand|this time|let's put|\[gently\]/i);
  });
  it('writes the script out for a cold read, when asked (rule 21)', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const parts: string[] = [];
    for (const [who, kid] of [['A CHILD WHO IS WRONG EVERY TIME', WRONG], ['A CHILD WHO IS RIGHT EVERY TIME', RIGHT], ["A CHILD WHO SETS 4 O'CLOCK FIRST AND HALF PAST 4 AT HOME TIME", { sets: [T(4), T(4, 30), T(8, 30)] }],
      ['A CHILD WHO TAPS SHOW ME IN EVERY JOB', SHOWN], ['A CHILD WHO SETS HALF PAST 2 FIRST', KIDS['half past 2 first']],
      ['A CHILD WHO SETS HALF PAST 3 FIRST AND DRAGS THE LONG HAND BACK', KIDS['half past 3 first, the long hand dragged back']],
      ['A CHILD WHOSE FIRST TAP IS ON THE 2', KIDS['one whose first tap is on the 2']], ['A CHILD WHO IS LATE FOR SUPPER, THEN RIGHT', KIDS['late for supper, then right']],
      ['A CHILD WHO SETS HALF PAST 7 FOR SUPPER TWICE', KIDS['half past 7 for supper, twice']]] as [string, Child][]) {
      const p = await run(kid);
      parts.push(who, '', ...p.film, '', '');
    }
    for (const [who, kid] of [['THE NEXT DAY, RIGHT', NEXT_DAY[0]], ['THE NEXT DAY, LATE', NEXT_DAY[1]], ['THE NEXT DAY, EARLY', NEXT_DAY[2]], ['THE NEXT DAY, 6 O\'CLOCK', NEXT_DAY[3]]] as const) parts.push(who, '', ...(await day2(kid)).film, '', '');
    writeFileSync(out.replace(/(\.txt)?$/, '.clock$1'), parts.join('\n'));
  });
});
