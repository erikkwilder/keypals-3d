// Think Addition played with a pretend child and a pretend world: every kind of child gets to the end, every number
// the child gives is acted out as pink buns that land together, each friend's idea is tried on the trays, nothing
// marks an answer before it is asked for, every number on the table is true, and the words keep to the lesson
// rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { ALONE, BUDDY, FIRST, MORE, NEXT_DAY, PAL, THINK_LESSON, THINK_LINES, THINK_SLIPS, type ThinkWorld } from './thinkLesson';
import type { Gap } from './bridgeLesson';
import type { Teller } from './types';
import { asked, bothAdded, fillTen, lastStepOnly, toBake } from './think';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked (none left: the first); each tap for a case
 *  where a bun should go (none left: on one); how many cases their own taps fill on the first tray (none left: all
 *  of them; 0: "Show me" at once); and how each tap that sends the blue buns ends (none left: on a blue bun; 'pink':
 *  on a pink bun first, then on a blue one). */
type Child = { nums: number[]; picks?: string[]; gaps?: Gap[]; fills?: number[]; takes?: ('done' | 'shown' | 'pink')[] };

/** what is on the table, as far as the rules here need it: the party's cases, the blue buns, the pink buns on each
 *  tray, the empty cases on each tray, the buns with no case, the light, the red rings, the numbers standing, the
 *  card over the trays, the cloth, and the sum's number that glows */
type Table = { whole: number; blue: number; pinkFirst: number; pinkOther: number; firstEmpty: number; otherEmpty: number; front: number; lit: string | null; red: boolean; nums: Record<string, number>; bubble: boolean; ask: string | null; sum: string | null; cloth: boolean; hot: string | null };
const EMPTY: Table = { whole: 0, blue: 0, pinkFirst: 0, pinkOther: 0, firstEmpty: 0, otherEmpty: 0, front: 0, lit: null, red: false, nums: {}, bubble: false, ask: null, sum: null, cloth: false, hot: null };
const copy = (t: Table): Table => ({ ...t, nums: { ...t.nums } });

/** the sum as written so far: the blue number alone, with the pink, or whole */
const sumSoFar = (a: unknown[]) => (a[3] === 0 ? `${a[0]}` : a[3] === 1 ? `${a[0]} + ${a[1]}` : `${a[0]} + ${a[1]} = ${Number(a[0]) + Number(a[1])}`);
/** what a reader of the cold read is told each picture is, by the world's call (`t`: the table before it) */
const picture = (key: string, a: unknown[], t: Table) =>
  key === 'casesIn' ? `any trays on the table slide away; two bun trays (2 rows of 5 places each) slide in, with a paper case in ${a[0]} places (the first tray's ten, then ${Number(a[0]) - 10} on the other tray), ${a[1]} blue buns in the first cases${a[3] ? ', and a pink bun in every other case' : ''}${a[4] ? '; one flat cream cloth lies over both trays, so no case and no bun can be seen or counted' : ''}`
  : key === 'clothOff' ? 'the cloth lifts and fades: the paper cases and the blue buns under it are seen'
  : key === 'lightSum' ? `the sum's ${a[0] === 'a' ? 'blue' : 'pink'} number glows`
  : key === 'known' ? (a[1] == null ? `the number by ${a[0]} goes` : a[0] === 'cases' ? `the number ${a[1]} stands between the trays, in no colour (the cases)` : `the number ${a[1]} stands by the ${a[0] === 'a' ? 'first tray' : 'other tray, in pink'}`)
  : key === 'more' ? (a[3] ? `${a[0]} pink buns slide in all at once and land together, one into each empty case${a[2] === 'other' ? ', the other tray\'s first' : ', the first tray\'s first'}; a bun with no case stops in a row in front` : `${a[0]} pink buns slide in one after another into the empty cases, the first tray's first`)
  : key === 'moreOff' ? 'every pink bun slides away, from the cases and from in front; every ring and number goes'
  : key === 'light' ? (a[0] == null ? 'the yellow rings go; the numbers stay' : `a yellow ring on ${({ a: 'each blue bun', b: 'each pink bun', cases: 'every paper case', empty: 'each empty case', gap: 'each empty case on the first tray', first: 'each bun on the first tray', second: 'each bun on the other tray', firstB: 'each pink bun on the first tray' } as Record<string, string>)[String(a[0])]} (any other ring goes)`)
  : key === 'showLeft' ? 'a red ring on what is left over: each empty case, and each bun with no case'
  : key === 'writeSum' ? `the sum over the trays, written so far: ${sumSoFar(a)} (the ${a[0]} in blue${a[3] === 0 ? '' : `, the ${a[1]} in pink`})${Object.keys(t.nums).length ? `; the numbers standing by the trays (${Object.values(t.nums).join(', ')}) go` : ''}${t.ask ? '; it takes the card\'s place' : ''}`
  : key === 'writeTake' ? `under the sum: ${a[0]} − ${a[1]} = ${Number(a[0]) - Number(a[1])}${Object.keys(t.nums).length ? `; the numbers standing by the trays (${Object.values(t.nums).join(', ')}) go` : ''}`
  : key === 'writeAsk' ? `a card stands over the trays: ${a[0]} − ${a[1]} = ?`
  : key === 'clear' ? 'the trays slide away with everything on them; the sum stays' : key;
/** a real try: pink buns for a number someone gave, landing together, whose result the child is then told about
 *  (rules 6 to 8) */
