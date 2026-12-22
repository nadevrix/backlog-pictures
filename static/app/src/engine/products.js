// The products: six ready-made models (can, cup, bottle, jar, box, phone), objects built from the "parts" of a
// recipe, and the screen that shows attached images. Labels and prints are drawn on a 2D canvas and used as textures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { surface } from './assets.js';
import { SCREEN, partsBounds } from '../../../../src/shared/recipe.js';

// Every product is a group centred on the origin and 1 unit tall, unless it sets userData.halfHeight.
const FONT = '"Archivo Variable", Arial, sans-serif';
// A fixed seed gives the same "random" details every time a video is built, so preview and export match.
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
  return t;
}
const fit = (g, text, max, size, weight = 900) => { do { g.font = `${weight} ${size}px ${FONT}`; size -= 4; } while (g.measureText(text).width > max && size > 10); return size; };
const luminance = (hex) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
export const inkOn = (hex) => (luminance(hex) > 0.3 ? '#14130f' : '#ffffff');
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Emblem of the label: a disc in the accent color with a simple drawing cut out of it.
function emblem(g, r, brand) {
  g.fillStyle = brand.accent; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.clip();
  g.strokeStyle = g.fillStyle = brand.color; g.lineCap = 'round'; g.lineJoin = 'round';
  if (brand.motif === 'citrus') {
    g.lineWidth = r * 0.072; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18); g.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); g.stroke(); }
    g.lineWidth = r * 0.056; g.beginPath(); g.arc(0, 0, r * 0.88, 0, Math.PI * 2); g.stroke();
  } else if (brand.motif === 'leaf') {
    g.rotate(0.6); g.beginPath(); g.moveTo(0, -r * 0.72); g.bezierCurveTo(r * 0.72, -r * 0.3, r * 0.5, r * 0.5, 0, r * 0.62); g.bezierCurveTo(-r * 0.5, r * 0.5, -r * 0.72, -r * 0.3, 0, -r * 0.72); g.fill();
    g.strokeStyle = brand.accent; g.lineWidth = r * 0.06; g.beginPath(); g.moveTo(0, -r * 0.4); g.lineTo(0, r * 0.9); g.stroke();
  } else if (brand.motif === 'bolt') {
    g.beginPath(); [[0.16, -0.74], [-0.42, 0.1], [-0.04, 0.1], [-0.18, 0.74], [0.42, -0.14], [0.04, -0.14]].forEach(([x, y]) => g.lineTo(x * r, y * r)); g.closePath(); g.fill();
  } else if (brand.motif === 'sun') {
    g.beginPath(); g.arc(0, r * 0.28, r * 0.42, Math.PI, 0); g.fill(); g.lineWidth = r * 0.07; for (let k = 0; k < 7; k++) { const a = Math.PI + (k / 6) * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.56, r * 0.28 + Math.sin(a) * r * 0.56); g.lineTo(Math.cos(a) * r * 0.74, r * 0.28 + Math.sin(a) * r * 0.74); g.stroke(); }
    g.fillRect(-r * 0.74, r * 0.4, r * 1.48, r * 0.07);
  } else {
    g.lineWidth = r * 0.1; for (let k = -2; k <= 2; k++) { g.beginPath(); for (let x = -1.1; x <= 1.1; x += 0.04) g.lineTo(x * r, k * r * 0.33 + Math.sin(x * 5 + k * 0.7) * r * 0.1); g.stroke(); }
  }
}

// Attached images: "contain" keeps the whole logo, "cover" fills the area.
function contain(g, img, w, h) { const k = Math.min(w / img.width, h / img.height); g.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); }
function cover(g, img, x, y, w, h) { const k = Math.max(w / img.width, h / img.height), iw = w / k, ih = h / k; g.drawImage(img, (img.width - iw) / 2, (img.height - ih) / 2, iw, ih, x, y, w, h); }

