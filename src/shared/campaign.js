// Turns a Jira work item into campaign facts, and stores the video recipe for it.
// Jira access and storage are passed in, so the same code runs in Forge and in the local simulator.
import { CATALOG, SAMPLE, normalizeRecipe, reviewRecipe } from './recipe.js';

// A subtask or linked work item counts as an approval when its summary matches ("aprob" covers Spanish and Portuguese).
const APPROVAL = /approv|sign[- ]?off|legal|compliance|brand review|aprob/i;
// Prices as written in the brief: a currency symbol or code before the amount, or a code after it.
// A closed approval is not always a yes: Jira also puts Rejected, Declined or Won't do in its "done" category.
const REFUSED = /reject|declin|denied|cancel|won.?t|fail|withdraw|not approved|rechaz|deneg|no aprob|rejeit|recus|abgelehnt|refus/i;
const MONEY = /(?:[$€£¥]|\b(?:USD|EUR|GBP|Bs\.?)\s?)\s?\d+(?:[.,]\d+)*|\b\d+(?:[.,]\d+)*\s?(?:USD|EUR|GBP|€)/gi;

// Jira descriptions arrive as Atlassian Document Format. Only the text is needed, with a line break after each block.
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  const inner = (node.content || []).map(adfToText).join('');
  return ['paragraph', 'heading', 'listItem', 'tableRow'].includes(node.type) ? `${inner}\n` : inner;
}

export function campaignFrom(issue) {
  const f = issue.fields, text = adfToText(f.description).replace(/\n{2,}/g, '\n').trim();
  const related = [
    ...(f.subtasks || []),
    ...(f.issuelinks || []).map((l) => l.inwardIssue || l.outwardIssue).filter(Boolean),
  ];
  const approvals = related.filter((r) => APPROVAL.test(r.fields.summary)).map((r) => ({
    key: r.key, summary: r.fields.summary, status: r.fields.status?.name || 'Unknown', done: r.fields.status?.statusCategory?.key === 'done' && !REFUSED.test(r.fields.status?.name || ''),
  }));
  const images = (f.attachment || []).filter((a) => /^image\/(png|jpe?g|webp)$/.test(a.mimeType)).map((a) => a.filename).slice(-30);
  const recordings = (f.attachment || []).filter((a) => /^audio\//.test(a.mimeType)).map((a) => a.filename).slice(-30);
  const prices = [...new Set(`${f.summary}\n${text}`.match(MONEY) || [])].map((p) => p.trim());
  return { key: issue.key, summary: f.summary, status: f.status?.name, dueDate: f.duedate || null, brief: text.slice(0, 6000), prices, images, recordings, approvals, pending: approvals.filter((a) => !a.done).map((a) => `${a.summary} (${a.key}, ${a.status})`) };
}

// Agents often wrap JSON in a Markdown code fence, so it is removed before parsing.
const parse = (raw) => (typeof raw === 'string' ? raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '') : raw);
const facts = (campaign) => ({ price: campaign.prices.join(' ') || null });
const slot = (issue) => `video:${issue.id}`;
// Videos saved by an earlier version of the app may lack newer fields. Reading them fills in the defaults.
const upgrade = (recipe) => (recipe && normalizeRecipe(recipe).recipe) || recipe;
async function load(store, issue) { const v = await store.get(slot(issue)); return v && { ...v, recipe: upgrade(v.recipe), previous: upgrade(v.previous) }; }

// Numbers and web addresses in the video must be written in the work item.
const NUMBER = /\d+(?:[.,]\d+)*/g, WEB = /\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|app|co|shop|store|dev)\b/gi;
function unsupported(recipe, campaign) {
  const source = `${campaign.summary}\n${campaign.brief}\n${campaign.dueDate || ''}`.toLowerCase();
  const numbers = new Set(source.match(NUMBER) || []), out = [];
  for (const s of recipe.scenes) for (const t of [...s.texts, ...(s.say ? [{ text: s.say, role: 'caption' }] : [])]) {
    const web = (t.text.match(WEB) || []).filter((x) => !source.includes(x.toLowerCase()));
    if (web.length) out.push(`Scene ${s.id}: ${web.join(', ')} is not in the work item. Remove it or ask the user for the real address.`);
    const wrong = t.role === 'price' ? [] : (t.text.match(NUMBER) || []).filter((n) => !numbers.has(n));
    if (wrong.length) out.push(`Scene ${s.id}: "${t.text}" uses ${wrong.join(', ')}, which is not in the work item. Use only facts from the brief.`);
  }
  for (const k of ['logo', 'artwork']) if (recipe.brand[k] && !campaign.images.includes(recipe.brand[k])) out.push(`brand.${k}: there is no image called "${recipe.brand[k]}" attached to the work item. Attached images: ${campaign.images.join(', ') || 'none'}.`);
  for (const s of recipe.scenes) if (s.image && !campaign.images.includes(s.image)) out.push(`Scene ${s.id}: there is no image called "${s.image}" attached to the work item. Attached images: ${campaign.images.join(', ') || 'none'}.`);
  for (const s of recipe.scenes) if (s.voice && !campaign.recordings.includes(s.voice)) out.push(`Scene ${s.id}: there is no recording called "${s.voice}" attached to the work item. Attached recordings: ${campaign.recordings.join(', ') || 'none'}.`);
  return out;
}

