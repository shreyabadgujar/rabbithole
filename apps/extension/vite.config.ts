import { crx } from "@crxjs/vite-plugin";
import react from "@vitejs/plugin-react";
import { build as esbuild } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import manifest from "./manifest.json" with { type: "json" };

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readabilityExtractorPlugin(): Plugin {
  const compileExtractor = async () => {
    await esbuild({
      entryPoints: [path.resolve(__dirname, "src/content/extract-readability.ts")],
      bundle: true,
      format: "iife",
      target: "chrome120",
      minify: true,
      outfile: path.resolve(__dirname, "public/extract.js"),
    });
  };

  return {
    name: "rabbithole-readability-extractor",
    async buildStart() {
      await compileExtractor();
    },
    async handleHotUpdate(ctx) {
      if (ctx.file.endsWith("extract-readability.ts")) {
        await compileExtractor();
      }
    },
  };
}

export default defineConfig({
  plugins: [readabilityExtractorPlugin(), react(), crx({ manifest })],
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173,
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
