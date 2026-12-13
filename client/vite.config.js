import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      // API: the Cloudflare Worker (cd worker && npm run dev). Set API_URL to use another one,
      // e.g. API_URL=http://localhost:5001 for the old Express server.
      '/api': {
        target: process.env.API_URL || 'http://localhost:8787',
        changeOrigin: true,
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  }
});
