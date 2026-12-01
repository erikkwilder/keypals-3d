// Eleven v4 for the voice lines (scripts/voice/eleven.mjs): the emotion tags a spoken form may carry are
// directions for Eleven v4 only, so every other voice and every word check gets the words without them, and
// the request carries the tagged words, the model and the two settings v4 takes. No network here.
import { describe, expect, it } from 'vitest';
import { wordsOf, tagsOf, elevenRequest, elevenCost, elevenSpeak } from '../../../scripts/voice/eleven.mjs';
import { ALL_LINES } from './voice';

describe('emotion tags', () => {
  it('leaves a line without tags exactly as it is', () => {
    // (the only lines with tags so far are Sort and Count's, written for the new narrator and not recorded yet:
    // a tag in any other line would make its recorded clip stale)
    const tagged = ALL_LINES.filter(l => (l.said ?? l.text).includes('['));
    expect(tagged.filter(l => !l.id.startsWith('ep.sort.')).map(l => l.id)).toEqual([]);
    for (const l of ALL_LINES) { const s = l.said ?? l.text; if (!tagged.includes(l)) expect(wordsOf(s), l.id).toBe(s); }
    // a line with tags loses only its tags, and the words shown never carry one
    for (const l of tagged) { expect(wordsOf(l.said ?? ''), l.id).not.toMatch(/[[\]]/); expect(l.text, l.id).not.toMatch(/[[\]]/); }
  });
  it('takes the tags out and keeps every word and stop', () => {
    expect(wordsOf('[warmly] Look at the crate.')).toBe('Look at the crate.');
    expect(wordsOf('You did it! [gently, encouraging] Now try the next one.')).toBe('You did it! Now try the next one.');
    expect(wordsOf('One more [softly], then rest.')).toBe('One more, then rest.');
    expect(wordsOf('  [happy]   Hello  ')).toBe('Hello');
    expect(tagsOf('[warmly] Look. [gently, encouraging] Go.')).toEqual(['warmly', 'gently, encouraging']);
  });
  it('no line shows a tag on screen', () => {
    for (const l of ALL_LINES) expect(/\[[^\]]*\]/.test(l.text), l.id).toBe(false);
  });
});

describe('the Eleven v4 request', () => {
  const cfg = { voice_id: 'JBFqnCBsd6RMkjVDRZzb', model: 'eleven_v4', stability: 0.45, similarity_boost: 0.8, speed: 0.9, style: 0.3 };
  it('sends the tagged words, the model, English, the two settings and the seed', () => {
    const r = elevenRequest(cfg, '[warmly] Look at the crate. ', 1234);
    expect(r.url).toBe('https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb?output_format=mp3_44100_128');
    expect(r.body).toEqual({
      text: '[warmly] Look at the crate.', model_id: 'eleven_v4', language_code: 'en',
      voice_settings: { stability: 0.45, similarity_boost: 0.8 }, seed: 1234,
    });
  });
  it('defaults to eleven_v4 and its usual settings, and needs a voice', () => {
    expect(elevenRequest({ voice_id: 'x' }, 'Hi.').body).toEqual({ text: 'Hi.', model_id: 'eleven_v4', language_code: 'en', voice_settings: { stability: 0.5, similarity_boost: 0.75 } });
    expect(() => elevenRequest({}, 'Hi.')).toThrow(/voice_id/);
  });
  it('counts the tags in what a line costs', () => {
    expect(elevenCost(cfg, '[warmly] Hi.')).toEqual({ chars: 12, credits: 12 });
    expect(elevenCost({ ...cfg, model: 'eleven_v4_turbo' }, '[warmly] Hi.').credits).toBe(6);
  });
  it('waits and tries again on 429 and 5xx, and stops on other errors', async () => {
    const calls: number[] = [];
    const reply = (status: number) => ({ ok: status === 200, status, headers: new Headers({ 'character-cost': '3' }),
      arrayBuffer: async () => new Uint8Array([1, 2]).buffer, text: async () => 'no' });
    const seq = [429, 503, 200];
    const fetchImpl = async (_u: string, init: { body: string; headers: Record<string, string> }) => {
      calls.push(seq[calls.length]);
      expect(JSON.parse(init.body).text).toBe('Hi.');
      expect(init.headers['xi-api-key']).toBe('k');
      return reply(seq[calls.length - 1]);
    };
    const out = await elevenSpeak('k', elevenRequest(cfg, 'Hi.'), { fetchImpl: fetchImpl as unknown as typeof fetch, waitMs: 1 });
    expect(calls).toEqual([429, 503, 200]);
    expect(out.cost).toBe(3);
    expect([...out.buf]).toEqual([1, 2]);
    await expect(elevenSpeak('k', elevenRequest(cfg, 'Hi.'), { fetchImpl: (async () => reply(401)) as unknown as typeof fetch, waitMs: 1 })).rejects.toThrow(/401/);
  });
});
