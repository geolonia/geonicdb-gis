import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  // %VITE_GEOLONIA_API_KEY% in index.html (script src) is replaced from process.env.
  // Fall back to YOUR-API-KEY so the HTML stays well-formed even when no .env.local is present.
  process.env.VITE_GEOLONIA_API_KEY =
    env.VITE_GEOLONIA_API_KEY || process.env.GEOLONIA_API_KEY || 'YOUR-API-KEY';

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 8080,
    },
  };
});
