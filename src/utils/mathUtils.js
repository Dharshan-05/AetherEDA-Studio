/**
 * AetherEDA Mathematical Statistics Utility Suite
 * Pure mathematical functions for comprehensive, high-fidelity data analysis.
 */

export const MathUtils = {
  /**
   * Basic summation helper
   */
  sum: (arr) => arr.reduce((acc, val) => acc + val, 0),

  /**
   * Descriptive statistics for numeric columns
   */
  describeNumeric: (values) => {
    if (!values || values.length === 0) return null;
    
    // Sort array for median/quartiles
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    
    const sum = MathUtils.sum(sorted);
    const mean = sum / n;
    
    const min = sorted[0];
    const max = sorted[n - 1];
    const range = max - min;
    
    // Median and Quartiles
    const getPercentile = (p) => {
      const idx = (n - 1) * p;
      const base = Math.floor(idx);
      const rest = idx - base;
      if (sorted[base + 1] !== undefined) {
        return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
      } else {
        return sorted[base];
      }
    };
    
    const q1 = getPercentile(0.25);
    const median = getPercentile(0.50);
    const q3 = getPercentile(0.75);
    const iqr = q3 - q1;
    
    // Dispersion
    const variance = sorted.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (n > 1 ? n - 1 : 1);
    const stdDev = Math.sqrt(variance);
    
    // Mode calculation
    const counts = {};
    let maxCount = 0;
    let modes = [];
    sorted.forEach(val => {
      counts[val] = (counts[val] || 0) + 1;
      if (counts[val] > maxCount) {
        maxCount = counts[val];
      }
    });
    
    if (maxCount > 1) {
      for (const key in counts) {
        if (counts[key] === maxCount) {
          modes.push(Number(key));
        }
      }
    }
    const mode = modes.length > 0 ? (modes.length === n ? "No repeated mode" : modes.join(", ")) : "No repeated mode";
    
    // Skewness and Kurtosis (adjusted Fisher-Pearson standardized moment coefficient)
    let skewness = 0;
    let kurtosis = 0;
    if (stdDev > 0 && n > 2) {
      const sum3 = sorted.reduce((acc, val) => acc + Math.pow((val - mean) / stdDev, 3), 0);
      skewness = (n / ((n - 1) * (n - 2))) * sum3;
      
      if (n > 3) {
        const sum4 = sorted.reduce((acc, val) => acc + Math.pow((val - mean) / stdDev, 4), 0);
        // Excess Kurtosis
        const term1 = (n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3));
        const term2 = (3 * Math.pow(n - 1, 2)) / ((n - 2) * (n - 3));
        kurtosis = term1 * sum4 - term2;
      }
    }
    
    // Outliers boundaries
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;
    const outliersCount = values.filter(v => v < lowerBound || v > upperBound).length;
    
    return {
      count: n,
      sum,
      mean,
      median,
      mode,
      min,
      max,
      range,
      q1,
      q3,
      iqr,
      variance,
      stdDev,
      skewness,
      kurtosis,
      outliersCount,
      outlierBoundaries: { lower: lowerBound, upper: upperBound }
    };
  },

  /**
   * Frequency distribution for categorical columns
   */
  describeCategorical: (values) => {
    if (!values || values.length === 0) return null;
    
    const total = values.length;
    const frequencies = {};
    
    values.forEach(val => {
      const cleanVal = String(val).trim() === "" ? "[Missing]" : String(val);
      frequencies[cleanVal] = (frequencies[cleanVal] || 0) + 1;
    });
    
    const uniqueVals = Object.keys(frequencies);
    const sortedFreq = uniqueVals
      .map(val => ({
        value: val,
        count: frequencies[val],
        percentage: (frequencies[val] / total) * 100
      }))
      .sort((a, b) => b.count - a.count);
      
    return {
      total,
      uniqueCount: uniqueVals.length,
      topValue: sortedFreq[0]?.value || null,
      topFreq: sortedFreq[0]?.count || 0,
      topPercent: sortedFreq[0]?.percentage || 0,
      distribution: sortedFreq
    };
  },

  /**
   * Pearson Correlation Coefficient (r) between two numeric arrays
   */
  pearsonCorrelation: (x, y) => {
    const n = Math.min(x.length, y.length);
    if (n < 2) return 0;
    
    const meanX = MathUtils.sum(x) / n;
    const meanY = MathUtils.sum(y) / n;
    
    let num = 0;
    let denX = 0;
    let denY = 0;
    
    for (let i = 0; i < n; i++) {
      const diffX = x[i] - meanX;
      const diffY = y[i] - meanY;
      num += diffX * diffY;
      denX += diffX * diffX;
      denY += diffY * diffY;
    }
    
    if (denX === 0 || denY === 0) return 0; // Guard division by zero
    return num / Math.sqrt(denX * denY);
  },

  /**
   * ANOVA (Analysis of Variance) F-test
   * Explores relationship between a Categorical target and a Numerical column.
   */
  anovaTest: (catArray, numArray) => {
    const n = Math.min(catArray.length, numArray.length);
    if (n < 3) return { fStatistic: 0, dfBetween: 0, dfWithin: 0, ssBetween: 0, ssWithin: 0, groupDetails: [] };
    
    // Group numeric elements by category
    const groups = {};
    let globalSum = 0;
    let countTotal = 0;
    
    for (let i = 0; i < n; i++) {
      const cat = String(catArray[i]).trim() === "" ? "[Missing]" : String(catArray[i]);
      const val = Number(numArray[i]);
      if (isNaN(val)) continue;
      
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(val);
      globalSum += val;
      countTotal++;
    }
    
    const categories = Object.keys(groups);
    const k = categories.length; // Number of groups
    if (k < 2 || countTotal <= k) {
      return { fStatistic: 0, dfBetween: 0, dfWithin: 0, ssBetween: 0, ssWithin: 0, groupDetails: [] };
    }
    
    const globalMean = globalSum / countTotal;
    
    let ssBetween = 0;
    let ssWithin = 0;
    const groupDetails = [];
    
    categories.forEach(cat => {
      const arr = groups[cat];
      const gSize = arr.length;
      const gSum = MathUtils.sum(arr);
      const gMean = gSum / gSize;
      
      // SSB accumulation
      ssBetween += gSize * Math.pow(gMean - globalMean, 2);
      
      // SSW accumulation
      const gSS = arr.reduce((acc, val) => acc + Math.pow(val - gMean, 2), 0);
      ssWithin += gSS;
      
      // Standard deviation of group
      const gVar = gSize > 1 ? gSS / (gSize - 1) : 0;
      const gStd = Math.sqrt(gVar);
      
      groupDetails.push({
        category: cat,
        count: gSize,
        mean: gMean,
        stdDev: gStd,
        sum: gSum
      });
    });
    
    const dfBetween = k - 1;
    const dfWithin = countTotal - k;
    
    const msBetween = ssBetween / dfBetween;
    const msWithin = ssWithin / dfWithin;
    
    const fStatistic = msWithin > 0 ? msBetween / msWithin : 0;
    
    return {
      fStatistic,
      dfBetween,
      dfWithin,
      ssBetween,
      ssWithin,
      msBetween,
      msWithin,
      groupDetails: groupDetails.sort((a, b) => b.mean - a.mean)
    };
  },

  /**
   * Chi-Square Test of Independence for two categorical columns
   * Computes Chi-Square statistic and Cramer's V.
   */
  chiSquareTest: (arrayA, arrayB) => {
    const n = Math.min(arrayA.length, arrayB.length);
    if (n === 0) return { chiSquare: 0, df: 0, cramersV: 0, observed: {}, expected: {} };
    
    // Identify distinct labels
    const uniqA = [...new Set(arrayA.map(v => String(v).trim() === "" ? "[Missing]" : String(v)))];
    const uniqB = [...new Set(arrayB.map(v => String(v).trim() === "" ? "[Missing]" : String(v)))];
    
    if (uniqA.length < 2 || uniqB.length < 2) {
      return { chiSquare: 0, df: 0, cramersV: 0, observed: {}, expected: {} };
    }
    
    // Contingency Tables
    const observed = {};
    const rowTotals = {};
    const colTotals = {};
    
    uniqA.forEach(a => {
      observed[a] = {};
      rowTotals[a] = 0;
      uniqB.forEach(b => {
        observed[a][b] = 0;
        colTotals[b] = 0;
      });
    });
    
    let validN = 0;
    for (let i = 0; i < n; i++) {
      const a = String(arrayA[i]).trim() === "" ? "[Missing]" : String(arrayA[i]);
      const b = String(arrayB[i]).trim() === "" ? "[Missing]" : String(arrayB[i]);
      observed[a][b]++;
      rowTotals[a]++;
      colTotals[b]++;
      validN++;
    }
    
    let chiSquare = 0;
    const expected = {};
    
    uniqA.forEach(a => {
      expected[a] = {};
      uniqB.forEach(b => {
        const exp = (rowTotals[a] * colTotals[b]) / validN;
        expected[a][b] = exp;
        
        if (exp > 0) {
          chiSquare += Math.pow(observed[a][b] - exp, 2) / exp;
        }
      });
    });
    
    const df = (uniqA.length - 1) * (uniqB.length - 1);
    
    // Cramer's V calculation (measure of association strength between 0 and 1)
    const minDim = Math.min(uniqA.length - 1, uniqB.length - 1);
    const cramersV = minDim > 0 ? Math.sqrt(chiSquare / (validN * minDim)) : 0;
    
    return {
      chiSquare,
      df,
      cramersV,
      observed,
      expected,
      rowTotals,
      colTotals,
      sampleSize: validN
    };
  },

  // --- NEW MACHINE LEARNING UTILITIES ---

  sigmoid: (z) => 1 / (1 + Math.exp(-Math.max(-50, Math.min(50, z)))),

  standardizeFeatures: (X, means = null, stds = null) => {
    const M = X.length;
    if (M === 0) return { X_scaled: [], means: [], stds: [] };
    const N = X[0].length;

    const calcMeans = means || Array(N).fill(0);
    const calcStds = stds || Array(N).fill(0);

    if (!means) {
      for (let j = 0; j < N; j++) {
        let sum = 0;
        for (let i = 0; i < M; i++) sum += X[i][j];
        calcMeans[j] = sum / M;
      }
    }

    if (!stds) {
      for (let j = 0; j < N; j++) {
        let varianceSum = 0;
        const mean = calcMeans[j];
        for (let i = 0; i < M; i++) {
          varianceSum += Math.pow(X[i][j] - mean, 2);
        }
        calcStds[j] = Math.sqrt(varianceSum / M) || 1;
      }
    }

    const X_scaled = [];
    for (let i = 0; i < M; i++) {
      const row = [];
      for (let j = 0; j < N; j++) {
        row.push((X[i][j] - calcMeans[j]) / calcStds[j]);
      }
      X_scaled.push(row);
    }

    return { X_scaled, means: calcMeans, stds: calcStds };
  },

  trainLinearRegression: (X, y, alpha = 0.05, epochs = 500, onEpochProgress = null) => {
    const M = X.length;
    if (M === 0) return { weights: [], intercept: 0 };
    const N = X[0].length;

    let weights = Array(N).fill(0);
    let intercept = 0;

    for (let epoch = 1; epoch <= epochs; epoch++) {
      let errSum = 0;
      const grad_weights = Array(N).fill(0);
      let mseSum = 0;

      for (let i = 0; i < M; i++) {
        let y_pred = intercept;
        for (let j = 0; j < N; j++) {
          y_pred += weights[j] * X[i][j];
        }
        const err = y_pred - y[i];
        errSum += err;
        mseSum += err * err;

        for (let j = 0; j < N; j++) {
          grad_weights[j] += err * X[i][j];
        }
      }

      const grad_intercept = errSum / M;
      intercept -= alpha * grad_intercept;

      for (let j = 0; j < N; j++) {
        weights[j] -= alpha * (grad_weights[j] / M);
      }

      const loss = mseSum / (2 * M);
      if (onEpochProgress && (epoch === 1 || epoch % 10 === 0 || epoch === epochs)) {
        onEpochProgress({ epoch, loss });
      }
    }

    return { weights, intercept };
  },

  trainLogisticRegression: (X, y, alpha = 0.05, epochs = 500, onEpochProgress = null) => {
    const M = X.length;
    if (M === 0) return { weights: [], intercept: 0 };
    const N = X[0].length;

    let weights = Array(N).fill(0);
    let intercept = 0;

    for (let epoch = 1; epoch <= epochs; epoch++) {
      let errSum = 0;
      const grad_weights = Array(N).fill(0);
      let lossSum = 0;

      for (let i = 0; i < M; i++) {
        let z = intercept;
        for (let j = 0; j < N; j++) {
          z += weights[j] * X[i][j];
        }
        const prob = MathUtils.sigmoid(z);
        const err = prob - y[i];
        errSum += err;

        const pClamped = Math.max(1e-15, Math.min(1 - 1e-15, prob));
        lossSum -= y[i] * Math.log(pClamped) + (1 - y[i]) * Math.log(1 - pClamped);

        for (let j = 0; j < N; j++) {
          grad_weights[j] += err * X[i][j];
        }
      }

      const grad_intercept = errSum / M;
      intercept -= alpha * grad_intercept;

      for (let j = 0; j < N; j++) {
        weights[j] -= alpha * (grad_weights[j] / M);
      }

      const loss = lossSum / M;
      if (onEpochProgress && (epoch === 1 || epoch % 10 === 0 || epoch === epochs)) {
        onEpochProgress({ epoch, loss });
      }
    }

    return { weights, intercept };
  },

  evaluateLinearRegression: (X, y, weights, intercept) => {
    const M = X.length;
    if (M === 0) return { mae: 0, rmse: 0, r2: 0 };
    const N = X[0].length;

    let maeSum = 0;
    let mseSum = 0;
    let sumY = 0;

    for (let i = 0; i < M; i++) {
      sumY += y[i];
    }
    const meanY = sumY / M;

    let ssTot = 0;
    let ssRes = 0;

    for (let i = 0; i < M; i++) {
      let y_pred = intercept;
      for (let j = 0; j < N; j++) {
        y_pred += weights[j] * X[i][j];
      }
      const err = y_pred - y[i];
      maeSum += Math.abs(err);
      mseSum += err * err;
      ssRes += err * err;
      ssTot += Math.pow(y[i] - meanY, 2);
    }

    const mae = maeSum / M;
    const rmse = Math.sqrt(mseSum / M);
    const r2 = ssTot > 0 ? 1 - (ssRes / ssTot) : 0;

    return { mae, rmse, r2 };
  },

  evaluateLogisticRegression: (X, y, weights, intercept) => {
    const M = X.length;
    const confusionMatrix = { TP: 0, FP: 0, FN: 0, TN: 0 };
    if (M === 0) return { accuracy: 0, precision: 0, recall: 0, f1: 0, confusionMatrix };

    const N = X[0].length;
    let correct = 0;

    for (let i = 0; i < M; i++) {
      let z = intercept;
      for (let j = 0; j < N; j++) {
        z += weights[j] * X[i][j];
      }
      const prob = MathUtils.sigmoid(z);
      const pred = prob >= 0.5 ? 1 : 0;
      const actual = y[i];

      if (pred === actual) {
        correct++;
      }

      if (actual === 1 && pred === 1) confusionMatrix.TP++;
      else if (actual === 0 && pred === 1) confusionMatrix.FP++;
      else if (actual === 1 && pred === 0) confusionMatrix.FN++;
      else if (actual === 0 && pred === 0) confusionMatrix.TN++;
    }

    const accuracy = correct / M;
    const precision = (confusionMatrix.TP + confusionMatrix.FP) > 0 
      ? confusionMatrix.TP / (confusionMatrix.TP + confusionMatrix.FP) 
      : 0;
    const recall = (confusionMatrix.TP + confusionMatrix.FN) > 0 
      ? confusionMatrix.TP / (confusionMatrix.TP + confusionMatrix.FN) 
      : 0;
    const f1 = (precision + recall) > 0 
      ? (2 * precision * recall) / (precision + recall) 
      : 0;

    return { accuracy, precision, recall, f1, confusionMatrix };
  }
};
