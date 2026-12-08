// Take from Ten played with a pretend child and a pretend world: every kind of child gets to the end, every number
// the child gives is acted out, the buns always go from the full tray before any cherry comes, each friend's idea is
// tried on the trays, nothing gives an answer away before it's asked, every number on the table is true, and the
// words keep to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { ALONE, BUDDY, FIRST, FROMTEN_LESSON, FROMTEN_LINES, FROMTEN_SLIPS, MORE, NEXT_DAY, PAL, type FromtenWorld, type Stay, type Take } from './fromtenLesson';
import type { Teller } from './types';
import { TEN, left, start, stays, tenOnly, wholeTen } from './fromten';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked (none left: the first); each tap for the bun
 *  still on the full tray (none left: on it); and how each tap that sends the buns ends (none left: on the full
 *  tray; 'small': on the other tray first, then on the full tray). */
type Child = { nums: number[]; picks?: string[]; stays?: Stay[]; takes?: (Take | 'small')[] };

/** what is on the table, as far as the rules here need it: the buns on the full tray and how many of them have
 *  gone, the pink buns, the cherries, the numbers standing (the ten pair's as 'go' and 'stay') */
type Table = { full: number; gone: number; pink: number; lit: boolean; nums: Record<string, number>; cherries: number; loose: number; bareFull: number; barePink: number; bubble: boolean };
const EMPTY: Table = { full: 0, gone: 0, pink: 0, lit: false, nums: {}, cherries: 0, loose: 0, bareFull: 0, barePink: 0, bubble: false };
const copy = (t: Table): Table => ({ ...t, nums: { ...t.nums } });

/** what a reader of the cold read is told each picture is, by the world's call */
const picture = (key: string, a: unknown[]) =>
  key === 'trays' ? `any trays on the table slide away; two bun trays (2 rows of 5 places each) slide in: the full tray, ${a[0]} blue buns, and the other tray with ${a[1]} pink buns`
  : key === 'known' ? (a[1] == null ? `the ${a[0] === 'a' ? 'full' : 'other'} tray's number goes` : `the number ${a[1]} stands by the ${a[0] === 'a' ? 'full tray, in blue' : 'other tray, in pink'}`)
  : key === 'takeOff' ? `the last ${a[0]} blue buns of the full tray slide off the table together, as one group; the full tray's number and the rings go`
  : key === 'takeAgain' ? 'the cherries lift away and the rings go; the buns that went slide back to their places on the full tray'
  : key === 'pair' ? (a[0] == null ? 'the ten pair\'s rings and numbers go' : `yellow rings on the last ${a[0]} buns of the full tray, the number ${a[0]} on them, and the number ${TEN - Number(a[0])} on the bun that stays`)
  : key === 'top' || key === 'dress' ? (a[0] ? `${a[0]} cherr${a[0] === 1 ? 'y comes' : 'ies come'} one after another, one onto each bun on the table${a[2] === 'b' ? ', the pink buns first' : ', the full tray\'s first'}; a cherry with no bun stops in a row in front` : 'no cherry comes')
  : key === 'topOff' ? 'every cherry lifts away; the rings go'
  : key === 'light' ? (a[0] == null ? 'the yellow rings go; the numbers stay' : a[0] === 'sign' ? "the take-away card's minus sign glows" : a[0] === 'under1' ? "the card's first row is written under it, its 9 glows, and the bun on the full tray is ringed" : a[0] === 'under2' ? "the card's second row is written beside the first, its answer glows, and every bun is ringed" : `a yellow ring on ${a[0] === 'first' ? 'each bun on the full tray' : a[0] === 'second' ? 'each bun on the other tray' : 'every bun'} (any other ring goes)`)
  : key === 'showLeft' ? 'a red ring on what is left over: each bun with no cherry, or each cherry with no bun'
  : key === 'writeTake' ? `the take-away card stands over the trays: ${a[0]} − ${a[1]} = ${Number(a[0]) - Number(a[1])}, the ${a[1]} in blue (its rows under it come as they are said)`
  : key === 'clear' ? 'the trays slide away with everything on them' : key;
/** a real try: cherries for a number someone gave, whose result the child is then told about (rules 6 to 8). The
 *  story's own cherries are dressed */
