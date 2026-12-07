// Keep It Level (grade 1, 1.OA.D.8: the missing number in an adding sentence, □ + 3 = 8), a beat lesson. The
// Comet Cat packed weights into taped boxes and forgot to count them. A box and some loose weights on one side of
// a balance hang level with weights on the other. The narrator shows one box once: its loose weights come off
// while the other side loses as many at the same moment, and the box by itself hangs level with what is left.
// Then the child gives a number for their own box, and it is tried where the box was; their hands take the loose
// weights off (that side goes up), then as many off the other side until it hangs level again. Two friends' ideas
// are tried on the same balance: the buddy adds the numbers it sees (11), and the Comet Cat takes the loose
// weights off one side only and reads across (8). The child does a third box alone; a child who misses it gets
// one more, asked until the right number comes. The balance is written as numbers last, and the labels get
// their numbers. docs/lesson-rules.md holds the rules; rules.ts checks the ones a test can. The arithmetic is
// level.ts.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import type { Eq, Part } from './equation';
import { TRAYS, SHOW_ME_AFTER, inBox, resultOf, weightsText, type Result, type Tray } from './level';

/** What's on the table (three/balanceKit.ts with `box: true`). Each call plays and resolves when it's over. */
export interface LevelWorld extends World {
  /** the opening and the ending: `n` taped boxes come to stand on the table in a row, one after the other */
  boxesOut(n: number): Promise<void>;
  /** "?" on every box's label; or numbers written on the row's labels one after the other (null: that one stays) */
  labels(what: '?' | (number | null)[]): Promise<void>;
  /** the row of boxes lifts away */
  away(): Promise<void>;
  /** a balance's box goes onto its side (from the row, if one stands) */
  boxOn(e: Eq): Promise<void>;
  /** its loose weights go on beside it */
  looseOn(): Promise<void>;
  /** the other side fills one weight at a time until it hangs level (`quick`: to end with the line that tells it) */
  fillRight(quick?: boolean): Promise<void>;
  /** everything comes off, and the balance stands empty */
  scaleOut(): Promise<void>;
  /** the box lifts aside, and `n` weights go where it was (up to 12, with the number on a pin) */
  swapIn(n: number): Promise<void>;
  /** the weights where the box was go, and the box comes back */
  swapBack(): Promise<void>;
  /** the child's hands drag weights off: the loose ones only, the other side's only (until level), or both */
  takeOff(from: 'left' | 'right' | 'both'): Promise<void>;
  /** back the way this balance started */
  reset(to: 'start'): Promise<void>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** one loose weight off each side at the same moment, `n` times, and it stays level (every working the words call level) */
  offPairs(n: number, over?: number): Promise<void>;
  /** the Comet Cat's idea: the loose weights lift off the side with the box by themselves, nothing off the other */
  looseOff(over?: number): Promise<void>;
  // ---- the pictures that go with a line (Teller.sayWith) ----
  /** what the words are about lights for a moment: the box, the loose weights, a side, the weights where the box was, a pile */
  light(what: 'bag' | 'bags' | 'loose' | 'left' | 'right' | 'guess' | 'pileL' | 'pileR', i?: number): Promise<void>;
  /** a bright line at the height both pans hang at when level (false: gone) */
  levelLine(on: boolean): void;
  /** what the side with the box comes to with a number where the box was (null: gone) */
  total(n: number | null): void;
  /** a 0 where the other side's pile would be: nothing has come off it */
  noneOff(): void;
  /** nothing lit: the balance as it really is */
  plain(): void;
  /** one written line over the balance, part `hot` lit (null: gone) */
  writeLine(k: number | null, parts?: Part[], hot?: number): void;
  /** the written lines over the balance, each with its words under it */
  writeSteps(lines: { parts: Part[]; why: string }[]): void;
  clearSteps(): void;
}

const L = 'ep.level.';
/** the balances a child answers, each with its own few.* and over.* lines (its numbers said) */
const BOXES = ['first', 'alone', 'one', 'check'] as const;
type Box = typeof BOXES[number];
/** the words a run of the lesson can say, all of them */
export const LEVEL_LINES = ['intro', 'demo.load', 'demo.off', 'demo.left', 'turn', 'try.you', 'try.again', 'try.zero', 'right',
  ...BOXES.flatMap(b => [`few.${b}`, `over.${b}`]), 'zero',
  'work.wrong', 'off.ask', 'off.up', 'other.ask', 'other.done', 'back', 'slip.box', 'slip.wait', 'slip.over',
  'try.buddy', 'try.buddy.you', 'buddy.ask', 'buddy.away', 'buddy.add', 'try.pal', 'try.pal.you', 'pal.ask', 'pal.lighter', 'pal.same',
  'alone', 'alone.right', 'alone.show', 'alone.done', 'one', 'one.right', 'one.show', 'one.shown', 'another', 'write', 'end', 'check', 'check.right', 'check.show'].map(k => L + k);

