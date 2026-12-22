// The 3D engine: builds the scene of a recipe with Three.js and draws any moment of it on a canvas.
// The layout comes from the shared layoutScene, the same one the server reviews, so what the review measures is what
// gets drawn. Texts and the DRAFT mark are a flat layer ("hud") drawn over the 3D picture.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CATALOG, duration, layoutScene } from '../../../../src/shared/recipe.js';
import { buildProduct, buildScreen, contrast, inkOn } from './products.js';
import { buildSet } from './sets.js';
import { loadAssets } from './assets.js';
import { buildHost, lineFor } from './host.js';
import { freeObjects } from './free.js';

const FONT = '"Archivo Variable", Arial, sans-serif';
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const out = (x) => 1 - Math.pow(1 - clamp01(x), 4);
const lerp = (a, b, k) => a + (b - a) * k;
function bounce(x) { x = clamp01(x); const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; }

// Last touch on every frame: directional blur during the whip between scenes, darker corners and fine grain.
const FINISH = {
  uniforms: { tDiffuse: { value: null }, whip: { value: 0 }, corners: { value: 0.3 }, grain: { value: 0.03 }, time: { value: 0 } },
  vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float whip, corners, grain, time; varying vec2 v;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec3 c = texture2D(tDiffuse, v).rgb;
      if (whip > 0.001) { c = vec3(0.0); float j = hash(gl_FragCoord.xy) - 0.5; for (int i = 0; i < 20; i++) c += texture2D(tDiffuse, clamp(v + vec2((float(i) + j) / 19.0 - 0.5, 0.0) * whip * 0.34, 0.001, 0.999)).rgb; c /= 20.0; }
      c *= 1.0 - corners * smoothstep(0.35, 0.95, length((v - 0.5) * vec2(1.1, 1.0)) * 1.25);
      c += (hash(gl_FragCoord.xy + fract(time) * 917.0) - 0.5) * grain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.pause(); this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => this.onRestored?.());
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.autoClear = false;
  }

  // scale: 1 for export, less for a light preview. draft: text of the mark shown while approvals are pending.
  async load(recipe, { scale = 1, draft = '', images = {} } = {}) {
    await loadAssets();
    recipe = { ...recipe, brand: { ...recipe.brand, mark: images[recipe.brand.logo], art: images[recipe.brand.artwork] } };
    await Promise.all(['900 80px', '650 40px'].map((f) => document.fonts.load(`${f} "Archivo Variable"`)));
    this.dispose();
    this.recipe = recipe; this.duration = duration(recipe);
    [this.width, this.height] = CATALOG.formats[recipe.format].map((v) => Math.round(v * scale / 2) * 2);
    this.renderer.setPixelRatio(1); this.renderer.setSize(this.width, this.height, false);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(26, this.width / this.height, 0.05, 40);
    this.set = buildSet(this.scene, this.renderer, recipe);
    this.renderer.toneMappingExposure = this.set.exposure;
    this.product = buildProduct(recipe); this.objects = new Map([['', this.product]]); // what each scene shows: the product or a screen with an image
    for (const { image } of recipe.scenes) if (image && !this.objects.has(image)) this.objects.set(image, buildScreen(images[image], recipe.brand));
    this.objects.forEach((o) => this.scene.add(o));
    this.mirror = this.set.mirror ? this.product.clone() : null; if (this.mirror) { this.mirror.traverse((o) => { o.castShadow = o.receiveShadow = false; }); this.scene.add(this.mirror); }
    this.host = recipe.scenes.some((s) => s.say) ? buildHost(recipe.brand) : null; if (this.host) this.scene.add(this.host.group);
    const target = new THREE.WebGLRenderTarget(this.width, this.height, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(this.width / 2, this.height / 2), recipe.style === 'daylight' ? 0 : 0.12, 0.45, 2.2));
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(FINISH); this.finish.uniforms.corners.value = recipe.style === 'daylight' ? 0.14 : 0.34; this.composer.addPass(this.finish);
    const aspect = this.width / this.height;
    this.hud = new THREE.Scene(); this.hudCam = new THREE.OrthographicCamera(0, aspect, 1, 0, -1, 1);
    this.shots = []; let start = 0;
    for (let s of recipe.scenes) {
      const layout = layoutScene(recipe, s);
      if (s.camera === 'macro' && layout.boxes.length) { const shade = this.#shade(layout, aspect); shade.visible = false; this.hud.add(shade); s = { ...s, shade }; }
      const texts = layout.boxes.map((b) => this.#text(b)); texts.forEach((t) => this.hud.add(t.group));
      this.shots.push({ ...s, start, layout, words: texts, line: s.say ? lineFor(s) : null }); start += s.seconds;
    }
    if (draft) this.hud.add(this.#draftMark(draft, aspect));
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(aspect * 2, 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, depthTest: false })); this.fade.renderOrder = 9; this.hud.add(this.fade);
    this.seek(0);
  }

  // Close-ups fill the frame with the product, so their texts get a soft shade of the set color behind them.
  #shade(layout, aspect) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), b = layout.boxes, side = !layout.tall;
    const zone = b[0].zone, from = side ? (zone === 'right' ? [256, 0] : [0, 0]) : (zone === 'low' ? [0, 256] : [0, 0]), to = side ? (zone === 'right' ? [70, 0] : [186, 0]) : (zone === 'low' ? [0, 120] : [0, 130]);
    const color = new THREE.Color(this.set.back[this.set.ink === '#ffffff' ? 1 : 0]).getStyle(), r = g.createLinearGradient(...from, ...to);
    r.addColorStop(0, color); r.addColorStop(0.45, color); r.addColorStop(1, color.replace('rgb(', 'rgba(').replace(')', ',0)')); g.fillStyle = r; g.globalAlpha = 0.9; g.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(aspect, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, toneMapped: false })); m.position.set(aspect / 2, 0.5, 0); m.renderOrder = 1; return m;
  }

  #draftMark(text, aspect) {
    const h = 0.05, c = document.createElement('canvas'), px = this.height; c.height = Math.ceil(h * px); c.width = Math.ceil(Math.min(aspect * 0.9, text.length * h * 0.34 + 0.06) * px);
    const g = c.getContext('2d'); g.fillStyle = '#B3261E'; g.fillRect(0, 0, c.width, c.height);
    let size = c.height * 0.5; do { g.font = `650 ${size}px ${FONT}`; size -= 1; } while (g.measureText(text).width > c.width * 0.92 && size > 6);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height * 0.54);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(c.width / px, h), new THREE.MeshBasicMaterial({ map, depthTest: false, transparent: true, toneMapped: false }));
    m.position.set(aspect / 2, 1 - h / 2, 0.2); m.renderOrder = 10; return m;
  }

  // One texture per line, so lines can rise in one after another.
  #text(b) {
    const group = new THREE.Group(), px = this.height, lines = [];
    const { color, accent } = this.recipe.brand, back = this.set.back;
    // The price takes a brand color only if it stays easy to read on this set.
    const bright = [color, accent].find((c) => back.every((x) => contrast(c, x) >= 4)) || this.set.ink;
    // Same for the button: it uses the brand color that stands out more from the set.
    const stands = (c) => Math.min(...back.map((x) => contrast(c, x))), button = stands(color) >= 2 || stands(color) >= stands(accent) ? color : accent;
    const spoken = b.role === 'caption', cta = b.role === 'cta' || spoken, ink = spoken ? '#ffffff' : cta ? inkOn(button) : b.role === 'price' ? bright : this.set.ink;
    const plane = (w, h, draw) => {
      const c = document.createElement('canvas'); c.width = Math.ceil(w * px); c.height = Math.ceil(h * px); draw(c.getContext('2d'), c.width, c.height);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
    };
    if (cta) { const p = plane(b.w, b.h, (g, w, h) => { g.fillStyle = spoken ? 'rgba(12,14,18,0.78)' : button; g.beginPath(); g.roundRect(0, 0, w, h, h * 0.18); g.fill(); }); p.position.set(b.x + b.w / 2, 1 - b.y - b.h / 2, 0); group.add(p); lines.push({ m: p }); }
    b.lines.forEach((text, i) => {
      const h = b.size * 1.5, w = b.maxW + 0.06;
      const m = plane(w, h, (g, cw, ch) => {
        let size = b.size * px; const weight = b.role === 'detail' || spoken ? 650 : 900;
        g.font = `${weight} ${size}px ${FONT}`; const mw = g.measureText(text).width, max = b.maxW * px; if (mw > max) { size *= max / mw; g.font = `${weight} ${size}px ${FONT}`; }
        g.letterSpacing = `${b.role === 'detail' ? 0 : -0.018 * size}px`; g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = b.align === 'left' && !cta ? 'left' : 'center';
        g.fillText(text, g.textAlign === 'left' ? 0.01 * px : cw / 2, ch / 2);
      });
      const y = 1 - (b.y + b.pad * 0.7 + b.lh * (i + 0.5));
      m.position.set(b.align === 'left' && !cta ? b.x + w / 2 - 0.01 : b.x + b.w / 2, y, 0.1); m.renderOrder = 2; group.add(m); lines.push({ m, line: true });
    });
    return { group, lines, at: b.at, size: b.size };
  }

  // Draws the exact frame for time t. No state is kept between frames, so preview and export are identical.
  seek(t) {
    t = Math.min(this.duration - 1e-4, Math.max(0, t)); this.time = t;
    const s = this.shots.findLast((x) => t >= x.start), k = t - s.start, u = k / s.seconds, e = smooth(u);
    const p = this.objects.get(s.image) || this.product; this.objects.forEach((o) => { o.visible = o === p; }); if (this.mirror) this.mirror.visible = p === this.product;
    const floorY = -0.5 + p.userData.halfHeight; let y = floorY;
    const spin = s.motion === 'spin' ? lerp(-0.75, 0.55, u) * (s.image ? 0.3 : 1) : -0.1 + Math.sin(k * 0.6) * 0.1;
    p.rotation.set(0, spin, 0);
    if (s.motion === 'drop') { const b = clamp01(k / 1.15); y += (1 - bounce(b)) * 1.7; p.rotation.z = (1 - b) * 0.32; }
    if (s.motion === 'float') { y += 0.07 + Math.sin(k * 1.5) * 0.022; p.rotation.z = Math.sin(k * 1.1) * 0.035; }
    p.position.set(0, y, 0);
    if (this.mirror) { this.mirror.position.set(0, -1 - y, 0); this.mirror.rotation.set(0, p.rotation.y, -p.rotation.z); this.mirror.scale.set(1, -1, 1); }
    const box = s.layout.product, half = Math.tan(THREE.MathUtils.degToRad(13)), tallness = p.userData.halfHeight * 2, dist = tallness / (2 * half * box.h);
    let a = 0, el = 0.12, d = dist, ty = 0;
    if (s.camera === 'orbit') { a = lerp(-0.55, 0.45, e); el = lerp(0.2, 0.1, e); }
    if (s.camera === 'push_in') { a = lerp(0.35, 0.1, e); d = dist * lerp(1.32, 0.98, out(u)); el = 0.14; }
    if (s.camera === 'macro') { a = lerp(-0.7, 0.35, u); ty = lerp(0.2, -0.05, e); el = 0.05; }
    if (s.camera === 'hero') { a = lerp(-0.12, 0.06, u); el = 0.015; d = dist * lerp(1.04, 1, e); }
    if (s.camera === 'top_down') { el = lerp(1.05, 0.14, out(u)); a = lerp(0.5, 0, out(u)); }
    if (s.image) { a *= 0.45; ty = 0; }
    if (s.say) { a *= 0.3; el = Math.min(el, 0.12); ty = 0; }
    // Whip between scenes: this one leaves fast to one side and the next one arrives from the other.
    const i = this.shots.indexOf(s), leave = i < this.shots.length - 1 ? clamp01((k - s.seconds + 0.16) / 0.16) ** 2 : 0, arrive = i ? (1 - clamp01(k / 0.34)) ** 3 : 0;
    const slide = (i % 2 ? -1 : 1) * leave * 0.55 + (i % 2 ? -1 : 1) * -arrive * -0.55; a += slide * 0.5;
    this.finish.uniforms.whip.value = Math.max(leave, arrive); this.finish.uniforms.time.value = t;
    // Reflections travel over the product during each scene, and the lights come up at the start.
    const lights = smooth(t / 0.9); this.scene.environmentRotation.set(0, i * 0.5 + lerp(-0.55, 0.65, u), 0);
    this.scene.environmentIntensity = this.set.env * lerp(0.25, 1, lights); this.set.key.intensity = this.set.keyPower * lerp(0.1, 1, lights);
    if (this.host) {
      const g = this.host.group; g.visible = !!s.say;
      if (s.say) { const unit = tallness / box.h, x = (s.layout.host.cx - box.cx) * unit, hop = this.host.pose(k, s.line, 1); g.scale.setScalar(s.layout.host.h * unit); g.position.set(Math.cos(a) * x, -0.5 + hop * g.scale.y, -Math.sin(a) * x); g.rotation.y = a; }
    }
    const c = this.camera, base = floorY; c.position.set(Math.sin(a) * Math.cos(el) * d, base + ty + Math.sin(el) * d, Math.cos(a) * Math.cos(el) * d); c.lookAt(0, base + ty, 0);
    c.setViewOffset(this.width, this.height, (0.5 - box.cx / s.layout.aspect + slide) * this.width, (0.5 - box.cy) * this.height, this.width, this.height);
    this.set.update(t, !!s.say);
    for (const shot of this.shots) if (shot.shade) { shot.shade.visible = shot === s; shot.shade.material.opacity = out(k / 0.5); }
    for (const shot of this.shots) for (const w of shot.words) {
      w.group.visible = shot === s && k >= w.at; if (!w.group.visible) continue;
      w.lines.forEach((l, i) => { const inn = out((k - w.at - i * 0.09) / 0.55), exit = shot === this.shots.at(-1) ? 0 : smooth((k - s.seconds + 0.28) / 0.28); l.m.material.opacity = Math.min(1, inn * 3) * (1 - exit); if (l.line) l.m.material.map.offset.y = (1 - inn) * 0.9 - exit * 0.4; else l.m.scale.set(lerp(0.7, 1, inn), lerp(0.7, 1, inn), 1); });
    }
    this.fade.material.opacity = Math.max(1 - t / 0.35, 0);
    this.composer.render();
    this.renderer.setRenderTarget(null); this.renderer.clearDepth(); this.renderer.render(this.hud, this.hudCam);
  }

  play(onTick) { this.pause(); let last = performance.now(); const step = (n) => { let t = this.time + (n - last) / 1000; last = n; if (t >= this.duration - 0.001) t = 0; this.seek(t); onTick?.(t); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
  pause() { cancelAnimationFrame(this.raf); this.raf = 0; }
  get playing() { return !!this.raf; }

  dispose() {
    this.pause();
    freeObjects(this.scene); freeObjects(this.hud);
    this.scene?.background?.dispose?.(); this.set?.dispose(); for (const pass of this.composer?.passes || []) pass.dispose?.();
    this.composer?.dispose(); this.renderer.renderLists.dispose(); this.scene = this.hud = this.set = this.composer = null;
  }
}
