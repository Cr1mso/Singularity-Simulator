// Browser check of the merged game's new parts: the Bay Area tab, both city sections (every building clickable),
// lab buildings, portraits on the phone and talent cards, and the opening cutscene. Not part of the build.
//
//   npm run dev -- --port 5178        (in another terminal)
//   node scripts/qa/smoke.cjs          screenshots go to qa-shots/ (ignored by git)
//
// Needs Playwright: `npm i -D playwright` or a global install. GAME_URL overrides http://127.0.0.1:5178/.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
let pw;
try { pw = require("playwright"); } catch {
  const { createRequire } = require("node:module");
  const tries = [process.env.PLAYWRIGHT_PATH, "C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright/package.json"].filter(Boolean);
  for (const t of tries) { try { pw = createRequire(t)("playwright"); break; } catch { /* next */ } }
  if (!pw) throw new Error("Playwright is not installed: npm i -D playwright");
}
const URL = process.env.GAME_URL || "http://127.0.0.1:5178/";
const OUT = path.join(__dirname, "..", "..", "qa-shots");
const only = process.argv.slice(2);
const want = (k) => !only.length || only.includes(k);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const launch = process.platform === "win32" ? { channel: "msedge" } : {};
  const browser = await pw.chromium.launch({ ...launch, headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const shot = (name) => page.screenshot({ path: path.join(OUT, name + ".png") });
  const settle = (ms = 250) => page.waitForTimeout(ms);
  try {
    await page.goto(URL + "?qa");
    // loading screen -> home
    await page.waitForSelector("#menu-singleplayer", { timeout: 30000 }).catch(async () => { await page.mouse.click(800, 500); await page.waitForSelector("#menu-singleplayer", { timeout: 30000 }); });
    await page.evaluate(() => localStorage.clear());
    await page.click("#menu-singleplayer");
    await page.waitForSelector("#start-continue");
    const start = process.env.START || "garage";
    if (start) await page.click(`#start-${start}`).catch(() => {});
    await page.click("#start-continue");
    await page.waitForSelector("#setup-start");
    await page.fill("#founder-name", "Mo");
    if (await page.$("#company-name")) await page.fill("#company-name", "Mirlet Labs");
    await page.click("#setup-start");
    await page.waitForSelector("#tab-bay", { timeout: 30000 });
    await settle(800);
    if (want("opening")) {
      // the briefing first, then the opening cutscene plays (new story games only)
      if (await page.$("#briefing-begin")) await page.click("#briefing-begin");
      await page.waitForSelector(".cutscene", { timeout: 15000 });
      await settle(600);
      await shot("opening-0-title");
      await page.waitForSelector(".cutscene-stage", { timeout: 10000 });
      for (let i = 1; i <= 9; i++) {
        await page.locator(".cutscene").click({ position: { x: 20, y: 20 } }); // finish the typing
        await settle(500);
        const title = await page.$eval(".cutscene", (e) => e.getAttribute("aria-label")).catch(() => null);
        if (title !== "Before the Race") break;
        await shot("opening-" + i);
        await page.locator(".cutscene").click({ position: { x: 20, y: 20 } }); // next panel
        await settle(700);
      }
    }
    // get past any briefing, cutscenes and pop-ups
    for (let i = 0; i < 25; i++) {
      const b = await page.$("#popup-ok, .cutscene-skip, #briefing-begin");
      if (!b) break;
      await b.click().catch(() => {});
      await settle(300);
    }
    await shot("game-start");

    if (want("city")) {
      await page.click("#tab-bay");
      await page.waitForSelector("#bay-map path.bay-area");
      await settle(400);
      await shot("bay-overview");
      assert.equal(await page.locator("path.bay-area").count(), 10, "ten areas");
      assert.equal(await page.locator("path.bay-area.is-open").count(), 2, "two open areas");
      const cityList = process.env.CITIES ? process.env.CITIES.split(",") : ["sf", "santa-clara"];
      for (const city of cityList) {
        if (await page.$("#city-back")) { await page.click("#city-back"); await page.waitForSelector("#bay-map path.bay-area"); }
        await page.locator(city === "sf" ? '.bay-pill[data-area="san-francisco"]' : '.bay-pill[data-area="santa-clara"]').click();
        await page.waitForFunction((id) => window.__cityQA && window.__cityQA.renderer.ready && window.__cityQA.world() && window.__cityQA.world().id === id, city, { timeout: 60000 });
        await settle(600);
        await shot(`city-${city}-overview`);
        const info = await page.evaluate(() => ({ n: window.__cityQA.world().buildings.length, ids: window.__cityQA.world().buildings.map((b) => b.id), metrics: window.__cityQA.renderer.metrics }));
        console.log(city, info.n, "buildings", JSON.stringify(info.metrics));
        assert(info.n >= (city === "sf" ? 280 : 200), "city size");
        assert.equal(new Set(info.ids).size, info.ids.length, "unique ids");
        // every building is clickable with the real mouse
        let failed = [];
        let done = 0;
        for (const id of info.ids) {
          if (process.env.VERBOSE) console.log("  click", id); if (++done % 40 === 0) console.log(`  ${city}: ${done}/${info.ids.length} clicked, heap ${await page.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576))} MB`);
          const p = await page.evaluate((id) => { const r = window.__cityQA.renderer; r.selectedId = null; r.focus(id); return null; }, id);
          void p;
          await settle(30);
          const at = await page.evaluate((id) => window.__cityQA.renderer.locationScreenPoint(id), id);
          if (!at) { failed.push(id + " (no point)"); continue; }
          const box = await page.locator(".city-canvas").boundingBox();
          await page.mouse.click(box.x + at.x, box.y + at.y);
          await settle(20);
          const sel = await page.evaluate(() => window.__cityQA.renderer.selectedId);
          if (sel !== id) failed.push(id + " -> " + sel);
          if (sel) await page.click(".city-scene .city-card-close").catch(() => {});
        }
        if (failed.length) console.log("not clickable (" + failed.length + "):", failed.slice(0, 8).join(", "));
        assert.deepEqual(failed, [], "every building clickable");
        await page.click("#city-fit");
        await settle(300);
        // the lab buildings show who is in them
        const labs = city === "sf" ? ["foundry-lab", "openmind-lab"] : ["moodol-campus", "greencore", "mayfield-university"];
        for (const id of labs) {
          await page.evaluate((id) => window.__cityQA.renderer.focus(id), id);
          await settle(200);
          const at = await page.evaluate((id) => window.__cityQA.renderer.locationScreenPoint(id), id);
          const box = await page.locator(".city-canvas").boundingBox();
          await page.mouse.click(box.x + at.x, box.y + at.y);
          await settle(250);
          await shot(`city-${city}-${id}`);
          await page.click(".city-scene .city-card-close").catch(() => {});
        }
        await page.click("#city-variety");
        await settle(800);
        await page.click("#city-fit");
        await settle(300);
        await shot(`city-${city}-original-colours`);
        await page.click("#city-variety");
        await settle(800);
      }
    }
    if (want("narrow")) {
      // regression: on a narrow screen the details card used to cover the building you selected
      await page.setViewportSize({ width: 700, height: 900 });
      await page.click("#tab-bay");
      await page.waitForTimeout(400);
      if (!(await page.$(".city-canvas")) || !(await page.isVisible(".city-canvas"))) {
        await page.locator('.bay-pill[data-area="san-francisco"]').click();
      }
      await page.waitForFunction(() => window.__cityQA && window.__cityQA.renderer.ready && window.__cityQA.world()?.id === "sf", null, { timeout: 60000 });
      await settle(500);
      for (const id of ["foundry-lab", "city-hall", "openmind-lab", "ferry-hall"]) {
        await page.evaluate((id) => { const r = window.__cityQA.renderer; r.focus(id); }, id);
        await settle(250);
        const box = await page.locator(".city-canvas").boundingBox();
        const at = await page.evaluate((id) => window.__cityQA.renderer.locationScreenPoint(id), id);
        await page.mouse.click(box.x + at.x, box.y + at.y);
        await settle(400);
        const card = await page.locator(".city-scene .city-card").boundingBox();
        const rect = await page.evaluate((id) => { const r = window.__cityQA.renderer, o = r.objectFor(id).rect, p = r.camera.toScreen(o); return { x: p.x, y: p.y, w: o.width * r.camera.zoom, h: o.height * r.camera.zoom }; }, id);
        const top = box.y + rect.y, bottom = top + rect.h;
        await shot("narrow-" + id);
        assert(card, "no details card for " + id);
        assert(top >= card.y + card.height - 2, `${id}: building top ${top.toFixed(0)} is under the card (bottom ${(card.y + card.height).toFixed(0)})`);
        assert(bottom <= box.y + box.height + 2, `${id}: building pushed off the bottom`);
        await page.click(".city-scene .city-card-close");
      }
      await page.setViewportSize({ width: 1600, height: 1000 });
      await settle(300);
      console.log("narrow screen: the selected building stays below the details card");
    }
    if (want("phone")) {
      await page.click("#tab-map").catch(() => {});
      // run the clock fast for a while so twids and texts arrive, then pause
      await page.click('[aria-label="Speed 5"]');
      await page.keyboard.press("Space");
      for (let i = 0; i < 24; i++) {
        await settle(500);
        const b = await page.$("#popup-ok, .cutscene-skip");
        if (b) { await b.click().catch(() => {}); await settle(200); }
      }
      if (!(await page.$(".paused-banner"))) await page.keyboard.press("Space");
      await settle(300);
      await page.click("#tb-profile");
      await settle(300);
      await shot("profile-portrait");
      await page.keyboard.press("Escape");
      await page.click(".modal .link-btn, .modal-close, [aria-label=Close]").catch(() => {});
      await settle(200);
      await page.click("#twiddle-phone");
      await settle(400);
      await shot("phone-twiddle");
      await page.click("#phone-tab-messages").catch(() => {});
      await settle(300);
      await shot("phone-messages");
      await page.click("#twiddle-close").catch(() => {});
    }
    // Known, pre-existing: CampusScene.tsx (world map) renders two children with the same key ("s17.6"); not from the merge.
    const real = errors.filter((e) => !/favicon|Failed to load resource: the server responded with a status of 404/.test(e) && !(/same key/.test(e) && /CampusScene/.test(e)));
    if (real.length) console.log("Browser errors:\n  " + real.join("\n  "));
    assert.deepEqual(real, [], "no browser errors");
    console.log("PASS. Screenshots in " + OUT);
  } catch (e) {
    await shot("failure").catch(() => {});
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
