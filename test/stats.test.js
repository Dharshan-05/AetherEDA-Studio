// Statistical Formulations Unit Test Suite for AetherEDA Studio
// Validates mathematical correctness of native data science algorithms.

module.exports = {
  suites: {
    "Descriptive Statistics": {
      "Numeric Descriptive Stats": async ({ assert, assertClose }) => {
        // Dynamically load ES module in CommonJS test suite
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        
        const testData = [2, 4, 4, 4, 5, 5, 7, 9]; // Mean: 5.0, N: 8
        const stats = MathUtils.describeNumeric(testData);
        
        assert(stats !== null, "Statistics output should not be null");
        assert(stats.count === 8, `Expected count 8, got ${stats.count}`);
        assert(stats.sum === 40, `Expected sum 40, got ${stats.sum}`);
        assertClose(stats.mean, 5.0, 0.0001, "Mean calculation");
        assertClose(stats.median, 4.5, 0.0001, "Median calculation");
        
        // Variance and StdDev checks
        // Sum of squared deviations = 9 + 1 + 1 + 1 + 0 + 0 + 4 + 16 = 32
        // Variance (sample) = sum((x - mean)^2) / (N-1) = 32 / 7 = 4.57142857...
        // StdDev = sqrt(32/7) = 2.1380899...
        assertClose(stats.variance, 4.57142857, 0.0001, "Sample variance");
        assertClose(stats.stdDev, 2.1380899, 0.0001, "Sample standard deviation");
      },
      
      "Distribution Moments (Skewness & Kurtosis)": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        
        // Symmetrical set
        const symData = [1, 2, 3, 4, 5]; // Skewness should be 0
        const symStats = MathUtils.describeNumeric(symData);
        assertClose(symStats.skewness, 0.0, 0.0001, "Symmetric skewness is zero");
        
        // Positively skewed set
        const skewData = [1, 2, 2, 2, 3, 10]; // Skewed by outlier 10
        const skewStats = MathUtils.describeNumeric(skewData);
        assert(skewStats.skewness > 0, `Expected positive skewness, got ${skewStats.skewness}`);
      },
      
      "IQR and Outlier Flagging": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        
        // Base normal data with one extreme outlier
        const data = [10, 11, 12, 13, 14, 15, 16, 17, 100]; 
        // Sorted: [10, 11, 12, 13, 14, 15, 16, 17, 100]
        // N = 9
        // Q1 = idx(8*0.25=2) = 12
        // Median = idx(8*0.5=4) = 14
        // Q3 = idx(8*0.75=6) = 16
        // IQR = 4
        // Upper outlier boundary: Q3 + 1.5 * IQR = 16 + 6 = 22
        // Lower outlier boundary: Q1 - 1.5 * IQR = 12 - 6 = 6
        // Outlier 100 is > 22. Count should be 1.
        
        const stats = MathUtils.describeNumeric(data);
        assertClose(stats.q1, 12.0, 0.0001, "Q1 calculation");
        assertClose(stats.q3, 16.0, 0.0001, "Q3 calculation");
        assertClose(stats.iqr, 4.0, 0.0001, "IQR calculation");
        assertClose(stats.outlierBoundaries.upper, 22.0, 0.0001, "Upper outlier fence");
        assertClose(stats.outlierBoundaries.lower, 6.0, 0.0001, "Lower outlier fence");
        assert(stats.outliersCount === 1, `Expected 1 outlier, got ${stats.outliersCount}`);
      }
    },
    
    "Bivariate Associations": {
      "Pearson Product-Moment Correlation": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        
        // Perfect positive linear correlation
        const x1 = [1, 2, 3, 4, 5];
        const y1 = [10, 20, 30, 40, 50];
        assertClose(MathUtils.pearsonCorrelation(x1, y1), 1.0, 0.0001, "Perfect positive correlation");
        
        // Perfect negative correlation
        const y2 = [50, 40, 30, 20, 10];
        assertClose(MathUtils.pearsonCorrelation(x1, y2), -1.0, 0.0001, "Perfect negative correlation");
        
        // Mixed covariance
        const x3 = [1, 2, 3, 4, 5];
        const y3 = [2, 4, 5, 4, 5];
        // MeanX = 3, MeanY = 4
        // Covariance numerator = sum((x-mx)*(y-my)) = (-2*-2) + (-1*0) + (0*1) + (1*0) + (2*1) = 4 + 0 + 0 + 0 + 2 = 6
        // DenominatorX = sum((x-mx)^2) = 4+1+0+1+4 = 10
        // DenominatorY = sum((y-my)^2) = 4+0+1+0+1 = 6
        // r = 6 / sqrt(10 * 6) = 6 / sqrt(60) = 6 / 7.745966 = 0.7745966
        assertClose(MathUtils.pearsonCorrelation(x3, y3), 0.7745966, 0.00001, "Standard correlation coefficients");
      },
      
      "Analysis of Variance (ANOVA)": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        
        // Define simple categorical groups and their continuous values
        const categories = ["A", "A", "A", "B", "B", "B", "C", "C", "C"];
        const values     = [10, 12, 11, 20, 22, 21, 30, 32, 31];
        // Means: Group A = 11, Group B = 21, Group C = 31. Grand Mean = 21.
        // SSB = 3 * (11-21)^2 + 3 * (21-21)^2 + 3 * (31-21)^2 = 300 + 0 + 300 = 600
        // SSW = (10-11)^2 + (12-11)^2 + (11-11)^2 + ... = (1+1+0) + (1+1+0) + (1+1+0) = 6
        // dfBetween = 3 - 1 = 2
        // dfWithin = 9 - 3 = 6
        // MSB = SSB / dfB = 600 / 2 = 300
        // MSW = SSW / dfW = 6 / 6 = 1
        // F = MSB / MSW = 300 / 1 = 300
        
        const anova = MathUtils.anovaTest(categories, values);
        assert(anova !== null, "ANOVA output exists");
        assert(anova.dfBetween === 2, `Expected dfBetween 2, got ${anova.dfBetween}`);
        assert(anova.dfWithin === 6, `Expected dfWithin 6, got ${anova.dfWithin}`);
        assertClose(anova.ssBetween, 600.0, 0.0001, "SSB");
        assertClose(anova.ssWithin, 6.0, 0.0001, "SSW");
        assertClose(anova.fStatistic, 300.0, 0.0001, "ANOVA F-Statistic");
      },
      
      "Chi-Square Association Metric": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        
        // Define simple association arrays (2x2 contingency)
        const colA = ["Male", "Male", "Female", "Female", "Female", "Male"];
        const colB = ["Yes",  "Yes",  "No",     "No",     "Yes",    "No"];
        
        const chi = MathUtils.chiSquareTest(colA, colB);
        assert(chi !== null, "Chi-Square output exists");
        assert(chi.df === 1, `Expected df 1, got ${chi.df}`);
        
        // High association contingency
        const catA = ["X", "X", "X", "X", "Y", "Y", "Y", "Y"];
        const catB = ["A", "A", "A", "A", "B", "B", "B", "B"];
        const highChi = MathUtils.chiSquareTest(catA, catB);
        // Absolute dependency. Cramers V should be 1.0
        assertClose(highChi.cramersV, 1.0, 0.0001, "Perfect categorical association Cramer's V");
      }
    },
    
    "Machine Learning Solvers": {
      "Feature Standardization": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        const X = [[1, 10], [2, 20], [3, 30]];
        const { X_scaled, means, stds } = MathUtils.standardizeFeatures(X);
        
        assertClose(means[0], 2.0, 0.0001, "Mean first column");
        assertClose(means[1], 20.0, 0.0001, "Mean second column");
        assertClose(stds[0], 0.81649658, 0.0001, "Std dev first column");
        assertClose(X_scaled[0][0], (1 - 2) / 0.81649658, 0.0001, "Standardized value");
      },
      
      "Linear Regression GD Trainer & Evaluation": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        const X = [[1], [2], [3], [4], [5]];
        const y = [2, 4, 6, 8, 10];
        
        const { X_scaled, means, stds } = MathUtils.standardizeFeatures(X);
        const { weights, intercept } = MathUtils.trainLinearRegression(X_scaled, y, 0.2, 800);
        
        assertClose(intercept, 6.0, 0.01, "Intercept close to mean");
        assertClose(weights[0], 2.8284, 0.01, "Weight corresponds to slope 2 scaled");
        
        const evalMetrics = MathUtils.evaluateLinearRegression(X_scaled, y, weights, intercept);
        assert(evalMetrics.r2 > 0.99, `Expected R2 > 0.99, got ${evalMetrics.r2}`);
        assert(evalMetrics.rmse < 0.05, `Expected RMSE < 0.05, got ${evalMetrics.rmse}`);
      },
      
      "Logistic Regression GD Trainer & Evaluation": async ({ assert, assertClose }) => {
        const { MathUtils } = await import("../src/utils/mathUtils.js");
        const X = [[1], [2], [10], [11]];
        const y = [0, 0, 1, 1];
        
        const { X_scaled, means, stds } = MathUtils.standardizeFeatures(X);
        const { weights, intercept } = MathUtils.trainLogisticRegression(X_scaled, y, 0.5, 1000);
        
        const evalMetrics = MathUtils.evaluateLogisticRegression(X_scaled, y, weights, intercept);
        assert(evalMetrics.accuracy === 1.0, `Expected 1.0 accuracy, got ${evalMetrics.accuracy}`);
        assert(evalMetrics.confusionMatrix.TP === 2, `Expected TP 2, got ${evalMetrics.confusionMatrix.TP}`);
        assert(evalMetrics.confusionMatrix.TN === 2, `Expected TN 2, got ${evalMetrics.confusionMatrix.TN}`);
      }
    }
  }
};
