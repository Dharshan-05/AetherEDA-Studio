const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");

const SCREENSHOT_DIR = "C:\\Users\\Dharshan\\.gemini\\antigravity\\brain\\7495ab92-b7d9-4e5b-914c-613bede761d5";

// Ensure screenshots directory exists
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runAutomation() {
  console.log("==========================================================");
  console.log("🤖 Starting Chrome Automated End-to-End Visual Suite 🤖");
  console.log("==========================================================");

  // Launch headless browser
  console.log("▶ Launching Chrome/Chromium browser...");
  const browser = await puppeteer.launch({
    headless: "new",
    defaultViewport: { width: 1440, height: 900 }
  });

  try {
    const page = await browser.newPage();
    
    // Wire up console and error event loggers
    page.on('console', msg => console.log('🌐 BROWSER LOG:', msg.text()));
    page.on('pageerror', err => console.error('🚨 BROWSER EXCEPTION:', err.toString()));

    console.log("▶ Navigating to AetherEDA Studio (http://localhost:3000)...");
    await page.goto("http://localhost:3000", { waitUntil: "networkidle2" });

    // Step 0: Upload landing page
    console.log("📸 Capturing Step 0: Load Data Landing Page...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_0_load_data.png") });

    // Sleep for 1500ms to ensure DOM event handlers are fully bound
    console.log("⏳ Allowing UI handlers to bind...");
    await sleep(1500);

    // Step 1: Load preset
    console.log("▶ Clicking 'Wine Quality Dataset' preset card...");
    await page.click('.preset-dataset-card[data-preset="wine_quality.csv"]');
    
    // Wait for the buttons to activate
    console.log("⏳ Waiting for Wine Quality dataset to initialize...");
    await page.waitForFunction(() => {
      const btn = document.querySelector('.nav-btn[data-tab="tab-inspector"]');
      return btn && !btn.classList.contains("nav-disabled");
    }, { timeout: 10000 });

    console.log("🎉 Dataset loaded successfully! Navigating tabs...");

    // Step 1: Table Inspector
    console.log("▶ Navigating to: Table Inspector...");
    await page.click('.nav-btn[data-tab="tab-inspector"]');
    await sleep(500);
    console.log("📸 Capturing Step 1: Table Inspector Grid...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_1_table_inspector.png") });

    // Step 2: Data Refiner
    console.log("▶ Navigating to: Data Refiner...");
    await page.click('.nav-btn[data-tab="tab-refiner"]');
    await sleep(500);
    console.log("📸 Capturing Step 2: Data Refiner Pre-processors...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_2_data_refiner.png") });

    // Let's perform a scaling refinement!
    console.log("▶ Performing Scaling transformation in Data Refiner...");
    // Choose numeric column: density
    await page.select('#refiner-component-wrapper select', 'density'); 
    await sleep(300);
    // Apply Min-Max scaling
    // The second select is scaling technique, which has options: zscore, minmax
    const scalingSelects = await page.$$('#refiner-component-wrapper select');
    if (scalingSelects.length >= 2) {
      await scalingSelects[1].select('minmax');
    }
    await sleep(300);
    // Click "Apply Scaling"
    // It is the button in the scaling panel, containing text "Apply Scaling"
    const applyButtons = await page.$$('.cleaner-panel button');
    let scaleBtn = null;
    for (const btn of applyButtons) {
      const txt = await page.evaluate(el => el.textContent, btn);
      if (txt.includes("Apply Scaling")) {
        scaleBtn = btn;
        break;
      }
    }
    if (scaleBtn) {
      await scaleBtn.click();
      console.log("⚡ Min-Max Scaling applied to column 'density'!");
      await sleep(1000);
      console.log("📸 Capturing post-scaling refiner state...");
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_2_data_refined.png") });
    }

    // Step 3: Stat Profiler
    console.log("▶ Navigating to: Stat Profiler...");
    await page.click('.nav-btn[data-tab="tab-profiler"]');
    await sleep(500);
    console.log("📸 Capturing Step 3: Stat Profiler...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_3_stat_profiler.png") });

    // Step 4: Visual Explorer
    console.log("▶ Navigating to: Visual Explorer...");
    await page.click('.nav-btn[data-tab="tab-visualiser"]');
    await sleep(1000); // Give Chart.js time to animate
    console.log("📸 Capturing Step 4: Visual Explorer Charts...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_4_visual_explorer.png") });

    // Step 5: Correlation Matrix Heatmap
    console.log("▶ Navigating to: Correlation Matrix...");
    await page.click('.nav-btn[data-tab="tab-heatmap"]');
    await sleep(800);
    console.log("📸 Capturing Step 5: Pearson Heatmap Canvas...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_5_correlation_matrix.png") });

    // Step 6: Target Influence Profiler
    console.log("▶ Navigating to: Target Influence...");
    await page.click('.nav-btn[data-tab="tab-influence"]');
    await sleep(500);
    console.log("📸 Capturing Step 6: Association Ranking list...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_6_target_influence.png") });

    // Step 7: ML Modeler & Training
    console.log("▶ Navigating to: ML Modeler...");
    await page.click('.nav-btn[data-tab="tab-modeler"]');
    await sleep(500);
    console.log("📸 Capturing Step 7: ML Modeler Configuration...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_7_ml_modeler.png") });

    // Configure model training!
    console.log("▶ Selecting 'quality' as regression target column...");
    await page.select('.modeler-config-panel select', 'quality'); 
    await sleep(300);

    // Let's check a few features in features checkbox checklist
    console.log("▶ Selecting features for Multiple Linear Regression (alcohol, pH, sulphates)...");
    const checkboxes = await page.$$('.features-checklist-grid input[type="checkbox"]');
    for (const cb of checkboxes) {
      const val = await page.evaluate(el => el.value, cb);
      if (val === "alcohol" || val === "pH" || val === "sulphates") {
        const isChecked = await page.evaluate(el => el.checked, cb);
        if (!isChecked) {
          await cb.click();
        }
      }
    }
    await sleep(500);

    // Click "Train Model"
    console.log("▶ Clicking 'Train Model' button to initiate gradient descent...");
    const trainBtn = await page.$('.btn-primary.w-full');
    if (trainBtn) {
      await trainBtn.click();
      
      // Wait for asynchronous epochs and convergence
      console.log("⏳ Training asynchronous epochs with Chart.js visualization...");
      await sleep(3000); // 3 seconds should be plenty for 500 epochs in chunks

      console.log("📸 Capturing Step 8: Trained ML Model Performance & Interactive Playground...");
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_8_model_trained.png") });
    } else {
      console.log("❌ Could not find Train Model button!");
    }

    // Step 8: Executive Report
    console.log("▶ Navigating to: Executive Report...");
    await page.click('.nav-btn[data-tab="tab-report"]');
    await sleep(1000);
    console.log("📸 Capturing Step 9: Printable Executive Summary...");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "step_9_executive_report.png") });

    console.log("==========================================================");
    console.log("🎉 ALL E2E AUTOMATION SCREENSHOTS CAPTURED SUCCESSFUL! 🎉");
    console.log(`Directory: ${SCREENSHOT_DIR}`);
    console.log("==========================================================");

  } catch (err) {
    console.error("❌ E2E AUTOMATION ERROR:", err);
  } finally {
    await browser.close();
  }
}

runAutomation();
