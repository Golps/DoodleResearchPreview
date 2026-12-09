import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFile } from 'node:fs/promises';
const isolation = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };
export default defineConfig({
  base: process.env.DOODLE_BASE || "/",
  resolve:{alias:{'@':new URL('./src/game',import.meta.url).pathname}},
  plugins: [react(),tailwindcss(),{ name: 'local-ort-runtime', configureServer(server) {
    server.middlewares.use('/runtime', async (req, res, next) => {
      const file = req.url.split('?')[0].slice(1);
      if (!/^ort-wasm-simd-threaded\.(asyncify|jsep)\.(mjs|wasm)$/.test(file)) return next();
      try { const bytes = await readFile(new URL(`./public/runtime/${file}`, import.meta.url));
        res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        for (const [k,v] of Object.entries(isolation)) res.setHeader(k,v);
        res.end(bytes);
      } catch { next(); }
    });
  }}],
  server: { headers: isolation, hmr: false, watch:{ignored:['**/work/**','**/outputs/**','**/dist/**']} }, preview: { headers: isolation }, build: { outDir: process.env.DOODLE_OUT || "dist", sourcemap: false, rollupOptions:{input:{app:new URL('./index.html',import.meta.url).pathname}} }
});
