import { DomUtils } from "../utils/domUtils.js";
import { MathUtils } from "../utils/mathUtils.js";

/**
 * AetherEDA Machine Learning Modeler Component
 * Coordinates client-side Multiple Linear Regression and Binary Logistic Regression,
 * features standardisation, train/test split, real-time Chart.js loss tracking,
 * complete evaluations, and a live Interactive Prediction Playground.
 */
export class ModelComponent {
  constructor(containerId, store) {
    this.container = document.getElementById(containerId);
    this.store = store;
    
    // Model state
    this.activeModelType = "linear"; // 'linear' | 'logistic'
    this.trainedModel = null; // Holds weights, intercept, evaluations, feature names, standardisation stats
    this.lossChart = null;

    this.setupListeners();
  }

  setupListeners() {
    this.store.subscribe("data_changed", () => {
      this.trainedModel = null; // Clear model on dataset changes
      this.render();
    });
  }

  render() {
    if (!this.container) return;
    DomUtils.empty(this.container);

    const rows = this.store.getRows();
    const columns = this.store.getColumns();

    if (!rows || rows.length === 0) {
      const emptyState = DomUtils.create("div", { className: "empty-state-panel text-center py-8" });
      emptyState.appendChild(DomUtils.create("p", { text: "No dataset loaded. Load a dataset to build machine learning models." }));
      this.container.appendChild(emptyState);
      return;
    }

    const header = DomUtils.create("div", { className: "section-intro mb-6" });
    header.appendChild(DomUtils.create("h2", { text: "Interactive Machine Learning Modeler" }));
    header.appendChild(DomUtils.create("p", { className: "text-muted text-sm", text: "Train predictive regressions or classifications. Data features are standardized automatically before training." }));
    this.container.appendChild(header);

    const layoutGrid = DomUtils.create("div", { className: "modeler-grid-layout" });

    // Column 1: Config Panel
    const configCol = DomUtils.create("div", { className: "modeler-config-column" });
    const configPanel = this.buildConfigPanel(columns, rows);
    configCol.appendChild(configPanel);
    layoutGrid.appendChild(configCol);

    // Column 2: Performance Results and Live Predictor
    const resultsCol = DomUtils.create("div", { className: "modeler-results-column" });
    
    // Asynchronous Loss Curve & Metrics
    const detailsContainer = DomUtils.create("div", { attrs: { id: "model-details-wrapper" } });
    resultsCol.appendChild(detailsContainer);

    layoutGrid.appendChild(resultsCol);
    this.container.appendChild(layoutGrid);

    // If a model is already trained, render results immediately
    this.renderModelDetails(detailsContainer);
  }

