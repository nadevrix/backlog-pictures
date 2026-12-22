// Tests of the music score: scene cuts must land on bar starts and the last scene gets its closing chord.
// Only the timing is tested; rendering the audio needs a browser.
import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreFor } from '../static/app/src/engine/sound.js';
import { SAMPLE, normalizeRecipe } from '../src/shared/recipe.js';

const cuts = { ...SAMPLE, scenes: [3.5, 3, 3.5, 3.5].map((seconds, i) => ({ ...SAMPLE.scenes[i], seconds })) };
test('every cut is a downbeat and the tempo stays steady', () => {
  for (const music of ['pulse', 'warm', 'drive']) for (const r of [SAMPLE, cuts]) {
    const s = scoreFor(normalizeRecipe({ ...r, music }).recipe);
    for (const t of s.starts) assert.ok(s.bars.some((b) => Math.abs(b.t - t) < 0.001), `${music}: no bar starts at ${t} s`);
    for (const b of s.bars) assert.ok(Math.abs(b.beat / s.beat - 1) < 0.09, `${music}: the beat changes ${((b.beat / s.beat - 1) * 100).toFixed(1)}%`);
  }
});
test('the last scene has its own closing chord until the end', () => {
  const s = scoreFor(normalizeRecipe(SAMPLE).recipe); assert.equal(s.at(s.last).final, true); assert.equal(s.bars.at(-1).end, s.total);
  for (let i = 1; i < s.bars.length; i++) assert.ok(Math.abs(s.bars[i].t - s.bars[i - 1].end) < 0.06);
});
