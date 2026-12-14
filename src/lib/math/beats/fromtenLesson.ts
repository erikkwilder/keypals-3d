// Take from Ten, grade 1: to take 9 from a teen number, take it from the full tray of 10 (1.OA.C.6). A ten pair
// run backwards says what stays there (9 and 1 make 10, so when 9 go, 1 stays), and the buns on the other tray
// never moved, so they stay as well: 14 take away 9 is 1 and 4, which is 5. The arithmetic, the trays and the two
// wrong ideas are in fromten.ts.
//
// The need: Sprout Bunny baked a full tray of 10 blue buns and a few pink on another tray. 9 go next door, and each
// bun that stays gets a cherry, so someone must know how many will be left. It is shown once (counting back one bun
// at a time is the long way; 9 and 1 make 10, so when 9 go from the full tray, 1 stays, and 1 and the 2 pink make
// 3). The buns that go always leave the full tray, from its last place back, together, as one group. The child
// answers 14 take away 9: the 9 go and that many cherries go on, one on each bun that stays, so a number too small
// leaves buns bare and one too big leaves cherries with no bun. Right or wrong, the working follows, and the
// child's own tap on the full tray sends the 9 (a tap on the other tray shakes it: it has fewer than 9). The
// buddy's idea takes the whole full tray (16 take away 9 is 6): the 9 go, the child taps the bun that idea lost, the
// one still on the full tray, and then the buddy's 6 cherries go on the pink buns and leave that bun bare. Sprout Bunny's idea keeps only what stays on the full
// tray (17 take away 9 is 1): 1 cherry leaves the 7 pink bare, and the child says whether the 7 pink are left as
// well. A child not right at first gets trays of their own, asked cold, and sends the 9 with no hint; wrong there
// too, one more of the same, so every child gets one right by their own hand. The take-away is written last, its
// two rows under it as they are said.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Slips } from '../../three/slips';
import { type Tray, TEN, TRAYS, left, meaning, start, stays, tenOnly, wholeTen } from './fromten';

/** each pair of trays: a full tray of 10 blue buns, `ones` pink on the other tray, and how many go */
export const DEMO: Tray = TRAYS.demo, FIRST: Tray = TRAYS.first, BUDDY: Tray = TRAYS.buddy, PAL: Tray = TRAYS.pal, ALONE: Tray = TRAYS.alone, MORE: Tray = TRAYS.more, NEXT_DAY: Tray = TRAYS.nextDay;

/** what a light can go to: every bun on the full tray, every bun on the other tray, every bun, the take-away
 *  card's minus sign, or one of its two rows under it with the buns it is about (null: no light) */
export type FromtenLit = 'first' | 'second' | 'ab' | 'sign' | 'under1' | 'under2' | null;
/** how the child's one tap for the bun still on the full tray ended: on it, on a pink bun, or with "Show me" */
export type Stay = 'found' | 'missed' | 'shown';
/** how the child's tap that sends the buns from the full tray ended: by their own tap, or with "Show me" */
export type Take = 'done' | 'shown';

/** the short lines for a tap on the other tray while the buns are to be sent from the full tray
 *  (three/slips.ts): the first heard once in the lesson; the second, once, on a later tray with no hint hand */
export const FROMTEN_SLIPS: Slips = { take: { small: 'ep.fromten.slip.small', again: 'ep.fromten.slip.again' } };

/** What's on the table in this lesson (three/frameKit.ts with two frames as two trays, and cherries): the full
 *  tray of 10 places, all with blue buns, and the other tray with pink buns in its first places, side by side (the
 *  full tray first; one under the other on a phone, the full tray on top). Each call plays and resolves when it's
 *  over. */