  buildConfigPanel(columns, rows) {
    const panel = DomUtils.create("div", { className: "glass-panel p-5 modeler-config-panel" });
    panel.appendChild(DomUtils.create("h3", { text: "⚙️ Training Configuration" }));

    // Model selection
    const typeGroup = DomUtils.create("div", { className: "form-item mt-3" });
    typeGroup.appendChild(DomUtils.create("label", { text: "Analytical Objective:" }));
    const typeSelect = DomUtils.create("select", {
      className: "select-field w-full",
      events: {
        change: (e) => {
          this.activeModelType = e.target.value;
          this.trainedModel = null;
          this.render(); // Re-render to update target column drop-down values
        }
      }
    }, [
      DomUtils.create("option", { attrs: { value: "linear", selected: this.activeModelType === "linear" ? "selected" : null }, text: "Multiple Linear Regression (Continuous Target)" }),
      DomUtils.create("option", { attrs: { value: "logistic", selected: this.activeModelType === "logistic" ? "selected" : null }, text: "Binary Logistic Regression (Class Target 0/1)" })
    ]);
    typeGroup.appendChild(typeSelect);
    panel.appendChild(typeGroup);

    // Target Column Select
    const targetGroup = DomUtils.create("div", { className: "form-item mt-3" });
    targetGroup.appendChild(DomUtils.create("label", { text: "Predictive Target Column:" }));
    const targetSelect = DomUtils.create("select", { className: "select-field w-full" });
    
    columns.forEach(col => {
      const type = this.store.getColumnType(col);
      if (this.activeModelType === "linear" && type === "numeric") {
        targetSelect.appendChild(DomUtils.create("option", { attrs: { value: col }, text: col }));
      } else if (this.activeModelType === "logistic") {
        // Any column can technically be logistic target, but we'll show categoricals and binaries
        targetSelect.appendChild(DomUtils.create("option", { attrs: { value: col }, text: col }));
      }
    });
    targetGroup.appendChild(targetSelect);
    panel.appendChild(targetGroup);

    // Features Checkboxes List
    const featGroup = DomUtils.create("div", { className: "form-item mt-4" });
    featGroup.appendChild(DomUtils.create("label", { text: "Model Features Select:" }));
    
    const checkboxesContainer = DomUtils.create("div", {
      className: "features-checkbox-container mt-2 p-3",
      style: {
        maxHeight: "180px",
        overflowY: "auto",
        border: "1px solid var(--border-color)",
        borderRadius: "var(--radius-sm)",
        backgroundColor: "rgba(0,0,0,0.15)"
      }
    });

    const updateCheckboxes = () => {
      DomUtils.empty(checkboxesContainer);
      const targetCol = targetSelect.value;

      columns.forEach(col => {
        if (col === targetCol || col === "__idx") return;
        
        // Non-numeric fields that aren't binary categorical could confuse linear regression, 
        // but we'll allow standard numeric fields and binary categories.
        const type = this.store.getColumnType(col);
        const uniqueCount = [...new Set(rows.map(r => r[col]))].length;

        if (type !== "numeric" && uniqueCount > 2) {
          // Skip high-cardinality text (Name, Ticket, PassengerId) to prevent linear failures
          return;
        }

        const item = DomUtils.create("label", {
          className: "checkbox-item flex items-center gap-2 mb-2 text-xs",
          style: { cursor: "pointer", display: "flex", alignItems: "center" }
        });
        const cb = DomUtils.create("input", {
          attrs: { type: "checkbox", value: col, checked: "checked" },
          style: { marginRight: "6px" }
        });
        item.appendChild(cb);
        item.appendChild(document.createTextNode(`${col} (${type})`));
        checkboxesContainer.appendChild(item);
      });
    };

    targetSelect.addEventListener("change", updateCheckboxes);
    updateCheckboxes();
    featGroup.appendChild(checkboxesContainer);
    panel.appendChild(featGroup);

    // Split size slider
    const splitGroup = DomUtils.create("div", { className: "form-item mt-3" });
    const splitHeader = DomUtils.create("div", { className: "flex justify-between text-xs" });
    splitHeader.appendChild(DomUtils.create("span", { text: "Train / Test Split Ratio:" }));
    const splitVal = DomUtils.create("span", { className: "font-semibold text-accent-cyan", text: "80% / 20%" });
    splitHeader.appendChild(splitVal);
    splitGroup.appendChild(splitHeader);

    const splitSlider = DomUtils.create("input", {
      className: "slider-field mt-1",
      attrs: { type: "range", min: 50, max: 90, value: 80 },
      events: {
        input: (e) => {
          splitVal.textContent = `${e.target.value}% / ${100 - e.target.value}%`;
        }
      }
    });
    splitGroup.appendChild(splitSlider);
    panel.appendChild(splitGroup);

    // Training Parameters (LR and Epochs)
    const lrGroup = DomUtils.create("div", { className: "form-item mt-3" });
    const lrHeader = DomUtils.create("div", { className: "flex justify-between text-xs" });
    lrHeader.appendChild(DomUtils.create("span", { text: "Learning Rate (α):" }));
    const lrVal = DomUtils.create("span", { className: "font-semibold text-accent-cyan", text: "0.05" });
    lrHeader.appendChild(lrVal);
    lrGroup.appendChild(lrHeader);

    const lrSlider = DomUtils.create("input", {
      className: "slider-field mt-1",
      attrs: { type: "range", min: 1, max: 20, value: 5 }, // maps to 0.01 to 0.20
      events: {
        input: (e) => {
          lrVal.textContent = String(Number(e.target.value) / 100);
        }
      }
    });
    lrGroup.appendChild(lrSlider);
    panel.appendChild(lrGroup);

    const epochGroup = DomUtils.create("div", { className: "form-item mt-3" });
    const epochHeader = DomUtils.create("div", { className: "flex justify-between text-xs" });
    epochHeader.appendChild(DomUtils.create("span", { text: "Gradient Epochs:" }));
    const epochVal = DomUtils.create("span", { className: "font-semibold text-accent-cyan", text: "500" });
    epochHeader.appendChild(epochVal);
    epochGroup.appendChild(epochHeader);

    const epochSlider = DomUtils.create("input", {
      className: "slider-field mt-1",
      attrs: { type: "range", min: 100, max: 1500, step: 100, value: 500 },
      events: {
        input: (e) => {
          epochVal.textContent = e.target.value;
        }
      }
    });
    epochGroup.appendChild(epochSlider);
    panel.appendChild(epochGroup);

    // Train button
    const trainBtn = DomUtils.create("button", {
      className: "btn btn-primary mt-5 w-full btn-lg font-semibold",
      text: "🔮 Train Model",
      events: {
        click: () => {
          const targetCol = targetSelect.value;
          const checkedFeats = Array.from(checkboxesContainer.querySelectorAll("input[type='checkbox']:checked")).map(cb => cb.value);
          const lr = Number(lrSlider.value) / 100;
          const epochs = Number(epochSlider.value);
          const split = Number(splitSlider.value) / 100;

          this.triggerModelTraining(targetCol, checkedFeats, lr, epochs, split);
        }
      }
    });
    panel.appendChild(trainBtn);

    return panel;
  }