function drawLabel(g, w, h, brand, repeats) {
  g.fillStyle = brand.color; g.fillRect(0, 0, w, h);
  const cw = w / repeats;
  if (brand.art) { for (let i = 0; i < repeats; i++) cover(g, brand.art, i * cw, 0, cw, h); return; }
  for (let i = 0; i < repeats; i++) {
    g.save(); g.beginPath(); g.rect(i * cw, 0, cw, h); g.clip(); g.translate(i * cw + cw / 2, 0);
    // Emblem on top, then the name, then the tagline on a band.
    g.fillStyle = brand.accent;
    g.save(); g.translate(0, h * 0.27); if (brand.mark) contain(g, brand.mark, cw * 0.62, h * 0.36); else emblem(g, cw * 0.25, brand); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = inkOn(brand.color);
    fit(g, brand.name, cw * 0.72, h * 0.27); g.fillText(brand.name, 0, h * 0.67);
    g.fillStyle = brand.accent; g.fillRect(-cw / 2, h * 0.8, cw, h * 0.2);
    if (brand.tagline) { g.fillStyle = inkOn(brand.accent); fit(g, brand.tagline, cw * 0.8, h * 0.07, 650); g.fillText(brand.tagline, 0, h * 0.89); }
    g.restore();
  }
}

// Water drops on the can. Black with additive blending: only their reflections are added, so they look clear.
function drops(radius, height, count) {
  const rnd = seeded(77);
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const o = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, s = 0.0022 + Math.pow(rnd(), 5) * 0.011;
    o.position.set(Math.cos(a) * radius, (rnd() - 0.5) * height, Math.sin(a) * radius);
    o.rotation.set(0, -a, 0); o.scale.set(s * 0.45, s * (1 + rnd() * 0.5), s);
    o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
  }
  return mesh;
}

function can(brand) {
  const g = new THREE.Group(), R = 0.262;
  const metal = new THREE.MeshStandardMaterial({ color: '#d9dcdf', metalness: 1, roughness: 0.34 });
  const tex = canvasTexture(4096, 1720, (c, w, h) => drawLabel(c, w, h, brand, 2));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.76, 128, 1, true), new THREE.MeshPhysicalMaterial({ map: tex, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }));
  body.rotation.y = -Math.PI / 2; // centre of the label faces the camera
  g.add(body);
  const v = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(v([[R, 0.38], [0.258, 0.4], [0.236, 0.445], [0.216, 0.478], [0.214, 0.486], [0.222, 0.492], [0.222, 0.5], [0.212, 0.502], [0.205, 0.494], [0.2, 0.47], [0, 0.47]]), 128), metal));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(v([[0, -0.47], [0.17, -0.475], [0.186, -0.5], [0.2, -0.498], [0.222, -0.46], [0.25, -0.405], [R, -0.38]]), 128), metal));
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 10, 40), metal); tab.rotation.x = Math.PI / 2; tab.scale.set(1, 1.5, 1); tab.position.set(0, 0.482, 0.03); g.add(tab);
  g.add(drops(R + 0.0008, 0.74, 900));
  return g;
}

function box(brand) {
  const g = new THREE.Group();
  const face = (w, h) => new THREE.MeshPhysicalMaterial({ map: canvasTexture(1400, Math.round(1400 * h / w), (c, a, b) => drawLabel(c, a, b, brand, 1)), roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const plain = new THREE.MeshPhysicalMaterial({ color: brand.accent, roughness: 0.5, clearcoat: 0.35 });
  g.add(new THREE.Mesh(new RoundedBoxGeometry(0.7, 1, 0.26, 4, 0.008), plain));
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.69, 0.99), face(0.69, 0.99)); m.position.z = s * 0.1306; if (s < 0) m.rotation.y = Math.PI; g.add(m); }
  return g;
}