export interface FromtenWorld extends World {
  /** two trays slide onto the table, `a` blue buns on the first and `b` pink on the second; trays that were there
   *  leave at once, with everything on and beside them (`over`: never quicker than usual) */
  trays(a: number, b: number, over?: number): Promise<void>;
  /** the last `n` buns of the full tray slide off the table together, as one group, and are kept; their places are
   *  empty at once, and the full tray's number, the rings and the ten pair's number on them go (`over`) */
  takeOff(n: number, over?: number): Promise<number>;
  /** the cherries lift, the rings go, and the buns `takeOff` sent come back to their places (`over`) */
  takeAgain(over?: number): Promise<void>;
  /** the ten pair on the full tray: yellow rings and the number `n` on its last `n` buns, and 10 − n on the buns
   *  that stay (null: they go) */
  pair(n: number | null): void;
  /** a tray's number, known and not counted, stands by it in its buns' colour (null: it goes) */
  known(c: 'a' | 'b', n: number | null): void;
  /** a real try: `n` cherries come one after another, one onto each bun on the table that has none, the full
   *  tray's first; a cherry with no bun stops in a row in front (`over`) */
  top(n: number, over?: number): Promise<void>;
  /** the story's own cherries: the same movement as `top`; 'b': the pink buns first */
  dress(n: number, over?: number, order?: 'a' | 'b' | 'last'): Promise<void>;
  /** every cherry lifts away, from the buns and from the row in front; the rings go */
  topOff(): Promise<void>;
  /** yellow rings (see FromtenLit); a light takes the other rings away */
  light(what: FromtenLit): void;
  /** a red ring on what is left over: each bun with no cherry, or each cherry with no bun */
  showLeft(): Promise<void>;
  /** the child's one tap on the full tray sends `n` of its buns off, as `takeOff` does; a tap on the other tray
   *  shakes it, with a short line the first time (FROMTEN_SLIPS). `hint`: a hand points at the full tray */
  tapTake(n: number, hint?: boolean): Promise<Take>;
  /** the child's one tap for the bun still on the full tray; a tap on a pink bun shakes it and ends it too */
  tapStay(): Promise<Stay>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** the take-away card over the trays, start − away = what is left; `o.away` and `o.left`: the colours of the
   *  number that went and of the answer (null: none); `o.under`: its two rows, each written as it is lit */
  writeTake(start: number, away: number, then?: number | boolean, o?: { away?: 'a' | 'b'; left?: 'a' | 'b' | null; under?: string[] }): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line. A picture: the second its words begin; a movement: [the
// second it begins, how many seconds it takes], so that it ends with its words or with the line. A known number
// stands at a fixed place by its tray, so it comes when the trays have come to rest.
// Each second is read off its clip's word times.
const AT = {
  /** "baked a full tray", at rest by "ten blue"; "ten blue"; "two pink"; "Nine go next"; "a cherry" */
  intro: { trays: [0.8, 1.3], a: 2.2, b: 3.8, act: 5.8, cherry: [8.9, 0.8] },
  /** "The full tray" */
  demo: { first: 5.0 },
  /** "Nine and one"; "nine go from the full tray", gone by "one stays"; "one stays"; "the two on"; "make three",
   *  landing with the line */
  demoGo: { pair: 0.1, off: [2.5, 1.5], first: 4.4, second: 6.2, all: [7.4, 0.7] },
  /** "Your turn", at rest by "tray of ten"; "ten"; "four on the" */
  turn: { trays: [0.2, 1.4], a: 2.0, b: 2.9 },
  /** try.you: "send the nine buns", gone by "door"; "your cherries", the last landing with the line */
  you: { off: [0.4, 1.4], top: [2.5, 2.7] },
  /** try.zero: "send the nine buns", gone by "door"; no cherry comes, on "look" */
  zero: { off: [3.5, 1.4], top: [5.2, 0] },
  /** the words that point at what is left over: zero's "Look", few's and few.one's "Not every bun", over's "Some
   *  cherries have" */
  left: { zero: 0.1, few: 2.0, 'few.one': 2.4, over: 2.3 },
  /** first.why: the buns come back at once; "Nine and one" */
  firstWhy: { again: [0, 1.0], pair: 1.5 },
  /** first.left: "One and"; "the four on"; "make five" */
  firstLeft: { first: 0.1, second: 0.6, all: 2.1 },
  /** palboth.why: "one stays there"; "the four on" */
  palbothWhy: { first: 3.2, second: 4.9 },
  /** both.buddy: "Your buddy thinks"; "Maybe you both" */
  bothBuddy: { thinks: 0.1, maybe: 2.1 },
  /** try.buddy: "Here are ten", at rest by "and"; "and" (just after "ten"); "six more"; "Your buddy thinks"; "send
   *  nine off", gone with the line */
  buddy: { trays: [0.0, 0.9], a: 0.9, b: 1.2, thinks: 3.9, off: [10.7, 0.7] },
  /** buddy.cherries: "go on the six pink buns", the last landing by "and"; "this bun has none" */
  buddyTop: { top: [1.6, 1.8], left: 3.6 },
  /** pal.few: "Not every bun" */
  few: 2.9,
  /** stay.found: "one stays" */
  stayFound: { a: 4.8 },
  /** stay.look: "one bun stays" */
  stayLook: { a: 5.4 },
  /** buddy.fix: "this bun never"; "the six pink"; "make seven" */
  buddyFix: { first: 3.1, second: 5.5, all: 6.1 },
  /** try.pal: "Here are ten", at rest by "and"; "and" (just after "ten"); "seven more"; "sends nine off from the full
   *  tray"; "and thinks"; "try her one cherry" */
  pal: { trays: [0.0, 0.9], a: 0.9, b: 1.4, off: [3.6, 1.6], thinks: 5.5, top: [7.9, 0.9] },
  /** pal.ask: "the bun that"; "Are the seven" */
  palAsk: { first: 1.8, none: 4.2 },
  /** pal.yes: "the seven pink"; "One and seven" */
  palYes: { second: 3.2, all: 5.4 },
  /** pal.no: "One and seven" */
  palNo: { all: 6.0 },
  /** alone: "These trays", at rest by "tray of ten"; "ten"; "three on the" */
  alone: { trays: [0.3, 1.4], a: 2.9, b: 3.6 },
  /** more: "new trays", at rest by "tray of ten"; "ten"; "one on the" */
  more: { trays: [0.4, 1.4], a: 3.4, b: 4.2 },
  /** try.top: "your cherries", the last landing with the line */
  tryTop: [0.3, 3.2],
  /** alone.why: "one stayed"; "the three on"; "make four" */
  aloneWhy: { first: 2.2, second: 4.9, all: 6.1 },
  /** more.why: "one stays"; "the one on" (the other tray's); "make two" */
  moreWhy: { first: 2.4, second: 5.4, all: 6.6 },
  /** sum.14: "Your first trays", at rest by "in numbers"; "fourteen take away"; "take away"; "Nine went from the full
   *  tray", the 9 gone by its end; "so one stayed"; "One and four" */
  sum14: { trays: [0.1, 1.2], write: 5.0, sign: 5.4, off: [7.8, 1.6], under1: 9.6, under2: 11.3 },
  /** sum.13 and sum.11: "thirteen take away" (or eleven); "take away"; "so one stayed"; "One and three" (or one) */
  sum: { write: 4.9, sign: 5.4, under1: 9.6, under2: 11.2 },
  /** off and off.shown: "Every bun that", the last cherry landing with the line */
  off: [3.7, 2.1],
  /** check: "Here are new buns", at rest by "tray of ten"; "ten"; "five on the" */
  check: { trays: [0.3, 1.6], a: 2.4, b: 3.1 },
  /** next.show: the buns come back at once; "Nine and one"; "nine go from the full tray", gone by its end; "the five
   *  on"; "make six" */
  nextShow: { again: [0, 1.0], pair: 1.6, off: [3.9, 1.5], second: 7.7, all: 9.0 },
};

/** the words a run of the lesson can say, all of them: the script's lines, and the two the kit asks for when a tap
 *  goes to the other tray while the buns are to be sent from the full tray (FROMTEN_SLIPS) */
export const FROMTEN_LINES = ['intro', 'demo', 'demo.go', 'turn', 'how', 'try.you', 'try.zero', 'zero', 'right', 'few', 'few.one', 'over', 'first.why', 'first.left',
  'palboth.why', 'both.buddy', 'try.buddy', 'stay.ask', 'stay.hint', 'stay.found', 'stay.look', 'buddy.cherries', 'buddy.fix', 'try.pal', 'pal.few', 'pal.ask', 'pal.yes',
  'pal.no', 'alone', 'try.send', 'try.top', 'alone.right', 'alone.why', 'more', 'more.why', 'sum.14', 'sum.13', 'sum.11', 'off', 'off.shown', 'check', 'next.show',
  'slip.small', 'slip.again'].map(k => `ep.fromten.${k}`);

const id = (k: string) => `ep.fromten.${k}`;

/** A line's pictures, each begun only once the one before it has begun. Each world call changes the table at once,
 *  before its movement, so with every cue of a line at once (no clip, the voice off) the table still ends as the
 *  words say: the buns go before the cherries come, the trays come before anything is done on them. */
const inOrder = (cues: Cue[]): Cue[] => {
  let before: Promise<void> = Promise.resolve();
  return [...cues].sort((a, b) => a[0] - b[0]).map(([at, act]): Cue => {
    const prev = before;
    let begun = () => {};
    before = new Promise<void>(res => { begun = res; });
    return [at, async () => { await prev; const p = act(); begun(); await p; }];
  });
};
const say = (t: Teller, k: string, cues: Cue[], n?: number) => t.sayWith(id(k), inOrder(cues), n);

/** the three numbers by the trays as they come: the full tray's 10 and the other tray's ones */
const trayCues = (w: FromtenWorld, tray: Tray, s: { trays: number[]; a: number; b: number }): Cue[] => [[s.trays[0], () => w.trays(TEN, tray.ones, s.trays[1])], [s.a, () => w.known('a', TEN)], [s.b, () => w.known('b', tray.ones)]];

/** The child's number of buns that will be left, on trays where the line sends the buns: say whose it is, act it
 *  out whatever it is (9 go from the full tray, and that many cherries go on, one on each bun that stays), and say
 *  what it showed. True when every bun has a cherry and every cherry is on a bun. */
async function tryIt(t: Teller, w: FromtenWorld, n: number, tray: Tray): Promise<boolean> {
  if (n === 0) {
    // (a stop kept on purpose: no cherry comes, so nothing moves under the next line's start)
    await say(t, 'try.zero', [[AT.zero.off[0], () => w.takeOff(tray.away, AT.zero.off[1])], [AT.zero.top[0], () => w.top(0)]]);
    t.buddy('shrug');
    await say(t, 'zero', [[AT.left.zero, () => w.showLeft()]]);
    return false;
  }
  await say(t, 'try.you', [[AT.you.off[0], () => w.takeOff(tray.away, AT.you.off[1])], [AT.you.top[0], () => w.top(n, AT.you.top[1])]], n);
  // (a stop kept on purpose: the try stands a moment, and its result is marked in the next line. The buddy's number
  // on the first trays leaves a pink bun bare, while the bun that idea lost is on the full tray: that child finds it
  // next, so nothing is ringed red here)
  return result(t, w, n, tray, 'right', !(tray === FIRST && n === wholeTen(FIRST)));
}

/** what a try of `n` showed, said with what is left over ringed at the words that point to it (zero: the buns
 *  that stay have no cherry; `ring` false: no ring). True when it was right */
async function result(t: Teller, w: FromtenWorld, n: number, tray: Tray, right: 'right' | 'alone.right', ring = true): Promise<boolean> {
  const m = meaning(n, left(tray));
  if (m.kind === 'right') { t.buddy('cheer'); t.pal('happy'); await t.say(id(right), n); return true; }
  t.buddy(m.kind === 'few' ? 'shrug' : 'oops'); t.pal('sad');
  const line = n === 0 ? 'zero' : m.kind === 'few' && n === 1 ? 'few.one' : m.kind;
  await say(t, line, ring ? [[AT.left[line], () => w.showLeft()]] : [], n);
  return false;
}

/** the child's tap that sends the 9 from the full tray (`hint`: a hand points at it), and how it ended */
async function sendNine(t: Teller, w: FromtenWorld, away: number, words: string, hint: boolean): Promise<Take> {
  const got: { how: Take } = { how: 'shown' };
  // (a stop kept on purpose: a job for the child's hands. A tap on the other tray shakes it, and a short line from
  // the kit says why, the first time)
  await t.hands(words, async () => { got.how = await w.tapTake(away, hint); }, () => w.finish());
  return got.how;
}

/** the child's one tap for the bun the buddy's idea lost, with its second go: a first tap on a pink bun gets a
 *  hint, heard with nothing new on the table; a second, or "Show me", ends it */
async function findStay(t: Teller, w: FromtenWorld): Promise<Stay> {
  // (a stop kept on purpose: a question and a job for the child's hands, with nothing moving until the child taps)
  const tap = async () => { const got: { how: Stay } = { how: 'shown' }; await t.hands('Tap that bun', async () => { got.how = await w.tapStay(); }, () => w.finish()); return got.how; };
  const how = await tap();
  if (how !== 'missed') return how;
  t.buddy('think');
  await t.say(id('stay.hint'));
  return (await tap()) === 'found' ? 'found' : 'shown';
}

/** The bun on the full tray that taking the whole tray lost, asked for with no cherry and no ring on the table: the
 *  child taps it, and it is named with its number. On the buddy's trays or on a child's own first trays when the
 *  child had the buddy's idea */
async function stayFound(t: Teller, w: FromtenWorld) {
  await say(t, 'stay.ask', []);
  const how = await findStay(t, w);
  t.buddy('oops');
  if (how === 'found') await say(t, 'stay.found', [[0, () => t.thought('buddy', null)], [AT.stayFound.a, () => w.known('a', stays(FIRST))]]);
  else await say(t, 'stay.look', [[0, () => { t.thought('buddy', null); w.light('first'); }], [AT.stayLook.a, () => w.known('a', stays(FIRST))]]);
}

/** "One and the four on the other tray make five": the bun on the full tray, the other tray, all of them */
const firstLeft = (w: FromtenWorld): Cue[] => [[AT.firstLeft.first, () => w.light('first')], [AT.firstLeft.second, () => w.light('second')], [AT.firstLeft.all, () => w.light('ab')]];

/** The working on the first trays, after the child's try. A child who said 4, the buddy's idea, hears that they and
 *  the buddy may both have taken the whole tray, and finds the bun it lost; a child who said 1, Sprout Bunny's,
 *  hears that the other tray's buns stayed as well. Every other child (and the child who said 1, after) has the
 *  buns come back, the ten pair named on them, and sends the 9 with their own tap. Returns how that tap ended, if
 *  there was one. */
async function firstWorking(t: Teller, w: FromtenWorld, n: number): Promise<Take | null> {
  if (n === wholeTen(FIRST)) {
    t.buddy('think');
    await say(t, 'both.buddy', [[AT.bothBuddy.thinks, () => t.thought('buddy', `The whole tray goes, so ${wholeTen(FIRST)} are left`)], [AT.bothBuddy.maybe, () => w.topOff()]]);
    await stayFound(t, w);
    await say(t, 'first.left', firstLeft(w));
    return null;
  }
  if (n === tenOnly(FIRST)) await say(t, 'palboth.why', [[0, () => w.topOff()], [AT.palbothWhy.first, () => w.light('first')], [AT.palbothWhy.second, () => w.light('second')]]);
  // ("Tap the full tray to send them": the buns come back, and the nine that go are ringed with their number)
  await say(t, 'first.why', [[AT.firstWhy.again[0], () => w.takeAgain(AT.firstWhy.again[1])], [AT.firstWhy.pair, () => w.pair(FIRST.away)]]);
  const how = await sendNine(t, w, FIRST.away, 'Tap the full tray to send 9 off', true);
  await say(t, 'first.left', firstLeft(w));
  return how;
}

/** The child's own trays (rule 47): asked cold, nothing lit and no hand. The child says how many, then sends the 9
 *  with no hint, then the cherries go on; the working follows for every child. True when right. */
async function own(t: Teller, w: FromtenWorld, tray: Tray, why: 'alone.why' | 'more.why', offs: Take[]): Promise<boolean> {
  // (a stop kept on purpose: a question)
  const n = await t.num('How many left?', id('how'));
  t.myBet(String(n));
  await t.say(id('try.send'), n);
  const how = await sendNine(t, w, tray.away, 'Send 9 buns off', false);
  offs.push(how);
  // (zero: the buns have gone already, so "no cherries come" is not said; the cherries line says it)
  await say(t, 'try.top', [[AT.tryTop[0], () => w.top(n, AT.tryTop[1])]]);
  const right = await result(t, w, n, tray, how === 'done' ? 'alone.right' : 'right');
  if (right) t.buddy('clap');
  const s = why === 'alone.why' ? AT.aloneWhy : AT.moreWhy;
  await say(t, why, [[0, () => w.topOff()], [s.first, () => { w.light('first'); w.known('a', stays(tray)); }], [s.second, () => w.light('second')], [s.all, () => w.light('ab')]]);
  t.myBet(null);
  await t.go('Next');
  return right;
}

/** the take-away card's two rows: what stays on the full tray, then that and the other tray */
const rows = (tray: Tray) => [`${TEN} − ${tray.away} = ${stays(tray)}`, `${stays(tray)} + ${tray.ones} = ${left(tray)}`];
const take = (w: FromtenWorld, tray: Tray) => w.writeTake(start(tray), tray.away, 5, { away: 'a', left: null, under: rows(tray) });

async function play(t: Teller, w: FromtenWorld): Promise<Notes> {
  // The need: a full tray and a few more, 9 going next door, and a cherry for each bun that stays. The story's one
  // cherry goes on a pink bun, so it is not on the bun that will stay on the full tray.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await say(t, 'intro', [...trayCues(w, DEMO, { trays: AT.intro.trays, a: AT.intro.a, b: AT.intro.b }), [AT.intro.act, () => t.pal('act')],
    [AT.intro.cherry[0], () => w.dress(1, AT.intro.cherry[1], 'b')]]);

