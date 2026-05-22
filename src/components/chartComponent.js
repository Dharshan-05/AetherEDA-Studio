import { DomUtils } from "../utils/domUtils.js";

/**
 * AetherEDA Visualisation Component
 * Integrates Chart.js and coordinates dynamic plotting configurations.
 */
export class ChartComponent {
  constructor(containerId, store) {
    this.container = document.getElementById(containerId);
    this.store = store;
    
    this.activeChart = null;
    
    // Default Plot configuration parameters
    this.plotType = "univariate"; // 'univariate' | 'scatter'
    this.univariateColumn = null;
    this.histogramBins = 10;
    
    this.scatterX = null;
    this.scatterY = null;
    this.scatterColor = null;
    this.scatterSize = null;
    
    this.setupListeners();
  }

  setupListeners() {
    this.store.subscribe("data_changed", () => {
      this.autoSelectColumns();
      this.render();
    });
  }

  autoSelectColumns() {
    const columns = this.store.getColumns();
    const numericCols = this.store.getNumericColumns();
    const categoricalCols = this.store.getCategoricalColumns();

    if (columns.length > 0) {
      this.univariateColumn = columns[0];
    }
    
    if (numericCols.length > 0) {
      this.scatterX = numericCols[0];
      this.scatterY = numericCols[1] || numericCols[0];
    }
    
    if (categoricalCols.length > 0) {
      this.scatterColor = categoricalCols[0];
    }
  }

  render() {
    if (!this.container) return;
    DomUtils.empty(this.container);

    const columns = this.store.getColumns();
    if (!columns || columns.length === 0) {
      const empty = DomUtils.create("div", { className: "empty-state-panel", text: "No dataset loaded. Visualisation is unavailable." });
      this.container.appendChild(empty);
      return;
    }

    // Create panel wrapper
    const panel = DomUtils.create("div", { className: "chart-panel-layout" });
    
    // 1. Selector Sidebar Control Box
    const sidebar = DomUtils.create("div", { className: "chart-control-sidebar glass-panel" });
    this.renderSidebar(sidebar);
    panel.appendChild(sidebar);

    // 2. Chart Viewer Window
    const viewer = DomUtils.create("div", { className: "chart-display-window glass-panel" });
    
    const canvasWrapper = DomUtils.create("div", { className: "canvas-container", style: { position: "relative", height: "450px", width: "100%" } });
    const canvas = DomUtils.create("canvas", { attrs: { id: "aether-chart-canvas" } });
    canvasWrapper.appendChild(canvas);
    viewer.appendChild(canvasWrapper);
    
    panel.appendChild(viewer);
    this.container.appendChild(panel);

    // Render active graph
    this.renderActiveChart();
  }

