import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:3001",
      "/products": "http://127.0.0.1:3001",
      "/uploads": "http://127.0.0.1:3001",
      "/pdfs": "http://127.0.0.1:3001",
      "/fonts": "http://127.0.0.1:3001",
    },
  },
  build: { outDir: "dist", sourcemap: false },
});
