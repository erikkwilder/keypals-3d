// Sort and Count (Kindergarten, K.MD.B.3 with K.CC.C.6): put things in groups by what they are, count each
// group, and say which group has more.
//
// The story: Popcorn Puffling's prize booth at the fair has balls and blocks, all mixed up, and each winner gets
// one ball and one block, so Popcorn Puffling wants to know which there are more of. Shown once on three prizes: each ball
// goes in the row for balls and each block in the row for blocks, the rows are lined up one to one, each block
// gets a ball as its partner (a line joins them), and the ball with no partner shows there are more balls. Then
// seven prizes come mixed up and the child says which they think there are more of. Their hands find out: they
// drag each prize into its row (a prize dropped in the wrong row shakes and goes back), then tap each ball and
// each block to count it, hearing the count word at every tap. The first time a hand goes wrong (a wrong drop, a
// prize counted twice, a prize of the other row tapped in a count) a short line says why, heard and not shown;
// after that only the shake. A shake always means "not that one": the prize with no partner hops, and never shakes. Their answer is tried on the rows: partners are
// joined pair by pair, and what is left with no partner is ringed. Right or wrong, the working follows with
// their own counts: 4 is more than 3, and that is why one ball has no partner.
//
// "More" is only ever read off rows that are lined up one to one. The old lesson said "the longest row has the
// most", which is false as soon as a row is pushed apart, and that is the buddy's wrong idea here.
//
// The two wrong ideas (where they come from: sort.ts):
// - The buddy pushes the blocks apart so their row is longer, and thinks there are more blocks now. The child
//   says which there are more of now, with the count numbers still on every prize; then each block is pushed
//   back to its partner and one ball still has none.
// - Popcorn Puffling puts a late prize, a blue ball, with the blocks, because it is blue like the blocks. The
//   child taps the prize that is in the wrong row (a prize in its right row shakes); then it goes to the row for
//   balls and is counted there: 5 balls.
//
// A child whose first answer was wrong sorts and counts five new prizes alone (3 blocks and 2 balls, colours
// mixed) and answers again from their own rows. The written form comes last, from the counts: "5 is more than
// 3". It ends with the booth opening. The next day: seven new prizes, more blocks this time.
//
// The child cannot read yet: the narrator and the picture carry everything, the two choices show a round dot
// and a square with their words, and it never asks for a typed number (keys: false).
import type { BeatLesson, Choice, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import { more, tally, type Hue, type Kind, type Prize } from './sort';

const ball = (hue: Hue): Prize => ({ kind: 'ball', hue }), block = (hue: Hue): Prize => ({ kind: 'block', hue });
/** shown once: 2 balls and 1 block */
export const DEMO: Prize[] = [ball('red'), block('blue'), ball('red')];
/** the child's own: 4 balls and 3 blocks, every ball red and every block blue (so the late blue ball is the first
 *  prize whose colour and kind pull apart) */
export const MAIN: Prize[] = [ball('red'), block('blue'), ball('red'), block('blue'), ball('red'), ball('red'), block('blue')];
/** the prize that comes late, which Popcorn Puffling sorts by its colour */
export const LATE: Prize = ball('blue');
/** for a child who was wrong at first: 3 blocks and 2 balls, colours mixed */
export const EXTRA: Prize[] = [block('blue'), ball('red'), block('red'), ball('blue'), block('blue')];
/** the next day: 4 blocks and 3 balls, colours mixed */
export const NEXT_DAY: Prize[] = [block('blue'), ball('red'), block('blue'), ball('blue'), block('red'), ball('red'), block('blue')];

/** What's on the table in this lesson (three/sortKit.ts). Each call plays and resolves when it's over. */
export interface SortWorld extends World {
  /** the rows come, one for each kind, lined up one place across from one, with a white ball or a white block as
   *  the sign at each row's head */
  rowsIn(over?: number): Promise<void>;
  /** these prizes tumble onto the table all mixed up, in front of the rows (any that were there leave first;
   *  `over`: they take that many seconds, never quicker than usual) */
  jumble(things: Prize[], over?: number): Promise<void>;
  /** a yellow light on every prize of one kind, wherever it lies (null: the lights go) */
  light(kind: Kind | null): void;
  /** a yellow light on one row's sign */
  lightRow(kind: Kind): void;
  /** the narrator's sorting: every loose prize of this kind goes to its row, one after another */
  toRow(kind: Kind, over?: number): Promise<void>;
  /** the child's hands: each loose prize is dragged to its row (or tapped, then its row tapped). One dropped in
   *  the wrong row shakes and goes back (the first time, a short line says why: SLIPS) */
  sortAll(): Promise<void>;
  /** the child's taps: each prize tapped in this row gets the next number on it, and its count word is heard */
  tapCount(kind: Kind): Promise<void>;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** partners: a line joins each prize to the one across from it in the other row, pair by pair */
  match(over?: number): Promise<void>;
  /** the child's answer tried on the rows: a flag on the sign of the row they chose, at once; then, `wait`
   *  seconds later, the partners are joined pair by pair, the last one `over` seconds after the first */
  tryMore(kind: Kind, over?: number, wait?: number): Promise<void>;
  /** a red ring on each prize that has no partner */
  showLeft(): Promise<void>;
  /** the count of a row: a prize in it with no number yet gets the next one, and the light goes to the last number */
  count(kind: Kind): void;
  /** a row's prizes are pushed apart, so the row is longer than the other one; nothing is added (the partner
   *  lines and rings go first) */
  spread(kind: Kind, over?: number): Promise<void>;
  /** every prize goes back to its own place, one across from one */
  lineUp(over?: number): Promise<void>;
  /** one more prize drops onto the table, waits, and is put in a row (which may not be its own), all in `over` seconds */
  late(thing: Prize, row: Kind, over?: number): Promise<void>;
  /** the child's one tap on a prize in the rows: the one in the wrong row ('found'), another, which shakes
   *  ('missed'), or "Show me" ('shown') */
  tapOdd(): Promise<'found' | 'missed' | 'shown'>;
  /** the prize in the wrong row is ringed at once, and goes to its own row at the end of `over` seconds */
  fix(over?: number): Promise<void>;
  /** the written form over the rows: "5 is more than 3" */
  writeMore(big: number, small: number): void;
  /** everything on the table slides away (`over`: in that many seconds) */
  clear(over?: number): Promise<void>;
}

// When each picture comes, in seconds into its line, read off the recorded clip's word times (docs/lesson-authoring.md,
// section 8): a picture comes as its words begin, and a movement begins while the words about it are said and
// ends with them. A picture: the second its words begin. A movement: [the second it begins, how many seconds it takes].
const AT = {
  /** "This is Popcorn Puffling's prize booth" (the rows); "The prizes" (they tumble down); "balls"; "blocks";
   *  "they are all mixed up" (the lights go) */
  intro: { rows: 0.2, prizes: [2.9, 0.9], balls: 3.8, blocks: 4.5, off: 5.3 },
  /** each kind is lit as it is named: "one ball", "one block", "more balls", "than blocks", "some balls";
   *  "So" (the lights go); "more balls", "or more blocks" */
  need: [[1.3, 'ball'], [2.2, 'block'], [3.8, 'ball'], [4.5, 'block'], [5.7, 'ball'], [7.4, null], [10.5, 'ball'], [11.7, 'block']] as [number, Kind | null][],
  /** "Each ball goes in the row for balls"; "each block goes in the row for blocks" */
  demoSort: { balls: [1.7, 1.9], blocks: [4.9, 0.6] },
  /** "They are partners" (the one pair is joined); "The other ball has no partner" */
  demoMatch: { partners: [4.8, 0.5], left: 6.6 },
  /** "Here come more prizes, all mixed up" (the three from before leave as the new ones come) */
  again: [1.7, 2.3],
  /** "the row for balls"; "the row for blocks" */
  sortDo: { balls: 2.5, blocks: 4.9 },
  /** "count the balls", "count the blocks" */
  count: { ball: 0.6, block: 0.5 },
  /** "more balls" (the white circle on the row the child chose); then "by giving each prize a partner from the
   *  other row": the partners begin `wait` seconds later and the last pair is joined, over `over`, as the line ends */
  you: { ball: { flag: 0.8, wait: 2.3, over: 2.4 }, block: { flag: 0.8, wait: 2.2, over: 2.3 } },
  /** "one ball is left with no partner", "one block has none": in each line that says what the child's answer showed */
  left: { 'right.ball': 4.3, 'right.block': 4.2, 'wrong.ball': 5.6, 'wrong.block': 4.4 } as Record<string, number>,
  /** each count as it is said ("four balls", "three blocks"), and where the written form comes: "Three is more
   *  than two", "Four is more than three" (the first pile's line shows no written form) */
  why: { 'why.m': { a: 0.7, b: 2.2, sum: 3.7 }, 'why.x': { a: 0.7, b: 2.1, sum: 5.8 }, 'why.c': { a: 0.7, b: 2.2, sum: 5.9 } },
  /** "push the blocks apart, their row gets longer" */
  buddy: [2.3, 2.5],
  /** "there are still three blocks", in the two lines that answer the buddy's question */
  still: { right: 6.9, wrong: 6.2 },
  /** "The blocks go back to their partners" (back, then joined); "one ball still has no partner" */
  back: { home: [0.2, 0.9], partners: 1.1, left: 2.5 },
  /** "Here comes one more prize" (it drops in front); "it goes with the blocks" (it is put in their row) */
  pal: [0.2, 4.1],
  /** "this one" (the ring) to "So it goes in the row for balls" (it hops over as those words are said) */
  fix: { found: [0.2, 6.1], look: [0.3, 5.9] },
  /** "five balls"; "three blocks" */
  so: { a: 3.2, b: 4.4 },
  /** "Five is more than three" */
  sum: 2.5,
  /** "Here are a few new prizes" */
  extra: [0.3, 1.5],
  /** "so Popcorn Puffling can open the booth" */
  off: [3.9, 1.9],
  /** "Popcorn Puffling" (the rows); "new prizes today, all mixed up" */
  check: { rows: 0.2, prizes: [1.2, 2.2] },
};

/** What the kit says, once each, the first time a hand goes wrong in a sorting or counting step (heard, not
 *  shown): a prize let go on the other row, a prize counted twice, a prize of the other row tapped in a count. */
export const SLIPS = {
  drop: { ball: 'ep.sort.slip.drop.ball', block: 'ep.sort.slip.drop.block' },
  twice: 'ep.sort.slip.twice',
  count: { ball: 'ep.sort.slip.count.ball', block: 'ep.sort.slip.count.block' },
};
/** those lines' ids */
export const SLIP_LINES = [...Object.values(SLIPS.drop), SLIPS.twice, ...Object.values(SLIPS.count)];

/** the words a run of the lesson can say, all of them */
export const SORT_LINES = ['intro', 'need', 'demo.sort', 'demo.match', 'again', 'guess', 'sort.do', 'count.ball', 'count.block',
  'try.you.ball', 'try.you.block', 'right.ball', 'wrong.ball', 'right.block', 'wrong.block', 'why.m', 'why.x', 'why.c',
  'try.buddy', 'buddy.ask', 'buddy.right', 'buddy.wrong', 'buddy.back', 'try.pal', 'pal.ask', 'pal.found', 'pal.look', 'pal.so',
  'sum.m', 'extra', 'more.ask', 'off', 'check'].map(k => `ep.sort.${k}`);

/** the two answers to "which are there more of?", each with its shape for a child who cannot read the word */
const WHICH: Choice<Kind>[] = [{ id: 'ball', text: '● Balls' }, { id: 'block', text: '■ Blocks' }];
const BET: Record<Kind, string> = { ball: '● balls', block: '■ blocks' };

/** The child's hands do the finding out: every prize into its row, then each row counted by taps (the count word
 *  is heard at each tap). Stops kept on purpose: each is a job for the child's hands. */
async function sortAndCount(t: Teller, w: SortWorld) {
  await t.hands('Put each prize in its row', () => w.sortAll(), () => w.finish());
  await t.sayWith('ep.sort.count.ball', [[AT.count.ball, () => w.lightRow('ball')]]);
  await t.hands('Tap each ball', () => w.tapCount('ball'), () => w.finish());
  await t.sayWith('ep.sort.count.block', [[AT.count.block, () => w.lightRow('block')]]);
  await t.hands('Tap each block', () => w.tapCount('block'), () => w.finish());
}

/** The child's answer to "which are there more of?", tried on their own rows: say whose it is (the partners are
 *  joined inside that line and the last pair as it ends: rule 45), say what it showed, and then, right or wrong,
 *  the working with their own counts, which stays until they tap Next. `why`: the line with this pile's numbers;
 *  `write`: the written form comes with it (when these rows are the last ones). True when the answer was right. */
async function tryIt(t: Teller, w: SortWorld, said: Kind, things: Prize[], why: 'why.m' | 'why.x' | 'why.c', write: boolean): Promise<boolean> {
  const n = tally(things), truth = more(n)!, other: Kind = truth === 'ball' ? 'block' : 'ball';
  t.myBet(BET[said]);
  await t.sayWith(`ep.sort.try.you.${said}`, [[AT.you[said].flag, () => w.tryMore(said, AT.you[said].over, AT.you[said].wait)]]);
  const right = said === truth, result = `${right ? 'right' : 'wrong'}.${truth}`;
  if (right) { t.buddy('cheer'); t.pal('happy'); } else { t.buddy('think'); t.pal('act'); }
  // (what is left with no partner is ringed at the words that point to it, not before: the line is its picture's reason)
  await t.sayWith(`ep.sort.${result}`, [[AT.left[result], () => w.showLeft()]]);
  t.myBet(null);
  // (the working, for both children: the light goes to each row's last number as its count is said, rule 42)
  const at = AT.why[why];
  const cues: Cue[] = [[at.a, () => w.count('ball')], [at.b, () => w.count('block')]];
  if (write) cues.push([at.sum, () => w.writeMore(n[truth], n[other])]);
  await t.sayWith(`ep.sort.${why}`, cues);
  await t.go('Next');
  return right;
}

async function play(t: Teller, w: SortWorld): Promise<Notes> {
  // The need: each winner gets one prize, so which prize is there more of? Each thing comes as it is named.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith('ep.sort.intro', [[AT.intro.rows, () => w.rowsIn()], [AT.intro.prizes[0], () => w.jumble(DEMO, AT.intro.prizes[1])],
    [AT.intro.balls, () => w.light('ball')], [AT.intro.blocks, () => w.light('block')], [AT.intro.off, () => w.light(null)]]);
  await t.sayWith('ep.sort.need', AT.need.map(([at, kind]): Cue => [at, () => w.light(kind)]));

  // Shown once, on three prizes: sorted by what they are, lined up one to one, and the one with no partner.
  // (No question is open, so these pictures give nothing away, and no Next: the child's own turn follows at once.)
  await t.sayWith('ep.sort.demo.sort', [[0, () => w.light(null)], [AT.demoSort.balls[0], () => w.toRow('ball', AT.demoSort.balls[1])],
    [AT.demoSort.blocks[0], () => w.toRow('block', AT.demoSort.blocks[1])]]);
  t.buddy('point');
  await t.sayWith('ep.sort.demo.match', [[AT.demoMatch.partners[0], () => w.match(AT.demoMatch.partners[1])], [AT.demoMatch.left, () => w.showLeft()]]);

  // The child's try: they say which there are more of while the prizes are still mixed up (they commit first,
  // rule 15), and then their own hands sort and count to find out.
  t.beat(1);
  await t.sayWith('ep.sort.again', [[AT.again[0], () => w.jumble(MAIN, AT.again[1])]]);
  const guess = await t.pick('More balls, or more blocks?', WHICH, 'ep.sort.guess');
  t.myBet(BET[guess]);
  await t.sayWith('ep.sort.sort.do', [[AT.sortDo.balls, () => w.lightRow('ball')], [AT.sortDo.blocks, () => w.lightRow('block')]]);
  await sortAndCount(t, w);
  const first = await tryIt(t, w, guess, MAIN, 'why.m', false);

  // The buddy's wrong idea: a longer row has more. The blocks are pushed apart (nothing added) and the child says
  // which there are more of now. The count numbers are still on every prize, so the picture can answer.
  t.beat(2);
  t.thought('buddy', 'More ■ now?'); t.buddy('point');
  await t.sayWith('ep.sort.try.buddy', [[AT.buddy[0], () => w.spread('block', AT.buddy[1])]]);
  const now = await t.pick('Which are there more of now?', WHICH, 'ep.sort.buddy.ask');
  t.thought('buddy', null);
  const kept = now === 'ball';
  if (kept) { t.buddy('nod'); t.pal('happy'); } else t.buddy('shrug');
  await t.sayWith(`ep.sort.buddy.${kept ? 'right' : 'wrong'}`, [[AT.still[kept ? 'right' : 'wrong'], () => w.count('block')]]);
  // (two moves that depend on each other go in one cue: with the voice off every cue of a line comes at once)
  await t.sayWith('ep.sort.buddy.back', [[AT.back.home[0], async () => { await w.lineUp(AT.back.home[1]); await w.match(AT.back.partners); }], [AT.back.left, () => w.showLeft()]]);
  await t.go('Next');

  // The Glimmer's wrong idea: a prize goes with the ones it looks like. A blue ball comes late and is put with
  // the blue blocks. The line does not say what the prize is: the child finds the one in the wrong row with a tap
  // that can be wrong (rule 28), and the ring that gives it away comes with the answer (rule 41).
  t.beat(3);
  t.thought('pal', 'Blue with blue!'); t.pal('act');
  await t.sayWith('ep.sort.try.pal', [[AT.pal[0], () => w.late(LATE, 'block', AT.pal[1])]]);
  await t.say('ep.sort.pal.ask');
  let tap: 'found' | 'missed' | 'shown' = 'shown';
  await t.hands('Tap the one in the wrong row', async () => { tap = await w.tapOdd(); }, () => w.finish());
  t.thought('pal', null);
  const found = (tap as string) === 'found';
  if (found) { t.buddy('clap'); t.pal('happy'); } else t.pal('sad');
  await t.sayWith(found ? 'ep.sort.pal.found' : 'ep.sort.pal.look', [[AT.fix[found ? 'found' : 'look'][0], () => w.fix(AT.fix[found ? 'found' : 'look'][1])]]);
  await t.sayWith('ep.sort.pal.so', [[AT.so.a, () => w.count('ball')], [AT.so.b, () => w.count('block')]]);

  // The child alone (rule 12a): one whose first answer was wrong sorts and counts a small new pile by themselves
  // and answers from their own rows. The written form comes last, from the counts, on the rows that are there.
  t.beat(4);
  let alone = -1;
  if (first) {
    const n = tally([...MAIN, LATE]);
    await t.sayWith('ep.sort.sum.m', [[AT.sum, () => w.writeMore(n.ball, n.block)]]);
    await t.go('Next');
  } else {
    await t.go('Next');
    await t.sayWith('ep.sort.extra', [[AT.extra[0], () => w.jumble(EXTRA, AT.extra[1])]]);
    await sortAndCount(t, w);
    const again = await t.pick('More balls, or more blocks?', WHICH, 'ep.sort.more.ask');
    alone = (await tryIt(t, w, again, EXTRA, 'why.x', true)) ? 1 : 0;
  }

  // This story's own ending: the booth opens.
  t.pal('happy'); t.buddy('jump');
  await t.sayWith('ep.sort.off', [[AT.off[0], () => w.clear(AT.off[1])]]);
  await t.wait(400);
  return { first: first ? 1 : 0, kept: kept ? 1 : 0, found: found ? 1 : 0, alone };
}

