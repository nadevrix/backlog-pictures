// The video "recipe": what Rovo writes, what the engine draws. Pure JS (no WebGL),
// so the Forge backend and the browser share the same rules.
import { speechFor } from './speech.js';

export const CATALOG = {
  formats: { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] },
  styles: {
    dark_studio: 'Black studio, rim lights and floating bokeh. Premium, drinks, tech.',
    daylight: 'Warm cream set with soft sun shadows. Food, home, lifestyle.',
    neon: 'Deep violet set with pink and cyan lights. Music, games, events.',
    calm_water: 'Calm water that mirrors the product, with rising clear bubbles. Water, beauty, wellness, freshness.',
  },
  products: {
    can: 'Aluminium drink can with a printed label and water drops.',
    cup: 'Travel cup with lid, sleeve and printed name.',
    bottle: 'Bottle with a printed label and cap. Drinks, oils, cosmetics.',
    jar: 'Low cosmetic or food jar with a printed name and metal lid.',
    box: 'Retail box with printed front and sides.',
    phone: 'Smartphone showing a simple branded app screen.',
    custom: 'Any other object, built from the "parts" list.',
  },
  shapes: {
    box: 'size [width, height, depth]',
    cylinder: 'size [diameter, height]',
    cone: 'size [diameter, height]',
    sphere: 'size [width, height, depth]',
    torus: 'size [outer diameter, tube thickness]',
    capsule: 'size [diameter, height]',
    lathe: 'profile [[radius, y], ...] from bottom to top, turned around the vertical axis. Best for cups, bottles, lamps and vases',
  },
  materials: ['matte', 'glossy', 'metal', 'brushed_metal', 'glass', 'light', 'wood', 'marble', 'leather', 'fabric'],
  print: 'Optional text printed on the front of a lathe, cylinder or box part, normally the brand name. Use it once, on the main part. "ink" sets its color.',
  logo: 'brand.logo is optional: the exact file name of an image attached to the work item. It replaces the printed emblem or name.',
  artwork: 'brand.artwork is optional: an attached image that covers the label or body of can, cup, bottle, jar or box.',
  host: 'Optional: "say" in a scene, one sentence of up to 100 characters spoken by a clapperboard character standing next to the product, with a caption. A scene with "say" has no "texts" and lasts at least 3 s. Use it in 1 or 2 scenes.',
  image: 'Optional in any scene: the exact file name of an image attached to the work item, such as a screenshot, photo or slide. That scene shows it on a large 3D screen instead of the product. It can be combined with "texts" or "say".',
  voice: 'Optional, only in a scene with "say": the exact file name of a voice recording attached to the work item. The host then speaks with that recording, in any language. "say" must be the words of the recording, for the caption. Without it the app speaks the line itself, with "speaker".',
  speakers: {
    female: 'Clear, friendly woman. English only.',
    male: 'Calm, friendly man. English only.',
    music: 'No words: musical syllables that follow the caption. Use it when "say" is not in English and there is no recording.',
  },
  motifs: ['waves', 'citrus', 'leaf', 'bolt', 'sun'],
  cameras: {
    orbit: 'Slow half turn around the product.',
    push_in: 'Starts wide and moves closer.',
    macro: 'Very close detail sliding over the label. For products only: a scene with an image uses push_in instead.',
    hero: 'Low angle, almost still. Best for price and call to action.',
    top_down: 'Starts from above and settles in front.',
  },
  motions: {
    spin: 'Turns on its axis.',
    drop: 'Falls into the set and bounces.',
    float: 'Hovers gently.',
    still: 'Does not move.',
  },
  music: {
    pulse: 'Modern and steady, about 112 bpm. Tech, drinks.',
    warm: 'Soft and friendly, about 92 bpm. Food, home.',
    drive: 'Fast and energetic, about 124 bpm. Music, sport, events.',
    none: 'No music or effects.',
  },
  roles: ['headline', 'price', 'detail', 'cta'],
  placements: ['left', 'right', 'center', 'bottom'],
};

// Text height of each role, as a fraction of the frame height.
const SIZE = { headline: 0.105, price: 0.19, detail: 0.05, cta: 0.06, caption: 0.048 };
const CHAR = 0.56; // average glyph width in em of the bold typeface, used to estimate text width without a canvas
const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const oneOf = (v, list, path, errors, fallback) => {
  if (v === undefined) return fallback;
  if (list.includes(v)) return v;
  errors.push(`${path}: "${v}" is not available. Use one of: ${list.join(', ')}.`);
  return fallback;
};

