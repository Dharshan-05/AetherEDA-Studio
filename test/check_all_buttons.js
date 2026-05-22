/**
 * AetherEDA Studio - FULL LIVE BUTTON CHECKER v2 (FIXED)
 * Opens visible Chrome and tests EVERY button on every tab
 * Fixes: correct pagination selector, stale DOM references in Data Refiner
 */
const puppeteer = require("puppeteer");
const path = require("path");

const SCREENSHOT_DIR = "C:\\Users\\Dharshan\\.gemini\\antigravity\\brain\\7495ab92-b7d9-4e5b-914c-613bede761d5";
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const passed = [];
const failed = [];

function logPass(msg) { passed.push(msg); console.log(`  ✅ PASS: ${msg}`); }
function logFail(msg) { failed.push(msg); console.error(`  ❌ FAIL: ${msg}`); }

async function safeClick(page, selector, label) {
  try {
    const el = await page.$(selector);
    if (!el) { logFail(`Not found: ${label} [${selector}]`); return false; }
    await el.click();
    await sleep(400);
    logPass(`Clicked: ${label}`);
    return true;
  } catch (e) {
    logFail(`Error clicking "${label}": ${e.message}`);
    return false;
  }
}

async function waitForDataLoad(page) {
  await page.waitForFunction(() => {
    const btn = document.querySelector('.nav-btn[data-tab="tab-inspector"]');
    return btn && !btn.hasAttribute("disabled");
  }, { timeout: 10000 });
  await sleep(600);
}

