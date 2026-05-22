/**
 * AetherEDA Studio - Full Diagnostic & Fix Script
 * Opens a VISIBLE Chrome window to check ALL functions and log all errors
 */
const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");

const SCREENSHOT_DIR = "C:\\Users\\Dharshan\\.gemini\\antigravity\\brain\\7495ab92-b7d9-4e5b-914c-613bede761d5";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const errors = [];
const warnings = [];
const logs = [];

async function runDiagnostic() {
  console.log("==========================================================");
  console.log("🔍 AetherEDA Studio - Full Diagnostic Check 🔍");
  console.log("==========================================================");

  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    slowMo: 80,
    args: ["--start-maximized", "--no-sandbox", "--disable-setuid-sandbox"]
  });

  const page = await browser.newPage();

  // Capture ALL browser console messages
  page.on("console", (msg) => {
    const type = msg.type();
    const text = msg.text();
    if (type === "error") {
      errors.push(`❌ CONSOLE ERROR: ${text}`);
      console.log(`❌ CONSOLE ERROR: ${text}`);
    } else if (type === "warn") {
      warnings.push(`⚠️  CONSOLE WARN: ${text}`);
      console.log(`⚠️  CONSOLE WARN: ${text}`);
    } else {
      logs.push(`ℹ️  LOG: ${text}`);
      console.log(`ℹ️  LOG: ${text}`);
    }
  });

  // Capture unhandled JS errors
  page.on("pageerror", (err) => {
    errors.push(`🚨 PAGE EXCEPTION: ${err.toString()}`);
    console.error(`🚨 PAGE EXCEPTION: ${err.toString()}`);
  });

  // Capture failed network requests
  page.on("requestfailed", (req) => {
    errors.push(`🌐 NETWORK FAIL: ${req.url()} - ${req.failure().errorText}`);
    console.error(`🌐 NETWORK FAIL: ${req.url()} - ${req.failure().errorText}`);
  });

  try {
    console.log("\n▶ Step 0: Loading AetherEDA Studio...");
    await page.goto("http://localhost:3000", { waitUntil: "networkidle2", timeout: 15000 });
    await sleep(2000);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_0_landing.png") });
    console.log("✅ Page loaded successfully");

    // ── TEST 1: Load Wine Quality Preset ──
    console.log("\n▶ Step 1: Testing preset dataset loading...");
    await page.click('.preset-dataset-card[data-preset="wine_quality.csv"]');
    try {
      await page.waitForFunction(() => {
        const btn = document.querySelector('.nav-btn[data-tab="tab-inspector"]');
        return btn && !btn.hasAttribute("disabled");
      }, { timeout: 8000 });
      console.log("✅ Wine Quality dataset loaded OK");
    } catch (e) {
      errors.push("❌ FAIL: Wine Quality preset did NOT load in time");
      console.error("❌ FAIL: Wine Quality preset did NOT load");
    }
    await sleep(500);

    // ── TEST 2: Table Inspector ──
    console.log("\n▶ Step 2: Testing Table Inspector tab...");
    await page.click('.nav-btn[data-tab="tab-inspector"]');
    await sleep(800);
    const tableRows = await page.$$("tbody tr");
    if (tableRows.length > 0) {
      console.log(`✅ Table Inspector: ${tableRows.length} rows visible`);
    } else {
      errors.push("❌ FAIL: Table Inspector shows 0 rows");
      console.error("❌ FAIL: Table Inspector shows 0 rows");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_1_table.png") });

    // ── TEST 3: Sort a column ──
    console.log("\n▶ Step 3: Testing table column sort...");
    const thHeaders = await page.$$("thead th");
    if (thHeaders.length > 0) {
      await thHeaders[0].click();
      await sleep(300);
      await thHeaders[0].click();
      await sleep(300);
      console.log("✅ Column sort clicks succeeded");
    } else {
      errors.push("❌ FAIL: No table headers found to test sort");
    }

    // ── TEST 4: Data Refiner ──
    console.log("\n▶ Step 4: Testing Data Refiner tab...");
    await page.click('.nav-btn[data-tab="tab-refiner"]');
    await sleep(800);
    const refinerPanels = await page.$$(".cleaner-panel");
    if (refinerPanels.length > 0) {
      console.log(`✅ Data Refiner: ${refinerPanels.length} panels loaded`);
    } else {
      errors.push("❌ FAIL: Data Refiner has no panels rendered");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_2_refiner.png") });

    // Test Apply Scaling button
    const scalingSelects = await page.$$("#refiner-component-wrapper select");
    if (scalingSelects.length >= 2) {
      await scalingSelects[0].select("density");
      await sleep(200);
      await scalingSelects[1].select("minmax");
      await sleep(200);
      const allButtons = await page.$$(".cleaner-panel button");
      for (const btn of allButtons) {
        const txt = await page.evaluate((el) => el.textContent.trim(), btn);
        if (txt.includes("Apply Scaling")) {
          await btn.click();
          await sleep(500);
          console.log("✅ Apply Scaling button works");
          break;
        }
      }
    }

    // ── TEST 5: Stat Profiler ──
    console.log("\n▶ Step 5: Testing Stat Profiler tab...");
    await page.click('.nav-btn[data-tab="tab-profiler"]');
    await sleep(800);
    const profilerSelect = await page.$("#profiler-var-select");
    if (profilerSelect) {
      const options = await page.$$eval("#profiler-var-select option", (opts) => opts.length);
      console.log(`✅ Stat Profiler: Selector has ${options} column options`);
    } else {
      errors.push("❌ FAIL: Stat Profiler selector not found");
    }
    const profilerContent = await page.$("#profiler-display-area");
    const profilerHTML = profilerContent ? await page.evaluate((el) => el.innerHTML.length, profilerContent) : 0;
    if (profilerHTML > 100) {
      console.log("✅ Stat Profiler content rendered OK");
    } else {
      errors.push("❌ FAIL: Stat Profiler display area is empty");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_3_profiler.png") });

    // ── TEST 6: Visual Explorer ──
    console.log("\n▶ Step 6: Testing Visual Explorer tab...");
    await page.click('.nav-btn[data-tab="tab-visualiser"]');
    await sleep(1200);
    const chartCanvas = await page.$("canvas");
    if (chartCanvas) {
      console.log("✅ Visual Explorer: Chart.js canvas found and rendered");
    } else {
      errors.push("❌ FAIL: No chart canvas found in Visual Explorer");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_4_visualiser.png") });

    // ── TEST 7: Correlation Heatmap ──
    console.log("\n▶ Step 7: Testing Correlation Heatmap tab...");
    await page.click('.nav-btn[data-tab="tab-heatmap"]');
    await sleep(1000);
    const heatmapCanvas = await page.$("canvas");
    if (heatmapCanvas) {
      console.log("✅ Heatmap: Canvas rendered OK");
    } else {
      errors.push("❌ FAIL: No heatmap canvas found");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_5_heatmap.png") });

    // ── TEST 8: Target Influence ──
    console.log("\n▶ Step 8: Testing Target Influence tab...");
    await page.click('.nav-btn[data-tab="tab-influence"]');
    await sleep(800);
    const targetWrapper = await page.$("#target-component-wrapper");
    const targetHTML = targetWrapper ? await page.evaluate((el) => el.innerHTML.length, targetWrapper) : 0;
    if (targetHTML > 100) {
      console.log("✅ Target Influence: Content rendered OK");
    } else {
      errors.push("❌ FAIL: Target Influence content is empty");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_6_influence.png") });

    // ── TEST 9: ML Modeler ──
    console.log("\n▶ Step 9: Testing ML Modeler tab...");
    await page.click('.nav-btn[data-tab="tab-modeler"]');
    await sleep(800);
    const modelerWrapper = await page.$("#modeler-component-wrapper");
    const modelerHTML = modelerWrapper ? await page.evaluate((el) => el.innerHTML.length, modelerWrapper) : 0;
    if (modelerHTML > 100) {
      console.log("✅ ML Modeler: Content rendered OK");
    } else {
      errors.push("❌ FAIL: ML Modeler content is empty");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_7_modeler.png") });

    // Try training a model
    await page.select(".modeler-config-panel select", "quality").catch(() => {});
    await sleep(300);
    const checkboxes = await page.$$(".features-checklist-grid input[type='checkbox']");
    for (const cb of checkboxes) {
      const val = await page.evaluate((el) => el.value, cb);
      if (val === "alcohol" || val === "sulphates") {
        const checked = await page.evaluate((el) => el.checked, cb);
        if (!checked) await cb.click();
      }
    }
    await sleep(300);
    const trainBtn = await page.$(".btn-primary.w-full");
    if (trainBtn) {
      await trainBtn.click();
      await sleep(4000);
      const results = await page.$("#model-results-panel");
      const resultsHTML = results ? await page.evaluate((el) => el.innerHTML.length, results) : 0;
      if (resultsHTML > 100) {
        console.log("✅ ML Model trained and results rendered OK");
      } else {
        errors.push("❌ FAIL: ML Model results panel is empty after training");
      }
    } else {
      errors.push("❌ FAIL: Train Model button not found");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_8_trained.png") });

    // ── TEST 10: Executive Report ──
    console.log("\n▶ Step 10: Testing Executive Report tab...");
    await page.click('.nav-btn[data-tab="tab-report"]');
    await sleep(1200);
    const reportWrapper = await page.$("#report-component-wrapper");
    const reportHTML = reportWrapper ? await page.evaluate((el) => el.innerHTML.length, reportWrapper) : 0;
    if (reportHTML > 100) {
      console.log("✅ Executive Report: Content rendered OK");
    } else {
      errors.push("❌ FAIL: Executive Report content is empty");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_9_report.png") });

    // ── TEST 11: Theme Toggle ──
    console.log("\n▶ Step 11: Testing theme toggle...");
    await page.click("#theme-toggle-btn");
    await sleep(500);
    const isLight = await page.evaluate(() => document.body.classList.contains("light-theme"));
    if (isLight) {
      console.log("✅ Theme toggle: Switched to Light mode OK");
    } else {
      errors.push("❌ FAIL: Theme toggle did not apply light-theme class");
    }
    await page.click("#theme-toggle-btn"); // Switch back
    await sleep(300);

    // ── TEST 12: Upload CSV file ──
    console.log("\n▶ Step 12: Testing Titanic preset...");
    await page.click('.nav-btn[data-tab="tab-upload"]');
    await sleep(500);
    await page.click('.preset-dataset-card[data-preset="titanic.csv"]');
    try {
      await page.waitForFunction(() => {
        const tag = document.getElementById("header-dataset-tag");
        return tag && tag.textContent.includes("titanic");
      }, { timeout: 8000 });
      console.log("✅ Titanic preset loaded OK");
    } catch (e) {
      errors.push("❌ FAIL: Titanic preset loading failed or timed out");
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "diag_10_titanic.png") });

  } catch (err) {
    console.error("❌ CRITICAL DIAGNOSTIC ERROR:", err);
    errors.push(`❌ CRITICAL: ${err.message}`);
  } finally {
    await browser.close();
  }

  // ── FINAL REPORT ──
  console.log("\n");
  console.log("==========================================================");
  console.log("📋 DIAGNOSTIC SUMMARY REPORT");
  console.log("==========================================================");
  console.log(`Total JS Errors:    ${errors.length}`);
  console.log(`Total JS Warnings:  ${warnings.length}`);
  console.log("");

  if (errors.length === 0) {
    console.log("🎉 ALL FUNCTIONS WORKING PERFECTLY! Zero errors detected.");
  } else {
    console.log("🚨 ISSUES FOUND:");
    errors.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));
  }

  if (warnings.length > 0) {
    console.log("\n⚠️  WARNINGS:");
    warnings.forEach((w, i) => console.log(`  ${i + 1}. ${w}`));
  }

  console.log("==========================================================");
  console.log("Screenshots saved to:", SCREENSHOT_DIR);
  console.log("==========================================================");
}

runDiagnostic();