/** The next day: seven new prizes, more blocks this time. Sorted and counted by hand, then which has more. */
async function check(t: Teller, w: SortWorld) {
  await t.sayWith('ep.sort.check', [[AT.check.rows, () => w.rowsIn()], [AT.check.prizes[0], () => w.jumble(NEXT_DAY, AT.check.prizes[1])]]);
  await sortAndCount(t, w);
  const said = await t.pick('More balls, or more blocks?', WHICH, 'ep.sort.more.ask');
  await tryIt(t, w, said, NEXT_DAY, 'why.c', true);
  // (a stop kept: the table clears after the last line, with nothing left to say over it)
  await w.clear();
}

export const SORT_LESSON: BeatLesson<SortWorld> = {
  id: 'data-sort', title: 'Sort and Count', blurb: 'Put each kind in its own row, one across from one, and count. The row with one left over has more.', set: 'fair', star: 'popcornpuff', color: '#e85d9a',
  art: 'learn/data/card-sort.webp', voice: 'sort', beats: 5, keys: false,
  world: async (sc: EpisodeScene) => { const { SortKit } = await import('../../three/sortKit'); return new SortKit(sc, { slips: SLIPS }); },
  play, check,
  card: n => [n.first ? 'You said more balls, and your rows showed it: 5 balls and 3 blocks.' : n.alone === 1 ? 'You sorted new prizes by yourself and found more blocks: 3 blocks and 2 balls.' : 'You put every prize in its own row and counted each row.',
    'Sort by what a thing is, line the rows up one to one, and count: the row with one left over has more.'],
};
