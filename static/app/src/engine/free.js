// Releases what a scene holds on the graphics card. JavaScript does not do this by itself, so without it every new
// version of a video would keep the previous one in memory.
export function freeObjects(root) {
  root?.traverse((o) => {
    o.geometry?.dispose(); o.shadow?.dispose?.(); if (o.isInstancedMesh) o.dispose();
    for (const m of [].concat(o.material || [])) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) { u.value.renderTarget?.dispose(); u.value.dispose(); }
      m.dispose();
    }
  });
}
