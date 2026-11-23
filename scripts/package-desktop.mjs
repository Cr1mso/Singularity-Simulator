// Packages the built game (dist/) as a Windows desktop app with Electron:
//   npm run package:win      -> ../Builds/Singulator/Singulator.exe  (Game development\Builds\Singulator)
// Run `npm run setup:assets` first so the purchased city art is in public/vendor and therefore in dist/ (the local
// build includes it; it is never committed). The output folder is self-contained: copy it anywhere and run the exe.
//
// How: the Electron runtime from node_modules/electron/dist is copied, electron.exe becomes Singulator.exe, and the
// app (package.json, electron/main.cjs, dist/) is packed into resources/app.asar. (@electron/packager does the same,
// but its zip extraction hangs on this machine's Node version, so the steps are done here directly.)
import { createPackage } from "@electron/asar";
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.env.SINGULATOR_BUILD_DIR || join(root, "..", "Builds"));
const target = join(out, "Singulator");
const runtime = join(root, "node_modules", "electron", "dist");
if (!existsSync(join(root, "dist", "index.html"))) { console.error("Build first: npm run build"); process.exit(1); }
if (!existsSync(join(runtime, "electron.exe"))) { console.error("Electron runtime missing in node_modules/electron/dist (run: node node_modules/electron/install.js, or unzip Electron's cached zip there)."); process.exit(1); }
if (!existsSync(join(root, "dist", "vendor", "american-blocks", "manifest", "buildings.json"))) console.warn("WARNING: dist/ has no American Blocks art (run npm run setup:assets, then npm run build). The city sections will be empty.");

// stage the app: just its package.json, the Electron main process and the built game
const stage = join(root, ".desktop-stage");
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
writeFileSync(join(stage, "package.json"), JSON.stringify({ name: "singulator", productName: "Singulator", version: pkg.version, description: "Singularity Simulator", main: "electron/main.cjs", private: true }, null, 2));
cpSync(join(root, "electron"), join(stage, "electron"), { recursive: true });
cpSync(join(root, "dist"), join(stage, "dist"), { recursive: true });

// saves live in %APPDATA%\Singulator, not in this folder, so replacing the build never touches them
const tmp = target;
rmSync(join(out, ".packaging"), { recursive: true, force: true, maxRetries: 5 });
rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
mkdirSync(tmp, { recursive: true });
cpSync(runtime, tmp, { recursive: true });
rmSync(join(tmp, "resources", "default_app.asar"), { force: true });
renameSync(join(tmp, "electron.exe"), join(tmp, "Singulator.exe"));
await createPackage(stage, join(tmp, "resources", "app.asar"));
writeFileSync(join(tmp, "README.txt"), [
  "Singularity Simulator (Singulator) for Windows",
  "",
  "Double-click Singulator.exe to play. No browser, internet or install needed.",
  "F11 or Alt+Enter: fullscreen. The window remembers its size and place.",
  "",
  "Saves, settings and your profile are kept in %APPDATA%\\Singulator (not in this folder),",
  "so you can replace or move this folder without losing them.",
  "Settings -> General -> Save file: export your save to a .json file, or import one",
  "(also works in the browser version, to move a browser save into the desktop game).",
  "",
  "City art: American Blocks 1.2 by THET1ME, used under its licence (do not redistribute the art separately).",
].join("\r\n"));
rmSync(stage, { recursive: true, force: true });
console.log("Desktop build: " + join(target, "Singulator.exe"));
