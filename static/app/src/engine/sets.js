// The sets, one per style of the catalog: where the product stands and how it is lit.
import * as THREE from 'three';
import { studioLight } from './assets.js';
import { freeObjects } from './free.js';
import { Water } from 'three/examples/jsm/objects/Water.js';

// Four prepared sets: background, floor, light boxes (used as reflections) and shadow light.
// key and rim are [color, intensity, position]; panels are [color, power, position, size]. "mirror" is the opacity of
// a glossy floor, under which the engine draws a flipped copy of the product as its reflection.
const SETS = {
  dark_studio: { bg: ['#1b1d22', '#050506'], floor: '#0b0c0e', floorRough: 0.32, mirror: 0.9, key: ['#fff1dc', 3.2, [2.4, 3.2, 2.2]], rim: ['#9fc4ff', 5, [-2.6, 1.8, -2]], ambient: 0.18, env: 0.7, exposure: 1.08, ink: '#ffffff', bokeh: 46,
    panels: [['#ffffff', 9, [-3, 1.2, 1], [0.7, 3.6]], ['#ffe2b8', 7, [3, 1.4, 0.6], [0.5, 3.4]], ['#ffffff', 3, [0, 4, 0], [3, 1.2]]] },
  daylight: { bg: ['#f7ecd8', '#e6cfa9'], floor: '#efdfc3', floorRough: 0.9, key: ['#fff0d2', 3.6, [-2.6, 3.6, 2.4]], rim: ['#ffffff', 1, [2.6, 2, -1.6]], ambient: 0.3, env: 0.6, studio: 0.9, exposure: 0.92, ink: '#1d1a14', bokeh: 0,
    panels: [['#ffffff', 5, [-3, 2, 1.5], [2.4, 3]], ['#ffe9c4', 2.4, [3, 1.5, 1], [1.4, 3]], ['#ffffff', 2.4, [0, 4, 0], [4, 4]]] },
  neon: { bg: ['#2a1050', '#08031a'], floor: '#120726', floorRough: 0.22, mirror: 0.86, key: ['#ff5fb7', 4.2, [2.6, 2.4, 1.8]], rim: ['#36e0ff', 7, [-2.6, 1.6, -1.4]], ambient: 0.22, env: 0.85, exposure: 1.1, ink: '#ffffff', bokeh: 34,
    panels: [['#ff4fb0', 9, [3, 1.2, 0.8], [0.6, 3.6]], ['#2fdcff', 9, [-3, 1.2, 0.8], [0.6, 3.6]], ['#ffffff', 2, [0, 4, 1], [2, 1]]] },
  calm_water: { bg: ['#2f8ea6', '#052433'], floor: '#07384a', floorRough: 0.2, key: ['#fff4dc', 3.6, [2.2, 3, 2.4]], rim: ['#a8f3ff', 6, [-2.6, 1.8, -2]], ambient: 0.3, env: 0.95, exposure: 1.02, ink: '#ffffff', bokeh: 0, water: true,
    panels: [['#ffffff', 9, [-3, 1.4, 1], [0.8, 3.4]], ['#c8f6ff', 7, [3, 1.4, 0.6], [0.7, 3.2]], ['#ffffff', 4, [0, 4, 0], [3, 2]]] },
};

// Tiling ripples as a normal map, made from sine waves whose periods fit the tile.
function ripples() {
  const n = 256, data = new Uint8Array(n * n * 4), waves = [];
  let k = 31; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const f = 2 + Math.floor(rnd() * 13), a = rnd() * Math.PI * 2; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), rnd() * 6.28, 1 / f]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let dx = 0, dy = 0;
    for (const [fx, fy, p, amp] of waves) { const c = Math.cos((x * fx + y * fy) / n * Math.PI * 2 + p) * amp; dx += c * fx; dy += c * fy; }
    const l = Math.hypot(dx * 0.05, dy * 0.05, 1), i = (y * n + x) * 4;
    data[i] = 127.5 + dx * 0.05 / l * 127.5; data[i + 1] = 127.5 + dy * 0.05 / l * 127.5; data[i + 2] = 127.5 + 127.5 / l; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

function waterFloor(scene, s) {
  const water = new Water(new THREE.PlaneGeometry(60, 60), { textureWidth: 1024, textureHeight: 1024, waterNormals: ripples(), sunDirection: new THREE.Vector3(...s.key[2]).normalize(), sunColor: '#a9dfea', waterColor: '#1c8aa3', distortionScale: 0.5, fog: true });
  water.material.uniforms.size.value = 46; water.rotation.x = -Math.PI / 2; water.position.y = -0.5; scene.add(water);
  scene.fog = new THREE.Fog(s.bg[0], 5, 19); sky(scene, s.bg);
  return water;
}

