import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// DELVA is built into the FlowvaCanvas GitHub Pages deployment.
// VITE_BASE_PATH can be overridden for a custom domain or another host.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH || '/flowva-editor/delva/',
});