function phone(brand) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new RoundedBoxGeometry(0.48, 1, 0.05, 8, 0.024), new THREE.MeshStandardMaterial({ color: '#2a2b2f', metalness: 0.9, roughness: 0.28 })));
  const screen = canvasTexture(920, 1960, (c, w, h) => {
    c.fillStyle = brand.color; c.fillRect(0, 0, w, h);
    c.fillStyle = brand.accent; c.beginPath(); c.roundRect(60, h * 0.42, w - 120, h * 0.38, 56); c.fill();
    c.fillStyle = inkOn(brand.color); c.textBaseline = 'middle'; fit(c, brand.name, w - 140, 210); c.fillText(brand.name, 66, h * 0.2);
    if (brand.tagline) { fit(c, brand.tagline, w - 140, 64, 600); c.fillText(brand.tagline, 70, h * 0.29); }
    c.fillStyle = inkOn(brand.accent); [0.62, 0.84, 0.4, 0.95, 0.72].forEach((v, i) => { const bh = h * 0.27 * v; c.beginPath(); c.roundRect(130 + i * 138, h * 0.76 - bh, 88, bh, 20); c.fill(); });
    c.fillStyle = inkOn(brand.color); c.beginPath(); c.roundRect(60, h * 0.85, w - 120, 140, 70); c.fill();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.446, 0.964), new THREE.MeshPhysicalMaterial({ color: '#000', emissive: '#fff', emissiveMap: screen, emissiveIntensity: 0.9, roughness: 0.08, clearcoat: 1 }));
  m.position.z = 0.0256; g.add(m);
  return g;
}

// Relief and roughness of a surface, without its color, so it can take any brand color.
const pick = (name, repeat, strength) => { const { map, ...rest } = surface(name, repeat, strength); map?.dispose(); return rest; };

function material(q, brand) {
  const color = q.color || brand.color;
  switch (q.material) {
    case 'matte': return new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
    case 'brushed_metal': return new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.62, ...pick('metal', [2, 2], 0.6) });
    case 'wood': return new THREE.MeshPhysicalMaterial({ color: q.color || '#ffffff', roughness: 0.8, clearcoat: 0.25, clearcoatRoughness: 0.4, ...surface('wood', [1, 1]) });
    case 'marble': return new THREE.MeshPhysicalMaterial({ color: q.color || '#ffffff', roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.06, ...surface('marble', [1, 1]) });
    case 'leather': return new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, ...pick('leather', [3, 3], 1.2) });
    case 'fabric': return new THREE.MeshPhysicalMaterial({ color, roughness: 1, sheen: 0.6, sheenRoughness: 0.5, ...pick('fabric', [3, 3], 1.2) });
    case 'metal': return new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.24 });
    case 'glass': return new THREE.MeshPhysicalMaterial({ color, roughness: 0.03, transparent: true, opacity: 0.35, clearcoat: 1, envMapIntensity: 2, side: THREE.DoubleSide });
    case 'light': return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2 });
    default: return new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
  }
}

// Rounds the corners of a turned profile. Real objects have no perfectly sharp edges, and rounded ones catch the light.
function soften(profile, r) {
  const out = [profile[0]];
  for (let i = 1; i < profile.length - 1; i++) {
    const p = profile[i], cut = (q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = Math.min(r / d, 0.48); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, a = cut(profile[i - 1]), b = cut(profile[i + 1]);
    for (let j = 0; j <= 5; j++) { const u = j / 5, v = 1 - u; out.push([v * v * a[0] + 2 * u * v * p[0] + u * u * b[0], v * v * a[1] + 2 * u * v * p[1] + u * u * b[1]]); }
  }
  out.push(profile.at(-1)); return out;
}
const turned = (profile, mat, r = 0.01) => new THREE.Mesh(new THREE.LatheGeometry(soften(profile, r).map(([x, y]) => new THREE.Vector2(x, y)), 128), mat);
const steel = (color = '#d5d8dc') => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.6, ...pick('metal', [3, 1], 0.5) });
const coated = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.45, ...pick('leather', [5, 5], 0.22) });
const plastic = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2 });
function label(r0, r1, y0, y1, brand, mat = {}) {
  const h = y1 - y0, w = Math.PI * (r0 + r1), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 128, 1, true), new THREE.MeshPhysicalMaterial({ map: canvasTexture(4096, Math.round(4096 * h / w), (c, a, b) => drawLabel(c, a, b, brand, 2)), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3, ...mat }));
  m.position.y = (y0 + y1) / 2; m.rotation.y = -Math.PI / 2; return m;
}

