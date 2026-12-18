import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": { target: process.env.ZEVS_API_TARGET || "http://localhost:8080", changeOrigin: true } },
  },
  build:
    mode === "demo"
      ? {
          outDir: "dist-demo",
          assetsInlineLimit: 1000000,
          cssCodeSplit: false,
          rollupOptions: { output: { inlineDynamicImports: true } },
        }
      : {},
}));
