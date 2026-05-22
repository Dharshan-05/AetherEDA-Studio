import { DomUtils } from "../utils/domUtils.js";
import { MathUtils } from "../utils/mathUtils.js";

/**
 * AetherEDA Data Refiner Component
 * Coordinates missing value analysis, Z-score standardisation, Min-Max scaling,
 * one-hot encoding, column dropping, and dynamic state synchronization.
 */
export class CleanerComponent {
  constructor(containerId, store) {
    this.container = document.getElementById(containerId);
    this.store = store;
    this.log = []; // List of actions performed

    this.setupListeners();
  }

  setupListeners() {
    this.store.subscribe("data_changed", () => {
      this.render();
    });
  }

  addLog(action) {
    const time = new Date().toLocaleTimeString();
    this.log.unshift(`[${time}] ${action}`);
  }

  render() {
    if (!this.container) return;
    DomUtils.empty(this.container);

    const columns = this.store.getColumns();
    const rows = this.store.getRows();

    if (!rows || rows.length === 0) {
      const emptyState = DomUtils.create("div", { className: "empty-state-panel text-center py-8" });
      emptyState.appendChild(DomUtils.create("p", { text: "No dataset loaded. Please upload a file to begin refining." }));
      this.container.appendChild(emptyState);
      return;
    }

    const header = DomUtils.create("div", { className: "section-intro mb-6" });
    header.appendChild(DomUtils.create("h2", { text: "Data Refinement & Pre-processing Studio" }));
    header.appendChild(DomUtils.create("p", { className: "text-muted text-sm", text: "Clean and transform your dataset. All operations run locally and update all analytics, charts, and models instantly." }));
    this.container.appendChild(header);

    // Grid Layout for pre-processors
    const workspaceGrid = DomUtils.create("div", { className: "cleaner-grid-layout" });

    // Left Column: Operations Panels
    const operationsCol = DomUtils.create("div", { className: "cleaner-operations-column" });

    // Panel 1: Imputation & Clean Blanks
    const imputePanel = this.buildImputationPanel(columns, rows);
    operationsCol.appendChild(imputePanel);

    // Panel 2: Numerical Scaling
    const scalePanel = this.buildScalingPanel(columns);
    operationsCol.appendChild(scalePanel);

    // Panel 3: Categorical Encoding
    const encodePanel = this.buildEncodingPanel(columns);
    operationsCol.appendChild(encodePanel);

    // Panel 4: Column Trimming
    const trimPanel = this.buildTrimmingPanel(columns);
    operationsCol.appendChild(trimPanel);

    workspaceGrid.appendChild(operationsCol);

    // Right Column: Summary & Logs
    const summaryCol = DomUtils.create("div", { className: "cleaner-summary-column" });
    
    // Dataset Missing Values Summary Table
    const missingSummary = this.buildMissingSummaryPanel(columns, rows);
    summaryCol.appendChild(missingSummary);

    // Refiner Activity Log
    const logPanel = this.buildLogPanel();
    summaryCol.appendChild(logPanel);

    workspaceGrid.appendChild(summaryCol);
    this.container.appendChild(workspaceGrid);
  }

