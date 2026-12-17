import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,

  server: {
    host: "0.0.0.0",
    port: 5173,

    fs: {
      allow: [fileURLToPath(new URL("../", import.meta.url))]
    },

    proxy: {
      "/socket.io": {
        target: "http://localhost:3000",
        ws: true
      }
    }
  },

  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022"
  }
});