function cup(brand) {
  const g = new THREE.Group(), body = [[0, -0.5], [0.196, -0.5], [0.2, -0.485], [0.262, 0.34], [0.25, 0.34]], at = (y) => 0.2 + (y + 0.485) * 0.062 / 0.825;
  g.add(brand.art ? label(at(-0.47), at(0.34), -0.47, 0.34, brand) : turned(body, coated(brand.color)));
  g.add(turned([[0, -0.501], [0.199, -0.501], [0.2045, -0.485], [0.2068, -0.455], [0.2, -0.455]], steel(), 0.004));
  g.add(turned([[at(-0.33), -0.33], [at(-0.33) + 0.011, -0.325], [at(-0.12) + 0.011, -0.125], [at(-0.12), -0.12]], new THREE.MeshPhysicalMaterial({ color: brand.accent, roughness: 0.9, ...pick('leather', [6, 2], 1) }), 0.006));
  if (!brand.art) { const p = printed({ shape: 'lathe', profile: [[at(-0.1), -0.1], [at(0.32), 0.32]], print: brand.name, color: brand.color, span: 0.9 }, brand); if (p) { p.userData.label = true; g.add(p); } }
  g.add(turned([[0.24, 0.325], [0.272, 0.325], [0.278, 0.345], [0.276, 0.395], [0.262, 0.415], [0.252, 0.418], [0.243, 0.468], [0.23, 0.482], [0.2, 0.482], [0.19, 0.462], [0, 0.462]], plastic(brand.accent), 0.008));
  const tab = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.024, 0.15, 6, 0.011), plastic(brand.color)); tab.position.set(0, 0.474, 0.09); g.add(tab);
  return g;
}

function bottle(brand) {
  const g = new THREE.Group();
  g.add(turned([[0, -0.485], [0.1, -0.485], [0.125, -0.5], [0.148, -0.488], [0.15, -0.46], [0.15, 0.13], [0.142, 0.2], [0.09, 0.28], [0.054, 0.335], [0.052, 0.4], [0, 0.4]], new THREE.MeshPhysicalMaterial({ color: brand.color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }), 0.05));
  g.add(label(0.1515, 0.1515, -0.4, 0.09, brand));
  g.add(turned([[0.05, 0.352], [0.062, 0.352], [0.064, 0.36], [0.064, 0.49], [0.056, 0.5], [0, 0.5]], steel(brand.accent), 0.006));
  return g;
}

function jar(brand) {
  const g = new THREE.Group(), R = 0.46; g.userData.halfHeight = 0.355;
  g.add(turned([[0, -0.35], [R - 0.05, -0.355], [R, -0.31], [R, 0.09], [R - 0.03, 0.12], [0.38, 0.12]], new THREE.MeshPhysicalMaterial({ color: brand.color, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }), 0.045));
  if (brand.art) g.add(label(R + 0.002, R + 0.002, -0.27, 0.06, brand)); else { const p = printed({ shape: 'cylinder', size: [R * 2, 0.4], print: brand.name, color: brand.color, span: 0.62 }, brand); p.position.y = -0.11; p.userData.label = true; g.add(p); }
  g.add(turned([[0.4, 0.125], [R + 0.004, 0.125], [R + 0.01, 0.14], [R + 0.01, 0.33], [R - 0.01, 0.355], [0, 0.355]], steel(brand.accent), 0.014));
  return g;
}

// Radius of a turned profile at height y, on its outer side.
function radiusAt(profile, y) {
  let r = 0;
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if ((y - y0) * (y - y1) <= 0 && y0 !== y1) r = Math.max(r, r0 + (r1 - r0) * (y - y0) / (y1 - y0));
  }
  return r;
}

// Brand name printed on the front of a part. On round parts it follows the curve.
function printed(q, brand) {
  const ink = q.ink || inkOn(q.color || brand.color);
  const map = canvasTexture(2048, 640, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; if (brand.mark) { g.translate(w / 2, h / 2); contain(g, brand.mark, w * 0.94, h * 0.94); return; } fit(g, q.print, w * 0.94, h * 0.8); g.fillText(q.print, w / 2, h * 0.53); });
  const mat = new THREE.MeshPhysicalMaterial({ map, transparent: true, depthWrite: false, roughness: 0.35, clearcoat: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  const flat = 2048 / 640;
  if (q.shape === 'box') { const w = q.size[0] * 0.8, h = Math.min(w / flat, q.size[1] * 0.6), m = new THREE.Mesh(new THREE.PlaneGeometry(h * flat, h), mat); m.position.z = q.size[2] / 2 + 0.002 * q.size[2]; return m; }
  const ys = q.shape === 'lathe' ? q.profile.map((v) => v[1]) : [-q.size[1] / 2, q.size[1] / 2], lo = Math.min(...ys), hi = Math.max(...ys);
  const rad = (y) => (q.shape === 'lathe' ? radiusAt(q.profile, y) : q.size[0] / 2);
  const mid = lo + (hi - lo) * 0.54, r = rad(mid); if (!(r > 0)) return null;
  const arc = Math.min(1.9, ((hi - lo) * (q.span || 0.4) * flat) / r), h = (arc * r) / flat;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rad(mid + h / 2) * 1.006, rad(mid - h / 2) * 1.006, h, 64, 1, true, -arc / 2, arc), mat);
  m.position.y = mid; return m;
}

