// Keep It Level played with a pretend child and a pretend world: every kind of child gets to the end, every
// number they give is put where the box was, nothing before a question gives its answer away, and the script
// keeps to the lesson rules (docs/lesson-rules.md). The film itself is checked by playing it.
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { LEVEL_LESSON, LEVEL_LINES, type LevelWorld } from './levelLesson';
import { TRAYS, untilRight } from './level';
import type { Teller } from './types';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

const LINES = BEAT_LINES.filter(l => l.id.startsWith('ep.level.'));
const line = (id: string) => LINES.find(l => l.id === id)!;

type Child = { nums: number[]; picks: string[] };
function pretend(child: Child) {
  const log: string[] = [], said: string[] = [], outside: string[] = [], cueAt: Record<string, number[]> = {};
  // (a picture inside a line is logged "show ...": it goes with the words, and the working (the loose weights off
  // both sides) is always shown inside the line that tells it. A try that begins while its own line announces it
  // (rule 45: the try.* lines) is still logged as the try it is, so rules 6 to 8 keep holding it)
  let showing = false, trying = false;
  const world = new Proxy({} as LevelWorld, {
    get: (_, k: string) => (...a: unknown[]) => {
      const call = `${k}(${a.map(x => JSON.stringify(x)).join(',')})`;
      const real = trying && ACTS.test(call);
      if (trying && ACTS.test(call)) trying = false;
      if (!showing) outside.push(call);
      log.push(`${showing && !real ? 'show ' : ''}${call}`); return Promise.resolve();
    },
  });
  const speak = (id: string, n?: number | string, m?: number | string, k?: number | string) => { said.push(id); log.push(`say ${id}${n != null ? ` [${[n, m, k].filter(x => x != null).join(',')}]` : ''}`); };
  const teller: Teller = {
    say: async (id, n, m, k) => { speak(id, n, m, k); },
    sayWith: async (id, cues, n, m, k) => {
      speak(id, n, m, k); log.push('shown'); cueAt[id] = cues.map(c => c[0]);
      showing = true; trying = /^ep\.level\.try\./.test(id);
      for (const [, act] of cues) await act();
      showing = trying = false;
    },
    num: async (_, id, n) => { if (id) speak(id, n); const v = child.nums.shift(); if (v == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${v}`); return v; },
    pick: async (_, choices, id) => { if (id) speak(id); const p = child.picks.shift() ?? choices[0].id; log.push(`pick ${p}`); return p as never; },
    hands: async (_, job) => { await job(); },
    go: async l => { log.push(`go ${l}`); }, wait: async () => {},
    buddy: () => {}, pal: () => {}, thought: (w, t) => { if (t) log.push(`${w} thinks ${t}`); }, myBet: () => {}, beat: () => {},
  };
  return { log, said, outside, cueAt, world, teller };
}
const ACTS = /^(swapIn|takeOff|looseOff)/;
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) return [{ k: 'say', v: l.slice(4), shown: log[i + 1] === 'shown' }];
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  if (l.startsWith('num ') || l.startsWith('pick ')) return [{ k: 'ask', v: l }];
  if (ACTS.test(l)) return [{ k: 'act', v: l }];
  return [];
});
const announces = /\.(try\.|off\.ask|other\.ask|alone\.show)/;
const run = async (c: Child) => { const p = pretend({ nums: [...c.nums], picks: [...c.picks] }); const notes = await LEVEL_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const runCheck = async (nums: number[]) => { const p = pretend({ nums: [...nums], picks: [] }); await LEVEL_LESSON.check!(p.teller, p.world, { first: 4 }); return p; };
/** how many words a line has on screen, by the step that said it */
const words = (v: string) => (LINES.find(l => l.id === v.split(' ')[0])?.text ?? '').split(/\s+/).length;
/** the second the narrator begins a phrase in a line's recorded clip (read from the clips' word times, as the cues are) */
const SAID_AT: Record<string, Record<string, number>> = {
  'ep.level.few.first': { 'lighter than': 2.2 }, 'ep.level.over.alone': { 'heavier than': 2.1 },
  'ep.level.try.buddy': { 'thinks eleven': 2.5 }, 'ep.level.buddy.away': { 'the box': 2.8 }, 'ep.level.buddy.add': { 'The three': 2.3 },
  'ep.level.alone.right': { With: 1.4 }, 'ep.level.one.right': { With: 1.3 }, 'ep.level.check.right': { With: 1.5 },
  'ep.level.end': { five: 1.1 },
};
const wordAt = (id: string, phrase: string) => { expect(line(id).said).toContain(phrase); return SAID_AT[id][phrase]; };
/** the words a run says, as said (without the feeling) */
const wordsSaid = (said: string[]) => said.reduce((k, id) => k + line(id).said!.replace(/^\[[^\]]*\]\s*/, '').split(/\s+/).length, 0);
const WORD: Record<number, string> = { 3: 'three', 4: 'four', 7: 'seven', 8: 'eight', 10: 'ten' };

// right every time: 5, take away, lighter, 6. Wrong every time: 4, add, just as heavy, 9; then on one more box 1, 2 (Show me), 3.
const RIGHT: Child = { nums: [5, 6], picks: ['away', 'lighter'] };
const WRONG: Child = { nums: [4, 9, 1, 2, 3], picks: ['add', 'same'] };
const KIDS: Record<string, Child> = {
  'right every time': RIGHT, 'wrong every time': WRONG,
  'right at once on one more box': { nums: [4, 9, 3], picks: ['away', 'lighter'] },
  'right on one more box after one miss': { nums: [4, 9, 1, 3], picks: ['away', 'lighter'] },
  'too many everywhere': { nums: [7, 8, 5, 3], picks: ['add', 'same'] },
  'zero everywhere': { nums: [0, 0, 0, 0, 3], picks: ['away', 'lighter'] },
  'giving 9999': { nums: [9999, 9999, 9999, 9999, 3], picks: ['away', 'lighter'] },
  'giving 1': { nums: [1, 1, 1, 1, 3], picks: ['away', 'lighter'] },
  'thinking like the buddy': { nums: [11, 6], picks: ['add', 'lighter'] },
  'thinking like the Comet Cat': { nums: [8, 6], picks: ['away', 'same'] },
};

describe('the lesson, played by every kind of child', () => {
  it('a child who is right every time goes straight through, and still does the working with their hands', async () => {
    const { said, log, notes } = await run(RIGHT);
    expect(notes).toEqual({ first: 5, own: 1 });
    for (const id of ['right', 'off.ask', 'other.done', 'back', 'buddy.away', 'pal.lighter', 'alone.right', 'write', 'end']) expect(said, id).toContain(`ep.level.${id}`);
    expect(said).not.toContain('ep.level.one');
    expect(log.filter(l => l.startsWith('takeOff'))).toEqual(['takeOff("left")', 'takeOff("right")']);
  });
  it('every number the child gives is put where the box was, even 0 and 9999', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid);
      for (const n of kid.nums) expect(log, String(n)).toContain(`swapIn(${n})`);
    }
  });
  it('the shown words say "1 weight" for one, and the voice never says the number typed', async () => {
    const { log } = await run(KIDS['giving 1']);
    expect(log).toContain('say ep.level.try.you [1,1 weight]');
    expect(log).toContain('say ep.level.few.first [1 weight]');
    expect(line('ep.level.try.you').text.replace('{m}', '1 weight')).toContain("Let's put 1 weight where");
    expect((await run(WRONG)).log).toContain('say ep.level.few.first [4 weights]');
  });
  it('a wrong child hears why, does the working with their own hands, and does their own box again', async () => {
    const { said, log, notes } = await run(WRONG);
    expect(notes).toEqual({ first: 4, own: 0 });
    for (const id of ['few.first', 'work.wrong', 'back', 'buddy.add', 'pal.same', 'over.alone', 'alone.show', 'alone.done', 'one', 'few.one', 'one.show', 'another', 'one.shown']) expect(said, id).toContain(`ep.level.${id}`);
    expect(log.filter(l => l.startsWith('takeOff'))).toEqual(['takeOff("left")', 'takeOff("right")', 'takeOff("both")']);
    // (helped by Show me, so never told it was found on their own)
    expect(said).not.toContain('ep.level.one.right');
  });
  it('try.you only on the first balance, and the short try.again on every later one', async () => {
    for (const kid of [RIGHT, WRONG]) {
      const { said } = await run(kid);
      expect(said.filter(s => s === 'ep.level.try.you')).toHaveLength(1);
      expect(said.indexOf('ep.level.try.again')).toBeGreaterThan(said.indexOf('ep.level.alone'));
    }
  });
  it('one more box: after each miss what it showed stays until Next, then the balance goes back under "Try another number for this box.", and Show me comes only from the second miss', async () => {
    for (const nums of [[4, 9, 3], [4, 9, 1, 3], [4, 9, 1, 2, 3], [4, 9, 1, 2, 0, 3]]) {
      const { said, log } = await run({ nums, picks: ['away', 'lighter'] });
      const asked = untilRight(TRAYS.one, nums.slice(2)).asked;
      expect(said.filter(s => s === 'ep.level.one.show').length, nums.join(' ')).toBe(asked.filter(a => a.showMe).length);
      expect(said.filter(s => s === 'ep.level.another').length, nums.join(' ')).toBe(asked.filter(a => a.result !== 'right').length);
      log.forEach((l, i) => {
        if (l !== 'say ep.level.another') return;
        expect(log[i - 1], nums.join(' ')).toBe('go Next');
        expect(log[i + 2], nums.join(' ')).toMatch(/^show (swapBack\(\)|reset\("start"\))$/);
        expect(log[i + 3], nums.join(' ')).toMatch(/^num /);
      });
      // (the keys never open again on a balance that moved with no words)
      expect(log.filter((l, i) => /^(swapBack|reset)/.test(l) && log[i + 1]?.startsWith('num ')), nums.join(' ')).toEqual([]);
      expect(said, nums.join(' ')).toContain(asked.some(a => a.showMe) ? 'ep.level.one.shown' : 'ep.level.one.right');
    }
  });
  it('a miss is told with that box\'s own numbers said, and the total comes on "lighter than" or "heavier than"', async () => {
    for (const [box, tray] of [['first', TRAYS.first], ['alone', TRAYS.alone], ['one', TRAYS.one], ['check', TRAYS.nextDay]] as const) {
      for (const [kind, way] of [['few', 'lighter than'], ['over', 'heavier than']] as const) {
        const id = `ep.level.${kind}.${box}`, l = line(id);
        expect(l.said, id).toContain(`Your weights with the ${WORD[tray.loose]} loose ones are ${way} the ${WORD[tray.other]}, so that side went`);
        expect(l.text, id).toContain(`with the ${tray.loose} loose ones are ${way} the ${tray.other},`);
      }
    }
    const { cueAt } = await run(WRONG);
    expect(Math.abs(cueAt['ep.level.few.first'][2] - wordAt('ep.level.few.first', 'lighter than'))).toBeLessThan(0.1);
    expect(Math.abs(cueAt['ep.level.over.alone'][2] - wordAt('ep.level.over.alone', 'heavier than'))).toBeLessThan(0.1);
  });
  it('wherever a line says level, the loose weights come off in pairs and the beam never tips', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid);
      expect(log.some(l => /offBoth/.test(l))).toBe(false);
    }
    const { log } = await run(RIGHT), w = await run(WRONG), c = await runCheck([4]);
    for (const [lg, id] of [[log, 'alone.right'], [log, 'buddy.away'], [log, 'write'], [w.log, 'buddy.add'], [w.log, 'one.show'], [w.log, 'one.shown'], [c.log, 'check.show']] as const) {
      const from = lg.indexOf(`say ep.level.${id}`), to = lg.findIndex((l, i) => i > from && l.startsWith('say '));
      expect(lg.slice(from, to < 0 ? undefined : to).some(l => /^show offPairs\(/.test(l)), id).toBe(true);
    }
    expect(line('ep.level.alone.done').said).toMatch(/Level again, because both sides lost four\./);
  });
  it('each friend\'s balance is set back on the Next tap under its own line, and the friend\'s line opens on it standing still', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid);
      for (const friend of ['try.buddy', 'try.pal']) {
        const i = log.findIndex(l => l.startsWith(`say ep.level.${friend}`));
        expect(log.slice(i - 4, i), friend).toEqual(['go Next', 'say ep.level.back', 'shown', 'show reset("start")']);
        const next = log.findIndex((l, j) => j > i && l.startsWith('say '));
        expect(log.slice(i, next).some(l => /reset/.test(l)), friend).toBe(false);
      }
    }
    // (the buddy's sum comes on "thinks eleven", and its 11 go on "the box")
    const { log, cueAt } = await run(RIGHT);
    expect(log.indexOf('buddy thinks 3 + 8 = 11')).toBeGreaterThan(log.indexOf('say ep.level.try.buddy'));
    expect(Math.abs(cueAt['ep.level.try.buddy'][0] - wordAt('ep.level.try.buddy', 'thinks eleven'))).toBeLessThan(0.1);
    expect(Math.abs(cueAt['ep.level.buddy.away'][0] - wordAt('ep.level.buddy.away', 'the box'))).toBeLessThan(0.5);
  });
  it('a child whose first number is the buddy\'s or the Comet Cat\'s hears it is the same as theirs', async () => {
    expect((await run(KIDS['thinking like the buddy'])).said).toContain('ep.level.try.buddy.you');
    expect((await run(KIDS['thinking like the Comet Cat'])).said).toContain('ep.level.try.pal.you');
    expect((await run(RIGHT)).said).not.toContain('ep.level.try.buddy.you');
  });
  it('the Comet Cat\'s 8 is never put where the box was: its idea is the loose weights off one side only', async () => {
    for (const kid of Object.values(KIDS)) {
      const { log } = await run(kid);
      const a = log.findIndex(l => /^say ep\.level\.try\.pal/.test(l)), b = log.findIndex(l => /^say ep\.level\.pal\.(lighter|same)/.test(l));
      expect(log.slice(a, b).some(l => /swapIn/.test(l))).toBe(false);
      expect(log.slice(a, b)).toContain('looseOff(2.4)');
    }
  });
  it('nothing before a question lights the box\'s number or shows a pile; the first question\'s words never say five', async () => {
    for (const kid of [RIGHT, WRONG]) {
      const { log } = await run(kid);
      log.forEach((l, i) => {
        if (!l.startsWith('num ')) return;
        const from = log.slice(0, i).map((x, j) => [x, j] as const).filter(([x]) => /^say ep\.level\.(turn|alone|one|check|another)$/.test(x) || x.startsWith('num ')).at(-1)?.[1] ?? 0;
        const asking = log.slice(from, i);
        expect(asking.some(x => /guess|offBoth|offPairs|total|labels\(\[/.test(x)), asking.join(' | ')).toBe(false);
      });
      const firstQ = log.indexOf('num ' + kid.nums[0]);
      const text = log.slice(0, firstQ).filter(x => x.startsWith('say ')).map(x => line(x.slice(4).split(' ')[0]).said).join(' ');
      expect(text).not.toMatch(/\bfive\b/);
    }
  });
  it('in buddy.add the 11 stay down until "The eleven made it go down" has been said', async () => {
    const { cueAt } = await run(WRONG);
    expect(cueAt['ep.level.buddy.add'][0]).toBeGreaterThanOrEqual(wordAt('ep.level.buddy.add', 'The three') - 0.05);
  });
  it('a right number on a later box: the box comes back at "It stays level!", and the pairs come off at "With four off both sides"', async () => {
    const r = await run(RIGHT), o = await run(KIDS['right at once on one more box']), c = await runCheck([7]);
    for (const [cueAt, id] of [[r.cueAt, 'ep.level.alone.right'], [o.cueAt, 'ep.level.one.right'], [c.cueAt, 'ep.level.check.right']] as const) {
      expect(cueAt[id][0], id).toBeLessThanOrEqual(wordAt(id, 'With'));
      expect(Math.abs(cueAt[id][1] - wordAt(id, 'With')), id).toBeLessThan(0.15);
    }
  });
  it('every child hears "We can write your box with numbers" before the written lines come', async () => {
    expect(line('ep.level.write').text).toMatch(/^We can write your box with numbers\./);
    for (const kid of Object.values(KIDS)) expect((await run(kid)).said).toContain('ep.level.write');
  });
  it('the written lines open on the child\'s balance already set out, and the boxes are out before the ending is said', async () => {
    for (const kid of [RIGHT, WRONG]) {
      const { log } = await run(kid);
      const w = log.indexOf('say ep.level.write'), e = log.indexOf('say ep.level.end');
      expect(log.slice(w - 5, w)).toEqual(['go Next', 'scaleOut()', `boxOn(${JSON.stringify({ p: 1, q: 3, r: 8 })})`, 'looseOn()', 'fillRight(true)']);
      expect(log.slice(e - 4, e)).toEqual(['go Next', 'clearSteps()', 'scaleOut()', `boxesOut(${kid === RIGHT ? 3 : 4})`]);
    }
    const { cueAt } = await run(RIGHT);
    expect(Math.abs(cueAt['ep.level.end'][0] - wordAt('ep.level.end', 'five'))).toBeLessThan(0.1);
  });
  it('the ending writes the child\'s own box\'s number first, then every other label', async () => {
    for (const [kid, row] of [[RIGHT, [4, 5, 6]], [WRONG, [4, 5, 6, 3]]] as const) {
      const { log } = await run(kid);
      const end = log.slice(log.indexOf('say ep.level.end'));
      expect(end).toContain(`show labels(${JSON.stringify(row.map((n, i) => (i === 1 ? n : null)))})`);
      expect(end).toContain(`show labels(${JSON.stringify(row.map((n, i) => (i === 1 ? null : n)))})`);
    }
  });
  it('the next day: right, wrong, zero and 9999 all end with the working on the balance', async () => {
    for (const nums of [[7], [4], [0], [9999]]) {
      const p = await runCheck(nums);
      expect(scriptProblems({ steps: stepsOf(p.log), announces }), nums.join()).toEqual([]);
      expect(stillStretches(stepsOf(p.log), words), nums.join()).toEqual([]);
      expect(p.said).toContain(nums[0] === 7 ? 'ep.level.check.right' : 'ep.level.check.show');
    }
  });
  it('the card says the child\'s first number and what the box held', () => {
    expect(LEVEL_LESSON.card({ first: 4 })).toEqual(['Your first answer was 4. The box and 3 hung level with 8, so 5 weights were in the box.',
      'Take the same off both sides and it stays level. What the box hangs level with by itself is how many weights are in it.']);
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  for (const [name, kid] of Object.entries(KIDS)) {
    it(`a child ${name}: every try named and explained, every answer waits (rules 6 to 12a)`, async () => {
      const { log } = await run(kid);
      expect(scriptProblems({ steps: stepsOf(log), announces })).toEqual([]);
    });
    it(`a child ${name} never watches a still screen (rule 37)`, async () => {
      const { log } = await run(kid);
      expect(stillStretches(stepsOf(log), words)).toEqual([]);
    });
  }
  it('rule 45: the only moves outside a line are the stops kept (the three jobs for the hands, and the table set out on the Next tap before the written lines and before the ending)', async () => {
    const before = (row: number) => ['scaleOut()', `boxOn(${JSON.stringify({ p: 1, q: 3, r: 8 })})`, 'looseOn()', 'fillRight(true)', 'clearSteps()', 'scaleOut()', `boxesOut(${row})`];
    expect((await run(RIGHT)).outside).toEqual(['takeOff("left")', 'takeOff("right")', ...before(3)]);
    expect((await run(WRONG)).outside).toEqual(['takeOff("left")', 'takeOff("right")', 'takeOff("both")', ...before(4)]);
    expect((await runCheck([4])).outside).toEqual([]);
  });
  it('every line can stand up to the words rules, and none has a colon', () => {
    expect(lineProblems(LINES)).toEqual([]);
    for (const l of LINES) { expect(l.text, l.id).not.toMatch(/:/); expect(l.said ?? '', l.id).not.toMatch(/:/); }
  });
  it('every line after a mistake starts lightly and kindly, and none says "Look again"', () => {
    for (const id of ['few.first', 'over.first', 'few.alone', 'over.alone', 'few.one', 'over.one', 'few.check', 'over.check', 'zero', 'work.wrong', 'slip.box', 'slip.wait', 'slip.over', 'buddy.add', 'pal.same', 'alone.show', 'one.show', 'another', 'check.show'])
      expect(line(`ep.level.${id}`).said, id).toMatch(/^\[lightly, kindly\]/);
    for (const l of LINES) expect(l.said ?? '', l.id).not.toMatch(/look again/i);
  });
  it('a line explains in a sentence or three, and never runs on', () => {
    for (const l of LINES) expect(l.said!.replace(/^\[[^\]]*\]\s*/, '').split(/\s+/).length, l.id).toBeLessThanOrEqual(40);
  });
  it('writes the script out for a cold read, when asked (rule 21)', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const text = (id: string, nm?: string) => { const f = nm?.split(',') ?? [], l = LINES.find(x => x.id === id); const shown = (l?.text ?? id).replaceAll('{n}', f[0] ?? '').replaceAll('{m}', f[1] ?? '').replaceAll('{k}', f[2] ?? ''); return `${l?.said ?? shown}${l && /\{[nmk]\}/.test(l.text) ? `\n    (on screen: ${shown})` : ''}`; };
    const print = (p: { log: string[]; said: string[]; cueAt: Record<string, number[]> }) => p.log.filter(l => l !== 'shown').map((l, i, all) => {
      const m = /^say (\S+)(?: \[(.+)\])?$/.exec(l);
      if (m) return `SAID${p.cueAt[m[1]]?.length ? ` (pictures at ${(p.cueAt[m[1]] ?? []).join(', ')} s)` : ''}: ${text(m[1], m[2])}`;
      return l.startsWith('show ') ? `    (picture with those words: ${l.slice(5)})` : `(picture or child: ${l})`;
    }).join('\n') + `\n\nWORDS SAID: ${wordsSaid(p.said)} in ${p.said.length} lines, about ${Math.round(wordsSaid(p.said) / 2.6)} s at 2.6 words a second`;
    const w = await run(WRONG), r = await run(RIGHT), c = await runCheck([4]);
    const left = (log: string[]) => stillStretches(stepsOf(log), words).join('\n') || 'none';
    writeFileSync(out.replace(/(\.txt)?$/, '.level.txt'), `A CHILD WHO IS WRONG EVERY TIME (4, add, just as heavy, 9; then 1, 2, Show me, 3)\n\n${print(w)}\n\nSTILL STRETCHES LEFT (rule 37)\n${left(w.log)}\n\n\n`
      + `A CHILD WHO IS RIGHT EVERY TIME (5, take away, lighter, 6)\n\n${print(r)}\n\nSTILL STRETCHES LEFT (rule 37)\n${left(r.log)}\n\n\nTHE NEXT DAY, WRONG (4)\n\n${print(c)}\n`);
  });
});

describe('the words', () => {
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(LINES.map(l => l.id).sort()).toEqual([...LEVEL_LINES].sort());
    expect(LEVEL_LINES).toHaveLength(51);
    for (const id of LEVEL_LINES) expect(LEARN_LINES.some(l => l.id === id), id).toBe(true);
  });
  it('a child who reached the answer after Show me hears what found it, and one who found it unaided hears "by yourself"', () => {
    expect(line('ep.level.one.shown').text).not.toMatch(/own|yourself/);
    for (const id of ['alone.right', 'one.right']) expect(line(`ep.level.${id}`).text, id).toMatch(/You found it by yourself\.$/);
    for (const l of LINES) expect(l.text, l.id).not.toMatch(/on your own|weights and the/);
  });
});