  renderModelDetails(wrapper) {
    if (!wrapper) return;
    DomUtils.empty(wrapper);

    if (!this.trainedModel) {
      const placeholder = DomUtils.create("div", { className: "glass-panel p-6 flex flex-col justify-center items-center text-center height-full min-h-350" });
      placeholder.appendChild(DomUtils.create("span", { style: { fontSize: "3rem" }, text: "🔮" }));
      placeholder.appendChild(DomUtils.create("h3", { className: "mt-4", text: "Model Ready for Training" }));
      placeholder.appendChild(DomUtils.create("p", { className: "text-muted text-sm mt-2 max-w-sm", text: "Configure targets and variables on the left. Click 'Train Model' to trigger gradient descent convergence and live predictions." }));
      wrapper.appendChild(placeholder);
      return;
    }

    const { modelType, features, target, lr, epochs, evalMetrics, weights, intercept } = this.trainedModel;

    // Split screen: Loss curve on top, metrics below
    const detailGrid = DomUtils.create("div", { className: "flex flex-col gap-4" });

    // Training Loss & Analytics Header
    const lossCard = DomUtils.create("div", { className: "glass-panel p-5" });
    lossCard.appendChild(DomUtils.create("h3", { text: `📊 Training Convergence Profile (${modelType.toUpperCase()})` }));
    
    const chartWrapper = DomUtils.create("div", { className: "chart-canvas-container mt-4", style: { position: "relative", height: "200px" } });
    const canvas = DomUtils.create("canvas", { attrs: { id: "model-loss-curve-canvas" } });
    chartWrapper.appendChild(canvas);
    lossCard.appendChild(chartWrapper);
    detailGrid.appendChild(lossCard);

    // Dynamic metrics & Confusion Matrix Card
    const metricsCard = DomUtils.create("div", { className: "glass-panel p-5 grid grid-cols-2 gap-4" });
    
    // Left: High-fidelity performance numbers
    const statsCol = DomUtils.create("div", { className: "flex flex-col gap-3" });
    statsCol.appendChild(DomUtils.create("h4", { text: "Performance Metrics" }));

    if (modelType === "linear") {
      statsCol.appendChild(this.buildMetricRow("R² Score (Variance Explained)", evalMetrics.r2.toFixed(4), "var(--accent-cyan)"));
      statsCol.appendChild(this.buildMetricRow("Mean Absolute Error (MAE)", evalMetrics.mae.toFixed(4)));
      statsCol.appendChild(this.buildMetricRow("Root Mean Squared Error (RMSE)", evalMetrics.rmse.toFixed(4)));
    } else {
      statsCol.appendChild(this.buildMetricRow("Accuracy Score", `${(evalMetrics.accuracy * 100).toFixed(2)}%`, "var(--accent-cyan)"));
      statsCol.appendChild(this.buildMetricRow("Precision", `${(evalMetrics.precision * 100).toFixed(2)}%`));
      statsCol.appendChild(this.buildMetricRow("Recall (Sensitivity)", `${(evalMetrics.recall * 100).toFixed(2)}%`));
      statsCol.appendChild(this.buildMetricRow("F1-Score Harmonic Mean", `${(evalMetrics.f1 * 100).toFixed(2)}%`));
    }
    metricsCard.appendChild(statsCol);

    // Right: Weights details or Confusion Matrix
    const vizCol = DomUtils.create("div", { className: "flex flex-col justify-center" });
    if (modelType === "linear") {
      vizCol.appendChild(DomUtils.create("h4", { className: "mb-2", text: "Model Equation" }));
      const equationText = `y_hat = ${intercept.toFixed(3)} ${features.map((f, i) => `+ (${weights[i].toFixed(3)} * ${f}_scaled)`).join(" ")}`;
      vizCol.appendChild(DomUtils.create("div", {
        className: "text-xs font-mono p-3",
        style: {
          backgroundColor: "rgba(0,0,0,0.2)",
          borderRadius: "var(--radius-sm)",
          wordBreak: "break-all",
          border: "1px solid var(--border-color)",
          color: "var(--accent-cyan)"
        },
        text: equationText
      }));
    } else {
      vizCol.appendChild(DomUtils.create("h4", { className: "mb-2 text-center", text: "Classification Confusion Matrix" }));
      const mx = evalMetrics.confusionMatrix;
      const matrixGrid = DomUtils.create("div", {
        className: "grid grid-cols-2 gap-2 text-xs text-center font-mono mt-2",
        style: { maxWidth: "240px", margin: "0 auto", width: "100%" }
      }, [
        DomUtils.create("div", { className: "p-2 bg-success text-dark font-semibold", style: { borderRadius: "var(--radius-sm)" }, text: `TP: ${mx.TP}` }),
        DomUtils.create("div", { className: "p-2 bg-danger text-light font-semibold", style: { borderRadius: "var(--radius-sm)" }, text: `FP: ${mx.FP}` }),
        DomUtils.create("div", { className: "p-2 bg-danger-light text-light", style: { borderRadius: "var(--radius-sm)" }, text: `FN: ${mx.FN}` }),
        DomUtils.create("div", { className: "p-2 bg-success-light text-dark", style: { borderRadius: "var(--radius-sm)" }, text: `TN: ${mx.TN}` })
      ]);
      vizCol.appendChild(matrixGrid);
      
      const labels = DomUtils.create("div", { className: "flex justify-between text-xs text-muted mt-2", style: { maxWidth: "240px", margin: "0 auto", width: "100%" } });
      labels.appendChild(DomUtils.create("span", { text: "Columns: Predicted" }));
      labels.appendChild(DomUtils.create("span", { text: "Rows: Actual" }));
      vizCol.appendChild(labels);
    }
    metricsCard.appendChild(vizCol);
    detailGrid.appendChild(metricsCard);

    // Interactive Live Prediction Playground!
    const playgroundCard = this.buildPredictionPlayground(features, target, weights, intercept, modelType);
    detailGrid.appendChild(playgroundCard);

    wrapper.appendChild(detailGrid);

    // Draw the static loss line on Chart
    this.drawStaticLossCurve(canvas, this.trainedModel.lossHistory);
  }

