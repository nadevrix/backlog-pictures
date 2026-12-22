// Local stand-in for @forge/bridge: same functions, a sample work item and memory storage.
import { editScene, panelState, saveVideo, undo } from '../../../../src/shared/campaign.js';
import { SAMPLE, SAMPLE_CUSTOM } from '../../../../src/shared/recipe.js';

const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const task = (key, summary, done) => ({ key, fields: { summary, status: { name: done ? 'Done' : 'In progress', statusCategory: { key: done ? 'done' : 'indeterminate' } } } });
const issue = { id: '10001', key: 'MKT-12', fields: { summary: 'Launch Burst sparkling lemon', status: { name: 'In progress' }, duedate: '2027-01-15',
  description: { type: 'doc', content: [p('Launch price $1.99 until January 31. Real lemon, zero sugar.'), p('Brand colors #FFD21F and #0A7F45.')] },
  subtasks: [task('MKT-13', 'Legal approval of claims', new URLSearchParams(location.search).has('approved')), task('MKT-14', 'Brand review', true), task('MKT-15', 'Book media', false)] } };
const memory = new Map(), store = { get: async (k) => structuredClone(memory.get(k)), set: async (k, v) => void memory.set(k, structuredClone(v)) };
const ctx = { store, issue };
const files = {};
const calls = { state: () => panelState(ctx), sample: () => saveVideo(ctx, SAMPLE, true), undo: () => undo(ctx), file: ({ name }) => files[name] || { error: `There is no image or recording called ${name} on this work item.` }, format: (p) => editScene(ctx, 'video', JSON.stringify({ format: p.format })) };
export const invoke = (name, payload) => calls[name](payload);
export const rovo = { open: async (o) => { window.lastRovo = o; } };
export const view = { theme: { enable: async () => {} }, getContext: async () => ({}) };
const attach = (filename, mimeType, data) => { files[filename] = { type: mimeType, data }; issue.fields.attachment = [...(issue.fields.attachment || []), { filename, mimeType }]; };
// For trying recipes by hand from the browser console, for example sim.save(sim.SAMPLE_CUSTOM).
window.sim = { ctx, attach, SAMPLE, SAMPLE_CUSTOM, save: (r) => saveVideo(ctx, r), edit: (s, c) => editScene(ctx, s, JSON.stringify(c)) };