// The sky is lightest at the horizon and the fog has that same color, so water and sky meet without a line.
function sky(scene, [horizon, zenith]) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d'), r = g.createLinearGradient(0, 0, 0, 512);
  r.addColorStop(0, zenith); r.addColorStop(0.26, zenith); r.addColorStop(0.5, horizon); r.addColorStop(1, horizon); g.fillStyle = r; g.fillRect(0, 0, 4, 512);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(24, 48, 32), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false })));
}

// Clear bubbles rising around the product. Only their reflections are added, so texts stay readable.
function bubbles(scene) {
  const group = new THREE.Group(); let k = 23; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, geo = new THREE.SphereGeometry(1, 40, 28);
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2, d = 0.62 + rnd() * 1.5, r = 0.012 + rnd() ** 3 * 0.09;
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0, iridescence: 1, iridescenceIOR: 1.35, envMapIntensity: 1.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.scale.setScalar(r); m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.userData = { p: rnd(), v: 0.05 + rnd() * 0.07, x: m.position.x, w: rnd() * 6 }; group.add(m);
  }
  scene.add(group); return group;
}

function gradient([inner, outer]) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  const r = g.createRadialGradient(512, 560, 40, 512, 560, 640); r.addColorStop(0, inner); r.addColorStop(1, outer);
  g.fillStyle = r; g.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// The floor melts into the background, so there is no visible horizon.
function fadeOut() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const r = g.createRadialGradient(256, 256, 10, 256, 256, 256); r.addColorStop(0, '#fff'); r.addColorStop(0.12, '#ddd'); r.addColorStop(0.42, '#000'); r.addColorStop(1, '#000');
  g.fillStyle = r; g.fillRect(0, 0, 512, 512); return new THREE.CanvasTexture(c);
}

export function buildSet(scene, renderer, recipe) {
  const s = SETS[recipe.style];
  const env = new THREE.Scene(); env.background = new THREE.Color(s.bg[1]);
  // A photographed studio gives soft, believable reflections. The panels add the light of each style.
  const room = new THREE.Mesh(new THREE.SphereGeometry(12, 48, 32), new THREE.MeshBasicMaterial({ map: studioLight(), color: new THREE.Color(s.key[0]).multiplyScalar(s.studio ?? 0.55), side: THREE.BackSide })); env.add(room);
  for (const [color, power, pos, size] of [...s.panels, ['#ffffff', 1.2, [0, -3, 1.6], [5, 2]]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer); const target = pm.fromScene(env, 0.02); pm.dispose(); freeObjects(env);
  scene.environment = target.texture; scene.environmentIntensity = s.env;
  scene.background = gradient(s.bg);
  const water = s.water && waterFloor(scene, s); const foam = water && bubbles(scene);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: s.floor, roughness: s.floorRough, metalness: 0.1, alphaMap: fadeOut(), transparent: true, opacity: s.mirror || 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.5; floor.receiveShadow = true; if (!water) scene.add(floor);
  const key = new THREE.DirectionalLight(...s.key.slice(0, 2)); key.position.set(...s.key[2]); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.blurSamples = 20; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 10 }); scene.add(key);
  const rim = new THREE.DirectionalLight(...s.rim.slice(0, 2)); rim.position.set(...s.rim[2]); scene.add(rim);
  scene.add(new THREE.AmbientLight('#ffffff', s.ambient));
  let bokeh = null;
  if (s.bokeh) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(0.86, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c); bokeh = new THREE.Group(); let k = 9;
    const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < s.bokeh; i++) {
      const color = [recipe.brand.color, s.key[0], s.rim[0]][i % 3];
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0.08 + rnd() * 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
      const a = Math.PI * (1 + rnd()); sp.position.set(Math.cos(a) * (3 + rnd() * 2.5), -0.2 + rnd() * 2.6, Math.sin(a) * (3 + rnd() * 2.5));
      sp.scale.setScalar(0.07 + rnd() * 0.24); sp.userData = { y: sp.position.y, p: rnd() * 6 }; bokeh.add(sp);
    }
    scene.add(bokeh);
  }
  return { env: s.env, key, keyPower: s.key[1], mirror: !!s.mirror, ink: s.ink, back: s.bg, exposure: s.exposure, update(t, talking) { if (water) { water.material.uniforms.time.value = t * 0.35; foam.children.forEach((b) => { const u = b.userData, h = (u.p + t * u.v) % 1; b.position.y = -0.5 + h * 1.5; b.position.x = u.x + Math.sin(t * 1.3 + u.w) * 0.02; b.material.opacity = Math.min(1, h * 8, (1 - h) * 5); b.visible = !talking || b.position.z < -0.35; }); } bokeh?.children.forEach((b) => { b.position.y = b.userData.y + Math.sin(t * 0.5 + b.userData.p) * 0.08; }); }, dispose: () => target.dispose() };
}