// Reads n numbers from a list. Missing or invalid ones take the fallback and the rest are kept within ±lim.
const nums = (v, n, fallback, lim) => Array.from({ length: n }, (_, i) => {
  const x = Number(v?.[i]);
  return Number.isFinite(x) ? clamp(x, -lim, lim) : fallback[i];
});

// Objects built from simple parts: this is what lets the engine show any product.
function normalizeParts(list, errors) {
  if (!Array.isArray(list) || !list.length) { errors.push('parts: the "custom" product needs a list of parts.'); return []; }
  if (list.length > 40) errors.push('parts: use 40 parts or fewer.');
  return list.slice(0, 40).map((q, i) => {
    const p = `parts[${i}]`;
    const shape = oneOf(q.shape, Object.keys(CATALOG.shapes), `${p}.shape`, errors, 'box');
    const profile = shape === 'lathe' && Array.isArray(q.profile) ? q.profile.slice(0, 40).map((v) => { const [r, y] = nums(v, 2, [0, 0], 20); return [Math.max(0, r), y]; }) : null;
    if (shape === 'lathe' && (!profile || profile.length < 2)) errors.push(`${p}.profile: a lathe needs at least two [radius, y] points.`);
    if (q.color !== undefined && !HEX.test(q.color)) errors.push(`${p}.color: use a hex color such as #FFD400.`);
    return {
      shape, profile,
      size: nums(q.size, 3, [1, 1, 1], 20).map((v) => Math.max(0.01, Math.abs(v))),
      at: nums(q.at, 3, [0, 0, 0], 20),
      rotate: nums(q.rotate, 3, [0, 0, 0], 360),
      color: HEX.test(q.color) ? q.color : null,
      print: ['lathe', 'cylinder', 'box'].includes(shape) ? String(q.print || '').slice(0, 18) : '',
      ink: HEX.test(q.ink) ? q.ink : null,
      material: oneOf(q.material, CATALOG.materials, `${p}.material`, errors, 'glossy'),
    };
  });
}

// Approximate width and height of a custom product, enough to lay out the frame without building the 3D model.
export function partsBounds(parts) {
  let r = 0.01, lo = Infinity, hi = -Infinity;
  for (const q of parts) {
    let w = q.size[0], h = q.size[1], d = q.size[2];
    if (q.shape === 'lathe') { const rs = q.profile.map((v) => v[0]), ys = q.profile.map((v) => v[1]); w = d = Math.max(...rs) * 2; h = Math.max(...ys.map(Math.abs)) * 2; }
    else if (q.shape === 'torus') { h = q.size[0]; d = q.size[1]; }
    else if (q.shape !== 'box' && q.shape !== 'sphere') d = w;
    const tilted = q.rotate.some((a) => a % 180 !== 0);
    if (tilted) w = h = d = Math.max(w, h, d);
    r = Math.max(r, Math.hypot(q.at[0], q.at[2]) + Math.max(w, d) / 2);
    lo = Math.min(lo, q.at[1] - h / 2); hi = Math.max(hi, q.at[1] + h / 2);
  }
  return { width: r * 2, height: Math.max(0.01, hi - lo) };
}

// A field in the wrong place would be lost without notice, so the agent gets an error that says where it belongs.
const FIELDS = { video: ['title', 'format', 'style', 'music', 'speaker', 'product', 'parts', 'brand', 'scenes'], brand: ['name', 'tagline', 'color', 'accent', 'motif', 'logo', 'artwork'], scene: ['id', 'seconds', 'camera', 'motion', 'texts', 'say', 'voice', 'image'] };
function misplaced(value, kind, path) {
  return Object.keys(value || {}).filter((k) => !FIELDS[kind].includes(k)).map((k) => {
    const home = Object.keys(FIELDS).find((x) => FIELDS[x].includes(k));
    return `${path}"${k}" ${home ? `belongs in ${{ video: 'the video settings', brand: '"brand"', scene: 'a scene' }[home]}, not here` : 'is not a known field'}. Fields here: ${FIELDS[kind].join(', ')}.`;
  });
}

