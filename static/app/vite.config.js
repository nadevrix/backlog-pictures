// Build of the panel. Forge serves the result from dist (see "resources" in manifest.yml).
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Paths are relative because Forge serves the panel from its own address. The dev server may read ../.. because the
// panel imports the shared rules from the src folder at the root. "sim" runs the panel outside Jira, with a small stand-in for the Forge bridge.
export default defineConfig(({ mode }) => ({
  base: './',
  resolve: { alias: mode === 'sim' ? { '@forge/bridge': fileURLToPath(new URL('./src/sim/bridge.js', import.meta.url)) } : {} },
  server: { port: 5190, strictPort: true, fs: { allow: ['../..'] } },
  build: { outDir: 'dist', chunkSizeWarningLimit: 2000 },
}));
