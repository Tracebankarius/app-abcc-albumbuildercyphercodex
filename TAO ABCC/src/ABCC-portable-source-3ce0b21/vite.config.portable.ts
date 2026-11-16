import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

/**
 * Portable frontend build for owner-controlled hosting.
 * This intentionally excludes managed-runtime and debug-collector plugins.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist-portable/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("music-metadata") || id.includes("strtok3") || id.includes("file-type")) return "audio-metadata";
          if (id.includes("@trpc") || id.includes("@tanstack")) return "data-client";
          if (id.includes("@radix-ui")) return "ui-primitives";
          if (id.includes("lucide-react")) return "icons";
          if (id.includes("react") || id.includes("scheduler") || id.includes("wouter")) return "framework";
          return "vendor";
        },
      },
    },
  },
  server: {
    host: true,
  },
});
