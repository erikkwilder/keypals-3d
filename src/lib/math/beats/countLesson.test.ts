// How Many Cookies? played with a pretend child and a pretend world: every kind of child gets to the end,
// every number the child gives is acted out with plates, nothing is said that gives an answer away before
// it's asked, and the words keep to the lesson rules. (The film itself is checked by playing it.)
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { COUNT_LESSON, COUNT_LINES, type CountWorld } from './countLesson';
import type { Teller } from './types';
import { countPath, numbersOn, plateMeaning, slipped } from './count';
import { BEAT_LINES, LEARN_LINES } from '../../content/voice';
import { lineProblems, scriptProblems, stillStretches, type Step } from './rules';

/** `finds`: what each tap on a friend's slip is (the right cookie, a wrong one, or asking to be shown); a child
 *  with none finds every slip first go */
type Child = { nums: number[]; finds?: ('yes' | 'no' | 'shown')[] };
/** what a reader of the cold read is told each picture is */
const PICTURE: Record<string, string> = {
  trayIn: 'the tray comes in and the cookies drop onto it, one after another',
  'trayIn(7,{"mixed":true})': 'the tray comes in and seven cookies drop onto it one after another, all over it, not in a row',
  plateFor: 'one plate slides into the empty row in front of the tray, and the cookie at the front of the tray hops onto it: one cookie on a plate of its own, two cookies still on the tray',
  wonder: 'a "?" card pops up in the middle of the cookies',
  plateBack: 'the "?" goes; the cookie hops back onto the tray and its plate slides away, so all the cookies are on the tray again',
  unsure: 'a "?" card pops onto one cookie, then another, then a third; they stay until Sprout Bunny starts counting',
  showSlip: 'a red ring comes on the cookie the count went wrong on, and it shakes',
  'recall("skip")': "the buddy's numbers are still on the cookies; the cookie with no number shakes in its red ring",
  'recall("twice")': "the buddy's numbers go; the red ring moves to the cookie Sprout Bunny counted twice, which gets its two numbers back (3 and 5, one above the other) and shakes",
  platesOff: 'the plates slide away and the cookies hop back to where they sat',
  trayOut: 'the tray slides away to the side with its cookies, and their plates if they are on plates',
  clearNumbers: 'the numbers come off the cookies',
  plates: 'the plates come out one after another and each cookie gets onto its plate; when they are all out, a cookie left with no plate or a plate left empty gets a red ring',
  bump: 'Sprout Bunny hops, the table shakes, the numbers go, and the cookies slide round the tray into a ring',
  party: 'the cookies on their plates slide off to the party, one after another',
};
function pretend(child: Child) {
  const log: string[] = [], said: string[] = [];
  /** inside a line's picture: the second of the line it comes at */
  let cue: number | null = null;
  /** the run as a reader would follow it: each line as it shows on screen (its numbers filled in), and what the picture or the child does */
  const film: string[] = [];
  const shown = (id: string, n?: number, m?: number) => (BEAT_LINES.find(l => l.id === id)?.text ?? id).replaceAll('{n}', String(n ?? '')).replaceAll('{m}', String(m ?? ''));
  const world = new Proxy({} as CountWorld, {
    get: (_, k: string) => {
      if (k === 'slipCount') return async (who: string, slip: string) => { log.push(`slipCount("${who}","${slip}")`); film.push(`(picture: ${who === 'pal' ? 'Sprout Bunny' : 'the buddy'} counts the 7 cookies where they lie, a number landing on each one counted; ${slip === 'twice' ? 'one cookie is counted twice and ends up with two numbers' : 'one cookie is skipped and ends up with no number'})`); return countPath(7, slip as 'twice').length; };
      if (k === 'tapSlip') return async () => { const r = child.finds?.shift() ?? 'yes'; log.push(`tapSlip() ${r}`); film.push(`(the child taps ${r === 'yes' ? 'the right cookie' : r === 'no' ? 'a different cookie, which shakes' : '"Show me"'})`); return r; };
      return (...a: unknown[]) => {
        // (how long a move takes is the kit's business: the log keeps what happens, the cold read says how long.
        // A real try, the plates for a number or the bump, is itself wherever it happens: rules 6 to 8 hold it
        // inside a line as they do after one)
        const o = k === 'trayIn' ? { ...(a[1] as { over?: number } | undefined) } : null;
        const over = k === 'plates' ? a[1] : k === 'bump' || k === 'party' || k === 'trayOut' ? a[0] : o?.over;
        if (o) { delete o.over; a = Object.keys(o).length ? [a[0], o] : [a[0]]; } else if (k === 'plates') a = a.slice(0, 1); else if (k === 'bump' || k === 'party' || k === 'trayOut') a = [];
        const real = k === 'plates' || k === 'bump';
        const l = `${k}(${a.map(x => JSON.stringify(x)).join(',')})`, what = k === 'pointAt' ? `a yellow ring lights cookie number ${a[0]}` : PICTURE[l] ?? PICTURE[k] ?? l;
        // (a picture that goes with a line, acted out while it is said, is a 'show')
        log.push(cue == null || real ? l : `show ${l}`); film.push(cue == null ? `(picture: ${what})` : `(picture, ${cue} s into that line${over ? `, taking ${over} s` : ''}: ${what})`);
        return Promise.resolve();
      };
    },
  });
  const speak = (id: string, n?: number, m?: number) => { said.push(id); log.push(`say ${id}`); film.push(`SAID: ${shown(id, n, m)}`); };
  const teller: Teller = {
    say: async (id, n, m) => { speak(id, n, m); },
    // (a line said with its pictures: marked as one, then each picture in turn as a 'show')
    sayWith: async (id, cues, n, m) => { log.push('with pictures'); speak(id, n, m); for (const [at, act] of [...cues].sort((a, b) => a[0] - b[0])) { cue = at; await act(); } cue = null; },
    num: async (q, id, k) => { if (id) speak(id, k); const n = child.nums.shift(); if (n == null) throw new Error('the lesson asked for more numbers than this child has'); log.push(`num ${n}`); film.push(`(asked "${q}": the child types ${n})`); return n; },
    pick: async (_, choices, id) => { if (id) speak(id); log.push(`pick ${choices[0].id}`); return choices[0].id as never; },
    hands: async (words, job) => { log.push('hands'); film.push(`(the child's hands: ${words})`); await job(); },
    go: async l => { log.push(`go ${l}`); film.push(`(the child taps ${l})`); }, wait: async () => {},
    buddy: () => {}, pal: () => {}, thought: (w, t) => { if (t) { log.push(`${w} thinks ${t}`); film.push(`(a thought over ${w === 'pal' ? "Sprout Bunny's" : "the buddy's"} head: ${t})`); } }, myBet: () => {}, beat: () => {},
  };
  return { log, said, world, teller, film };
}
/** The run as the rules see it: a number of plates, a friend's count, a counting demo and a bump are things
 *  tried and acted out; the light going along the numbers and the recount are the answer worked out. */
