import { DomUtils } from "./utils/domUtils.js";
import { MathUtils } from "./utils/mathUtils.js";

/**
 * AetherEDA Principal UI and Layout Coordinator
 * Bridges DOM elements to core JS components and handles view switches, presets, and file uploading.
 */
export class UI {
  constructor(store, components) {
    this.store = store;
    this.components = components;

    // View tab configuration
    this.activeTab = "tab-upload";

    this.bindDOMEvents();
    this.setupStateSubscriptions();
  }

  bindDOMEvents() {
    // 1. Navigation Tab Switches
    const navButtons = document.querySelectorAll(".nav-btn");
    navButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        const targetView = btn.getAttribute("data-tab");
        this.switchTab(targetView);
      });
    });

    // 2. Dark/Light Theme Switching
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        document.body.classList.toggle("light-theme");
        themeBtn.textContent = document.body.classList.contains("light-theme") ? "🌙 Mode" : "☀️ Mode";
        
        // Notify components (like Chart.js and Heatmaps) to redraw color models
        this.store.publish("data_changed");
      });
    }

    // 3. Drag and Drop File Upload
    const dropZone = document.getElementById("drag-drop-zone");
    const fileInput = document.getElementById("csv-file-input");

    if (dropZone && fileInput) {
      dropZone.addEventListener("click", () => fileInput.click());
      
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) this.handleFileUpload(file);
      });

      dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("drag-hover");
      });

      ["dragleave", "dragend"].forEach(evt => {
        dropZone.addEventListener(evt, () => dropZone.classList.remove("drag-hover"));
      });

      dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("drag-hover");
        const file = e.dataTransfer.files[0];
        if (file) this.handleFileUpload(file);
      });
    }

    // 4. Curated Presets loading cards
    const presetCards = document.querySelectorAll(".preset-dataset-card");
    presetCards.forEach(card => {
      card.addEventListener("click", () => {
        const file = card.getAttribute("data-preset");
        this.loadPresetDataset(file);
      });
    });

    // 5. Stat Profiler Variable Selector
    const statVarSelect = document.getElementById("profiler-var-select");
    if (statVarSelect) {
      statVarSelect.addEventListener("change", (e) => {
        this.renderVariableProfile(e.target.value);
      });
    }
  }

  setupStateSubscriptions() {
    // Reactive binding: redraw layout elements on dataset updates
    this.store.subscribe("data_changed", () => {
      this.updateNavbarStates();
      this.populateStatProfilerSelector();
      
      // Auto-unlock Inspector table view upon file loads
      if (this.store.getRows().length > 0 && this.activeTab === "tab-upload") {
        this.switchTab("tab-inspector");
      }
    });
  }

  switchTab(targetView) {
    this.activeTab = targetView;

    // Toggle nav button highlighters
    const navButtons = document.querySelectorAll(".nav-btn");
    navButtons.forEach(btn => {
      if (btn.getAttribute("data-tab") === targetView) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    // Toggle physical panels visibility
    const panels = document.querySelectorAll(".dashboard-tab-panel");
    panels.forEach(panel => {
      if (panel.id === targetView) {
        panel.classList.remove("hidden-view");
        
        // Trigger specific animations/layout calls upon viewing
        this.onViewActivated(targetView);
      } else {
        panel.classList.add("hidden-view");
      }
    });
  }

  onViewActivated(viewId) {
    // Redraw heavy modules on view clicks to guarantee size boundary calibrations
    if (viewId === "tab-inspector" && this.components.table) {
      this.components.table.render();
    } else if (viewId === "tab-refiner" && this.components.cleaner) {
      this.components.cleaner.render();
    } else if (viewId === "tab-modeler" && this.components.model) {
      this.components.model.render();
    } else if (viewId === "tab-visualiser" && this.components.chart) {
      this.components.chart.render();
    } else if (viewId === "tab-heatmap" && this.components.heatmap) {
      this.components.heatmap.render();
    } else if (viewId === "tab-influence" && this.components.target) {
      this.components.target.render();
    } else if (viewId === "tab-report" && this.components.report) {
      this.components.report.render();
    } else if (viewId === "tab-profiler") {
      const selector = document.getElementById("profiler-var-select");
      if (selector && selector.value) {
        this.renderVariableProfile(selector.value);
      }
    }
  }

  updateNavbarStates() {
    const hasData = this.store.getRows().length > 0;
    const navButtons = document.querySelectorAll(".nav-btn");
    
    navButtons.forEach(btn => {
      const view = btn.getAttribute("data-tab");
      if (view !== "tab-upload") {
        if (hasData) {
          btn.removeAttribute("disabled");
          btn.classList.remove("nav-disabled");
        } else {
          btn.setAttribute("disabled", "disabled");
          btn.classList.add("nav-disabled");
        }
      }
    });

    // Update active dataset tags in header title bars
    const tag = document.getElementById("header-dataset-tag");
    if (tag) {
      if (hasData) {
        tag.textContent = `Active File: ${this.store.getDatasetName()}`;
        tag.classList.remove("hidden-view");
      } else {
        tag.classList.add("hidden-view");
      }
    }
  }

  handleFileUpload(file) {
    const reader = new FileReader();
    const dropZone = document.getElementById("drag-drop-zone");
    
    // Add glowing upload progress visual
    if (dropZone) {
      dropZone.innerHTML = `
        <div class="upload-loader">
          <div class="spinner"></div>
          <p class="mt-2 text-sm">Processing file details. Deducting data types...</p>
        </div>
      `;
    }

    reader.onload = (e) => {
      const csvText = e.target.result;
      
      // Delay slightly for smooth transitions
      setTimeout(() => {
        try {
          this.store.loadDataset(csvText, file.name);
        } catch (err) {
          console.error(err);
          this.restoreUploadArea("Error parsing CSV. Please check formatting.");
        }
      }, 400);
    };

    reader.readAsText(file);
  }

  async loadPresetDataset(fileName) {
    const dropZone = document.getElementById("drag-drop-zone");
    if (dropZone) {
      dropZone.innerHTML = `
        <div class="upload-loader">
          <div class="spinner"></div>
          <p class="mt-2 text-sm">Fetching classical preset ${fileName} over HTTP...</p>
        </div>
      `;
    }

    try {
      const res = await fetch(`/datasets/${fileName}`);
      if (!res.ok) throw new Error("Preset fetch failure");
      
      const csvText = await res.text();
      
      setTimeout(() => {
        this.store.loadDataset(csvText, fileName);
      }, 400);
    } catch (err) {
      console.error(err);
      this.restoreUploadArea("Failed to fetch preset dataset. Server connection lost.");
    }
  }

  restoreUploadArea(errorMessage = "") {
    const dropZone = document.getElementById("drag-drop-zone");
    if (dropZone) {
      dropZone.innerHTML = `
        <div class="drag-drop-content">
          <span class="upload-icon">📤</span>
          <p class="drag-drop-title">Drag & drop your CSV file here</p>
          <p class="drag-drop-subtitle">or click to browse local files</p>
          ${errorMessage ? `<p class="upload-error text-danger mt-2 font-bold text-xs">${errorMessage}</p>` : ""}
        </div>
      `;
    }
  }

  populateStatProfilerSelector() {
    const selector = document.getElementById("profiler-var-select");
    if (!selector) return;
    
    DomUtils.empty(selector);
    const columns = this.store.getColumns();

    if (columns.length === 0) {
      selector.appendChild(DomUtils.create("option", { text: "No columns available" }));
      return;
    }

    columns.forEach(col => {
      const type = this.store.getColumnType(col);
      selector.appendChild(DomUtils.create("option", {
        attrs: { value: col },
        text: `${col} (${type === "numeric" ? "Numeric" : "Categorical"})`
      }));
    });

    // Auto trigger render on first item
    this.renderVariableProfile(columns[0]);
  }

  /**
   * Renders the complete statistical profiling card for a designated variable
   */
  renderVariableProfile(colName) {
    const displayContainer = document.getElementById("profiler-display-area");
    if (!displayContainer || !colName) return;

    DomUtils.empty(displayContainer);

    const rows = this.store.getRows();
    const type = this.store.getColumnType(colName);
    
    // Extract non-missing elements
    const values = rows.map(r => r[colName]).filter(v => v !== undefined && v !== null && String(v).trim() !== "");
    const missingCount = rows.length - values.length;
    const missingPercent = (missingCount / rows.length) * 100;

    // View Header info card
    const profileHeader = DomUtils.create("div", { className: "profile-header-card glass-panel mb-4", style: { display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", padding: "16px 20px" } }, [
      DomUtils.create("div", {}, [
        DomUtils.create("h3", { style: { margin: "0", fontSize: "18px", fontWeight: "bold" }, text: `Variable Profile: ${colName}` }),
        DomUtils.create("span", { className: "text-muted text-xs", text: `Physical Data Type: ${type === "numeric" ? "Continuous Floating Numeric" : "Discrete Categorical Label"}` })
      ]),
      // Dynamic Type Toggle Override Button!
      DomUtils.create("div", { style: { display: "flex", gap: "8px", alignItems: "center" } }, [
        DomUtils.create("span", { className: "text-xs text-muted", text: "Treat as: " }),
        DomUtils.create("button", {
          className: `btn btn-sm ${type === "numeric" ? "btn-secondary" : "btn-primary"}`,
          text: "Categorical",
          events: {
            click: () => {
              this.store.setColumnType(colName, "categorical");
              this.renderVariableProfile(colName);
            }
          }
        }),
        DomUtils.create("button", {
          className: `btn btn-sm ${type === "numeric" ? "btn-primary" : "btn-secondary"}`,
          text: "Numeric",
          events: {
            click: () => {
              this.store.setColumnType(colName, "numeric");
              this.renderVariableProfile(colName);
            }
          }
        })
      ])
    ]);
    displayContainer.appendChild(profileHeader);

    // Create split stats layout
    const splitLayout = DomUtils.create("div", { className: "profiler-split-grid" });

    // Left block: Summary cards
    const summaryCol = DomUtils.create("div", { className: "profiler-summary-column" });
    
    // Core parameters
    const basicStatsGrid = DomUtils.create("div", { className: "profiler-basic-grid mb-4" }, [
      this.createStatSmallCard("Observations Count", String(rows.length), "Total items"),
      this.createStatSmallCard("Valid Values", String(values.length), "Non-empty values"),
      this.createStatSmallCard("Missing Values", String(missingCount), `${missingPercent.toFixed(1)}% missing ratio`)
    ]);
    summaryCol.appendChild(basicStatsGrid);

    // 2. Compute statistics depending on column type
    if (type === "numeric") {
      const numValues = values.map(Number).filter(v => !isNaN(v));
      const s = MathUtils.describeNumeric(numValues);
      
      if (s) {
        const statsPanel = DomUtils.create("div", { className: "glass-panel statistics-dossier-card" }, [
          DomUtils.create("h4", { className: "font-semibold mb-3", text: "Descriptive Statistical Parameters" }),
          
          this.createDossierRow("Arithmetic Mean", DomUtils.formatNum(s.mean), "Sum of values divided by count"),
          this.createDossierRow("Median (50th percentile)", DomUtils.formatNum(s.median), "Middle-point value of sorted array"),
          this.createDossierRow("Standard Deviation", DomUtils.formatNum(s.stdDev), "Indicator of variance dispersion"),
          this.createDossierRow("Sample Variance", DomUtils.formatNum(s.variance), "Average of squared deviations"),
          this.createDossierRow("Skewness", DomUtils.formatNum(s.skewness), "Heuristic measure of asymmetry"),
          this.createDossierRow("Excess Kurtosis", DomUtils.formatNum(s.kurtosis), "Indicates shape weight of outliers tails"),
          this.createDossierRow("Mode (Most frequent)", String(s.mode), "Occurs most often in series"),
          this.createDossierRow("Interquartile Range (IQR)", DomUtils.formatNum(s.iqr), "Distance between 25th and 75th percentiles"),
          this.createDossierRow("Detected Outliers", String(s.outliersCount), `IQR Boundaries: [${s.outlierBoundaries.lower.toFixed(2)}, ${s.outlierBoundaries.upper.toFixed(2)}]`)
        ]);
        summaryCol.appendChild(statsPanel);
      }
    } else {
      const s = MathUtils.describeCategorical(values);
      if (s) {
        const statsPanel = DomUtils.create("div", { className: "glass-panel statistics-dossier-card" }, [
          DomUtils.create("h4", { className: "font-semibold mb-3", text: "Categorical Variable Profile" }),
          this.createDossierRow("Unique Categories", String(s.uniqueCount), "Number of distinct groups"),
          this.createDossierRow("Primary Label (Top Mode)", `"${s.topValue}"`, `Occurs ${s.topFreq} times (${s.topPercent.toFixed(1)}%)`)
        ]);
        summaryCol.appendChild(statsPanel);
      }
    }

    splitLayout.appendChild(summaryCol);

    // Right block: Frequency bar list (for Categorical or distribution values)
    const distributionCol = DomUtils.create("div", { className: "profiler-distribution-column glass-panel" });
    
    if (type === "categorical") {
      const s = MathUtils.describeCategorical(values);
      if (s) {
        distributionCol.appendChild(DomUtils.create("h4", { className: "font-semibold mb-3", text: "Distinct Frequency Distribution" }));
        
        const listWrapper = DomUtils.create("div", { className: "distribution-bars-list" });
        s.distribution.forEach(item => {
          const row = DomUtils.create("div", { className: "distribution-bar-row mb-3" });
          
          const textMeta = DomUtils.create("div", { className: "bar-label-meta", style: { display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" } }, [
            DomUtils.create("span", { className: "font-semibold", text: item.value }),
            DomUtils.create("span", { className: "text-muted", text: `${item.count} items (${item.percentage.toFixed(2)}%)` })
          ]);
          
          const barTrack = DomUtils.create("div", { className: "bar-track-container" });
          const barFill = DomUtils.create("div", { 
            className: "bar-fill-accent", 
            style: { width: `${item.percentage}%`, height: "8px", borderRadius: "4px", background: "linear-gradient(to right, #8B5CF6, #06B6D4)" } 
          });
          barTrack.appendChild(barFill);

          row.appendChild(textMeta);
          row.appendChild(barTrack);
          listWrapper.appendChild(row);
        });

        distributionCol.appendChild(listWrapper);
      }
    } else {
      // For numeric continuous distributions, show a nice compact distribution histogram list
      const numValues = values.map(Number).filter(v => !isNaN(v));
      const s = MathUtils.describeNumeric(numValues);
      
      if (s) {
        distributionCol.appendChild(DomUtils.create("h4", { className: "font-semibold mb-3", text: "Univariate Quantile Distribution" }));
        
        distributionCol.appendChild(DomUtils.create("div", { className: "quantile-card mb-4", style: { padding: "12px", background: "rgba(255,255,255,0.03)", borderRadius: "8px" } }, [
          this.createDossierRow("Minimum (0th percentile)", DomUtils.formatNum(s.min), "Lowest point"),
          this.createDossierRow("Q1 (25th percentile)", DomUtils.formatNum(s.q1), "25% of data points fall below this value"),
          this.createDossierRow("Median (50th percentile)", DomUtils.formatNum(s.median), "50% of data points fall below this value"),
          this.createDossierRow("Q3 (75th percentile)", DomUtils.formatNum(s.q3), "75% of data points fall below this value"),
          this.createDossierRow("Maximum (100th percentile)", DomUtils.formatNum(s.max), "Highest point")
        ]));
        
        // Show outliers text list if present
        if (s.outliersCount > 0) {
          const outlierPanel = DomUtils.create("div", { className: "outliers-list-subpanel" }, [
            DomUtils.create("h5", { className: "font-semibold text-danger text-xs mb-2", text: `⚠ OUTLIERS DETECTED (${s.outliersCount})` }),
            DomUtils.create("p", { className: "text-muted text-xs mb-2", text: `Values below ${s.outlierBoundaries.lower.toFixed(2)} or above ${s.outlierBoundaries.upper.toFixed(2)} are statistically extreme under the 1.5x IQR rule.` })
          ]);
          distributionCol.appendChild(outlierPanel);
        }
      }
    }

    splitLayout.appendChild(distributionCol);

    displayContainer.appendChild(splitLayout);
  }

  createStatSmallCard(title, value, subtitle) {
    return DomUtils.create("div", { className: "small-stats-card glass-panel" }, [
      DomUtils.create("span", { className: "stat-card-title text-muted text-xs font-semibold uppercase tracking-wider", text: title }),
      DomUtils.create("h2", { className: "stat-card-val font-bold my-1", text: value }),
      DomUtils.create("span", { className: "stat-card-subtitle text-muted text-xs", text: subtitle })
    ]);
  }

  createDossierRow(label, value, description) {
    return DomUtils.create("div", { className: "dossier-row mb-3" }, [
      DomUtils.create("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
        DomUtils.create("span", { className: "font-semibold text-sm", text: label }),
        DomUtils.create("span", { className: "text-sm font-bold text-indigo-400", text: value })
      ]),
      DomUtils.create("p", { className: "text-muted text-xs mt-1", style: { margin: "2px 0 0 0" }, text: description })
    ]);
  }
}