  renderSidebar(parent) {
    // Tab Selectors (Univariate vs Scatter)
    const tabs = DomUtils.create("div", { className: "sidebar-tabs-row" });
    const tabUni = DomUtils.create("button", {
      className: `sidebar-tab-btn ${this.plotType === "univariate" ? "active" : ""}`,
      text: "Single Var",
      events: {
        click: () => {
          this.plotType = "univariate";
          this.render();
        }
      }
    });
    const tabScatter = DomUtils.create("button", {
      className: `sidebar-tab-btn ${this.plotType === "scatter" ? "active" : ""}`,
      text: "Scatter Plot",
      events: {
        click: () => {
          this.plotType = "scatter";
          this.render();
        }
      }
    });
    tabs.appendChild(tabUni);
    tabs.appendChild(tabScatter);
    parent.appendChild(tabs);

    const divider = DomUtils.create("div", { className: "sidebar-divider" });
    parent.appendChild(divider);

    const form = DomUtils.create("div", { className: "sidebar-form" });

    if (this.plotType === "univariate") {
      // --- UNIVARIATE INPUTS ---
      form.appendChild(DomUtils.create("label", { className: "form-label", text: "Select Variable" }));
      
      const uniSelect = DomUtils.create("select", {
        className: "select-field sidebar-select",
        events: {
          change: (e) => {
            this.univariateColumn = e.target.value;
            this.renderActiveChart();
          }
        }
      });
      
      this.store.getColumns().forEach(col => {
        const opt = DomUtils.create("option", {
          attrs: { value: col, selected: this.univariateColumn === col ? "selected" : null },
          text: `${col} (${this.store.getColumnType(col) === "numeric" ? "123" : "Abc"})`
        });
        uniSelect.appendChild(opt);
      });
      form.appendChild(uniSelect);

      // Histogram Bins slider (Only show for numeric columns)
      if (this.store.getColumnType(this.univariateColumn) === "numeric") {
        const binWrapper = DomUtils.create("div", { className: "slider-control-group", style: { marginTop: "16px" } });
        binWrapper.appendChild(DomUtils.create("label", { className: "form-label", text: `Histogram Bins: ${this.histogramBins}` }));
        
        const binSlider = DomUtils.create("input", {
          attrs: { type: "range", min: 5, max: 30, step: 1, value: this.histogramBins },
          className: "range-slider",
          events: {
            input: (e) => {
              this.histogramBins = Number(e.target.value);
              binWrapper.querySelector(".form-label").textContent = `Histogram Bins: ${this.histogramBins}`;
            },
            change: () => {
              this.renderActiveChart();
            }
          }
        });
        binWrapper.appendChild(binSlider);
        form.appendChild(binWrapper);
      }
    } else {
      // --- MULTIVARIATE SCATTER PLOT INPUTS ---
      const numericCols = this.store.getNumericColumns();
      const allCols = this.store.getColumns();

      if (numericCols.length === 0) {
        form.appendChild(DomUtils.create("p", { className: "text-muted text-sm", text: "Scatter plot requires numeric columns." }));
        parent.appendChild(form);
        return;
      }

      // X-Axis
      form.appendChild(DomUtils.create("label", { className: "form-label", text: "X-Axis (Numeric)" }));
      const selX = DomUtils.create("select", {
        className: "select-field sidebar-select",
        events: { change: (e) => { this.scatterX = e.target.value; this.renderActiveChart(); } }
      });
      numericCols.forEach(col => {
        selX.appendChild(DomUtils.create("option", { attrs: { value: col, selected: this.scatterX === col ? "selected" : null }, text: col }));
      });
      form.appendChild(selX);

      // Y-Axis
      form.appendChild(DomUtils.create("label", { className: "form-label", text: "Y-Axis (Numeric)", style: { marginTop: "12px" } }));
      const selY = DomUtils.create("select", {
        className: "select-field sidebar-select",
        events: { change: (e) => { this.scatterY = e.target.value; this.renderActiveChart(); } }
      });
      numericCols.forEach(col => {
        selY.appendChild(DomUtils.create("option", { attrs: { value: col, selected: this.scatterY === col ? "selected" : null }, text: col }));
      });
      form.appendChild(selY);

      // Point Color Dimension
      form.appendChild(DomUtils.create("label", { className: "form-label", text: "Color Dimension (Optional)", style: { marginTop: "12px" } }));
      const selColor = DomUtils.create("select", {
        className: "select-field sidebar-select",
        events: { change: (e) => { this.scatterColor = e.target.value === "none" ? null : e.target.value; this.renderActiveChart(); } }
      });
      selColor.appendChild(DomUtils.create("option", { attrs: { value: "none" }, text: "[Uniform Color]" }));
      allCols.forEach(col => {
        selColor.appendChild(DomUtils.create("option", { attrs: { value: col, selected: this.scatterColor === col ? "selected" : null }, text: col }));
      });
      form.appendChild(selColor);

      // Point Size Dimension
      form.appendChild(DomUtils.create("label", { className: "form-label", text: "Size Dimension (Optional)", style: { marginTop: "12px" } }));
      const selSize = DomUtils.create("select", {
        className: "select-field sidebar-select",
        events: { change: (e) => { this.scatterSize = e.target.value === "none" ? null : e.target.value; this.renderActiveChart(); } }
      });
      selSize.appendChild(DomUtils.create("option", { attrs: { value: "none" }, text: "[Uniform Size]" }));
      numericCols.forEach(col => {
        selSize.appendChild(DomUtils.create("option", { attrs: { value: col, selected: this.scatterSize === col ? "selected" : null }, text: col }));
      });
      form.appendChild(selSize);
    }

    parent.appendChild(form);
  }

