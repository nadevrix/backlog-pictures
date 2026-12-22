// The host of the video: its 3D model, its pose at any moment, and the timing of the line it says.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { speechFor } from '../../../../src/shared/speech.js';

// The host: a film clapperboard with a face, arms and legs. It is 1 unit tall and stands on y = 0.
// Mouth shape of each vowel: [width, height].
const MOUTH = { a: [1, 1], e: [1.15, 0.6], i: [1.2, 0.38], o: [0.72, 0.95], u: [0.55, 0.6] };

function stripes(color) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, 1024, 128); g.fillStyle = color;
  for (let x = -128; x < 1100; x += 170) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 85, 128); g.lineTo(x + 165, 0); g.lineTo(x + 80, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildHost(brand) {
  const g = new THREE.Group(), add = (geo, mat, x, y, z, to = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const gloss = (color, more) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.18, ...more });
  const dark = gloss('#30343d'), white = gloss('#ffffff', { roughness: 0.2 }), ink = gloss('#14161a', { roughness: 0.12 }), skin = gloss('#f6f4ee');
  const body = new THREE.Group(); body.position.y = 0.17; g.add(body);
  add(new RoundedBoxGeometry(0.74, 0.54, 0.17, 6, 0.05), dark, 0, 0.27, 0, body);
  const stick = new THREE.MeshPhysicalMaterial({ map: stripes(brand.accent), roughness: 0.4, clearcoat: 0.6 });
  add(new THREE.BoxGeometry(0.76, 0.085, 0.18), stick, 0, 0.575, 0, body);
  const clap = new THREE.Group(); clap.position.set(-0.37, 0.62, 0); body.add(clap); add(new THREE.BoxGeometry(0.76, 0.085, 0.18), stick, 0.38, 0.045, 0, clap);
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 24), gloss('#c9ccd2', { metalness: 1 }), -0.33, 0.6, 0, body).rotation.x = Math.PI / 2;
  // Face
  const face = new THREE.Group(); face.position.set(0, 0.3, 0.088); body.add(face);
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.135, 0.06, 0); face.add(e); add(new THREE.SphereGeometry(0.082, 40, 28), white, 0, 0, 0, e).scale.z = 0.4; const p = new THREE.Group(); e.add(p); add(new THREE.SphereGeometry(0.044, 32, 24), ink, 0, 0, 0.026, p).scale.z = 0.4; add(new THREE.SphereGeometry(0.014, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff' }), 0.016, 0.018, 0.044, p); return { e, p }; });
  const brows = [-1, 1].map((s) => { const b = add(new THREE.CapsuleGeometry(0.0125, 0.075, 8, 16), skin, s * 0.135, 0.165, 0.012, face); b.rotation.z = Math.PI / 2; return b; });
  const mouth = new THREE.Group(); mouth.position.set(0, -0.1, 0.002); face.add(mouth);
  add(new THREE.SphereGeometry(0.07, 40, 24), ink, 0, 0, 0, mouth).scale.z = 0.14; const tongue = add(new THREE.SphereGeometry(0.04, 28, 18), gloss('#e8606b'), 0, -0.032, 0.008, mouth); tongue.scale.set(1, 0.6, 0.12);
  const smile = add(new THREE.TorusGeometry(0.075, 0.013, 12, 40, Math.PI * 0.8), skin, 0, -0.075, 0.004, face); smile.rotation.z = Math.PI * 1.1;
  // Arms and legs
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.36, 0.25, 0.02); body.add(a); add(new THREE.CapsuleGeometry(0.026, 0.13, 8, 20), dark, 0, -0.085, 0, a); const f = new THREE.Group(); f.position.y = -0.17; a.add(f); add(new THREE.CapsuleGeometry(0.024, 0.11, 8, 20), dark, 0, -0.06, 0, f); add(new THREE.SphereGeometry(0.052, 28, 20), skin, 0, -0.15, 0, f); return { a, f }; });
  for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.03, 0.12, 8, 20), dark, s * 0.17, 0.11, 0, g); const shoe = add(new THREE.SphereGeometry(0.07, 32, 20), gloss(brand.color), s * 0.17, 0.034, 0.03, g); shoe.scale.set(0.85, 0.5, 1.25); }

  // Pose for time k of its scene. side: +1 if the product is to the right of the host.
  function pose(k, speech, side) {
    const syl = speech.syllables.find((s) => k >= s.t && k < s.t + s.d), open = speech.level ? speech.level(k) : syl ? Math.sin(Math.PI * Math.min(1, (k - syl.t) / syl.d)) ** 0.7 : 0, talking = k < speech.end;
    const [w, h] = MOUTH[syl?.vowel] || MOUTH.a; mouth.visible = open > 0.06; smile.visible = !mouth.visible; mouth.scale.set(1.35 * (0.75 + (w - 0.75) * open), 1.35 * Math.max(0.05, h * open), 1);
    const blink = (k + 0.7) % 2.6, lid = blink < 0.13 ? Math.max(0.08, Math.abs(blink - 0.065) / 0.065) : 1; eyes.forEach(({ e, p }) => { e.scale.y = lid; const look = k > 1 && k < 1.9 ? side : 0; p.position.x += (look * 0.026 - p.position.x); });
    brows.forEach((b, i) => { b.position.y = 0.165 + open * 0.016; b.rotation.z = Math.PI / 2 + (i ? -0.12 : 0.12); });
    const enter = Math.min(1, k / 0.45), hop = Math.sin(Math.PI * enter) * 0.1 * (k < 0.45), beat = Math.sin(k * 5.2) * (talking ? 1 : 0.25);
    body.position.y = 0.17 + open * 0.008 + Math.sin(k * 2.4) * 0.004; body.rotation.z = beat * 0.025; body.rotation.y = side * (0.16 + Math.sin(k * 1.3) * 0.06); body.scale.y = 1 + open * 0.012;
    clap.rotation.z = k < 0.62 ? 0.52 * (1 - Math.min(1, Math.max(0, (k - 0.4) / 0.1))) : 0.05 + open * 0.07;
    const point = Math.min(1, Math.max(0, (k - 0.7) / 0.4)), far = arms[side > 0 ? 1 : 0], near = arms[side > 0 ? 0 : 1];
    far.a.rotation.z = side * (0.35 + point * (1.05 + beat * 0.07)); far.f.rotation.z = side * (0.3 + point * 0.25);
    near.a.rotation.z = -side * (0.42 + beat * 0.12); near.f.rotation.z = -side * (0.5 - beat * 0.35) * -1.2;
    return hop;
  }
  return { group: g, pose };
}

