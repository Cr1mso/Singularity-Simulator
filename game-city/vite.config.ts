import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// The city version shares the engine, content and many UI pieces with the original game in ../src,
// and uses the packages installed at the repository root. Nothing in ../src is changed.
export default defineConfig(({ mode }) => ({
  plugins: mode === "artifact" ? [react(), viteSingleFile()] : [react()],
  resolve: { dedupe: ["react", "react-dom"] },
  server: { fs: { allow: [".."] } },
  build: { outDir: mode === "artifact" ? "dist-artifact" : "dist" },
}));
