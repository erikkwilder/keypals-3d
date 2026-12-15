// The 2s played with a pretend child and a pretend world: every kind of child gets to the end, every number typed
// is acted out on the bikes, nothing is said or shown that gives an answer away before it's asked, the friends'
// ideas are tried on the bikes, the ending says what this child's hands did, and the lesson holds to the rules in
// docs/lesson-rules.md. (The film itself is checked by playing it, by eye.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { TWOS_LESSON, TWOS_LINES, TWOS_SLIPS, type GroupWorld } from './twosLesson';
import type { Teller } from './types';
import { PROBLEMS, isBuddyIdea, wheels } from './twos';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** a child: the numbers typed, the picks, in each job of star 2 its own taps, Show me, or one wrong tap and then its
 *  own, and the find-it taps */
type Child = { nums: number[]; picks?: string[]; hands?: ('own' | 'shown' | 'slip')[]; finds?: ('yes' | 'no' | 'shown')[] };
/** the things that move on the table, and where among its arguments each one's length in seconds is (-1: none) */
const MOVES: Record<string, number> = { bikesIn: 1, addBike: 0, pairOn: 1, tryWheels: 1, setWheels: 1, wheelsOff: -1, dropBike: 0, fillRow: 1, fillAll: 0, rollOff: 0, clear: 0 };
/** the real tries: wheels put out on the bikes */
const TRY = /^(tryWheels|setWheels)\(/;
const ASK = /^(ask |pick )/;
const H = (k: string) => `ep.twos.${k}`;
/** the lines whose pictures are the working: the answer, shown while it is said */
const WORKING = ['double.7', 'buddy.groups', 'buddy.plus', 'buddy.double', 'pal.found', 'pal.look', 'pal.double', 'alone.see', 'alone.why', 'alone.more.right', 'more.why', 'next.show', 'next.why'].map(H);
/** the lines in which the wheels may go back to the bench, each saying so */
const OFF_IN = ['back', 'alone.again', 'alone.why', 'next.why'].map(H);

function pretend(child: Child) {
  const log: string[] = [], apart: string[] = [], said: string[] = [], film: string[] = [], problems: string[] = [];
  let cue: number | null = null, sinceTen = false, typed = 0;
  // (the printout gives what the voice says, and under it the words on screen with the child's number in them)
  const line = (id: string) => BEAT_LINES.find(l => l.id === id);
  const heard = (id: string, n?: number) => [`SAID: ${line(id)?.said ?? id}`, `   (on screen: ${(line(id)?.text ?? id).replace(/\{n\}/g, String(n))})`];
  const world = new Proxy({} as GroupWorld, {
    get: (_, k: string) => {
      if (k === 'tapSlip') return async () => {
        const f = child.finds?.shift() ?? 'yes';
        log.push(`ask tapSlip ${f}`); film.push(f === 'shown' ? '(the child taps Show me: the bike with two numbers lights)' : `(the child taps ${f === 'yes' ? 'the third bike, with two numbers' : 'a bike with one number'})`);
        return f;
      };
      if (k === 'tapPairs' || k === 'tapRow') return async () => { log.push(`ask ${k}()`); };
      return (...a: unknown[]) => {
        const at = MOVES[k] ?? -1, over = at >= 0 ? (a[at] as number | undefined) : undefined, args = at >= 0 ? [...a.slice(0, at), ...a.slice(at + 1)] : [...a];
        while (args.length && args.at(-1) === undefined) args.pop();
        const l = `${k}(${args.map(x => JSON.stringify(x)).join(',')})`;
        if (k === 'wheelsOff' && !OFF_IN.includes(said.at(-1) ?? '')) problems.push(`the wheels go back in ${said.at(-1)}, which does not say so`);
        if (k === 'wheelsOff' && sinceTen) problems.push('the eighteen went back between one more bike and its try');
        if (k === 'addBike') sinceTen = true;
        if (k === 'setWheels' && cue != null) sinceTen = false;
        if (k === 'dropBike' && said.at(-1) !== H('sum.9.ten')) problems.push(`a bike rolls away in ${said.at(-1)}`);
        if (cue == null && k in MOVES) apart.push(l);
        log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
        film.push(cue == null ? `(picture: ${l})` : `   (picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${l})`);
        return Promise.resolve();
      };
    },
  });
  const speak = (id: string, n?: number) => {
    // (a line with the child's number in its words is given that number: the words on screen never have a gap)
    if (line(id)?.text.includes('{n}') && n !== typed) problems.push(`${id} is said with ${n}, not the ${typed} typed`);
    said.push(id); log.push(`say ${id}`); film.push(...heard(id, n));
  };
  const teller: Teller = {
    say: async (id, n) => { speak(id, n); },
    sayWith: async (id, cues, n) => { speak(id, n); log.push('(with pictures)'); for (const [s, act] of [...cues].sort((x, y) => x[0] - y[0])) { cue = s; await act(); } cue = null; },
    num: async (q, id) => {
      if (id) speak(id);
      const n = child.nums.shift(); if (n === undefined) throw new Error('the lesson asked for more numbers than this child has');
      typed = n; log.push(`ask num ${n}`); film.push(`(asked "${q}" on the keys: the child types ${n})`);
      return n;
    },
    pick: async (q, choices, id) => {
      if (id) speak(id);
      const p = child.picks?.shift() ?? choices[0].id; if (!choices.some(c => c.id === p)) throw new Error(`no choice ${p}`);
      log.push(`pick ${p}`); film.push(`(asked "${q}" with the choices ${choices.map(c => c.text).join(' / ')}: the child picks ${choices.find(c => c.id === p)!.text})`);
      return p as never;
    },
    hands: async (words, job, showMe) => {
      film.push(`(the child's hands: ${words})`);
      const h = words === 'Tap where the count went wrong' ? undefined : child.hands?.shift();
      if (h === 'slip') {
        // (the bikes say this themselves, once a lesson, as the bike shakes)
        const full = words === 'Tap each bike';
        film.push(full ? '(the child gives a bike its wheels, then taps it again: it shakes)' : '(the child taps a back wheel: its bike shakes)', ...heard(full ? TWOS_SLIPS.full : TWOS_SLIPS.place));
      }
      if (h === 'shown') { film.push('(the child taps Show me)'); showMe(); }
      await job();
    },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async ms => { film.push(`(nothing moves and nothing is said for ${ms / 1000} s)`); },
    buddy: () => {}, pal: m => { log.push(`pal ${m}`); }, myBet: () => {}, beat: () => {},
    thought: (w, t) => {
      if (t) { log.push(`${w} thinks ${t}`); film.push(`(a thought over ${w === 'pal' ? "Pebble's" : "the buddy's"} head: ${t})`); }
      else { log.push(`${w} thinks nothing`); film.push(`(the thought over ${w === 'pal' ? "Pebble's" : "the buddy's"} head goes)`); }
    },
  };
  return { log, said, world, teller, film, apart, problems };
}
const sayOf = (steps: Step[]) => steps.filter(x => x.k === 'say').at(-1)?.v ?? '';
const stepsIn = (log: string[]): Step[] => {
  let line = '';
  return log.flatMap((l): Step[] => {
    if (l.startsWith('say ')) { line = l.slice(4); return [{ k: 'say', v: line }]; }
    if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
    if (ASK.test(l)) return [{ k: 'ask', v: l }];
    const inLine = l.startsWith('show ') || TRY.test(l), v = l.replace(/^show /, '');
    if (!inLine) return [];
    if (WORKING.includes(line)) return [{ k: 'answer', v }];
    return [{ k: TRY.test(v) ? 'act' : 'show', v }];
  });
};
/** The run as the rules see it: a working line's pictures are the answer, shown and then said about */
const stepsOf = (log: string[]): Step[] => {
  const out: Step[] = [];
  for (const s of stepsIn(log)) {
    const i = out.length - 1;
    if (s.k === 'answer' && out[i] && (out[i].k === 'say' || out[i].k === 'answer') && WORKING.includes(sayOf(out))) out.splice(out.map(x => x.k).lastIndexOf('say'), 0, s);
    else out.push(s);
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
    else if (ASK.test(l)) out.push({ k: 'ask', v: l });
    else if (/^\w+\(/.test(l) && !/^\w+\((null|false)?\)$/.test(l)) out.push({ k: 'act', v: l });
  }
  return out;
};
const said = (id: string) => BEAT_LINES.find(l => l.id === id)?.said ?? '';
/** the words the voice says (the tag is not said) */
const spoken = (id: string) => said(id).replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
const announces = /^ep\.twos\.try\./;

const RIGHT: Child = { nums: [14], picks: ['groups'], finds: ['yes'] };
const WRONG: Child = { nums: [12, 16, 20, 22], picks: ['plus'], finds: ['no', 'no'] };
const KIDS: Record<string, Child> = {
  'right every time': RIGHT, 'wrong every time': WRONG,
  'one who types 0': { nums: [0, 18] }, 'one who types 9999': { nums: [9999, 18] },
  'one who adds the bikes and 2 (9)': { nums: [9, 18] }, 'one who types 11 on the nine bikes': { nums: [12, 11, 20, 20] },
  'one who types 12 on the ten bikes': { nums: [12, 16, 16, 12] }, 'one who types 13': { nums: [13, 18] }, 'one who types 7': { nums: [7, 18] },
  'one who types 16': { nums: [16, 18] }, 'too many three times': { nums: [16, 20, 22, 20] },
  'right first, 8 and 2 more': { nums: [14], picks: ['plus'] }, 'right first, the find-it after one miss': { nums: [14], finds: ['no', 'yes'] },
  'right first, the find-it after two misses': { nums: [14], finds: ['no', 'no'] }, 'right first, Show me in the find-it': { nums: [14], finds: ['shown'] },
  'Show me in counting the bikes': { nums: [14], hands: ['shown', 'own'] }, 'Show me in the front wheel, alone too': { nums: [12, 18], hands: ['own', 'shown'] },
  'alone, right second': { nums: [12, 16, 18] }, 'alone, wrong twice then 20': { nums: [12, 16, 16, 20] }, 'alone, wrong three times': { nums: [12, 16, 16, 22] },
  'alone, 0 on the ten bikes': { nums: [12, 16, 16, 0] }, 'alone, 9999 on the ten bikes': { nums: [12, 16, 16, 9999] },
  'one who types 0 on every tray': { nums: [0, 0, 16, 0] },
  'one who adds the bikes and 2 on the nine and the ten bikes, with a wrong tap in each job': { nums: [12, 11, 16, 12], hands: ['slip', 'slip'] },
};
const NEXT_DAY: number[] = [16, 0, 10, 9999, 18];
const copy = (c: Child): Child => ({ nums: [...c.nums], picks: [...(c.picks ?? [])], hands: [...(c.hands ?? [])], finds: [...(c.finds ?? [])] });
const run = async (c: Child) => { const p = pretend(copy(c)); const notes = await TWOS_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const day2 = async (n: number) => { const p = pretend({ nums: [n] }); await TWOS_LESSON.check(p.teller, p.world, { first: 14 }); return p; };
const at = (log: string[], l: string) => log.indexOf(l);

describe('the lesson, played by every kind of child', () => {
  for (const [name, kid] of Object.entries(KIDS)) it(`a child who is ${name}: every try named and explained, every answer waits, nothing still too long`, async () => {
    const p = await run(kid);
    expect(scriptProblems({ steps: stepsOf(p.log), announces })).toEqual([]);
    expect(stillStretches(screenOf(p.log), spoken)).toEqual([]);
    expect(p.problems).toEqual([]);
    // rule 45: no move outside a line (the try's result standing after it is a wait, not a move)
    expect(p.apart).toEqual([]);
  });
  it('the next day too: right, 0, the buddy\'s 10, 9999 and too many', async () => {
    for (const n of NEXT_DAY) {
      const p = await day2(n);
      expect(scriptProblems({ steps: stepsOf(p.log), announces }), String(n)).toEqual([]);
      expect(stillStretches(screenOf(p.log), spoken), String(n)).toEqual([]);
      expect(p.problems).toEqual([]);
      // rule 45: the one move outside a line is the bikes leaving when the child has looked, a stop kept
      expect(p.apart).toEqual(['clear()']);
      expect(p.said.includes(H('plus.why.8'))).toBe(n === 10);
    }
  });
  it('keeps the first number typed', async () => {
    expect((await run(RIGHT)).notes).toEqual({ first: 14 });
    expect((await run(WRONG)).notes).toEqual({ first: 12 });
  });
});

describe('every number is tried on the bikes', () => {
  it('each typed number is put out as that many wheels, on the ten bikes from the eighteen kept', async () => {
    for (const kid of Object.values(KIDS)) {
      const p = await run(kid), more = at(p.log, `say ${H('alone.more')}`);
      p.log.forEach((l, i) => {
        if (!l.startsWith('ask num ')) return;
        const n = Number(l.slice(8)), next = p.log.slice(i + 1).find(x => TRY.test(x) || x.startsWith('ask ') || x.startsWith('go ')) ?? '';
        const how = more >= 0 && i > more ? 'setWheels' : 'tryWheels';
        if (n > 0 || how === 'setWheels') expect(next, kid.nums.join(',')).toBe(`${how}(${n})`);
        else expect(next, kid.nums.join(',')).not.toMatch(TRY);
      });
    }
  });
  it('the buddy\'s 10 and Pebble\'s 14 are tried on the bikes whatever the child does', async () => {
    for (const kid of [RIGHT, WRONG]) {
      const { log } = await run(kid);
      expect(log).toContain('tryWheels(10)'); expect(log).toContain('tryWheels(14)');
    }
  });
  it('the reason for the bikes plus 2 follows "too few" exactly when the child typed it, on every tray', async () => {
    for (const kid of Object.values(KIDS)) {
      const { said: ids } = await run(kid);
      ids.forEach((id, i) => { if (/plus\.why/.test(id)) expect(ids[i - 1]).toBe(H('few')); });
    }
    const nine = await run(KIDS['one who adds the bikes and 2 (9)']);
    expect(nine.said).toContain(H('plus.why')); expect(nine.said).not.toContain(H('try.buddy'));
    expect((await run(KIDS['one who types 11 on the nine bikes'])).said).toContain(H('plus.why.9'));
    expect((await run(KIDS['one who types 12 on the ten bikes'])).said).toContain(H('plus.why.10'));
    for (const n of [12, 16]) expect((await run({ nums: [n, 18] })).said, String(n)).toContain(H('try.pal'));
    expect(isBuddyIdea(12, 7)).toBe(false);
  });
  it('too many is said in full once, then "Too many again"', async () => {
    const { said: ids } = await run(KIDS['too many three times']);
    expect(ids.filter(id => id === H('over'))).toHaveLength(1);
    expect(ids.filter(id => id === H('over.again'))).toHaveLength(2);
  });
  it('the wheels go back only after a try that left some: not after 0', async () => {
    expect((await run(KIDS['one who types 0'])).said).not.toContain(H('back'));
    expect((await run(RIGHT)).said).toContain(H('back'));
  });
});

describe('nothing gives an answer away', () => {
  it('nothing before the first question on the seven bikes pins or glows fourteen', async () => {
    const { log } = await run(RIGHT);
    expect(log.slice(0, log.findIndex(l => l.startsWith('ask num'))).filter(l => /14/.test(l))).toEqual([]);
  });
  it('the front and back wheels of the seven bikes are lit only from the tap on a front wheel', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid), from = at(log, `say ${H('turn')}`), tap = at(log, 'ask tapRow()');
      expect(log.slice(from, tap).filter(l => /light\("(front|back)"\)|fillRow|known/.test(l))).toEqual([]);
    }
  });
  it('between Pebble\'s try and the find-it nothing rings or lights the third bike, and Pebble\'s wheels and numbers stay', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid), from = at(log, `say ${H('try.pal')}`), tap = log.findIndex(l => l.startsWith('ask tapSlip'));
      expect(log.slice(from, tap).filter(l => /bike:|glow\(\[/.test(l))).toEqual([]);
      expect(log.slice(at(log, `say ${H('pal.ask')}`), tap).filter(l => /wheelsOff|setWheels|countOff/.test(l))).toEqual([]);
    }
  });
  it('the two wheels over go back as "That made two wheels too many" is said, and the six bikes keep their twelve', async () => {
    for (const finds of [['yes'], ['no', 'no'], ['shown']] as Child['finds'][]) {
      const { log } = await run({ nums: [14], finds }), said = log.findIndex(l => /^say ep\.twos\.pal\.(found|look)$/.test(l)), dbl = at(log, `say ${H('pal.double')}`);
      expect(log.slice(said, dbl)).toContain('setWheels(12)');
      expect(log.slice(dbl, log.indexOf('go Next', dbl)).filter(l => /fillRow|wheelsOff/.test(l))).toEqual([]);
    }
  });
  it('the tap on a front wheel only lights them: the seven over them comes with "seven front wheels"', async () => {
    const { log } = await run(RIGHT), d = at(log, `say ${H('double.7')}`);
    expect(log.slice(d, d + 3)).toEqual([`say ${H('double.7')}`, '(with pictures)', 'show known("front",7)']);
  });
  it('on the ten bikes a number under the eighteen takes their numbers off with them, and "Eighteen" brings both back', async () => {
    for (const name of ['alone, 0 on the ten bikes', 'one who types 12 on the ten bikes', 'one who types 0 on every tray', 'one who adds the bikes and 2 on the nine and the ten bikes, with a wrong tap in each job']) {
      const { log } = await run(KIDS[name]), more = at(log, `say ${H('alone.more')}`), went = log.findIndex((l, i) => i > more && /^setWheels\((0|12)\)$/.test(l));
      expect(log.slice(went - 3, went), name).toEqual(['show known("front",null)', 'show known("back",null)', 'show known("all",null)']);
      const why = at(log, `say ${H('more.why')}`);
      // (on "twenty" the nine bikes' 9 and 9 go, so no 9 and 9 stand beside the 20)
      expect(log.slice(why).filter(l => /pairOn|fillAll|known|setWheels/.test(l)).slice(0, 6), name).toEqual(['show pairOn(9,false)', 'show fillAll()', 'show known("all",18)', 'show known("front",null)', 'show known("back",null)', 'show known("all",20)']);
    }
    // (from the eighteen or more, they stay)
    const { log } = await run(KIDS['alone, 9999 on the ten bikes']);
    expect(log.slice(at(log, `say ${H('alone.more')}`), at(log, `say ${H('more.why')}`)).filter(l => /null\)$/.test(l))).toEqual([]);
  });
  it('the alone answers, 18 and 20, are never said or pinned before they are asked', async () => {
    const { log } = await run(WRONG), ask = log.findIndex((l, i) => l.startsWith('ask num') && i > at(log, `say ${H('alone')}`));
    expect(log.slice(0, ask).filter(l => /known\("all",(18|20)\)/.test(l))).toEqual([]);
  });
  it('the next day the question stands before the keys open, and nothing else new is pinned', async () => {
    const { log } = await day2(16), ask = log.findIndex(l => l.startsWith('ask num'));
    expect(log.slice(0, ask).filter(l => /^show /.test(l))).toEqual(['show bikesIn(8)', 'show writeAsk("8 × 2 = ?")']);
  });
});