// Checks a recipe and fills in the defaults. Returns { errors, recipe }: with any error the recipe is null and nothing
// is saved, and each error tells the agent what to write instead.
const MAX_RECIPE = 60000;
export function normalizeRecipe(input) {
  const errors = [];
  let r = input;
  if (typeof r === 'string') {
    if (r.length > MAX_RECIPE) return { errors: [`The recipe is too long. Keep it under ${MAX_RECIPE} characters.`], recipe: null };
    try { r = JSON.parse(r); } catch (e) { return { errors: [`The recipe is not valid JSON: ${e.message}`], recipe: null }; }
  }
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { errors: ['The recipe must be a JSON object.'], recipe: null };
  const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (r.brand !== undefined && !plain(r.brand)) return { errors: ['brand: must be an object with name, color and accent.'], recipe: null };
  for (const [i, s] of (Array.isArray(r.scenes) ? r.scenes : []).entries()) if (!plain(s) || (s.texts !== undefined && !(Array.isArray(s.texts) && s.texts.every(plain)))) return { errors: [`scenes[${i}]: must be an object, and "texts" a list of objects such as {"text":"Hello","role":"headline"}.`], recipe: null };
  if (Array.isArray(r.parts) && !r.parts.every(plain)) return { errors: ['parts: every part must be an object with a shape.'], recipe: null };
  const brand = r.brand || {};
  for (const k of ['color', 'accent']) if (brand[k] !== undefined && !HEX.test(brand[k])) errors.push(`brand.${k}: use a hex color such as #FFD400.`);
  const scenes = Array.isArray(r.scenes) ? r.scenes : [];
  if (!scenes.length) errors.push('scenes: add at least one scene.');
  if (scenes.length > 8) errors.push('scenes: use 8 scenes or fewer.');
  errors.push(...misplaced(r, 'video', ''), ...misplaced(brand, 'brand', 'brand: '), ...scenes.flatMap((s, i) => misplaced(s, 'scene', `scenes[${i}]: `)));
  const recipe = {
    title: String(r.title || 'Untitled video').slice(0, 80),
    format: oneOf(r.format, Object.keys(CATALOG.formats), 'format', errors, '16:9'),
    style: oneOf(r.style, Object.keys(CATALOG.styles), 'style', errors, 'dark_studio'),
    music: oneOf(r.music, Object.keys(CATALOG.music), 'music', errors, 'pulse'),
    speaker: oneOf(r.speaker, Object.keys(CATALOG.speakers), 'speaker', errors, 'female'),
    product: oneOf(r.product, Object.keys(CATALOG.products), 'product', errors, 'can'),
    parts: r.product === 'custom' ? normalizeParts(r.parts, errors) : [],
    brand: {
      name: String(brand.name || 'Brand').slice(0, 18),
      tagline: String(brand.tagline || '').slice(0, 40),
      logo: String(brand.logo || '').slice(0, 120),
      artwork: String(brand.artwork || '').slice(0, 120),
      motif: oneOf(brand.motif, CATALOG.motifs, 'brand.motif', errors, 'waves'),
      color: HEX.test(brand.color) ? brand.color : '#FFD400',
      accent: HEX.test(brand.accent) ? brand.accent : '#0B7A3B',
    },
    scenes: scenes.slice(0, 8).map((s, i) => {
      const p = `scenes[${i}]`;
      const seconds = Number(s.seconds ?? 3);
      if (!(seconds >= 1 && seconds <= 10)) errors.push(`${p}.seconds: must be between 1 and 10.`);
      const dur = clamp(seconds || 3, 1, 10), say = String(s.say || '').trim().slice(0, 110);
      if (say && s.texts?.length) errors.push(`${p}: a scene with "say" cannot have "texts". Put them in another scene.`);
      const camera = oneOf(s.camera, Object.keys(CATALOG.cameras), `${p}.camera`, errors, 'orbit');
      return {
        id: String(s.id || `s${i + 1}`).slice(0, 24),
        seconds: dur,
        camera: s.image && camera === 'macro' ? 'push_in' : camera, // so close, an image would be cut and the text would cover it
        motion: oneOf(s.motion, Object.keys(CATALOG.motions), `${p}.motion`, errors, 'spin'),
        say,
        image: String(s.image || '').slice(0, 120),
        voice: say ? String(s.voice || '').slice(0, 120) : '',
        texts: (!say && Array.isArray(s.texts) ? s.texts : []).slice(0, 4).map((t, j) => ({
          text: String(t.text ?? '').slice(0, 90),
          role: oneOf(t.role, CATALOG.roles, `${p}.texts[${j}].role`, errors, 'headline'),
          place: oneOf(t.place, CATALOG.placements, `${p}.texts[${j}].place`, errors, 'left'),
          at: clamp(Number(t.at ?? 0.3) || 0, 0, dur),
        })),
      };
    }),
  };
  // Scene ids name the buttons and the changes, so they cannot repeat.
  const ids = recipe.scenes.map((s) => s.id), twice = ids.find((x, i) => ids.indexOf(x) !== i); if (twice) errors.push(`scenes: the id "${twice}" is used more than once.`);
  return { errors: errors.slice(0, 12), recipe: errors.length ? null : recipe };
}