const TRY = /^more\(\d+,"(first|other)",true\)$/;
/** the lines in which the answer is worked out on the trays (rules 10 and 11) */
const WORKING = /^ep\.think\.(ten|buddy\.found|buddy\.look|pal\.yes|pal\.no|alone\.why|next\.show)$/;
/** what the log keeps of a call (what happens) */
const kept = (key: string, a: unknown[]): unknown[] =>
  key === 'casesIn' ? [a[0], a[1], ...(a[3] ? [true] : []), ...(a[4] ? ['cloth'] : [])] : key === 'more' ? [a[0], a[2] ?? 'first', !!a[3]] : key === 'writeTake' ? [a[0], a[1]]
  : key === 'writeSum' ? (a[3] == null ? [a[0], a[1]] : [a[0], a[1], a[3]]) : ['clear', 'moreOff', 'clothOff'].includes(key) ? [] : a;
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [], film: string[] = [];
  const table: Table = copy(EMPTY), opens: Table[] = [], picks: Table[] = [], finds: Table[] = [], bad: string[] = [];
  const at: Record<string, Table> = {};
  let cue: number | null = null, ended = false;
  const thoughts: string[] = [];
  const shown = (id: string, n?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? ''));
  const pink = () => table.pinkFirst + table.pinkOther;
  const world = new Proxy({} as ThinkWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const l = `${key}(${kept(key, a).map(x => JSON.stringify(x)).join(',')})`;
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      if (!['tapFill', 'tapGap', 'tapTake', 'finish'].includes(key)) film.push(cue == null ? `(picture${ended ? ', as that line ends' : ''}: ${picture(key, a, table)})` : `(picture, ${cue} s into that line: ${picture(key, a, table)})`);
      if (table.cloth && ['more', 'light', 'showLeft', 'tapFill', 'tapGap', 'tapTake', 'writeSum'].includes(key) && a[0] != null) bad.push(`${l} under the cloth`);
      let out: unknown;
      const n = Number(a[0]);
      if (key === 'casesIn') {
        const made = Number(a[1]), first = Math.min(10, n), other = Math.max(0, n - 10), filled = !!a[3];
        Object.assign(table, { ...copy(EMPTY), whole: n, blue: made, firstEmpty: filled ? 0 : first - made, otherEmpty: filled ? 0 : other, pinkFirst: filled ? first - made : 0, pinkOther: filled ? other : 0, sum: table.sum, cloth: !!a[4] });
      } else if (key === 'clothOff') {
        if (!table.cloth) bad.push('a cloth lifts where there is none');
        table.cloth = false;
      } else if (key === 'more') {
        const f0 = a[2] === 'other' ? Math.min(Math.max(0, n - table.otherEmpty), table.firstEmpty) : Math.min(n, table.firstEmpty);
        const o = a[2] === 'other' ? Math.min(n, table.otherEmpty) : Math.min(n - f0, table.otherEmpty);
        Object.assign(table, { pinkFirst: table.pinkFirst + f0, pinkOther: table.pinkOther + o, firstEmpty: table.firstEmpty - f0, otherEmpty: table.otherEmpty - o, front: table.front + n - f0 - o, lit: null, red: false });
      } else if (key === 'moreOff') {
        Object.assign(table, { firstEmpty: table.firstEmpty + table.pinkFirst, otherEmpty: table.otherEmpty + table.pinkOther, pinkFirst: 0, pinkOther: 0, front: 0, lit: null, red: false, nums: {} });
      } else if (key === 'known') {
        const c = String(a[0]);
        if (a[1] == null) delete table.nums[c];
        else {
          const truth = c === 'cases' ? table.whole : c === 'a' ? table.blue + table.pinkFirst : table.pinkOther;
          if (Number(a[1]) !== truth) bad.push(`the number ${a[1]} by ${c} is not true: ${truth}`);
          table.nums[c] = Number(a[1]);
        }
      } else if (key === 'light') Object.assign(table, { lit: a[0] ?? null, red: false, hot: null });
      else if (key === 'lightSum') {
        if (!table.sum) bad.push(`no sum to light: ${l}`);
        table.hot = String(a[0]);
      }
      else if (key === 'showLeft') table.red = true;
      else if (key === 'writeSum') {
        if (n !== table.blue || Number(a[1]) !== pink() || table.firstEmpty || table.otherEmpty || table.front) bad.push(`the sum ${a[0]} + ${a[1]} is written on trays that do not show it`);
        Object.assign(table, { sum: sumSoFar(a), ask: null, nums: {}, hot: null });
      } else if (key === 'writeTake') {
        const o = a[3] as { away?: string; left?: string } | undefined;
        if (!table.sum || a[2] !== true || o?.away !== 'a' || o?.left !== 'b') bad.push(`the take-away is not written under the sum in its colours: ${l}`);
        if (n - Number(a[1]) !== pink()) bad.push(`the take-away ${a[0]} − ${a[1]} does not leave the pink buns: ${pink()} pink`);
      } else if (key === 'writeAsk') table.ask = `${a[0]} − ${a[1]} = ?`;
      else if (key === 'clear') Object.assign(table, { ...copy(EMPTY), sum: table.sum });
      else if (key === 'tapFill') {
        if (a[0] !== 'first') bad.push(`the fill is not for the first tray: ${l}`);
        const own = Math.min(child.fills?.shift() ?? table.firstEmpty, table.firstEmpty);
        film.push(own === 0 ? '(the child waits, and then taps "Show me": pink buns land one at a time in the first tray\'s empty cases, each counted)' : `(the child taps ${own === table.firstEmpty ? 'each empty case on the first tray' : `${own} of the first tray's empty cases and then "Show me"`}: a pink bun lands in each, numbered and counted aloud${child.fills ? '; among the taps, one on the other tray\'s empty case, one on a blue bun and one where there is no case, each shaking with a short line the first time' : ''})`);
        Object.assign(table, { pinkFirst: table.pinkFirst + table.firstEmpty, firstEmpty: 0, lit: null });
        out = own;
      } else if (key === 'tapGap') {
        const how = child.gaps?.shift() ?? 'gap';
        finds.push(copy(table));
        if (a[0] !== false) bad.push(`a pink bun would answer the find-it: ${l}`);
        film.push(how === 'missed' ? '(the child taps a bun: it shakes)' : how === 'gap' ? '(the child taps an empty case on the first tray: it gets a yellow ring)' : '(the child waits, and then taps "Show me")');
        out = how;
      } else if (key === 'tapTake') {
        const how = child.takes?.shift() ?? 'done';
        if (a[2] !== 'a' || n !== table.blue) bad.push(`the buns sent are not the blue ones: ${l} with ${table.blue} blue`);
        if (how === 'pink') film.push('(the child taps a pink bun: it shakes, and a short line says why)');
        film.push(how === 'shown' ? '(the child waits, and then taps "Show me": the blue buns go to the party together, each with its case)' : '(the child taps a blue bun, and every blue bun goes to the party together, each with its case; their places are left bare)');
        table.blue -= n; table.whole -= n;
        out = how === 'pink' ? 'done' : how;
      }
      return Promise.resolve(out);
    },
  });
  const speak = (id: string, n?: number) => { ended = false; said.push(id); at[id] ??= copy(table); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n)}`); };
  const teller: Teller = {
    say: async (id, n) => { speak(id, n); },
    sayWith: async (id, cues, n) => {
      log.push('with pictures'); speak(id, n);
      for (const [s, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = s; await act(); }
      cue = null; ended = true;
    },
    num: async (q, id, k) => { if (id) speak(id, k); opens.push(copy(table)); const n = child.nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async (q, choices, id) => { if (id) speak(id); picks.push(copy(table)); const p = child.picks?.shift() ?? choices[0].id; log.push(`pick ${p}`); film.push(`(asked "${q}", with the buttons ${choices.map(c => `"${c.text}"`).join(' and ')}: the child picks "${choices.find(c => c.id === p)?.text ?? p}")`); return p as never; },
    hands: async (words, job) => { ended = false; log.push('hands'); film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { ended = false; log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => {
      if (who === 'buddy') table.bubble = !!text;
      const head = `${who === 'pal' ? "Sprout Bunny's" : "the buddy's"} head`;
      if (text) { thoughts.push(text); log.push(`${who} thinks ${text}`); film.push(`(a thought over ${head}: ${text})`); } else film.push(`(the thought over ${head} goes)`);
    },
    myBet: () => {}, beat: () => {},
  };
  return { log, said, world, teller, film, opens, picks, finds, bad, table, at, thoughts };
}
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    return [...(shown && WORKING.test(l.slice(4)) ? [{ k: 'answer', v: 'the working' } as Step] : []), { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  if (l.startsWith('num ') || l.startsWith('pick ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (TRY.test(l)) return [{ k: 'act', v: l }];
  return [];
});
const play = async (c: Child) => { const p = pretend(c); const notes = await THINK_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await THINK_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.think.${k}`;
const spokenOf = (l: string) => BEAT_LINES.find(x => x.id === l)?.said ?? BEAT_LINES.find(x => x.id === l)!.text;
const spokenWords = (l: string) => wordsOf(spokenOf(l)).split(/\s+/).length;
/** the pictures of a line said with pictures: the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string, from = 0) => { const i = log.indexOf(`say ${id(k)}`, from); let end = i + 1; while (end < log.length && (log[end].startsWith('show ') || TRY.test(log[end]) || / thinks /.test(log[end]))) end++; return log.slice(i + 1, end); };
const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };

const kids: Record<string, Child> = {
  'right every time': { nums: [8], picks: ['yes'] },
  'wrong every time': { nums: [5, 4, 9, 2, 9], picks: ['no'], gaps: ['missed', 'missed'], fills: [2], takes: ['pink'] },
  'sure there are zero': { nums: [0, 0, 0, 0, 0], gaps: ['shown'] },
  'typing a silly number': { nums: [9999, 9999, 9999, 9999, 9999] },
  'too few (4)': { nums: [4, 6] },
  'thinking like the buddy (3)': { nums: [3, 6] },
  'thinking like Sprout Bunny (18)': { nums: [18, 6] },
  'wrong first, then right alone': { nums: [7, 6] },
  'wrong alone, then right on the second go': { nums: [7, 5, 6] },
  'wrong on both goes alone, then right on the more trays': { nums: [7, 5, 9, 5] },
  'shown every hands job by "Show me"': { nums: [7, 6], gaps: ['shown'], fills: [0], takes: ['shown'] },
};
const again = (c: Child): Child => ({ nums: [...c.nums], picks: c.picks && [...c.picks], gaps: c.gaps && [...c.gaps], fills: c.fills && [...c.fills], takes: c.takes && [...c.takes] });
const all = async () => Promise.all(Object.entries(kids).map(async ([name, kid]) => ({ name, ...(await play(again(kid))) })));
const RIGHT_PATH = ['intro', 'demo', 'demo.ten', 'turn', 'how', 'try.you', 'right', 'fill', 'ten', 'eight', 'try.buddy', 'buddy.few', 'buddy.ask', 'buddy.found',
  'try.pal', 'pal.over', 'pal.ask', 'pal.yes', 'sum.13', 'send', 'take.13', 'ask.13', 'off'];
/** the lines heard after a wrong answer, a wrong tap or a friend's try */
const AFTER_WRONG = ['few', 'over', 'try.zero', 'zero', 'rest', 'ten.only', 'both.why', 'buddy.few', 'gap.hint', 'buddy.look', 'pal.over', 'pal.no', 'slip.other', 'slip.bun', 'slip.none', 'slip.pink'];

describe('the lesson, played by every kind of child', () => {
  it('a child who is right answers 8, fills the first tray, finds the empty case, says the baked buns are part of the 11, and sends the blue buns', async () => {
    const { notes, said, log } = await play(again(kids['right every time']));
    expect(notes).toEqual({ first: 8 });
    expect(said).toEqual(RIGHT_PATH.map(id));
    expect(log.filter(l => /^(tapFill|tapGap|tapTake)\(/.test(l))).toEqual(['tapFill("first")', 'tapGap(false)', 'tapTake(5,true,"a")']);
    expect(log.filter(l => /write(Sum|Take)/.test(l))).toEqual(['show writeSum(5,8,0)', 'show writeSum(5,8,1)', 'show writeSum(5,8)', 'show writeTake(13,5)']);
  });
  it('a child wrong all the way is told kindly each time, meets the trays alone and two more trays, and the working shows each', async () => {
    const { said } = await play(again(kids['wrong every time']));
    expect(said.slice(said.indexOf(id('alone')))).toEqual(['alone', 'how', 'try.you', 'few', 'alone.again', 'try.you', 'over', 'alone.why', 'more', 'how', 'try.you', 'few', 'alone.again', 'try.you', 'over', 'more.why',
      'sum.11', 'send', 'take.11', 'ask.11', 'off.we'].map(id));
    for (const k of ['ten.only', 'gap.hint', 'buddy.look', 'pal.no']) expect(said, k).toContain(id(k));
    expect(said.slice(0, said.indexOf(id('fill')))).not.toContain(id('few'));
  });
  it('the idea is shown once, before the child is asked anything: the question as an adding, why the first tray is filled first, then the working', async () => {
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'intro')).toEqual(['show casesIn(12,7)', 'show light("cases")', 'show known("cases",12)', 'show known("a",7)', 'show light("a")', 'show light("empty")']);
    expect(after(log, 'demo')).toEqual(['show light("a")', 'show light("gap")']);
    expect(after(log, 'demo.ten')).toEqual(['show more(3,"first",false)', 'show known("a",10)', 'show more(2,"first",false)', 'show known("b",2)', 'show light("b")']);
    expect(spokenOf(id('demo'))).not.toMatch(/question/);
    expect(wordsOf(spokenOf(id('demo')))).toMatch(/Ten is easy to add to, so we fill the first tray/);
    expect(log.findIndex(l => l.startsWith('num '))).toBeGreaterThan(log.indexOf(`say ${id('demo.ten')}`));
  });
  it('every number is acted out, even a silly one, every try lands together, and zero gets its own words', async () => {
    const silly = await play(again(kids['typing a silly number']));
    expect(silly.log.filter(l => TRY.test(l))).toEqual(['more(9999,"first",true)', `more(${lastStepOnly(BUDDY)},"other",true)`, `more(${bothAdded(PAL)},"first",true)`, ...Array(4).fill('more(9999,"first",true)')]);
    const zero = await play(again(kids['sure there are zero']));
    expect(zero.log.filter(l => /^more\(/.test(l))).toEqual(['more(2,"other",true)', 'more(14,"first",true)']);
    expect(zero.said.filter(l => l === id('zero'))).toHaveLength(5);
    expect(zero.said.filter(l => l === id('try.zero'))).toHaveLength(5);
    for (const { name, log } of await all()) log.forEach((l, i) => {
      if (/^(show )?more\(/.test(l)) expect(TRY.test(l), `${name}: ${l}`).toBe(/\.try\./.test(lineOf(log, i) ?? ''));
    });
  });
  it('a try is laid in its line and its red rings come in the next line, never in it', async () => {
    for (const { name, log } of await all()) log.forEach((l, i) => {
      if (!TRY.test(l)) return;
      const ln = lineOf(log, i)!;
      expect(ln, name).toMatch(/\.try\./);
      expect(after(log, ln.slice(9), log.lastIndexOf(`say ${ln}`, i)).some(x => /showLeft/.test(x)), `${name}: ${ln}`).toBe(false);
    });
  });
  it('the table ends the same when every cue of a line plays at once', async () => {
    const ends = async (atOnce: boolean) => {
      const p = pretend(again(kids['wrong every time']));
      const out: string[] = [];
      const t: Teller = { ...p.teller, sayWith: async (k, cues, n) => {
        if (!atOnce) await p.teller.sayWith(k, cues, n); else { await p.teller.sayWith(k, [], n); await Promise.all([...cues].reverse().map(([, act]) => act())); }
        out.push(`${k} ${JSON.stringify(p.table)}`);
      } };
      await THINK_LESSON.play(t, p.world);
      expect(p.bad).toEqual([]);
      return out;
    };
    expect(await ends(true)).toEqual(await ends(false));
  });
  it('when a number question opens: only the cases\' number and the baked buns\' number stand, nothing is lit, no pink bun is on the table', async () => {
    const wrong = await play(again(kids['wrong every time']));
    expect(wrong.opens.map(o => [o.lit, o.red, o.nums, o.pinkFirst + o.pinkOther + o.front])).toEqual([FIRST, ALONE, ALONE, MORE, MORE].map(p => [null, false, { cases: p[0], a: p[1] }, 0]));
    const zero = await play(again(kids['sure there are zero']));
    expect(zero.opens.map(o => [o.lit, o.red, o.nums, o.pinkFirst + o.pinkOther + o.front])).toEqual([FIRST, ALONE, ALONE, MORE, MORE].map(p => [null, false, { cases: p[0], a: p[1] }, 0]));
    const day = await nextDay({ nums: [7] });
    expect(day.opens.map(o => [o.lit, o.nums, o.ask, o.pinkFirst + o.pinkOther])).toEqual([[null, { cases: 13, a: 6 }, asked(NEXT_DAY), 0]]);
  });
  it('every number on the table is true, and the sums are written on trays that show them', async () => {
    for (const { name, bad } of await all()) expect(bad, name).toEqual([]);
    for (const n of [7, 5, 4, 0, 9999]) expect((await nextDay({ nums: [n] })).bad).toEqual([]);
  });
  it("the buddy's 2 go into the other tray's cases and leave the first tray's 5 empty; nothing rings them before the child's tap", async () => {
    const { at, finds, log } = await play(again(kids['right every time']));
    expect([at[id('buddy.few')].firstEmpty, at[id('buddy.few')].otherEmpty]).toEqual([fillTen(BUDDY), 0]);
    expect(after(log, 'try.buddy')).toEqual(['show casesIn(12,5)', 'show known("cases",12)', 'show known("a",5)', 'buddy thinks 5 + 5 = 10, 10 + 2 = 12, so 2', 'more(2,"other",true)']);
    expect(after(log, 'buddy.few')).toEqual(['show light("second")', 'show light(null)']);
    const from = log.indexOf(`say ${id('try.buddy')}`), to = log.indexOf('tapGap(false)');
    expect(log.slice(from, to).filter(l => /showLeft|light\("(gap|empty)"\)/.test(l))).toEqual([]);
    expect(finds.map(f => [f.lit, f.red, f.bubble])).toEqual([[null, false, true]]);
    expect(after(log, 'buddy.found')).toEqual(['show light("gap")', 'show more(5,"first",false)', 'show light("b")']);
  });
  it('a first tap on a bun gets the hint with nothing new on the table; a second, or "Show me", shows the empty cases kindly', async () => {
    const k = (gaps: Gap[]) => play({ nums: [8], picks: ['yes'], gaps }).then(p => p.said.filter(l => /\.(gap\.hint|buddy\.found|buddy\.look)$/.test(l)).map(l => l.slice(9)));
    expect(await k(['gap'])).toEqual(['buddy.found']);
    expect(await k(['missed', 'gap'])).toEqual(['gap.hint', 'buddy.found']);
    expect(await k(['missed', 'missed'])).toEqual(['gap.hint', 'buddy.look']);
    expect(await k(['missed', 'shown'])).toEqual(['gap.hint', 'buddy.look']);
    expect(await k(['shown'])).toEqual(['buddy.look']);
    const { log } = await play({ nums: [8], picks: ['yes'], gaps: ['missed', 'gap'] });
    const i = log.indexOf(`say ${id('gap.hint')}`);
    expect([log[i - 1], log[i + 1]]).toEqual(['tapGap(false)', 'hands']);
  });
  it("Sprout Bunny's 14 leave 6 buns with no case; they go back before the pick, and no light stands as it opens", async () => {
    for (const pick of ['yes', 'no']) {
      const p = await play({ nums: [8], picks: [pick] });
      expect([p.at[id('pal.over')].front, p.at[id('pal.over')].firstEmpty + p.at[id('pal.over')].otherEmpty]).toEqual([2 * PAL[1], 0]);
      expect(after(p.log, 'pal.ask')).toEqual(['show moreOff()', 'show known("cases",11)', 'show known("a",3)', 'show light("a")', 'show light(null)']);
      expect(p.picks.map(t => [t.lit, t.red, t.front, t.pinkFirst + t.pinkOther])).toEqual([[null, false, 0, 0]]);
      expect(p.said).toContain(id(`pal.${pick}`));
    }
  });
  it("a child who says 3, the buddy's idea, hears it on their own trays and gets no buddy trays; a child who says 18 hears Sprout Bunny's reason and gets no Sprout Bunny trays; a child who says 5 hears that it fills only the first tray", async () => {
    const three = await play(again(kids['thinking like the buddy (3)']));
    expect(three.said.slice(three.said.indexOf(id('turn')), three.said.indexOf(id('fill')))).toEqual(['turn', 'how', 'try.rest', 'rest'].map(id));
    expect(three.said).not.toContain(id('try.buddy'));
    expect(three.said).toContain(id('try.pal'));
    expect(three.log).toContain('more(3,"other",true)');
    const eighteen = await play(again(kids['thinking like Sprout Bunny (18)']));
    expect(eighteen.said.slice(eighteen.said.indexOf(id('try.you')), eighteen.said.indexOf(id('fill')))).toEqual(['try.you', 'over', 'both.why'].map(id));
    expect(eighteen.said).not.toContain(id('try.pal'));
    expect(eighteen.said).toContain(id('try.buddy'));
    const five = await play({ nums: [5, 6] });
    expect(five.said.slice(five.said.indexOf(id('try.you')), five.said.indexOf(id('fill')))).toEqual(['try.you', 'ten.only'].map(id));
    const four = await play(again(kids['too few (4)']));
    expect(four.said.slice(four.said.indexOf(id('try.you')), four.said.indexOf(id('fill')))).toEqual(['try.you', 'few'].map(id));
  });
  it("the working on the first trays: the try's buns go back, the child's own taps fill the first tray, then the rest is named and lands", async () => {
    const { log } = await play(again(kids['wrong every time']));
    expect(after(log, 'fill')).toEqual(['show moreOff()', 'show known("cases",13)', 'show known("a",5)', 'show light("gap")']);
    const i = log.indexOf(`say ${id('fill')}`);
    expect(log.slice(i + 5, i + 7)).toEqual(['hands', 'tapFill("first")']);
    expect(after(log, 'ten')).toEqual(['show light("a")', 'show light("b")', 'show known("a",10)', 'show more(3,"first",false)', 'show known("b",3)']);
    expect(after(log, 'eight')).toEqual(['show light("firstB")', 'show light("second")', 'show light("b")']);
    const zero = await play(again(kids['sure there are zero']));
    expect(zero.said).toContain(id('fill.look'));
    expect(zero.said).not.toContain(id('fill'));
  });
  it('a child not right at first gets trays alone, asked cold, with one more go; the working follows for every child there', async () => {
    const r = await play(again(kids['wrong first, then right alone']));
    expect(r.said.slice(r.said.indexOf(id('alone')))).toEqual(['alone', 'how', 'try.you', 'alone.right', 'alone.why', 'sum.14', 'send', 'take.14', 'ask.14', 'off'].map(id));
    const m = await play(again(kids['wrong alone, then right on the second go']));
    expect(m.said.slice(m.said.indexOf(id('alone')), m.said.indexOf(id('alone.why')))).toEqual(['alone', 'how', 'try.you', 'few', 'alone.again', 'try.you', 'alone.then'].map(id));
    expect(after(m.log, 'alone.again')).toEqual(['show moreOff()', 'show known("cases",14)', 'show known("a",8)']);
    const o = await play(again(kids['wrong on both goes alone, then right on the more trays']));
    expect(o.said.slice(o.said.indexOf(id('more')))).toEqual(['more', 'how', 'try.you', 'alone.right', 'more.why', 'sum.11', 'send', 'take.11', 'ask.11', 'off'].map(id));
    expect(after(o.log, 'more.why')).toEqual(['show moreOff()', 'show known("cases",11)', 'show known("a",6)', 'show light("gap")', 'show more(4,"first",false)', 'show known("a",10)', 'show more(1,"first",false)', 'show known("b",1)', 'show light("b")']);
    for (const { name, said } of await all()) expect(said.includes(id('more')), name).toBe(['wrong every time', 'sure there are zero', 'typing a silly number', 'wrong on both goes alone, then right on the more trays'].includes(name));
    expect(after(m.log, 'alone.why')).toEqual(['show moreOff()', 'show known("cases",14)', 'show known("a",8)', 'show light("gap")', 'show more(2,"first",false)', 'show known("a",10)', 'show more(4,"first",false)', 'show known("b",4)', 'show light("b")']);
    for (const { name, said } of await all()) expect(said.includes(id('alone.why')), name).toBe(kids[name].nums[0] !== toBake(FIRST));
  });
  it('the sum comes first, then the blue buns are sent by the child\'s tap, then the take-away under the sum, then the idea asked as an adding', async () => {
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'sum.13')).toEqual(['show casesIn(13,5,true)', 'show writeSum(5,8,0)', 'show light("a")', 'show writeSum(5,8,1)', 'show light("b")', 'show writeSum(5,8)']);
    expect(after(log, 'take.13')).toEqual(['show light("b")', 'show writeTake(13,5)']);
    expect(after(log, 'ask.13')).toEqual(['show light(null)', 'show lightSum("a")', 'show light("b")', 'show lightSum("b")']);
    for (const { name, said, log: l } of await all()) {
      const s = said.findIndex(x => /\.sum\.1[134]$/.test(x)), w = said[s].slice(-2);
      expect(said.slice(s, s + 4), name).toEqual([`sum.${w}`, 'send', `take.${w}`, `ask.${w}`].map(id));
      const send = l.indexOf(`say ${id('send')}`);
      expect(l.slice(send + 1).find(x => /^tapTake/.test(x)), name).toBe(`tapTake(${w === '13' ? FIRST[1] : w === '14' ? ALONE[1] : MORE[1]},true,"a")`);
      expect(after(l, `sum.${w}`).filter(x => /writeSum/.test(x)), name).toHaveLength(3);
      expect(l.filter(x => /^tapTake/.test(x)), name).toHaveLength(1);
    }
  });
  it('the ending says "you filled" only when the child\'s own taps filled the whole tray', async () => {
    for (const { name, said } of await all()) expect(said.at(-1), name).toBe(id((kids[name].fills?.[0] ?? fillTen(FIRST)) < fillTen(FIRST) ? 'off.we' : 'off'));
    expect((await play({ nums: [8], fills: [4] })).said.at(-1)).toBe(id('off.we'));
    expect((await play({ nums: [8], fills: [5] })).said.at(-1)).toBe(id('off'));
  });
  it('the cloth: over the cases and buns on the child\'s own trays and the next day, never on the first trays; it lifts as the buns are tried, or as zero looks at the cases', async () => {
    const wrong = await play(again(kids['wrong every time']));
    expect(wrong.log.filter(l => /casesIn\(.*"cloth"/.test(l))).toEqual(['show casesIn(14,8,"cloth")', 'show casesIn(11,6,"cloth")']);
    expect(after(wrong.log, 'try.you', wrong.log.indexOf(`say ${id('alone')}`))).toEqual(['show clothOff()', 'more(4,"first",true)']);
    expect(wrong.log.filter(l => /clothOff/.test(l))).toHaveLength(2);
    expect(wrong.at[id('turn')].cloth || wrong.at[id('fill')].cloth).toBe(false);
    const zero = await play(again(kids['sure there are zero']));
    expect(after(zero.log, 'try.zero', zero.log.indexOf(`say ${id('alone')}`))).toEqual(['show clothOff()']);
    expect(after(zero.log, 'try.zero')).toEqual([]);
    for (const n of [7, 0]) expect((await nextDay({ nums: [n] })).log.filter(l => /clothOff/.test(l)), String(n)).toHaveLength(1);
    expect(BEAT_LINES.find(l => l.id === id('alone'))!.said).toMatch(/A cloth keeps the empty cases clean\.$/);
  });
  it('zero: no red ring anywhere on its path, and on the trays alone only "Try once more", with nothing to go back', async () => {
    const zero = await play(again(kids['sure there are zero']));
    // (the one red ring is on Sprout Bunny's 14, which is not the child's try)
    expect(zero.log.filter(l => /showLeft/.test(l))).toEqual(['show showLeft()']);
    expect(zero.log.indexOf('show showLeft()')).toBeGreaterThan(zero.log.indexOf(`say ${id('pal.over')}`));
    for (let i = zero.log.indexOf(`say ${id('try.zero')}`); i >= 0; i = zero.log.indexOf(`say ${id('try.zero')}`, i + 1)) expect(after(zero.log, 'zero', i)).toEqual(['show light("empty")']);
    expect(zero.said.filter(l => l === id('alone.once'))).toHaveLength(2);
    expect(zero.said).not.toContain(id('alone.again'));
    expect(after(zero.log, 'alone.once')).toEqual(['show light(null)']);
    expect(spokenOf(id('alone.once'))).not.toMatch(/back/);
  });
  it('the next day: 13 − 6 = ? stands before the keys open, the try, and the working, the sum and the take-away after', async () => {
    for (const [n, said] of [[7, 'right'], [5, 'few'], [4, 'few'], [0, 'zero']] as const) {
      const p = await nextDay({ nums: [n] });
      expect(after(p.log, 'check')).toEqual(['show casesIn(13,6,"cloth")', 'show known("cases",13)', 'show known("a",6)', 'show writeAsk(13,6)']);
      expect(p.said.slice(0, 2)).toEqual(['check', n === 0 ? 'try.zero' : 'try.you'].map(id));
      expect(p.said).toContain(id(said));
      for (const k of ['rest', 'ten.only', 'both.why']) expect(p.said).not.toContain(id(k));
      expect(after(p.log, 'next.show')).toEqual(['show moreOff()', 'show known("cases",13)', 'show known("a",6)', 'show more(4,"first",false)', 'show known("a",10)', 'show more(3,"first",false)', 'show known("b",3)', 'show light("b")']);
      expect(after(p.log, 'next.take')).toEqual(['show writeSum(6,7,0)', 'show light("a")', 'show writeSum(6,7,1)', 'show light("b")', 'show writeSum(6,7)', 'show writeTake(13,6)']);
      expect(p.log.slice(-2)).toEqual(['go Next', 'clear()']);
      expect(p.log).not.toContain('hands');
    }
  });
  it('the end card gives the first answer with the way to the right one beside it', () => {
    expect(THINK_LESSON.card({ first: 3 })).toEqual(['Your first answer: 3 more buns for 13 with 5 baked.', 'Fill the ten, then add the rest. That is the take-away.']);
  });
});

describe('the short lines for a wrong tap', () => {
  it('are four, heard and not shown, which the trays keep with their words', () => {
    expect(slipIds(THINK_SLIPS)).toEqual(['slip.pink', 'slip.other', 'slip.bun', 'slip.none'].map(id));
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    expect(scriptProblems({ steps: stepsOf((await play(again(kid))).log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [7, 5, 4, 0, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (l: string) => BEAT_LINES.find(x => x.id === l)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const { name, log } of await all()) expect(stillStretches(stepsOf(log), words), name).toEqual([]);
    for (const n of [7, 5, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    const move = /^(show )?(casesIn|more|moreOff|showLeft|clear)\(/;
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. every question: "How many more buns?" (up to three times on the first day) and "Are the 3 part of the 11?";
    // 2. every job for the hands: filling the first tray, the tap for a case where a bun should go and its second
    //    go, the tap that sends the blue buns;
    // 3. each real try stands a moment between the line that lays it and the line that marks its result;
    // 4. zero: no bun comes;
    // 5. buddy.ask and gap.hint are said plainly while the buddy's thought stands: nothing new on the table while
    //    the child looks;
    // 6. the next day's trays leave after the last Next, with nothing left to say over them.
    // Only the last is a move made by the world outside a line:
    for (const { name, log } of await all()) expect(alone(log), name).toEqual([]);
    expect(alone((await nextDay({ nums: [7] })).log)).toEqual(['clear()']);
    const wrong = await play(again(kids['wrong every time']));
    const steps = stepsOf(wrong.log).filter(x => x.k !== 'show');
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('more(5,"first",true)')).toEqual([`say ${id('try.you')}`, `say ${id('ten.only')}`]);
    expect(around('more(2,"other",true)')).toEqual([`say ${id('try.buddy')}`, `say ${id('buddy.few')}`]);
    expect(around('more(14,"first",true)')).toEqual([`say ${id('try.pal')}`, `say ${id('pal.over')}`]);
  });
  it('nothing said before a number question gives its answer away', async () => {
    const { log } = await play(again(kids['wrong every time']));
    const shown = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    for (const [k, answer] of [['turn', toBake(FIRST)], ['alone', toBake(ALONE)], ['more', toBake(MORE)]] as const) {
      const from = log.indexOf(`say ${id(k)}`), to = log.findIndex((l, i) => i > from && l.startsWith('num '));
      for (const l of log.slice(from, to)) if (l.startsWith('say ')) expect(shown(l), l).not.toMatch(new RegExp(`\\b${answer}\\b`));
    }
    const day = (await nextDay({ nums: [7] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) if (l.startsWith('say ')) expect(shown(l), l).not.toMatch(/\b7\b/);
  });
  it('every child has at least two hands steps', async () => {
    for (const { name, log } of await all()) expect(log.filter(l => l === 'hands').length, name).toBeGreaterThanOrEqual(2);
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.think.')))).toEqual([]);
  });
  it("the right child's path is at most 405 narrator words, at 2.6 words a second", async () => {
    const p = await play(again(kids['right every time']));
    const n = p.said.reduce((sum, l) => sum + spokenWords(l), 0);
    console.log(`Think Addition, the child who is right every time: ${n} narrator words, about ${Math.round(n / 2.6)} s of speech at 2.6 words a second`);
    const w = await play(again(kids['wrong every time']));
    const m = w.said.reduce((sum, l) => sum + spokenWords(l), 0);
    console.log(`Think Addition, the child who is wrong every time: ${m} narrator words, about ${Math.round(m / 2.6)} s of speech`);
    expect(n).toBeLessThanOrEqual(405);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.think.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (says 8; fills the first tray; taps an empty case on the first tray; picks "Yes"; taps a blue bun)', kids['right every time']],
      ['A CHILD WHO IS WRONG ALL THE WAY (says 5; fills two cases with wrong taps among them, then "Show me"; taps a bun twice; picks "No"; says 4 and then 9 on the trays just for them, then 2 and 9 on two more trays; taps a pink bun before a blue one)', kids['wrong every time']],
      ['A CHILD WRONG ON BOTH GOES ALONE, THEN RIGHT ON THE TWO MORE TRAYS (says 7; then 5 and 9 alone; then 5)', kids['wrong on both goes alone, then right on the more trays']],
      ['A CHILD WHO SAYS 3, AS THE BUDDY WOULD (so there is no buddy tray); THEN SAYS 6 ON THE TRAYS JUST FOR THEM', kids['thinking like the buddy (3)']],
      ['A CHILD WHO SAYS 18, AS SPROUT BUNNY WOULD (so there is no Sprout Bunny tray); THEN SAYS 6 ON THE TRAYS JUST FOR THEM', kids['thinking like Sprout Bunny (18)']],
      ['A CHILD WHO SAYS 0 EVERY TIME AND ASKS TO BE SHOWN THE EMPTY CASE', kids['sure there are zero']],
      ['A CHILD WHO ASKS "SHOW ME" FOR EVERY TAP (says 7, then 6 alone)', kids['shown every hands job by "Show me"']],
    ];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), n = p.said.reduce((sum, l) => sum + spokenWords(l), 0);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID: ${n}: about ${Math.round(n / 2.6)} s of talking at 2.6 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const n of [7, 5, 4, 0]) parts.push(`THE NEXT DAY, A CHILD WHO SAYS ${n} FOR 13 WITH 6 BAKED`, '', ...(await nextDay({ nums: [n] })).film, '', '');
    writeFileSync(out.replace(/(\.txt)?$/, '.think.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(THINK_LINES).toHaveLength(57);
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.think.')).map(l => l.id).sort()).toEqual([...THINK_LINES].sort());
    for (const l of THINK_LINES) expect(LEARN_LINES.some(x => x.id === l), l).toBe(true);
  });
  it('every line the script can say is said by some child; only the four for a wrong tap are left to the trays', async () => {
    const heard = new Set<string>();
    for (const { said } of await all()) for (const l of said) heard.add(l);
    for (const n of [7, 5, 0]) for (const l of (await nextDay({ nums: [n] })).said) heard.add(l);
    for (const l of (await play({ nums: [5, 6] })).said) heard.add(l);
    expect(THINK_LINES.filter(l => !heard.has(l)).sort()).toEqual(slipIds(THINK_SLIPS).sort());
  });
  it('a line is 6 to 40 spoken words; a feeling tag opens each spoken form and is in no words on screen; no digit or colon is read', () => {
    for (const l of THINK_LINES) {
      expect(spokenWords(l), l).toBeGreaterThanOrEqual(6);
      expect(spokenWords(l), l).toBeLessThanOrEqual(40);
      expect(spokenOf(l), l).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(x => x.id === l)!.text, l).not.toMatch(/[[\]]/);
      expect(wordsOf(spokenOf(l)), l).not.toMatch(/\d|\{|−|:/);
    }
  });
  it('no colon, no "bun in", "bun, and" or "bun on the", never "the buns we added" or "the second tray"; every line after a mistake or a friend\'s try opens lightly and kindly', () => {
    for (const l of THINK_LINES) for (const form of [BEAT_LINES.find(x => x.id === l)!.text, wordsOf(spokenOf(l))]) {
      expect(form, l).not.toMatch(/:|\bwe added\b|\bthe second tray\b/i);
      expect(form, l).not.toMatch(/\bbun (in|on the)\b|\bbun, and\b/i);
    }
    for (const k of AFTER_WRONG) expect(spokenOf(id(k)), k).toMatch(/^\[lightly, kindly\] /);
  });
});
