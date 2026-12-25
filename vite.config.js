import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from the root of merry.brinker.design (deployed to the host's /merry folder).
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: { port: 5174 },
  // Flat dist/: the deploy's SFTP action can't create subfolders on the host.
  build: { assetsDir: '' },
  // Shown in the app so a deploy is easy to confirm on the phone.
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC') },
});
