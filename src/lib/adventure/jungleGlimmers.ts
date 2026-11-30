// Juice Jungle's own Glimmers: three natives and a Champion, in the 100-Glimmer ladder's shape (ladder.ts):
// source 'native', world 'jungle', the Mango Jaguar the island's Champion. All four have their 3D models (the last
// came on 2026-11-29). A child earns the natives from the world's win goals (10, 40 and 120 battles won
// there) and the Mango Jaguar from its Champion stop (state.ts championOf, which the battle, the stop's card and
// the Glimmer Book all read). They are the island's wild Glimmers too (state.ts ownWild), but
// cheering one up in a battle doesn't give it: the win goals do, or they would mean nothing (islands.test.ts).
// They are not put in state.ts ISLANDS `natives`, which is the borrowed ones.
// Their paintings, faces and outlines are in public/game/glimmers (made with scripts/glimmers/concepts-finish.py from
// the concepts in keypals-round9/RAT/glimmers); `look` is what the model is made from.
import type { GlimmerDef } from './glimmers';

export type JungleGlimmerId = 'smoothiesloth' | 'pineapplepine' | 'coconutcrab' | 'mangojaguar';

/** powerNum from glimmers.ts (copied so this file needs nothing from it at run time) */
const pn = (base: number, lvl: number, every = 4) => base + Math.floor((Math.max(1, lvl) - 1) / every);

export const JUNGLE_GLIMMERS: (GlimmerDef & { id: JungleGlimmerId; look: string })[] = [
  { id: 'smoothiesloth', source: 'native', world: 'jungle', name: 'Smoothie Sloth', rarity: 'common', element: 'leaf',
    quirk: 'Drinks its smoothie upside down, so it takes the long way down.',
    look: 'A soft mint-green baby sloth with leafy tufts on its head, hugging a little cup of pink smoothie with a straw, one arm hanging from a vine.',
    power: { kind: 'nibble', name: 'Slow Sip', text: l => `Gives you ${pn(1, l, 6)} energy back after each answer.` } },
  { id: 'pineapplepine', source: 'native', world: 'jungle', name: 'Pineapple Porcupine', rarity: 'uncommon', element: 'sun',
    quirk: 'Its spikes are leaves. Its leaves are spikes. Nobody is sure.',
    look: 'A round golden baby porcupine whose back is pineapple skin with soft quills, a crown of green pineapple leaves, a cheeky grin.',
    power: { kind: 'opener', name: 'Prickly Start', base: 6, text: l => `Your first right answer pops ${pn(6, l)} extra cheer.` } },
  { id: 'coconutcrab', source: 'native', world: 'jungle', name: 'Coconut Crab', rarity: 'rare', element: 'tide',
    quirk: 'Sips coconut water through a tiny straw, very politely.',
    look: 'A small friendly turquoise crab wearing half a coconut as its shell, sipping through a striped straw in a pool under a juice waterfall.',
    power: { kind: 'shell', name: 'Coconut Shell', base: 2, text: () => 'Blocks the first two rains or zaps in every battle for you.' } },
  { id: 'mangojaguar', source: 'native', world: 'jungle', champion: 'jungle', name: 'Mango Jaguar', rarity: 'legendary', element: 'sun', cloud: 'fox',
    quirk: 'Its spots are little mango slices. They smell amazing.',
    look: 'A young golden-orange jaguar cub with mango-slice spots and a glowing leaf-and-mango crown, a soft sunny aura with sparkles.',
    power: { kind: 'lanterns', name: 'Three Slices', base: 10, text: l => `Every 3rd right answer adds ${pn(10, l, 3)} big cheer.` } },
];

/** Their grown-up forms (level 5): each kind's own grown-up perk. */
export const JUNGLE_EVOLVED: Record<JungleGlimmerId, { name: string; perk: string }> = {
  smoothiesloth: { name: 'Tropical Sloth', perk: 'Strong ⚡ cards give you 2 more energy back.' },
  pineapplepine: { name: 'Pineapple King Porcupine', perk: 'Your first two right answers both pop.' },
  coconutcrab: { name: 'Palm Island Crab', perk: 'Each rain or zap it blocks gives you 2 energy back.' },
  mangojaguar: { name: 'Golden Mango Jaguar', perk: 'Your Finale cheers 10 more.' },
};
