// The math worlds that were made before their own Glimmers had models (Fraction Falls, Clockwork Isle, Juice
// Jungle, Below Zero Caves, the Chance Fair, the Star Lab and Shape Peaks), now that every Glimmer has one:
// who a child meets in each, and that a save made before then keeps every Glimmer it had.
import { describe, expect, it } from 'vitest';
import { migrate, newProfile } from '../engine/profile';
import { advOf, applyBattle, championOf, foeFor, ISLAND, ISLANDS, mathPool, NODE, ownWild, teamOf, type IslandId, type Owned } from './state';
import { ALL_GLIMMERS, GLIMMER, GLIMMERS, type GlimmerId } from './glimmers';
import { checkLadder, ladderPlan } from './ladder';

const WORLDS: { id: IslandId; area: Parameters<typeof mathPool>[1]; champion: GlimmerId }[] = [
  { id: 'falls', area: 'fractions', champion: 'stormlamb' },
  { id: 'clockwork', area: 'measure', champion: 'gearlion' },
  { id: 'jungle', area: 'ratios', champion: 'mangojaguar' },
  { id: 'frost', area: 'integers', champion: 'auroranarwhal' },
  { id: 'fair', area: 'data', champion: 'spinpeacock' },
  { id: 'stars', area: 'algebra', champion: 'starmanelion' },
  { id: 'peaks', area: 'shapes', champion: 'prismgryphon' },
];
/** a world's own natives: they come from winning 10, 40 and 120 battles there (ladder.ts) and are its wild ones too */
const ownNatives = (w: string) => ALL_GLIMMERS.filter(g => g.source === 'native' && g.world === w && !g.champion).map(g => g.id);

