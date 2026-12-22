// Tests of the voice of the host: trimming a recording, fitting the scene to it, and real speech from tiny-voca,
// which runs in Node as it does in the browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lineFor, readRecording, withRecordings } from '../static/app/src/engine/host.js';
import { openVoice, speak } from '../static/app/src/engine/voice.js';
import { normalizeRecipe, reviewRecipe, SAMPLE } from '../src/shared/recipe.js';

// 1 s of silence, 6 s of tone, 1 s of silence.
const rate = 8000, data = Float32Array.from({ length: rate * 8 }, (_, i) => (i > rate && i < rate * 7 ? 0.2 * Math.sin(i / 3) : 0));
const rec = readRecording({ sampleRate: rate, getChannelData: () => data });

test('silence around a recording is removed', () => { assert.ok(Math.abs(rec.length - 6) < 0.15); assert.ok(Math.abs(rec.from - 1) < 0.1); });
test('the scene grows to fit the recording and the mouth follows it', () => {
  const r = normalizeRecipe({ ...SAMPLE, scenes: SAMPLE.scenes.map((s) => (s.say ? { ...s, voice: 'a.mp3' } : s)) }).recipe, s = withRecordings(r, { 'a.mp3': rec }).scenes[3], line = lineFor(s);
  assert.ok(s.seconds >= 6.85 && s.seconds <= 7.5); assert.ok(line.level(3) > 0.4); assert.equal(line.level(0.2), 0); assert.equal(line.level(7.2), 0); assert.ok(line.syllables.at(-1).t < line.end);
});
test('the app speaks the line of the host with both voices, and the scene fits it', async () => {
  const voice = await openVoice(new Uint8Array(readFileSync(new URL('../static/app/src/voice/tiny-voca.gguf', import.meta.url))).buffer);
  for (const speaker of ['female', 'male']) {
    const { recipe } = normalizeRecipe({ ...SAMPLE, speaker }), line = recipe.scenes.find((s) => s.say).say, { samples, sampleRate } = await speak(voice, line, speaker);
    const spoken = readRecording({ sampleRate, getChannelData: () => samples }), s = withRecordings(recipe, {}, { [line]: spoken }).scenes.find((x) => x.say);
    assert.ok(spoken.length > 1.5 && spoken.length < 8, `${spoken.length}`); assert.ok(samples.every((x) => Math.abs(x) <= 1)); assert.ok(s.seconds >= spoken.length + 0.8); const line2 = lineFor(s), mouth = Array.from({ length: 50 }, (_, i) => line2.level(line2.lead + (i / 50) * spoken.length));
    assert.ok(mouth.filter((x) => x > 0.1).length > 25, 'the mouth moves while it speaks'); assert.equal(line2.level(line2.end + 0.2), 0);
  }
});
test('a line the voice cannot speak is reported', () => {
  const say = (text, speaker) => reviewRecipe(normalizeRecipe({ ...SAMPLE, speaker, scenes: SAMPLE.scenes.map((s) => (s.say ? { ...s, say: text, seconds: 8 } : s)) }).recipe).filter((x) => x.includes('only speaks English'));
  assert.equal(say('¡No gotea, solo café!', 'female').length, 1); assert.equal(say('¡No gotea, solo café!', 'music').length, 0); assert.equal(say('No spills — just hot coffee!', 'male').length, 0);
});