  buildImputationPanel(columns, rows) {
    const panel = DomUtils.create("div", { className: "glass-panel p-5 mb-4 cleaner-panel" });
    panel.appendChild(DomUtils.create("h3", { text: "🩹 Missing Value Imputation" }));
    panel.appendChild(DomUtils.create("p", { className: "text-muted text-xs mb-3", text: "Fill missing cells dynamically without dropping informative records." }));

    const form = DomUtils.create("div", { className: "form-group flex-wrap align-end gap-3" });

    const colGroup = DomUtils.create("div", { className: "form-item flex-1" });
    colGroup.appendChild(DomUtils.create("label", { text: "Select Column:" }));
    const select = DomUtils.create("select", { className: "select-field w-full" });
    columns.forEach(col => {
      select.appendChild(DomUtils.create("option", { attrs: { value: col }, text: `${col} (${this.store.getColumnType(col)})` }));
    });
    colGroup.appendChild(select);
    form.appendChild(colGroup);

    const methodGroup = DomUtils.create("div", { className: "form-item flex-1" });
    methodGroup.appendChild(DomUtils.create("label", { text: "Imputation Method:" }));
    const methodSelect = DomUtils.create("select", { className: "select-field w-full" });
    methodSelect.appendChild(DomUtils.create("option", { attrs: { value: "mean" }, text: "Mean (Numeric)" }));
    methodSelect.appendChild(DomUtils.create("option", { attrs: { value: "median" }, text: "Median (Numeric)" }));
    methodSelect.appendChild(DomUtils.create("option", { attrs: { value: "mode" }, text: "Mode (Categorical)" }));
    methodSelect.appendChild(DomUtils.create("option", { attrs: { value: "constant" }, text: "Custom Constant" }));
    methodGroup.appendChild(methodSelect);
    form.appendChild(methodGroup);

    const constantInputGroup = DomUtils.create("div", { className: "form-item flex-1 hidden-view" });
    constantInputGroup.appendChild(DomUtils.create("label", { text: "Custom Constant Value:" }));
    const constantInput = DomUtils.create("input", { className: "input-field w-full", attrs: { type: "text", placeholder: "e.g., Unknown" } });
    constantInputGroup.appendChild(constantInput);
    form.appendChild(constantInputGroup);

    // Toggle custom value input visibility
    methodSelect.addEventListener("change", (e) => {
      if (e.target.value === "constant") {
        constantInputGroup.classList.remove("hidden-view");
      } else {
        constantInputGroup.classList.add("hidden-view");
      }
    });

    const actionBtn = DomUtils.create("button", {
      className: "btn btn-primary mt-2",
      text: "Apply Imputation",
      events: {
        click: () => {
          const col = select.value;
          const method = methodSelect.value;
          const constVal = constantInput.value;
          this.executeImputation(col, method, constVal);
        }
      }
    });

    panel.appendChild(form);
    panel.appendChild(actionBtn);
    return panel;
  }

  buildScalingPanel(columns) {
    const panel = DomUtils.create("div", { className: "glass-panel p-5 mb-4 cleaner-panel" });
    panel.appendChild(DomUtils.create("h3", { text: "⚖️ Continuous Feature Scaling" }));
    panel.appendChild(DomUtils.create("p", { className: "text-muted text-xs mb-3", text: "Standardise or normalize continuous columns for numerical model convergence." }));

    const form = DomUtils.create("div", { className: "form-group flex-wrap align-end gap-3" });

    const colGroup = DomUtils.create("div", { className: "form-item flex-1" });
    colGroup.appendChild(DomUtils.create("label", { text: "Select Numeric Column:" }));
    const select = DomUtils.create("select", { className: "select-field w-full" });
    columns.forEach(col => {
      if (this.store.getColumnType(col) === "numeric") {
        select.appendChild(DomUtils.create("option", { attrs: { value: col }, text: col }));
      }
    });
    colGroup.appendChild(select);
    form.appendChild(colGroup);

    const scaleGroup = DomUtils.create("div", { className: "form-item flex-1" });
    scaleGroup.appendChild(DomUtils.create("label", { text: "Scaling Technique:" }));
    const scaleSelect = DomUtils.create("select", { className: "select-field w-full" });
    scaleSelect.appendChild(DomUtils.create("option", { attrs: { value: "zscore" }, text: "Z-Score Standardization (μ=0, σ=1)" }));
    scaleSelect.appendChild(DomUtils.create("option", { attrs: { value: "minmax" }, text: "Min-Max Normalization ([0,1] range)" }));
    scaleGroup.appendChild(scaleSelect);
    form.appendChild(scaleGroup);

    const actionBtn = DomUtils.create("button", {
      className: "btn btn-primary mt-2",
      text: "Apply Scaling",
      events: {
        click: () => {
          if (!select.value) return;
          this.executeScaling(select.value, scaleSelect.value);
        }
      }
    });

    panel.appendChild(form);
    panel.appendChild(actionBtn);
    return panel;
  }