  // Shown once: counting back one at a time is the long way and the full tray is quicker (rule 54), then the ten
  // pair named on it as the 9 go together, and what stays on each tray lit as it is said.
  t.beat(1);
  await say(t, 'demo', [[0, () => { w.light(null); return w.topOff(); }], [AT.demo.first, () => w.light('first')]]);
  await say(t, 'demo.go', [[AT.demoGo.pair, () => w.pair(DEMO.away)], [AT.demoGo.off[0], () => w.takeOff(DEMO.away, AT.demoGo.off[1])], [AT.demoGo.first, () => w.light('first')],
    [AT.demoGo.second, () => w.light('second')], [AT.demoGo.all[0], () => { const p = w.dress(left(DEMO), AT.demoGo.all[1]); w.light('ab'); return p; }]]);

  // The child's try, asked with only the two trays' numbers standing and nothing lit (rule 47), then the working.
  t.beat(2);
  await say(t, 'turn', trayCues(w, FIRST, AT.turn));
  // (a stop kept on purpose: a question)
  const first = await t.num('How many left?', id('how'));
  t.myBet(String(first));
  await tryIt(t, w, first, FIRST);
  const offs: Take[] = [];
  const tapped = await firstWorking(t, w, first);
  if (tapped) offs.push(tapped);
  t.myBet(null);
  await t.go('Next');