  buildMetricRow(label, value, color) {
    const row = DomUtils.create("div", { className: "flex justify-between border-b pb-1 text-xs" });
    row.appendChild(DomUtils.create("span", { className: "text-muted", text: label }));
    row.appendChild(DomUtils.create("span", { className: "font-semibold", style: color ? { color } : {}, text: value }));
    return row;
  }

  buildPredictionPlayground(features, target, weights, intercept, modelType) {
    const card = DomUtils.create("div", { className: "glass-panel p-5 playground-card" });
    card.appendChild(DomUtils.create("h3", { text: "🔮 Interactive Predictive Playground" }));
    card.appendChild(DomUtils.create("p", { className: "text-muted text-xs mb-4", text: "Enter mock feature values below. The standardized weights will execute instantly to produce predictions." }));

    const inputsGrid = DomUtils.create("div", { className: "grid grid-cols-2 gap-3" });
    const fieldsRef = {};

    features.forEach(feat => {
      const group = DomUtils.create("div", { className: "form-item" });
      group.appendChild(DomUtils.create("label", { text: `Feature: ${feat}` }));
      
      // Calculate realistic baseline values based on loaded datasets for placeholder
      const values = this.store.getRows().map(r => Number(r[feat])).filter(v => !isNaN(v));
      const mean = values.length > 0 ? MathUtils.sum(values) / values.length : 0;
      
      const input = DomUtils.create("input", {
        className: "input-field w-full",
        attrs: { type: "number", step: "any", value: mean.toFixed(2) }
      });
      group.appendChild(input);
      inputsGrid.appendChild(group);
      fieldsRef[feat] = input;
    });

    const outputBox = DomUtils.create("div", {
      className: "col-span-2 mt-4 p-4 text-center rounded flex flex-col justify-center items-center gap-1",
      style: {
        backgroundColor: "rgba(var(--accent-violet-rgb), 0.15)",
        border: "1px solid var(--accent-violet)",
        borderRadius: "var(--radius-md)"
      }
    });

    const resultLabel = DomUtils.create("span", { className: "text-xs text-muted uppercase tracking-wider", text: `Predicted ${target}:` });
    const resultVal = DomUtils.create("span", { className: "text-2xl font-bold text-accent-cyan", text: "--" });
    const resultSub = DomUtils.create("span", { className: "text-xs text-muted mt-1" });
    
    outputBox.appendChild(resultLabel);
    outputBox.appendChild(resultVal);
    outputBox.appendChild(resultSub);

    const calculateLivePrediction = () => {
      // Gather inputs
      const vals = [];
      let missingInput = false;

      features.forEach((feat, idx) => {
        const strVal = fieldsRef[feat].value;
        const val = Number(strVal);
        if (strVal.trim() === "" || isNaN(val)) {
          missingInput = true;
        }
        vals.push(val);
      });

      if (missingInput) {
        resultVal.textContent = "Incomplete Inputs";
        resultSub.textContent = "Please provide numbers for all feature parameters.";
        return;
      }

      // Pre-scale inputs using training means and standard deviations
      const { means, stds } = this.trainedModel.scalingStats;
      const scaledVals = vals.map((v, idx) => {
        const mean = means[idx];
        const std = stds[idx] || 1;
        return (v - mean) / std;
      });

      // Compute linear equation prediction: intercept + sum(w * x)
      let z = intercept;
      scaledVals.forEach((sv, idx) => {
        z += weights[idx] * sv;
      });

      if (modelType === "linear") {
        resultVal.textContent = z.toFixed(4);
        resultSub.textContent = "Continuous regression numeric value forecast.";
      } else {
        const prob = MathUtils.sigmoid(z);
        const classification = prob >= 0.5 ? 1 : 0;
        
        // Attempt to resolve friendly text for classes from store target values (e.g. Survived -> Yes/No)
        resultVal.textContent = `Class ${classification}`;
        resultSub.textContent = `Classification Likelihood Probability: ${(prob * 100).toFixed(1)}%`;
      }
    };

    // Add listeners to recalculate prediction live on key inputs
    features.forEach(feat => {
      fieldsRef[feat].addEventListener("input", calculateLivePrediction);
    });

    // Run first baseline prediction immediately
    calculateLivePrediction();

    card.appendChild(inputsGrid);
    card.appendChild(outputBox);
    return card;
  }

