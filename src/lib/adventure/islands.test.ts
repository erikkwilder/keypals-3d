// The math worlds that were made before their own Glimmers had models (Fraction Falls, Clockwork Isle, Juice
// Jungle, Below Zero Caves, the Chance Fair, the Star Lab and Shape Peaks), now that every Glimmer has one:
// who a child meets in each, and that a save made before then keeps every Glimmer it had.
import { describe, expect, it } from 'vitest';
import { migrate, newProfile } from '../engine/profile';
import { advOf, applyBattle, championOf, foeFor, ISLAND, ISLANDS, mathPool, NODE, teamOf, type IslandId, type Owned } from './state';
import { ALL_GLIMMERS, GLIMMER, GLIMMERS, type GlimmerId } from './glimmers';
import { checkLadder } from './ladder';

const WORLDS: { id: IslandId; area: Parameters<typeof mathPool>[1]; champion: GlimmerId }[] = [
  { id: 'falls', area: 'fractions', champion: 'stormlamb' },
  { id: 'clockwork', area: 'measure', champion: 'gearlion' },
  { id: 'jungle', area: 'ratios', champion: 'mangojaguar' },
  { id: 'frost', area: 'integers', champion: 'auroranarwhal' },
  { id: 'fair', area: 'data', champion: 'spinpeacock' },
  { id: 'stars', area: 'algebra', champion: 'starmanelion' },
  { id: 'peaks', area: 'shapes', champion: 'prismgryphon' },
];
/** a world's own natives: they come from winning 10, 40 and 120 battles there (ladder.ts), never from a roll */
const ownNatives = (w: string) => ALL_GLIMMERS.filter(g => g.source === 'native' && g.world === w && !g.champion).map(g => g.id);

describe('the islands whose own Glimmers came after them', () => {
  it('every island turns up Glimmers a roll can give, never a world\'s own natives', () => {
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

  it('its Grumbles are mostly the Glimmers that live there, and its own natives never turn up in a battle', () => {
    const p = newProfile('Ava', 'dino');
    const meet = (w: (typeof WORLDS)[number]) => {
      const pl = mathPool(p, w.area), seen = new Map<string, number>();
      for (const n of [0, 1, 3, 4]) for (let s = n * 1000 + 1; s <= n * 1000 + 300; s++) { const g = foeFor(p, NODE[`${w.id}-${n}`], pl, s).glimmer; seen.set(g, (seen.get(g) ?? 0) + 1); }
      return seen;
    };
    for (const w of WORLDS) {
      const isl = ISLAND[w.id], natives = isl.natives!, own = ownNatives(w.id), seen = meet(w);
      expect(own, w.id).toHaveLength(3);
      for (const id of natives) expect(seen.has(id), `${w.id}: ${id} turns up`).toBe(true);
      for (const id of own) expect(seen.has(id), `${w.id}: its own ${id} comes from winning battles there, not from one`).toBe(false);
      // they turn up because they live there: more often than they would if they didn't (with no favouring the
      // two shares are the same; a native that is 3 of its rarity's 5 is favoured about 1.5 times)
      const share = (m: Map<string, number>) => natives.reduce((t, id) => t + (m.get(id) ?? 0), 0);
      isl.natives = [];
      try { expect(share(seen), w.id).toBeGreaterThan(1.3 * share(meet(w))); } finally { isl.natives = natives; }
    }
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