/** A balance in the balance kit's terms: one box, its loose weights, the other side. */
const eqOf = (t: Tray): Eq => ({ p: 1, q: t.loose, r: t.other });

/** The second of its line each picture comes at. Every one is an estimate at 2.6 words a second from the words
 *  before it (the words are beside each), to be read again off the clip's word times once it is recorded. */
const AT: Record<string, number[]> = {
  // "packed weights into these boxes", "taped them shut", "forgot to count them", "Each label"
  intro: [2.3, 4.6, 6.2, 7.7], // TODO retime after recording
  // "The first box", "two loose", "It hangs", "level", "both sides"
  'demo.load': [1.2, 4.2, 5.4, 6.2, 8.1], // TODO retime after recording
  // "the box by itself", "as its two", "at the same time"
  'demo.off': [0.8, 3.8, 8.5], // TODO retime after recording
  // "the box by itself", "four"
  'demo.left': [0.4, 3.1], // TODO retime after recording
  // the last balance goes, "The next box", "three loose", "It hangs", "level", "How many"
  turn: [0, 0.8, 3.1, 4.2, 5.0, 6.2], // TODO retime after recording
  // (alone, one, check) the last balance goes, the box on, "four loose", "It hangs", "How many"
  alone: [0, 0.4, 2.3, 3.5, 5.4], one: [0, 0.4, 2.3, 3.5, 5.4], check: [0, 0.4, 2.3, 3.5, 5.4], // TODO retime after recording
  // "put your number", "Let's try", "lift the box away"
  'try.you': [0.4], 'try.again': [0.4], 'try.zero': [1.5], // TODO retime after recording
  // "only the loose", "lighter than"
  zero: [2.3, 6.2], // TODO retime after recording
  // "Five", "three", "eight"
  right: [1.2, 1.9, 3.8], // TODO retime after recording
  // (every box's few.* and over.*) "Your weights", "three loose", "lighter than" (the total), "the eight", "so that side"
  ...Object.fromEntries(BOXES.flatMap(b => [[`few.${b}`, [0.3, 1.5, 3.1, 3.8, 4.6]], [`over.${b}`, [0.3, 1.5, 3.1, 3.8, 4.6]]])), // TODO retime after recording
  // the weights go and the box comes back
  'work.wrong': [0], // TODO retime after recording
  // the box comes back (a right child's), "the box", "the three"
  'off.ask': [0, 0.8, 2.7], // TODO retime after recording
  // "That side went up", "lost three", "the other side", "lighter"
  'off.up': [0, 1.9, 3.1, 6.2], // TODO retime after recording
  // "the other side"
  'other.ask': [1.5], // TODO retime after recording
  // "both sides", "lost three", "The box", "five"
  'other.done': [1.2, 1.8, 2.7, 5.4], // TODO retime after recording
  // the balance as it began, from the first word
  back: [0], // TODO retime after recording
  // "thinks eleven" (the bubble), "Let's put eleven weights"
  'try.buddy': [2.7, 3.5], 'try.buddy.you': [2.7, 5.8], // TODO retime after recording
  // the 11 go and the box comes back at "the box", "together", "eight", "eight take away three", "five"
  'buddy.away': [2.3, 3.5, 5.0, 5.8, 7.7], // TODO retime after recording
  // "The three and" (after "The eleven made it go down"), the box lit, "eight", "eight take", "five"
  'buddy.add': [2.3, 2.7, 5.8, 9.6, 11.5], // TODO retime after recording
  // the cat, "takes the three loose weights off one side only", "thinks eight"
  'try.pal': [0.8, 1.2, 5.0], 'try.pal.you': [0.8, 1.2, 5.0], // TODO retime after recording
  // "that side went", "both sides" (pal.same: "went up", "both sides")
  'pal.lighter': [1.2, 5.0], 'pal.same': [1.9, 6.5], // TODO retime after recording
  // "It stays level!" (the box comes back), "With four off both sides", the number left
  'alone.right': [0.4, 1.2, 5.0], 'one.right': [0.4, 1.2, 5.0], 'check.right': [0.4, 1.2, 5.0], // TODO retime after recording
  // "That's it" (the box comes back), "Taking the same off both sides"
  'one.shown': [0.4, 1.2], // TODO retime after recording
  // the box comes back
  'alone.show': [0], // TODO retime after recording
  // "both sides lost four", "the box", "six"
  'alone.done': [1.2, 3.1, 5.8], // TODO retime after recording
  // the box comes back, "With four (three) off both sides", the number left
  'one.show': [0, 1.2, 7.3], 'check.show': [0, 1.2, 7.3], // TODO retime after recording
  // the try's weights go and the box comes back (after Show me: the balance as it began), from the first word
  another: [0], // TODO retime after recording
  // "The box", "plus three", "level with eight", "With three off both sides", "the box hangs", "level with five"
  write: [2.7, 3.5, 4.6, 5.8, 7.7, 8.8], // TODO retime after recording
  // "five", "every label", "Off they go"
  end: [1.5, 6.2, 8.5], // TODO retime after recording
};
const at = (id: string, k: number) => AT[id.slice(L.length)][k];
/** A number with its word ("1 weight", "4 weights") to fill {n} or {m} in the words shown: the player writes
 *  whatever fills them as text, so the words can stand where a number would. */
