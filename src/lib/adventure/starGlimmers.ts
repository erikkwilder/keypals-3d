// The Star Lab's own Glimmers: three natives and a Champion, in the 100-Glimmer ladder's shape (ladder.ts):
// source 'native', world 'stars', the Starmane Lion the island's Champion. All four have their 3D models (the last
// came on 2026-11-29). A child earns the natives from the world's win goals (10, 40 and 120 battles won
// there) and the Starmane Lion from its Champion stop (state.ts championOf, which the battle, the stop's card and
// the Glimmer Book all read). They are the island's wild Glimmers too (state.ts ownWild), but
// cheering one up in a battle doesn't give it: the win goals do, or they would mean nothing (islands.test.ts).
// They are not put in state.ts ISLANDS `natives`, which is the borrowed ones.
// Their paintings, faces and outlines are in public/game/glimmers (made with scripts/glimmers/concepts-finish.py from
// the concepts in keypals-round9/ALG/glimmers).
import type { GlimmerDef } from './glimmers';

export type StarGlimmerId = 'moonbeambat' | 'stardusthamster' | 'orbitotter' | 'starmanelion';

/** powerNum from glimmers.ts (copied so this file needs nothing from it at run time) */
const pn = (base: number, lvl: number, every = 4) => base + Math.floor((Math.max(1, lvl) - 1) / every);

export const STAR_GLIMMERS: (GlimmerDef & { id: StarGlimmerId })[] = [
  { id: 'moonbeambat', source: 'native', world: 'stars', name: 'Moonbeam Bat', rarity: 'common', element: 'frost',
    quirk: 'Sleeps all day. Counts the stars all night, and never loses count.',
    power: { kind: 'boost', name: 'Moonbeam', base: 2, text: l => `Ice cards add ${pn(2, l)} more cheer.` } },
  { id: 'stardusthamster', source: 'native', world: 'stars', name: 'Stardust Hamster', rarity: 'uncommon', element: 'sun',
    quirk: 'Stuffs its cheeks with stardust, then sneezes sparkles everywhere.',
    power: { kind: 'opener', name: 'Stardust Sneeze', base: 6, text: l => `Your first right answer sneezes ${pn(6, l)} extra cheer.` } },
  { id: 'orbitotter', source: 'native', world: 'stars', name: 'Orbit Otter', rarity: 'rare', element: 'tide',
    quirk: 'A tiny moon follows it everywhere. It throws the moon. The moon comes back.',
    power: { kind: 'bubbles', name: 'Little Moon', base: 4, text: () => 'Every 4th right answer its little moon makes a shield that stops the next rain or zap. 2 shields a battle at most.' } },
  { id: 'starmanelion', source: 'native', world: 'stars', champion: 'stars', cloud: 'fox', name: 'Starmane Lion', rarity: 'legendary', element: 'sun',
    quirk: 'Its mane is a whole night sky. It has named every star in it.',
    power: { kind: 'lanterns', name: 'Constellation', base: 10, text: l => `Every 3rd right answer joins up the stars for ${pn(10, l, 3)} big cheer.` } },
];

/** Their grown-up forms (level 5): each kind's own grown-up perk. */
export const STAR_EVOLVED: Record<StarGlimmerId, { name: string; perk: string }> = {
  moonbeambat: { name: 'Midnight Bat', perk: 'Ice cards also fill an extra Finale star.' },
  stardusthamster: { name: 'Galaxy Hamster', perk: 'Your first two right answers both sneeze.' },
  orbitotter: { name: 'Planet Otter', perk: 'Its moon makes a shield every 3rd right answer instead.' },
  starmanelion: { name: 'Great Starmane Lion', perk: 'Your Finale cheers 10 more.' },
};