  // The buddy's idea: the whole full tray taken (16 take away 9 is 6). The 9 go, and the child is asked for the bun
  // that idea lost on a table with no cherry and no ring. Then his 6 cherries go on, the pink buns first, and the bun
  // left bare is the one the child found. A child who said 4 found it on their own trays.
  if (first !== wholeTen(FIRST)) {
    t.beat(3);
    t.buddy('think');
    await say(t, 'try.buddy', [...trayCues(w, BUDDY, AT.buddy), [AT.buddy.thinks, () => { t.thought('buddy', `The whole tray goes, so ${wholeTen(BUDDY)} are left`); t.buddy('think'); }],
      [AT.buddy.off[0], () => w.takeOff(BUDDY.away, AT.buddy.off[1])]]);
    await stayFound(t, w);
    t.buddy('shrug');
    await say(t, 'buddy.cherries', [[AT.buddyTop.top[0], () => w.dress(wholeTen(BUDDY), AT.buddyTop.top[1], 'b')], [AT.buddyTop.left, () => w.showLeft()]]);
    t.buddy('nod');
    await say(t, 'buddy.fix', [[AT.buddyFix.first, () => w.light('first')], [AT.buddyFix.second, () => w.light('second')], [AT.buddyFix.all, () => w.light('ab')]]);
    await t.go('Next');
  }