const TRY = /^top\(/;
/** the lines in which the answer is worked out on the trays (rules 10 and 11). (palboth.why is a reason: its
 *  working ends in first.left, after the child's own tap) */
const WORKING = /\.(first\.left|stay\.found|stay\.look|buddy\.fix|pal\.yes|pal\.no|alone\.why|more\.why|next\.show)$/;
/** what the log keeps of a call (what happens) */
const kept = (key: string, a: unknown[]): unknown[] =>
  key === 'trays' ? [a[0], a[1]] : key === 'top' || key === 'dress' ? (a[2] && a[2] !== 'a' ? [a[0], a[2]] : [a[0]]) : key === 'takeOff' ? [a[0]] : key === 'writeTake' ? [a[0], a[1]]
  : ['takeAgain', 'clear'].includes(key) ? [] : a;
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [], film: string[] = [];
  const table: Table = copy(EMPTY), opens: Table[] = [], picks: Table[] = [], finds: Table[] = [], bad: string[] = [];
  const at: Record<string, Table> = {};
  let cue: number | null = null, ended = false, smallHeard = false;
  const thoughts: string[] = [], slipped: string[] = [];
  const on = () => table.full - table.gone;
  const shown = (id: string, n?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? ''));
  const takeOff = (n: number) => { table.gone += Math.min(n, on()); delete table.nums.a; delete table.nums.go; table.lit = false; };
  const world = new Proxy({} as FromtenWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const l = `${key}(${kept(key, a).map(x => JSON.stringify(x)).join(',')})`;
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      if (key !== 'tapTake' && key !== 'tapStay') film.push(cue == null ? `(picture${ended ? ', as that line ends' : ''}: ${picture(key, a)})` : `(picture, ${cue} s into that line: ${picture(key, a)})`);
      let out: unknown;
      const n = Number(a[0]);
      if (key === 'trays') Object.assign(table, copy(EMPTY), { full: n, pink: Number(a[1]) });
      else if (key === 'takeOff') { if (table.cherries) bad.push(`buns sent with cherries on: ${l}`); takeOff(n); out = 1.2; }
      else if (key === 'takeAgain') { Object.assign(table, { gone: 0, cherries: 0, loose: 0, lit: false }); delete table.nums.go; delete table.nums.stay; }
      else if (key === 'pair') {
        if (a[0] == null) { delete table.nums.go; delete table.nums.stay; }
        else { if (on() !== TEN) bad.push(`a ten pair on a full tray of ${on()}`); table.nums.go = n; table.nums.stay = TEN - n; table.lit = true; }
      } else if (key === 'top' || key === 'dress') {
        if (table.cherries || table.loose) bad.push(`cherries on cherries: ${l}`);
        const pinkFirst = a[2] === 'b', onPink = pinkFirst ? Math.min(n, table.pink) : Math.min(Math.max(n - on(), 0), table.pink), onFull = pinkFirst ? Math.min(n - onPink, on()) : Math.min(n, on());
        Object.assign(table, { cherries: onFull + onPink, loose: Math.max(0, n - on() - table.pink), bareFull: on() - onFull, barePink: table.pink - onPink, lit: false });
      } else if (key === 'topOff') Object.assign(table, { cherries: 0, loose: 0, lit: false });
      else if (key === 'known') {
        const c = String(a[0]);
        if (c === 'a') delete table.nums.stay;
        if (a[1] == null) delete table.nums[c];
        else { const truth = c === 'a' ? on() : table.pink; if (n !== truth && Number(a[1]) !== truth) bad.push(`the number ${a[1]} by ${c} is not true: ${truth}`); table.nums[c] = Number(a[1]); }
      } else if (key === 'light') table.lit = a[0] != null;
      else if (key === 'showLeft') table.lit = true;
      else if (key === 'writeTake') { delete table.nums.a; delete table.nums.b; }
      else if (key === 'clear') Object.assign(table, copy(EMPTY));
      else if (key === 'tapTake') {
        const how = child.takes?.shift() ?? 'done';
        if (on() !== TEN) bad.push(`the buns are asked for with ${on()} on the full tray`);
        if (how === 'small') {
          film.push('(the child taps the other tray: its buns shake)');
          // (the tray's short line, as the kit asks for it: the first in the lesson, then the shorter one once on a
          // later tray with no hint hand; each heard once at most)
          const slip = !smallHeard ? FROMTEN_SLIPS.take!.small! : !a[1] ? FROMTEN_SLIPS.take!.again! : null;
          smallHeard = true;
          if (slip && !slipped.includes(slip)) { slipped.push(slip); film.push(`SAID, as the other tray shakes: ${shown(slip)}`); }
        }
        film.push(how === 'shown' ? `(the child waits, and then taps "Show me": ${a[0]} buns slide off the full tray together)` : `(the child taps the full tray, and ${a[0]} of its buns slide off together)`);
        takeOff(n);
        out = how === 'small' ? 'done' : how;
      } else if (key === 'tapStay') {
        const how = child.stays?.shift() ?? 'found';
        finds.push(copy(table));
        film.push(how === 'missed' ? '(the child taps a pink bun: it shakes)' : how === 'found' ? '(the child taps the bun on the full tray: it gets a yellow ring)' : '(the child waits, and then taps "Show me")');
        out = how;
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
  return { log, said, world, teller, film, opens, picks, finds, bad, table, at, thoughts, slipped };
}
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    return [...(shown && WORKING.test(l) ? [{ k: 'answer', v: 'the working' } as Step] : []), { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  if (l.startsWith('num ') || l.startsWith('pick ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (TRY.test(l)) return [{ k: 'act', v: l }];
  return [];
});
const play = async (c: Child) => { const p = pretend(c); const notes = await FROMTEN_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await FROMTEN_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.fromten.${k}`;
const line = (k: string) => BEAT_LINES.find(l => l.id === id(k))!;
const spokenOf = (l: string) => BEAT_LINES.find(x => x.id === l)?.said ?? BEAT_LINES.find(x => x.id === l)!.text;
const spokenWords = (l: string) => wordsOf(spokenOf(l)).split(/\s+/).length;
/** the pictures of a line said with pictures: the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string, from = 0) => { const i = log.indexOf(`say ${id(k)}`, from); let end = i + 1; while (end < log.length && (log[end].startsWith('show ') || TRY.test(log[end]) || / thinks /.test(log[end]))) end++; return log.slice(i + 1, end); };
const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };

const kids: Record<string, Child> = {
  'right every time': { nums: [5], picks: ['yes'] },
  'wrong every time': { nums: [3, 2, 2], picks: ['no'], stays: ['missed', 'missed'], takes: ['small', 'small', 'done'] },
  'too many (8)': { nums: [8, 4] },
  "thinking like the buddy (4)": { nums: [4, 4] },
  'thinking like Sprout Bunny (1)': { nums: [1, 4] },
  'saying 1 alone': { nums: [3, 1, 2] },
  'sure there are zero': { nums: [0, 0, 0], stays: ['shown'] },
  'typing a silly number': { nums: [9999, 9999, 9999] },
  'right first, then every tap and the choice wrong': { nums: [5], picks: ['no'], stays: ['missed', 'missed'], takes: ['small'] },
  'wrong first, then right alone': { nums: [3, 4] },
  'wrong alone, then right on the one more tray': { nums: [6, 2, 2] },
  'shown every hands job by "Show me"': { nums: [3, 2, 2], stays: ['shown'], takes: ['shown', 'shown', 'shown'] },
};
const again = (c: Child): Child => ({ nums: [...c.nums], picks: c.picks && [...c.picks], stays: c.stays && [...c.stays], takes: c.takes && [...c.takes] });
const all = async () => Promise.all(Object.entries(kids).map(async ([name, kid]) => ({ name, ...(await play(again(kid))) })));
const RIGHT_PATH = ['intro', 'demo', 'demo.go', 'turn', 'how', 'try.you', 'right', 'first.why', 'first.left', 'try.buddy', 'stay.ask', 'stay.found', 'buddy.cherries', 'buddy.fix',
  'try.pal', 'pal.few', 'pal.ask', 'pal.yes', 'sum.14', 'off'];

describe('the lesson, played by every kind of child', () => {
  it('a child who is right answers 5, sends the 9 with a tap, finds the bun, says the pink buns stay, and writes 14 − 9 = 5', async () => {
    const { notes, said, log } = await play(again(kids['right every time']));
    expect(notes).toEqual({ first: 5 });
    expect(said).toEqual(RIGHT_PATH.map(id));
    expect(log.filter(l => /^(tapTake|tapStay)\(/.test(l))).toEqual(['tapTake(9,true)', 'tapStay()']);
    expect(log.filter(l => /writeTake/.test(l))).toEqual(['show writeTake(14,9)']);
  });
  it('a child wrong all the way is told kindly each time, sends the 9 three times, and gets one right on the one more tray', async () => {
    const { said, log } = await play(again(kids['wrong every time']));
    expect(said.slice(said.indexOf(id('alone')))).toEqual(['alone', 'how', 'try.send', 'try.top', 'few', 'alone.why', 'more', 'how', 'try.send', 'try.top', 'alone.right', 'more.why', 'sum.11', 'off'].map(id));
    expect(said).toContain(id('stay.hint'));
    expect(said).toContain(id('stay.look'));
    expect(said).toContain(id('pal.no'));
    expect(log.filter(l => /^tapTake\(/.test(l))).toEqual(['tapTake(9,true)', 'tapTake(9,false)', 'tapTake(9,false)']);
  });
  it('the idea is shown once, before the child is asked anything and with nothing ringed while the need is told: the long way named, then the ten pair, the 9 going together, and what stays', async () => {
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'intro')).toEqual(['show trays(10,2)', 'show known("a",10)', 'show known("b",2)', 'show dress(1,"b")']);
    expect(after(log, 'demo')).toEqual(['show light(null)', 'show topOff()', 'show light("first")']);
    expect(after(log, 'demo.go')).toEqual(['show pair(9)', 'show takeOff(9)', 'show light("first")', 'show light("second")', 'show dress(3)', 'show light("ab")']);
    expect(wordsOf(spokenOf(id('demo')))).toMatch(/count back one at a time, nine times.*long way/);
    expect(log.findIndex(l => l.startsWith('num '))).toBeGreaterThan(log.indexOf(`say ${id('demo.go')}`));
  });
  it('every number is acted out, even a silly one, and zero gets its own words', async () => {
    const silly = await play(again(kids['typing a silly number']));
    expect(silly.log.filter(l => TRY.test(l))).toEqual(['top(9999)', 'top(1)', 'top(9999)', 'top(9999)']);
    const zero = await play(again(kids['sure there are zero']));
    expect(zero.log.filter(l => l === 'top(0)')).toHaveLength(3);
    expect(zero.said.filter(l => l === id('zero'))).toHaveLength(3);
    expect(zero.said.filter(l => l === id('try.zero'))).toHaveLength(1);
  });
  it('in every try the buns go before a cherry comes, even with every cue of a line at once; the red ring after the line, never in it', async () => {
    for (const { name, log } of await all()) log.forEach((l, i) => {
      if (!TRY.test(l)) return;
      const ln = lineOf(log, i)!;
      expect(ln, name).toMatch(/\.try\./);
      const from = log.lastIndexOf(`say ${ln}`, i);
      expect(log.slice(from, i).some(x => /takeOff\(9\)/.test(x)) || /try\.top/.test(ln), `${name}: ${ln}`).toBe(true);
      expect(after(log, ln.slice(11), from).some(x => /showLeft/.test(x)), `${name}: ${ln}`).toBe(false);
    });
    const ends = async (atOnce: boolean) => {
      const p = pretend(again(kids['wrong every time']));
      const out: string[] = [];
      const t: Teller = { ...p.teller, sayWith: async (k, cues, n) => {
        if (!atOnce) await p.teller.sayWith(k, cues, n); else { await p.teller.sayWith(k, [], n); await Promise.all([...cues].reverse().map(([, act]) => act())); }
        out.push(`${k} ${JSON.stringify(p.table)}`);
      } };
      await FROMTEN_LESSON.play(t, p.world);
      expect(p.bad).toEqual([]);
      return out;
    };
    expect(await ends(true)).toEqual(await ends(false));
  });
  it('when a number question opens: only the two trays\' numbers stand (10 and the ones), nothing is lit, no ten pair, no cherry', async () => {
    const wrong = await play(again(kids['wrong every time']));
    expect(wrong.opens.map(o => [o.lit, o.nums, o.gone, o.cherries])).toEqual([FIRST, ALONE, MORE].map(t => [false, { a: TEN, b: t.ones }, 0, 0]));
    const day = await nextDay({ nums: [6] });
    expect(day.opens.map(o => [o.lit, o.nums, o.gone])).toEqual([[false, { a: TEN, b: NEXT_DAY.ones }, 0]]);
  });
  it('every number on the table is true, a ten pair stands only on a full tray, and no cherry lands on a cherry', async () => {
    for (const { name, bad } of await all()) expect(bad, name).toEqual([]);
    for (const n of [6, 5, 1, 0, 9999]) expect((await nextDay({ nums: [n] })).bad).toEqual([]);
  });
  it('no ten pair and no light on the full tray from a try\'s start until its number is typed', async () => {
    for (const { name, log } of await all()) {
      let open = false;
      for (const l of log) {
        if (/^say .*\.(turn|alone|more)$/.test(l)) open = true;
        if (l.startsWith('num ')) open = false;
        if (open) expect(/pair\(|light\("first"\)/.test(l), `${name}: ${l}`).toBe(false);
      }
    }
  });
  it("the buddy's trays: the 9 go, the bun on the full tray is found with no cherry and no ring on the table, and then the buddy's 6 go on the pink buns first and leave that bun bare", async () => {
    const { at, finds, log } = await play(again(kids['right every time']));
    expect(after(log, 'try.buddy')).toEqual(['show trays(10,6)', 'show known("a",10)', 'show known("b",6)', 'buddy thinks The whole tray goes, so 6 are left', 'show takeOff(9)']);
    expect(after(log, 'stay.ask')).toEqual([]);
    expect(finds.map(f => [f.lit, f.cherries, f.loose, 'a' in f.nums, 'stay' in f.nums, f.full - f.gone])).toEqual([[false, 0, 0, false, false, 1]]);
    expect(after(log, 'stay.found')).toEqual(['show known("a",1)']);
    expect(after(log, 'buddy.cherries')).toEqual([`show dress(${wholeTen(BUDDY)},"b")`, 'show showLeft()']);
    expect([at[id('buddy.fix')].bareFull, at[id('buddy.fix')].barePink]).toEqual([1, 0]);
  });
  it('a first tap on a pink bun gets the hint with nothing new on the table; a second, or "Show me", shows the bun kindly', async () => {
    const k = (stays: Stay[]) => play({ nums: [5], picks: ['yes'], stays }).then(p => p.said.filter(l => /stay\.(hint|found|look)/.test(l)).map(l => l.slice(11)));
    expect(await k(['found'])).toEqual(['stay.found']);
    expect(await k(['missed', 'found'])).toEqual(['stay.hint', 'stay.found']);
    expect(await k(['missed', 'missed'])).toEqual(['stay.hint', 'stay.look']);
    expect(await k(['missed', 'shown'])).toEqual(['stay.hint', 'stay.look']);
    expect(await k(['shown'])).toEqual(['stay.look']);
    const { log } = await play({ nums: [5], picks: ['yes'], stays: ['missed', 'found'] });
    const i = log.indexOf(`say ${id('stay.hint')}`);
    expect([log[i - 1], log[i + 1]]).toEqual(['tapStay()', 'hands']);
  });
  it("Sprout Bunny's 1 cherry sits on the full tray's bun and the 7 pink are bare; her cherry stays while that bun is ringed and lifts as the 7 pink are named, and no light stands as the pick opens", async () => {
    for (const pick of ['yes', 'no']) {
      const p = await play({ nums: [5], picks: [pick] });
      expect([p.at[id('pal.few')].bareFull, p.at[id('pal.few')].barePink]).toEqual([0, PAL.ones]);
      expect(after(p.log, 'pal.ask')).toEqual(['show light("first")', 'show light(null)', 'show topOff()']);
      expect(p.picks.map(t => [t.lit, t.cherries, t.loose])).toEqual([[false, 0, 0]]);
      expect(p.said).toContain(id(`pal.${pick}`));
    }
    expect(line('pal.ask').said).toMatch(/Are the seven pink buns left too\?$/);
  });
  it("a child who says 4, the buddy's idea, finds the bun on their own trays and gets no buddy trays; a child who says 1 hears Sprout Bunny's reason and gets no Sprout Bunny trays", async () => {
    const four = await play(again(kids['thinking like the buddy (4)']));
    expect(four.said.slice(four.said.indexOf(id('try.you')), four.said.indexOf(id('first.left')) + 1)).toEqual(['try.you', 'few', 'both.buddy', 'stay.ask', 'stay.found', 'first.left'].map(id));
    for (const k of ['try.buddy', 'first.why']) expect(four.said, k).not.toContain(id(k));
    expect(four.said).toContain(id('try.pal'));
    expect(four.thoughts[0]).toBe(`The whole tray goes, so ${wholeTen(FIRST)} are left`);
    // (their bare bun is pink, while the bun their idea lost is on the full tray: no red ring before they find it)
    expect(after(four.log, 'few')).toEqual([]);
    expect(after(four.log, 'both.buddy')).toEqual([`buddy thinks The whole tray goes, so ${wholeTen(FIRST)} are left`, 'show topOff()']);
    const one = await play(again(kids['thinking like Sprout Bunny (1)']));
    expect(one.said.slice(one.said.indexOf(id('try.you')), one.said.indexOf(id('first.left')) + 1)).toEqual(['try.you', 'few.one', 'palboth.why', 'first.why', 'first.left'].map(id));
    expect(one.said).not.toContain(id('try.pal'));
    expect(one.said).toContain(id('try.buddy'));
  });
  it('the working on the first trays: the buns come back, the ten pair is ringed, and the child\'s own tap sends the 9, with the hint hand', async () => {
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'first.why')).toEqual(['show takeAgain()', 'show pair(9)']);
    const i = log.indexOf(`say ${id('first.why')}`);
    expect(log.slice(i + 3, i + 5)).toEqual(['hands', 'tapTake(9,true)']);
    expect(after(log, 'first.left')).toEqual(['show light("first")', 'show light("second")', 'show light("ab")']);
  });
  it('a child not right at first gets trays alone, asked cold, and sends the 9 with no hint hand; wrong there, one more the same way', async () => {
    const r = await play(again(kids['wrong first, then right alone']));
    expect(r.said.slice(r.said.indexOf(id('alone')))).toEqual(['alone', 'how', 'try.send', 'try.top', 'alone.right', 'alone.why', 'sum.13', 'off'].map(id));
    const m = await play(again(kids['wrong alone, then right on the one more tray']));
    expect(m.said.slice(m.said.indexOf(id('more')))).toEqual(['more', 'how', 'try.send', 'try.top', 'alone.right', 'more.why', 'sum.11', 'off'].map(id));
    const shown = await play(again(kids['shown every hands job by "Show me"']));
    expect(shown.said.slice(shown.said.indexOf(id('more')))).toEqual(['more', 'how', 'try.send', 'try.top', 'right', 'more.why', 'sum.11', 'off.shown'].map(id));
    const one = await play(again(kids['saying 1 alone']));
    expect(one.said.slice(one.said.indexOf(id('alone')), one.said.indexOf(id('alone.why')))).toEqual(['alone', 'how', 'try.send', 'try.top', 'few.one'].map(id));
    const zero = await play(again(kids['sure there are zero']));
    expect(zero.said.slice(zero.said.indexOf(id('alone')), zero.said.indexOf(id('alone.why')))).toEqual(['alone', 'how', 'try.send', 'try.top', 'zero'].map(id));
    for (const { name, log } of await all()) expect(log.filter(l => l === 'tapTake(9,false)').length, name).toBe(kids[name].nums[0] === left(FIRST) ? 0 : kids[name].nums[1] === left(ALONE) ? 1 : 2);
  });
  it('the take-away is written last, its rows lit as they are said, the first before the second; then each bun that stays gets its cherry', async () => {
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'sum.14')).toEqual(['show trays(10,4)', 'show writeTake(14,9)', 'show light("sign")', 'show takeOff(9)', 'show light("under1")', 'show light("under2")']);
    const i = log.indexOf(`say ${id('sum.14')}`);
    expect(log[i + 7]).toBe('go Next');
    expect(after(log, 'off')).toEqual(['show light(null)', `show dress(${left(FIRST)})`]);
    for (const { name, log: l } of await all()) {
      const k = l.findIndex(x => x.startsWith('say ep.fromten.sum.'));
      expect(after(l, l[k].slice(15)).filter(x => /under/.test(x)), name).toEqual(['show light("under1")', 'show light("under2")']);
      const last = l[k] === `say ${id('sum.14')}` ? FIRST : l[k] === `say ${id('sum.13')}` ? ALONE : MORE;
      expect(l.filter(x => /dress\(/.test(x)).at(-1), name).toBe(`show dress(${left(last)})`);
    }
  });
  it('the ending says "you sent" only when a tap of the child\'s own sent the buns', async () => {
    for (const { name, said } of await all()) expect(said.at(-1), name).toBe(id((kids[name].takes ?? []).length && kids[name].takes!.every(o => o === 'shown') ? 'off.shown' : 'off'));
    const four = await play({ nums: [4, 4], takes: ['shown'] });
    expect(four.said.at(-1)).toBe(id('off.shown'));
  });
  it('the next day: 15 take away 9, asked cold, the try, and the working with the 9 going as it is said', async () => {
    for (const [n, said] of [[6, 'right'], [5, 'few'], [1, 'few.one'], [0, 'zero']] as const) {
      const p = await nextDay({ nums: [n] });
      expect(after(p.log, 'check')).toEqual(['show trays(10,5)', 'show known("a",10)', 'show known("b",5)']);
      expect(p.said).toContain(id(said));
      expect(after(p.log, 'next.show')).toEqual(['show takeAgain()', 'show pair(9)', 'show takeOff(9)', 'show light("second")', 'show light("ab")']);
      expect(p.log.slice(-2)).toEqual(['go Next', 'clear()']);
      expect(p.log).not.toContain('hands');
    }
  });
  it('the end card gives the first answer only with the right working beside it', () => {
    expect(FROMTEN_LESSON.card({ first: 4 })).toEqual(['Your first answer: 4. 14 take away 9 is 5.', 'Take the 9 from the full tray. 1 stays there, and the other tray\'s buns stay as well.']);
  });
});

describe('a tap on the other tray while the buns are to be sent from the full tray', () => {
  it('has two short kind lines, heard and not shown, which the tray keeps with its words', () => {
    expect(slipIds(FROMTEN_SLIPS)).toEqual([id('slip.small'), id('slip.again')]);
    expect(spokenOf(id('slip.small'))).toMatch(/fewer than nine buns/);
  });
  it('the first wrong tap in the lesson gets the first line, and the first on a later tray with no hint hand the shorter one, each once', async () => {
    expect((await play(again(kids['wrong every time']))).slipped).toEqual([id('slip.small'), id('slip.again')]);
    expect((await play(again(kids['right first, then every tap and the choice wrong']))).slipped).toEqual([id('slip.small')]);
    expect((await play(again(kids['right every time']))).slipped).toEqual([]);
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    expect(scriptProblems({ steps: stepsOf((await play(again(kid))).log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [6, 5, 1, 0, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (l: string) => BEAT_LINES.find(x => x.id === l)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const { name, log } of await all()) expect(stillStretches(stepsOf(log), words), name).toEqual([]);
    for (const n of [6, 5, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    const move = /^(show )?(trays|takeOff|takeAgain|top|dress|topOff|showLeft|clear)\(/;
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. every question: "How many left?" (up to three times on the first day) and "Are the 7 pink buns left too?";
    // 2. every job for the hands: the tap that sends the 9 (once to three times), the tap for the bun still on the
    //    full tray and its second go;
    // 3. each real try stands a moment between the line that lays it and the line that marks its result;
    // 4. zero: no cherry comes;
    // 5. stay.hint is said plainly while the buddy thinks: nothing new on the table while the child looks again;
    // 6. the next day's trays leave after the last Next, with nothing left to say over them.
    // Only the last is a move made by the world outside a line:
    for (const { name, log } of await all()) expect(alone(log), name).toEqual([]);
    expect(alone((await nextDay({ nums: [6] })).log)).toEqual(['clear()']);
    const wrong = await play(again(kids['wrong every time']));
    const steps = stepsOf(wrong.log).filter(x => x.k !== 'show');
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('top(3)')).toEqual([`say ${id('try.you')}`, `say ${id('few')}`]);
    expect(around('top(1)')).toEqual([`say ${id('try.pal')}`, `say ${id('pal.few')}`]);
  });
  it('nothing said before a number question gives its answer away', async () => {
    const { log } = await play(again(kids['wrong every time']));
    const shown = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    for (const [k, answer] of [['turn', left(FIRST)], ['alone', left(ALONE)], ['more', left(MORE)]] as const) {
      const from = log.indexOf(`say ${id(k)}`), to = log.findIndex((l, i) => i > from && l.startsWith('num '));
      for (const l of log.slice(from, to)) if (l.startsWith('say ')) expect(shown(l), l).not.toMatch(new RegExp(`\\b${answer}\\b`));
    }
    const day = (await nextDay({ nums: [6] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) if (l.startsWith('say ')) expect(shown(l), l).not.toMatch(/\b6\b/);
  });
  it('every child has at least two hands steps', async () => {
    for (const { name, log } of await all()) expect(log.filter(l => l === 'hands').length, name).toBeGreaterThanOrEqual(2);
  });
  it("no friend's thought has a written take-away in it", async () => {
    for (const { name, thoughts } of await all()) for (const t of thoughts) expect(t, name).not.toMatch(/[−=+-]/);
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.fromten.')))).toEqual([]);
  });
  it("the right child's path is at most 400 narrator words, at 2.6 words a second", async () => {
    const p = await play(again(kids['right every time']));
    const n = p.said.reduce((sum, l) => sum + spokenWords(l), 0);
    console.log(`Take from Ten, the child who is right every time: ${n} narrator words, about ${Math.round(n / 2.6)} s of speech at 2.6 words a second`);
    const w = await play(again(kids['wrong every time']));
    const m = w.said.reduce((sum, l) => sum + spokenWords(l), 0);
    console.log(`Take from Ten, the child who is wrong every time: ${m} narrator words, about ${Math.round(m / 2.6)} s of speech`);
    expect(n).toBeLessThanOrEqual(400);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.fromten.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (says 5; taps the full tray; finds the bun on the full tray; picks "Yes, they stay")', kids['right every time']],
      ['A CHILD WHO IS WRONG ALL THE WAY (says 3; taps the other tray, then the full tray; taps a pink bun twice; picks "No, they went"; says 2 on the trays just for them, taps the other tray first; then 2 on the one more)', kids['wrong every time']],
      ['A CHILD WHO SAYS 4, AS THE BUDDY WOULD (so there is no buddy tray); THEN SAYS 4 ON THE TRAYS JUST FOR THEM', kids['thinking like the buddy (4)']],
      ['A CHILD WHO SAYS 1, AS SPROUT BUNNY WOULD (so there is no Sprout Bunny tray); THEN SAYS 4 ON THE TRAYS JUST FOR THEM', kids['thinking like Sprout Bunny (1)']],
      ['A CHILD WHO SAYS 0 EVERY TIME AND ASKS TO BE SHOWN THE BUN', kids['sure there are zero']],
      ['A CHILD WHO ASKS "SHOW ME" FOR EVERY TAP (says 3, then 2 alone, then 2 on the one more)', kids['shown every hands job by "Show me"']],
    ];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), n = [...p.said, ...p.slipped].reduce((sum, l) => sum + spokenWords(l), 0);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID${p.slipped.length ? ', with the tray\'s short lines' : ''}: ${n}: about ${Math.round(n / 2.6)} s of talking at 2.6 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const n of [6, 5, 1]) parts.push(`THE NEXT DAY, A CHILD WHO SAYS ${n} FOR 15 TAKE AWAY 9`, '', ...(await nextDay({ nums: [n] })).film, '', '');
    writeFileSync(out.replace(/(\.txt)?$/, '.fromten.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(FROMTEN_LINES).toHaveLength(44);
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.fromten.')).map(l => l.id).sort()).toEqual([...FROMTEN_LINES].sort());
    for (const l of FROMTEN_LINES) expect(LEARN_LINES.some(x => x.id === l), l).toBe(true);
  });
  it('every line the script can say is said by some child; only the two for a wrong tap are left to the tray', async () => {
    const heard = new Set<string>();
    for (const { said } of await all()) for (const l of said) heard.add(l);
    for (const n of [6, 5, 1, 0]) for (const l of (await nextDay({ nums: [n] })).said) heard.add(l);
    expect(FROMTEN_LINES.filter(l => !heard.has(l))).toEqual(slipIds(FROMTEN_SLIPS));
  });
  it('a line is 6 to 40 spoken words; a feeling tag opens each spoken form and is in no words on screen; no digit or colon is read', () => {
    for (const l of FROMTEN_LINES) {
      expect(spokenWords(l), l).toBeGreaterThanOrEqual(6);
      expect(spokenWords(l), l).toBeLessThanOrEqual(40);
      expect(spokenOf(l), l).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(x => x.id === l)!.text, l).not.toMatch(/[[\]]/);
      expect(wordsOf(spokenOf(l)), l).not.toMatch(/\d|\{|−|:/);
    }
  });
  it('the full tray is never "the ten"; "has a cherry", never "has one"; "than you said", never "than that"; no colon, no "that is left", no "left over", no number followed by "too"', () => {
    const NUMBER = '(\\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)';
    for (const l of FROMTEN_LINES) for (const form of [BEAT_LINES.find(x => x.id === l)!.text, wordsOf(spokenOf(l))]) {
      expect(form, l).not.toMatch(/\bthe ten\b|\bhas one\b|\bthan that\b|:|\bthat is left\b|\bleft over\b/i);
      expect(form, l).not.toMatch(new RegExp(`\\b${NUMBER} too\\b`, 'i'));
      expect(form, l).not.toMatch(/\bbun (in|on the|at)\b|\bbun, and\b/i);
    }
  });
  it('the numbers in the lines are the numbers on the trays', () => {
    const has = (k: string, ...parts: string[]) => { for (const p of parts) expect(line(k).text, `${k}: ${p}`).toContain(p); };
    has('turn', `${FIRST.ones} on the other tray`);
    has('try.buddy', `${TEN} and ${BUDDY.ones} more`, `${wholeTen(BUDDY)} are left`);
    has('buddy.cherries', `${wholeTen(BUDDY)} cherries go on the ${BUDDY.ones} pink buns`);
    has('both.buddy', `${TEN} and ${FIRST.ones} make ${start(FIRST)}, and ${start(FIRST)} take away ${TEN} is ${wholeTen(FIRST)}`);
    has('try.pal', `${TEN} and ${PAL.ones} more`, `thinks ${tenOnly(PAL)} is left`);
    has('alone', `${ALONE.ones} on the other tray`);
    has('more', `${MORE.ones} on the other tray`);
    has('check', `${NEXT_DAY.ones} on the other tray`);
    for (const t of [FIRST, ALONE, MORE]) has(`sum.${start(t)}`, `${TEN} and ${t.ones} make ${start(t)}, and ${start(t)} take away ${t.away} is ${left(t)}`, `${stays(t)} and ${t.ones} make ${left(t)}`);
  });
});
