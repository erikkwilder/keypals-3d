// Build a Bar Graph (grade 1, 1.MD.C.4): one cube for each child, side by side with no gaps from the same white
// line, makes a bar for each team, and the cubes of the longer bar that stick out past the shorter one, with no
// partner across from them, are how many more children that team has.
//
// The story: Popcorn Puffling's picnic has a tug of war, and each child hands in a cube of their team's colour.
// The game is only fair when both teams have the same number of children, so Popcorn Puffling needs to know how
// many more one team has: that many new children can join the other. Shown once on 3 blue and 1 pink: the cubes
// go into their rows from the white line, the numbers under the bars say where a bar ends, the one pink cube
// gets its blue partner, and the 2 blue cubes past the pink bar stick out, so blue has 2 more. Then seven cubes
// come mixed up; the child's hands build the bars (a cube dropped in the other row shakes and goes back), and
// the child types how many more children pink has. That many pink cubes light at once at the end of the pink
// bar: a lit cube with a partner does not stick out (a red frame), and a cube that sticks out left unlit means too
// few (a white frame round the other bar shows where it ends).
// Right or wrong, the partners are joined and the child taps each pink cube with no partner, hearing 1, 2, 3.
//
// The two wrong ideas (where they come from: bars.ts):
// - The buddy says 5: where the pink bar ends, the whole bar. All 5 pink cubes light, and the child taps a lit
//   cube that has a blue partner.
// - Popcorn Puffling starts on the 2, where the blue bar ends, and counts the numbers 2, 3, 4, 5 as one, two,
//   three, four. Its 4 pink cubes light, and the child taps the one lit cube with a partner, at 2.
// A child whose own number was one of these skips that friend's part: their own result line carries its reason.
//
// A child whose first answer was wrong is given new bars (5 blue, 3 pink), says how many more alone, and then
// counts the cubes that stick out (rule 47: asked first, the working after). The written form comes last: "5 is
// 3 more than 2", and the name "bar graph". It ends with the shorter team's new children sliding into outlined
// places, so both bars end at the same place, and a rope across the bars' heads for the tug of war, pulled once.
// The next day: six cubes, built by hand, and the question turned round: how many fewer.
import type { BeatLesson, Cue, Notes, Teller, World } from './types';
import type { EpisodeScene } from '../../three/episodeScene';
import { DEMO, MAIN, NEXT_DAY, SOLO, fewer, fromEnd, howMany, meaning, more, other, shownWhole, stickOut, wholeBar, type Graph, type Team } from './bars';

/** a cube a child hands in: its team is its colour */
export type Cube = { kind: Team; hue: Team };
const pile = (order: string): Cube[] => order.split(' ').map((c): Cube => (c === 'b' ? { kind: 'blue', hue: 'blue' } : { kind: 'pink', hue: 'pink' }));
/** shown once, as they tumble: 3 blue and 1 pink */
export const DEMO_PILE = pile('b p b b');
/** the child's own, mixed up as they tumble: 2 blue and 5 pink */
export const MAIN_PILE = pile('p b p p b p p');
/** the next day: 5 blue and 1 pink */
export const NEXT_PILE = pile('b p b b b b');

/** What's on the table in this lesson (three/sortKit.ts, as bars). Each call plays and resolves when it's over.
 *  A place is counted from the white line: place 1 is next to it. */
