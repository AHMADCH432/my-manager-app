import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: "MY MANAGER",
          short_name: "MY MANAGER",
          description: "Smart Expense Tracking with AI",
          theme_color: "#1E3A8A",
          background_color: "#F8FAFC",
          display: "standalone",
          orientation: "portrait",
          scope: "/",
          start_url: "/",
          icons: [
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "72x72",
              type: "image/png"
            },
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "96x96",
              type: "image/png"
            },
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "128x128",
              type: "image/png"
            },
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "144x144",
              type: "image/png"
            },
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "152x152",
              type: "image/png"
            },
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "192x192",
              type: "image/png"
            },
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "384x384",
              type: "image/png"
            },
            {
              src: "https://cdn-icons-png.flaticon.com/512/2830/2830284.png",
              sizes: "512x512",
              type: "image/png"
            }
          ]
        },
      })
    ],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      host: '0.0.0.0',
    },
  };
});