function custom(brand, parts) {
  const inner = new THREE.Group();
  for (const q of parts) {
    const [a, b, c] = q.size; let geo;
    if (q.shape === 'box') geo = new RoundedBoxGeometry(a, b, c, 4, Math.min(a, b, c) * 0.08);
    if (q.shape === 'cylinder') { const e = Math.min(a, b) * 0.04; geo = new THREE.LatheGeometry(soften([[0, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [0, b / 2]], e).map(([x, y]) => new THREE.Vector2(x, y)), 72); }
    if (q.shape === 'cone') geo = new THREE.ConeGeometry(a / 2, b, 72);
    if (q.shape === 'sphere') { geo = new THREE.SphereGeometry(0.5, 56, 40); geo.scale(a, b, c); }
    if (q.shape === 'torus') geo = new THREE.TorusGeometry(Math.max(0.01, a / 2 - b / 2), b / 2, 24, 90);
    if (q.shape === 'capsule') geo = new THREE.CapsuleGeometry(a / 2, Math.max(0.001, b - a), 14, 48);
    if (q.shape === 'lathe') geo = new THREE.LatheGeometry(soften(q.profile, Math.max(...q.profile.map((v) => v[0])) * 0.05).map(([x, y]) => new THREE.Vector2(x, y)), 96);
    const mat = material(q, brand); if (q.shape === 'lathe') mat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...q.at); m.rotation.set(...q.rotate.map(THREE.MathUtils.degToRad)); inner.add(m);
    const label = q.print && printed(q, brand); if (label) { label.userData.label = true; m.add(label); }
  }
  const bounds = new THREE.Box3().setFromObject(inner), size = bounds.getSize(new THREE.Vector3()), mid = bounds.getCenter(new THREE.Vector3());
  const b = partsBounds(parts), k = Math.min(1 / size.y, 0.95 / b.width);
  inner.position.set(-mid.x * k, -mid.y * k, -mid.z * k); inner.scale.setScalar(k);
  const g = new THREE.Group(); g.add(inner); g.userData.halfHeight = size.y * k / 2;
  return g;
}

// A large screen that shows an attached image. The whole image is visible, on a background of the brand color.
export function buildScreen(img, brand) {
  const g = new THREE.Group(), w = SCREEN; g.userData.halfHeight = 0.5;
  g.add(new THREE.Mesh(new RoundedBoxGeometry(w, 1, 0.045, 8, 0.02), new THREE.MeshPhysicalMaterial({ color: '#1b1d22', metalness: 0.6, roughness: 0.32, clearcoat: 0.6 })));
  const map = canvasTexture(2048, Math.round(2048 * 0.955 / (w - 0.045)), (c, a, b) => { c.fillStyle = brand.color; c.fillRect(0, 0, a, b); c.translate(a / 2, b / 2); if (img) contain(c, img, a, b); else { c.fillStyle = inkOn(brand.color); fit(c, brand.name, a * 0.7, b * 0.3); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(brand.name, 0, 0); } });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.045, 0.955), new THREE.MeshBasicMaterial({ map })); face.position.z = 0.0232; g.add(face);
  g.traverse((o) => { o.castShadow = true; }); return g;
}

export function buildProduct(recipe) {
  const g = { can, cup, bottle, jar, box, phone, custom }[recipe.product](recipe.brand, recipe.parts);
  g.userData.halfHeight ??= 0.5;
  g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.userData.label) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
