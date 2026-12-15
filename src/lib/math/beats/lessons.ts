// The Learn episodes rebuilt as beat lessons. Everything else plays in the classic episode (ui/Episode.svelte picks).
import type { BeatLesson, World } from './types';
import { CRATE_LESSON } from './crateLesson';
import { COUNT_LESSON } from './countLesson';
import { SHARE_LESSON } from './shareLesson';
import { EQUATION_LESSON } from './equationLesson';
import { TEN_LESSON } from './tenLesson';
import { TEEN_LESSON } from './teenLesson';
import { SORT_LESSON } from './sortLesson';
import { COUNTON_LESSON } from './countonLesson';
import { TWIN_LESSON } from './twinLesson';
import { NINE_LESSON } from './nineLesson';
import { BRIDGE_LESSON } from './bridgeLesson';
import { BARS_LESSON } from './barsLesson';
import { BACK_LESSON } from './backLesson';
import { DBACK_LESSON } from './dbackLesson';
import { FROMTEN_LESSON } from './fromtenLesson';
import { THINK_LESSON } from './thinkLesson';
import { LEVEL_LESSON } from './levelLesson';
import { HALVES_LESSON } from './halvesLesson';
import { CLOCK_LESSON } from './clockLesson';
import { TWOS_LESSON } from './twosLesson';

export const BEAT_LESSONS: BeatLesson<World>[] = [CRATE_LESSON, COUNT_LESSON, SHARE_LESSON, EQUATION_LESSON, TEN_LESSON, TEEN_LESSON, SORT_LESSON, COUNTON_LESSON, TWIN_LESSON, NINE_LESSON, BRIDGE_LESSON, BARS_LESSON, BACK_LESSON, DBACK_LESSON, FROMTEN_LESSON, THINK_LESSON, LEVEL_LESSON, HALVES_LESSON, CLOCK_LESSON, TWOS_LESSON].map(l => l as unknown as BeatLesson<World>);
export const BEAT_LESSON: Record<string, BeatLesson<World>> = Object.fromEntries(BEAT_LESSONS.map(l => [l.id, l]));