export interface BarsWorld extends World {
  /** two empty rows slide in, the blue one behind the pink one, each with a flat tile in its team's colour at its
   *  head, and a white line across both where the first place begins */
  rowsIn(over?: number): Promise<void>;
  /** these cubes tumble onto the table mixed up, in front of the rows (any from before leave first) */
  jumble(things: Cube[], over?: number): Promise<void>;
  /** a white circle on a row's tile (both: on each) */
  lightRow(kind: Team | 'both'): void;
  /** the white line glows */
  lightLine(): void;
  /** the narrator's building: every loose cube of this team goes into its row, one after another, from the line */
  toRow(kind: Team, over?: number): Promise<void>;
  /** a white frame round a bar (both: round each), or round its cube at `place`; loose cubes of the team get a
   *  white circle (null: what was talked about stops being lit) */
  light(kind: Team | 'both' | null, place?: number): void;
  /** the numbers 1 to 5 come under the near row (they wait while anything lies loose in front) */
  numbers(on: boolean): void;
  /** a ring on the number `k` under the bars (null: on none); `keep`: the ones lit stay lit */
  lightNum(k: number | null, keep?: boolean): void;
  /** partners: a white bar joins each pink cube to the blue one across from it, pair by pair */
  match(over?: number): Promise<void>;
  /** an amber light on these cubes of a bar, found to stick out (the rest of that bar unlit) */
  lightCubes(kind: Team, places: number[], tone: 'found'): void;
  /** the light goes from these cubes of a bar */
  unlight(kind: Team, places: number[]): void;
  /** the child's hands: each loose cube is dragged to its team's row (or tapped, then its row tapped); one dropped
   *  in the other row shakes and goes back (the first time, a short line says why: SLIPS) */
  sortAll(): Promise<void>;
  /** a number tried: that many cubes at the end of this bar lit yellow, all at once (more than the bar: all) */
  tryMany(kind: Team, n: number): Promise<void>;
  /** after the try's line, what it showed: a red frame round each lit cube with a partner, and the word "only 5"
   *  at the bar's head when the number was more than the bar; it stands a moment */
  markTry(): Promise<void>;
  /** every mark goes: lights, frames, partner bars, numbers on cubes, words; rows, line and numbers stay */
  unmarkAll(): void;
  /** the child's taps: each cube of this bar with no partner gets the next number, its count word is heard, and it
   *  turns amber; one with a partner or counted already shakes (the first time, a short line says why) */
  tapStick(kind: Team): Promise<void>;
  /** the child's tap on a lit cube of this bar with a partner ('found'); the first wrong tap shakes and `slip` is
   *  said, the second ends it ('missed'); "Show me" ('shown') */
  tapFind(kind: Team, slip: string): Promise<'found' | 'missed' | 'shown'>;
  /** a red frame round these cubes of a bar: lit cubes with a partner */
  ringCubes(kind: Team, places: number[]): void;
  /** a white frame round the cube the child's tap found (tapFind): found, not a mistake */
  lightFound(kind: Team): void;
  /** do the rest of the hand's job ("Show me") */
  finish(): void;
  /** new bars: the cubes come straight into their places, blue then pink (the old ones go first) */
  barsIn(g: Graph, over?: number): Promise<void>;
  /** a white outline on each of a bar's next `n` empty places, across from the cubes that stick out of the other
   *  bar (each goes as a cube comes into it) */
  outlineEmpty(kind: Team, n: number): void;
  /** `n` new cubes slide in along a bar to its next places */
  addCubes(kind: Team, n: number, over?: number): Promise<void>;
  /** the tug of war: a rope across the two bars' heads, from one tile to the other, and one pull */
  tug(): Promise<void>;
  /** every cube makes one small hop, together */
  hop(): Promise<void>;
  /** the written form in front of the bars: "5 is 3 more than 2", each team's number in its colour */
  writeMoreBy(big: number, by: number, small: number, bigKind: Team, smallKind: Team): void;
  /** the written form goes */
  unwrite(): void;
}

