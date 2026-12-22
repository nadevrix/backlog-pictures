// The Jira issue panel: shows the video saved on the work item, plays it with its sound, opens Rovo to create or
// change it, and exports it. Plain DOM, no framework. It asks the backend for the state every few seconds, so a video
// that Rovo has just saved appears without a reload.
import '@fontsource-variable/archivo';
import './styles.css';
import { invoke, rovo, view } from '@forge/bridge';
import { Engine } from './engine/engine.js';
import { exportVideo } from './engine/export.js';
import { readRecording, withRecordings } from './engine/host.js';
import { renderSound } from './engine/sound.js';
import { openVoice, speak } from './engine/voice.js';
import voiceFile from './voice/tiny-voca.gguf?url';

const app = document.getElementById('app');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
const attrs = (n, map) => { for (const [k, v] of Object.entries(map)) n.setAttribute(k, v); return n; };
let state, engine, sound, player, audio, busy = false, missed = 0, sig = '';

view.theme?.enable?.();

let active = Date.now(); // looks for changes often while someone is working with Rovo, and seldom after that
const ask = (prompt) => { active = Date.now(); return rovo.open({ type: 'forge', agentName: 'Backlog Director', agentKey: 'backlog-director', prompt }).catch(() => message('Rovo chat could not be opened. Open it from the top bar and choose Backlog Director.', 'bad')); };
function message(text, tone = '') { const box = document.getElementById('message') || app.appendChild(el('p', { id: 'message' })); box.className = tone; box.textContent = text; attrs(box, { role: 'status' }); }

// Reads the state and draws it again only if something the video depends on has changed ("sig").
async function refresh() {
  if (busy) return;
  let next; try { next = await invoke('state'); missed = 0; } catch (e) { if (state && ++missed === 3) message('The connection with Jira was lost. Reload the page.', 'bad'); if (!state) { app.replaceChildren(); message(e.message || 'The video could not be loaded. Reload the page to try again.', 'bad'); } return; }
  const s = JSON.stringify([next.video?.version, next.campaign.approvals, next.campaign.prices, next.campaign.images, next.campaign.recordings]);
  if (busy || s === sig) return; sig = s; state = next;
  busy = true; // one version is drawn at a time
  try { await render(); } catch (e) { console.error(e); message(`The video could not be drawn: ${e.message} Reload the page to try again.`, 'bad'); }
  busy = false;
}

async function run(name, payload) { busy = true; try { const r = await invoke(name, payload); if (r?.errors?.length) message(r.errors[0], 'bad'); } catch (e) { message(e.message, 'bad'); } busy = false; await refresh(); }

// First screen, before there is a video: what the work item already has and what is missing.
function empty() {
  const key = state.campaign.key, has = (ok, yes, no, need = 'Missing') => el('li', {}, el('b', { className: ok ? 'ok' : 'warn', textContent: ok ? 'Ready' : need }), el('span', { textContent: ok ? yes : no }));
  const { brief, prices, approvals, images: pics, recordings } = state.campaign;
  const make = el('button', { className: 'primary', textContent: 'Create video with Rovo', onclick: () => ask(`Make a launch video for ${key}`) });
  const demo = el('button', { textContent: 'Try the sample', onclick: () => run('sample') });
  app.replaceChildren(el('section', { className: 'empty' },
    el('h2', { textContent: `Turn ${key} into a launch video` }),
    el('p', { textContent: 'Rovo reads this work item and directs the video. You watch it here, ask for changes and export it as MP4.' }),
    el('ul', {}, has(brief.length > 40, 'The description tells what the product is.', 'Describe the product, who it is for and its colors.'), has(prices.length, `Price found: ${prices.join(', ')}.`, 'No price in the description. The video will not show one.'), has(pics.length, `Images to use as logo, label or on screen: ${pics.join(', ')}.`, 'Attach your logo as PNG to print it on the product, or screenshots and photos to show on screen.', 'Optional'), has(recordings.length, `Recordings for the voice of the host: ${recordings.join(', ')}.`, 'The host speaks English by itself. Attach a voice recording to use your own voice, in any language.', 'Optional'), has(approvals.length, `Approvals to track: ${approvals.map((a) => a.summary).join(', ')}.`, 'Add a subtask such as "Legal approval". The video says DRAFT until it is done.', 'Optional')),
    el('div', { className: 'bar' }, make, demo)));
}

const draftText = () => (state.campaign.pending.length ? `DRAFT: waiting for ${state.campaign.approvals.filter((a) => !a.done).map((a) => a.summary).join(', ')}` : '');