  // Sprout Bunny's idea: the 9 sent from the full tray rightly, and what stays there called all (17 take away 9 is
  // 1). Her 1 cherry goes on the bun that stayed, and the 7 pink are bare. The cherry stays while that bun is ringed,
  // lifts as the 7 pink are named, and the child says whether they are left as well. A child who said 1 heard the reason on their own trays.
  if (first !== tenOnly(FIRST)) {
    t.beat(4);
    await say(t, 'try.pal', [...trayCues(w, PAL, AT.pal), [AT.pal.off[0], () => { t.pal('act'); return w.takeOff(PAL.away, AT.pal.off[1]); }],
      [AT.pal.thinks, () => t.thought('pal', `${stays(PAL)} stays on the full tray, so ${tenOnly(PAL)} is left`)], [AT.pal.top[0], () => w.top(tenOnly(PAL), AT.pal.top[1])]]);
    t.buddy('gasp');
    await say(t, 'pal.few', [[AT.few, () => w.showLeft()]]);
    await say(t, 'pal.ask', [[AT.palAsk.first, () => w.light('first')], [AT.palAsk.none, () => { w.light(null); return w.topOff(); }]]);
    // (a stop kept on purpose: a question, asked in the line just said)
    const pick = await t.pick(`Are the ${PAL.ones} pink buns left too?`, [{ id: 'yes', text: 'Yes, they stay' }, { id: 'no', text: 'No, they went' }]);
    if (pick === 'yes') { t.buddy('nod'); t.pal('happy'); await say(t, 'pal.yes', [[0, () => t.thought('pal', null)], [AT.palYes.second, () => w.light('second')], [AT.palYes.all, () => w.light('ab')]]); }
    else { t.buddy('shrug'); await say(t, 'pal.no', [[0, () => { t.thought('pal', null); w.light('second'); }], [AT.palNo.all, () => w.light('ab')]]); }
    await t.go('Next');
  }