const shownWeights = (n: number) => weightsText(n) as unknown as number;

/** Pictures that must not run into each other take turns: each waits for the one before it (a line hurried in
 *  testing, or a clip that can't play, starts every cue at once). */
const turns = () => { let last: Promise<unknown> = Promise.resolve(); return (f: () => unknown) => () => (last = last.then(f)); };
const both = (w: LevelWorld) => Promise.all([w.light('left'), w.light('right')]);

/** A new balance set out as its line tells it: the last one goes, its box goes on, its loose weights, then the
 *  other side fills until it hangs level; nothing is lit when the question opens (the box shows only "?"). */
function setOut(t: Teller, w: LevelWorld, id: string, tray: Tray, extra: Cue[] = []) {
  const q = turns(), a = AT[id.slice(L.length)];
  return t.sayWith(id, [[a[0], q(() => w.scaleOut())], [a[1], q(() => w.boxOn(eqOf(tray)))], [a[2], q(() => w.looseOn())], [a[3], q(() => w.fillRight(true))], ...extra, [a.at(-1)!, () => w.plain()]]);
}

/** A number tried where the box was: the line says whose it is and the weights go in as it is said; the balance
 *  answers in quiet (a stop kept), then a miss is told with what that side came to and which way it went. A right
 *  number's own line is said by the caller. The weights stay until the next line, which puts the box back. */
async function tryIt(t: Teller, w: LevelWorld, box: Box, n: number, line: 'try.you' | 'try.again'): Promise<Result> {
  const tray = TRAYS[box === 'check' ? 'nextDay' : box];
  const result = resultOf(tray, n);
  if (n === 0) {
    // (nothing is coming: the box lifts away and the empty place is watched in quiet)
    await t.sayWith(`${L}try.zero`, [[at(`${L}try.zero`, 0), () => { t.pal('act'); return w.swapIn(0); }]]);
    t.buddy('shrug');
    await t.sayWith(`${L}zero`, [[at(`${L}zero`, 0), () => w.light('loose')], [at(`${L}zero`, 1), () => w.light('right')]], 0, tray.loose, tray.other);
    return result;
  }
  await t.sayWith(L + line, [[at(L + line, 0), () => { t.pal('act'); return w.swapIn(n); }]], n, shownWeights(n));
  if (result === 'right') return result;
  t.buddy('shrug');
  const id = `${L}${result}.${box}`, a = AT[`${result}.${box}`];
  await t.sayWith(id, [[a[0], () => w.light('guess')], [a[1], () => w.light('loose')], [a[2], () => w.total(n + tray.loose)], [a[3], () => w.light('right')], [a[4], () => w.light('left')]],
    shownWeights(n));
  return result;
}

/** A right number on a later balance: "It stays level!" as the box comes back, then the loose weights off both
 *  sides in pairs from "With four off both sides" (so it stays level), and what the box hangs level with by itself. */