describe('the friends, alone, and the end', () => {
  it('Pebble\'s find-it: found, found after the hint, shown after two misses or Show me', async () => {
    const lines = async (finds: Child['finds']) => (await run({ nums: [14], finds })).said;
    expect(await lines(['yes'])).toContain(H('pal.found'));
    const one = await lines(['no', 'yes']); expect(one).toContain(H('pal.hint')); expect(one).toContain(H('pal.found'));
    expect(await lines(['no', 'no'])).toContain(H('pal.look'));
    const shown = await lines(['shown']); expect(shown).toContain(H('pal.look')); expect(shown).not.toContain(H('pal.hint'));
  });
  it('alone: right first, right second, the ten bikes, and wrong all the way', async () => {
    const first = (await run({ nums: [12, 18] })).said;
    expect(first).toContain(H('alone.right')); expect(first).toContain(H('alone.see')); expect(first).not.toContain(H('alone.why'));
    const second = (await run(KIDS['alone, right second'])).said;
    expect(second).toContain(H('alone.then')); expect(second).toContain(H('alone.see'));
    const ten = (await run(KIDS['alone, wrong twice then 20'])).said;
    expect(ten).toContain(H('alone.why')); expect(ten).toContain(H('alone.more.right')); expect(ten).toContain(H('sum.9.ten'));
    const wrong = (await run(WRONG)).said;
    for (const id of ['alone', 'alone.why', 'more.why', 'sum.9.ten']) expect(wrong).toContain(H(id));
    expect((await run(RIGHT)).said).not.toContain(H('alone'));
  });
  it('the written form comes before the ending, from the bikes this child has', async () => {
    for (const [name, kid] of Object.entries(KIDS)) {
      const { said: ids } = await run(kid), sum = ids.findIndex(id => /\.sum\./.test(id)), off = ids.findIndex(id => /^ep\.twos\.off/.test(id));
      expect(sum, name).toBeGreaterThan(-1); expect(sum, name).toBeLessThan(off);
      expect(ids.includes(H('sum.7')), name).toBe(kid.nums[0] === wheels(PROBLEMS.first));
    }
  });
  it('a second go alone: "The wheels come off" only when wheels are on; after a 0 just "Have another go"', async () => {
    const after = (ids: string[]) => ids.slice(ids.indexOf(H('alone')), ids.indexOf(H('alone.why')));
    const wheelsOn = after((await run(WRONG)).said), none = after((await run(KIDS['one who types 0 on every tray'])).said);
    expect(wheelsOn).toContain(H('alone.again')); expect(wheelsOn).not.toContain(H('zero.again'));
    expect(none).toEqual([H('alone'), H('how'), H('try.zero'), H('zero.again'), H('try.you'), H('few')]);
  });
  it('the next day a wrong answer ends its turn with "Let\'s work it out together", and a right one does not', async () => {
    for (const n of NEXT_DAY) {
      const { said: ids } = await day2(n);
      expect(ids.at(-1), String(n)).toBe(H(n === 16 ? 'next.show' : 'next.why'));
    }
  });
  it('the ending credits only what the child\'s hands did: "We counted" when Show me did a job of star 2', async () => {
    for (const [name, kid] of Object.entries(KIDS)) {
      const { said: ids } = await run(kid);
      expect(ids.at(-1), name).toBe(H(kid.hands?.includes('shown') ? 'off.we' : 'off'));
    }
  });
});

