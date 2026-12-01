// Count Back played with a pretend child and a pretend world: every kind of child gets to the end, every number
// the child gives is acted out, each friend's idea is tried on the tray, nothing gives an answer away before it's
// asked, the number over the tray is always true, and the words keep to the lesson rules. (The film itself is
// checked by playing it.)
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { ALONE, BACK_LESSON, BACK_LINES, BACK_SLIPS, BUDDY, DEMO, FIRST, NEXT_DAY, ONE, type BackWorld, type Sent } from './backLesson';
import type { Same } from './countonLesson';
import type { Teller } from './types';
import { TRAYS, countBack, left, onCount, onIdea, slipCount, slipIdea } from './back';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { wordsOf } from '../../../../scripts/voice/eleven.mjs';
import { OnceEach, slipIds } from '../../three/slips';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** The pretend child: the numbers typed, in order; the choices picked, in order (none left: the first choice); how
 *  each tap for the bun where the buddy's count went wrong ends (none left: on that bun); and how each job of
 *  sending the pink buns off ends (none left: by the child's own taps). */
type Child = { nums: number[]; picks?: string[]; finds?: Same[]; sends?: Sent[] };

/** what is on the table, as far as the rules here need it */
type Table = { blue: number; pink: number; front: number; trayNum: number | null; covered: boolean; lit: boolean; numbered: boolean; friend: boolean };
const EMPTY: Table = { blue: 0, pink: 0, front: 0, trayNum: null, covered: false, lit: false, numbered: false, friend: false };

/** what a reader of the cold read is told each picture is, by the world's call */
const PICTURE: Record<string, string> = {
  topOff: 'every strawberry lifts away, from the buns and from the row in front; the rings go',
  uncover: 'the pink buns on the tray slide away to the neighbours, and every number goes; then a cloth, if there is one, lifts and fades, and the blue buns stand in the open',
  aside: 'the pink buns standing in front slide well aside (beside the tray on a wide screen, a row further to the front on a phone), with their numbers, in the order they went; the rings go',
  spareOff: 'the buns standing in front of the tray slide away, with their numbers; the rings go',
  'light("a")': 'a yellow ring lights each blue bun on the tray (any other ring goes)',
  'light("b")': 'a yellow ring lights each pink bun on the tray (any other ring goes)',
  'light("ab")': 'a yellow ring lights every bun on the tray (any other ring goes)',
  'light("gone")': 'a yellow ring lights each bun that has gone and stands in front (any other ring goes)',
  'light("every")': 'a yellow ring lights every bun: those on the tray and those in front',
  'light("sign")': "every bun's ring goes, and the sum's minus sign alone glows",
  'light(null)': 'the yellow rings go; the numbers stay',
  showLeft: 'a red ring comes on what is left over: each bun that has no strawberry, or each strawberry that has no bun',
  tapFirst: 'the child taps one bun: the first bun that went gets a yellow ring and the bell; another bun that went shakes; either way the tap is over. A blue bun on the tray shakes, the first time a short line says why, and the tap goes on. No hand points at a bun',
  clear: 'the tray slides away with everything on it and beside it',
};
const s = (n: unknown) => (n === 1 ? '' : 's');
const picture = (key: string, a: unknown[], l: string, was: Table) =>
  key === 'trayIn' ? `any tray on the table slides away with everything on it and beside it; a bun tray (2 rows of 5 places) slides in with ${a[0]} blue buns in its first places and ${a[2] ?? 0} pink bun${s(a[2])}${a[3] ? `; a flat cream cloth lies over all ten places, the same shape whatever is under it, so the blue buns cannot be seen or counted; the pink bun${s(a[2])} stand${a[2] === 1 ? 's' : ''} on top of it in the last place${s(a[2])}, at its far end, in the open` : ' in the next places'}`
  : key === 'known' ? (a[1] == null ? 'the number over the tray goes' : `the number ${a[1]} stands over the middle of the tray's far edge, in no colour; it stays there`)
  : key === 'back' ? (Number(a[0]) > was.front && was.pink > 0
    ? `the last pink bun on the tray hops off to stand in front of it; ${a[2] ? `${a[2]} s on` : 'as it lands'}, a yellow ring and the number ${a[1]} come onto it${was.trayNum != null ? `, and the number over the tray turns into ${a[1]}` : ' (no number stands over the tray)'}`
    : `the yellow ring goes to the bun that went ${['', 'first', 'second', 'third'][Number(a[0])] ?? `number ${a[0]}`}, standing in front, and the number ${a[1]} is on it; the number over the tray stays`)
  : key === 'again' ? `the strawberries lift away; the pink buns that went come to their places on the tray again (or ${a[1]} pink bun${s(a[1])} come in, if they went to the neighbours), and their numbers go; no cloth; the number ${a[0]} stands over the tray`
  : key === 'top' || key === 'dress' ? (a[0] ? `${a[0]} strawberr${a[0] === 1 ? 'y comes' : 'ies come one after another'}, one onto each bun on the tray that has none; a strawberry with no bun stops in a row in front of the tray (at most 10 are shown there, with a card saying how many were asked for)` : 'no strawberry comes')
  : key === 'tapBack' ? `each pink bun the child taps on the tray hops off to stand in front, with the next number down from ${a[0]} on it and over the tray, and the number is heard; the pink buns behind it slide along; a blue bun, or a bun that has gone, shakes, and the first time a short line says why. The numbers stay`
  : key === 'writeTake' ? (a[2] === 1 ? `the sum begins over the tray: ${a[0]}; the number over the tray goes, the numbers on the buns in front stay`
    : a[2] === 2 ? 'the minus sign is written after it' : a[2] === 3 ? `the ${a[1]} is written after the sign, in pink`
    : `the sum is finished: ${a[0]} − ${a[1]} = ${Number(a[0]) - Number(a[1])}, the ${a[1]} in pink and the ${Number(a[0]) - Number(a[1])} in blue`)
  : PICTURE[l] ?? PICTURE[key] ?? l;
/** a real try: strawberries for a number someone gave, whose result the child is then told about (rules 6 to 8).
 *  A friend's count put on the buns as it is said is a picture, not a try; Sprout Bunny's own strawberries are dressed */
const TRY = /^top\(/;
/** the lines in which the answer is worked out on the tray, a ring going to each bun as its number is said (rules 10 and 11) */
const WORKING = /\.(first\.left|pal\.back|pal\.on|buddy\.so|alone\.left|alone\.seen|one\.left|next\.show)$/;
/** what the log keeps of a call (what happens), and how long it takes (the kit's business; the cold read says it) */
const kept = (key: string, a: unknown[]): [unknown[], unknown] =>
  key === 'trayIn' ? [[a[0], a[2] ?? 0, !!a[3]], a[1]] : key === 'top' || key === 'dress' ? [[a[0]], a[1]] : key === 'back' ? [[a[0], a[1]], a[2]]
  : key === 'clear' || key === 'spareOff' || key === 'aside' ? [[], a[0]] : [a, undefined];
/** the lines that say what's about to be tried, and whose try it is */
const announces = /\.try\./;

function pretend(child: Child) {
  const log: string[] = [], said: string[] = [];
  /** the run as a reader would follow it: each line as it shows on screen (its numbers filled in), and what the
   *  picture or the child does */
  const film: string[] = [];
  /** what is on the table, the table when each number question opened, what went against the rules, and the
   *  count words heard at taps */
  const table: Table = { ...EMPTY }, opens: Table[] = [], bad: string[] = [];
  let heard = 0;
  /** inside a line's picture: the second of the line it comes at */
  let cue: number | null = null;
  const shown = (id: string, n?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? ''));
  const world = new Proxy({} as BackWorld, {
    get: (_, key: string) => (...a: unknown[]) => {
      const [args, over] = kept(key, a);
      const l = `${key}(${args.map(x => JSON.stringify(x)).join(',')})`, was = { ...table };
      // (a picture that goes with a line, acted out while it is said, is a 'show'; a real try is itself wherever it happens)
      log.push(cue == null || TRY.test(l) ? l : `show ${l}`);
      film.push(cue == null ? `(picture: ${picture(key, a, l, was)})` : `(picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${picture(key, a, l, was)})`);
      let out: unknown;
      const n = Number(a[0]);
      if (key === 'trayIn') Object.assign(table, EMPTY, { blue: n, pink: Number(a[2] ?? 0), covered: !!a[3] });
      else if (key === 'known') { if (a[1] == null) Object.assign(table, { trayNum: null, friend: true }); else { if (table.friend) bad.push(`the tray's number comes while a friend's numbers are on the buns: ${l}`); table.trayNum = Number(a[1]); } }
      else if (key === 'light') { if (table.covered && a[0] !== 'b' && a[0] != null) bad.push(`lit under the cloth: ${l}`); table.lit = a[0] != null && a[0] !== 'sign'; }
      else if (key === 'back') { if (n > table.front && table.pink > 0) { table.pink--; table.front = n; if (table.trayNum != null) table.trayNum = Number(a[1]); } table.numbered = table.lit = true; }
      else if (key === 'uncover') Object.assign(table, { pink: 0, front: 0, trayNum: null, covered: false, lit: false, numbered: false });
      else if (key === 'again') Object.assign(table, { blue: n - Number(a[1]), pink: Number(a[1]), front: 0, trayNum: n, covered: false, lit: false, numbered: false, friend: false });
      else if (key === 'spareOff') Object.assign(table, { front: 0, numbered: false, lit: false });
      else if (key === 'showLeft') table.lit = true;
      else if (['aside', 'top', 'dress', 'topOff'].includes(key)) table.lit = false;
      else if (key === 'writeTake') table.trayNum = null;
      else if (key === 'clear') Object.assign(table, EMPTY);
      else if (key === 'tapBack') {
        const how = child.sends?.shift() ?? 'done';
        let k = n, sent = 0;
        while (table.pink > 0) { table.pink--; table.front++; k--; sent++; if (table.trayNum != null) table.trayNum = k; }
        heard += sent; table.numbered = true;
        film.push(how === 'done' ? `(the child taps ${sent === 1 ? 'the pink bun' : 'each pink bun'}: ${countBack(n, sent).join(', ')})` : `(the child waits, and then taps "Show me": the buns go one at a time, ${countBack(n, sent).join(', ')})`);
        log.push(`sent ${sent}`);
        out = how;
      } else if (key === 'tapFirst') {
        const how = child.finds?.shift() ?? 'found', wrong = slipCount(...BUDDY)[1];
        film.push(`(the child ${how === 'found' ? 'taps the first bun that went' : how === 'missed' ? `taps another bun that went, the one with ${wrong} on it` : 'waits, and then taps "Show me"'})`);
        out = how === 'missed' ? { how, n: wrong } : { how };
      }
      if (table.trayNum != null && table.trayNum !== table.blue + table.pink) bad.push(`the number over the tray is ${table.trayNum} with ${table.blue + table.pink} buns on it, after ${l}`);
      return Promise.resolve(out);
    },
  });
  const speak = (id: string, n?: number) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n)}`); };
  const teller: Teller = {
    say: async (id, n) => { speak(id, n); },
    // (a line said with its pictures: marked as one, then each picture in the order of its second, as the player does)
    sayWith: async (id, cues, n) => { log.push('with pictures'); speak(id, n); for (const [at, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = at; await act(); } cue = null; },
    num: async (q, id, k) => { if (id) speak(id, k); opens.push({ ...table }); const n = child.nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async (q, choices, id) => { if (id) speak(id); const p = child.picks?.shift() ?? choices[0].id; log.push(`pick ${p}`); film.push(`(asked "${q}", with the buttons ${choices.map(c => `"${c.text}"`).join(' and ')}: the child picks "${choices.find(c => c.id === p)?.text ?? p}")`); return p as never; },
    hands: async (words, job) => { log.push('hands'); film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); },
    wait: async () => {},
    buddy: () => {}, pal: () => {},
    thought: (who, text) => { if (text) { log.push(`${who} thinks ${text}`); film.push(`(${cue == null ? '' : `${cue} s into that line, `}a thought over ${who === 'pal' ? "Sprout Bunny's" : "the buddy's"} head: ${text})`); } },
    myBet: () => {}, beat: () => {},
  };
  return { log, said, world, teller, film, opens, bad, heard: () => heard };
}
/** The run as the rules see it. */
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    // (the working shown inside a line, a ring going to each bun as its number is said, is an answer: rules 10 and 11)
    const worked: Step[] = shown && WORKING.test(l) ? [{ k: 'answer', v: 'the working' }] : [];
    return [...worked, { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  // (the child's hands at work are a wait for the child, as a question is)
  if (l.startsWith('num ') || l.startsWith('pick ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (TRY.test(l)) return [{ k: 'act', v: l }];
  return [];
});
const play = async (c: Child) => { const p = pretend(c); const notes = await BACK_LESSON.play(p.teller, p.world); return { ...p, notes }; };
const nextDay = async (c: Child) => { const p = pretend(c); await BACK_LESSON.check(p.teller, p.world, null); return p; };
const id = (k: string) => `ep.back.${k}`;
const text = (k: string) => BEAT_LINES.find(l => l.id === id(k))!.text;
const spokenOf = (line: string) => BEAT_LINES.find(l => l.id === line)?.said ?? BEAT_LINES.find(l => l.id === line)!.text;
const spokenWords = (line: string) => wordsOf(spokenOf(line)).split(/\s+/).length;
/** the pictures of a line said with pictures (a try in it too): the log from that line up to the next thing that is not a picture */
const after = (log: string[], k: string, from = 0) => { const at = log.indexOf(`say ${id(k)}`, from); let end = at + 1; while (end < log.length && (log[end].startsWith('show ') || TRY.test(log[end]) || / thinks /.test(log[end]))) end++; return log.slice(at + 1, end); };
/** a count back shown on the buns: the log's words for it (from the `first`th bun to go) */
const backs = (ns: number[], first = 1) => ns.map((n, i) => `show back(${first + i},${n})`);

const kids: Record<string, Child> = {
  'right every time': { nums: [7], picks: ['back'] },
  'wrong every time': { nums: [5, 7, 6], picks: ['on'], finds: ['missed', 'missed'] },
  'too many (12), then right under the cloth': { nums: [12, 6], picks: ['back'], finds: ['missed', 'found'] },
  "thinking like the buddy (8)": { nums: [8, 6], picks: ['on'] },
  'sure there are zero': { nums: [0, 0, 0], picks: ['on'], finds: ['shown'] },
  'typing a silly number': { nums: [9999, 9999, 9999] },
  'right first, then every tap and choice wrong': { nums: [7], picks: ['on'], finds: ['missed', 'missed'] },
  'wrong first, then right under the cloth': { nums: [6, 6] },
  'wrong under the cloth, right on the extra tray': { nums: [5, 7, 5] },
  'shown every hands job by "Show me"': { nums: [5, 7, 5], finds: ['shown'], sends: ['shown', 'shown', 'shown', 'shown'] },
};
const again = (c: Child): Child => ({ nums: [...c.nums], picks: c.picks && [...c.picks], finds: c.finds && [...c.finds], sends: c.sends && [...c.sends] });

describe('count back, in numbers', () => {
  it("Sprout Bunny's 11 and the buddy's 4 are no tray's right number, and no tray's slip is 11 or 3", () => {
    const all = Object.values(TRAYS);
    expect(onIdea(FIRST)).toBe(11);
    expect(slipIdea(BUDDY)).toBe(4);
    for (const t of all) { expect(left(t), t.join('−')).not.toBe(11); expect(left(t), t.join('−')).not.toBe(4); expect(slipIdea(t)).not.toBe(11); }
    expect(slipIdea(BUDDY)).not.toBe(left(FIRST));
    expect([countBack(...FIRST), slipCount(...BUDDY), onCount(...FIRST)]).toEqual([[8, 7], [6, 5, 4], [10, 11]]);
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes through with three hands steps, finds the first bun, finishes the buddy\'s count, and writes 6 − 3 = 3', async () => {
    const { notes, said, log } = await play(again(kids['right every time']));
    expect(notes).toEqual({ first: 7 });
    expect(said).toContain(id('right'));
    expect(said.indexOf(id('first.yours'))).toBe(said.indexOf(id('right')) + 1);
    for (const k of ['first.show', 'alone', 'one', 'both.count']) expect(said, k).not.toContain(id(k));
    expect(log.filter(l => l === 'hands')).toHaveLength(3);
    expect(log.filter(l => /^(tapBack|tapFirst)\(/.test(l))).toEqual(['tapBack(9)', 'tapFirst()', 'tapBack(5)']);
    expect(said.slice(-2)).toEqual(['sum.buddy', 'off'].map(id));
    expect(log).toContain('show writeTake(6,3,5)');
  });
  it('the idea is shown once, in the open, before the child is asked anything: each bun hops off with how many are left', async () => {
    const { log } = await play(again(kids['right every time']));
    const ask = log.findIndex(l => l.startsWith('num '));
    expect(after(log, 'intro')).toEqual(['show trayIn(5,2,false)', 'show known("ab",7)', 'show light("b")']);
    expect(after(log, 'need')).toEqual(['show dress(1)']);
    expect(after(log, 'demo')).toEqual(['show topOff()', 'show light("ab")']);
    expect(after(log, 'demo.count')).toEqual([...backs([6, 5]), 'show light("gone")']);
    expect(after(log, 'demo.left')).toEqual(['show back(2,5)', 'show spareOff()', 'show dress(5)']);
    expect(log.indexOf(`say ${id('demo.left')}`)).toBeLessThan(ask);
  });
  it('every number is acted out, even a silly one, and zero gets its own words on any tray', async () => {
    expect((await play(again(kids['typing a silly number']))).log.filter(l => l === 'top(9999)')).toHaveLength(3);
    const zero = await play(again(kids['sure there are zero']));
    expect(zero.log.filter(l => l === 'top(0)')).toHaveLength(3);
    expect(zero.said.filter(l => l === id('try.zero'))).toHaveLength(2);
    expect(zero.said.filter(l => l === id('try.zero.one'))).toHaveLength(1);
    expect(zero.said.filter(l => l === id('zero'))).toHaveLength(3);
    expect(zero.said).not.toContain(id('few'));
  });
  it("each of the child's tries: the pink buns go and the cloth lifts, then the strawberries; the red ring after the line, never in it", async () => {
    for (const kid of Object.values(kids)) {
      const { log, said } = await play(again(kid));
      let from = 0;
      for (const k of said.filter(l => /\.try\.(you|zero|both)/.test(l))) {
        const at = log.indexOf(`say ${k}`, from), pics = after(log, k.slice(8), from);
        expect(pics[0], k).toBe('show uncover()');
        expect(pics[1], k).toMatch(TRY);
        expect(pics.some(l => l.includes('showLeft')), k).toBe(false);
        from = at + 1;
      }
      for (const k of ['try.pal', 'try.pal.you', 'try.buddy'].filter(k => said.includes(id(k)))) expect(after(log, k).some(l => l.includes('showLeft')), k).toBe(false);
    }
  });
  it('when a number question opens: the cloth is on every tray the child is asked about, nothing is lit, no bun has a number, and only the tray\'s number stands', async () => {
    const wrong = await play(again(kids['wrong every time']));
    expect(wrong.opens.map(o => o.covered)).toEqual([true, true, true]);
    expect(wrong.opens.map(o => o.trayNum)).toEqual([FIRST[0], ALONE[0], ONE[0]]);
    const day = await nextDay({ nums: [7] });
    expect(day.opens.map(o => [o.covered, o.trayNum])).toEqual([[true, NEXT_DAY[0]]]);
    for (const kid of Object.values(kids)) for (const o of (await play(again(kid))).opens) { expect(o.lit).toBe(false); expect(o.numbered).toBe(false); expect(o.trayNum).not.toBeNull(); }
    // the trays in the open: the demo and the buddy's
    for (const tray of [`trayIn(${left(DEMO)},${DEMO[1]},false)`, `trayIn(${left(BUDDY)},${BUDDY[1]},false)`]) expect(wrong.log).toContain(`show ${tray}`);
    for (const tray of [`trayIn(${left(FIRST)},${FIRST[1]},true)`, `trayIn(${left(ALONE)},${ALONE[1]},true)`, `trayIn(${left(ONE)},${ONE[1]},true)`]) expect(wrong.log).toContain(`show ${tray}`);
    expect(day.log).toContain(`show trayIn(${left(NEXT_DAY)},${NEXT_DAY[1]},true)`);
  });
  it('the number over the tray is true whenever it stands, never under the cloth is anything lit, and never does it stand while a friend\'s numbers are on the buns', async () => {
    for (const [name, kid] of Object.entries(kids)) expect((await play(again(kid))).bad, name).toEqual([]);
    for (const n of [7, 8, 0, 9999]) expect((await nextDay({ nums: [n] })).bad).toEqual([]);
  });
  it('a wrong number is counted back together, by the child\'s taps, with the cloth off: "Here are all 9 buns"', async () => {
    for (const n of [5, 6, 12, 0, 9999]) {
      const p = await play({ nums: [n, 6] });
      expect(p.said, String(n)).toContain(id('first.show'));
      expect(p.said).not.toContain(id('first.yours'));
      expect(after(p.log, 'first.show')).toEqual(['show again(9,2)', 'show light("b")']);
      const at = p.log.indexOf(`say ${id('first.show')}`);
      expect(p.log.slice(at + 3, at + 6)).toEqual(['hands', 'tapBack(9)', 'sent 2']);
      expect(after(p.log, 'first.left')).toEqual(['show light("gone")', 'show back(2,7)', 'show light("a")']);
      expect(p.log[p.log.indexOf(`say ${id('first.left')}`) + 4]).toBe('go Next');
    }
  });
  it("a child who says 8, the buddy's slip, has it tried once for both, hears the whole reason on their own tray, sends one bun, and gets no buddy tray", async () => {
    const { log, said } = await play(again(kids['thinking like the buddy (8)']));
    const tried = log.indexOf(`say ${id('try.both')}`);
    expect(log[tried - 2]).toBe('buddy thinks 8');
    expect(after(log, 'try.both')).toEqual(['show uncover()', 'top(8)']);
    expect(said.slice(said.indexOf(id('try.both')), said.indexOf(id('try.both')) + 5)).toEqual(['try.both', 'over', 'both.count', 'both.why', 'both.tap'].map(id));
    expect(after(log, 'both.count')).toEqual(['show again(9,2)', 'show known("ab",null)', ...backs([9, 8]), 'show light("gone")']);
    expect(after(log, 'both.why')).toEqual(['show back(1,9)', 'show again(9,2)', 'show light("ab")', 'show back(1,8)']);
    const tap = log.indexOf(`say ${id('both.tap')}`);
    expect(log.slice(tap + 1, tap + 5)).toEqual(['show light("b")', 'hands', 'tapBack(8)', 'sent 1']);
    expect(said[said.indexOf(id('both.tap')) + 1]).toBe(id('first.left'));
    for (const k of ['buddy.in', 'try.buddy', 'buddy.ask', 'first.show', 'first.yours']) expect(said, k).not.toContain(id(k));
    expect(log).not.toContain('tapFirst()');
    // the tray under the cloth follows, and any other number is the child's alone
    expect(said).toContain(id('alone'));
    expect((await play({ nums: [7] })).said).not.toContain(id('try.both'));
  });
  it('Sprout Bunny counts on from 9, 10, 11, on the same nine buns; the child picks the way before anything shows it; 11 is tried, and a child who picked counting on is told they counted on too; the count back is made and zero is said over a still tray', async () => {
    for (const pick of ['back', 'on']) {
      const { log, said } = await play({ nums: [7], picks: [pick] });
      const at = log.indexOf(`say ${id('pal.in')}`);
      expect(log.slice(log.indexOf(`say ${id('first.left')}`), at).some(l => /trayIn|clear/.test(l))).toBe(false);
      expect(after(log, 'pal.in')).toEqual(['show again(9,2)', 'show light("b")', 'show known("ab",null)', 'show light(null)', ...backs([10, 11]), 'pal thinks 11']);
      const tp = pick === 'back' ? 'try.pal' : 'try.pal.you', asked = log.indexOf(`pick ${pick}`), tried = log.indexOf(`say ${id(tp)}`);
      expect(asked).toBeGreaterThan(at);
      expect(asked).toBeLessThan(tried);
      expect(log.slice(at, asked).some(l => /top\(|showLeft/.test(l))).toBe(false);
      expect(after(log, tp)).toEqual(['show spareOff()', 'top(11)']);
      expect(said, tp).not.toContain(id(pick === 'back' ? 'try.pal.you' : 'try.pal'));
      expect(after(log, 'pal.over')).toEqual(['show showLeft()']);
      expect(said).toContain(id(`pal.${pick}`));
      expect(after(log, `pal.${pick}`)).toEqual(['show again(9,2)', ...backs([8, 7]), 'show light("a")', 'show known("ab",7)']);
      expect(log[log.indexOf(`say ${id(`pal.${pick}`)}`) + 6]).toBe('go Next');
    }
  });
  it("the buddy's count is put on the buns as it is said, its 4 is tried with the buns aside, and the child's tap comes with no strawberry and no ring on the table", async () => {
    const { log } = await play(again(kids['right every time']));
    expect(after(log, 'buddy.in')).toEqual(['show trayIn(3,3,false)', 'show known("ab",6)', 'show light("b")', 'show known("ab",null)', 'show light(null)', ...backs([6, 5, 4]), 'buddy thinks 4']);
    expect(after(log, 'try.buddy')).toEqual(['show aside()', 'top(4)']);
    expect(after(log, 'buddy.over')).toEqual(['show showLeft()']);
    const ask = log.indexOf(`say ${id('buddy.ask')}`);
    expect(log.slice(ask + 1, ask + 4)).toEqual(['show topOff()', 'hands', 'tapFirst()']);
  });
  it('the tap can be wrong: a hint and a second go, then the bun pointed out; each way the tray is put back with a true 6 and the first bun hops off with 5; the child\'s taps finish the count', async () => {
    const run = async (finds: Same[]) => { const p = await play({ nums: [7], finds }); return { ...p, part: p.said.slice(p.said.indexOf(id('buddy.ask')) + 1, p.said.indexOf(id('buddy.so')) + 1), taps: p.log.filter(l => l === 'tapFirst()').length }; };
    const found = await run(['found']), second = await run(['missed', 'found']), twice = await run(['missed', 'missed']), shown = await run(['shown']);
    expect([found.part, found.taps]).toEqual([['buddy.found', 'buddy.tap', 'buddy.so'].map(id), 1]);
    expect([second.part, second.taps]).toEqual([['buddy.hint', 'buddy.found', 'buddy.tap', 'buddy.so'].map(id), 2]);
    expect([twice.part, twice.taps]).toEqual([['buddy.hint', 'buddy.look', 'buddy.tap', 'buddy.so'].map(id), 2]);
    // the hint names the number on the bun tapped, and not the answer
    expect(second.film).toContain('SAID: Yes, 5 is too big. But the count went wrong before that bun.');
    expect([shown.part, shown.taps]).toEqual([['buddy.look', 'buddy.tap', 'buddy.so'].map(id), 1]);
    for (const p of [found, second, twice, shown]) {
      const k = p.said.includes(id('buddy.found')) ? 'buddy.found' : 'buddy.look';
      expect(after(p.log, k)).toEqual(['show back(1,6)', 'show again(6,3)', 'show light("ab")', 'show back(1,5)']);
      const tap = p.log.indexOf(`say ${id('buddy.tap')}`);
      expect(p.log.slice(tap + 1, tap + 5)).toEqual(['show light("b")', 'hands', 'tapBack(5)', 'sent 2']);
      expect(after(p.log, 'buddy.so')).toEqual([...backs([5, 4, 3]), 'show light("a")']);
      expect(p.log[p.log.indexOf(`say ${id('buddy.so')}`) + 5]).toBe('go Next');
    }
  });
  it('a child not right at first gets a tray under the cloth, asked cold; one wrong there gets one more tray under the cloth with one pink bun, and its sum', async () => {
    const right = await play(again(kids['wrong first, then right under the cloth']));
    expect(after(right.log, 'alone')).toEqual(['show trayIn(6,2,true)', 'show known("ab",8)', 'show light("b")', 'show light(null)']);
    const asked = right.log.indexOf(`say ${id('alone')}`) + 5;
    expect(right.log.slice(asked, asked + 2)).toEqual([`say ${id('how')}`, 'num 6']);
    expect(after(right.log, 'alone.show')).toEqual(['show again(8,2)', 'show light("b")']);
    expect(after(right.log, 'alone.left')).toEqual(['show light("gone")', ...backs([7, 6]), 'show light("a")']);
    expect(right.said).not.toContain(id('one'));
    expect(right.said.slice(-2)).toEqual(['sum.alone', 'off'].map(id));
    for (const kid of [kids['wrong under the cloth, right on the extra tray'], kids['wrong every time']]) {
      const p = await play(again(kid));
      const at = p.said.indexOf(id('one'));
      expect(at).toBeGreaterThan(p.said.indexOf(id('alone.left')));
      expect(p.log[p.log.indexOf(`say ${id('one')}`) - 2]).toBe('go Next');
      expect(after(p.log, 'one')).toEqual(['show trayIn(5,1,true)', 'show known("ab",6)', 'show light("b")', 'show light(null)']);
      expect(p.said).toContain(id('try.you.one'));
      expect(after(p.log, 'one.left')).toEqual(['show again(6,1)', 'show light("b")', 'show back(1,5)', 'show light("a")']);
      expect(p.said.slice(-2)).toEqual(['sum.one', 'off'].map(id));
    }
    // the ".one" lines are heard on that tray only, and every other tray has the plain ones
    for (const kid of Object.values(kids)) {
      const p = await play(again(kid)), one = p.said.indexOf(id('one'));
      p.said.forEach((l, i) => { if (/\.one$/.test(l) && l !== id('one')) expect(one >= 0 && i > one, l).toBe(true); if (one >= 0 && i > one && /\.try\.(you|zero)$/.test(l)) expect.fail(`${l} on the extra tray`); });
    }
  });
  it('"Show me" for each hands job: the line for what "Show me" did, and the same ending as every child', async () => {
    const p = await play(again(kids['shown every hands job by "Show me"']));
    expect(p.said).toContain(id('alone.seen'));
    expect(p.said).not.toContain(id('alone.left'));
    expect(p.said).toContain(id('buddy.look'));
    for (const kid of Object.values(kids)) expect((await play(again(kid))).said.at(-1)).toBe(id('off'));
  });
  it('the sum is written last, piece by piece as it is read, with the minus sign alone lit at "take away"; it waits for the child; then the buns that went are lit and the tray goes', async () => {
    const cases: [Child, string, string, number][] = [[kids['right every time'], 'buddy', '6,3', 3], [kids['wrong first, then right under the cloth'], 'alone', '8,2', 6], [kids['wrong every time'], 'one', '6,1', 5]];
    for (const [kid, k, sum, n] of cases) {
      const p = await play(again(kid));
      expect(after(p.log, `sum.${k}`)).toEqual([`show writeTake(${sum},1)`, 'show light("every")', `show writeTake(${sum},2)`, 'show light("sign")', `show writeTake(${sum},3)`, 'show light("gone")', `show writeTake(${sum},5)`, 'show light("a")']);
      const at = p.log.indexOf(`say ${id(`sum.${k}`)}`);
      expect(p.log.slice(at).filter(l => l.startsWith('go '))).toHaveLength(1);
      expect(p.log.slice(at).some(l => l.startsWith('num ') || l === 'hands')).toBe(false);
      expect(p.log.slice(-2), String(n)).toEqual(['show light("gone")', 'show clear()']);
    }
  });
  it('the next day: a new tray of 10 under the cloth, how many, and the count back with one number for each bun either way', async () => {
    for (const n of [7, 8, 6, 0, 9999]) {
      const p = await nextDay({ nums: [n] });
      expect(after(p.log, 'check')).toEqual(['show trayIn(7,3,true)', 'show known("ab",10)', 'show light("b")', 'show light(null)']);
      expect(p.log).toContain(`top(${n})`);
      expect(p.said).toContain(id(n === 7 ? 'right' : n === 0 ? 'zero' : n < 7 ? 'few' : 'over'));
      expect(p.said).not.toContain(id('try.both'));
      expect(after(p.log, 'next.show')).toEqual(['show again(10,3)', ...backs([9, 8, 7]), 'show light("a")']);
      expect(p.log.slice(-2)).toEqual(['go Next', 'clear()']);
    }
  });
  it('the end card gives the first answer only with the right number beside it', () => {
    for (const first of [7, 5, 8, 0]) expect(BACK_LESSON.card({ first }).join(' ')).toContain(`When 2 of 9 buns go, 7 are left.`);
    expect(BACK_LESSON.card({ first: 5 })[0]).toBe('Your first answer was 5. When 2 of 9 buns go, 7 are left.');
  });
});

describe('a tap that goes wrong while the buns go', () => {
  it('has a short kind line for each way: a blue bun, a bun that has gone, and a blue bun while the first bun that went is looked for', () => {
    expect(slipIds(BACK_SLIPS)).toEqual(['slip.stay', 'slip.gone', 'slip.find'].map(id));
    expect(BEAT_LINES.find(l => l.id === BACK_SLIPS.back?.find)?.text).toBe('That bun stayed on the tray. Look at the buns that went, and their numbers.');
    expect(BEAT_LINES.find(l => l.id === BACK_SLIPS.back?.stay)?.text).toMatch(/blue buns stay on the tray\. Tap a pink bun/);
    expect(BEAT_LINES.find(l => l.id === BACK_SLIPS.back?.gone)?.text).toMatch(/has gone already/);
  });
  it('is told why once in a lesson, and after that the bun only shakes', () => {
    const heard: string[] = [], once = new OnceEach(x => heard.push(x));
    for (let i = 0; i < 3; i++) for (const x of slipIds(BACK_SLIPS)) once.say(x);
    expect(heard).toEqual(slipIds(BACK_SLIPS));
  });
  it('the tray asks for these lines only through the once-each keeper, and keeps them with its count words', () => {
    const kit = readFileSync(new URL('../../three/frameKit.ts', import.meta.url), 'utf8');
    const uses = kit.split('\n').filter(l => /this\.slips\.back/.test(l));
    expect(uses.length).toBeGreaterThan(0);
    for (const l of uses) expect(l).toContain('this.once.say(');
    expect(readFileSync(new URL('./backLesson.ts', import.meta.url), 'utf8')).toContain('slips: BACK_SLIPS');
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  for (const [name, kid] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    expect(scriptProblems({ steps: stepsOf((await play(again(kid))).log), announces })).toEqual([]);
  });
  it('the next day too', async () => {
    for (const n of [7, 8, 0, 9999]) expect(scriptProblems({ steps: stepsOf((await nextDay({ nums: [n] })).log), announces })).toEqual([]);
  });
  const words = (line: string) => BEAT_LINES.find(l => l.id === line)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen', async () => {
    for (const [name, kid] of Object.entries(kids)) expect(stillStretches(stepsOf((await play(again(kid))).log), words), name).toEqual([]);
    for (const n of [7, 8, 0]) expect(stillStretches(stepsOf((await nextDay({ nums: [n] })).log), words)).toEqual([]);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    const move = /^(show )?(trayIn|top|dress|topOff|showLeft|clear|back|again|uncover|spareOff|aside)\(/;
    /** the line a move is made in (the line said with pictures that it follows), or null when it is made in silence */
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || TRY.test(log[j]) || / thinks /.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    // The stops kept, each with its reason:
    // 1. every question: "How many will be left?" (up to three times) and "Count on or count back?";
    // 2. the child's taps that send the pink buns off (a count word is heard at each: a count can't be said under a line);
    // 3. "Tap the bun where your buddy's count first went wrong", then the child's tap, and the hint before a second tap;
    // 4. each try stands a moment before its result line (the child's, Sprout Bunny's, the buddy's);
    // 5. zero: nothing is coming, so nothing moves under "picks no strawberries at all";
    // 6. the next day's tray leaves after the last line, with nothing left to say over it.
    // Only the last is a move made by the world outside a line:
    for (const kid of Object.values(kids)) expect(alone((await play(again(kid))).log)).toEqual([]);
    expect(alone((await nextDay({ nums: [7] })).log)).toEqual(['clear()']);
    const wrong = await play(again(kids['wrong every time']));
    const where = (l: string, from = 0) => lineOf(wrong.log, wrong.log.indexOf(l, from));
    expect(where('show trayIn(7,2,true)')).toBe(id('turn'));
    expect(where('top(5)')).toBe(id('try.you'));
    expect(where('top(11)')).toBe(id('try.pal.you'));
    expect(where('top(4)')).toBe(id('try.buddy'));
    expect(where('show clear()', wrong.log.indexOf(`say ${id('sum.one')}`))).toBe(id('off'));
    const steps = stepsOf(wrong.log).filter(x => x.k !== 'show');
    const around = (v: string) => { const at = steps.findIndex(x => x.k === 'act' && x.v === v); return [steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`); };
    expect(around('top(5)')).toEqual([`say ${id('try.you')}`, `say ${id('few')}`]);
    expect(around('top(11)')).toEqual([`say ${id('try.pal.you')}`, `say ${id('pal.over')}`]);
    expect(around('top(4)')).toEqual([`say ${id('try.buddy')}`, `say ${id('buddy.over')}`]);
  });
  it('nothing said before a number question gives its answer away', async () => {
    const { log } = await play(again(kids['wrong every time']));
    const line = (l: string) => BEAT_LINES.find(x => x.id === l.slice(4))!.text;
    for (const [k, answer] of [['turn', left(FIRST)], ['alone', left(ALONE)], ['one', left(ONE)]] as const) {
      const from = log.indexOf(`say ${id(k)}`), to = log.findIndex((l, i) => i > from && l.startsWith('num '));
      for (const l of log.slice(from, to)) if (l.startsWith('say ')) expect(line(l), l).not.toMatch(new RegExp(`\\b${answer}\\b`));
    }
    const day = (await nextDay({ nums: [7] })).log;
    for (const l of day.slice(0, day.findIndex(x => x.startsWith('num ')))) if (l.startsWith('say ')) expect(line(l), l).not.toMatch(/\b7\b/);
  });
  it('every child has at least two hands steps, the right child three; the child who said 8 sends one bun on the first tray', async () => {
    for (const [name, kid] of Object.entries(kids)) expect((await play(again(kid))).log.filter(l => l === 'hands').length, name).toBeGreaterThanOrEqual(2);
    expect((await play(again(kids['thinking like the buddy (8)']))).log.filter(l => l.startsWith('sent '))).toEqual(['sent 1', 'sent 2']);
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES.filter(l => l.id.startsWith('ep.back.')))).toEqual([]);
  });
  it("the right child's path is at most 400 words, with the count words heard at taps", async () => {
    const p = await play(again(kids['right every time']));
    const n = p.said.reduce((sum, line) => sum + spokenWords(line), 0);
    console.log(`Count Back, the child who is right every time: ${n} narrator words and ${p.heard()} count words at taps, ${n + p.heard()} in all, about ${Math.round((n + p.heard()) / 2.6)} s of speech at 2.6 words a second`);
    expect(n + p.heard()).toBeLessThanOrEqual(400);
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.back.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [
      ['A CHILD WHO IS RIGHT EVERY TIME (says 7 under the cloth; taps the pink buns; picks "Count back: 8, 7"; finds the first bun; taps the other two)', kids['right every time']],
      ['A CHILD WHO IS WRONG ALL THE WAY (says 5; picks "Count on: 10, 11"; taps a wrong bun twice; says 7 on the tray just for them, then 6 on the extra tray)', kids['wrong every time']],
      ['A CHILD WHO SAYS 8, AS THE BUDDY WOULD (so there is no buddy tray); PICKS "Count on: 10, 11"; THEN SAYS 6 UNDER THE CLOTH', kids['thinking like the buddy (8)']],
      ['A CHILD WHO SAYS 0 EVERY TIME AND ASKS TO BE SHOWN THE BUN', kids['sure there are zero']],
    ];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = await play(again(kid));
      const still = stillStretches(stepsOf(p.log), words), n = p.said.reduce((sum, line) => sum + spokenWords(line), 0);
      const waits = p.log.filter(l => l.startsWith('num ') || l.startsWith('pick ') || l.startsWith('go ') || l === 'hands').length;
      parts.push(who, '', ...p.film, '', `STILL STRETCHES LEFT: ${still.length ? still.join('; ') : 'none'}`,
        `WORDS SAID: ${n}, and ${p.heard()} count words at taps: about ${Math.round((n + p.heard()) / 2.6)} s of talking at 2.6 words a second, and ${waits} waits for the child (a question, the hands, or Next)`, '', '');
    }
    for (const n of [7, 8]) {
      const p = await nextDay({ nums: [n] });
      parts.push(`THE NEXT DAY, A CHILD WHO SAYS ${n} FOR 10 BUNS WITH 3 GOING`, '', ...p.film, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.back.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BACK_LINES).toHaveLength(53);
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.back.')).map(l => l.id).sort()).toEqual([...BACK_LINES].sort());
    for (const line of BACK_LINES) expect(LEARN_LINES.some(l => l.id === line), line).toBe(true);
  });
  it('every line the script can say is said by some child; only the two for a wrong tap are left to the tray', async () => {
    const heard = new Set<string>();
    for (const kid of Object.values(kids)) for (const line of (await play(again(kid))).said) heard.add(line);
    for (const n of [7, 8]) for (const line of (await nextDay({ nums: [n] })).said) heard.add(line);
    expect(BACK_LINES.filter(line => !heard.has(line))).toEqual(slipIds(BACK_SLIPS));
  });
  it('a line is 6 to 40 spoken words; a feeling tag opens each spoken form and is in no words on screen; no digit is read', () => {
    for (const line of BACK_LINES) {
      expect(spokenWords(line), line).toBeGreaterThanOrEqual(6);
      expect(spokenWords(line), line).toBeLessThanOrEqual(40);
      expect(spokenOf(line), line).toMatch(/^\[[a-z]+(, [a-z]+)*\] \S/);
      expect(BEAT_LINES.find(l => l.id === line)!.text, line).not.toMatch(/[[\]]/);
      expect(wordsOf(spokenOf(line)), line).not.toMatch(/\d|\{|−/);
    }
  });
  it('a count said in a line has a full stop after each count word, so the voice does not run them together', () => {
    const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
    const stops = (ns: number[]) => new RegExp(ns.map(n => `${WORD[n]}\\.`).join(' '), 'i');
    const lines: [string, number[]][] = [['both.count', slipCount(...FIRST)], ['pal.in', onCount(...FIRST)], ['pal.back', countBack(...FIRST)], ['pal.on', countBack(...FIRST)],
      ['buddy.in', slipCount(...BUDDY)], ['buddy.so', countBack(...BUDDY)], ['alone.left', countBack(...ALONE)], ['alone.seen', countBack(...ALONE)], ['one.left', countBack(...ONE)]];
    for (const [k, ns] of lines) expect(spokenOf(id(k)), k).toMatch(stops(ns));
  });
  it('"left" is never said for going, and a few words that can be heard another way are kept out', () => {
    const NUMBER = '(\\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
    for (const line of BACK_LINES) for (const form of [BEAT_LINES.find(l => l.id === line)!.text, wordsOf(spokenOf(line))]) {
      expect(form, line).not.toMatch(/\bleft the\b|\bhas left\b|\bleft over\b|\bstart at\b|\bjust before\b|\bstarted with\b|\bbegan at\b/i);
      expect(form, line).not.toMatch(new RegExp(`\\b${NUMBER} too\\b`, 'i'));
      if (!/\.sum\./.test(line)) expect(form, line).not.toMatch(/take away/i);
    }
    for (const k of ['sum.buddy', 'sum.alone', 'sum.one']) expect(spokenOf(id(k))).toMatch(/take away/);
  });
  it('the numbers in the lines are the numbers on the trays', () => {
    const has = (k: string, ...parts: string[]) => { for (const p of parts) expect(text(k), `${k}: ${p}`).toContain(p); };
    const [d, f, b, a, o, x] = [countBack(...DEMO), countBack(...FIRST), countBack(...BUDDY), countBack(...ALONE), countBack(...ONE), countBack(...NEXT_DAY)];
    has('intro', `${DEMO[0]} buns`, `${DEMO[1]} pink`);
    has('demo', `${DEMO[0]} is all the buns`);
    has('demo.count', `${d[0]} are left`, `${d[1]} are left`, `back from ${DEMO[0]}`);
    has('demo.left', `last number is ${left(DEMO)}`, `${left(DEMO)} strawberries`);
    has('turn', `${FIRST[0]} buns`, `${FIRST[1]} pink`);
    has('try.both', `said ${slipIdea(FIRST)}`, `${slipIdea(FIRST)} strawberries`);
    has('both.count', slipCount(...FIRST).join(', '));
    has('both.why', `said ${FIRST[0]} for the first bun`, `${f[0]} are left`);
    has('first.show', `all ${FIRST[0]} buns`);
    has('first.yours', `your ${left(FIRST)}`);
    has('first.left', `last number was ${left(FIRST)}`, `${left(FIRST)} buns are left`);
    has('pal.in', `${FIRST[0]} buns`, `${FIRST[1]} pink`, onCount(...FIRST).join(', '));
    has('try.pal', `${onIdea(FIRST)} are left`, `${onIdea(FIRST)} strawberries`);
    has('try.pal.you', `counted on to ${onIdea(FIRST)}`, `${onIdea(FIRST)} strawberries`);
    has('pal.ask', `counted on from ${FIRST[0]}`);
    has('pal.over', `${onIdea(FIRST) - left(FIRST)} strawberries`, `fewer than ${onIdea(FIRST)}`);
    for (const k of ['pal.back', 'pal.on']) has(k, f.join(', '), `If no bun goes, nothing changes. Still ${left(FIRST)}.`);
    has('buddy.in', `${BUDDY[0]} buns`, `${BUDDY[1]} pink`, slipCount(...BUDDY).join(', '));
    has('try.buddy', `${slipIdea(BUDDY)} are left`, `${slipIdea(BUDDY)} strawberries`);
    has('buddy.over', `fewer than ${slipIdea(BUDDY)}`);
    for (const k of ['buddy.found', 'buddy.look']) has(k, `${BUDDY[0]} is all the buns`, `${b[0]} are left`);
    has('buddy.so', b.join(', '), `${left(BUDDY)} buns are left, not ${slipIdea(BUDDY)}`);
    has('alone', `${ALONE[0]} buns`, `${ALONE[1]} pink`);
    has('alone.show', `all ${ALONE[0]} buns`);
    has('alone.left', `${ALONE[1]} buns`, a.join(', '), `${left(ALONE)} buns are left`);
    has('alone.seen', `${ALONE[1]} pink buns`, a.join(', '), `${left(ALONE)} buns are left`);
    has('one', `${ONE[0]} buns`, 'The pink bun will go, and a cloth keeps the others warm');
    has('one.left', `all ${ONE[0]} buns, with the cloth off`, `${o[0]}. ${left(ONE)} buns are left`);
    has('sum.buddy', `${BUDDY[0]} − ${BUDDY[1]} = ${left(BUDDY)}`);
    has('sum.alone', `${ALONE[0]} − ${ALONE[1]} = ${left(ALONE)}`);
    has('sum.one', `${ONE[0]} − ${ONE[1]} = ${left(ONE)}`);
    has('check', `${NEXT_DAY[0]} buns`, `${NEXT_DAY[1]} pink`);
    has('next.show', `all ${NEXT_DAY[0]} buns`, `${x[0]} are left`, `Then ${x[1]}`, `Then ${x[2]}`, `${left(NEXT_DAY)} buns are left`);
  });
});
