// Forge backend: the five actions of the Rovo agent and the resolver of the Jira issue panel.
// Both go through the same steps: read the work item as the current user, check edit permission for writes, then run
// the shared code in ./shared with Forge storage.
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { campaignFrom, catalog, editScene, exclusive, panelState, reviewVideo, saveVideo, undo } from './shared/campaign.js';
import { SAMPLE } from './shared/recipe.js';

const FIELDS = 'summary,description,status,duedate,subtasks,issuelinks,attachment';

// Always read as the current user: people only reach work items they are allowed to see.
async function loadIssue(key) {
  if (!/^[A-Z][A-Z0-9_]*-\d+$/i.test(key || '')) throw new Error('No work item. Open the chat from a Jira work item or give its key, for example MKT-12.');
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=${FIELDS}`);
  if (!res.ok) throw new Error(res.status === 404 ? `Work item ${key} was not found, or you cannot see it.` : `Jira answered with status ${res.status}.`);
  return res.json();
}
async function assertCanEdit(key) {
  const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?issueKey=${key}&permissions=EDIT_ISSUES`);
  if (!res.ok || !(await res.json()).permissions?.EDIT_ISSUES?.havePermission) throw new Error(`You need permission to edit ${key} to change its video.`);
}
async function context(key, write = false) {
  const issue = await loadIssue(key);
  if (write) await assertCanEdit(issue.key);
  return { store: kvs, issue };
}
async function perform(key, write, run, payload) {
  const ctx = await context(key, write);
  return write ? exclusive(ctx, () => run(ctx, payload)) : run(ctx, payload);
}

// Actions: the "hands" of the Rovo agent.
const action = (write, run) => async (payload) => {
  try {
    const key = payload.issueKey || payload.context?.jira?.issueKey;
    return await perform(key, write, run, payload);
  } catch (e) { return { error: e.message }; }
};
export const getCampaign = action(false, async ({ issue }) => campaignFrom(issue));
export const getCatalog = async () => catalog();
export const createVideo = action(true, (ctx, p) => saveVideo(ctx, p.recipe));
export const changeScene = action(true, (ctx, p) => editScene(ctx, p.scene, p.change));
export const checkVideo = action(false, (ctx) => reviewVideo(ctx));

// An image or voice recording attached to the work item, sent to the panel as base64. Forge answers can hold up to
// 5 MB, and 3.5 MB of file becomes about 4.7 MB of base64.
async function readFile({ issue }, { name }) {
  const file = (issue.fields.attachment || []).findLast((a) => a.filename === name && /^(image\/(png|jpe?g|webp)$|audio\/)/.test(a.mimeType));
  if (!file) return { error: `There is no image or recording called ${name} on this work item.` };
  // Compressed audio is small: 14 seconds fit in 1 MB. More would be a long recording that fills the memory when opened.
  const max = /^audio\/(?!.*wav)/.test(file.mimeType) ? 1 : 3.5;
  if (file.size > max * 1e6) return { error: `${name} is larger than ${max} MB. Attach a smaller version.` };
  const res = await api.asUser().requestJira(route`/rest/api/3/attachment/content/${file.id}?redirect=false`);
  return res.ok ? { type: file.mimeType, data: Buffer.from(await res.arrayBuffer()).toString('base64') } : { error: `${name} could not be read.` };
}

// Panel: the functions that the issue panel calls with invoke().
const resolver = new Resolver();
const panel = (write, run) => async ({ context: c, payload }) => perform(c.extension.issue.key, write, run, payload);
resolver.define('state', panel(false, panelState));
resolver.define('sample', panel(true, (ctx) => saveVideo(ctx, SAMPLE, true)));
resolver.define('format', panel(true, (ctx, p) => editScene(ctx, 'video', JSON.stringify({ format: p.format }))));
resolver.define('file', panel(false, readFile));
resolver.define('undo', panel(true, undo));
export const panelHandler = resolver.getDefinitions();