function rightLater(t: Teller, w: LevelWorld, id: string, tray: Tray) {
  const q = turns(), a = AT[id.slice(L.length)];
  t.buddy('cheer'); t.pal('happy');
  return t.sayWith(id, [[a[0], q(() => w.swapBack())], [a[1], q(() => w.offPairs(tray.loose))], [a[2], () => w.light('right')]]);
}
/** The working shown after a miss: the box comes back, the loose weights off both sides in pairs, what is left. */
function shown(t: Teller, w: LevelWorld, id: string, tray: Tray) {
  const q = turns(), a = AT[id.slice(L.length)];
  return t.sayWith(id, [[a[0], q(() => w.swapBack())], [a[1], q(() => w.offPairs(tray.loose))], [a[2], () => w.light('right')]]);
}

async function play(t: Teller, w: LevelWorld): Promise<Notes> {
  // the need: boxes taped shut, and nobody counted what went in
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  let q = turns();
  await t.sayWith(`${L}intro`, [[AT.intro[0], q(() => w.boxesOut(3))], [AT.intro[1], q(() => w.light('bags'))], [AT.intro[2], () => t.pal('act')], [AT.intro[3], q(() => w.labels('?'))]]);

  // shown once: what level means, and the same off both sides keeps it level
  t.beat(1);
  const demo = eqOf(TRAYS.demo);
  q = turns();
  let a = AT['demo.load'];
  await t.sayWith(`${L}demo.load`, [[a[0], q(() => w.boxOn(demo))], [a[1], q(() => w.looseOn())], [a[2], q(() => w.fillRight(true))], [a[3], () => w.levelLine(true)], [a[4], () => both(w)]]);
  a = AT['demo.off'];
  // (the pairs come off together, so the level line stays on and the beam never moves)
  await t.sayWith(`${L}demo.off`, [[a[0], () => w.light('bag')], [a[1], () => w.offPairs(TRAYS.demo.loose, 3.6)], [a[2], () => Promise.all([w.light('pileL'), w.light('pileR')])]]);
  a = AT['demo.left'];
  await t.sayWith(`${L}demo.left`, [[a[0], () => w.light('bag')], [a[1], () => w.light('right')]]);

  // the child's try: any number is put where the box was, and the balance answers
  t.beat(2);
  const first = TRAYS.first;
  await setOut(t, w, `${L}turn`, first, [[AT.turn[4], () => w.levelLine(true)]]);
  const n = await t.num('How many weights are in the box?');
  t.myBet(String(n));
  const got = await tryIt(t, w, 'first', n, 'try.you');
  if (got === 'right') {
    t.buddy('cheer'); t.pal('happy');
    a = AT.right;
    await t.sayWith(`${L}right`, [[a[0], () => w.light('guess')], [a[1], () => w.light('loose')], [a[2], () => w.light('right')]]);
  }
  t.myBet(null);

  // the working, by the child's hands: the loose weights off (that side goes up), then the same off the other side
  t.beat(3);
  q = turns();
  if (got !== 'right') await t.sayWith(`${L}work.wrong`, [[AT['work.wrong'][0], q(() => w.swapBack())]]);
  a = AT['off.ask'];
  await t.sayWith(`${L}off.ask`, [...(got === 'right' ? [[a[0], q(() => w.swapBack())] as Cue] : []), [a[1], q(() => w.light('bag'))], [a[2], () => w.light('loose')]]);
  await t.hands(`Drag the ${first.loose} loose weights off`, () => w.takeOff('left'), () => w.finish());
  t.buddy('gasp');
  // (a stop kept: the child was told to watch the balance, and is now told what they watched)
  a = AT['off.up'];
  await t.sayWith(`${L}off.up`, [[a[0], () => w.levelLine(true)], [a[1], () => w.light('pileL')], [a[2], () => { w.noneOff(); return w.light('right'); }], [a[3], () => w.light('left')]]);
  await t.sayWith(`${L}other.ask`, [[AT['other.ask'][0], () => w.light('right')]]);
  await t.hands('Drag weights off until it hangs level', () => w.takeOff('right'), () => w.finish());
  t.pal('happy');
  a = AT['other.done'];
  await t.sayWith(`${L}other.done`, [[a[0], () => w.light('pileL')], [a[1], () => w.light('pileR')], [a[2], () => w.light('bag')], [a[3], () => w.light('right')]]);
  await t.go('Next');

  // the friends' ideas, each tried on the child's balance as it began (set back on the Next tap, on its own line)
  t.beat(4);
  await t.sayWith(`${L}back`, [[AT.back[0], () => w.reset('start')]]);
  const added = first.loose + first.other;
  const bId = n === added ? `${L}try.buddy.you` : `${L}try.buddy`;
  a = AT[bId.slice(L.length)];
  await t.sayWith(bId, [[a[0], () => { t.thought('buddy', `${first.loose} + ${first.other} = ${added}`); t.buddy('think'); }], [a[1], () => w.swapIn(added)]]);
  t.buddy('oops');
  // (the 11 stay down while the child chooses: the picture is the reason)
  const what = await t.pick(`What should your buddy do with the ${first.loose}?`, [{ id: 'add', text: `Add the ${first.loose}` }, { id: 'away', text: 'Take them away' }], `${L}buddy.ask`);
  t.thought('buddy', null);
  q = turns();
  if (what === 'away') {
    a = AT['buddy.away'];
    await t.sayWith(`${L}buddy.away`, [[a[0], q(() => w.swapBack())], [a[1], () => Promise.all([w.light('loose'), w.light('bag')])], [a[2], () => w.light('right')], [a[3], q(() => w.offPairs(first.loose))], [a[4], () => w.light('right')]]);
  } else {
    // (the 11 stay down until "The eleven made it go down" has been said)
    a = AT['buddy.add'];
    await t.sayWith(`${L}buddy.add`, [[a[0], q(() => w.swapBack())], [a[1], () => Promise.all([w.light('loose'), w.light('bag')])], [a[2], () => w.light('right')], [a[3], q(() => w.offPairs(first.loose))], [a[4], () => w.light('right')]]);
  }
  await t.go('Next');

  // (never 8 weights where the box was here: with the 3 off, 8 against 8 would hang level and seem to prove the cat right)
  await t.sayWith(`${L}back`, [[AT.back[0], () => w.reset('start')]]);
  const pId = n === first.other ? `${L}try.pal.you` : `${L}try.pal`;
  a = AT[pId.slice(L.length)];
  await t.sayWith(pId, [[a[0], () => t.pal('act')], [a[1], () => w.looseOff(2.0)],
    [a[2], () => { t.thought('pal', String(first.other)); return w.light('right'); }]]);
  // (nothing moves while the child chooses: the tipped balance is the answer's picture)
  const same = await t.pick(`Is the box lighter than the ${first.other}?`, [{ id: 'same', text: 'Just as heavy' }, { id: 'lighter', text: 'Lighter' }], `${L}pal.ask`);
  t.thought('pal', null);
  const pal = same === 'lighter' ? 'pal.lighter' : 'pal.same';
  a = AT[pal];
  await t.sayWith(L + pal, [[a[0], () => { w.levelLine(true); return w.light('left'); }], [a[1], () => both(w)]]);
  await t.go('Next');

  // the child alone, asked cold (rule 47)
  t.beat(5);
  const alone = TRAYS.alone;
  await setOut(t, w, `${L}alone`, alone);
  const m = await t.num('How many weights are in the box?');
  t.myBet(String(m));
  const own = (await tryIt(t, w, 'alone', m, 'try.again')) === 'right';
  t.myBet(null);
  if (own) await rightLater(t, w, `${L}alone.right`, alone);
  else {
    await t.sayWith(`${L}alone.show`, [[AT['alone.show'][0], () => w.swapBack()]]);
    await t.hands('Drag the loose weights off, then the same off the other side', () => w.takeOff('both'), () => w.finish());
    a = AT['alone.done'];
    await t.sayWith(`${L}alone.done`, [[a[0], () => Promise.all([w.light('pileL'), w.light('pileR')])], [a[1], () => w.light('bag')], [a[2], () => w.light('right')]]);
  }
  await t.go('Next');

  // one more box, only after a miss on the child's own: asked until the right number comes (rule 12a). From the
  // second miss, "Show me" plays the working by itself. After each miss what it showed stays until Next, and the
  // balance goes back under "Try another number for this box." before the keys open again
  let extra = false, helped = false;
  if (!own) {
    extra = true;
    const one = TRAYS.one;
    await setOut(t, w, `${L}one`, one);
    let misses = 0;
    for (;;) {
      const k = await t.num('How many weights are in the box?');
      t.myBet(String(k));
      if ((await tryIt(t, w, 'one', k, 'try.again')) === 'right') break;
      misses++;
      const showMe = misses >= SHOW_ME_AFTER;
      if (showMe) { helped = true; await shown(t, w, `${L}one.show`, one); }
      await t.go('Next');
      await t.sayWith(`${L}another`, [[AT.another[0], () => (showMe ? w.reset('start') : w.swapBack())]]);
    }
    t.myBet(null);
    if (helped) {
      const s = AT['one.shown'], q2 = turns();
      t.buddy('cheer');
      await t.sayWith(`${L}one.shown`, [[s[0], q2(() => w.swapBack())], [s[1], q2(() => w.offPairs(one.loose))]]);
    } else await rightLater(t, w, `${L}one.right`, one);
    await t.go('Next');
  }

  // the written form, from the child's hands' balance; "=" is read "hangs level with". The balance is set out as
  // it began on the Next tap (a stop kept), so the line opens on a balance standing still
  t.beat(6);
  await w.scaleOut(); await w.boxOn(eqOf(first)); await w.looseOn(); await w.fillRight(true);
  const box: Part = { t: '□', c: 'a' }, plus: Part = { t: '+' }, eq: Part = { t: '=' };
  const l0: Part[] = [box, plus, { t: String(first.loose), c: 'b' }, eq, { t: String(first.other), c: 'c' }], l1: Part[] = [box, eq, { t: String(inBox(first)), c: 'c' }];
  const why = [`The box and ${first.loose} hang level with ${first.other}`, `With ${first.loose} off both sides`];
  q = turns();
  a = AT.write;
  await t.sayWith(`${L}write`, [
    [a[0], q(() => { w.writeLine(0, l0.slice(0, 1), 0); return w.light('bag'); })],
    [a[1], q(() => { w.writeLine(0, l0.slice(0, 3), 2); return w.light('loose'); })],
    [a[2], q(() => { w.writeLine(0, l0, 4); w.levelLine(true); return w.light('right'); })],
    [a[3], q(async () => { w.writeLine(0, l0); await w.offPairs(first.loose); })],
    [a[4], q(() => { w.writeSteps([{ parts: l0, why: why[0] }, { parts: l1.slice(0, 1), why: why[1] }]); return w.light('bag'); })],
    [a[5], q(() => { w.writeSteps([{ parts: l0, why: why[0] }, { parts: l1, why: why[1] }]); return w.light('right'); })]]);
  await t.go('Next');

  // the end: today's boxes come out in a row on the Next tap (a stop kept, so the 5 is written on "five"), the
  // child's own gets its number first, then every other label
  const today = [TRAYS.demo, first, TRAYS.alone, ...(extra ? [TRAYS.one] : [])];
  const only = (k: number) => today.map((tr, i) => (i === k ? inBox(tr) : null));
  w.clearSteps(); await w.scaleOut(); await w.boxesOut(today.length);
  t.pal('happy'); t.buddy('cheer');
  q = turns();
  a = AT.end;
  await t.sayWith(`${L}end`, [[a[0], q(() => w.labels(only(1)))],
    [a[1], q(() => w.labels(today.map((tr, i) => (i === 1 ? null : inBox(tr)))))], [a[2], q(() => w.away())]]);
  await t.wait(600);
  return { first: n, own: own ? 1 : 0 };
}