// When each picture comes, in seconds into its line: a picture comes as its words begin, and a movement begins
// while the words about it are said and ends with them (docs/lesson-authoring.md, section 5). A movement:
// [the second it begins, how many seconds it takes].
// TODO retime after recording: every second here is an estimate at 2.6 words a second, not read off a clip.
const AT = {
  /** "blue"; "pink"; "hands in a cube" (the demo's cubes tumble) */
  intro: { blue: 7.3, pink: 8.1, cubes: [8.9, 2.3] }, // TODO retime after recording
  /** "Each cube goes in its team's row ... so the two rows line up" (blue, then pink: the last cube lands near "line
   *  up"); "the white line"; "make a bar" */
  demo: { sort: 0.4, blue: 6.8, pink: 1, line: 4.2, bars: 10.4 }, // TODO retime after recording
  /** "numbers"; "The blue bar ends at 3" */
  numbers: { on: 0.8, ends: 3.1 }, // TODO retime after recording
  /** "both teams"; "Blue has more"; "join pink" */
  need: { both: 2.3, blue: 5.4, pink: 11.5 }, // TODO retime after recording
  /** "a blue partner" (the one pair joined); "The other 2 blue cubes stick out" */
  more: { partner: [1.9, 0.5], stick: 4.2 }, // TODO retime after recording
  /** "Here are the cubes" */
  turn: [1.9, 2.3], // TODO retime after recording
  /** "blue cube", "blue row", "pink cube", "pink row" */
  build: { blue: 0.8, blueRow: 2.3, pink: 3.8, pinkRow: 5.4 }, // TODO retime after recording
  /** "light" (that many cubes at once) in try.you and try.solo */
  you: 0.4, // TODO retime after recording
  /** in try.day: "Pink is missing" (its tile); "light" */
  day: { tile: 0, light: 5.4 }, // TODO retime after recording
  /** in few: "sticks out" (a frame round the other bar, past whose end the unlit cubes are) */
  few: 2.3, // TODO retime after recording
  /** "one bar sticks out" */
  zero: 0.8, // TODO retime after recording
  /** "two of them have a blue partner" */
  whole: 3.5, // TODO retime after recording
  /** "at 2"; "It has a partner" */
  from: { at: 2.5, partner: 5.8 }, // TODO retime after recording
  /** "Each blue cube gets a pink partner" (pair by pair); in solo.tap, "Each pink cube gets a blue partner" */
  work: { 'work.right': [1.2, 1.5], 'work.wrong': [1.5, 1.5], 'solo.tap': [0.3, 2] } as Record<string, number[]>, // TODO retime after recording
  /** "Three pink cubes" */
  so: 0.3, // TODO retime after recording
  /** "ends at five"; "light" (the ring goes as the cubes light) */
  buddy: { num: 2.3, light: 5.8 }, // TODO retime after recording
  /** "five is the whole pink bar"; "only three cubes stick out" */
  buddyEnd: { found: { whole: 5.0, stick: 8.1 }, look: { whole: 5.8, stick: 8.8 } }, // TODO retime after recording
  /** "the 2" (its number); "where the blue bar ends" (a frame round the blue bar); "counts the numbers" (the
   *  number's ring goes, so the count is seen starting on it); "One. Two. Three. Four." on 2, 3, 4, 5; "light" (the
   *  frame and the rings go as the cubes light, so nothing points at the cube the question asks for) */
  pal: { two: 1.9, bar: 2.3, counts: 5.0, count: [6.3, 7.0, 7.7, 8.4], light: 9.5 }, // TODO retime after recording
  /** "at 2"; "counted this one" (that cube goes dark); "Only the 3 cubes after it" */
  palEnd: { found: { num: 2, dark: 5.4, stick: 6.5 }, look: { num: 1.5, dark: 8.1, stick: 9.2 } }, // TODO retime after recording
  /** "Here are the cubes ... in their bars" (the old bars go and the new ones come) */
  alone: [0.3, 3.5], // TODO retime after recording
  /** "the 2 blue cubes" (solo.so); "2 blue cubes" (solo.so.wrong) */
  soloSo: { right: 2.7, wrong: 0.2 }, // TODO retime after recording
  /** "5 is 3 more than 2" (the card); "three more"; "Bars like these" */
  sum: { card: 0.2, stick: 0.8, bars: 2.3 }, // TODO retime after recording
  /** "Blue has" (its tile); "three fewer" (the empty places across from the cubes that stick out, outlined);
   *  "three new children join blue" (into the outlines); "begin" (the rope, and one pull) */
  off: { tile: 0, empty: 0.8, join: [2.3, 2], begin: 6.2 }, // TODO retime after recording
  /** "cubes for today's tug of war"; "its team's row" */
  check: { cubes: [1.4, 2.2], rows: 6.5 }, // TODO retime after recording
  /** "Four blue cubes stick out"; "pink has" (its tile); "four fewer" (the empty places outlined); "five is four
   *  more than one"; "four new children join pink" (into the outlines); "today's game is fair" */
  daySo: { stick: 0.3, tile: 2.3, empty: 3.1, card: 4.2, join: [7.3, 2], level: 10 }, // TODO retime after recording
};