const stepsOf = (log: string[]): Step[] => log.flatMap((l, i): Step[] => {
  if (l.startsWith('say ')) {
    const shown = log[i - 1] === 'with pictures';
    // (the light going to each cookie as its number is said is the answer being worked out, as the light that
    // runs along by itself is: rules 10 and 11 hold it too)
    const next = log.slice(i + 1), pics = next.slice(0, Math.max(0, next.findIndex(x => !x.startsWith('show '))));
    const lit: Step[] = shown && pics.some(x => x.startsWith('show pointAt(')) ? [{ k: 'answer', v: 'pointAt()' }] : [];
    return [...lit, { k: 'say', v: l.slice(4), shown }];
  }
  if (l.startsWith('show ')) return [{ k: 'show', v: l.slice(5) }];
  if (l.startsWith('go ')) return [{ k: 'go', v: l.slice(3) }];
  // (the child's hands at work are a wait for the child, as a question is)
  if (l.startsWith('num ') || l.startsWith('pick ') || l === 'hands') return [{ k: 'ask', v: l }];
  if (/^(plates|slipCount|demoCount|bump)\(/.test(l)) return [{ k: 'act', v: l }];
  if (/^(pointCount|tapHere)\(/.test(l)) return [{ k: 'answer', v: l }];
  return [];
});
const announces = /\.try\./;
const play = async (c: Child) => { const p = pretend(c); const notes = await COUNT_LESSON.play(p.teller, p.world); return { ...p, notes }; };

describe('counting, in numbers', () => {
  it('plates mean one each, some cookies left out, or plates left empty', () => {
    expect(plateMeaning(5, 5)).toEqual({ kind: 'full' });
    expect(plateMeaning(4, 5)).toEqual({ kind: 'short', missing: 1 });
    expect(plateMeaning(0, 5)).toEqual({ kind: 'short', missing: 5 });
    expect(plateMeaning(9999, 7)).toEqual({ kind: 'over', extra: 9992 });
  });
  it('the two slips give one too many and one too few, and say which cookie', () => {
    const twice = countPath(7, 'twice'), skip = countPath(7, 'skip');
    expect(twice).toHaveLength(8); expect(skip).toHaveLength(6);
    expect(numbersOn(twice, 7)[slipped(twice, 7)]).toHaveLength(2);
    expect(numbersOn(skip, 7)[slipped(skip, 7)]).toHaveLength(0);
    expect(slipped(countPath(7), 7)).toBe(-1);
    // (the cookie counted twice gets its two numbers apart, so the slip shows: not 3 and 4)
    const two = numbersOn(twice, 7)[slipped(twice, 7)];
    expect(two[1] - two[0]).toBeGreaterThan(1);
  });
});

describe('the lesson, played by every kind of child', () => {
  it('a child who is right goes straight through, and still sees where each answer comes from', async () => {
    const { log, notes, said } = await play({ nums: [5, 7, 7] });
    expect(notes).toEqual({ first: 5, second: 7, moved: 7 });
    expect(said).toContain('ep.count.b5.why');
    expect(said).toContain('ep.count.b7.why');
    expect(said).not.toContain('ep.count.b5.show');
    expect(log.filter(l => l.startsWith('pointCount'))).toHaveLength(2); // each of their counts
    // (the shown count's last line lights each cookie as its number is said)
    const demo = log.indexOf('say ep.count.demo.last');
    expect(log.slice(demo + 1, demo + 4)).toEqual(['show pointAt(1)', 'show pointAt(2)', 'show pointAt(3)']);
    // (they knew the number hadn't changed: told why, and not made to count them again)
    expect(log).not.toContain('tapHere()');
    expect(said).toContain('ep.count.moved.right');
  });
  it('the counting is shown before the child is asked to do any', async () => {
    const { log } = await play({ nums: [5, 7, 7] });
    expect(log.indexOf('demoCount()')).toBeLessThan(log.indexOf('hands'));
    expect(log.indexOf('demoCount()')).toBeLessThan(log.findIndex(l => l.startsWith('num ')));
  });
  it('the child always counts with their own hands before being asked how many', async () => {
    const { log } = await play({ nums: [5, 7, 7] });
    const asks = log.map((l, i) => l.startsWith('num ') ? i : -1).filter(i => i >= 0);
    expect(log.slice(0, asks[0]).includes('tapCount()')).toBe(true);
    expect(log.slice(asks[0] + 1, asks[1]).includes('tapCount()')).toBe(true);
  });
  it('every number is acted out with that many plates, even a silly one', async () => {
    const { log, said } = await play({ nums: [9999, 0, 3, 4] });
    expect(log).toContain('plates(9999)');
    expect(log).toContain('plates(0)');
    // (zero gets its own words: no plates at all, not "your 0 plates weren't enough")
    expect(JSON.stringify(said)).toMatch(/ep\.count\.zero/);
    expect(JSON.stringify(said)).not.toMatch(/Your 0 plates/);
    expect(log).toContain('plates(3)');
  });
  it('a wrong count is looked at together, never asked again straight after being shown', async () => {
    const { said, log } = await play({ nums: [4, 8, 6, 3] });
    expect(said).toContain('ep.count.b5.show');
    expect(said).toContain('ep.count.b7.show');
    const shown = said.indexOf('ep.count.b5.show');
    expect(said.slice(shown, said.indexOf('ep.count.mixed'))).not.toContain('ep.count.how');
    expect(log).toContain('plates(5)');
    expect(log).toContain('plates(7)');
  });
  it('the friends count the mixed-up cookies with the two slips, and their numbers are shown', async () => {
    const { log } = await play({ nums: [5, 7, 7] });
    expect(log).toContain('slipCount("pal","twice")');
    expect(log).toContain('pal thinks 8');
    expect(log).toContain('slipCount("buddy","skip")');
    expect(log).toContain('buddy thinks 6');
  });
  it('the child finds each friend\'s slip with a tap: told so when they do, shown after two misses or when they ask', async () => {
    const found = await play({ nums: [5, 7, 7] });
    expect(found.said).toContain('ep.count.pal.found');
    expect(found.said).toContain('ep.count.buddy.found');
    expect(found.said).not.toContain('ep.count.find.no.two');
    // one miss, then the right cookie: told what the wrong cookie had, and still gets the credit
    const second = await play({ nums: [5, 7, 7], finds: ['no', 'yes', 'no', 'yes'] });
    expect(second.said.filter(id => id.startsWith('ep.count.find.no'))).toEqual(['ep.count.find.no.two', 'ep.count.find.no.none']);
    expect(second.said).toContain('ep.count.pal.found');
    // two misses: the red ring shows it, and the line doesn't say "you found it"
    const missed = await play({ nums: [5, 7, 7], finds: ['no', 'no', 'no', 'no'] });
    expect(missed.log.filter(l => l.startsWith('tapSlip'))).toHaveLength(4);
    // (told what the wrong cookie had once for each friend, not again just before being shown)
    expect(missed.said.filter(id => id.startsWith('ep.count.find.no'))).toEqual(['ep.count.find.no.two', 'ep.count.find.no.none']);
    expect(missed.said).toContain('ep.count.pal.shown');
    expect(missed.said).toContain('ep.count.buddy.shown');
    expect(missed.said).not.toContain('ep.count.pal.found');
    // "Show me": shown at once, no "that cookie has..." line
    const asked = await play({ nums: [5, 7, 7], finds: ['shown', 'shown'] });
    expect(asked.said).toContain('ep.count.pal.shown');
    expect(asked.said).not.toContain('ep.count.find.no.two');
    // every way, the ring goes on the cookie: at once, as "You found it" begins, when the child found it, and with
    // the words "here it is" when they didn't
    for (const r of [found, second]) for (const who of ['pal', 'buddy']) { const at = r.log.indexOf(`say ep.count.${who}.found`); expect(r.log.slice(at - 1, at + 2)).toEqual(['with pictures', `say ep.count.${who}.found`, 'show showSlip()']); }
    for (const r of [missed, asked]) for (const who of ['pal', 'buddy']) { const at = r.log.indexOf(`say ep.count.${who}.shown`); expect(r.log.slice(at - 1, at + 2)).toEqual(['with pictures', `say ep.count.${who}.shown`, 'show showSlip()']); }
  });
  it('after the bump a child who thought the number changed counts them again where they sit and hears why it did not; one who knew is told why they are right', async () => {
    for (const moved of [7, 3, 12]) {
      const { log, said } = await play({ nums: [5, 7, moved, 4] });
      expect(log.includes('tapHere()')).toBe(moved !== 7);
      expect(said.includes('ep.count.recount.why')).toBe(moved !== 7);
      expect(said.includes('ep.count.moved.right')).toBe(moved === 7);
    }
    expect(BEAT_LINES.find(l => l.id === 'ep.count.moved.right')!.text).toMatch(/doesn't add a cookie or take one off the tray/);
    const why = BEAT_LINES.find(l => l.id === 'ep.count.recount.why')!.text;
    expect(why).toMatch(/doesn't add a cookie or take one off the tray/);
  });
  it('a child wrong every time still counts one batch right by themselves before the end, and one who got one right does not', async () => {
    const wrong = await play({ nums: [4, 8, 6, 4] });
    expect(wrong.said).toContain('ep.count.extra');
    expect(wrong.said).toContain('ep.count.b4.why');
    expect(wrong.log).toContain('plates(4)');
    const once = await play({ nums: [4, 8, 7] });
    expect(once.said).not.toContain('ep.count.extra');
  });
  it('the next day: a new mixed-up batch, counted by hand, then how many', async () => {
    for (const nums of [[6], [5]]) {
      const right = nums[0] === 6, p = pretend({ nums: [...nums] });
      await COUNT_LESSON.check(p.teller, p.world, null);
      expect(p.log.indexOf('tapCount()')).toBeLessThan(p.log.findIndex(l => l.startsWith('num ')));
      expect(p.said).toContain(right ? 'ep.count.b6.why' : 'ep.count.b6.show');
      expect(scriptProblems({ steps: stepsOf(p.log), announces })).toEqual([]);
    }
    expect(COUNT_LESSON.card({ first: 4 })[0]).toContain('4');
  });
});

describe('what the cold read of 23 November found', () => {
  it('the ending uses the number that was counted, and a child on the extra tray is not shown the same plates twice', async () => {
    const right = await play({ nums: [5, 7, 7] });
    expect(right.said.at(-2)).toBe('ep.count.try.party');
    expect(right.said.at(-1)).toBe('ep.count.off');
    const wrong = await play({ nums: [4, 8, 6, 3] });
    expect(wrong.said).not.toContain('ep.count.try.party');
    expect(wrong.said.at(-1)).toBe('ep.count.off.extra');
    // (the plates the extra tray ended on are the ones that go to the party: nothing takes them off and lays them again)
    const from = wrong.log.lastIndexOf('plates(4)');
    expect(wrong.log.slice(from)).not.toContain('platesOff()');
    expect(wrong.said).toContain('ep.count.how.last');
  });
  it('the child who was wrong about the mixed-up cookies also hears "not 8 and not 6", and why counting in place is safe now', async () => {
    const { said } = await play({ nums: [4, 8, 6, 3] });
    expect(BEAT_LINES.find(l => l.id === 'ep.count.b7.show')!.text).toMatch(/not 8 and not 6/);
    expect(said).toContain('ep.count.try.recount.again');
    expect(BEAT_LINES.find(l => l.id === 'ep.count.try.recount.again')!.text).toMatch(/its number shows it's been counted/);
  });
});

describe('the lesson rules (docs/lesson-rules.md)', () => {
  const kids: Record<string, number[]> = {
    'right every time': [5, 7, 7], 'wrong every time': [4, 8, 6, 3], 'too many every time': [9, 9, 9, 9],
    'too few every time': [1, 2, 0, 1], 'right, then wrong': [5, 6, 8], 'counts like Sprout Bunny': [5, 8, 8],
  };
  for (const [name, nums] of Object.entries(kids)) it(`a child who is ${name}: every try named, explained, and every answer waits`, async () => {
    const { log } = await play({ nums: [...nums] });
    expect(scriptProblems({ steps: stepsOf(log), announces })).toEqual([]);
  });
  const words = (id: string) => BEAT_LINES.find(l => l.id === id)!.text.split(/\s+/).length;
  it('rule 37: no child sits through 35 words or more with nothing new on screen, whatever they answer and tap', async () => {
    for (const [name, nums] of Object.entries(kids)) for (const finds of [[], ['no', 'no', 'no', 'no'], ['shown', 'shown']] as Child['finds'][]) {
      const { log } = await play({ nums: [...nums], finds: [...finds!] });
      expect(stillStretches(stepsOf(log), words), `${name}, finds ${finds}`).toEqual([]);
    }
    for (const n of [6, 5]) { const p = pretend({ nums: [n] }); await COUNT_LESSON.check(p.teller, p.world, null); expect(stillStretches(stepsOf(p.log), words)).toEqual([]); }
  });
  it('rule 37: each long line is said with the picture of what it says', async () => {
    const { log } = await play({ nums: [4, 8, 6, 3], finds: ['no', 'no', 'no', 'no'] });
    const withLine = (id: string) => { const at = log.indexOf(`say ${id}`); expect(log[at - 1], id).toBe('with pictures'); return log.slice(at + 1, log.findIndex((l, i) => i > at && !l.startsWith('show '))); };
    // the opening: the cookies land, one gets a plate of its own; then the "?", and every cookie is back on the tray before the count
    expect(withLine('ep.count.intro')).toEqual(['show trayIn(3)', 'show plateFor()']);
    expect(withLine('ep.count.need')).toEqual(['show wonder()', 'show plateBack()']);
    expect(log.indexOf('show plateBack()')).toBeLessThan(log.indexOf('demoCount()'));
    // the mixed-up cookies land as they're named, and the "?"s come before Sprout Bunny counts
    expect(withLine('ep.count.mixed')).toEqual(['show trayOut()', 'show trayIn(7,{"mixed":true})', 'show unsure()']);
    // both slips are seen again on their own cookies, and every number is off before the child's taps
    const why = log.indexOf('say ep.count.move.why');
    expect(log.slice(why + 1, why + 6)).toEqual(['show recall("skip")', 'show recall("twice")', 'with pictures', 'say ep.count.move', 'show clearNumbers()']);
    // a count gone through together: the light goes to each cookie as its number is said, as many as were counted, and then waits
    for (const [b, n] of [['b5', 5], ['b7', 7], ['b4', 4]] as const) {
      const lit = withLine(`ep.count.${b}.show`);
      expect(lit).toEqual(['show platesOff()', ...Array.from({ length: n }, (_, i) => `show pointAt(${i + 1})`)]);
      expect(log[log.indexOf(`say ep.count.${b}.show`) + n + 2]).toBe('go Next');
    }
    const next = pretend({ nums: [5] }); await COUNT_LESSON.check(next.teller, next.world, null);
    expect(next.log.filter(l => l.startsWith('show pointAt('))).toHaveLength(6);
    // the plates go as "let's count them again" is said
    expect(withLine('ep.count.try.recount.again')).toEqual(['show platesOff()']);
  });
  it('rule 45: a movement begins inside the line that names it, and the only moves left on their own are the stops kept on purpose', async () => {
    /** what moves on the table, other than a count and the child's own taps */
    const move = /^(show )?(trayIn|trayOut|plates|platesOff|bump|party|clearNumbers|showSlip|recall|unsure|wonder|plateFor|plateBack)\(/;
    /** the line a move is made in (the line said with pictures that it follows), or null when it is made in silence */
    const lineOf = (log: string[], i: number) => { let j = i - 1; while (j >= 0 && (log[j].startsWith('show ') || /^(plates|bump)\(/.test(log[j]))) j--; return log[j]?.startsWith('say ') && log[j - 1] === 'with pictures' ? log[j].slice(4) : null; };
    const alone = (log: string[]) => log.filter((l, i) => move.test(l) && lineOf(log, i) == null);
    const right = await play({ nums: [5, 7, 7] }), wrong = await play({ nums: [4, 8, 6, 3], finds: ['no', 'no', 'no', 'no'] }), zero = await play({ nums: [0, 7, 7] });
    // kept: the plates of the 7 cookies go before the bump's line (the bump alone moves the cookies while it is said),
    // and zero plates is nothing coming, with every cookie ringed once its line is over
    expect(alone(right.log)).toEqual(['platesOff()']);
    expect(alone(wrong.log)).toEqual(['platesOff()']);
    expect(alone(zero.log)).toEqual(['plates(0)', 'platesOff()']);
    for (const { log } of [right, wrong]) expect(log[log.indexOf('platesOff()') + 2]).toBe('say ep.count.try.bump');
    const next = pretend({ nums: [5] }); await COUNT_LESSON.check(next.teller, next.world, null);
    expect(alone(next.log)).toEqual(['trayOut()']);
    // each move is in the line that names it
    const inLine = (log: string[], l: string) => lineOf(log, log.indexOf(l));
    expect(inLine(right.log, 'show trayIn(5)')).toBe('ep.count.turn');
    expect(right.log[right.log.indexOf('show trayIn(5)') - 1]).toBe('show trayOut()');
    expect(inLine(right.log, 'plates(5)')).toBe('ep.count.try.you');
    expect(inLine(right.log, 'bump()')).toBe('ep.count.try.bump');
    expect(lineOf(right.log, right.log.lastIndexOf('plates(7)'))).toBe('ep.count.try.party');
    expect(inLine(right.log, 'show party()')).toBe('ep.count.off');
    expect(lineOf(wrong.log, wrong.log.lastIndexOf('plates(5)'))).toBe('ep.count.try.b5');
    expect(lineOf(wrong.log, wrong.log.lastIndexOf('plates(7)'))).toBe('ep.count.try.b7');
    expect(inLine(wrong.log, 'show trayIn(4)')).toBe('ep.count.extra');
    expect(wrong.log[wrong.log.indexOf('show trayIn(4)') - 1]).toBe('show trayOut()');
    expect(inLine(wrong.log, 'show party()')).toBe('ep.count.off.extra');
    expect(inLine(next.log, 'show trayIn(6,{"mixed":true})')).toBe('ep.count.check');
    // a real try made inside its line is still a try: said whose it is, acted out, and what it showed said after
    const steps = stepsOf(right.log), at = steps.findIndex(x => x.k === 'act' && x.v === 'plates(5)');
    expect([steps[at - 1], steps[at + 1]].map(x => `${x.k} ${x.v}`)).toEqual(['say ep.count.try.you', 'say ep.count.right']);
  });
  it('every line can stand up to the words rules', () => {
    expect(lineProblems(BEAT_LINES)).toEqual([]);
  });
  it('nothing said before a question gives its answer away', async () => {
    const { log } = await play({ nums: [4, 8, 6, 3] });
    const text = (id: string) => BEAT_LINES.find(l => l.id === id)!.text;
    // (each "how many" question: the lines since the child's count began say nothing of the total)
    for (const [ask, total] of [['ep.count.how', '5'], ['ep.count.how2', '7'], ['ep.count.moved', '7']] as const) {
      const at = log.indexOf(`say ${ask}`), from = log.lastIndexOf('hands', at) >= 0 && ask !== 'ep.count.moved' ? log.lastIndexOf('hands', at) : log.lastIndexOf('bump()', at);
      const lines = log.slice(from, at + 1).filter(l => l.startsWith('say ')).map(l => text(l.slice(4)));
      for (const l of lines) expect(l, ask).not.toMatch(new RegExp(`\\b${total}\\b`));
    }
  });
  it('writes the script out for a cold read, when asked (rule 21): COLD_READ=out.txt writes out.count.txt', async () => {
    const out = process.env.COLD_READ;
    if (!out) return;
    const runs: [string, Child][] = [['A CHILD WHO IS WRONG EVERY TIME (4, 8, 6, 3; taps the wrong cookie each time)', { nums: [4, 8, 6, 3], finds: ['no', 'no', 'no', 'no'] }], ['A CHILD WHO IS RIGHT EVERY TIME (5, 7, 7)', { nums: [5, 7, 7] }]];
    const parts: string[] = [];
    for (const [who, kid] of runs) {
      const p = pretend({ nums: [...kid.nums], finds: kid.finds ? [...kid.finds] : undefined });
      await COUNT_LESSON.play(p.teller, p.world);
      parts.push(who, '', ...p.film, '', '');
    }
    writeFileSync(out.replace(/(\.txt)?$/, '.count.txt'), parts.join('\n'));
  });
});

describe('the words', () => {
  const said = (id: string) => BEAT_LINES.find(l => l.id === id)?.said ?? '';
  it('every line the lesson uses exists, and nothing else is written for it', () => {
    expect(BEAT_LINES.filter(l => l.id.startsWith('ep.count.')).map(l => l.id).sort()).toEqual([...COUNT_LINES].sort());
    for (const id of COUNT_LINES) expect(LEARN_LINES.some(l => l.id === id), id).toBe(true);
  });
  it('a line explains in a sentence or three, and never runs on', () => {
    for (const id of COUNT_LINES) expect(said(id).split(/\s+/).length, id).toBeLessThanOrEqual(40);
  });
  it('no ending about learning, and the voice never reads a digit it should say as a word', () => {
    for (const id of COUNT_LINES) { expect(said(id), id).not.toMatch(/learn|explain|great job|well done|thank you/i); expect(said(id), id).not.toMatch(/\d/); }
  });
});