async function check(t: Teller, w: LevelWorld, notes: Notes | null) {
  await t.wait(500);
  if (notes?.first != null) t.myBet(`Your first answer yesterday was ${notes.first}`);
  const day = TRAYS.nextDay;
  await setOut(t, w, `${L}check`, day);
  t.myBet(null);
  const n = await t.num('How many weights are in the box?');
  t.myBet(String(n));
  const right = (await tryIt(t, w, 'check', n, 'try.again')) === 'right';
  t.myBet(null);
  if (right) await rightLater(t, w, `${L}check.right`, day);
  else await shown(t, w, `${L}check.show`, day);
  await t.go('Next');
}

export const LEVEL_LESSON: BeatLesson<LevelWorld> = {
  id: 'alg-balance', title: 'Keep It Level', blurb: 'A taped box on a balance: take the same off both sides and it stays level.', set: 'lab', star: 'cometcat', color: '#8f6bff',
  art: 'math/algebra/tile.webp', voice: 'level', beats: 7,
  world: async (sc: EpisodeScene) => {
    const { BalanceKit } = await import('../../three/balanceKit');
    return new BalanceKit(sc, { box: true, slips: { box: `${L}slip.box`, wait: `${L}slip.wait`, over: `${L}slip.over` } });
  },
  play, check,
  card: n => [`Your first answer was ${n.first ?? '?'}. The box and ${TRAYS.first.loose} hung level with ${TRAYS.first.other}, so ${inBox(TRAYS.first)} weights were in the box.`,
    'Take the same off both sides and it stays level. What the box hangs level with by itself is how many weights are in it.'],
};
