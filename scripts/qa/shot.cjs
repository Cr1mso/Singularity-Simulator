// node scripts/qa/shot.cjs <url path> <out.png> [width height]: a full-page screenshot of a dev page.
const path = require("node:path");
let pw; try { pw = require("playwright"); } catch { const { createRequire } = require("node:module"); pw = createRequire("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright/package.json")("playwright"); }
(async () => {
  const [, , p, out, w = 1400, h = 900] = process.argv;
  const b = await pw.chromium.launch({ channel: process.platform === "win32" ? "msedge" : undefined });
  const page = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await page.goto((process.env.GAME_URL || "http://localhost:5178/") + p.replace(/^\//, ""));
  await page.waitForFunction(() => window.done, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, fullPage: true });
  if (errs.length) console.log(errs.join("\n"));
  await b.close();
})();
