import { defineConfig, defaultClientConditions } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the build works from the Android app's local files as well as the website
export default defineConfig({
  base: './',
  plugins: [react()],
  // the video check's engine file is shared with the photo check (downloaded once), so don't copy
  // onnxruntime's own 21 MB copy into the app
  resolve: { conditions: ['onnxruntime-web-use-extern-wasm', ...defaultClientConditions] },
  build: { outDir: 'dist', target: 'es2020' }
});