// Files attached to the work item that this video uses: logo, label and voice recordings.
const files = {};
async function attached(name, read) {
  if (!files[name]) { const r = await invoke('file', { name }); if (r.error) throw new Error(r.error); files[name] = await read(Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0)), r.type); }
  return files[name];
}
// Very large pictures are reduced: the screen of the video never shows more than 2048 pixels.
async function openImage(data, type) {
  const img = await createImageBitmap(new Blob([data], { type })), k = 2048 / Math.max(img.width, img.height); if (k >= 1) return img;
  const small = await createImageBitmap(img, { resizeWidth: Math.max(1, Math.round(img.width * k)), resizeHeight: Math.max(1, Math.round(img.height * k)), resizeQuality: 'high' }); img.close(); return small;
}
// Lines spoken by the app. The voice is loaded the first time it is needed and the last lines are kept.
let voice; const said = new Map();
async function spokenLine(text, speaker) {
  const key = `${speaker}:${text}`; if (said.has(key)) return said.get(key);
  voice ||= fetch(voiceFile).then((r) => { if (!r.ok) throw new Error('The voice could not be loaded.'); return r.arrayBuffer(); }).then(openVoice).catch((e) => { voice = null; throw e; });
  const { samples, sampleRate } = await speak(await voice, text, speaker), buffer = new AudioBuffer({ length: Math.max(1, samples.length), numberOfChannels: 1, sampleRate });
  buffer.copyToChannel(samples, 0); said.set(key, readRecording(buffer)); if (said.size > 12) said.delete(said.keys().next().value);
  return said.get(key);
}
async function media(recipe) {
  const images = {}, voices = {}, spoken = {}, notes = [], { campaign } = state;
  for (const n of new Set([recipe.brand.logo, recipe.brand.artwork, ...recipe.scenes.map((s) => s.image)])) if (campaign.images.includes(n)) try { images[n] = await attached(n, openImage); } catch (e) { notes.push(`${n}: ${e.message}`); }
  for (const n of new Set(recipe.scenes.map((s) => s.voice))) if (campaign.recordings.includes(n)) try {
    voices[n] = await attached(n, async (data) => readRecording(await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data.buffer)));
    if (voices[n]?.length > 14) { notes.push(`${n} is longer than 14 seconds. Attach a shorter recording.`); delete voices[n]; }
  } catch (e) { notes.push(`${n} could not be used as a voice. Try MP3, WAV or M4A. ${e.message}`); }
  if (recipe.speaker !== 'music') for (const s of recipe.scenes) if (s.say && !voices[s.voice]) try { spoken[s.say] = await spokenLine(s.say, recipe.speaker); } catch (e) { notes.push(`The host could not say "${s.say}". ${e.message}`); }
  return { images, notes, recipe: withRecordings(recipe, voices, spoken) };
}

// The review under the video: approvals, problems found by the server and a button to let Rovo fix them.
function checks() {
  const list = el('ul'), add = (tone, label, text) => list.append(el('li', {}, el('b', { className: tone, textContent: label }), el('span', { textContent: text })));
  for (const a of state.campaign.approvals) add(a.done ? 'ok' : 'warn', a.done ? 'Approved' : 'Pending', `${a.summary} (${a.key}${a.done ? '' : `, ${a.status}`})`);
  if (!state.campaign.approvals.length) add('', 'Approvals', 'None linked. Add a subtask such as "Legal approval" to track one.');
  const problems = state.review.problemsToFix; for (const x of problems) add('bad', 'Fix', x);
  if (state.video.sample) add('', 'Sample', 'An example product. Its texts do not come from this work item.');
  if (problems.length && !state.video.sample) list.append(el('li', {}, el('button', { textContent: 'Fix with Rovo', onclick: () => ask(`Check the video of ${state.campaign.key} and fix every problem in its review.`) })));
  else if (!state.video.sample) add('ok', 'Checked', 'Texts can be read, and prices, numbers and links match the work item.');
  return el('section', { className: 'checks' }, list);
}

function stop() { engine.pause(); player?.stop(); player = null; }
async function play(from = engine.time) {
  stop(); audio ||= new AudioContext(); await audio.resume(); if (from >= engine.duration - 0.05) from = 0; engine.seek(from);
  if (sound) { player = audio.createBufferSource(); player.buffer = sound; player.connect(audio.destination); player.start(0, from); }
}