// The agent cannot see the video, so every write answers with a written review of the result.
function report(recipe, campaign, sample = false) {
  if (sample) return { looksGood: true, problemsToFix: reviewRecipe(recipe), pendingApprovals: campaign.pending };
  const issues = [...reviewRecipe(recipe, facts(campaign)), ...unsupported(recipe, campaign)];
  const priced = recipe.scenes.some((s) => s.texts.some((t) => t.role === 'price'));
  if (priced && !campaign.prices.length) issues.push('The video shows a price but the work item does not contain one. Ask the user to add it to the description.');
  return { looksGood: issues.length === 0, problemsToFix: issues, pendingApprovals: campaign.pending };
}

// Rovo can send several changes at once. Each one reads the video, changes it and saves it, so they take turns:
// the lock can only be created by one of them (FAIL_IF_EXISTS) and the others wait until it is deleted.
const WAIT = 8000, STALE = 20000, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function exclusive({ store, issue }, run) {
  const key = `lock:${issue.id}`, start = Date.now();
  for (;;) {
    try { await store.set(key, { at: Date.now() }, { keyPolicy: 'FAIL_IF_EXISTS' }); break; } catch (e) {
      const held = await store.get(key);
      if (Date.now() - start > WAIT) throw held ? new Error('Another change to this video is still being saved. Try again in a few seconds.') : e;
      // Left behind by a change that was cut off before it finished.
      if (held && Date.now() - held.at > STALE) await store.delete(key); else await sleep(120 + Math.random() * 180);
    }
  }
  try { return await run(); } finally { await store.delete(key).catch(() => {}); }
}

export async function saveVideo({ store, issue }, raw, sample = false) {
  const campaign = campaignFrom(issue), { recipe, errors } = normalizeRecipe(parse(raw));
  if (errors.length) return { saved: false, errors, hint: 'Fix these errors and send the full recipe again.' };
  const previous = await load(store, issue);
  const record = { recipe, version: (previous?.version || 0) + 1, updatedAt: new Date().toISOString(), sample, previous: previous?.recipe || null };
  await store.set(slot(issue), record);
  return { saved: true, version: record.version, seconds: recipe.scenes.reduce((a, s) => a + s.seconds, 0), ...report(recipe, campaign, sample), next: `Tell the user to open the Backlog Pictures panel on ${issue.key} to watch it.` };
}

export async function editScene(ctx, sceneId, raw) {
  const current = await load(ctx.store, ctx.issue);
  if (!current) return { saved: false, errors: ['There is no video on this work item yet. Create one first.'] };
  let change; try { change = JSON.parse(parse(raw)); if (!change || typeof change !== 'object' || Array.isArray(change)) throw new Error('it must be an object.'); } catch (e) { return { saved: false, errors: [`The change is not valid JSON: ${e.message}`] }; }
  const recipe = structuredClone(current.recipe);
  if (sceneId === 'video') Object.assign(recipe, change, { brand: { ...recipe.brand, ...change.brand }, scenes: change.scenes || recipe.scenes });
  else {
    const i = recipe.scenes.findIndex((s) => s.id === sceneId);
    if (i < 0) return { saved: false, errors: [`Scene "${sceneId}" does not exist. Scenes: ${recipe.scenes.map((s) => s.id).join(', ')}.`] };
    recipe.scenes[i] = { ...recipe.scenes[i], ...change, id: sceneId };
    // A scene has either texts or a spoken line, so the new one replaces the other.
    if (change.say && !change.texts) recipe.scenes[i].texts = []; else if (change.texts?.length && !change.say) Object.assign(recipe.scenes[i], { say: '', voice: '' });
  }
  // Changing only the format of the sample keeps it a sample, so its example texts are not checked against this work item.
  const stillSample = !!current.sample && sceneId === 'video' && Object.keys(change).every((k) => k === 'format');
  const result = await saveVideo(ctx, recipe, stillSample);
  if (result.errors?.length) result.errors.push(`Nothing was changed. Scenes: ${recipe.scenes.map((s) => s.id).join(', ')}. Use the scene id for camera, motion, texts, say, voice and image.`);
  return result;
}

export async function reviewVideo({ store, issue }) {
  const current = await load(store, issue);
  if (!current) return { exists: false };
  return { exists: true, version: current.version, recipe: current.recipe, ...report(current.recipe, campaignFrom(issue), current.sample) };
}

// One step back: each record keeps only the recipe that it replaced.
export async function undo({ store, issue }) {
  const current = await load(store, issue);
  if (!current?.previous) return { undone: false };
  await store.set(slot(issue), { ...current, recipe: current.previous, previous: null, sample: false, version: current.version + 1, updatedAt: new Date().toISOString() });
  return { undone: true };
}

export async function panelState({ store, issue }) {
  const current = await load(store, issue), campaign = campaignFrom(issue);
  return { campaign, video: current ? { recipe: current.recipe, version: current.version, updatedAt: current.updatedAt, sample: !!current.sample, canUndo: !!current.previous } : null, review: current ? report(current.recipe, campaign, current.sample) : null };
}

export const catalog = () => ({ ...CATALOG, limits: 'Up to 8 scenes of 1 to 10 s, 4 texts per scene, 40 parts. Total 6 to 20 s works best.', example: SAMPLE });