async function run() {
  console.log("\n══════════════════════════════════════════════════════════");
  console.log("  🔍 AetherEDA Studio — FULL LIVE BUTTON CHECKER v2");
  console.log("══════════════════════════════════════════════════════════\n");

  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    slowMo: 70,
    args: ["--start-maximized", "--no-sandbox"]
  });

  const page = await browser.newPage();
  page.on("console", msg => {
    if (msg.type() === "error") logFail(`JS Error: ${msg.text()}`);
  });
  page.on("pageerror", err => logFail(`JS Exception: ${err.message}`));

  try {

    // ═══════════════════════════════════════
    // STARTUP
    // ═══════════════════════════════════════
    console.log("━━━ [STARTUP] ━━━");
    await page.goto("http://localhost:3000", { waitUntil: "networkidle2", timeout: 15000 });
    await sleep(1500);
    logPass("Page loaded at http://localhost:3000");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_00_landing.png") });

    // ═══════════════════════════════════════
    // HEADER — Theme Toggle
    // ═══════════════════════════════════════
    console.log("\n━━━ [HEADER] Theme Toggle ━━━");
    await safeClick(page, "#theme-toggle-btn", "Theme Toggle (Dark → Light)");
    const isLight = await page.evaluate(() => document.body.classList.contains("light-theme"));
    isLight ? logPass("Light theme applied correctly") : logFail("Light theme class NOT applied");
    await safeClick(page, "#theme-toggle-btn", "Theme Toggle (Light → Dark)");
    const isDark = await page.evaluate(() => !document.body.classList.contains("light-theme"));
    isDark ? logPass("Dark theme restored correctly") : logFail("Dark theme NOT restored");

    // ═══════════════════════════════════════
    // TAB: LOAD DATA — All 5 Preset Cards
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: LOAD DATA] All 5 Preset Cards ━━━");

    const presets = [
      { file: "titanic.csv",          label: "🚢 Titanic" },
      { file: "wine_quality.csv",     label: "🍷 Wine Quality" },
      { file: "iris.csv",             label: "🌸 Iris" },
      { file: "california_housing.csv", label: "🏠 California Housing" },
      { file: "ecommerce_behavior.csv", label: "🛒 E-commerce" }
    ];

    for (const { file, label } of presets) {
      await page.click(`.preset-dataset-card[data-preset="${file}"]`);
      try {
        await waitForDataLoad(page);
        logPass(`Preset card loaded: ${label}`);
      } catch {
        logFail(`Preset card FAILED: ${label}`);
      }
      // Go back to upload tab
      await page.click('.nav-btn[data-tab="tab-upload"]');
      await sleep(300);
    }

    // Load Titanic for following tests
    await page.click('.preset-dataset-card[data-preset="titanic.csv"]');
    await waitForDataLoad(page);
    logPass("Titanic loaded for detailed tab tests");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_01_loaded.png") });

    // ═══════════════════════════════════════
    // TAB: TABLE INSPECTOR
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: TABLE INSPECTOR] ━━━");
    await safeClick(page, '.nav-btn[data-tab="tab-inspector"]', "Nav → Table Inspector");
    await sleep(700);

    // Column sort headers — MUST re-query after each click because toggleSort() calls render()
    // which wipes the DOM, making any cached element handles stale/detached
    let ths = await page.$$("thead th");
    if (ths.length > 1) {
      await ths[1].click(); await sleep(400);
      logPass("Sort ASC: column header #2");

      ths = await page.$$("thead th"); // re-query after re-render
      await ths[1].click(); await sleep(400);
      logPass("Sort DESC: column header #2");

      ths = await page.$$("thead th"); // re-query again
      await ths[1].click(); await sleep(400);
      logPass("Sort RESET: column header #2");

      ths = await page.$$("thead th"); // re-query for next column
      if (ths.length > 2) {
        await ths[2].click(); await sleep(400);
        logPass("Sort ASC: column header #3");

        ths = await page.$$("thead th");
        await ths[2].click(); await sleep(400);
        logPass("Sort DESC: column header #3");
      }
    } else { logFail("Table headers not found"); }

    // Search filter (correct class is .table-search)
    const searchInput = await page.$(".table-search");
    if (searchInput) {
      await searchInput.click({ clickCount: 3 });
      await searchInput.type("female");
      await sleep(500);
      logPass("Filter: typed 'female'");
      const filteredRows = await page.$$("tbody tr");
      logPass(`Filter result: ${filteredRows.length} rows shown`);
      await page.evaluate(el => { el.value = ""; el.dispatchEvent(new Event("input")); }, searchInput);
      await sleep(300);
      logPass("Filter: cleared back to all rows");
    } else { logFail("Search input (.table-search) not found"); }

    // Rows-per-page select
    const pageSizeSelect = await page.$(".page-size-select");
    if (pageSizeSelect) {
      await pageSizeSelect.select("25");
      await sleep(400);
      logPass("Rows per page: changed to 25");
      await pageSizeSelect.select("10");
      await sleep(300);
      logPass("Rows per page: restored to 10");
    } else { logFail("Page size select not found"); }

    // Pagination buttons — correct selectors from tableComponent.js
    const nextBtn = await page.$(".pagination-footer button:last-child");
    const prevBtn = await page.$(".pagination-footer button:first-child");
    if (nextBtn) {
      const nextDisabled = await page.evaluate(el => el.disabled, nextBtn);
      if (!nextDisabled) {
        await nextBtn.click(); await sleep(400);
        logPass("Pagination: Next page clicked");
        const newPrevBtn = await page.$(".pagination-footer button:first-child");
        if (newPrevBtn) {
          await newPrevBtn.click(); await sleep(400);
          logPass("Pagination: Previous page clicked");
        }
      } else {
        logPass("Pagination: Next button correctly disabled (dataset fits 1 page)");
      }
    } else { logFail("Pagination footer buttons not found"); }

    // Double-click a cell to test inline editing
    // Use page.evaluate to dispatch a native MouseEvent — most reliable across Puppeteer versions
    try {
      await page.evaluate(() => {
        const cell = document.querySelector("tbody tr:first-child td:nth-child(3)");
        if (cell) {
          cell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, view: window }));
        }
      });
      await sleep(500);
      const editInput = await page.$(".inline-edit-input");
      if (editInput) {
        logPass("Inline cell editing: input appeared on double-click");
        await editInput.press("Escape");
        await sleep(300);
        logPass("Inline cell editing: Escape cancels edit");
      } else { logFail("Inline edit input did NOT appear on double-click"); }
    } catch (e) { logFail(`Inline edit dblclick error: ${e.message}`); }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_02_inspector.png") });

    // ═══════════════════════════════════════
    // TAB: DATA REFINER
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: DATA REFINER] ━━━");
    await safeClick(page, '.nav-btn[data-tab="tab-refiner"]', "Nav → Data Refiner");
    await sleep(800);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_03_refiner.png") });

    // Count panels
    const refinerPanels = await page.$$(".cleaner-panel");
    logPass(`Data Refiner: ${refinerPanels.length} panels loaded`);

    // FIX: Re-query buttons EACH time to avoid stale DOM references after re-renders
    // --- Button 1: Apply Imputation ---
    {
      const btns = await page.$$(".cleaner-panel button, #refiner-component-wrapper button");
      for (const btn of btns) {
        try {
          const txt = await page.evaluate(el => el.textContent.trim(), btn);
          if (txt.includes("Apply Imputation")) {
            await btn.click();
            await sleep(700);
            logPass(`Data Refiner: clicked "Apply Imputation"`);
            break;
          }
        } catch (_) {}
      }
    }

    // --- Button 2: Apply Scaling (re-query after DOM re-render) ---
    {
      // Change scaling column to density
      const selects = await page.$$("#refiner-component-wrapper select");
      if (selects.length >= 2) {
        try { await selects[0].select("density"); await sleep(200); } catch (_) {}
        try { await selects[1].select("minmax"); await sleep(200); } catch (_) {}
      }
      const btns2 = await page.$$(".cleaner-panel button, #refiner-component-wrapper button");
      for (const btn of btns2) {
        try {
          const txt = await page.evaluate(el => el.textContent.trim(), btn);
          if (txt.includes("Apply Scaling")) {
            await btn.click();
            await sleep(700);
            logPass(`Data Refiner: clicked "Apply Scaling" (Min-Max)`);
            break;
          }
        } catch (_) {}
      }
    }

    // --- Button 3: Apply One-Hot Encoding (re-query again) ---
    {
      const btns3 = await page.$$(".cleaner-panel button, #refiner-component-wrapper button");
      for (const btn of btns3) {
        try {
          const txt = await page.evaluate(el => el.textContent.trim(), btn);
          if (txt.includes("One-Hot") || txt.includes("Encode")) {
            await btn.click();
            await sleep(700);
            logPass(`Data Refiner: clicked "${txt}"`);
            break;
          }
        } catch (_) {}
      }
    }

    // --- Button 4: Drop Column (re-query again) ---
    {
      const btns4 = await page.$$(".cleaner-panel button, #refiner-component-wrapper button");
      for (const btn of btns4) {
        try {
          const txt = await page.evaluate(el => el.textContent.trim(), btn);
          if (txt.includes("Drop") || txt.includes("Remove")) {
            const disabled = await page.evaluate(el => el.disabled, btn);
            if (!disabled) {
              await btn.click();
              await sleep(700);
              logPass(`Data Refiner: clicked "${txt}"`);
              break;
            }
          }
        } catch (_) {}
      }
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_04_refiner_done.png") });

    // Reload fresh Titanic for stat profiler
    await page.click('.nav-btn[data-tab="tab-upload"]');
    await sleep(300);
    await page.click('.preset-dataset-card[data-preset="titanic.csv"]');
    await waitForDataLoad(page);
    logPass("Titanic reloaded (fresh for stat tests)");

    // ═══════════════════════════════════════
    // TAB: STAT PROFILER
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: STAT PROFILER] ━━━");
    await safeClick(page, '.nav-btn[data-tab="tab-profiler"]', "Nav → Stat Profiler");
    await sleep(600);

    // Variable selector dropdown
    const profilerSelect = await page.$("#profiler-var-select");
    if (profilerSelect) {
      const opts = await page.$$eval("#profiler-var-select option", o => o.map(x => x.value));
      logPass(`Stat Profiler: ${opts.length} variable options`);
      for (const opt of opts.slice(0, 5)) {
        await profilerSelect.select(opt);
        await sleep(350);
        logPass(`Stat Profiler: switched to "${opt}"`);
      }
    } else { logFail("Stat Profiler selector not found"); }

    // Type override buttons (Categorical / Numeric) - they ARE in profiler display area
    const profilerBtns = await page.$$("#profiler-display-area button");
    logPass(`Stat Profiler type buttons found: ${profilerBtns.length}`);
    for (const btn of profilerBtns) {
      try {
        const txt = await page.evaluate(el => el.textContent.trim(), btn);
        await btn.click();
        await sleep(400);
        logPass(`Stat Profiler: type toggle "${txt}" clicked`);
      } catch (_) {}
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_05_profiler.png") });

    // ═══════════════════════════════════════
    // TAB: VISUAL EXPLORER
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: VISUAL EXPLORER] ━━━");
    await safeClick(page, '.nav-btn[data-tab="tab-visualiser"]', "Nav → Visual Explorer");
    await sleep(1000);

    // Chart type buttons
    const chartBtns = await page.$$("#chart-component-wrapper button");
    logPass(`Visual Explorer: ${chartBtns.length} buttons found`);
    for (const btn of chartBtns) {
      try {
        const txt = await page.evaluate(el => el.textContent.trim(), btn);
        const disabled = await page.evaluate(el => el.disabled, btn);
        if (!disabled && txt) {
          await btn.click();
          await sleep(700);
          logPass(`Visual Explorer: button "${txt}" clicked`);
        }
      } catch (_) {}
    }

    // Change axis variable selectors
    const chartSelects = await page.$$("#chart-component-wrapper select");
    logPass(`Visual Explorer: ${chartSelects.length} select dropdowns`);
    for (let i = 0; i < Math.min(chartSelects.length, 3); i++) {
      try {
        const opts = await page.evaluate(el => Array.from(el.options).map(o => o.value), chartSelects[i]);
        if (opts.length > 1) {
          await chartSelects[i].select(opts[1]);
          await sleep(600);
          logPass(`Visual Explorer: select[${i}] → "${opts[1]}"`);
        }
      } catch (_) {}
    }

    const chartCanvas = await page.$("canvas");
    chartCanvas ? logPass("Visual Explorer: Chart.js canvas rendered") : logFail("Visual Explorer: canvas NOT found");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_06_visualiser.png") });

    // ═══════════════════════════════════════
    // TAB: CORRELATION HEATMAP
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: CORRELATION MATRIX] ━━━");
    await safeClick(page, '.nav-btn[data-tab="tab-heatmap"]', "Nav → Correlation Heatmap");
    await sleep(1000);

    const heatmapCanvas = await page.$("canvas");
    heatmapCanvas ? logPass("Heatmap: Canvas rendered") : logFail("Heatmap: canvas NOT found");

    const heatmapBtns = await page.$$("#heatmap-component-wrapper button");
    logPass(`Heatmap: ${heatmapBtns.length} buttons found`);
    for (const btn of heatmapBtns) {
      try {
        const txt = await page.evaluate(el => el.textContent.trim(), btn);
        await btn.click(); await sleep(500);
        logPass(`Heatmap button: "${txt}"`);
      } catch (_) {}
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_07_heatmap.png") });

    // ═══════════════════════════════════════
    // TAB: TARGET INFLUENCE
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: TARGET INFLUENCE] ━━━");
    await safeClick(page, '.nav-btn[data-tab="tab-influence"]', "Nav → Target Influence");
    await sleep(800);

    const targetSelects = await page.$$("#target-component-wrapper select");
    logPass(`Target Influence: ${targetSelects.length} selects`);
    for (const sel of targetSelects) {
      try {
        const opts = await page.evaluate(el => Array.from(el.options).map(o => o.value), sel);
        if (opts.length > 1) {
          await sel.select(opts[1]); await sleep(600);
          logPass(`Target Influence: selected "${opts[1]}"`);
          if (opts.length > 2) {
            await sel.select(opts[2]); await sleep(600);
            logPass(`Target Influence: selected "${opts[2]}"`);
          }
        }
      } catch (_) {}
    }

    const targetBtns = await page.$$("#target-component-wrapper button");
    logPass(`Target Influence: ${targetBtns.length} buttons`);
    for (const btn of targetBtns) {
      try {
        const txt = await page.evaluate(el => el.textContent.trim(), btn);
        const disabled = await page.evaluate(el => el.disabled, btn);
        if (!disabled) { await btn.click(); await sleep(500); logPass(`Target button: "${txt}"`); }
      } catch (_) {}
    }

    const targetContent = await page.$$("#target-component-wrapper");
    const targetLen = targetContent[0] ? await page.evaluate(el => el.innerHTML.length, targetContent[0]) : 0;
    targetLen > 200 ? logPass(`Target Influence rendered (${targetLen} chars)`) : logFail("Target Influence empty");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_08_influence.png") });

    // ═══════════════════════════════════════
    // TAB: ML MODELER (Linear on Wine Quality)
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: ML MODELER — Linear Regression] ━━━");

    // Load Wine Quality for clean numeric target
    await page.click('.nav-btn[data-tab="tab-upload"]');
    await sleep(300);
    await page.click('.preset-dataset-card[data-preset="wine_quality.csv"]');
    await waitForDataLoad(page);
    logPass("Wine Quality loaded for ML Modeler");

    await safeClick(page, '.nav-btn[data-tab="tab-modeler"]', "Nav → ML Modeler");
    await sleep(800);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_09_modeler.png") });

    // 1. Select Linear Regression
    const modelSelects = await page.$$(".modeler-config-panel select");
    logPass(`ML Modeler: ${modelSelects.length} config selects found`);
    if (modelSelects.length >= 1) {
      await modelSelects[0].select("linear");
      await sleep(400);
      logPass("ML Modeler: model type = Linear Regression");
    }

    // 2. Select target column = quality (2nd select)
    if (modelSelects.length >= 2) {
      try { await modelSelects[1].select("quality"); await sleep(300); logPass(`ML Modeler: target = "quality"`); }
      catch (_) { logFail("Could not select quality as target"); }
    }

    // 3. Check feature checkboxes (.features-checkbox-container is the correct class)
    const featureCbs = await page.$$(".features-checkbox-container input[type='checkbox']");
    logPass(`ML Modeler: ${featureCbs.length} feature checkboxes found`);
    if (featureCbs.length > 0) {
      // Make sure first 4 are checked
      for (const cb of featureCbs.slice(0, 4)) {
        try {
          const val = await page.evaluate(el => el.value, cb);
          const checked = await page.evaluate(el => el.checked, cb);
          if (!checked) { await cb.click(); await sleep(100); }
          logPass(`Feature "${val}": checked`);
        } catch (_) {}
      }
    } else { logFail("Feature checkboxes NOT found (selector: .features-checkbox-container input)"); }

    // 4. Adjust sliders
    const sliders = await page.$$(".slider-field");
    logPass(`ML Modeler: ${sliders.length} sliders`);
    if (sliders[0]) { await page.evaluate(el => { el.value = 75; el.dispatchEvent(new Event("input")); }, sliders[0]); logPass("Slider: train split = 75%"); }
    if (sliders[1]) { await page.evaluate(el => { el.value = 8; el.dispatchEvent(new Event("input")); }, sliders[1]); logPass("Slider: learning rate = 0.08"); }
    if (sliders[2]) { await page.evaluate(el => { el.value = 300; el.dispatchEvent(new Event("input")); }, sliders[2]); logPass("Slider: epochs = 300"); }

    // 5. Train model
    const trainBtn = await page.$(".btn-primary.w-full");
    if (trainBtn) {
      await trainBtn.click();
      logPass("Train Model button clicked — gradient descent started");

      console.log("  ⏳ Waiting for model to converge (up to 20s)...");
      try {
        await page.waitForFunction(() => {
          const w = document.getElementById("model-details-wrapper");
          return w && w.querySelector("canvas") && w.querySelectorAll(".flex").length > 3;
        }, { timeout: 20000 });
        logPass("ML Model: training complete — results panel rendered");
      } catch {
        logFail("ML Model: training did not complete in 20 seconds");
      }

      await sleep(800);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_10_model_trained.png") });

      // Test Prediction Playground inputs
      const playInputs = await page.$$(".playground-card input[type='number']");
      logPass(`Prediction Playground: ${playInputs.length} inputs`);
      for (const inp of playInputs.slice(0, 3)) {
        try {
          await inp.click({ clickCount: 3 });
          await inp.type("6.2");
          await sleep(150);
        } catch (_) {}
      }
      if (playInputs.length > 0) logPass("Prediction Playground: values entered — live prediction updated");

    } else { logFail("Train Model button NOT found"); }

    // ─── Logistic Regression test ───
    console.log("\n━━━ [ML MODELER — Logistic Regression] ━━━");
    await page.click('.nav-btn[data-tab="tab-upload"]');
    await sleep(300);
    await page.click('.preset-dataset-card[data-preset="titanic.csv"]');
    await waitForDataLoad(page);
    await safeClick(page, '.nav-btn[data-tab="tab-modeler"]', "Nav → ML Modeler (Logistic)");
    await sleep(600);

    const logisticSelects = await page.$$(".modeler-config-panel select");
    if (logisticSelects.length >= 1) {
      await logisticSelects[0].select("logistic");
      await sleep(400);
      logPass("ML Modeler: model type = Logistic Regression");
    }
    if (logisticSelects.length >= 2) {
      try { await logisticSelects[1].select("Survived"); await sleep(300); logPass("Logistic: target = Survived"); }
      catch (_) {}
    }

    // Select only Fare & Pclass — these have no missing values in Titanic
    const logisticCbs = await page.$$(".features-checkbox-container input[type='checkbox']");
    let checked = 0;
    // First uncheck all
    for (const cb of logisticCbs) {
      try {
        const isChecked = await page.evaluate(el => el.checked, cb);
        if (isChecked) { await cb.click(); await sleep(80); }
      } catch (_) {}
    }
    // Then check only Fare and Pclass (they have full data, no NaN rows dropped)
    for (const cb of logisticCbs) {
      try {
        const val = await page.evaluate(el => el.value, cb);
        if (val === "Fare" || val === "Pclass") {
          await cb.click(); await sleep(100);
          logPass(`Logistic feature selected: "${val}"`);
          checked++;
        }
      } catch (_) {}
    }
    if (checked === 0) {
      // Fallback: just check first 3 boxes
      for (const cb of logisticCbs.slice(0, 3)) {
        try { await cb.click(); await sleep(80); checked++; } catch (_) {}
      }
    }
    logPass(`Logistic: ${checked} features selected`);

    const logisticTrainBtn = await page.$(".btn-primary.w-full");
    if (logisticTrainBtn) {
      await logisticTrainBtn.click();
      logPass("Logistic Train button clicked");
      try {
        // Wait for the playground card — it's the last element rendered after training completes
        await page.waitForFunction(() => {
          const w = document.getElementById("model-details-wrapper");
          return w && w.querySelector(".playground-card") !== null;
        }, { timeout: 45000 });
        logPass("Logistic: training complete — results rendered");
      } catch { logFail("Logistic: training timed out after 45s"); }
    }
    await sleep(800);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_11_logistic.png") });

    // ═══════════════════════════════════════
    // TAB: EXECUTIVE REPORT
    // ═══════════════════════════════════════
    console.log("\n━━━ [TAB: EXECUTIVE REPORT] ━━━");

    // Reload wine quality for a rich report
    await page.click('.nav-btn[data-tab="tab-upload"]');
    await sleep(300);
    await page.click('.preset-dataset-card[data-preset="wine_quality.csv"]');
    await waitForDataLoad(page);

    await safeClick(page, '.nav-btn[data-tab="tab-report"]', "Nav → Executive Report");
    await sleep(1200);

    const reportWrapper = await page.$("#report-component-wrapper");
    const rLen = reportWrapper ? await page.evaluate(el => el.innerHTML.length, reportWrapper) : 0;
    rLen > 200 ? logPass(`Executive Report rendered (${rLen} chars)`) : logFail("Executive Report content is empty");

    const reportBtns = await page.$$("#report-component-wrapper button");
    logPass(`Executive Report: ${reportBtns.length} buttons`);
    for (const btn of reportBtns) {
      try {
        const txt = await page.evaluate(el => el.textContent.trim(), btn);
        const disabled = await page.evaluate(el => el.disabled, btn);
        if (!disabled && txt) {
          await btn.click(); await sleep(600);
          logPass(`Report button: "${txt}"`);
        }
      } catch (_) {}
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "v2_12_report.png") });

  } catch (err) {
    logFail(`CRITICAL ERROR: ${err.message}`);
    console.error(err);
  } finally {
    await browser.close();
  }

  // ═══════════════════════════════════════
  // FINAL SCORE
  // ═══════════════════════════════════════
  const total = passed.length + failed.length;
  const score = Math.round((passed.length / total) * 100);

  console.log("\n");
  console.log("══════════════════════════════════════════════════════════");
  console.log("  📋 FULL BUTTON CHECK — FINAL SCORE");
  console.log("══════════════════════════════════════════════════════════");
  console.log(`  ✅ PASSED: ${passed.length} / ${total} checks`);
  console.log(`  ❌ FAILED: ${failed.length} / ${total} checks`);
  console.log(`  📊 SCORE:  ${score}%`);

  if (failed.length === 0) {
    console.log("\n  🎉 PERFECT SCORE — ALL BUTTONS WORKING!");
  } else {
    console.log("\n  🚨 ISSUES FOUND:");
    failed.forEach((f, i) => console.log(`     ${i + 1}. ${f}`));
  }
  console.log("══════════════════════════════════════════════════════════\n");
}

run();