async function render() {
  if (engine) stop();
  if (!state.video) return empty();
  if (!engine) app.replaceChildren(el('p', { textContent: 'Preparing the video and its voice…' }));
  const { canUndo } = state.video, { recipe, images, notes } = await media(state.video.recipe), key = state.campaign.key;
  if (!engine) { engine = new Engine(document.createElement('canvas')); engine.onLost = () => message('The graphics card stopped the preview. It will come back by itself. If it does not, reload the page.', 'bad'); engine.onRestored = () => { sig = ''; document.getElementById('message')?.remove(); refresh(); }; }
  const canvas = engine.canvas; attrs(canvas, { role: 'img', 'aria-label': `Video preview: ${recipe.title}` });
  const toggle = el('button', { className: 'primary', textContent: 'Play' }), time = el('span', { className: 'time' }), head = el('span', { className: 'head' }), track = el('div', { className: 'track grow' });
  const marks = []; let start = 0;
  for (const s of recipe.scenes) { const at = start, b = el('button', { textContent: s.id, title: `Go to scene ${s.id}`, onclick: () => { stop(); toggle.textContent = 'Play'; engine.seek(at + Math.min(1.2, s.seconds / 2)); tick(); } }); b.style.flex = `${s.seconds} 1 0`; marks.push([b, at, at + s.seconds]); track.append(b); start += s.seconds; }
  track.append(head);
  const tick = () => { const t = engine.time; head.style.left = `${(t / engine.duration) * 100}%`; time.textContent = `${t.toFixed(1)} / ${engine.duration.toFixed(1)} s`; marks.forEach(([b, a, z]) => attrs(b, { 'aria-current': t >= a && t < z })); };
  toggle.onclick = async () => {
    if (engine.playing) { stop(); toggle.textContent = 'Play'; return; }
    toggle.textContent = 'Pause'; await play(); engine.play((t) => { tick(); if (t === 0) { stop(); engine.seek(engine.duration); toggle.textContent = 'Play'; tick(); } });
  };
  const draft = draftText(), save = el('button', { textContent: draft ? 'Export draft' : 'Export MP4' });
  save.onclick = () => download(save, recipe, images, draft);
  const wish = attrs(el('input', { type: 'text', className: 'grow', placeholder: 'Make it slower, use calm water, add the host…', maxLength: 300 }), { 'aria-label': 'What should change in the video?' });
  const change = el('form', { className: 'bar', onsubmit: (e) => { e.preventDefault(); const w = wish.value.trim(); if (!w) return wish.focus(); wish.value = ''; ask(`Change the video of ${key}: ${w}`); } }, wish, el('button', { type: 'submit', textContent: 'Ask Rovo' }));
  const shape = attrs(el('select', { onchange: () => run('format', { format: shape.value }) }, ...[['16:9', 'Wide 16:9'], ['9:16', 'Vertical 9:16'], ['1:1', 'Square 1:1']].map(([value, textContent]) => el('option', { value, textContent }))), { 'aria-label': 'Video format' }); shape.value = recipe.format;
  const back = canUndo && el('button', { textContent: 'Undo', onclick: () => run('undo') });
  app.replaceChildren(el('div', { className: 'stage' }, canvas), el('div', { className: 'bar' }, toggle, track, time), el('div', { className: 'bar' }, save, shape, back), change, checks());
  if (notes.length) message(notes.join(' '), 'bad');
  toggle.disabled = save.disabled = true; time.textContent = 'Loading';
  await engine.load(recipe, { scale: 0.5, draft, images }); engine.seek(Math.min(engine.duration - 0.1, recipe.scenes[0].seconds + 1.4)); tick(); toggle.disabled = save.disabled = false;
  sound = null; const mine = recipe; renderSound(recipe).then((b) => { if (engine.recipe.scenes === mine.scenes) sound = b; }).catch((e) => message(`The sound could not be made: ${e.message}`, 'bad'));
}

// Export: full resolution on the preview canvas, then back to the half-size preview.
async function download(button, recipe, images, draft) {
  busy = true; stop(); const label = button.textContent, bar = attrs(el('progress', { max: 1, value: 0 }), { 'aria-label': 'Export progress' });
  const controls = [...app.querySelectorAll('button, select, input')]; for (const c of controls) c.disabled = true; // the export draws on the same canvas
  button.textContent = 'Exporting'; app.insertBefore(bar, app.children[1]);
  try {
    await engine.load(recipe, { scale: 1, draft, images });
    const r = await exportVideo(engine, { fps: 30, onProgress: (v) => { bar.value = v; } });
    const name = `${state.campaign.key}-${draft ? 'draft' : 'final'}-v${state.video.version}.${r.ext}`, url = URL.createObjectURL(r.blob);
    window.lastExport = { name, size: r.blob.size, codec: r.codec, audio: r.audioCodec }; // for checks from the browser console
    const a = el('a', { href: url, download: name }); app.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    message(`Saved ${name}`, 'ok');
  } catch (e) { message(e.message, 'bad'); }
  bar.remove(); for (const c of controls) c.disabled = false; button.textContent = label;
  // Back to the preview size. If that fails, the panel must still keep looking for new versions.
  try { await engine.load(recipe, { scale: 0.5, draft, images }); engine.seek(engine.duration); } catch (e) { message(`The preview could not be drawn again: ${e.message} Reload the page.`, 'bad'); } finally { busy = false; }
}

await refresh();
// Polling: every 5.5 s during the five minutes after the panel opens, Rovo is used or the tab is shown again, then
// every 29 s. Never while the video is playing or the tab is hidden.
let checked = Date.now();
setInterval(() => { const pause = Date.now() - active < 300000 ? 5500 : 29000; if (!document.hidden && !engine?.playing && Date.now() - checked > pause) { checked = Date.now(); refresh(); } }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { active = Date.now(); refresh(); } });
