// Where the time goes during a World Map campus drag in the packaged app: a Chromium trace, summed by event name
// (style, layout, paint, raster, hit testing, scripts...). Diagnostic only.
//   node scripts/qa/trace.cjs [exe]   -> ../Reports/perf/trace-summary.txt
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
let pw;
try { pw = require("playwright"); } catch {
  const { createRequire } = require("node:module");
  pw = createRequire("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright/package.json")("playwright");
}
const EXE = process.argv[2] || path.join(__dirname, "..", "..", "..", "Builds", "Singulator", "Singulator.exe");
const OUT = path.join(__dirname, "..", "..", "..", "Reports", "perf");
(async () => {
  const app = await pw._electron.launch({ executablePath: EXE, env: { ...process.env, SINGULATOR_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "sg-trace-")) } });
  const page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(true));
  await page.waitForSelector("#menu-singleplayer", { timeout: 60000 }).catch(async () => { await page.mouse.click(400, 300); await page.waitForSelector("#menu-singleplayer"); });
  await page.click("#menu-singleplayer"); await page.click("#start-garage"); await page.click("#start-continue");
  await page.fill("#founder-name", "Trace"); await page.click("#setup-start");
  await page.waitForSelector("#tab-bay"); if (await page.$("#briefing-begin")) await page.click("#briefing-begin");
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(400); const b = await page.$("#popup-ok, .cutscene-skip"); if (b) await b.click().catch(() => {}); else if (i > 3) break; }
  await page.waitForTimeout(2500);
  const cdp = await page.context().newCDPSession(page);
  const events = [];
  cdp.on("Tracing.dataCollected", (d) => events.push(...d.value));
  const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
  await cdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline,blink,cc,gpu,input", transferMode: "ReportEvents" });
  const [W, H] = await page.evaluate(() => [innerWidth, innerHeight]), cx = W / 2, cy = H / 2;
  await page.evaluate(() => { window.__frames = 0; const f = () => { window.__frames++; if (!window.__stopFrames) requestAnimationFrame(f); }; requestAnimationFrame(f); window.__t0 = performance.now(); });
  const mode = process.env.TRACE_MODE || "drag";
  if (mode === "wheel") { await page.mouse.move(cx, cy); for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, i < 30 ? -120 : 120); await page.waitForTimeout(40); } }
  else {
    await page.mouse.move(cx, cy); await page.mouse.down();
    for (let i = 1; i <= 180; i++) { const a = (i / 180) * Math.PI * 2; await page.mouse.move(cx + Math.sin(a) * 380, cy + Math.sin(a * 2) * 100); await page.waitForTimeout(8); }
    await page.mouse.up();
  }
  const fps = await page.evaluate(() => { window.__stopFrames = true; return (window.__frames / ((performance.now() - window.__t0) / 1000)).toFixed(1); });
  await cdp.send("Tracing.end");
  await done;
  // sum complete events (ph X) by name, on the renderer main thread and compositor
  const byName = new Map();
  for (const e of events) if (e.ph === "X" && e.dur) byName.set(e.name, (byName.get(e.name) || 0) + e.dur);
  const lines = [...byName].sort((a, b) => b[1] - a[1]).slice(0, 35).map(([n, us]) => `${(us / 1000).toFixed(0).padStart(7)} ms  ${n}`);
  const txt = `Campus ${mode}: ${fps} FPS. Summed durations of trace events:\n` + lines.join("\n");
  fs.writeFileSync(path.join(OUT, `trace-summary-${mode}.txt`), txt);
  console.log(txt);
  await app.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