  // --- GRADIENT DESCENT ENGINE AND CHARTS ---

  async triggerModelTraining(targetCol, checkedFeats, lr, epochs, trainSplit) {
    if (!targetCol) {
      alert("ML Modeler failed: Please specify a target column.");
      return;
    }

    if (checkedFeats.length === 0) {
      alert("ML Modeler failed: Choose at least 1 feature predictor.");
      return;
    }

    const rows = this.store.getRows();

    // 1. Compile arrays of training numeric columns
    const X = [];
    const y = [];

    let isBinaryLogistic = this.activeModelType === "logistic";

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const featVals = [];
      let rowHasNaN = false;

      // Extract features
      for (let j = 0; j < checkedFeats.length; j++) {
        const val = Number(row[checkedFeats[j]]);
        if (isNaN(val)) {
          rowHasNaN = true;
          break;
        }
        featVals.push(val);
      }

      if (rowHasNaN) continue; // Skip incomplete records

      // Extract target
      const targetVal = Number(row[targetCol]);
      if (isNaN(targetVal)) continue;

      if (isBinaryLogistic) {
        // Enforce binary classes (must be 0 or 1)
        if (targetVal !== 0 && targetVal !== 1) {
          alert(`Classification Error: Target column "${targetCol}" has non-binary numeric values (e.g. cell has ${targetVal}). Logistic regression requires binary class target targets with values exactly 0 or 1. (Impute or drop values, or select a column like "Survived")`);
          return;
        }
      }

      X.push(featVals);
      y.push(targetVal);
    }

