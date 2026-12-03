import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';


// https://vite.dev/config/
export default defineConfig({
  base: '/spiroai-pv/',
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        {
          src: 'web.config', // Path to web.config in your repo
          dest: '', // Copies directly to the root of the dist folder
        },
      ],
    }),
  ],
  server: {
    open: true,
    port: 5173,
    proxy: {
      '/auth-api': {
        target: 'https://tml-az-dev-cv-ori-be-app.azurewebsites.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/auth-api/, ''),
      },
    },
  },
});