/** What the kit says, once each, the first time a hand goes wrong (heard, not shown): a cube let go on the other
 *  row, a cube with a partner tapped in counting the ones that stick out, a cube tapped twice, and the first wrong
 *  tap in each friend's find. */
export const SLIPS = {
  drop: { blue: 'ep.bars.slip.drop.blue', pink: 'ep.bars.slip.drop.pink' },
  twice: 'ep.bars.slip.twice',
  partner: 'ep.bars.slip.partner',
  find: { buddy: 'ep.bars.slip.find', pal: 'ep.bars.slip.find.one' },
};
/** those lines' ids */
export const SLIP_LINES = [...Object.values(SLIPS.drop), SLIPS.twice, SLIPS.partner, ...Object.values(SLIPS.find)];

/** the words a run of the lesson can say, all of them */
export const BARS_LINES = ['intro', 'demo', 'demo.numbers', 'need', 'demo.more', 'turn', 'build', 'ask', 'try.you', 'right', 'few', 'over',
  'whole', 'from', 'beyond', 'try.zero', 'zero', 'work.right', 'work.wrong', 'so', 'try.buddy', 'buddy.ask', 'buddy.found', 'buddy.look',
  'try.pal', 'pal.ask', 'pal.found', 'pal.look', 'alone', 'alone.ask', 'try.solo', 'solo.tap', 'solo.so', 'solo.so.wrong', 'sum.m', 'sum.x',
  'end', 'end.shown', 'off', 'off.x', 'check', 'day.ask', 'try.day', 'day.so'].map(k => `ep.bars.${k}`);

const id = (k: string) => `ep.bars.${k}`;

/** The child's number tried on these bars: say whose it is and light that many cubes at the end of the longer bar
 *  inside the line (one light, all at once, on "light"), mark what it showed after the line and let it stand (a
 *  stop kept: the child's own try), then say what it showed with their number. The line: `try.you` on the child's
 *  own bars, where the two friends' numbers have their own result lines; `try.solo` on new bars; `try.day` the
 *  next day, which says the shorter team is missing one cube for each cube that sticks out (its tile lit). Zero
 *  is not lit: it gets its own words. True when it was right. */
async function tryIt(t: Teller, w: BarsWorld, g: Graph, n: number, line: 'try.you' | 'try.solo' | 'try.day'): Promise<boolean> {
  const long = more(g)!, short = other(long), m = meaning(n, g), right = m.kind === 'right', own = line === 'try.you';
  t.myBet(String(n));
  if (m.kind === 'zero') {
    await t.say(id('try.zero'));
    t.buddy('think');
    await t.sayWith(id('zero'), [[AT.zero, () => w.light(long)]]);
    return false;
  }
  const cues: Cue[] = line === 'try.day' ? [[AT.day.tile, () => w.lightRow(short)], [AT.day.light, () => w.tryMany(long, n)]] : [[AT.you, () => w.tryMany(long, n)]];
  await t.sayWith(id(line), cues, n);
  await w.markTry();
  if (right) { t.buddy('cheer'); t.pal('happy'); } else { t.buddy('think'); t.pal('act'); }
  if (right) await t.say(id('right'), n);
  else if (own && n === wholeBar(g)) await t.sayWith(id('whole'), [[AT.whole, () => w.match()]]);
  else if (own && n === fromEnd(g)) await t.sayWith(id('from'), [[AT.from.at, () => w.lightNum(2)], [AT.from.partner, () => w.match()]]);
  // (too few: the other bar framed, so the unlit cubes past its end are seen)
  else if (m.kind === 'few') await t.sayWith(id('few'), [[AT.few, () => w.light(short)]], n);
  else if (m.kind === 'beyond') await t.say(id('beyond'), n, Math.max(g.blue, g.pink));
  else await t.say(id('over'), n);
  return right;
}

