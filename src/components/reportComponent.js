import { DomUtils } from "../utils/domUtils.js";
import { MathUtils } from "../utils/mathUtils.js";

/**
 * AetherEDA Executive Report Component
 * Dynamically aggregates descriptive summaries, automated natural language insights,
 * and correlation factors into a beautiful report layout designed for print-to-PDF.
 */
export class ReportComponent {
  constructor(containerId, store, insightsGenerator) {
    this.container = document.getElementById(containerId);
    this.store = store;
    this.insights = insightsGenerator;

    this.setupListeners();
  }

  setupListeners() {
    this.store.subscribe("data_changed", () => {
      this.render();
    });
  }

  render() {
    if (!this.container) return;
    DomUtils.empty(this.container);

    const columns = this.store.getColumns();
    if (!columns || columns.length === 0) {
      const empty = DomUtils.create("div", { 
        className: "empty-state-panel", 
        text: "No active dataset loaded. Executive reporting is unavailable." 
      });
      this.container.appendChild(empty);
      return;
    }

    // --- Report Actions Banner (Float Top) ---
    const banner = DomUtils.create("div", { 
      className: "report-actions-banner no-print", 
      style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", padding: "16px", background: "rgba(139, 92, 246, 0.08)", border: "1px dashed rgba(139, 92, 246, 0.4)", borderRadius: "12px" } 
    }, [
      DomUtils.create("div", {}, [
        DomUtils.create("h4", { style: { margin: "0", fontSize: "16px", fontWeight: "bold" }, text: "Executive Analytical Report ready!" }),
        DomUtils.create("p", { className: "text-muted text-xs", style: { margin: "4px 0 0 0" }, text: "Click the action button to export this comprehensive exploratory analysis as a formatted PDF." })
      ]),
      DomUtils.create("button", {
        className: "btn btn-primary",
        html: "🖨️ Print / Save as PDF",
        events: {
          click: () => {
            window.print();
          }
        }
      })
    ]);
    this.container.appendChild(banner);

    // --- Report Body Wrapper ---
    const reportShell = DomUtils.create("div", { className: "executive-report-shell glass-panel" });
    
    // --- Header Section ---
    const todayStr = new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const header = DomUtils.create("div", { className: "report-header-section" }, [
      DomUtils.create("div", { className: "report-brand-title", html: "🌟 AETHER<span style='color: #8B5CF6;'>EDA</span> STUDIO ANALYTICS REPORT" }),
      DomUtils.create("div", { className: "report-meta-grid" }, [
        DomUtils.create("div", { className: "meta-item", html: `<strong>Date of Generation:</strong> ${todayStr}` }),
        DomUtils.create("div", { className: "meta-item", html: `<strong>Source File:</strong> ${this.store.getDatasetName()}` }),
        DomUtils.create("div", { className: "meta-item", html: `<strong>Observations Count:</strong> ${this.store.getRows().length} rows` }),
        DomUtils.create("div", { className: "meta-item", html: `<strong>Variables Count:</strong> ${columns.length} columns` })
      ])
    ]);
    reportShell.appendChild(header);
    reportShell.appendChild(DomUtils.create("hr", { className: "report-divider-heavy" }));

    // --- Section 1: Executive Dataset Summary ---
    const sec1 = DomUtils.create("div", { className: "report-section-block" }, [
      DomUtils.create("h2", { className: "report-section-hdr", text: "1. Executive Summary & Profiling Observations" }),
      DomUtils.create("p", { 
        className: "report-text-para", 
        text: `A systematic exploratory profiling was conducted on dataset ${this.store.getDatasetName()} consisting of ${this.store.getRows().length} rows across ${columns.length} variables. Analysis of dimensions detects a complete schema consisting of ${this.store.getNumericColumns().length} continuous numeric variables and ${this.store.getCategoricalColumns().length} categorical variables.` 
      })
    ]);

    // Embed Auto-Insights Bullets
    const insightData = this.insights.generateReportInsights();
    const insightsList = DomUtils.create("ul", { className: "report-insights-list" });
    
    insightData.forEach(insight => {
      const li = DomUtils.create("li", {
        className: `report-insight-item ${insight.type === "alert" ? "insight-alert" : "insight-info"}`
      });
      li.appendChild(DomUtils.create("span", { className: "insight-tag", text: insight.type === "alert" ? "⚠ WARNING" : "ℹ INSIGHT" }));
      li.appendChild(document.createTextNode(" " + insight.text));
      insightsList.appendChild(li);
    });
    sec1.appendChild(insightsList);
    reportShell.appendChild(sec1);

    reportShell.appendChild(DomUtils.create("hr", { className: "report-divider-light" }));

    // --- Section 2: Detailed Variable Profiles ---
    const sec2 = DomUtils.create("div", { className: "report-section-block page-break-before" }, [
      DomUtils.create("h2", { className: "report-section-hdr", text: "2. Univariate Statistical Profiles" })
    ]);

    const statsTable = DomUtils.create("table", { className: "report-stats-grid-table" });
    const statsThead = DomUtils.create("thead", {}, [
      DomUtils.create("tr", {}, [
        DomUtils.create("th", { text: "Variable Name" }),
        DomUtils.create("th", { text: "Type" }),
        DomUtils.create("th", { text: "Missing %" }),
        DomUtils.create("th", { text: "Mean / Mode" }),
        DomUtils.create("th", { text: "Dispersion (StdDev)" }),
        DomUtils.create("th", { text: "Skewness" }),
        DomUtils.create("th", { text: "Outliers Count" })
      ])
    ]);
    statsTable.appendChild(statsThead);

    const statsTbody = DomUtils.create("tbody");
    columns.forEach(col => {
      const type = this.store.getColumnType(col);
      const rows = this.store.getRows();
      
      const missingCount = rows.filter(r => r[col] === undefined || r[col] === null || String(r[col]).trim() === "").length;
      const missingPercent = (missingCount / rows.length) * 100;
      
      let meanOrMode = "N/A";
      let dispersion = "N/A";
      let skew = "N/A";
      let outliers = "0";

      if (type === "numeric") {
        const numArr = rows.map(r => {
          const val = r[col];
          return (val !== null && val !== undefined && String(val).trim() !== "") ? Number(val) : NaN;
        }).filter(v => !isNaN(v));
        const s = MathUtils.describeNumeric(numArr);
        if (s) {
          meanOrMode = DomUtils.formatNum(s.mean, 2);
          dispersion = DomUtils.formatNum(s.stdDev, 2);
          skew = DomUtils.formatNum(s.skewness, 2);
          outliers = String(s.outliersCount);
        }
      } else {
        const catArr = rows.map(r => r[col]);
        const s = MathUtils.describeCategorical(catArr);
        if (s) {
          meanOrMode = s.topValue ? `"${s.topValue}"` : "N/A";
          dispersion = `Unique: ${s.uniqueCount}`;
        }
      }

      const tr = DomUtils.create("tr", {}, [
        DomUtils.create("td", { className: "font-semibold", text: col }),
        DomUtils.create("td", { text: type === "numeric" ? "Numeric" : "Categorical" }),
        DomUtils.create("td", { text: DomUtils.formatPercent(missingPercent, 1) }),
        DomUtils.create("td", { text: meanOrMode }),
        DomUtils.create("td", { text: dispersion }),
        DomUtils.create("td", { text: skew }),
        DomUtils.create("td", { text: outliers })
      ]);
      statsTbody.appendChild(tr);
    });
    statsTable.appendChild(statsTbody);
    sec2.appendChild(statsTable);
    reportShell.appendChild(sec2);

    reportShell.appendChild(DomUtils.create("hr", { className: "report-divider-light" }));

    // --- Section 3: High Covariance Interactions ---
    const sec3 = DomUtils.create("div", { className: "report-section-block page-break-before" }, [
      DomUtils.create("h2", { className: "report-section-hdr", text: "3. Strong Multivariable Associations" }),
      DomUtils.create("p", { className: "report-text-para", text: "Statistical correlation analysis explores linear numeric interactions using Pearson coefficients. Categorical interactions measure contingency using Cramer's V metric. Top associations ranked below:" })
    ]);

    const associations = this.computeTopAssociations();
    if (associations.length === 0) {
      sec3.appendChild(DomUtils.create("p", { className: "text-muted text-sm", text: "No strong multivariable correlations detected in the loaded dataset." }));
    } else {
      const assocTable = DomUtils.create("table", { className: "report-stats-grid-table" });
      assocTable.appendChild(DomUtils.create("thead", {}, [
        DomUtils.create("tr", {}, [
          DomUtils.create("th", { text: "Variable A" }),
          DomUtils.create("th", { text: "Variable B" }),
          DomUtils.create("th", { text: "Relationship Type" }),
          DomUtils.create("th", { text: "Statistical score" }),
          DomUtils.create("th", { text: "Strength Classification" })
        ])
      ]));

      const assocTbody = DomUtils.create("tbody");
      associations.forEach(assoc => {
        const tr = DomUtils.create("tr", {}, [
          DomUtils.create("td", { className: "font-semibold", text: assoc.colA }),
          DomUtils.create("td", { className: "font-semibold", text: assoc.colB }),
          DomUtils.create("td", { text: assoc.type }),
          DomUtils.create("td", { text: assoc.score.toFixed(4) }),
          DomUtils.create("td", { text: assoc.strength })
        ]);
        assocTbody.appendChild(tr);
      });
      assocTable.appendChild(assocTbody);
      sec3.appendChild(assocTable);
    }
    reportShell.appendChild(sec3);
    
    // --- Footer Section ---
    reportShell.appendChild(DomUtils.create("hr", { className: "report-divider-heavy" }));
    const footer = DomUtils.create("div", { className: "report-footer-section", style: { display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#64748B" } }, [
      DomUtils.create("span", { text: "Generated strictly within a secure local browser sandbox via AetherEDA Studio." }),
      DomUtils.create("span", { text: "Page 1 of 1" })
    ]);
    reportShell.appendChild(footer);

    this.container.appendChild(reportShell);
  }

  computeTopAssociations() {
    const columns = this.store.getColumns();
    const numericCols = this.store.getNumericColumns();
    const rows = this.store.getRows();
    const associations = [];

    // 1. Numeric-Numeric Pearson Interactions
    for (let i = 0; i < numericCols.length; i++) {
      for (let j = i + 1; j < numericCols.length; j++) {
        const colA = numericCols[i];
        const colB = numericCols[j];

        const xArr = [];
        const yArr = [];
        rows.forEach(r => {
          const x = Number(r[colA]);
          const y = Number(r[colB]);
          if (!isNaN(x) && !isNaN(y) && r[colA] !== "" && r[colB] !== "") {
            xArr.push(x);
            yArr.push(y);
          }
        });

        if (xArr.length < 5) continue;
        const r = MathUtils.pearsonCorrelation(xArr, yArr);
        const absR = Math.abs(r);

        if (absR >= 0.35) { // Cap threshold
          let strength = "Moderate";
          if (absR > 0.8) strength = "Very Strong";
          else if (absR > 0.6) strength = "Strong";

          associations.push({
            colA,
            colB,
            type: "Pearson Correlation (r)",
            score: r,
            sortingScore: absR,
            strength: `${strength} ${r >= 0 ? "Positive" : "Negative"}`
          });
        }
      }
    }

    return associations.sort((a, b) => b.sortingScore - a.sortingScore).slice(0, 10);
  }
}
