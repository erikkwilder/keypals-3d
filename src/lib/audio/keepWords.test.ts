// The counting lesson's count words ("one", "two"...) are said by its world, not as lesson lines, so they were
// left out of the clips a lesson keeps on this computer (keep.ts): with the connection gone the narrator spoke
// and the counting fell silent. The counting kit now lists them, and the lesson player keeps them too.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COUNT_WORDS, NEW_VOICE, OLD_COUNT_WORDS, countWordFor } from '../content/voice';

const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');

describe("a lesson's count words are kept with it", () => {
  it('the counting kit lists every count word it can say', () => {
    expect(src('../three/countKit.ts')).toMatch(/readonly words = COUNT_WORDS\.map\(l => l\.id\)/);
    expect(COUNT_WORDS.map(l => l.id)).toEqual(Array.from({ length: 20 }, (_, i) => `n.${i + 1}`));
  });
  it("the lesson player keeps its world's words once the world is made, and lets them go at the end", () => {
    const ep = src('../math/beats/BeatEpisode.svelte');
    expect(ep).toMatch(/const wd = await L\.world\(s\);\n\s*\/\/[^\n]*\n\s*letGoWords = keepWords\(\(wd\.words \?\? \[\]\)\.map\(heard\)\);/);
    expect(ep).toContain('letGo(); letGoWords();');
  });
  it('a lesson not yet told in the new voice hears, and keeps, the earlier voice\'s count words', () => {
    // (the narrator is recorded again a lesson at a time, and a child must never hear one narrator tell a lesson
    // and another count in it)
    const ep = src('../math/beats/BeatEpisode.svelte');
    expect(ep).toContain('const heard = (id: string) => countWordFor(L.voice ?? L.id, id);');
    expect(ep).toContain('void say(heard(id), { caption: false });');
    // (the six older lessons are told again in the new voice, so they count in it too)
    for (const key of ['count', 'share', 'crate', 'eq', 'ten', 'teen']) {
      expect(NEW_VOICE.has(key), key).toBe(true);
      expect(countWordFor(key, 'n.7')).toBe('n.7');
      expect(countWordFor(key, 'n.20')).toBe('n.20');
    }
    for (const key of NEW_VOICE) expect(countWordFor(key, 'n.7')).toBe('n.7');
    // a lesson outside the set hears the earlier voice's count words
    expect(countWordFor('older', 'n.7')).toBe('nb.7');
    expect(countWordFor('older', 'n.20')).toBe('nb.20');
    // only count words change: a short line a world says by its own id is left alone
    expect(countWordFor('older', 'ep.sort.slip.twice')).toBe('ep.sort.slip.twice');
    expect(OLD_COUNT_WORDS.map(l => l.id)).toEqual(Array.from({ length: 20 }, (_, i) => `nb.${i + 1}`));
    expect(OLD_COUNT_WORDS.map(l => l.said)).toEqual(COUNT_WORDS.map(l => l.said));
  });
  it('nothing is fetched with the voice off, or with no words', () => {
    const v = src('./voice.svelte.ts');
    expect(v).toMatch(/export function keepWords\(ids: readonly string\[\]\): \(\) => void \{\n\s*if \(game\.settings\.voice === false \|\| !ids\.length\) return \(\) => \{\};/);
  });
});
