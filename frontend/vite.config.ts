import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

// Cabeceras de seguridad del frontend. La cámara solo se permite en este mismo origen.
const CABECERAS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups", // el botón de Google abre una ventana
};
// CSP solo en la versión compilada (vite preview): en desarrollo, Vite inyecta scripts en línea.
// 'wasm-unsafe-eval' lo necesitan MediaPipe y ONNX (modelos locales); nada de la cámara sale de aquí.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob: https://*.googleusercontent.com",
  "media-src 'self' blob: mediastream:",
  "connect-src 'self' https://accounts.google.com/gsi/",
  "frame-src https://accounts.google.com/gsi/",
  "worker-src 'self' blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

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
            // Fotos de los mundos: quedan guardadas tras verlas una vez (sesiones sin internet)
            urlPattern: ({ url }) => /\/imagenes\//.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "nb-imagenes-v1", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 120 } },
          },
          {
            urlPattern: ({ url }) => /\/(models|ort|mediapipe|piper)\//.test(url.pathname),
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
  preview: {
    port: 4173,
    headers: { ...CABECERAS, "X-Frame-Options": "DENY", "Content-Security-Policy": CSP },
    proxy: {
      "/api": {
        target: process.env.BACKEND_URL ?? "http://127.0.0.1:8000",
        changeOrigin: true,
        rewrite: (ruta) => ruta.replace(/^\/api/, ""),
        cookiePathRewrite: { "/auth": "/api/auth" },
      },
    },
  },
  server: {
    port: 5173,
    headers: CABECERAS,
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