export const duration = (recipe) => recipe.scenes.reduce((a, s) => a + s.seconds, 0);

// Screen layout in units of frame height; x goes from 0 to aspect. The same boxes place the text and the product.
export const SCREEN = 1.6; // width / height of the screen that shows attached images

export function layoutScene(recipe, scene) {
  const [w, h] = CATALOG.formats[recipe.format];
  const aspect = w / h;
  const tall = aspect < 1.2;
  const sides = new Set(scene.texts.map((t) => t.place));
  let px = 0.5;
  const texts = scene.say ? [{ text: scene.say, role: 'caption', place: 'bottom', at: 0.4 }] : scene.texts;
  if (!tall && sides.has('left') && !sides.has('right')) px = 0.71;
  if (!tall && sides.has('right') && !sides.has('left')) px = 0.29;
  const scaleBase = tall ? Math.min(1, aspect * 0.95) : 1;
  const column = tall ? aspect * 0.88 : aspect * 0.44;
  const stacks = {};
  const boxes = texts.map((t) => {
    let size = SIZE[t.role] * scaleBase;
    const maxW = t.place === 'left' || t.place === 'right' ? column : aspect * 0.86;
    const words = t.text.split(/\s+/).filter(Boolean);
    const longest = Math.max(1, ...words.map((x) => x.length));
    if (longest * size * CHAR > maxW) size = maxW / (longest * CHAR);
    const wrap = (limit) => {
      const lines = [];
      let line = '';
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (next.length * size * CHAR > limit && line) { lines.push(line); line = word; } else line = next;
      }
      if (line) lines.push(line);
      return lines;
    };
    // Balance the lines: narrow the column while the number of lines stays the same.
    let lines = wrap(maxW);
    for (let k = 0.95; k > 0.4; k -= 0.05) { const next = wrap(maxW * k); if (next.length > lines.length || next.some((l) => l.length * size * CHAR > maxW)) break; lines = next; }
    const width = Math.max(0, ...lines.map((l) => l.length)) * size * (t.role === 'caption' ? 0.49 : CHAR);
    const lh = size * (t.role === 'detail' || t.role === 'caption' ? 1.25 : 1.02);
    const pad = t.role === 'cta' || t.role === 'caption' ? size * 0.55 : 0;
    const box = { ...t, size, lines, lh, pad, w: width + pad * 2.4, h: lines.length * lh + pad * 1.4, maxW };
    const zone = tall ? (t.place === 'bottom' || t.role === 'cta' ? 'low' : 'high') : t.place;
    (stacks[zone] ||= []).push(box);
    box.zone = zone;
    return box;
  });
  for (const [zone, list] of Object.entries(stacks)) {
    const gap = 0.035;
    const total = list.reduce((a, b) => a + b.h, 0) + gap * (list.length - 1);
    let y = zone === 'high' ? 0.08 : zone === 'low' || zone === 'bottom' ? 0.93 - total : 0.5 - total / 2;
    for (const b of list) {
      b.y = y; y += b.h + gap;
      const m = aspect * 0.06;
      b.align = zone === 'left' ? 'left' : zone === 'right' ? 'left' : 'center';
      b.x = zone === 'left' ? m : zone === 'right' ? aspect * 0.5 + m * 0.3 : aspect / 2 - b.w / 2;
    }
  }
  const zoom = { orbit: 0.72, push_in: 0.78, macro: 1.7, hero: 0.75, top_down: 0.72 }[scene.camera] * (tall ? 0.72 : 1);
  let ratio = scene.image ? SCREEN : { can: 0.53, cup: 0.57, bottle: 0.31, jar: 1.3, box: 0.72, phone: 0.5 }[recipe.product];
  let ph = zoom;
  if (recipe.product === 'custom' && !scene.image) {
    const b = partsBounds(recipe.parts);
    ratio = b.width / b.height;
  }
  if (ratio > 0.95) ph = !tall && px === 0.5 ? Math.min(zoom, (aspect * 0.72) / ratio) : (zoom * 0.95) / ratio; // wide objects are fitted by width
  let cy = tall ? 0.55 : 0.52;
  if (tall && scene.camera !== 'macro') {
    // Vertical and square videos: the product takes the space left between the upper and lower texts.
    const top = Math.max(0.1, ...(stacks.high || []).map((b) => b.y + b.h)) + 0.05;
    const bottom = Math.min(0.92, ...(stacks.low || []).map((b) => b.y)) - 0.05;
    ph = Math.min(ph, (bottom - top) * 0.94, (aspect * 0.8) / ratio);
    cy = (top + bottom) / 2;
  }
  let host = null;
  if (scene.say) {
    if (tall) boxes[0].y = 0.74;
    // Host on the left, product on the right, caption below both.
    const top = 0.1, bottom = boxes[0].y - 0.06, room = bottom - top;
    px = tall ? 0.71 : 0.68; ph = Math.min(ph, room * 0.98, (aspect * (tall ? 0.46 : 0.42)) / ratio);
    const h = Math.min(room * 0.86, (aspect * (tall ? 0.44 : 0.36)) / 0.98);
    cy = bottom - ph / 2; host = { cx: (tall ? 0.27 : 0.3) * aspect, h };
  }
  const product = { cx: px * aspect, cy, h: ph, w: ph * ratio };
  return { aspect, tall, boxes, product, host };
}

