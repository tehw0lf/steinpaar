import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { LICENSE_FILE, serviceWorkerLicenses } from "./tools/vite-licenses.ts";

export default defineConfig({
  build: {
    sourcemap: true,
    license: { fileName: LICENSE_FILE },
  },
  plugins: [
    svelte(),
    serviceWorkerLicenses(),
    VitePWA({
      // neue Versionen meldet die App selbst, siehe `src/lib/update.ts`
      registerType: "prompt",
      includeAssets: ["icons/icon.svg"],
      manifest: {
        id: "/",
        name: "Steinpaar – Mahjong-Solitaire",
        short_name: "Steinpaar",
        description: "Mahjong-Solitaire: kostenlos, werbefrei und offline spielbar.",
        lang: "de",
        categories: ["games"],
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
        shortcuts: [
          {
            name: "Fortsetzen",
            description: "Die laufende Partie weiterspielen",
            url: "/?continue",
            icons: [{ src: "icons/icon-192.png", sizes: "192x192", type: "image/png" }],
          },
          {
            name: "Daily",
            description: "Das Brett des Tages",
            url: "/?daily",
            icons: [{ src: "icons/icon-192.png", sizes: "192x192", type: "image/png" }],
          },
        ],
        // erzeugt mit `tools/screenshots.ts`
        screenshots: [
          {
            src: "screenshots/start.png",
            sizes: "720x1440",
            type: "image/png",
            form_factor: "narrow",
            label: "Start mit Spielen, Level, Modi und Einstellungen",
          },
          {
            src: "screenshots/brett.png",
            sizes: "720x1440",
            type: "image/png",
            form_factor: "narrow",
            label: "Spielbrett mit Hilfen",
          },
        ],
      },
      workbox: {
        // Alles Statische cachen – das Spiel läuft komplett offline
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}", LICENSE_FILE],
        // die sieht nur der Installationsdialog
        globIgnores: ["screenshots/**"],
      },
    }),
  ],
});
