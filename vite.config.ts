import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  build: {
    sourcemap: true,
  },
  plugins: [
    svelte(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon.svg"],
      manifest: {
        name: "Steinpaar – Mahjong-Solitaire",
        short_name: "Steinpaar",
        description: "Mahjong-Solitaire: kostenlos, werbefrei und offline spielbar.",
        lang: "de",
        start_url: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#1f6f5c",
        theme_color: "#1f6f5c",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Alles Statische cachen – das Spiel läuft komplett offline
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
      },
    }),
  ],
});