// How the host says the line of a scene: when each syllable sounds and how open the mouth is.
// LEAD is the time before the first word, while the host enters and claps. TAIL is the silence kept after the last one.
const LEAD = 0.5, TAIL = 0.35;
export function lineFor(scene) {
  const rec = scene.recording, s = speechFor(scene.say, rec ? Infinity : scene.seconds - LEAD - TAIL), last = s.syllables.at(-1), length = last ? last.t + last.d : 0, k = rec ? rec.length / (length || 1) : 1;
  return { syllables: s.syllables.map((x) => ({ ...x, t: x.t * k + LEAD, d: x.d * k })), end: LEAD + (rec ? rec.length : length), lead: LEAD, level: rec ? (t) => rec.levels[Math.floor((t - LEAD) * rec.rate)] || 0 : null };
}

// Finds where the voice starts and ends in a recording, and its loudness 50 times per second for the mouth.
export function readRecording(buffer) {
  const rate = 50, size = Math.floor(buffer.sampleRate / rate), d = buffer.getChannelData(0), raw = [];
  for (let i = 0; i + size <= d.length; i += size) { let e = 0; for (let j = 0; j < size; j++) e += d[i + j] ** 2; raw.push(Math.sqrt(e / size)); }
  const top = Math.max(1e-6, ...raw), first = Math.max(0, raw.findIndex((x) => x > top * 0.06) - 2), last = Math.min(raw.length, raw.findLastIndex((x) => x > top * 0.06) + 4);
  const loud = raw.slice(first, last).filter((x) => x > top * 0.06), mean = loud.reduce((x, y) => x + y, 0) / (loud.length || 1);
  return { buffer, from: first / rate, length: (last - first) / rate, rate, gain: Math.min(8, 0.16 / mean), levels: raw.slice(first, last).map((x) => Math.min(1, Math.max(0, x / mean - 0.25) * 0.75)) };
}

// Adds the voices to their scenes: a recording, or the line spoken by the app. A scene grows if the voice needs more time.
export const withRecordings = (recipe, recordings, spoken = {}) => ({ ...recipe, scenes: recipe.scenes.map((s) => { const r = recordings[s.voice] || (s.say && spoken[s.say]); return r ? { ...s, recording: r, seconds: Math.max(s.seconds, Math.ceil((r.length + LEAD + TAIL) * 2) / 2) } : s; }) });