  // The child alone (rule 47), only when the first answer was not right: trays of their own, asked cold, the 9 sent
  // with no hint. Wrong there, one more the same way (rule 12a), so every child gets one right by their own hand.
  t.beat(5);
  let last: Tray = FIRST;
  if (first !== left(FIRST)) {
    await say(t, 'alone', trayCues(w, ALONE, AT.alone));
    last = ALONE;
    if (!(await own(t, w, ALONE, 'alone.why', offs))) {
      await say(t, 'more', trayCues(w, MORE, AT.more));
      last = MORE;
      await own(t, w, MORE, 'more.why', offs);
    }
  }

  // The written form comes last, led in by words on every path: what the trays make, the take-away, then its two rows
  // under it, each written and lit as it is said. The right child's first trays come back and the 9 go again as it
  // is said. It stays until the child moves on.
  t.beat(6);
  if (last === FIRST) {
    const s = AT.sum14;
    await say(t, `sum.${start(FIRST)}`, [[s.trays[0], () => w.trays(TEN, FIRST.ones, s.trays[1])], [s.write, () => take(w, FIRST)], [s.sign, () => w.light('sign')],
      [s.off[0], () => w.takeOff(FIRST.away, s.off[1])], [s.under1, () => w.light('under1')], [s.under2, () => w.light('under2')]]);
  } else {
    const s = AT.sum;
    await say(t, `sum.${start(last)}`, [[s.write, () => take(w, last)], [s.sign, () => w.light('sign')], [s.under1, () => w.light('under1')], [s.under2, () => w.light('under2')]]);
  }
  await t.go('Next');