/** The working, for both children: the try's marks go, each cube of the shorter bar gets its partner, and the
 *  child's own taps count each cube with no partner. True when "Show me" finished the count. */
async function working(t: Teller, w: BarsWorld, g: Graph, line: string): Promise<boolean> {
  const long = more(g)!;
  const [at, over] = AT.work[line];
  await t.sayWith(id(line), [[0, () => { t.myBet(null); w.unmarkAll(); }], [at, () => w.match(over)]]);
  let shown = false;
  await t.hands(`Tap each ${long} cube with no partner`, () => w.tapStick(long), () => { shown = true; w.finish(); });
  return shown;
}

async function play(t: Teller, w: BarsWorld): Promise<Notes> {
  // The need: a tug of war is fair only with the same number on each team. The rows and the demo's cubes come
  // as they are named.
  t.beat(0);
  await t.wait(700);
  t.pal('hop');
  await t.sayWith(id('intro'), [[0, () => w.rowsIn()], [AT.intro.blue, () => w.lightRow('blue')], [AT.intro.pink, () => w.lightRow('pink')],
    [AT.intro.cubes[0], () => w.jumble(DEMO_PILE, AT.intro.cubes[1])]]);
  // Shown once: each cube into its row from the white line with no gaps (blue, then pink: one cue, since the
  // pink waits for the blue), the numbers under the bars, and why it matters. No question is open.
  await t.sayWith(id('demo'), [[0, () => w.light(null)], [AT.demo.sort, async () => { await w.toRow('blue', AT.demo.blue); await w.toRow('pink', AT.demo.pink); }],
    [AT.demo.line, () => w.lightLine()], [AT.demo.bars, () => w.light('both')]]);
  await t.sayWith(id('demo.numbers'), [[AT.numbers.on, () => { w.light(null); w.numbers(true); }], [AT.numbers.ends, () => { w.light('blue'); w.lightNum(DEMO.blue); }]]);
  await t.sayWith(id('need'), [[0, () => w.lightNum(null)], [AT.need.both, () => w.lightRow('both')], [AT.need.blue, () => w.light('blue')], [AT.need.pink, () => w.lightRow('pink')]]);
  t.beat(1);
  t.buddy('point');
  await t.sayWith(id('demo.more'), [[0, () => w.light(null)], [AT.more.partner[0], () => w.match(AT.more.partner[1])],
    [AT.more.stick, () => w.lightCubes('blue', stickOut(DEMO), 'found')]]);

  // The child's try: their hands build the bars, and they say how many more before anything is lit (they commit
  // first, rule 15). The demo's cubes leave as the new ones come.
  t.beat(2);
  await t.sayWith(id('turn'), [[AT.turn[0], () => w.jumble(MAIN_PILE, AT.turn[1])]]);
  await t.sayWith(id('build'), [[AT.build.blue, () => w.light('blue')], [AT.build.blueRow, () => w.lightRow('blue')],
    [AT.build.pink, () => w.light('pink')], [AT.build.pinkRow, () => w.lightRow('pink')]]);
  await t.hands('Put each cube in its row', () => w.sortAll(), () => w.finish());
  // (every frame and circle is down before the question: nothing lit points at a bar)
  w.light(null);
  const n = await t.num('How many more children does pink have than blue?', id('ask'));
  const first = await tryIt(t, w, MAIN, n, 'try.you');

  // The working, right or wrong: partners joined, and the child's own taps count the cubes that stick out.
  t.beat(3);
  let shown = await working(t, w, MAIN, first ? 'work.right' : 'work.wrong');
  await t.sayWith(id('so'), [[AT.so, () => w.lightCubes('pink', stickOut(MAIN), 'found')]]);
  await t.go('Next');

  // The friends' wrong ideas, each tried on the same bars and found with a tap that can be wrong (rule 28). The
  // try's marks go before each friend's try, and every frame and ring is down before its find: only the friend's
  // lit cubes stay, as they are its claim.
  t.beat(4);
  let buddy = -1, pal = -1;
  if (n !== wholeBar(MAIN)) {
    t.thought('buddy', String(wholeBar(MAIN))); t.buddy('point');
    await t.sayWith(id('try.buddy'), [[0, () => w.unmarkAll()], [AT.buddy.num, () => w.lightNum(MAIN.pink)],
      [AT.buddy.light, () => { w.lightNum(null); return w.tryMany('pink', wholeBar(MAIN)); }]]);
    await t.say(id('buddy.ask'));
    let tap: 'found' | 'missed' | 'shown' = 'shown';
    await t.hands('Tap a lit cube with a blue partner', async () => { tap = await w.tapFind('pink', SLIPS.find.buddy); }, () => w.finish());
    const found = (tap as string) === 'found', at = AT.buddyEnd[found ? 'found' : 'look'];
    if (found) { t.buddy('nod'); t.pal('happy'); } else t.buddy('shrug');
    // (the cube the child found gets a white frame; one the child did not find is shown with a red one at place 1,
    // never at 2: 2 is the answer to the Glimmer's question next)
    await t.sayWith(id(found ? 'buddy.found' : 'buddy.look'), [[0, () => (found ? w.lightFound('pink') : w.ringCubes('pink', [shownWhole(MAIN)]))],
      [at.whole, () => w.light('pink')], [at.stick, () => w.lightCubes('pink', stickOut(MAIN), 'found')]]);
    t.thought('buddy', null);
    buddy = found ? 1 : 0;
  }
  if (n !== fromEnd(MAIN)) {
    // (the count is heard and seen: each number under the bars is lit on its count word, rule 42)
    const short = MAIN.blue, counted = [short, short + 1, short + 2, short + 3];
    t.thought('pal', String(fromEnd(MAIN))); t.pal('act');
    // (the frame is round the whole blue bar, never its cube at 2, and it goes with the rings as the cubes light:
    // the 2 would point at the answer to the question next)
    await t.sayWith(id('try.pal'), [[0, () => w.unmarkAll()], [AT.pal.two, () => w.lightNum(short)], [AT.pal.bar, () => w.light('blue')], [AT.pal.counts, () => w.lightNum(null)],
      ...AT.pal.count.map((at, i): Cue => [at, () => w.lightNum(counted[i], true)]),
      [AT.pal.light, () => { w.lightNum(null); w.light(null); return w.tryMany('pink', fromEnd(MAIN)); }]]);
    await t.say(id('pal.ask'));
    let tap: 'found' | 'missed' | 'shown' = 'shown';
    await t.hands('Tap the lit cube with a blue partner', async () => { tap = await w.tapFind('pink', SLIPS.find.pal); }, () => w.finish());
    const found = (tap as string) === 'found', at = AT.palEnd[found ? 'found' : 'look'];
    if (found) { t.buddy('clap'); t.pal('happy'); } else t.pal('sad');
    await t.sayWith(id(found ? 'pal.found' : 'pal.look'), [[0, () => (found ? w.lightFound('pink') : w.ringCubes('pink', [short]))], [at.num, () => w.lightNum(short)],
      [at.dark, () => w.unlight('pink', [short])], [at.stick, () => w.lightCubes('pink', stickOut(MAIN), 'found')]]);
    t.thought('pal', null);
    pal = found ? 1 : 0;
  }

  // The child alone (rules 12a, 47): one whose first answer was wrong gets new bars, says how many more with
  // nothing shown, and then counts the cubes that stick out with their own taps.
  let alone = -1;
  if (!first) {
    t.beat(5);
    await t.sayWith(id('alone'), [[0, () => w.unmarkAll()], [AT.alone[0], () => w.barsIn(SOLO, AT.alone[1])]]);
    const s = await t.num('How many more children does blue have than pink?', id('alone.ask'));
    const ok = await tryIt(t, w, SOLO, s, 'try.solo');
    shown = (await working(t, w, SOLO, 'solo.tap')) || shown;
    // ("all by yourself" praises the number said before any working was shown, so it stays true after "Show me")
    await t.sayWith(id(ok ? 'solo.so' : 'solo.so.wrong'), [[AT.soloSo[ok ? 'right' : 'wrong'], () => w.lightCubes('blue', stickOut(SOLO), 'found')]]);
    alone = ok ? 1 : 0;
  }

  // The written form comes last, from the cubes that stick out, and the name for bars like these. Then the
  // closing says what this child did (rule 48), the shorter team's new children join in the places outlined
  // across from the cubes that stick out, and the tug of war begins.
  t.beat(6);
  const g = alone >= 0 ? SOLO : MAIN, big = more(g)!, small = other(big), few = fewer(g)!;
  await t.sayWith(id(alone >= 0 ? 'sum.x' : 'sum.m'), [[0, () => w.unmarkAll()], [AT.sum.card, () => w.writeMoreBy(g[big], howMany(g), g[small], big, small)],
    [AT.sum.stick, () => w.lightCubes(big, stickOut(g), 'found')], [AT.sum.bars, () => w.light('both')]]);
  await t.sayWith(id(shown ? 'end.shown' : 'end'), [[0, () => { w.unwrite(); w.light(null); }]]);
  t.pal('happy'); t.buddy('jump');
  await t.sayWith(id(alone >= 0 ? 'off.x' : 'off'), [[AT.off.tile, () => w.lightRow(few)], [AT.off.empty, () => w.outlineEmpty(few, howMany(g))],
    [AT.off.join[0], () => w.addCubes(few, howMany(g), AT.off.join[1])], [AT.off.begin, () => w.tug()]]);
  await t.wait(400);
  return { first: first ? 1 : 0, said: n, buddy, pal, alone, shown: shown ? 1 : 0 };
}

