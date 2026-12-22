// Tests of the shared rules: reading the work item, validating and reviewing recipes, saving, editing and undo.
// Storage is a Map, so nothing here needs Forge or Jira.
import assert from 'node:assert/strict';
import test from 'node:test';
import { exclusive, campaignFrom, editScene, panelState, reviewVideo, saveVideo, undo } from '../src/shared/campaign.js';
import { SAMPLE, SAMPLE_CUSTOM, normalizeRecipe, reviewRecipe } from '../src/shared/recipe.js';

const sub = (key, summary, done) => ({ key, fields: { summary, status: { name: done ? 'Done' : 'To Do', statusCategory: { key: done ? 'done' : 'new' } } } });
const issue = { id: '1', key: 'MKT-1', fields: { summary: 'Launch Burst', description: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Launch price $1.99 until January 31.' }] }] }, subtasks: [sub('MKT-2', 'Legal approval', false), sub('MKT-3', 'Book media', false)] } };
const setup = () => { const m = new Map(); return { issue, store: { get: async (k) => m.get(k), set: async (k, v) => void m.set(k, v) } }; };

test('reads prices and approvals from the work item', () => {
  const c = campaignFrom(issue);
  assert.deepEqual(c.prices, ['$1.99']);
  assert.deepEqual(c.approvals.map((a) => [a.key, a.done]), [['MKT-2', false]]);
});
test('both sample recipes are valid and pass the review', () => {
  for (const s of [SAMPLE, SAMPLE_CUSTOM]) { const { recipe, errors } = normalizeRecipe(s); assert.deepEqual(errors, []); assert.deepEqual(reviewRecipe(recipe), []); }
});
test('accepts JSON inside a code fence and reports pending approvals', async () => {
  const r = await saveVideo(setup(), '```json\n' + JSON.stringify(SAMPLE) + '\n```');
  assert.equal(r.saved, true); assert.equal(r.looksGood, true); assert.equal(r.pendingApprovals.length, 1);
});
test('flags a price that is not in the work item', async () => {
  const s = structuredClone(SAMPLE); s.scenes[4].texts[0].text = '$0.99';
  const r = await saveVideo(setup(), s); assert.equal(r.looksGood, false); assert.match(r.problemsToFix[0], /does not match/);
});
test('flags web addresses and numbers that are not in the work item', async () => {
  const s = structuredClone(SAMPLE); s.scenes[4].texts = [{ text: 'Shop at burst.com', role: 'cta', place: 'left', at: 0.3 }]; s.scenes[2].texts[0].text = '100% leak-proof';
  const out = (await saveVideo(setup(), s)).problemsToFix.join(' '); assert.match(out, /burst\.com is not in the work item/); assert.match(out, /uses 100/);
});
test('keeps texts clear of the product in vertical and square videos', () => {
  for (const format of ['9:16', '1:1']) for (const s of [SAMPLE, SAMPLE_CUSTOM]) assert.deepEqual(reviewRecipe(normalizeRecipe({ ...s, format }).recipe), []);
});
test('explains invalid values instead of saving them', async () => {
  const ctx = setup(), r = await saveVideo(ctx, { product: 'train', scenes: [{ camera: 'zoom', seconds: 40 }] });
  assert.equal(r.saved, false); assert.equal(r.errors.length, 3); assert.equal((await reviewVideo(ctx)).exists, false);
  assert.equal((await saveVideo(ctx, '{oops')).saved, false);
});
test('flags text over the product and text shown too briefly', () => {
  const s = structuredClone(SAMPLE); s.scenes[1].texts = [{ text: 'Summer has a new sound this year', role: 'headline', place: 'center', at: 3.2 }];
  const out = reviewRecipe(normalizeRecipe(s).recipe).join(' '); assert.match(out, /is over the product/); assert.match(out, /needs/);
});
test('changes one scene, keeps the rest, and can undo', async () => {
  const ctx = setup(); await saveVideo(ctx, SAMPLE);
  assert.equal((await editScene(ctx, 'price', '{"seconds":5}')).saved, true);
  let v = (await panelState(ctx)).video; assert.equal(v.recipe.scenes[4].seconds, 5); assert.equal(v.recipe.scenes[4].texts[0].text, '$1.99'); assert.equal(v.canUndo, true);
  await editScene(ctx, 'video', '{"style":"neon"}'); assert.equal((await panelState(ctx)).video.recipe.style, 'neon');
  await undo(ctx); assert.equal((await panelState(ctx)).video.recipe.style, 'dark_studio');
  assert.match((await editScene(ctx, 'nope', '{}')).errors[0], /does not exist/);
});
test('the host speaks only if the scene is long enough, and never next to other texts', () => {
  const s = { ...structuredClone(SAMPLE), speaker: 'music' }; s.scenes[3].seconds = 2; assert.match(reviewRecipe(normalizeRecipe(s).recipe).join(' '), /the host needs/);
  s.scenes[3].texts = [{ text: 'Hi' }]; assert.match(normalizeRecipe(s).errors[0], /cannot have "texts"/);
});
test('a logo must be an image attached to the work item', async () => {
  const s = structuredClone(SAMPLE); s.brand.logo = 'logo.png'; assert.match((await saveVideo(setup(), s)).problemsToFix[0], /no image called "logo.png"/);
  const ctx = setup(); ctx.issue = structuredClone(issue); ctx.issue.fields.attachment = [{ filename: 'logo.png', mimeType: 'image/png' }]; assert.equal((await saveVideo(ctx, s)).looksGood, true);
});
test('a voice must be a recording attached to the work item', async () => {
  const s = structuredClone(SAMPLE); s.scenes[3].voice = 'host.mp3'; assert.match((await saveVideo(setup(), s)).problemsToFix[0], /no recording called "host.mp3"/);
  const ctx = setup(); ctx.issue = structuredClone(issue); ctx.issue.fields.attachment = [{ filename: 'host.mp3', mimeType: 'audio/mpeg' }]; assert.equal((await saveVideo(ctx, s)).looksGood, true);
});
test('a scene can show an attached image, and the texts do not cover it', async () => {
  const s = structuredClone(SAMPLE); s.scenes[1].image = 'app.png'; assert.match((await saveVideo(setup(), s)).problemsToFix[0], /no image called "app.png"/);
  const ctx = setup(); ctx.issue = structuredClone(issue); ctx.issue.fields.attachment = [{ filename: 'app.png', mimeType: 'image/png' }];
  for (const format of ['16:9', '9:16', '1:1']) assert.deepEqual((await saveVideo(ctx, { ...s, format })).problemsToFix, [], format);
});
test('a field in the wrong place is explained, not lost', async () => {
  const ctx = setup(); await saveVideo(ctx, SAMPLE); const r = await editScene(ctx, 'video', '{"voice":"host.mp3"}');
  assert.match(r.errors[0], /"voice" belongs in a scene/); assert.match(r.errors.at(-1), /Scenes: open, reveal, drop, talk, price/);
});
test('a spoken line replaces the texts of its scene', async () => {
  const ctx = setup(); await saveVideo(ctx, SAMPLE); const r = await editScene(ctx, 'reveal', '{"say":"Meet Burst!","seconds":4}'); assert.equal(r.errors, undefined); assert.equal(r.looksGood, true);
});
test('a video saved by an earlier version of the app still opens', async () => {
  const ctx = setup(); await saveVideo(ctx, SAMPLE); const set = ctx.store.set, get = ctx.store.get; let key; ctx.store.get = async (k) => { key = k; return get(k); }; await panelState(ctx);
  const old = structuredClone(await get(key)); for (const s of old.recipe.scenes) { delete s.image; delete s.voice; } await set(key, old);
  for (const s of (await panelState(ctx)).video.recipe.scenes) assert.equal(s.image, '', s.id);
});
test('nonsense from the agent gets an explanation and never breaks the app', async () => {
  const bad = ['', 'null', '[]', '{}', '{"scenes":[null]}', '{"scenes":{}}', '{"scenes":[{"texts":[null]}]}', '{"scenes":[{"texts":"hi"}]}', '{"brand":"x","scenes":[{}]}', '{"product":"custom","parts":[null],"scenes":[{}]}', '{"scenes":[{"id":"a"},{"id":"a"}]}', '{"scenes":[{"seconds":1e999}]}', 'x'.repeat(200000)];
  for (const raw of bad) { const r = await saveVideo(setup(), raw); assert.equal(r.saved, false, raw.slice(0, 40)); assert.ok(r.errors[0].length > 5); }
  const ctx = setup(); await saveVideo(ctx, SAMPLE); for (const raw of ['null', '[]', '5', '{"texts":[null]}', '{"seconds":-1}']) assert.equal((await editScene(ctx, 'open', raw)).saved, false, raw);
});
test('the largest possible video fits in Forge storage (240 KB per value)', async () => {
  const long = 'W'.repeat(500), point = () => [19.123456789, -19.123456789], part = { shape: 'lathe', profile: Array.from({ length: 60 }, point), at: point(), color: '#FFFFFF', print: long, material: 'glossy' };
  const r = { title: long, product: 'custom', brand: { name: long, tagline: long, logo: long, artwork: long }, parts: Array.from({ length: 40 }, () => part), scenes: Array.from({ length: 8 }, (_, i) => ({ id: `${i}${long}`, seconds: 10, image: long, texts: Array.from({ length: 4 }, () => ({ text: long, role: 'headline' })) })) };
  let size = 0; const ctx = setup(), set = ctx.store.set; ctx.store.set = async (k, v) => { size = JSON.stringify(v).length; return set(k, v); };
  for (let i = 0; i < 2; i++) { const x = await saveVideo(ctx, r); assert.deepEqual(x.errors, undefined); } assert.ok(size < 200000, `${size} bytes`);
});
test('changes sent at the same time take turns and none is lost', async () => {
  const m = new Map(), slow = () => new Promise((r) => setTimeout(r, 5 + Math.random() * 15));
  const store = { get: async (k) => { await slow(); return structuredClone(m.get(k)); }, delete: async (k) => { await slow(); m.delete(k); },
    set: async (k, v, o) => { await slow(); if (o?.keyPolicy === 'FAIL_IF_EXISTS' && m.has(k)) throw new Error('KEY_EXISTS'); m.set(k, structuredClone(v)); } };
  const ctx = { ...setup(), store }; await exclusive(ctx, () => saveVideo(ctx, SAMPLE));
  const ids = SAMPLE.scenes.map((s) => s.id); await Promise.all(ids.map((id) => exclusive(ctx, () => editScene(ctx, id, '{"seconds":5}'))));
  const { video } = await panelState(ctx); assert.deepEqual(video.recipe.scenes.map((s) => s.seconds), ids.map(() => 5)); assert.equal(video.version, 1 + ids.length);
  assert.deepEqual([...m.keys()].filter((k) => k.startsWith('lock:')), []);
  await assert.rejects(exclusive(ctx, async () => { throw new Error('boom'); }), /boom/); assert.equal([...m.keys()].filter((k) => k.startsWith('lock:')).length, 0);
  m.set(`lock:${ctx.issue.id}`, { at: Date.now() - 60000 }); assert.equal(await exclusive(ctx, async () => 'ok'), 'ok');
});
test('an attached image is shown whole, with the text beside it', async () => {
  for (const format of ['16:9', '9:16', '1:1']) for (const camera of ['orbit', 'push_in', 'macro', 'hero', 'top_down']) {
    const { recipe } = normalizeRecipe({ ...SAMPLE, format, scenes: [{ id: 'a', seconds: 4, camera, image: 'x.png', texts: [{ text: 'Premium Design', role: 'headline', place: 'left', at: 0.3 }] }, ...SAMPLE.scenes.slice(1)] });
    assert.notEqual(recipe.scenes[0].camera, 'macro'); assert.deepEqual(reviewRecipe(recipe).filter((x) => x.includes('Scene a')), [], `${format} ${camera}`);
  }
});

test('changing only the format of the sample keeps it a sample', async () => {
  const ctx = setup();
  await saveVideo(ctx, SAMPLE, true);
  const wide = await editScene(ctx, 'video', JSON.stringify({ format: '9:16' }));
  assert.equal(wide.saved, true);
  assert.equal((await panelState(ctx)).video.sample, true);
  await editScene(ctx, 'video', JSON.stringify({ style: 'neon' }));
  assert.equal((await panelState(ctx)).video.sample, false);
});

test('an approval closed as rejected does not count as approved', () => {
  const refused = { key: 'MKT-9', fields: { summary: 'Legal approval of claims', status: { name: 'Rejected', statusCategory: { key: 'done' } } } };
  const c = campaignFrom({ ...issue, fields: { ...issue.fields, subtasks: [refused] } });
  assert.equal(c.approvals[0].done, false);
  assert.match(c.pending[0], /Rejected/);
});

test('refusals in other words and languages are not approvals', () => {
  for (const name of ['Not approved', 'Withdrawn', "Won't do", 'Rechazado', 'Rejeitado']) {
    const sub = { key: 'MKT-9', fields: { summary: 'Legal approval of claims', status: { name, statusCategory: { key: 'done' } } } };
    assert.equal(campaignFrom({ ...issue, fields: { ...issue.fields, subtasks: [sub] } }).approvals[0].done, false, name);
  }
  const ok = { key: 'MKT-9', fields: { summary: 'Legal approval of claims', status: { name: 'Complete', statusCategory: { key: 'done' } } } };
  assert.equal(campaignFrom({ ...issue, fields: { ...issue.fields, subtasks: [ok] } }).approvals[0].done, true);
});
