import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // During development, the browser calls /api/... on Vite, and Vite forwards it to Express.
    proxy: { '/api': 'http://localhost:3002' },
  },
  test: {
    globals: true,
    environment: 'node',
  },
});
