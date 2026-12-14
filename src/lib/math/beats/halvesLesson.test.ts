// Equal Parts played with a pretend child and a pretend world: every kind of child gets to the end, every cut
// and every pick is acted out, nothing is said or shown that gives an answer away before it's asked, the last
// sandwich comes again whole until it is cut through the middle, and the lesson holds to the rules in
// docs/lesson-rules.md. (The film itself is checked by playing it, by eye.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { HALVES_LESSON, HALVES_LINES, HALVES_SLIPS, type HalvesWorld } from './halvesLesson';
import type { Teller } from './types';
import { PLACES, lastSandwich, type Go } from './halves';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** a child: what each cut job gets (a place, or Show me), in order, and the picks */
type Child = { cuts: (number | 'shown')[]; picks: string[] };
/** the things that move on the table, and where among its arguments each one's length in seconds is (-1: none) */
const MOVES: Record<string, number> = { thingIn: 1, cutAt: 2, serve: 0, lay: 0, unlay: 0, join: 0, quarterOnHalf: 0, quarterBack: -1, thingOut: -1, plates: -1, uncut: -1, eat: -1, pretend: -1 };
/** the real tries: parts put on top of each other, and a quarter laid on a half */
const TRY = /^(lay|quarterOnHalf)\(/;
const H = (k: string) => `ep.halves.${k}`;
/** the lines that show the working */
const WORKING = ['why.right', 'why.wrong', 'why.so', 'four.why', 'four.redo.down', 'four.redo.side', 'four.fix', 'four.so', 'alone.miss', 'alone.so', 'alone.right', 'one.miss', 'one.shown', 'one.right', 'one.right.marked'].map(H);
type Open = { dir: string; lit: unknown; over: boolean; dot: boolean; cuts: number; knife: unknown; line: string };

function pretend(child: Child) {
  const log: string[] = [], apart: string[] = [], said: string[] = [], film: string[] = [], opened: Open[] = [], problems: string[] = [];
  let cue: number | null = null;
  let st = { lit: null as unknown, over: false, dot: false, cuts: 0, knife: null as unknown, matched: false };
  /** where the parts are: together on the table, one on each plate, or in a pile */
  let where: 'table' | 'plates' | 'pile' = 'table';
  const text = (id: string) => BEAT_LINES.find(l => l.id === id)?.text ?? id;
  const way = (d: string) => (d === 'down' ? 'up and down' : 'side to side');
  const world = new Proxy({} as HalvesWorld, {
    get: (_, k: string) => {
      if (k === 'cut') return async (dir: string, hint: number | null, offer?: boolean) => {
        opened.push({ dir, ...st, line: said.at(-1) ?? '' });
        if (/tap Show me/.test(text(said.at(-1) ?? '')) && !offer) problems.push(`"You can tap Show me" said, but Show me is not there at once, after ${said.at(-1)}`);
        const c = child.cuts.shift(); if (c === undefined) throw new Error('the lesson asked for more cuts than this child has');
        log.push(`cut(${dir}) ${c}`);
        film.push(c === 'shown' ? `(the child taps Show me${hint == null ? '' : `, and the knife cuts ${way(dir)} through the middle`})` : `(the child taps: the knife cuts ${way(dir)} at place ${c} of 5)`);
        if (c !== 'shown' || hint != null) st.cuts++;
        return c;
      };
      return (...a: unknown[]) => {
        const at = MOVES[k] ?? -1, over = at >= 0 ? (a[at] as number | undefined) : undefined, args = at >= 0 ? a.slice(0, at) : a;
        while (args.length && args.at(-1) === undefined) args.pop();
        const l = `${k}(${args.map(x => JSON.stringify(x)).join(',')})`;
        // (what is on the table, for the checks on a job as it opens)
        if (k === 'thingIn' || k === 'thingOut') st = { ...st, lit: null, over: false, dot: false, cuts: k === 'thingIn' && a[2] === 4 ? 2 : 0, matched: false };
        if (k === 'light') st.lit = a[0];
        if (k === 'markMiddle') st.dot = !!a[0];
        if (k === 'knife') st.knife = a[0];
        if (k === 'cutAt') st.cuts++;
        if (k === 'uncut') st.cuts = 0;
        if (['serve', 'lay', 'unlay', 'join', 'cutAt', 'uncut', 'quarterOnHalf'].includes(k)) st.over = false;
        if (['lay', 'unlay', 'join'].includes(k)) st.matched = false;
        if (k === 'match') st.matched = !!a[0];
        if (k === 'thingIn' || k === 'join' || k === 'quarterOnHalf') where = 'table';
        if (k === 'serve' && where === 'table') where = 'plates';
        if (k === 'lay') where = 'pile';
        if (k === 'unlay' && where === 'pile') where = 'plates';
        if (k === 'lightCut' && a[0] && where !== 'table') problems.push(`a cut lit where the parts are not together on the table (it would lie on the bare cloth), in ${said.at(-1)}`);
        if (k === 'label' && a[0] && where !== 'table') problems.push(`a name on parts that are apart, in ${said.at(-1)}`);
        if (k === 'showOver') { st.over = !!a[0]; if (a[0] && st.matched) problems.push(`a ring on a match, in ${said.at(-1)}`); }
        if (cue == null && k in MOVES) apart.push(l);
        log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
        film.push(cue == null ? `(picture: ${l})` : `   (picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${l})`);
        return Promise.resolve();
      };
    },
  });
  const speak = (id: string) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${text(id)}`); };
  const teller: Teller = {
    say: async id => { speak(id); },
    sayWith: async (id, cues) => {
      speak(id); log.push('(with pictures)'); for (const [s, act] of [...cues].sort((x, y) => x[0] - y[0])) { cue = s; await act(); } cue = null;
      if (/each friend gets/i.test(text(id)) && where === 'pile') problems.push(`each friend gets a part, but they are still in a pile, in ${id}`);
    },
    num: async () => { throw new Error('this lesson has no number questions'); },
    pick: async (q, choices, id) => { if (id) speak(id); const p = child.picks.shift() ?? choices[0].id; if (!choices.some(c => c.id === p)) throw new Error(`no choice ${p}`); log.push(`pick ${p}`); film.push(`(asked "${q}" with the choices ${choices.map(c => c.text).join(' / ')}: the child picks ${choices.find(c => c.id === p)!.text})`); return p as never; },
    hands: async (words, job) => { film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async ms => { film.push(`(nothing moves and nothing is said for ${ms / 1000} s)`); },
    buddy: () => {}, pal: m => { log.push(`pal ${m}`); }, myBet: () => {}, beat: () => {},
    thought: (w, t) => {
      if (t) { log.push(`${w} thinks ${t}`); film.push(`(a thought over ${w === 'pal' ? "Sprout Bunny's" : "the buddy's"} head: ${t})`); }
      else if (cue != null) { log.push(`${w} thinks nothing`); film.push(`   (${cue} s into that line, the thought over ${w === 'pal' ? "Sprout Bunny's" : "the buddy's"} head goes)`); }
    },
  };
  return { log, said, world, teller, film, apart, opened, problems };
}
/** The run as the rules see it: a pile or a quarter laid on a half is a try; a working line's pictures are the answer. */
const stepsOf = (log: string[]): Step[] => {
  // (a working line's pictures are the answer, shown while it is said: so the rules read them as shown and then
  // said, the answer and then the words about it)
  const out: Step[] = [];
  for (const s of stepsIn(log)) {
    const i = out.length - 1;
    if (s.k === 'answer' && out[i] && (out[i].k === 'say' || out[i].k === 'answer') && WORKING.includes(sayOf(out))) {
      const at = out.map(x => x.k).lastIndexOf('say');
      out.splice(at, 0, s);
    } else out.push(s);
  }
  return out;
};
const sayOf = (steps: Step[]) => steps.filter(x => x.k === 'say').at(-1)?.v ?? '';
const stepsIn = (log: string[]): Step[] => {
  let line = '';
  return log.flatMap((l): Step[] => {
    if (l.startsWith('say ')) { line = l.slice(4); return [{ k: 'say', v: line }]; }
    if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
    if (l.startsWith('pick ') || l.startsWith('cut(')) return [{ k: 'ask', v: l }];
    const inLine = l.startsWith('show ') || TRY.test(l), v = l.replace(/^show /, '');
    if (!inLine) return [];
    if (WORKING.includes(line)) return [{ k: 'answer', v }];
    return [{ k: TRY.test(v) ? 'act' : 'show', v }];
  });
};
/** The run as the screen shows it, for rule 37 */
const screenOf = (log: string[]): Step[] => {
  const out: Step[] = [];
  for (const l of log) {
    if (l === '(with pictures)') out[out.length - 1].shown = true;
    else if (l.startsWith('say ')) out.push({ k: 'say', v: l.slice(4) });
    else if (l.startsWith('show ')) out.push({ k: 'show', v: l.slice(5) });
    else if (l.startsWith('go ')) out.push({ k: 'go', v: l });
    else if (l.startsWith('pick ') || l.startsWith('cut(')) out.push({ k: 'ask', v: l });
    else if (/^\w+\(/.test(l) && (!/^\w+\((null|false)?\)$/.test(l) || l === 'eat()')) out.push({ k: 'act', v: l });
  }
  return out;
};
const said = (id: string) => BEAT_LINES.find(l => l.id === id)?.said ?? '';
const wordsOf = (id: string) => (BEAT_LINES.find(l => l.id === id)?.text ?? '').split(/\s+/).length;
const announces = /^ep\.halves\.(try\.|demo$)/;

const RIGHT: Child = { cuts: [3, 3, 3], picks: ['no', 'half'] };
const WRONG: Child = { cuts: [2, 2, 4, 1, 5, 4, 2, 3], picks: ['yes', 'quarter'] };
const misses = (n: number): Child => ({ cuts: [2, 2, 4, 1, 5, ...Array<number>(n).fill(4), 3], picks: ['yes', 'quarter'] });
const KIDS: Record<string, Child> = {
  'right every time': RIGHT, 'wrong every time': WRONG,
  'right, then wrong on 4 parts, then right alone': { cuts: [3, 2, 4, 3, 3], picks: ['no', 'half'] },
  'wrong first, then right on 4 parts': { cuts: [4, 3, 3], picks: ['no', 'half'] },
  'partly right (up and down through the middle)': { cuts: [3, 3, 2, 3, 3], picks: ['no', 'half'] },
  'partly right (side to side through the middle)': { cuts: [3, 5, 3, 3, 3], picks: ['no', 'half'] },
  'partly right alone too': { cuts: [3, 3, 2, 3, 1, 3], picks: ['no', 'same'] },
  'one who picks The same': { cuts: [3, 3, 3], picks: ['no', 'same'] },
  'one who taps Show me in every job': { cuts: ['shown', 'shown', 'shown', 'shown', 'shown', 'shown', 3], picks: ['no', 'half'] },
  'Show me on the last sandwich, then two misses': { cuts: [2, 2, 4, 1, 5, 'shown', 4, 2, 3], picks: ['yes', 'quarter'] },
  'one who misses the last sandwich five times': misses(5),
  'Show me on the up and down cut, then a side to side miss, then right alone': { cuts: [3, 'shown', 4, 3, 3], picks: ['no', 'half'] },
  'a miss up and down, then Show me side to side; alone the other way round': { cuts: [3, 2, 'shown', 'shown', 4, 3], picks: ['no', 'half'] },
  'Show me on the first pancake, then right on 4 parts': { cuts: ['shown', 3, 3], picks: ['no', 'half'] },
};
const NEXT_DAY: Child[] = [{ cuts: [3, 3], picks: ['quarter'] }, { cuts: [2, 2], picks: ['half'] }, { cuts: [3, 4], picks: ['quarter'] }, { cuts: ['shown', 'shown'], picks: ['half'] },
  { cuts: ['shown', 4], picks: ['quarter'] }];
const run = async (c: Child) => { const p = pretend({ cuts: [...c.cuts], picks: [...c.picks] }); const notes = await HALVES_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const day2 = async (c: Child) => { const p = pretend({ cuts: [...c.cuts], picks: [...c.picks] }); await HALVES_LESSON.check(p.teller, p.world, { first: 3 }); return p; };

describe('the lesson, played by every kind of child', () => {
  for (const [name, kid] of Object.entries(KIDS)) it(`a child who is ${name}: every try named and explained, every answer waits, nothing still too long`, async () => {
    const p = await run(kid);
    expect(scriptProblems({ steps: stepsOf(p.log), announces })).toEqual([]);
    expect(stillStretches(screenOf(p.log), wordsOf)).toEqual([]);
    expect(p.problems).toEqual([]);
    // rule 45: the one move outside a line is the friends eating after the closing, a stop kept
    expect(p.apart).toEqual(['eat()']);
  });
  it('the next day too: every kind of cut, every answer', async () => {
    for (const kid of NEXT_DAY) {
      const p = await day2(kid);
      expect(scriptProblems({ steps: stepsOf(p.log), announces })).toEqual([]);
      expect(stillStretches(screenOf(p.log), wordsOf)).toEqual([]);
      expect(p.apart).toEqual([]);
      expect(p.said.at(-1)).toBe(H(kid.picks[0] === 'quarter' ? 'check.quarter' : 'check.half'));
    }
  });
  it('keeps what each child did', async () => {
    expect((await run(RIGHT)).notes).toEqual({ first: 3, down: 3, side: 3, buddy: 1, pal: 1, alone: 0 });
    expect((await run(WRONG)).notes).toEqual({ first: 2, down: 2, side: 4, buddy: 0, pal: 2, alone: 1 });
    expect((await run(KIDS['one who taps Show me in every job'])).notes).toMatchObject({ first: 0, down: 0, side: 0, alone: 1 });
    expect((await run(KIDS['Show me on the last sandwich, then two misses'])).notes.alone).toBe(0);
  });
  it('acts out every place, both ways: the cut goes where the child tapped and the parts are put on top of each other', async () => {
    for (const p of PLACES) {
      const a = await run({ cuts: [p, 3, p, 3, 3, 3], picks: ['no', 'half'] });
      expect(a.log).toContain(`cut(down) ${p}`); expect(a.log).toContain(`cut(side) ${p}`);
      const i = a.log.indexOf(`cut(down) ${p}`);
      expect(a.log.slice(i).find(l => l.startsWith('lay('))).toBeDefined();
      expect(a.said).toContain(H(p === 3 ? 'right' : 'wrong'));
    }
  });
  it('the buddy\'s sandwich and Sprout Bunny\'s quarter are tried on the thing whatever the child picks', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log, said } = await run(kid);
      expect(log).toContain('show cutAt("down",2)');
      expect(said.indexOf(H('try.buddy'))).toBeLessThan(said.indexOf(H('buddy.ask')));
      expect(log.findIndex(l => l.startsWith('quarterOnHalf('))).toBeLessThan(log.indexOf(`say ${H('pal.ask')}`));
    }
  });
});

describe('the last sandwich', () => {
  it('comes again, whole, until it is cut through the middle: after 1, 2 and 5 misses', async () => {
    for (const n of [1, 2, 5]) {
      const p = await run(misses(n));
      const goes = p.opened.filter(o => [H('one'), H('one.again'), H('one.marked')].includes(o.line));
      expect(goes).toHaveLength(n + 1);
      for (const o of goes) expect(o).toMatchObject({ dir: 'down', cuts: 0, lit: null, over: false, dot: false, knife: 'down' });
      expect(p.said).toContain(H('one.miss'));
      expect(p.said.filter(id => id === H('one.third'))).toHaveLength(n - 1);
      expect(p.said).toContain(H('one.right'));
      expect(p.log).not.toContain('show markMiddle("down")');
    }
  });
  it('Show me there: Sprout Bunny cuts a different sandwich, then the child gets a fresh one, nothing on it', async () => {
    const p = await run({ cuts: [2, 2, 4, 1, 5, 'shown', 3], picks: ['yes', 'quarter'] });
    const i = p.said.indexOf(H('one.shown'));
    expect(i).toBeGreaterThan(0);
    expect(p.said[i + 1]).toBe(H('one.again'));
    expect(p.opened.at(-1)).toMatchObject({ cuts: 0, lit: null, over: false, dot: false });
    expect(p.notes.alone).toBe(1);
  });
  it('after Show me and two more misses the middle is marked, and the child is never told they did it by themselves', async () => {
    const p = await run(KIDS['Show me on the last sandwich, then two misses']);
    expect(p.said).toContain(H('one.marked'));
    expect(p.log).toContain('show markMiddle("down")');
    expect(p.said).toContain(H('one.right.marked'));
    const after = p.said.slice(p.said.indexOf(H('one.marked')));
    for (const id of after) expect(said(id), id).not.toMatch(/by yourself/i);
    expect(p.said).toContain(H('off.shown'));
    expect(p.said).not.toContain(H('off.last'));
  });
  it('its goes are the ones the arithmetic counts', async () => {
    for (const kid of [misses(1), misses(5), KIDS['Show me on the last sandwich, then two misses']]) {
      const p = await run(kid), goes: Go[] = p.log.filter(l => l.startsWith('cut(down)')).slice(-p.opened.filter(o => [H('one'), H('one.again'), H('one.marked')].includes(o.line)).length)
        .map(l => { const v = l.split(' ')[1]; return v === 'shown' ? 'shown' : (Number(v) as Go); });
      const plan = lastSandwich(goes);
      expect(plan).toHaveLength(goes.length);
      expect(p.said.filter(id => id === H('one.marked')).length).toBe(plan.filter(g => g.marked).length);
    }
  });
});

describe('the closing and the end', () => {
  it('says what this child did: off, off.pancake or off.last', async () => {
    expect((await run(RIGHT)).said).toContain(H('off'));
    expect((await run(KIDS['wrong first, then right on 4 parts'])).said).toContain(H('off.pancake'));
    expect((await run(WRONG)).said).toContain(H('off.last'));
    expect((await run(KIDS['right, then wrong on 4 parts, then right alone'])).said).toContain(H('off.last'));
  });
  it('never says the child chose where to cut each time when Show me cut one', async () => {
    expect((await run(KIDS['Show me on the first pancake, then right on 4 parts'])).said).toContain(H('off.pancake.shown'));
    expect((await run(KIDS['Show me on the up and down cut, then a side to side miss, then right alone'])).said).toContain(H('off.shown.four'));
    expect((await run(KIDS['a miss up and down, then Show me side to side; alone the other way round'])).said).toContain(H('off.shown'));
    for (const kid of Object.values(KIDS)) {
      const { said: ids } = await run(kid);
      if (kid.cuts.includes('shown')) for (const id of ids) expect(said(id), id).not.toMatch(/you chose|each time/i);
    }
  });
  it('a child who went on to the sandwiches sees the last pancake come whole and be cut through the middle both ways', async () => {
    const { log } = await run(WRONG), i = log.indexOf(`say ${H('words.cut')}`);
    expect(i).toBeGreaterThan(0);
    expect(log.slice(i, log.indexOf(`say ${H('words')}`))).toEqual(expect.arrayContaining(['show thingIn("circle")', 'show cutAt("down",3)', 'show cutAt("side",3)']));
    expect((await run(RIGHT)).said).not.toContain(H('words.cut'));
  });
  it('ends with every friend eating, after the closing line, with the parts served to 4 plates', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid);
      expect(log.at(-1)).toBe('eat()');
      expect(log.filter(l => l.startsWith('say ')).at(-1)).toMatch(/^say ep\.halves\.off/);
      expect(log).toContain('show plates(4,["buddy","pal","friend","friend"])');
    }
  });
});

describe('Show me cut one way and the child missed the other', () => {
  it('Show me\'s cut is named as Show me\'s, only the child\'s cut closes, and the knife makes it again', async () => {
    for (const [kid, shownWay, missed] of [[KIDS['Show me on the up and down cut, then a side to side miss, then right alone'], 'down', 'side'],
      [KIDS['a miss up and down, then Show me side to side; alone the other way round'], 'side', 'down']] as const) {
      const { said: ids, log } = await run(kid);
      expect(ids).toContain(H(`four.shown.${shownWay}`));
      const i = log.indexOf(`say ${H(`four.redo.${missed}`)}`);
      expect(i).toBeGreaterThan(0);
      expect(log.slice(i, i + 8)).toEqual(expect.arrayContaining([`show uncut("${missed}")`, `show cutAt("${missed}",3)`]));
      expect(ids.slice(0, ids.indexOf(H('four.name')))).not.toContain(H('four.wrong'));
      expect(ids).not.toContain(H('four.fix'));
    }
    // alone too: never alone.miss for it
    const { said: ids } = await run(KIDS['a miss up and down, then Show me side to side; alone the other way round']);
    expect(ids).toContain(H('four.shown.down')); expect(ids).toContain(H('four.redo.side')); expect(ids).not.toContain(H('alone.miss'));
    const next = await day2(NEXT_DAY[4]);
    expect(next.said).toContain(H('four.shown.down')); expect(next.said).toContain(H('four.redo.side')); expect(next.said).not.toContain(H('four.wrong'));
  });
});

describe('Sprout Bunny\'s idea', () => {
  it('is never cheered at a child who picked it: the idea goes as the narrator says the half is bigger', async () => {
    for (const pick of ['quarter', 'same'] as const) {
      const { log } = await run({ cuts: [3, 3, 3], picks: ['no', pick] });
      const from = log.indexOf(`pick ${pick}`), to = log.indexOf('go Next', from), line = log.slice(from, to);
      expect(line).not.toContain('pal happy');
      expect(line).toContain('pal thinks nothing');
    }
    const { log } = await run(RIGHT);
    expect(log.slice(log.indexOf('pick half'), log.indexOf('go Next', log.indexOf('pick half')))).toContain('pal happy');
  });
  it('comes into its head on "because four is more than two", after the parts were put together behind the Next tap', async () => {
    const { log } = await run(RIGHT), i = log.indexOf(`say ${H('try.pal')}`), j = log.indexOf('pal thinks 4 is more than 2!');
    expect(j).toBeGreaterThan(i);
    expect(log.slice(i, j).filter(l => /^show (unlay|join)\(/.test(l))).toEqual([]);
    expect(log.slice(log.indexOf(`say ${H('four.name')}`), i)).toContain('show join()');
  });
});

describe('the right child\'s path', () => {
  it('is at most 400 words', async () => {
    const { said: ids } = await run(RIGHT);
    expect(ids.reduce((n, id) => n + wordsOf(id), 0)).toBeLessThanOrEqual(400);
  });
});

describe('nothing gives an answer away', () => {
  it('when a cut job opens nothing is lit, ringed or dotted, the knife is at the edge for that way, and the thing came in whole', async () => {
    for (const kid of [...Object.values(KIDS)]) for (const o of (await run(kid)).opened) {
      expect(o.lit, o.line).toBeNull(); expect(o.over, o.line).toBe(false); expect(o.knife, o.line).toBe(o.dir);
      if (o.line !== H('one.marked')) expect(o.dot, o.line).toBe(false);
      if (o.dir === 'down') expect(o.cuts, o.line).toBe(0);
    }
    for (const kid of NEXT_DAY) for (const o of (await day2(kid)).opened) { expect(o.lit).toBeNull(); expect(o.over).toBe(false); if (o.dir === 'down') expect(o.cuts).toBe(0); }
  });
  it('a part is named one half only from the name line on, and one quarter only from its own', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid);
      expect(log.findIndex(l => l.includes('label("one half'))).toBeGreaterThan(log.indexOf(`say ${H('name')}`));
      expect(log.findIndex(l => l.includes('label("one quarter'))).toBeGreaterThan(log.indexOf(`say ${H('four.name')}`));
    }
  });
  it('the right child hears no "half" before the name line', async () => {
    const { said: ids } = await run(RIGHT);
    for (const id of ids.slice(0, ids.indexOf(H('name')))) expect(said(id), id).not.toMatch(/half/i);
  });
});

describe('the words', () => {
  const ours = BEAT_LINES.filter(l => l.id.startsWith('ep.halves.'));
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(ours.map(l => l.id).sort()).toEqual([...HALVES_LINES].sort());
    expect(HALVES_LINES).toHaveLength(63);
    for (const id of HALVES_LINES) expect(LEARN_LINES.some(l => l.id === id), id).toBe(true);
    expect(HALVES_LINES).toContain(HALVES_SLIPS.off);
  });
  it('can stand up to the words rules: 6 to 40 words, a tag on every spoken form, no digit spoken', () => {
    expect(lineProblems(ours)).toEqual([]);
    for (const id of HALVES_LINES) {
      const n = said(id).replace(/\[[^\]]*\]/g, '').trim().split(/\s+/).length;
      expect(n, id).toBeGreaterThanOrEqual(6); expect(n, id).toBeLessThanOrEqual(40);
      expect(said(id), id).toMatch(/^\[[^\]]+\] /);
      expect(said(id), id).not.toMatch(/\d/);
    }
  });
  it('writes the script out for a cold read, when asked (rule 21)', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const parts: string[] = [];
    for (const [who, kid] of [['A CHILD WHO IS WRONG EVERY TIME', WRONG], ['A CHILD WHO IS RIGHT EVERY TIME', RIGHT], ['A CHILD WHO USES SHOW ME ON THE LAST SANDWICH, THEN MISSES TWICE', KIDS['Show me on the last sandwich, then two misses']],
      ['A CHILD WHO MISSES ONE CUT WHERE SHOW ME MADE THE OTHER', KIDS['a miss up and down, then Show me side to side; alone the other way round']]] as const) {
      const p = await run(kid);
      parts.push(who, '', ...p.film, '', '');
    }
    for (const [who, kid] of [['THE NEXT DAY, RIGHT', NEXT_DAY[0]], ['THE NEXT DAY, WRONG', NEXT_DAY[1]]] as const) parts.push(who, '', ...(await day2(kid)).film, '', '');
    writeFileSync(out.replace(/(\.txt)?$/, '.halves$1'), parts.join('\n'));
  });
});
