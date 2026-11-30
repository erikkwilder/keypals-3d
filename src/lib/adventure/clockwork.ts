// Clockwork Isle's own Glimmers: three natives and a Champion, in the 100-Glimmer ladder's shape (ladder.ts):
// source 'native', world 'clockwork', the Gearmane Lion the island's Champion. All four have their 3D models (the last
// came on 2026-11-29). A child earns the natives from the world's win goals (10, 40 and 120 battles won
// there) and the Gearmane Lion from its Champion stop (state.ts championOf, which the battle, the stop's card and
// the Glimmer Book all read). They are the island's wild Glimmers too (state.ts ownWild), but
// cheering one up in a battle doesn't give it: the win goals do, or they would mean nothing (islands.test.ts).
// They are not put in state.ts ISLANDS `natives`, which is the borrowed ones.
// Their paintings, faces and outlines are in public/game/glimmers (made with scripts/glimmers/concepts-finish.py from
// the concepts in keypals-round9/MSR/glimmers).
import type { GlimmerDef } from './glimmers';

export type ClockworkGlimmerId = 'cuckoochick' | 'cogbeetle' | 'sandhog' | 'gearlion';

/** powerNum from glimmers.ts (copied so this file needs nothing from it at run time) */
const pn = (base: number, lvl: number, every = 4) => base + Math.floor((Math.max(1, lvl) - 1) / every);

export const CLOCKWORK_GLIMMERS: (GlimmerDef & { id: ClockworkGlimmerId })[] = [
  { id: 'cuckoochick', source: 'native', world: 'clockwork', name: 'Cuckoo Chick', rarity: 'common', element: 'leaf',
    quirk: 'Pops out of its little clock house to say cuckoo. Always one minute early.',
    power: { kind: 'opener', name: 'First Cuckoo', base: 5, text: l => `Your first right answer cuckoos ${pn(5, l)} extra cheer.` } },
  { id: 'cogbeetle', source: 'native', world: 'clockwork', name: 'Cogwheel Beetle', rarity: 'uncommon', element: 'stone',
    quirk: 'Its shell is a brass gear. It spins round when it giggles.',
    power: { kind: 'shell', name: 'Gear Shell', text: () => 'Blocks the first rain or zap in every battle for you.' } },
  { id: 'sandhog', source: 'native', world: 'clockwork', name: 'Hourglass Hedgehog', rarity: 'rare', element: 'sun',
    quirk: 'Turns itself upside down whenever it needs a little more time.',
    power: { kind: 'coolhead', name: 'Slow Sand', base: 3, text: l => `Gives you ${pn(3, l, 8)} more seconds to block rain and zaps.` } },
  { id: 'gearlion', source: 'native', world: 'clockwork', champion: 'clockwork', name: 'Gearmane Lion', rarity: 'legendary', element: 'sun', cloud: 'fox',
    quirk: 'Its mane of gears ticks while it thinks. It roars exactly on the hour.',
    power: { kind: 'lanterns', name: 'On the Hour', base: 12, text: l => `Every 3rd right answer strikes the hour: ${pn(12, l, 3)} big cheer.` } },
];

/** Their grown-up forms (each kind's own grown-up perk, as battle.ts does for every Glimmer of a kind). */
export const CLOCKWORK_EVOLVED: Record<ClockworkGlimmerId, { name: string; perk: string }> = {
  cuckoochick: { name: 'Cuckoo Songbird', perk: 'Your first two right answers both cuckoo.' },
  cogbeetle: { name: 'Clocktower Beetle', perk: 'Blocks the first two rains or zaps, not just one.' },
  sandhog: { name: 'Sundial Hedgehog', perk: 'Every rain or zap you block also adds 2 cheer.' },
  gearlion: { name: 'Grand Clockwork Lion', perk: 'Your Finale cheers 10 more.' },
};