    if (X.length < 10) {
      alert("Model failed: Dataset contains too few complete rows (minimum 10 rows required). Apply imputation first!");
      return;
    }

    // 2. Train-Test Split (Shuffle & slice)
    const indices = Array.from(Array(X.length).keys());
    // Fisher-Yates Shuffle
    for (let i = indices.length - 1; i > 0; i--) {
      const r = Math.floor(Math.random() * (i + 1));
      const temp = indices[i];
      indices[i] = indices[r];
      indices[r] = temp;
    }

    const splitIdx = Math.floor(X.length * trainSplit);
    
    const X_train = indices.slice(0, splitIdx).map(idx => X[idx]);
    const y_train = indices.slice(0, splitIdx).map(idx => y[idx]);
    const X_test = indices.slice(splitIdx).map(idx => X[idx]);
    const y_test = indices.slice(splitIdx).map(idx => y[idx]);

    // 3. Pre-standardise continuous features using Training sets only
    const { X_scaled: X_train_scaled, means, stds } = MathUtils.standardizeFeatures(X_train);
    const { X_scaled: X_test_scaled } = MathUtils.standardizeFeatures(X_test, means, stds);

    // 4. Async Training Loop to prevent browser locking and render loss curves
    const targetDetailsWrapper = document.getElementById("model-details-wrapper");
    this.renderLoadingState(targetDetailsWrapper, epochs);

    const lossHistory = [];
    let weights = Array(checkedFeats.length).fill(0);
    let intercept = 0;