  // This story's own ending: every bun that stays gets its cherry. It credits the child with sending the buns only
  // when their own tap did it at least once (rule 48).
  t.buddy('jump');
  await say(t, offs.includes('done') ? 'off' : 'off.shown', [[0, () => w.light(null)], [AT.off[0], () => { t.pal('happy'); return w.dress(left(last), AT.off[1]); }]]);
  await t.wait(400);
  return { first };
}

/** The next day: a full tray and 5 more, 15 take away 9, asked cold with no hands step (rule 47). The number is
 *  tried, and the working comes after: the buns come back, the ten pair is named, and the 9 go as it is said. */
async function check(t: Teller, w: FromtenWorld) {
  await say(t, 'check', trayCues(w, NEXT_DAY, AT.check));
  // (a stop kept on purpose: a question)
  const n = await t.num('How many left?', id('how'));
  t.myBet(String(n));
  await tryIt(t, w, n, NEXT_DAY);
  t.myBet(null);
  const s = AT.nextShow;
  await say(t, 'next.show', [[s.again[0], () => w.takeAgain(s.again[1])], [s.pair, () => w.pair(NEXT_DAY.away)], [s.off[0], () => w.takeOff(NEXT_DAY.away, s.off[1])],
    [s.second, () => w.light('second')], [s.all, () => w.light('ab')]]);
  await t.go('Next');
  // (a stop kept on purpose: the trays leave after the last line, with nothing left to say over them)
  await w.clear();
}

export const FROMTEN_LESSON: BeatLesson<FromtenWorld> = {
  id: 'ten-back', title: 'Take from Ten', blurb: 'Ten pairs backwards, and take away 9.', set: 'kitchen', star: 'sproutbun', color: '#e58a3a',
  // (a stand-in: the kitchen's bun card, until this lesson has a picture of the first trays of its own)
  art: 'learn/ep/card-buns.webp', voice: 'fromten', beats: 7,
  world: async (sc: EpisodeScene) => { const { FrameKit } = await import('../../three/frameKit'); return new FrameKit(sc, { frames: 2, topper: 'cherries', cherry: true, slips: FROMTEN_SLIPS }); },
  play, check,
  // (a wrong first answer is never printed alone: the right working stands beside it)
  card: n => [`Your first answer: ${n.first ?? '?'}. ${start(FIRST)} take away ${FIRST.away} is ${left(FIRST)}.`, `Take the ${FIRST.away} from the full tray. ${stays(FIRST)} stays there, and the other tray's buns stay as well.`],
};
