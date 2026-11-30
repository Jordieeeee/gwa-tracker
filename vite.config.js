import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  root: 'client',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    // In development, the React app calls /api and Vite forwards it to Express.
    proxy: { '/api': 'http://localhost:3000' },
    // Windows locks images while they are being copied or open in a viewer, which
    // makes the watcher throw EBUSY. Static images don't need hot reload.
    watch: { ignored: ['**/public/**/*.{png,jpg,jpeg,gif,webp,ico}'] },
    fs: { allow: ['..'] }, // allow importing ../shared
  },
});