  buildEncodingPanel(columns) {
    const panel = DomUtils.create("div", { className: "glass-panel p-5 mb-4 cleaner-panel" });
    panel.appendChild(DomUtils.create("h3", { text: "🧩 One-Hot Categorical Encoding" }));
    panel.appendChild(DomUtils.create("p", { className: "text-muted text-xs mb-3", text: "Convert text or category labels into binary numerical columns for linear/logistic regressions." }));

    const form = DomUtils.create("div", { className: "form-group flex-wrap align-end gap-3" });

    const colGroup = DomUtils.create("div", { className: "form-item flex-1" });
    colGroup.appendChild(DomUtils.create("label", { text: "Select Categorical Column:" }));
    const select = DomUtils.create("select", { className: "select-field w-full" });
    columns.forEach(col => {
      if (this.store.getColumnType(col) === "categorical") {
        select.appendChild(DomUtils.create("option", { attrs: { value: col }, text: col }));
      }
    });
    colGroup.appendChild(select);
    form.appendChild(colGroup);

    const actionBtn = DomUtils.create("button", {
      className: "btn btn-primary mt-2",
      text: "Encode Variable",
      events: {
        click: () => {
          if (!select.value) return;
          this.executeOneHotEncoding(select.value);
        }
      }
    });

    panel.appendChild(form);
    panel.appendChild(actionBtn);
    return panel;
  }

  buildTrimmingPanel(columns) {
    const panel = DomUtils.create("div", { className: "glass-panel p-5 mb-4 cleaner-panel" });
    panel.appendChild(DomUtils.create("h3", { text: "✂️ Column Drop & Trim" }));
    panel.appendChild(DomUtils.create("p", { className: "text-muted text-xs mb-3", text: "Purge noisy, unique identifiers, or irrelevant variables from your workspace." }));

    const form = DomUtils.create("div", { className: "form-group flex-wrap align-end gap-3" });

    const colGroup = DomUtils.create("div", { className: "form-item flex-1" });
    colGroup.appendChild(DomUtils.create("label", { text: "Select Column to Purge:" }));
    const select = DomUtils.create("select", { className: "select-field w-full" });
    columns.forEach(col => {
      select.appendChild(DomUtils.create("option", { attrs: { value: col }, text: col }));
    });
    colGroup.appendChild(select);
    form.appendChild(colGroup);

    const actionBtn = DomUtils.create("button", {
      className: "btn btn-danger mt-2",
      text: "Drop Column",
      events: {
        click: () => {
          const col = select.value;
          if (confirm(`Are you absolutely sure you want to drop column "${col}" from the dataset?`)) {
            this.executeDropColumn(col);
          }
        }
      }
    });

    panel.appendChild(form);
    panel.appendChild(actionBtn);
    return panel;
  }

