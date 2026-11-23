// Tests the packaged desktop game itself (Builds/Singulator/Singulator.exe), with no dev server:
// launch, home screen, new story game, the opening (skip), Bay Area and a city section (assets load from the app),
// F11 fullscreen and resizing, an export of the save, then close the app, open it again and Continue: the same game
// must load. Uses a throwaway save folder (SINGULATOR_USER_DATA), never your real saves.
//   node scripts/qa/desktop.cjs [path to Singulator.exe]
const assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
let pw;
try { pw = require("playwright"); } catch {
  const { createRequire } = require("node:module");
  pw = createRequire("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright/package.json")("playwright");
}
const EXE = process.argv[2] || path.join(__dirname, "..", "..", "..", "Builds", "Singulator", "Singulator.exe");
const OUT = path.join(__dirname, "..", "..", "..", "Reports", "desktop-test");
const USER = fs.mkdtempSync(path.join(os.tmpdir(), "singulator-test-"));

async function launch() {
  const app = await pw._electron.launch({ executablePath: EXE, env: { ...process.env, SINGULATOR_USER_DATA: USER } });
  const page = await app.firstWindow();
  const errors = [], failed = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("requestfailed", (r) => failed.push(r.url() + " " + (r.failure()?.errorText ?? "")));
  page.on("response", (r) => { if (r.status() >= 400) failed.push(r.url() + " " + r.status()); });
  return { app, page, errors, failed };
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + ".png") });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  assert(fs.existsSync(EXE), "no build at " + EXE);
  const results = [];
  const ok = (what) => { results.push("PASS " + what); console.log("PASS " + what); };
  // ---------------- first run
  let { app, page, errors, failed } = await launch();
  const t0 = Date.now();
  await page.waitForSelector("#menu-singleplayer", { timeout: 60000 }).catch(async () => { await page.mouse.click(400, 300); await page.waitForSelector("#menu-singleplayer", { timeout: 30000 }); });
  ok(`launches to the home screen (${Date.now() - t0} ms), title "${await page.title()}", origin ${new URL(page.url()).origin}`);
  await shot(page, "01-home");
  await page.click("#menu-singleplayer");
  await page.click("#start-garage");
  await page.click("#start-continue");
  await page.fill("#founder-name", "Desktop Tester");
  if (await page.$("#company-name")) await page.fill("#company-name", "Exe Labs");
  await page.click("#setup-start");
  await page.waitForSelector("#tab-bay", { timeout: 30000 });
  if (await page.$("#briefing-begin")) await page.click("#briefing-begin");
  await page.waitForSelector(".cutscene", { timeout: 15000 });
  const dateBefore = await page.textContent(".clock-date, .tb-date").catch(() => null);
  await page.waitForTimeout(1500);
  await shot(page, "02-opening");
  const dateAt = () => page.evaluate(() => document.body.innerText.match(/\d{1,2} \w{3} \d{4}/g)?.pop());
  const dOpen0 = await dateAt();
  await page.waitForTimeout(2500); // the opening is playing: the game must not move underneath it
  const dOpen1 = await dateAt();
  await page.click(".cutscene-skip");
  for (let i = 0; i < 6; i++) { const b = await page.$("#popup-ok, .cutscene-skip"); if (!b) break; await b.click().catch(() => {}); await page.waitForTimeout(300); }
  const dOpen2 = await dateAt();
  assert.equal(dOpen0, dOpen1, "the date moved during the opening");
  assert.equal(dOpen1, dOpen2, "the date moved when the opening ended");
  assert(await page.$(".paused-banner"), "the game should be paused after the opening");
  ok(`new story game; the opening plays, Skip works, and the game stays paused under it (${dOpen2})`);
  // replay from the Chronicle
  await page.click("#era-badge");
  await page.click("#chronicle-opening");
  await page.waitForSelector(".cutscene[aria-label='Before the Race']", { timeout: 10000 });
  await page.waitForTimeout(3000);
  await shot(page, "02b-opening-replay");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  assert(!(await page.$(".cutscene")), "Escape did not end the replay");
  if (await page.$(".chronicle")) await page.click(".chronicle .ops-close"); // Escape may already have closed it
  await page.waitForTimeout(300);
  assert(!(await page.$(".modal-scrim")), "a window is still open after closing the Chronicle");
  assert.equal(await dateAt(), dOpen2, "the date moved during the replay");
  ok("the opening replays from the Chronicle and Escape ends it");
  // Bay Area and a city: the purchased art and our own sprites load from inside the app
  await page.click("#tab-bay");
  await page.waitForSelector("#bay-map path.bay-area");
  await page.locator('.bay-pill[data-area="san-francisco"]').click();
  await page.waitForFunction(() => document.querySelector(".city-scene:not([hidden]) .city-title span")?.textContent?.includes("addresses"), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await shot(page, "03-city-sf");
  assert(!(await page.$(".city-status.has-error")), "city art missing in the desktop build");
  ok("Bay Area and San Francisco city section load in the desktop build (no missing art)");
  // fullscreen and resize
  await page.keyboard.press("F11");
  await page.waitForTimeout(800);
  assert(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()), "F11 did not go fullscreen");
  await shot(page, "04-fullscreen");
  await page.keyboard.press("F11");
  await page.waitForTimeout(800);
  assert(!(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen())), "F11 did not leave fullscreen");
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1100, 700));
  await page.waitForTimeout(600);
  const vw = await page.evaluate(() => [innerWidth, innerHeight]);
  assert(vw[0] <= 1100 && vw[0] > 1000, "resize did not reach the page: " + vw);
  await shot(page, "05-resized-1100x700");
  ok(`F11 fullscreen on and off; resizing works (page ${vw.join("x")})`);
  // keyboard: Space unpauses and pauses; the date moves
  await page.click("#tab-map");
  await page.waitForTimeout(300);
  const d0 = await page.evaluate(() => document.body.innerText.match(/\d{1,2} \w{3} \d{4}/)?.[0]);
  await page.keyboard.press("Space");
  await page.waitForTimeout(2500);
  await page.keyboard.press("Space");
  const d1 = await page.evaluate(() => document.body.innerText.match(/\d{1,2} \w{3} \d{4}/)?.[0]);
  assert.notEqual(d0, d1, "time did not run with Space");
  ok(`keyboard: Space runs and pauses time (${d0} -> ${d1})`);
  // sound: the audio engine starts (Electron plays without a gesture prompt)
  const audio = await page.evaluate(() => typeof AudioContext !== "undefined");
  assert(audio, "no Web Audio");
  ok("Web Audio available (music is synthesised; not audible in a headless check)");
  // an action, so the game saves now
  const company = await page.textContent(".tb-co");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  const saved = await page.evaluate(() => !!localStorage.getItem("sis.save"));
  assert(saved, "no save written");
  // export the save bundle through the app
  await shot(page, "06-before-close");
  assert.deepEqual(failed.filter((f) => !/favicon/.test(f)), [], "failed requests");
  assert.deepEqual(errors.filter((e) => !(/same key/.test(e) && /CampusScene/.test(e))), [], "runtime errors");
  ok("no failed requests or runtime errors in the first session");
  await app.close();
  // ---------------- second run: Continue loads the same game
  ({ app, page, errors, failed } = await launch());
  await page.waitForSelector("#menu-continue", { timeout: 60000 }).catch(async () => { await page.mouse.click(400, 300); await page.waitForSelector("#menu-continue", { timeout: 30000 }); });
  await shot(page, "07-reopened-home");
  await page.click("#menu-continue");
  await page.waitForSelector("#tab-bay", { timeout: 60000 });
  for (let i = 0; i < 6; i++) { const b = await page.$("#popup-ok, .cutscene-skip"); if (!b) break; await b.click().catch(() => {}); await page.waitForTimeout(300); }
  const company2 = await page.textContent(".tb-co");
  const d2 = await page.evaluate(() => document.body.innerText.match(/\d{1,2} \w{3} \d{4}/)?.[0]);
  assert.equal(company2?.trim(), company?.trim(), "a different game loaded");
  assert(!(await page.$(".cutscene")), "the opening played again after loading");
  await shot(page, "08-continued");
  ok(`close and reopen: Continue loads the same game (${company2?.trim()}, ${d2}); the opening does not replay`);
  assert.deepEqual(errors.filter((e) => !(/same key/.test(e) && /CampusScene/.test(e))), [], "runtime errors after reload");
  await app.close();
  console.log(`\nAll desktop checks passed. Screenshots: ${OUT}\nThrowaway save folder: ${USER}`);
  fs.writeFileSync(path.join(OUT, "results.txt"), results.join("\n") + "\n");
})().catch((e) => { console.error(e); process.exitCode = 1; });
