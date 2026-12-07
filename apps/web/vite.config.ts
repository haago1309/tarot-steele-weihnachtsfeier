import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";

// Sichtbare Build-Kennung (nur im Demo-Badge), z. B. "23d806c · 07.12. 11:40"
const commit = (() => {
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return "lokal";
  }
})();
const stamp = new Date().toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

export default defineConfig({
  // Relative Pfade, damit der Build unter jedem geheimen BASE_PATH funktioniert
  base: "./",
  plugins: [react()],
  define: { __BUILD__: JSON.stringify(`${commit} · ${stamp}`) },
  server: {
    host: true,
    proxy: { "/api": "http://localhost:8790" },
  },
  build: { chunkSizeWarningLimit: 1500 },
});
