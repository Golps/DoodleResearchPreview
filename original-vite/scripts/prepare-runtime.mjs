import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
await mkdir(new URL('public/runtime/ort-1.22.0/', root), { recursive: true });
for (const variant of ['jsep']) {
  for (const ext of ['mjs', 'wasm']) {
    const name = `ort-wasm-simd-threaded.${variant}.${ext}`;
    await copyFile(fileURLToPath(new URL(`node_modules/onnxruntime-web/dist/${name}`, root)), fileURLToPath(new URL(`public/runtime/ort-1.22.0/${name}`, root)));
  }
}
