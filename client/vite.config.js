
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,

  server: {
    host: "0.0.0.0",
    port: 5173
  },

  build: {
    outDir: resolve(__dirname, "../dist"),
    emptyOutDir: true
  }
});
