import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// `npm run build` makes a normal web build in dist/.
// `npm run build:artifact` inlines everything into one HTML file (dist-artifact/) for sharing as a link.
export default defineConfig(({ mode }) => ({
  plugins: mode === "artifact" ? [react(), viteSingleFile()] : [react()],
  build: { outDir: mode === "artifact" ? "dist-artifact" : "dist" },
}));
