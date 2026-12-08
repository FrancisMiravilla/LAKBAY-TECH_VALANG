import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// ndarray-ops (pulled in by @gltf-transform/functions through ndarray-pixels)
// runs `new Function(...)` on import, which our Content-Security-Policy blocks.
// The 3D converter never uses gltf-transform's pixel features, so swap these
// packages for stubs. See src/utils/ndarrayStub.js.
const ndarrayStub = fileURLToPath(new URL('./src/utils/ndarrayStub.js', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^ndarray(-pixels|-lanczos)?$/, replacement: ndarrayStub },
    ],
  },
})
