import { defineConfig } from 'vite';
export default defineConfig({
  server: { proxy: { '/api': { target: process.env.ARON_API_URL || 'http://127.0.0.1:3001' }, '/uploads': { target: process.env.ARON_API_URL || 'http://127.0.0.1:3001' } } },
});