/** The next day: six new cubes built into bars by hand, and the question turned round: how many fewer. Asked
 *  first, then the try, the working, and the answer in the question's own word. */
async function check(t: Teller, w: BarsWorld) {
  await t.sayWith(id('check'), [[0, () => w.rowsIn()], [AT.check.cubes[0], () => w.jumble(NEXT_PILE, AT.check.cubes[1])], [AT.check.rows, () => w.lightRow('both')]]);
  await t.hands('Put each cube in its row', () => w.sortAll(), () => w.finish());
  w.light(null);
  const n = await t.num('Pink has fewer children. How many fewer?', id('day.ask'));
  await tryIt(t, w, NEXT_DAY, n, 'try.day');
  await working(t, w, NEXT_DAY, 'solo.tap');
  const long = more(NEXT_DAY)!, few = fewer(NEXT_DAY)!;
  await t.sayWith(id('day.so'), [[AT.daySo.stick, () => w.lightCubes(long, stickOut(NEXT_DAY), 'found')], [AT.daySo.tile, () => w.lightRow(few)],
    [AT.daySo.empty, () => w.outlineEmpty(few, howMany(NEXT_DAY))],
    [AT.daySo.card, () => w.writeMoreBy(NEXT_DAY[long], howMany(NEXT_DAY), NEXT_DAY[few], long, few)],
    [AT.daySo.join[0], () => w.addCubes(few, howMany(NEXT_DAY), AT.daySo.join[1])], [AT.daySo.level, () => w.hop()]]);
}

export const BARS_LESSON: BeatLesson<BarsWorld> = {
  id: 'data-bars', title: 'Build a Bar Graph', blurb: 'One cube for each child, in a row from the same line. The cubes that stick out show how many more.', set: 'picnic', star: 'popcornpuff', color: '#d63c7c',
  art: 'learn/data/card-bars.webp', voice: 'bars', beats: 7, keys: true,
  world: async (sc: EpisodeScene) => {
    const { SortKit } = await import('../../three/sortKit');
    return new SortKit(sc, { rows: ['blue', 'pink'], cols: 5, slips: SLIPS, fill: 0.94, signs: 'tile', line: true, gap: 14, bars: true });
  },
  play, check,
  card: n => [n.first ? 'You said 3, and the 3 pink cubes that stick out showed it: 5 is 3 more than 2.' : n.alone === 1 ? 'You found 2 more for blue all by yourself: 5 is 2 more than 3.' : 'You built the bars and counted the cubes that stick out.',
    'Start every bar at the same line with no gaps: the cubes that stick out show how many more.'],
};
