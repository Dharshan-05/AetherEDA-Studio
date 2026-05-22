import { DataStore } from "./dataStore.js";
import { InsightsGenerator } from "./insights.js";
import { TableComponent } from "./components/tableComponent.js";
import { ChartComponent } from "./components/chartComponent.js";
import { HeatmapComponent } from "./components/heatmapComponent.js";
import { TargetComponent } from "./components/targetComponent.js";
import { CleanerComponent } from "./components/cleanerComponent.js";
import { ModelComponent } from "./components/modelComponent.js";
import { ReportComponent } from "./components/reportComponent.js";
import { UI } from "./ui.js";

/**
 * AetherEDA Studio Principal Bootstrapping Layer
 * Coordinates dependencies, initializes components, and unlocks DOM state.
 */
document.addEventListener("DOMContentLoaded", () => {
  console.log("🚀 Bootstrapping AetherEDA Studio application layers...");

  // 1. Initialize core reactive state engines
  const store = new DataStore();
  const insights = new InsightsGenerator(store);

  // 2. Instantiate decoupled dashboard components
  const table = new TableComponent("table-component-wrapper", store);
  const chart = new ChartComponent("chart-component-wrapper", store);
  const heatmap = new HeatmapComponent("heatmap-component-wrapper", store);
  const target = new TargetComponent("target-component-wrapper", store);
  const cleaner = new CleanerComponent("refiner-component-wrapper", store);
  const model = new ModelComponent("modeler-component-wrapper", store);
  const report = new ReportComponent("report-component-wrapper", store, insights);

  // 3. Mount principal UI and event bridge
  const ui = new UI(store, {
    table,
    chart,
    heatmap,
    target,
    cleaner,
    model,
    report
  });

  console.log("🌟 AetherEDA Studio application is now fully loaded, reactive, and live!");
});