// The engine's "eyes" for an agent that cannot see the video.
export function reviewRecipe(recipe, facts = null) {
  const issues = [];
  let start = 0;
  for (const s of recipe.scenes) {
    const { boxes, product, aspect } = layoutScene(recipe, s);
    // A rough language test: the generated voice is English, so letters outside the Latin alphabet and marks such as ¿ or ñ are reported.
    if (s.say && !s.voice && recipe.speaker !== 'music' && /[¿¡ñãõß]|[^\u0000-\u024f\u2000-\u20ff]/i.test(s.say)) issues.push(`Scene ${s.id}: the ${recipe.speaker} voice only speaks English. Write "say" in English, set "speaker" to "music" in the video settings, or ask the user for a recording.`);
    if (s.say && !s.voice && recipe.speaker === 'music' && speechFor(s.say).length > s.seconds - 0.6) issues.push(`Scene ${s.id}: the host needs ${(speechFor(s.say).length + 0.9).toFixed(1)} s to say that line. Make the scene longer or the line shorter.`);
    const where = `Scene ${s.id} (${start.toFixed(1)}-${(start + s.seconds).toFixed(1)} s)`;
    for (const b of boxes) {
      const name = `"${b.text}"`;
      const visible = s.seconds - b.at;
      const need = Math.max(0.9, b.text.length / 17);
      if (visible < need) issues.push(`${where}: ${name} is on screen ${visible.toFixed(1)} s but needs ${need.toFixed(1)} s to be read. Start it earlier or make the scene longer.`);
      if (b.x < 0 || b.x + b.w > aspect || b.y < 0 || b.y + b.h > 1) issues.push(`${where}: ${name} does not fit in the frame. Shorten it.`);
      if (b.lines.length > 3) issues.push(`${where}: ${name} takes ${b.lines.length} lines. Use fewer words.`);
      if (s.camera !== 'macro') {
        const ox = Math.min(b.x + b.w, product.cx + product.w / 2) - Math.max(b.x, product.cx - product.w / 2);
        const oy = Math.min(b.y + b.h, product.cy + product.h / 2) - Math.max(b.y, product.cy - product.h / 2);
        const cover = Math.max(0, ox) * Math.max(0, oy) / (product.w * product.h);
        const hidden = Math.max(0, ox) * Math.max(0, oy) / (b.w * b.h);
        if (cover > 0.16 || hidden > 0.3) issues.push(`${where}: ${name} is over the product. ${recipe.format === '16:9' ? 'Move it to the left or right' : 'Use fewer words'}.`);
      }
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) issues.push(`${where}: "${a.text}" and "${b.text}" overlap.`);
    }
    start += s.seconds;
  }
  const total = duration(recipe);
  if (total < 5) issues.push(`The video lasts ${total.toFixed(1)} s. Aim for 6 to 20 s.`);
  if (total > 30) issues.push(`The video lasts ${total.toFixed(1)} s. Aim for 6 to 20 s.`);
  if (facts?.price) {
    const digits = (x) => (String(x).match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(',', '.'));
    const ok = digits(facts.price);
    for (const s of recipe.scenes) for (const t of s.texts) if (t.role === 'price' && !digits(t.text).every((n) => ok.includes(n))) issues.push(`Scene ${s.id}: price "${t.text}" does not match the work item (${facts.price}).`);
  }
  return issues;
}

