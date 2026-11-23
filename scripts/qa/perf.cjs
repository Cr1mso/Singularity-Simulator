// Navigation performance of the packaged desktop game, scene by scene, always under the same conditions:
// fullscreen on the primary display, a new "Garage Lab" story game (12 June 2017), opening skipped.
// For each scenario: frames drawn, average FPS, frame-time percentiles, stalls (frames over 50 ms), long tasks,
// JS heap. Tab switching also records how long each switch takes, the heap after a forced GC, and how many
// animation-frame callbacks keep running per frame (loops that survive leaving a screen).
//   node scripts/qa/perf.cjs <label> [exe]     -> ../Reports/perf/<label>.json and a summary on screen
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
let pw;
try { pw = require("playwright"); } catch {
  const { createRequire } = require("node:module");
  pw = createRequire("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright/package.json")("playwright");
}
const label = process.argv[2] || "run";
const EXE = process.argv[3] || path.join(__dirname, "..", "..", "..", "Builds", "Singulator", "Singulator.exe");
const OUT = path.join(__dirname, "..", "..", "..", "Reports", "perf");
const USER = fs.mkdtempSync(path.join(os.tmpdir(), "singulator-perf-"));

// Injected before the game: counts rAF callbacks per frame and records frame times and long tasks on demand.
const PROBE = () => {
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  const ids = new Set();
  let pending = 0;
  window.requestAnimationFrame = (cb) => { const id = raf((t) => { ids.delete(id); pending = ids.size; cb(t); }); ids.add(id); pending = ids.size; return id; };
  window.cancelAnimationFrame = (id) => { ids.delete(id); pending = ids.size; caf(id); };
  const P = (window.__perf = { rec: null, pendingNow: () => pending, longs: [] });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (P.rec) P.rec.longs.push(e.duration); }).observe({ entryTypes: ["longtask"] }); } catch { /* no longtask API */ }
  P.start = () => {
    const rec = (P.rec = { frames: [], longs: [], last: performance.now(), pendingSamples: [] });
    // this loop is the probe's own, made with the real rAF, so it is not counted in `pending`; it ends with its run
    const loop = (t) => { if (P.rec !== rec) return; rec.frames.push(t - rec.last); rec.last = t; rec.pendingSamples.push(pending); raf(loop); };
    raf(loop);
  };
  P.stop = () => { const r = P.rec; P.rec = null; return { frames: r.frames.slice(1), longs: r.longs, pending: r.pendingSamples, heap: performance.memory ? performance.memory.usedJSHeapSize : 0 }; };
};
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))]; };
function summary(r, ms) {
  const f = r.frames;
  return {
    frames: f.length, fps: +(f.length / (ms / 1000)).toFixed(1),
    p50: +pct(f, 0.5).toFixed(1), p95: +pct(f, 0.95).toFixed(1), p99: +pct(f, 0.99).toFixed(1), max: +Math.max(0, ...f).toFixed(1),
    over33: f.filter((x) => x > 33.4).length, stalls50: f.filter((x) => x > 50).length,
    longTasks: r.longs.length, longTaskMs: Math.round(r.longs.reduce((a, b) => a + b, 0)),
    heapMB: +(r.heap / 1048576).toFixed(1), rafPerFrame: +(r.pending.reduce((a, b) => a + b, 0) / Math.max(1, r.pending.length)).toFixed(2),
  };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const app = await pw._electron.launch({ executablePath: EXE, env: { ...process.env, SINGULATOR_USER_DATA: USER } });
  const page = await app.firstWindow();
  await page.addInitScript(PROBE);
  await page.reload();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(true));
  await page.waitForTimeout(1200);
  const cdp = await page.context().newCDPSession(page);
  const gc = async () => { await cdp.send("HeapProfiler.collectGarbage"); await page.waitForTimeout(200); return page.evaluate(() => performance.memory.usedJSHeapSize / 1048576); };
  const env = await page.evaluate(() => ({ css: [innerWidth, innerHeight], dpr: devicePixelRatio, physical: [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)], ua: navigator.userAgent.match(/Electron\/[\d.]+|Chrome\/[\d.]+/g) }));
  await page.waitForSelector("#menu-singleplayer", { timeout: 60000 }).catch(async () => { await page.mouse.click(400, 300); await page.waitForSelector("#menu-singleplayer"); });
  await page.click("#menu-singleplayer"); await page.click("#start-garage"); await page.click("#start-continue");
  await page.fill("#founder-name", "Perf"); if (await page.$("#company-name")) await page.fill("#company-name", "Perf Labs");
  await page.click("#setup-start");
  await page.waitForSelector("#tab-bay", { timeout: 60000 });
  if (await page.$("#briefing-begin")) await page.click("#briefing-begin");
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(400); const b = await page.$("#popup-ok, .cutscene-skip"); if (b) await b.click().catch(() => {}); else if (i > 3) break; }
  await page.waitForTimeout(2500); // the world map places campuses
  const W = env.css[0], H = env.css[1], cx = W / 2, cy = H / 2;
  const results = { label, date: new Date().toISOString(), exe: EXE, env, scenarios: {} };
  const measure = async (name, ms, action) => {
    await page.evaluate(() => window.__perf.start());
    const t0 = Date.now();
    if (action) await action(); else await page.waitForTimeout(ms);
    const rest = ms - (Date.now() - t0); if (rest > 0) await page.waitForTimeout(rest);
    const r = await page.evaluate(() => window.__perf.stop());
    results.scenarios[name] = summary(r, Math.max(ms, Date.now() - t0));
    const s = results.scenarios[name];
    console.log(`${name.padEnd(30)} fps ${String(s.fps).padStart(5)}  p50 ${String(s.p50).padStart(5)}  p95 ${String(s.p95).padStart(6)}  max ${String(s.max).padStart(6)}  >50ms ${String(s.stalls50).padStart(3)}  long ${s.longTasks}/${s.longTaskMs}ms  heap ${s.heapMB}MB  raf/frame ${s.rafPerFrame}`);
  };
  const drag = async (dur = 3000, dx = 380, dy = 200) => {
    await page.mouse.move(cx, cy); await page.mouse.down();
    const steps = Math.round(dur / 16);
    for (let i = 1; i <= steps; i++) { const a = (i / steps) * Math.PI * 2; await page.mouse.move(cx + Math.sin(a) * dx, cy + Math.sin(a * 2) * dy * 0.5); await page.waitForTimeout(8); }
    await page.mouse.up();
  };
  const wheel = async (dur = 3000) => {
    await page.mouse.move(cx, cy);
    const steps = Math.round(dur / 50);
    for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, i < steps / 2 ? -120 : 120); await page.waitForTimeout(40); }
  };
  const speed = async (n) => { await page.click(`[aria-label="Speed ${n}"]`); };
  const running = async (on) => { const paused = !!(await page.$(".paused-banner")); if (paused === on) await page.keyboard.press("Space"); };
  const dismiss = async () => { for (let i = 0; i < 4; i++) { const b = await page.$("#popup-ok, .cutscene-skip"); if (!b) return; await b.click().catch(() => {}); await page.waitForTimeout(200); } };

  // ---- World map: the campus close-up it opens on, then the globe
  await measure("map-campus idle (paused)", 3000);
  await measure("map-campus drag", 3200, () => drag());
  await measure("map-campus wheel zoom", 3200, () => wheel());
  // the simulation running while zoomed in on your campus (every game day re-renders the map)
  await speed(5); await running(true);
  await measure("map-campus running speed 5", 4000);
  await running(false); await dismiss();
  await speed(3); await running(true);
  await measure("map-campus drag while running x3", 3200, () => drag());
  await running(false); await dismiss();
  for (let i = 0; i < 8; i++) { await page.mouse.move(cx, cy); await page.mouse.wheel(0, 300); await page.waitForTimeout(120); }
  await page.waitForTimeout(800);
  await measure("map-globe idle (paused)", 3000);
  await measure("map-globe drag", 3200, () => drag());
  await measure("map-globe wheel zoom", 3200, () => wheel());
  // the simulation running, on the map
  for (const n of [1, 3, 5]) { await speed(n); await running(true); await measure(`map running speed ${n}`, 4000); await running(false); await dismiss(); }
  await speed(3); await running(true);
  await measure("map drag while running x3", 3200, () => drag());
  await running(false); await dismiss();
  // ---- Bay Area map
  await page.click("#tab-bay"); await page.waitForSelector("#bay-map path.bay-area"); await page.waitForTimeout(600);
  await measure("bay idle", 2000);
  await measure("bay drag", 3200, () => drag());
  await measure("bay wheel zoom", 3200, () => wheel());
  // ---- San Francisco
  await page.locator('.bay-pill[data-area="san-francisco"]').click();
  await page.waitForFunction(() => document.querySelector(".city-scene:not([hidden]) .city-title span")?.textContent?.includes("addresses"), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await measure("sf whole idle (cars move)", 3000);
  await measure("sf whole drag", 3200, () => drag());
  await measure("sf wheel zoom", 3200, () => wheel());
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(100); }
  await page.waitForTimeout(500);
  await measure("sf close drag", 3200, () => drag(3000, 250, 150));
  await speed(3); await running(true);
  await measure("sf drag while running x3", 3200, () => drag());
  await running(false); await dismiss();
  // ---- tab switching: time per switch, heap after GC, loops left running
  const heap0 = await gc();
  const switches = [];
  const tabs = ["#tab-map", "#tab-bay", "#tab-research", "#tab-ops", "#tab-map", "#tab-bay"];
  for (let round = 0; round < 8; round++) for (const t of tabs) {
    const ms = await page.evaluate(async (sel) => { const t0 = performance.now(); document.querySelector(sel).click(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - t0; }, t);
    switches.push({ tab: t, ms });
    await page.waitForTimeout(150);
  }
  // re-enter the city several times (map transitions)
  for (let i = 0; i < 6; i++) {
    await page.click("#tab-bay"); await page.waitForTimeout(150);
    if (await page.$("#city-back")) { await page.click("#city-back"); await page.waitForSelector("#bay-map path.bay-area"); }
    await page.locator('.bay-pill[data-area="san-francisco"]').click();
    await page.waitForFunction(() => document.querySelector(".city-scene:not([hidden]) .city-title span")?.textContent?.includes("addresses"), null, { timeout: 60000 });
    await page.waitForTimeout(300);
  }
  await page.click("#tab-research"); await page.waitForTimeout(600);
  const rafAway = await page.evaluate(async () => { const s = []; for (let i = 0; i < 30; i++) { s.push(window.__perf.pendingNow()); await new Promise((r) => setTimeout(r, 16)); } return s.reduce((a, b) => a + b, 0) / s.length; });
  const heap1 = await gc();
  const byTab = {};
  for (const s of switches) (byTab[s.tab] ||= []).push(s.ms);
  results.tabSwitch = Object.fromEntries(Object.entries(byTab).map(([k, v]) => [k, { p50: +pct(v, 0.5).toFixed(1), max: +Math.max(...v).toFixed(1) }]));
  results.memory = { heapAfterGcStartMB: +heap0.toFixed(1), heapAfterGcEndMB: +heap1.toFixed(1), rafCallbacksPendingOnSkillsTab: +rafAway.toFixed(2) };
  console.log("tab switch ms (p50 / max):", JSON.stringify(results.tabSwitch));
  console.log("heap after GC: start", heap0.toFixed(1), "MB, after 48 switches and 6 city re-entries", heap1.toFixed(1), "MB; rAF callbacks pending on the Skills tab:", rafAway.toFixed(2));
  // process memory
  results.processes = await app.evaluate(({ app }) => app.getAppMetrics().map((m) => ({ type: m.type, mb: Math.round((m.memory?.workingSetSize ?? 0) / 1024) })));
  results.errors = errors;
  console.log("env", JSON.stringify(env), "errors", errors.length);
  fs.writeFileSync(path.join(OUT, label + ".json"), JSON.stringify(results, null, 1));
  await app.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
