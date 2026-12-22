// The spoken voice of the host. tiny-voca (see src/voice) turns the line that Rovo wrote into English speech, here in
// the browser: the text never leaves the panel.
import { readGGUF, TinyVoca } from '../voice/tiny-voca.js';
import { fromGGUF } from '../voice/dizione/engine.js';
import { limited, utterancesOf } from '../voice/text.js';

export const SPEAKERS = { female: 'F2', male: 'M2' };

export async function openVoice(data) { const file = readGGUF(data); return { model: new TinyVoca(file), phonemizer: await fromGGUF(file) }; }

// Speaks sentence by sentence and lets the page breathe between them.
export async function speak({ model, phonemizer }, text, speaker) {
  const parts = [];
  for (const [seed, { ids, stress }] of utterancesOf(text, phonemizer, model.config.max_tokens - 12).entries()) {
    await new Promise((r) => setTimeout(r)); parts.push(model.synthesize(ids, stress, { voice: SPEAKERS[speaker], seed }).audio);
  }
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return { samples: limited(out), sampleRate: model.config.sample_rate };
}
