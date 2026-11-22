import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    // Service worker: la aplicación y los modelos de IA quedan en caché tras la primera carga.
    VitePWA({
      registerType: "autoUpdate",
      manifest: false,
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}"],
        navigateFallback: "/index.html",
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(models|ort|mediapipe)\//.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "nb-ia-v1",
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 30 },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    // Acepta cualquier nombre de host (un túnel como cloudflared o ngrok entra con su propio dominio)
    ...({ allowedHosts: true } as object), // versiones nuevas de Vite lo exigen; las antiguas lo ignoran
    // El navegador habla solo con este servidor y él reenvía /api al backend. Así un único túnel
    // en el puerto 5173 basta, la cookie de sesión es del mismo origen y no hace falta CORS.
    proxy: {
      "/api": {
        target: process.env.BACKEND_URL ?? "http://127.0.0.1:8000",
        changeOrigin: true,
        rewrite: (ruta) => ruta.replace(/^\/api/, ""),
        cookiePathRewrite: { "/auth": "/api/auth" },
      },
    },
  },
  optimizeDeps: { exclude: ["onnxruntime-web"] },
  worker: { format: "es" },
  test: { environment: "jsdom" },
});
