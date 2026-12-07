import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative Pfade, damit der Build unter jedem geheimen BASE_PATH funktioniert
  base: "./",
  plugins: [react()],
  server: {
    host: true,
    proxy: { "/api": "http://localhost:8080" },
  },
  build: { chunkSizeWarningLimit: 1500 },
});
