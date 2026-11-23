// Which code keeps animation-frame loops running after you leave a screen? Records where every pending
// requestAnimationFrame callback was registered, after tab switching and re-entering the city six times.
//   node scripts/qa/raf-leaks.cjs        (against PROFILE_URL, default http://localhost:5199/, an unminified build)
const path = require("node:path");
let pw;
try { pw = require("playwright"); } catch {
  const { createRequire } = require("node:module");
  pw = createRequire("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright/package.json")("playwright");
}
(async () => {
  const browser = await pw.chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({ viewport: { width: 1536, height: 864 } });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
    const pending = new Map();
    window.requestAnimationFrame = (cb) => { const st = (new Error().stack || "").split("\n").slice(2, 6).map((l) => l.trim().replace(/\(?http:\/\/[^)]*\/assets\//, "").replace(/\)$/, "")).join(" < "); const id = raf((t) => { pending.delete(id); cb(t); }); pending.set(id, st); return id; };
    window.cancelAnimationFrame = (id) => { pending.delete(id); caf(id); };
    window.__pendingRaf = () => { const c = {}; for (const s of pending.values()) c[s] = (c[s] || 0) + 1; return c; };
  });
  await page.goto(process.env.PROFILE_URL || "http://localhost:5199/");
  await page.waitForSelector("#menu-singleplayer", { timeout: 60000 }).catch(async () => { await page.mouse.click(400, 300); await page.waitForSelector("#menu-singleplayer"); });
  await page.evaluate(() => localStorage.clear());
  await page.click("#menu-singleplayer"); await page.click("#start-garage"); await page.click("#start-continue");
  await page.fill("#founder-name", "Leak"); await page.click("#setup-start");
  await page.waitForSelector("#tab-bay"); if (await page.$("#briefing-begin")) await page.click("#briefing-begin");
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(400); const b = await page.$("#popup-ok, .cutscene-skip"); if (b) await b.click().catch(() => {}); else if (i > 3) break; }
  await page.waitForTimeout(2000);
  const snap = async (when) => { await page.waitForTimeout(400); const c = await page.evaluate(() => window.__pendingRaf()); const n = Object.values(c).reduce((a, b) => a + b, 0); console.log(`\n== ${when}: ${n} pending`); for (const [k, v] of Object.entries(c).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(3), k.slice(0, 260)); };
  await snap("world map (campus close-up)");
  await page.click("#tab-research"); await snap("skills tab, after the map");
  for (let i = 0; i < 6; i++) {
    await page.click("#tab-bay"); await page.waitForTimeout(200);
    if (await page.$("#city-back")) { await page.click("#city-back"); await page.waitForSelector("#bay-map path.bay-area"); }
    await page.locator('.bay-pill[data-area="san-francisco"]').click();
    await page.waitForFunction(() => document.querySelector(".city-scene:not([hidden]) .city-title span")?.textContent?.includes("addresses"), null, { timeout: 60000 });
    await page.waitForTimeout(300);
  }
  await snap("in the city after 6 re-entries");
  await page.click("#tab-research"); await snap("skills tab after 6 city re-entries");
  await browser.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
