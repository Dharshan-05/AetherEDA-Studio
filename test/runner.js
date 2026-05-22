// Dependency-Free Unit Test Runner for AetherEDA Studio
// Runs statistical verification scripts and logs reports in high-contrast ANSI colors.

const fs = require("fs");
const path = require("path");

// ANSI color escape codes for terminal outputs
const COLORS = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
  yellow: "\x1b[33m",
  magenta: "\x1b[35m",
  bright: "\x1b[1m"
};

let passCount = 0;
let failCount = 0;
const failures = [];

function assert(condition, message) {
  if (condition) {
    passCount++;
  } else {
    failCount++;
    const err = new Error("Assertion failed: " + message);
    failures.push({ message, stack: err.stack });
    throw err;
  }
}

function assertClose(actual, expected, tolerance = 0.0001, message = "") {
  const diff = Math.abs(actual - expected);
  const ok = diff <= tolerance;
  assert(ok, `${message || "Value proximity test"} [Expected ~${expected}, Got ${actual}, Diff: ${diff}]`);
}

async function runSuite(name, tests) {
  console.log(`\n${COLORS.bright}${COLORS.magenta}▶ Running Suite: ${name}${COLORS.reset}`);
  
  for (const [testName, testFn] of Object.entries(tests)) {
    const startTime = Date.now();
    try {
      await testFn({ assert, assertClose });
      const duration = Date.now() - startTime;
      console.log(`  ${COLORS.green}✔ PASSED${COLORS.reset} - ${testName} (${duration}ms)`);
    } catch (err) {
      console.log(`  ${COLORS.red}✘ FAILED${COLORS.reset} - ${testName}`);
      console.error(`    ${COLORS.red}${err.message}${COLORS.reset}`);
    }
  }
}

// Global assert frameworks exposed to importing scripts
global.assert = assert;
global.assertClose = assertClose;

async function bootstrap() {
  console.log("==========================================================");
  console.log(`🧪 ${COLORS.bright}${COLORS.cyan}AetherEDA Automated Mathematical Test Harness${COLORS.reset} 🧪`);
  console.log("==========================================================");

  const startClock = Date.now();
  
  try {
    // Dynamic import of stats test file using ESM compatible structure
    const testPath = path.join(__dirname, "stats.test.js");
    const testSuiteModule = require(testPath);
    
    if (testSuiteModule.suites) {
      for (const [suiteName, tests] of Object.entries(testSuiteModule.suites)) {
        await runSuite(suiteName, tests);
      }
    }
  } catch (err) {
    console.error(`${COLORS.red}Test Harness Execution Error:${COLORS.reset}`, err);
    process.exit(1);
  }
  
  const totalClock = Date.now() - startClock;
  
  console.log("\n==========================================================");
  console.log(`${COLORS.bright}📊 VERIFICATION SUMMARY${COLORS.reset}`);
  console.log("==========================================================");
  console.log(`Total Assertions Run: ${passCount + failCount}`);
  console.log(`Passed Checks:        ${COLORS.green}${passCount}${COLORS.reset}`);
  console.log(`Failed Checks:        ${failCount > 0 ? COLORS.red : COLORS.reset}${failCount}${COLORS.reset}`);
  console.log(`Total Duration:       ${totalClock}ms`);
  console.log("==========================================================");

  if (failCount > 0) {
    console.log(`\n${COLORS.bright}${COLORS.red}🚨 WARNING: ${failCount} mathematical checks failed! Please review formulas.${COLORS.reset}\n`);
    failures.forEach((f, idx) => {
      console.log(`${COLORS.bright}${idx + 1}. ${f.message}${COLORS.reset}`);
      console.log(f.stack.split("\n").slice(1, 4).join("\n"));
      console.log("----------------------------------------------------------");
    });
    process.exit(1);
  } else {
    console.log(`\n🎉 ${COLORS.bright}${COLORS.green}ALL MATHEMATICAL FORMULAS VERIFIED SUCCESSFUL AND READY FOR PRODUCTION!${COLORS.reset} 🎉\n`);
    process.exit(0);
  }
}

bootstrap();
