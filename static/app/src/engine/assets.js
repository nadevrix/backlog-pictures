// Studio light and surface textures, all CC0 (see THIRD_PARTY_NOTICES.md). Loaded once and shared by every video.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import studio from '../assets/studio.hdr?url';

const files = import.meta.glob('../assets/*.jpg', { eager: true, query: '?url', import: 'default' });
const cache = {};

async function texture(name, map) {
  const url = files[`../assets/${name}-${map}.jpg`]; if (!url) return null;
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (map === 'color') t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function loadAssets() {
  cache.ready ||= (async () => {
    cache.studio = await new HDRLoader().loadAsync(studio); cache.studio.mapping = THREE.EquirectangularReflectionMapping;
    await Promise.all(['wood', 'marble', 'fabric', 'leather', 'metal'].map(async (n) => { const [map, normalMap, roughnessMap] = await Promise.all(['color', 'normal', 'rough'].map((m) => texture(n, m))); cache[n] = { map, normalMap, roughnessMap }; }));
  })();
  await cache.ready; return cache;
}

// A copy of the maps with its own scale, so the same surface fits large and small parts.
export function surface(name, repeat = [2, 2], strength = 1) {
  const out = {};
  for (const [k, t] of Object.entries(cache[name] || {})) if (t) { out[k] = t.clone(); out[k].repeat.set(...repeat); }
  if (out.normalMap) out.normalScale = new THREE.Vector2(strength, strength);
  return out;
}
export const studioLight = () => cache.studio;
