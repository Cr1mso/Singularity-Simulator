// Unit tests: bundles tests/*.test.ts with esbuild (already installed with Vite) and runs them with Node's test runner.
//   npm test
import { build } from "esbuild";
import { readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const dir = "tests", out = ".test-build";
rmSync(out, { recursive: true, force: true });
const entries = readdirSync(dir).filter((f) => f.endsWith(".test.ts")).map((f) => join(dir, f));
await build({ entryPoints: entries, outdir: out, bundle: true, platform: "node", format: "esm", outExtension: { ".js": ".mjs" }, logLevel: "warning", loader: { ".css": "empty" } });
const r = spawnSync(process.execPath, ["--test", ...readdirSync(out).map((f) => join(out, f))], { stdio: "inherit" });
process.exit(r.status ?? 1);