export const SAMPLE = {
  title: 'Burst Lemon summer launch', format: '16:9', style: 'dark_studio', music: 'pulse', product: 'can',
  brand: { name: 'BURST', tagline: 'Sparkling lemon', motif: 'citrus', color: '#FFD21F', accent: '#0A7F45' },
  scenes: [
    { id: 'open', seconds: 3, camera: 'macro', motion: 'spin', texts: [] },
    { id: 'reveal', seconds: 3.5, camera: 'orbit', motion: 'spin', texts: [{ text: 'Summer has a new sound', role: 'headline', place: 'left', at: 0.4 }] },
    { id: 'drop', seconds: 3, camera: 'push_in', motion: 'drop', texts: [{ text: 'Real lemon. Zero sugar.', role: 'headline', place: 'right', at: 0.7 }] },
    { id: 'talk', seconds: 4.5, camera: 'hero', motion: 'still', say: 'Burst is here, and it tastes like a day off!' },
    { id: 'price', seconds: 3.5, camera: 'hero', motion: 'float', texts: [{ text: '$1.99', role: 'price', place: 'left', at: 0.3 }, { text: 'Launch price until January 31', role: 'detail', place: 'left', at: 0.7 }, { text: 'Find it near you', role: 'cta', place: 'left', at: 1.1 }] },
  ],
};

// Same engine, different product: a desk lamp made only of parts.
export const SAMPLE_CUSTOM = {
  title: 'Halo desk lamp', format: '16:9', style: 'daylight', music: 'warm', product: 'custom',
  brand: { name: 'HALO', tagline: 'Light that follows you', color: '#E4572E', accent: '#1F2A44' },
  parts: [
    { shape: 'lathe', profile: [[0, -1.5], [0.62, -1.5], [0.66, -1.44], [0.6, -1.36], [0.12, -1.3], [0, -1.3]], color: '#1F2A44', material: 'glossy' },
    { shape: 'cylinder', size: [0.09, 1.5], at: [-0.12, -0.6, 0], rotate: [0, 0, 9], color: '#D9B26A', material: 'metal' },
    { shape: 'sphere', size: [0.2, 0.2, 0.2], at: [-0.24, 0.15, 0], color: '#1F2A44', material: 'glossy' },
    { shape: 'cylinder', size: [0.09, 1.2], at: [0.1, 0.62, 0], rotate: [0, 0, -36], color: '#D9B26A', material: 'metal' },
    { shape: 'lathe', profile: [[0.12, 1.5], [0.2, 1.42], [0.62, 0.86], [0.6, 0.86], [0.17, 1.4], [0.0, 1.46]], at: [0.45, -0.2, 0], color: '#E4572E', material: 'glossy' },
    { shape: 'sphere', size: [0.34, 0.34, 0.34], at: [0.45, 0.78, 0], color: '#FFE2A8', material: 'light' },
  ],
  scenes: [
    { id: 'open', seconds: 3, camera: 'push_in', motion: 'spin', texts: [{ text: 'Meet Halo', role: 'headline', place: 'left', at: 0.3 }] },
    { id: 'price', seconds: 3.5, camera: 'hero', motion: 'still', texts: [{ text: '$49', role: 'price', place: 'left', at: 0.3 }, { text: 'Free shipping this week', role: 'detail', place: 'left', at: 0.7 }] },
  ],
};
