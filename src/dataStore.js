/**
 * AetherEDA Reactive Global Data Store
 * Coordinates file parsing, column type deduction, inline edits, and publisher-subscriber events.
 */
export class DataStore {
  constructor() {
    this.rows = [];
    this.columns = [];
    this.columnTypes = {}; // colName -> 'numeric' | 'categorical'
    this.datasetName = "";
    
    // Reactive Publisher-Subscriber registration
    this.subscribers = {};
  }

  /**
   * Subscribe to specific state changes (e.g., 'data_changed')
   */
  subscribe(event, callback) {
    if (!this.subscribers[event]) {
      this.subscribers[event] = [];
    }
    this.subscribers[event].push(callback);
  }

  /**
   * Publish state notifications to all active subscribers
   */
  publish(event, data) {
    if (!this.subscribers[event]) return;
    this.subscribers[event].forEach(callback => callback(data));
  }

  getRows() {
    return this.rows;
  }

  getColumns() {
    return this.columns;
  }

  getDatasetName() {
    return this.datasetName || "No active dataset";
  }

  getColumnType(col) {
    return this.columnTypes[col] || "categorical";
  }

  getNumericColumns() {
    return this.columns.filter(col => this.getColumnType(col) === "numeric");
  }

  getCategoricalColumns() {
    return this.columns.filter(col => this.getColumnType(col) === "categorical");
  }

  /**
   * Directly set a column type override (e.g., forcing a numeric ID into a Categorical segment)
   */
  setColumnType(col, type) {
    if (this.columnTypes[col] !== type) {
      this.columnTypes[col] = type;
      this.publish("data_changed");
    }
  }

  /**
   * Coordinates PapaParse parsing of raw CSV blocks
   */
  loadDataset(csvText, name) {
    this.datasetName = name;
    
    // Call PapaParse CDN library loaded in index.html
    const parsed = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false // Let our dataStore handle strict, deterministic parsing
    });

    if (parsed.errors && parsed.errors.length > 0) {
      console.warn("PapaParse completed with warnings:", parsed.errors);
    }

    this.columns = parsed.meta.fields || [];
    
    // Append standard index identifier (__idx) for tracking original sorting rows
    this.rows = parsed.data.map((row, idx) => {
      row.__idx = idx;
      return row;
    });

    // Auto-deduce column types
    this.autoDeduceColumnTypes();

    this.publish("data_changed");
  }

  /**
   * Statistical heuristics to auto-classify numeric vs categorical types
   * Heuristics: If >85% of non-empty fields convert successfully to numbers, classify as 'numeric'
   */
  autoDeduceColumnTypes() {
    this.columnTypes = {};
    
    this.columns.forEach(col => {
      const nonNullCells = this.rows
        .map(row => row[col])
        .filter(val => val !== undefined && val !== null && String(val).trim() !== "");

      if (nonNullCells.length === 0) {
        this.columnTypes[col] = "categorical"; // Fallback default
        return;
      }

      let numericCount = 0;
      nonNullCells.forEach(cell => {
        const num = Number(cell);
        if (!isNaN(num)) {
          numericCount++;
        }
      });

      const numericRatio = numericCount / nonNullCells.length;
      
      // Strict threshold check: >85% numeric cells or is ID numeric
      if (numericRatio >= 0.85) {
        this.columnTypes[col] = "numeric";
      } else {
        this.columnTypes[col] = "categorical";
      }
    });

    // Heuristic: Auto-override specific classical flags into categories for better EDA
    // e.g. Titanic 'Survived', 'Pclass' should default to Categorical to run F-tests immediately!
    if (this.columns.includes("Survived")) {
      this.columnTypes["Survived"] = "categorical";
    }
    if (this.columns.includes("Pclass")) {
      this.columnTypes["Pclass"] = "categorical";
    }
    if (this.columns.includes("Churned")) {
      this.columnTypes["Churned"] = "categorical";
    }
  }

  /**
   * Real-time cell value updating
   * Changes values, triggers type re-deductions, and re-publishes events.
   */
  updateCell(rowIdx, col, newValue) {
    if (rowIdx < 0 || rowIdx >= this.rows.length) return;
    
    // If the new value is completely empty, store it as empty string
    const cleanValue = newValue.trim() === "" ? "" : newValue;
    
    this.rows[rowIdx][col] = cleanValue;
    
    // Auto-detect types on cell changes to preserve state boundaries
    this.autoDeduceColumnTypes();
    
    this.publish("data_changed");
  }
}
