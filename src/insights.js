import { MathUtils } from "./utils/mathUtils.js";

/**
 * AetherEDA Natural Language Insight Profiler
 * Analyzes dataset parameters and synthesizes executive data summaries and alerts.
 */
export class InsightsGenerator {
  constructor(store) {
    this.store = store;
  }

  /**
   * Generates a structural listing of observations and warnings for the Executive Report
   */
  generateReportInsights() {
    const rows = this.store.getRows();
    const columns = this.store.getColumns();
    const numericCols = this.store.getNumericColumns();
    const categoricalCols = this.store.getCategoricalColumns();
    
    const insights = [];

    if (rows.length === 0) return insights;

    // 1. Missing Values Profiler
    columns.forEach(col => {
      const missingCount = rows.filter(r => r[col] === undefined || r[col] === null || String(r[col]).trim() === "").length;
      const missingRatio = missingCount / rows.length;
      
      if (missingRatio > 0.40) {
        insights.push({
          type: "alert",
          text: `Column "${col}" has excessive missing values (${(missingRatio * 100).toFixed(1)}%). Consider pruning or applying extreme imputation before predictive modeling.`
        });
      } else if (missingRatio > 0.05) {
        insights.push({
          type: "info",
          text: `Column "${col}" contains moderate missing values (${(missingRatio * 100).toFixed(1)}%). Native estimators will require imputation.`
        });
      }
    });

    // 2. Outliers Profiler (Numeric Columns)
    numericCols.forEach(col => {
      const numArr = rows.map(r => {
        const val = r[col];
        return (val !== null && val !== undefined && String(val).trim() !== "") ? Number(val) : NaN;
      }).filter(v => !isNaN(v));
      const s = MathUtils.describeNumeric(numArr);
      if (s && s.outliersCount > 0) {
        const outlierRatio = s.outliersCount / numArr.length;
        if (outlierRatio > 0.08) {
          insights.push({
            type: "alert",
            text: `Variable "${col}" contains heavy tail distribution with ${(outlierRatio * 100).toFixed(1)}% outliers (Fences: [${s.outlierBoundaries.lower.toFixed(1)}, ${s.outlierBoundaries.upper.toFixed(1)}]). Consider log-scaling or robust trimming.`
          });
        }
      }
    });

    // 3. Class Imbalance Scan (Categorical Columns)
    categoricalCols.forEach(col => {
      const catArr = rows.map(r => r[col]);
      const s = MathUtils.describeCategorical(catArr);
      if (s && s.uniqueCount > 1) {
        if (s.topPercent > 85.0) {
          insights.push({
            type: "alert",
            text: `Extreme class skew detected in "${col}". Category "${s.topValue}" represents ${s.topPercent.toFixed(1)}% of all observations. This may introduce model convergence bias.`
          });
        }
      }
    });

    // 4. Multicollinearity & High Covariance Scan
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

        if (absR >= 0.82) {
          insights.push({
            type: "alert",
            text: `High collinearity warning: "${colA}" and "${colB}" are strongly correlated (r = ${r.toFixed(4)}). Redundant information exists; consider feature selection.`
          });
        } else if (absR >= 0.65) {
          insights.push({
            type: "info",
            text: `Strong covariance observed: "${colA}" and "${colB}" share a powerful linear relationship (r = ${r.toFixed(4)}).`
          });
        }
      }
    }

    // Default placeholder if dataset is exceptionally uniform and clean
    if (insights.length === 0) {
      insights.push({
        type: "info",
        text: "The loaded dataset exhibits a clean structure with zero high-skew categories, moderate outliers, and zero multicollinearity concerns."
      });
    }

    return insights;
  }
}