  /**
   * Orchestrates the physical drawing of charts depending on type and config
   */
  renderActiveChart() {
    const canvas = document.getElementById("aether-chart-canvas");
    if (!canvas) return;

    // Flush existing Chart instance to release memory leaks
    if (this.activeChart) {
      this.activeChart.destroy();
      this.activeChart = null;
    }

    const rows = this.store.getRows();
    if (!rows || rows.length === 0) return;

    const ctx = canvas.getContext("2d");

    // Dynamic color theme assignments
    const isDark = document.body.classList.contains("light-theme") === false;
    const gridColor = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.08)";
    const textColor = isDark ? "#E2E8F0" : "#334155";
    const accentPurple = "#8B5CF6";
    const accentCyan = "#06B6D4";

    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: textColor,
            font: { family: "'Inter', sans-serif", size: 12, weight: 600 }
          }
        },
        tooltip: {
          backgroundColor: isDark ? "rgba(15, 23, 42, 0.95)" : "rgba(255, 255, 255, 0.98)",
          titleColor: isDark ? "#FFFFFF" : "#0F172A",
          bodyColor: isDark ? "#94A3B8" : "#475569",
          borderColor: isDark ? "rgba(139, 92, 246, 0.3)" : "rgba(0, 0, 0, 0.1)",
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8
        }
      },
      scales: {
        x: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: "'Inter', sans-serif" } }
        },
        y: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: "'Inter', sans-serif" } }
        }
      }
    };

    if (this.plotType === "univariate") {
      const col = this.univariateColumn;
      const colType = this.store.getColumnType(col);
      const values = rows.map(r => r[col]).filter(v => v !== undefined && v !== null && String(v).trim() !== "");

      if (colType === "numeric") {
        // --- NUMERIC DENSITY HISTOGRAM ---
        const numValues = values.map(Number).filter(v => !isNaN(v));
        if (numValues.length === 0) return;

        const min = Math.min(...numValues);
        const max = Math.max(...numValues);
        const range = max - min;
        const binWidth = range / this.histogramBins;
        
        const binCounts = new Array(this.histogramBins).fill(0);
        const binLabels = [];
        
        // Generate bin boundaries
        for (let i = 0; i < this.histogramBins; i++) {
          const start = min + i * binWidth;
          const end = start + binWidth;
          binLabels.push(`${start.toFixed(1)} - ${end.toFixed(1)}`);
        }

        // Distribute elements into bins
        numValues.forEach(val => {
          let binIdx = Math.floor((val - min) / binWidth);
          if (binIdx >= this.histogramBins) binIdx = this.histogramBins - 1; // Edge boundary adjustment
          if (binIdx < 0) binIdx = 0;
          binCounts[binIdx]++;
        });

        this.activeChart = new Chart(ctx, {
          type: "bar",
          data: {
            labels: binLabels,
            datasets: [{
              label: `Frequency of ${col}`,
              data: binCounts,
              backgroundColor: "rgba(139, 92, 246, 0.5)",
              borderColor: accentPurple,
              borderWidth: 2,
              borderRadius: 6,
              barPercentage: 0.95
            }]
          },
          options: {
            ...commonOptions,
            scales: {
              ...commonOptions.scales,
              x: { ...commonOptions.scales.x, title: { display: true, text: col, color: textColor } },
              y: { ...commonOptions.scales.y, title: { display: true, text: "Count", color: textColor } }
            }
          }
        });
      } else {
        // --- CATEGORICAL DISTRIBUTION BAR ---
        const frequencies = {};
        values.forEach(v => {
          const clean = String(v).trim();
          frequencies[clean] = (frequencies[clean] || 0) + 1;
        });

        const sorted = Object.keys(frequencies)
          .map(k => ({ key: k, count: frequencies[k] }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 15); // Cap to top 15 labels to prevent layout bloating

        this.activeChart = new Chart(ctx, {
          type: "bar",
          data: {
            labels: sorted.map(s => s.key),
            datasets: [{
              label: `Category Counts: ${col}`,
              data: sorted.map(s => s.count),
              backgroundColor: "rgba(6, 182, 212, 0.5)",
              borderColor: accentCyan,
              borderWidth: 2,
              borderRadius: 6
            }]
          },
          options: {
            ...commonOptions,
            indexAxis: "y", // Horizontal Bar chart for categorical text spacing
            scales: {
              ...commonOptions.scales,
              x: { ...commonOptions.scales.x, title: { display: true, text: "Count", color: textColor } },
              y: { ...commonOptions.scales.y, title: { display: true, text: col, color: textColor } }
            }
          }
        });
      }
    } else {
      // --- SCATTER PLOT ---
      const colX = this.scatterX;
      const colY = this.scatterY;
      const colColor = this.scatterColor;
      const colSize = this.scatterSize;

      // Extract valid rows containing numbers for X & Y
      const validPoints = rows.filter(r => {
        const xVal = Number(r[colX]);
        const yVal = Number(r[colY]);
        return !isNaN(xVal) && !isNaN(yVal) && r[colX] !== "" && r[colY] !== "";
      });

      // Prepare Sizes mapping if declared
      let sizeScale = () => 6; // Default point radius
      if (colSize) {
        const sizeVals = validPoints.map(r => Number(r[colSize])).filter(v => !isNaN(v));
        const minSz = Math.min(...sizeVals);
        const maxSz = Math.max(...sizeVals);
        const rangeSz = maxSz - minSz || 1;
        
        sizeScale = (val) => {
          const num = Number(val);
          if (isNaN(num)) return 4;
          // Scale point radius smoothly between 4px and 16px
          return 4 + ((num - minSz) / rangeSz) * 12;
        };
      }

      // Group points by color class if declared, else unified
      const datasets = [];
      const colorsList = ["#8B5CF6", "#06B6D4", "#EC4899", "#10B981", "#F59E0B", "#EF4444", "#3B82F6"];

      if (colColor) {
        const groups = {};
        validPoints.forEach(r => {
          const key = String(r[colColor]).trim() === "" ? "[Missing]" : String(r[colColor]);
          if (!groups[key]) groups[key] = [];
          groups[key].push(r);
        });

        Object.keys(groups).forEach((key, idx) => {
          const pts = groups[key];
          const color = colorsList[idx % colorsList.length];
          
          datasets.push({
            label: `${colColor}: ${key}`,
            data: pts.map(p => ({
              x: Number(p[colX]),
              y: Number(p[colY]),
              label: p.Name || p.CustomerId || p.PassengerId || ""
            })),
            backgroundColor: color + "aa", // Transparent padding
            borderColor: color,
            borderWidth: 1.5,
            pointRadius: pts.map(p => sizeScale(p[colSize])),
            pointHoverRadius: pts.map(p => sizeScale(p[colSize]) + 2)
          });
        });
      } else {
        // Unified single dataset
        datasets.push({
          label: "Data Points",
          data: validPoints.map(p => ({
            x: Number(p[colX]),
            y: Number(p[colY]),
            label: p.Name || p.CustomerId || p.PassengerId || ""
          })),
          backgroundColor: "rgba(139, 92, 246, 0.6)",
          borderColor: accentPurple,
          borderWidth: 1.5,
          pointRadius: validPoints.map(p => sizeScale(p[colSize])),
          pointHoverRadius: validPoints.map(p => sizeScale(p[colSize]) + 2)
        });
      }

      this.activeChart = new Chart(ctx, {
        type: "scatter",
        data: { datasets },
        options: {
          ...commonOptions,
          plugins: {
            ...commonOptions.plugins,
            tooltip: {
              ...commonOptions.plugins.tooltip,
              callbacks: {
                label: (context) => {
                  const pt = context.raw;
                  const label = pt.label ? `[${pt.label}] ` : "";
                  return `${label}X: ${pt.x.toFixed(2)}, Y: ${pt.y.toFixed(2)}`;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { color: gridColor },
              ticks: { color: textColor },
              title: { display: true, text: colX, color: textColor, font: { weight: "bold" } }
            },
            y: {
              grid: { color: gridColor },
              ticks: { color: textColor },
              title: { display: true, text: colY, color: textColor, font: { weight: "bold" } }
            }
          }
        }
      });
    }
  }
}