    // Draw loading chart skeleton using Chart.js
    const canvas = document.getElementById("model-loading-canvas");
    this.initializeLossChart(canvas, epochs);

    // Small async chunk trainer
    const M = X_train_scaled.length;
    const N = checkedFeats.length;
    
    const chunk = 25; // number of epochs before updating graph UI
    let currentEpoch = 0;

    const performGradientDescentChunk = async () => {
      const targetEpoch = Math.min(currentEpoch + chunk, epochs);
      const steps = targetEpoch - currentEpoch;

      for (let s = 1; s <= steps; s++) {
        let errSum = 0;
        const grad_weights = Array(N).fill(0);
        let lossSum = 0;

        for (let i = 0; i < M; i++) {
          let z = intercept;
          for (let j = 0; j < N; j++) {
            z += weights[j] * X_train_scaled[i][j];
          }

          if (this.activeModelType === "linear") {
            const err = z - y_train[i];
            errSum += err;
            lossSum += err * err;
            for (let j = 0; j < N; j++) {
              grad_weights[j] += err * X_train_scaled[i][j];
            }
          } else {
            const prob = MathUtils.sigmoid(z);
            const err = prob - y_train[i];
            errSum += err;
            const pClamped = Math.max(1e-15, Math.min(1 - 1e-15, prob));
            lossSum -= y_train[i] * Math.log(pClamped) + (1 - y_train[i]) * Math.log(1 - pClamped);
            for (let j = 0; j < N; j++) {
              grad_weights[j] += err * X_train_scaled[i][j];
            }
          }
        }

        const grad_intercept = errSum / M;
        intercept -= lr * grad_intercept;

        for (let j = 0; j < N; j++) {
          weights[j] -= lr * (grad_weights[j] / M);
        }

        const loss = this.activeModelType === "linear" ? lossSum / (2 * M) : lossSum / M;
        lossHistory.push(loss);
      }

      currentEpoch = targetEpoch;

      // Update Loading UI and Chart.js
      this.updateLossChart(currentEpoch, lossHistory[lossHistory.length - 1]);
      const progressLabel = document.getElementById("training-progress-lbl");
      if (progressLabel) progressLabel.textContent = `Epoch ${currentEpoch} of ${epochs}`;

      if (currentEpoch < epochs) {
        // Yield thread to let the browser paint the chart, then train next chunk
        await new Promise(resolve => setTimeout(resolve, 15));
        await performGradientDescentChunk();
      } else {
        // Complete! Evaluate model
        let evalMetrics = null;
        if (this.activeModelType === "linear") {
          evalMetrics = MathUtils.evaluateLinearRegression(X_test_scaled, y_test, weights, intercept);
        } else {
          evalMetrics = MathUtils.evaluateLogisticRegression(X_test_scaled, y_test, weights, intercept);
        }

        // Store active model weights
        this.trainedModel = {
          modelType: this.activeModelType,
          features: checkedFeats,
          target: targetCol,
          lr,
          epochs,
          weights,
          intercept,
          lossHistory,
          scalingStats: { means, stds },
          evalMetrics
        };

        this.render(); // Re-render complete metrics and predictors
      }
    };

