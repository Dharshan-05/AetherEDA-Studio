import { DomUtils } from "../utils/domUtils.js";
import { MathUtils } from "../utils/mathUtils.js";

/**
 * AetherEDA Target Influencing Factors Component
 * Auto-ranks all columns by association strength against a user-selected target column
 * using Pearson Correlation, ANOVA F-tests, and Chi-Square Cramer's V tests.
 */
export class TargetComponent {
  constructor(containerId, store) {
    this.container = document.getElementById(containerId);
    this.store = store;

    this.targetColumn = null;

    this.setupListeners();
  }

  setupListeners() {
    this.store.subscribe("data_changed", () => {
      this.autoSelectTarget();
      this.render();
    });
  }

  autoSelectTarget() {
    const columns = this.store.getColumns();
    // Default to a known classification target if Titanic/E-commerce loaded, else first column
    if (columns.includes("Survived")) {
      this.targetColumn = "Survived";
    } else if (columns.includes("Species")) {
      this.targetColumn = "Species";
    } else if (columns.includes("Churned")) {
      this.targetColumn = "Churned";
    } else if (columns.includes("MedHouseValue")) {
      this.targetColumn = "MedHouseValue";
    } else if (columns.length > 0) {
      this.targetColumn = columns[0];
    }
  }

  render() {
    if (!this.container) return;
    DomUtils.empty(this.container);

    const columns = this.store.getColumns();
    if (!columns || columns.length === 0) {
      const empty = DomUtils.create("div", { 
        className: "empty-state-panel", 
        text: "No dataset loaded. Influence analysis is unavailable." 
      });
      this.container.appendChild(empty);
      return;
    }

    // --- Header & Target Selector Dropdown ---
    const headerRow = DomUtils.create("div", { className: "target-analysis-header mb-4", style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" } });
    
    const titleBox = DomUtils.create("div", {}, [
      DomUtils.create("h3", { text: "Key Influencing Factors Analysis" }),
      DomUtils.create("p", { className: "text-muted text-sm", text: "Select a Target Variable below, and our statistical engines will automatically profile, rank, and explain how other columns correlate with or influence it." })
    ]);
    headerRow.appendChild(titleBox);

    const selectorGroup = DomUtils.create("div", { style: { display: "flex", alignItems: "center", gap: "8px" } });
    selectorGroup.appendChild(DomUtils.create("span", { className: "font-semibold text-sm", text: "Target Variable: " }));
    
    const select = DomUtils.create("select", {
      className: "select-field target-col-select",
      events: {
        change: (e) => {
          this.targetColumn = e.target.value;
          this.render();
        }
      }
    });
    
    columns.forEach(col => {
      select.appendChild(DomUtils.create("option", {
        attrs: { value: col, selected: this.targetColumn === col ? "selected" : null },
        text: `${col} (${this.store.getColumnType(col) === "numeric" ? "Numeric" : "Categorical"})`
      }));
    });
    selectorGroup.appendChild(select);
    headerRow.appendChild(selectorGroup);
    
    this.container.appendChild(headerRow);

    // --- Perform Influence Rankings ---
    const rankings = this.computeRankings();
    this.renderRankingsGrid(rankings);
  }

  computeRankings() {
    const target = this.targetColumn;
    const targetType = this.store.getColumnType(target);
    const columns = this.store.getColumns();
    const rows = this.store.getRows();
    
    const targetValues = rows.map(r => r[target]);
    const rankings = [];

    columns.forEach(col => {
      if (col === target) return; // Skip comparison with itself

      const colType = this.store.getColumnType(col);
      const colValues = rows.map(r => r[col]);

      // Handle null value stripping
      const cleanedPair = [];
      for (let i = 0; i < rows.length; i++) {
        const tVal = targetValues[i];
        const cVal = colValues[i];
        if (tVal !== undefined && tVal !== null && String(tVal).trim() !== "" &&
            cVal !== undefined && cVal !== null && String(cVal).trim() !== "") {
          cleanedPair.push({ tVal, cVal });
        }
      }

      if (cleanedPair.length < 3) return; // Insufficient items to run a regression

      const tArr = cleanedPair.map(p => p.tVal);
      const cArr = cleanedPair.map(p => p.cVal);

      if (targetType === "numeric") {
        if (colType === "numeric") {
          // --- Numeric target vs Numeric column: Pearson r ---
          const numericT = tArr.map(Number);
          const numericC = cArr.map(Number);
          const r = MathUtils.pearsonCorrelation(numericT, numericC);
          const absR = Math.abs(r);
          
          let strength = "No linear correlation";
          if (absR > 0.8) strength = "Very Strong";
          else if (absR > 0.6) strength = "Strong";
          else if (absR > 0.4) strength = "Moderate";
          else if (absR > 0.2) strength = "Weak";

          rankings.push({
            column: col,
            type: "Numeric (Continuous)",
            testUsed: "Pearson Correlation Coefficient (r)",
            score: r,
            sortingScore: absR, // Rank by magnitude
            strength,
            explanation: `Has a ${strength.toLowerCase()} ${r >= 0 ? "positive" : "negative"} linear correlation (r = ${r.toFixed(4)}) with target ${target}.`
          });
        } else {
          // --- Numeric target vs Categorical column: ANOVA F-test ---
          const numericT = tArr.map(Number);
          const anova = MathUtils.anovaTest(cArr, numericT);
          
          let strength = "No significant difference";
          const f = anova.fStatistic;
          if (f > 50) strength = "Very Strong Influence";
          else if (f > 15) strength = "Strong Influence";
          else if (f > 5) strength = "Moderate Influence";
          else if (f > 2) strength = "Weak Influence";

          rankings.push({
            column: col,
            type: "Categorical (discrete)",
            testUsed: "ANOVA F-Statistic (Mean Variance)",
            score: f,
            sortingScore: f / 100, // Normalized ranking scale
            strength,
            explanation: `Means differ significantly across categories (F = ${f.toFixed(2)}, dfBetween = ${anova.dfBetween}, dfWithin = ${anova.dfWithin}). Explains variance in ${target}.`
          });
        }
      } else {
        // Target is Categorical
        if (colType === "numeric") {
          // --- Categorical target vs Numeric column: ANOVA F-test ---
          const numericC = cArr.map(Number);
          const anova = MathUtils.anovaTest(tArr, numericC);

          let strength = "No significant differences";
          const f = anova.fStatistic;
          if (f > 50) strength = "Very Strong Influence";
          else if (f > 15) strength = "Strong Influence";
          else if (f > 5) strength = "Moderate Influence";
          else if (f > 2) strength = "Weak Influence";

          rankings.push({
            column: col,
            type: "Numeric (Continuous)",
            testUsed: "ANOVA F-Statistic (Mean Variance)",
            score: f,
            sortingScore: f / 100,
            strength,
            explanation: `Continuous values vary significantly between categories of target ${target} (F = ${f.toFixed(2)}). Highly indicative predictor.`
          });
        } else {
          // --- Categorical target vs Categorical column: Chi-Square + Cramer's V ---
          const chi = MathUtils.chiSquareTest(tArr, cArr);
          const v = chi.cramersV;
          
          let strength = "No dependency";
          if (v > 0.5) strength = "Very Strong Association";
          else if (v > 0.3) strength = "Strong Association";
          else if (v > 0.15) strength = "Moderate Association";
          else if (v > 0.05) strength = "Weak Association";

          rankings.push({
            column: col,
            type: "Categorical (discrete)",
            testUsed: "Chi-Square Test & Cramer's V (Association)",
            score: v,
            sortingScore: v,
            strength,
            explanation: `Categorical variables are dependently associated. Cramer's V score = ${v.toFixed(4)} (Chi-Square = ${chi.chiSquare.toFixed(2)}, df = ${chi.df}).`
          });
        }
      }
    });

    // Sort by absolute statistical influence descending
    return rankings.sort((a, b) => b.sortingScore - a.sortingScore);
  }

  renderRankingsGrid(rankings) {
    if (rankings.length === 0) {
      const noRankings = DomUtils.create("div", { className: "empty-state-panel", text: "No other numeric or categorical variables available to compute correlations." });
      this.container.appendChild(noRankings);
      return;
    }

    const grid = DomUtils.create("div", { className: "rankings-grid mt-4" });

    rankings.forEach((rank, idx) => {
      const scoreBadgeColor = this.getBadgeClass(rank.strength);
      const isStrong = rank.strength.includes("Strong") || rank.strength.includes("Very Strong");
      
      const card = DomUtils.create("div", { 
        className: `influence-card glass-panel ${isStrong ? "highlight-influence" : ""}`,
        style: { position: "relative" }
      });

      // Ribbon marker for top predictor
      if (idx === 0) {
        const topRibbon = DomUtils.create("div", { className: "top-predictor-ribbon", text: "★ Primary Predictor" });
        card.appendChild(topRibbon);
      }

      // Title & Score Header Row
      const cardHeader = DomUtils.create("div", { className: "card-hdr-row" }, [
        DomUtils.create("div", {}, [
          DomUtils.create("h4", { className: "predictor-title", text: rank.column }),
          DomUtils.create("span", { className: "text-muted text-xs", text: `Type: ${rank.type}` })
        ]),
        DomUtils.create("div", { className: `influence-score-badge ${scoreBadgeColor}`, text: rank.strength })
      ]);
      card.appendChild(cardHeader);

      // Divider line
      card.appendChild(DomUtils.create("hr", { className: "card-divider" }));

      // Body parameters
      const body = DomUtils.create("div", { className: "card-body-content" }, [
        DomUtils.create("div", { className: "text-xs mb-2", html: `<strong>Test Performed:</strong> <span class="text-indigo-400">${rank.testUsed}</span>` }),
        DomUtils.create("div", { className: "text-xs mb-2", html: `<strong>Statistical Magnitude:</strong> <span class="font-bold">${typeof rank.score === "number" ? rank.score.toFixed(4) : rank.score}</span>` }),
        DomUtils.create("p", { className: "card-explanation-text text-sm", text: rank.explanation })
      ]);
      card.appendChild(body);

      grid.appendChild(card);
    });

    this.container.appendChild(grid);
  }

  getBadgeClass(strength) {
    if (strength.includes("Very Strong")) return "badge-danger";   // High impact glow
    if (strength.includes("Strong")) return "badge-warning";
    if (strength.includes("Moderate")) return "badge-success";
    if (strength.includes("Weak")) return "badge-info";
    return "badge-secondary";
  }
}