  buildMissingSummaryPanel(columns, rows) {
    const panel = DomUtils.create("div", { className: "glass-panel p-5 mb-4 cleaner-panel" });
    panel.appendChild(DomUtils.create("h3", { text: "📊 Dataset Completeness Profile" }));

    const tableWrapper = DomUtils.create("div", { className: "table-responsive text-sm mt-3", style: { maxHeight: "250px", overflowY: "auto" } });
    const table = DomUtils.create("table", { className: "data-table text-xs" });
    
    const thead = DomUtils.create("thead");
    thead.appendChild(DomUtils.create("tr", {}, [
      DomUtils.create("th", { text: "Variable" }),
      DomUtils.create("th", { text: "Type" }),
      DomUtils.create("th", { text: "Missing Cells" }),
      DomUtils.create("th", { text: "% Missing" })
    ]));
    table.appendChild(thead);

    const tbody = DomUtils.create("tbody");
    columns.forEach(col => {
      const blanks = rows.filter(row => {
        const val = row[col];
        return val === undefined || val === null || String(val).trim() === "";
      }).length;
      const pct = ((blanks / rows.length) * 100).toFixed(1);

      const tr = DomUtils.create("tr", { className: blanks > 0 ? "table-danger-light" : "" });
      tr.appendChild(DomUtils.create("td", { text: col, style: { fontWeight: "500" } }));
      tr.appendChild(DomUtils.create("td", { text: this.store.getColumnType(col) }));
      tr.appendChild(DomUtils.create("td", { text: `${blanks} / ${rows.length}` }));
      tr.appendChild(DomUtils.create("td", { text: `${pct}%`, style: { color: blanks > 0 ? "var(--accent-red)" : "inherit" } }));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    tableWrapper.appendChild(table);
    panel.appendChild(tableWrapper);

    // Add a shortcut button to drop all rows with missing values
    const cleanAllBtn = DomUtils.create("button", {
      className: "btn btn-secondary btn-sm mt-4 w-full",
      text: "⚡ Drop Rows with Missing Values",
      events: {
        click: () => {
          if (confirm("Drop all rows containing any missing cells? This is irreversible.")) {
            this.executeDropMissingRows();
          }
        }
      }
    });
    panel.appendChild(cleanAllBtn);

    return panel;
  }

  buildLogPanel() {
    const panel = DomUtils.create("div", { className: "glass-panel p-5 cleaner-panel" });
    panel.appendChild(DomUtils.create("h3", { text: "📜 Refinement Log" }));

    const logBox = DomUtils.create("div", {
      className: "refiner-log-box mt-3 text-xs font-mono p-3",
      style: {
        maxHeight: "180px",
        overflowY: "auto",
        backgroundColor: "rgba(0,0,0,0.2)",
        borderRadius: "var(--radius-sm)",
        border: "1px solid var(--border-color)",
        color: "var(--accent-cyan)",
        lineHeight: "1.5"
      }
    });

    if (this.log.length === 0) {
      logBox.appendChild(DomUtils.create("div", { className: "text-muted", text: "No transformations performed in this session." }));
    } else {
      this.log.forEach(entry => {
        logBox.appendChild(DomUtils.create("div", { text: entry }));
      });
    }

    panel.appendChild(logBox);
    return panel;
  }

  // --- TRANSFORMATION EXECUTION ENGINE ---

  executeImputation(col, method, constVal) {
    const rows = this.store.getRows();
    const cells = rows.map(r => r[col]);
    const validCells = cells.filter(v => v !== undefined && v !== null && String(v).trim() !== "");

    if (validCells.length === rows.length) {
      alert(`Column "${col}" has 0 missing cells. Imputation omitted.`);
      return;
    }

    let filler = null;

    if (method === "mean" || method === "median") {
      const numCells = validCells.map(Number).filter(v => !isNaN(v));
      if (numCells.length === 0) {
        alert("Imputation failed: Column has no valid numeric cells for mean/median computation.");
        return;
      }
      const desc = MathUtils.describeNumeric(numCells);
      filler = method === "mean" ? desc.mean : desc.median;
      // Round to 3 decimals for display and neatness
      filler = Number(filler.toFixed(3));
    } else if (method === "mode") {
      const desc = MathUtils.describeCategorical(validCells);
      filler = desc.topValue;
      if (!filler || filler === "[Missing]") {
        alert("Imputation failed: No suitable mode found.");
        return;
      }
    } else if (method === "constant") {
      if (constVal.trim() === "") {
        alert("Imputation failed: Please enter a non-empty constant string.");
        return;
      }
      filler = constVal.trim();
    }

    let fillCount = 0;
    rows.forEach(row => {
      const val = row[col];
      if (val === undefined || val === null || String(val).trim() === "") {
        row[col] = String(filler);
        fillCount++;
      }
    });

    this.addLog(`Imputed ${fillCount} missing values in "${col}" using [${method.toUpperCase()}: ${filler}]`);
    this.store.autoDeduceColumnTypes();
    this.store.publish("data_changed");
  }

  executeScaling(col, scaleType) {
    const rows = this.store.getRows();
    const cells = rows.map(r => Number(r[col])).filter(v => !isNaN(v));

    if (cells.length === 0) {
      alert(`Scaling failed: Column "${col}" contains no valid numeric cells.`);
      return;
    }

    if (scaleType === "zscore") {
      const desc = MathUtils.describeNumeric(cells);
      const mean = desc.mean;
      const std = desc.stdDev || 1;

      rows.forEach(row => {
        const val = Number(row[col]);
        if (!isNaN(val)) {
          row[col] = String(((val - mean) / std).toFixed(4));
        }
      });
      this.addLog(`Standardized "${col}" via Z-Score (μ=0, σ=1)`);
    } else if (scaleType === "minmax") {
      const desc = MathUtils.describeNumeric(cells);
      const min = desc.min;
      const max = desc.max;
      const range = max - min || 1;

      rows.forEach(row => {
        const val = Number(row[col]);
        if (!isNaN(val)) {
          row[col] = String(((val - min) / range).toFixed(4));
        }
      });
      this.addLog(`Normalized "${col}" via Min-Max Scaling [0,1]`);
    }

    this.store.autoDeduceColumnTypes();
    this.store.publish("data_changed");
  }

  executeOneHotEncoding(col) {
    const rows = this.store.getRows();
    const columns = this.store.getColumns();

    // Identify unique categorical classes
    const values = rows.map(r => {
      const val = r[col];
      return val === undefined || val === null || String(val).trim() === "" ? "Missing" : String(val).trim();
    });
    const uniqueValues = [...new Set(values)];

    if (uniqueValues.length < 2) {
      alert("One-hot encoding aborted: Variable must contain at least 2 distinct values.");
      return;
    }

    if (uniqueValues.length > 25) {
      if (!confirm(`Warning: Column "${col}" contains ${uniqueValues.length} distinct classes. One-hot encoding will generate ${uniqueValues.length} new binary columns, which might clutter your dataset. Continue?`)) {
        return;
      }
    }

    // Append new columns and populate values
    const newColNames = [];
    uniqueValues.forEach(val => {
      // Create clean alphanumeric column names (replace spaces and symbols with underscores)
      const cleanValName = val.replace(/[^a-zA-Z0-9]/g, "_");
      const newColName = `${col}_${cleanValName}`;
      newColNames.push(newColName);

      // Add to store columns listing
      if (!columns.includes(newColName)) {
        columns.push(newColName);
      }

      // Fill values for each row
      rows.forEach(row => {
        const rVal = row[col];
        const rCleanVal = rVal === undefined || rVal === null || String(rVal).trim() === "" ? "Missing" : String(rVal).trim();
        row[newColName] = rCleanVal === val ? "1" : "0";
      });
    });

    // Drop the original column to complete encoding
    const origIdx = columns.indexOf(col);
    if (origIdx !== -1) {
      columns.splice(origIdx, 1);
    }
    rows.forEach(row => {
      delete row[col];
    });

    this.addLog(`Encoded categorical column "${col}" into binary fields: ${newColNames.join(", ")}`);
    this.store.autoDeduceColumnTypes();
    this.store.publish("data_changed");
  }

  executeDropColumn(col) {
    const columns = this.store.getColumns();
    const rows = this.store.getRows();

    const idx = columns.indexOf(col);
    if (idx !== -1) {
      columns.splice(idx, 1);
    }

    rows.forEach(row => {
      delete row[col];
    });

    this.addLog(`Purged variable "${col}" from active workspace`);
    this.store.autoDeduceColumnTypes();
    this.store.publish("data_changed");
  }

  executeDropMissingRows() {
    const columns = this.store.getColumns();
    const rows = this.store.getRows();
    const initialCount = rows.length;

    const cleanedRows = rows.filter(row => {
      return !columns.some(col => {
        const val = row[col];
        return val === undefined || val === null || String(val).trim() === "";
      });
    });

    const droppedCount = initialCount - cleanedRows.length;
    if (droppedCount === 0) {
      alert("0 missing rows identified. Cleaning omitted.");
      return;
    }

    // Mutate state in store directly
    this.store.rows = cleanedRows;

    // Reset indices
    this.store.rows.forEach((row, idx) => {
      row.__idx = idx;
    });

    this.addLog(`Cleaned rows: Dropped ${droppedCount} incomplete entries. Remaining records: ${cleanedRows.length}`);
    this.store.autoDeduceColumnTypes();
    this.store.publish("data_changed");
  }
}