describe('the islands whose own Glimmers came after them', () => {
  it('every island\'s borrowed natives are Glimmers a roll can give', () => {
    for (const isl of ISLANDS) for (const id of isl.natives ?? []) {
      expect(GLIMMERS.some(g => g.id === id), `${isl.id}: ${id} must be a Glimmer a roll can give (a world's own natives come from winning battles there, and species() never rolls them)`).toBe(true);
    }
  });

  it('its last stop is its own Champion, and the stop\'s card shows the one you battle', () => {
    const p = newProfile('Ava', 'dino');
    for (const w of WORLDS) {
      expect(foeFor(p, NODE[`${w.id}-5`], mathPool(p, w.area), 1), w.id).toMatchObject({ glimmer: w.champion, champion: true });
      expect(ISLAND[w.id].champion, w.id).toBe(w.champion);
      expect(championOf(w.id), w.id).toBe(w.champion);
      expect(GLIMMER[w.champion].pending, w.id).toBeFalsy();
    }
  });

  it('its Grumbles are mostly its own Glimmers (Erik, 2026-11-30: "Swap them")', () => {
    const p = newProfile('Ava', 'dino');
    for (const w of WORLDS) {
      const own = ownNatives(w.id), pl = mathPool(p, w.area), seen = new Map<string, number>();
      for (const node of [0, 1, 3, 4]) for (let s = node * 1000 + 1; s <= node * 1000 + 300; s++) {
        const g = foeFor(p, NODE[`${w.id}-${node}`], pl, s).glimmer; seen.set(g, (seen.get(g) ?? 0) + 1);
      }
      expect(own, w.id).toHaveLength(3);
      expect(ownWild(w.id).map(g => g.id).sort(), w.id).toEqual([...own].sort());
      for (const id of own) expect(seen.has(id), `${w.id}: its own ${id} turns up`).toBe(true);
      // at each rarity the world has one of its own, it is the one you meet: 7 in 10 of those battles
      for (const g of ownWild(w.id)) {
        const atRarity = [...seen].filter(([id]) => GLIMMER[id as GlimmerId].rarity === g.rarity).reduce((t, [, k]) => t + k, 0);
        expect(seen.get(g.id)! / atRarity, `${w.id}: ${g.id} at ${g.rarity}`).toBeGreaterThan(0.6);
      }
    }
  });

  it('cheering one up does not give it early: its win goal still brings it', () => {
    const p = newProfile('Ava', 'dino'), a = advOf(p), pl = mathPool(p, 'ratios'), node = NODE['jungle-1'];
    let foe = foeFor(p, node, pl, 1);
    for (let s = 2; !ownNatives('jungle').includes(foe.glimmer) && s < 500; s++) foe = foeFor(p, node, pl, s);
    expect(ownNatives('jungle')).toContain(foe.glimmer);
    const out = applyBattle(p, { node: node.id, subject: 'math', won: true, perfect: false, foe, ms: 60000, answers: 6, right: 6, answered: [], team: [], crystal: false, treasureNose: false, at: Date.UTC(2026, 10, 30), seed: 1 });
    expect(a.glimmers[foe.glimmer]).toBeUndefined();
    expect(out.met).toMatchObject({ id: foe.glimmer, isNew: false, later: true, ups: 0 });
    expect(out.shells).toBeGreaterThan(0);
    // after enough wins in the world its egg comes, as before
    a.nodes['jungle-0'] = 10;
    expect(ladderPlan(p, Date.UTC(2026, 10, 30)).eggs.map(e => e.id)).toContain(ownWild('jungle').find(g => g.rarity === 'common')!.id);
    // once it is yours, a wild meeting makes it stronger, like any Glimmer
    a.glimmers[foe.glimmer] = { level: 1, xp: 0, got: 1 };
    const again = applyBattle(p, { node: node.id, subject: 'math', won: true, perfect: false, foe, ms: 60000, answers: 6, right: 6, answered: [], team: [], crystal: false, treasureNose: false, at: Date.UTC(2026, 10, 30), seed: 2 });
    expect(again.met).toMatchObject({ id: foe.glimmer, isNew: false });
    expect(again.met!.later).toBeFalsy();
  });

  it('a save made before the change keeps every Glimmer it had, with its team, levels and evolutions', () => {
    // Glimmers a child met on these islands before: the stand-in Champions (the Comet Cat, the Pinecone
    // Pangolin, the Prism Horn) and Grumbles that lived there, some grown up
    const p = newProfile('Ava', 'dino'), a = advOf(p), at = Date.UTC(2026, 10, 20);
    const had: Partial<Record<GlimmerId, Owned>> = {
      cometcat: { level: 14, xp: 31, got: at, evolved: true }, pinepango: { level: 11, xp: 7, got: at, evolved: true },
      prismhorn: { level: 10, xp: 0, got: at }, popcornpuff: { level: 6, xp: 12, got: at }, mushmouse: { level: 3, xp: 0, got: at },
      cactuskit: { level: 2, xp: 5, got: at }, sproutbun: { level: 4, xp: 9, got: at }, teakettledrake: { level: 5, xp: 2, got: at },
      sunsnail: { level: 2, xp: 1, got: at }, pebbletort: { level: 7, xp: 40, got: at, evolved: true }, rollodillo: { level: 1, xp: 0, got: at },
      snowseal: { level: 9, xp: 3, got: at }, mittenyeti: { level: 2, xp: 0, got: at }, frostjelly: { level: 3, xp: 4, got: at },
      frostowl: { level: 8, xp: 11, got: at }, sparkmoth: { level: 5, xp: 0, got: at, evolved: true }, whalecalf: { level: 2, xp: 2, got: at },
      bubbleocto: { level: 6, xp: 6, got: at }, rainbootfrog: { level: 1, xp: 0, got: at }, stormlamb: { level: 12, xp: 20, got: at },
    };
    a.glimmers = structuredClone(had);
    a.team = ['cometcat', 'pinepango'];
    // it beat the stand-in Champions at the last stops
    for (const w of WORLDS) a.nodes[`${w.id}-5`] = 1;
    const back = migrate(JSON.parse(JSON.stringify({ version: 1, activeId: p.id, profiles: [p] }))).profiles[0];
    checkLadder(back, Date.UTC(2026, 10, 29));
    const b = advOf(back);
    for (const [id, o] of Object.entries(had)) expect(b.glimmers[id as GlimmerId], id).toEqual(o);
    expect(b.team).toEqual(['cometcat', 'pinepango']);
    expect(teamOf(b)).toEqual([{ id: 'cometcat', level: 14, evolved: true }, { id: 'pinepango', level: 11, evolved: true }]);
    // and playing on takes nothing away: the Star Lab's own Champion joins, and everyone stays
    const foe = foeFor(back, NODE['stars-5'], mathPool(back, 'algebra'), 1);
    expect(foe.glimmer).toBe('starmanelion');
    applyBattle(back, { node: 'stars-5', subject: 'math', won: true, perfect: false, foe, ms: 60000, answers: 6, right: 6, answered: [], team: ['cometcat', 'pinepango'], crystal: false, treasureNose: false, at: Date.UTC(2026, 10, 29), seed: 3 });
    expect(b.glimmers.starmanelion).toBeTruthy();
    for (const id of Object.keys(had)) expect(b.glimmers[id as GlimmerId], id).toBeTruthy();
    expect(b.team).toEqual(['cometcat', 'pinepango']);
  });
});
