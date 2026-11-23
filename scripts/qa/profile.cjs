// CPU profile of the heavy moments, to find what to fix (not for the before/after numbers: those come from perf.cjs
// on the packaged exe). Serves an unminified production build so function names are readable:
//   npx vite build --minify false --outDir dist-profile && npx vite preview --outDir dist-profile --port 5199
//   node scripts/qa/profile.cjs <label>       -> ../Reports/perf/profile-<label>.txt (top functions by self time)
const fs = require("node:fs"), path = require("node:path");
let pw;
try { pw = require("playwright"); } catch {
  const { createRequire } = require("node:module");
  pw = createRequire("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright/package.json")("playwright");
}
const URL = process.env.PROFILE_URL || "http://localhost:5199/";
const label = process.argv[2] || "profile";
const OUT = path.join(__dirname, "..", "..", "..", "Reports", "perf");

function top(profile, n = 25) {
  const self = new Map(), total = profile.endTime - profile.startTime;
  const dt = new Map();
  for (let i = 0; i < profile.samples.length; i++) dt.set(profile.samples[i], (dt.get(profile.samples[i]) || 0) + (profile.timeDeltas[i] || 0));
  for (const node of profile.nodes) {
    const f = node.callFrame, key = `${f.functionName || "(anonymous)"}  ${f.url.split("/").pop()}:${f.lineNumber + 1}`;
    self.set(key, (self.get(key) || 0) + (dt.get(node.id) || 0));
  }
  return [...self].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, us]) => `${(us / 1000).toFixed(0).padStart(6)} ms ${((us / total) * 100).toFixed(1).padStart(5)}%  ${k}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await pw.chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 });
  await page.goto(URL);
  await page.waitForSelector("#menu-singleplayer", { timeout: 60000 }).catch(async () => { await page.mouse.click(400, 300); await page.waitForSelector("#menu-singleplayer"); });
  await page.evaluate(() => localStorage.clear());
  await page.click("#menu-singleplayer"); await page.click("#start-garage"); await page.click("#start-continue");
  await page.fill("#founder-name", "Prof"); await page.click("#setup-start");
  await page.waitForSelector("#tab-bay"); if (await page.$("#briefing-begin")) await page.click("#briefing-begin");
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(400); const b = await page.$("#popup-ok, .cutscene-skip"); if (b) await b.click().catch(() => {}); else if (i > 3) break; }
  await page.waitForTimeout(2500);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
  const cx = 768, cy = 432;
  const drag = async () => { await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 1; i <= 180; i++) { const a = (i / 180) * Math.PI * 2; await page.mouse.move(cx + Math.sin(a) * 380, cy + Math.sin(a * 2) * 100); await page.waitForTimeout(8); } await page.mouse.up(); };
  const report = [];
  const dismiss = async () => { for (let i = 0; i < 6; i++) { const b = await page.$("#popup-ok, .cutscene-skip, .ops-close, .modal .link-btn"); if (!b) return; await b.click().catch(() => {}); await page.waitForTimeout(250); } };
  const prof = async (name, fn) => { await dismiss(); await cdp.send("Profiler.start"); await fn(); const { profile } = await cdp.send("Profiler.stop"); report.push(`== ${name}`, ...top(profile), ""); fs.writeFileSync(path.join(OUT, `profile-${label}.txt`), report.join("\n")); await dismiss(); };
  await prof("map campus drag (paused)", drag);
  await prof("map running speed 5 (4 s)", async () => { await page.click('[aria-label="Speed 5"]'); await page.keyboard.press("Space"); await page.waitForTimeout(4000); await page.keyboard.press("Space"); });
  for (let i = 0; i < 4; i++) { const b = await page.$("#popup-ok, .cutscene-skip"); if (b) await b.click().catch(() => {}); }
  for (let i = 0; i < 8; i++) { await page.mouse.move(cx, cy); await page.mouse.wheel(0, 300); await page.waitForTimeout(120); }
  await prof("map globe drag", drag);
  await dismiss(); await page.click("#tab-bay"); await page.locator('.bay-pill[data-area="san-francisco"]').click();
  await page.waitForFunction(() => document.querySelector(".city-scene:not([hidden]) .city-title span")?.textContent?.includes("addresses"), null, { timeout: 60000 });
  await prof("sf drag", drag);
  await prof("tab switching x12", async () => { for (let i = 0; i < 3; i++) for (const t of ["#tab-map", "#tab-research", "#tab-ops", "#tab-bay"]) { await page.click(t); await page.waitForTimeout(120); } });
  fs.writeFileSync(path.join(OUT, `profile-${label}.txt`), report.join("\n"));
  console.log(report.join("\n"));
  await browser.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