describe('the right child\'s path', () => {
  it('is at most 400 spoken words', async () => {
    const { said: ids } = await run(RIGHT), n = ids.reduce((a, id) => a + spoken(id), 0);
    console.log(`the right child's path: ${ids.length} lines, ${n} spoken words, about ${Math.round(ids.reduce((a, id) => a + 0.3 + spoken(id) / 2.6, 0))} s of talking`);
    expect(n).toBeLessThanOrEqual(400);
  });
});

describe('the words', () => {
  const ours = BEAT_LINES.filter(l => l.id.startsWith('ep.twos.'));
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(ours.map(l => l.id).sort()).toEqual([...TWOS_LINES].sort());
    for (const id of TWOS_LINES) expect(LEARN_LINES.some(l => l.id === id), id).toBe(true);
    expect(TWOS_LINES).toEqual(expect.arrayContaining(Object.values(TWOS_SLIPS)));
  });
  it('can stand up to the words rules: 6 to 40 words, a tag, no digit, no colon, no sentence starting "Times two"', () => {
    expect(lineProblems(ours)).toEqual([]);
    for (const id of TWOS_LINES) {
      expect(spoken(id), id).toBeGreaterThanOrEqual(6); expect(spoken(id), id).toBeLessThanOrEqual(40);
      expect(said(id), id).toMatch(/^\[[^\]]+\] /);
      expect(said(id), id).not.toMatch(/\d|:/);
      expect(said(id).replace(/^\[[^\]]+\] /, ''), id).not.toMatch(/(^|[.?!]\s+)Times two/);
    }
  });
  it('has none of the pairs the voice runs together', () => {
    const pairs = ['twos, and', 'twice, and', 'fit, and', 'wheels, so', 'bikes, so', 'bikes means', 'twos, since', 'numbers, six', 'is on', 'look at', 'wheels and', 'wheels on', 'wheels as', 'wheels at',
      'friends, and', 'numbers, and', 'bikes in', 'has its', 'puts on', 'builds seven', 'makes six'];
    for (const id of TWOS_LINES) for (const p of pairs) expect(said(id).toLowerCase(), `${id}: ${p}`).not.toMatch(new RegExp(`\\b${p}\\b`));
  });
  it('every line after a wrong answer, a wrong tap or a friend\'s try opens lightly and kindly', () => {
    for (const k of ['few', 'over', 'over.again', 'try.zero', 'zero', 'zero.again', 'plus.why', 'plus.why.9', 'plus.why.10', 'plus.why.8', 'slip.back', 'slip.done', 'buddy.few', 'buddy.plus', 'pal.over', 'pal.hint', 'pal.look', 'more.why'])
      expect(said(H(k)), k).toMatch(/^\[lightly, kindly\] /);
  });
  it('writes the script out for a cold read, when asked (rule 21)', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const r = await run(RIGHT), words = r.said.reduce((a, id) => a + spoken(id), 0), secs = Math.round(r.said.reduce((a, id) => a + 0.3 + spoken(id) / 2.6, 0));
    const parts: string[] = [`THE RIGHT CHILD'S PATH: ${r.said.length} lines, ${words} spoken words, about ${secs} s of talking (estimated at 2.6 words a second)`, ''];
    for (const [who, kid] of [['A CHILD WHO IS WRONG EVERY TIME (12; 8 and 2 more; two misses in the find-it; alone 16, then 20; one more bike, 22)', WRONG], ['A CHILD WHO IS RIGHT EVERY TIME', RIGHT],
      ['A CHILD WHO ADDS THE BIKES AND 2 (9), THEN 18 ALONE', KIDS['one who adds the bikes and 2 (9)']], ['A CHILD WHO USES SHOW ME TO COUNT THE BIKES', KIDS['Show me in counting the bikes']],
      ['A CHILD WHO TYPES 0 ON EVERY TRAY (0; alone 0, then 16; one more bike, 0)', KIDS['one who types 0 on every tray']],
      ['A CHILD WHO ADDS THE BIKES AND 2 ON THE NINE AND THE TEN BIKES, AND TAPS WRONG ONCE IN EACH JOB OF THE HANDS (12; alone 11, then 16; one more bike, 12, under the eighteen)',
        KIDS['one who adds the bikes and 2 on the nine and the ten bikes, with a wrong tap in each job']]] as const) {
      parts.push(who, '', ...(await run(kid)).film, '', '');
    }
    for (const [who, n] of [['THE NEXT DAY, RIGHT (16)', 16], ['THE NEXT DAY, THE BUDDY\'S 10', 10], ['THE NEXT DAY, 0', 0]] as const) parts.push(who, '', ...(await day2(n)).film, '', '');
    writeFileSync(out, parts.join('\n'));
  });
});