    // Kickstart asynchronous recursive descent
    setTimeout(performGradientDescentChunk, 100);
  }

  renderLoadingState(wrapper, epochs) {
    if (!wrapper) return;
    DomUtils.empty(wrapper);

    const loader = DomUtils.create("div", { className: "glass-panel p-5 flex flex-col items-center gap-3 justify-center min-h-350" });
    
    loader.appendChild(DomUtils.create("h3", { text: "🔮 Optimizing Parameters..." }));
    loader.appendChild(DomUtils.create("span", {
      className: "text-accent-cyan font-mono text-sm",
      attrs: { id: "training-progress-lbl" },
      text: `Initializing Epoch 0 of ${epochs}`
    }));

    const progressMeter = DomUtils.create("div", {
      className: "modeler-loading-bar-wrapper mt-2",
      style: {
        width: "100%",
        maxWidth: "300px",
        height: "8px",
        borderRadius: "4px",
        backgroundColor: "rgba(255,255,255,0.1)",
        overflow: "hidden"
      }
    });

    const progressFill = DomUtils.create("div", {
      className: "modeler-loading-fill bg-primary",
      attrs: { id: "training-progress-fill" },
      style: { width: "0%", height: "100%", transition: "width 0.1s ease" }
    });

    progressMeter.appendChild(progressFill);
    loader.appendChild(progressMeter);

    // Active animating Chart during compilation
    const chartWrapper = DomUtils.create("div", { className: "chart-canvas-container mt-4 w-full", style: { position: "relative", height: "180px" } });
    const canvas = DomUtils.create("canvas", { attrs: { id: "model-loading-canvas" } });
    chartWrapper.appendChild(canvas);
    loader.appendChild(chartWrapper);

    wrapper.appendChild(loader);
  }

  // --- CHART.JS HANDLERS ---

  initializeLossChart(canvas, totalEpochs) {
    if (!canvas) return;

    if (this.lossChart) {
      this.lossChart.destroy();
    }

    const ctx = canvas.getContext("2d");
    this.lossChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          label: "Training Epoch Loss",
          data: [],
          borderColor: "rgb(0, 242, 254)",
          backgroundColor: "rgba(0, 242, 254, 0.05)",
          borderWidth: 2,
          pointRadius: 0,
          fill: true,
          tension: 0.1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            title: { display: true, text: "Gradient Epochs", color: "#888" },
            grid: { display: false },
            ticks: { color: "#666", maxTicksLimit: 10 }
          },
          y: {
            title: { display: true, text: "Cross Entropy / MSE Loss", color: "#888" },
            grid: { color: "rgba(255,255,255,0.05)" },
            ticks: { color: "#666" }
          }
        }
      }
    });

    this.lossChartTotalEpochs = totalEpochs;
  }

  updateLossChart(epoch, loss) {
    if (!this.lossChart) return;

    // Push epoch and loss values
    this.lossChart.data.labels.push(epoch);
    this.lossChart.data.datasets[0].data.push(loss);
    
    // Update visual progress meter fills
    const fill = document.getElementById("training-progress-fill");
    if (fill) {
      const pct = (epoch / this.lossChartTotalEpochs) * 100;
      fill.style.width = `${pct}%`;
    }

    this.lossChart.update("none"); // Update without animation for rendering speed
  }

  drawStaticLossCurve(canvas, lossHistory) {
    if (!canvas) return;

    if (this.lossChart) {
      this.lossChart.destroy();
    }

    const ctx = canvas.getContext("2d");
    
    // Filter history indices to keep rendering light (e.g. max 100 points)
    const samplingStep = Math.max(1, Math.ceil(lossHistory.length / 100));
    const labels = [];
    const data = [];

    for (let i = 0; i < lossHistory.length; i += samplingStep) {
      labels.push(i + 1);
      data.push(lossHistory[i]);
    }
    // Append the final epoch value
    if (labels[labels.length - 1] !== lossHistory.length) {
      labels.push(lossHistory.length);
      data.push(lossHistory[lossHistory.length - 1]);
    }

    this.lossChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: labels,
        datasets: [{
          label: "Loss Gradient Decay",
          data: data,
          borderColor: "rgb(123, 97, 255)",
          backgroundColor: "rgba(123, 97, 255, 0.08)",
          borderWidth: 2,
          pointRadius: 0,
          fill: true,
          tension: 0.15
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            title: { display: true, text: "Trained Epochs", color: "#888" },
            grid: { display: false },
            ticks: { color: "#666", maxTicksLimit: 10 }
          },
          y: {
            title: { display: true, text: "Loss", color: "#888" },
            grid: { color: "rgba(255,255,255,0.05)" },
            ticks: { color: "#666" }
          }
        }
      }
    });
  }
}
