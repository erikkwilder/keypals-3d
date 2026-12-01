// ElevenLabs v4 for the voice lines, and the one rule every voice tool shares about emotion tags.
//
// A line's `said` form may carry Eleven v4 emotion tags in square brackets, placed before the words they
// colour: "[warmly] Look at the crate. [gently, encouraging] You can do it." Eleven v4 reads them as
// directions and does not say them. Every other voice (the local model, the older ElevenLabs model) would
// say them, so they speak `wordsOf(said)`, and every check that compares or counts words (check.mjs's
// Whisper compare, the voice tests, cap_check) does the same. The words on screen (`text`) never carry tags.
//
// A voice is made with Eleven v4 when its entry in voices.json has an `eleven` block and `"engine":
// "eleven"` (see README.md). Eleven v4 takes stability and similarity only: no speed, no style, no SSML
// break tags.

/** The spoken words without any [tag]: what a voice that does not read tags must speak. */
export function wordsOf(s) {
  if (!s.includes('[')) return s; // the lines without tags stay exactly as they were
  return s.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim();
}

/** The tags in a spoken form, in order (for the report and the tests). */
export const tagsOf = (s) => [...s.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1].trim());

export const ELEVEN_MODEL = 'eleven_v4';
export const ELEVEN_FORMAT = 'mp3_44100_128';
/** credits per character on this account (Creator plan, read 2026-11-30); used for the estimate only */
export const CREDITS_PER_CHAR = { eleven_v4: 1, eleven_v4_turbo: 0.5 };
const SETTINGS = ['stability', 'similarity_boost'];

/**
 * The request for one line: `cfg` is the voice's `eleven` block from voices.json ({ voice_id, model,
 * stability, similarity_boost }), `said` the line's spoken form, tags included. Only the two settings v4
 * takes are sent, whatever else the block holds.
 */
export function elevenRequest(cfg, said, seed) {
  if (!cfg?.voice_id) throw new Error('eleven: the voice has no voice_id');
  const settings = { stability: 0.5, similarity_boost: 0.75 };
  for (const k of SETTINGS) if (cfg[k] != null) settings[k] = cfg[k];
  const body = { text: said.trim(), model_id: cfg.model || ELEVEN_MODEL, language_code: 'en', voice_settings: settings };
  if (seed != null) body.seed = seed;
  return { url: `https://api.elevenlabs.io/v1/text-to-speech/${cfg.voice_id}?output_format=${ELEVEN_FORMAT}`, body };
}

/** Characters a line spends (tags count: they are sent) and the credits that is on this model. */
export function elevenCost(cfg, said) {
  const chars = said.trim().length;
  return { chars, credits: chars * (CREDITS_PER_CHAR[cfg?.model || ELEVEN_MODEL] ?? 1) };
}

/** POST the request, retrying 429 and 5xx with a growing wait. `fetchImpl` is for the tests. */
export async function elevenSpeak(key, req, { fetchImpl = fetch, tries = 6, waitMs = 2000 } = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetchImpl(req.url, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify(req.body),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { buf, cost: Number(res.headers.get('character-cost') || 0) };
    }
    const text = await res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < tries) {
      await new Promise((r) => setTimeout(r, waitMs * 2 ** (attempt - 1)));
      continue;
    }
    throw new Error(`ElevenLabs ${res.status}: ${text.slice(0, 300)}`);
  }
}
