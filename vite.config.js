import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this project from /Delva-AI/.
// VITE_BASE_PATH can be overridden for a custom domain or another host.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH || '/Delva-AI/',
});
