import { DomUtils } from "../utils/domUtils.js";
import { MathUtils } from "../utils/mathUtils.js";

/**
 * AetherEDA HTML5 Canvas Correlation Heatmap Component
 * Computes pairwise Pearson correlation coefficients and draws an interactive grid.
 */
export class HeatmapComponent {
  constructor(containerId, store) {
    this.container = document.getElementById(containerId);
    this.store = store;

    // Hover tooltip overlay element
    this.tooltip = null;
    this.hoveredCell = null; // { colX, colY, idxX, idxY, r }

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

    const numericCols = this.store.getNumericColumns();
    
    if (numericCols.length === 0) {
      const empty = DomUtils.create("div", { 
        className: "empty-state-panel", 
        text: "No numeric variables available in dataset to construct a Correlation Heatmap." 
      });
      this.container.appendChild(empty);
      return;
    }

    // Header explanation
    const intro = DomUtils.create("div", { className: "section-intro mb-4" }, [
      DomUtils.create("h3", { text: "Pearson Correlation Coefficient Matrix" }),
      DomUtils.create("p", { className: "text-muted text-sm", text: "Hover over the grid cells to analyze covariance and linear dependencies between numeric variables." })
    ]);
    this.container.appendChild(intro);

    // Grid container
    const layout = DomUtils.create("div", { className: "heatmap-layout glass-panel", style: { position: "relative", padding: "24px" } });
    
    // Canvas Node
    const canvasContainer = DomUtils.create("div", { className: "heatmap-canvas-container", style: { position: "relative", width: "100%", overflowX: "auto" } });
    const canvas = DomUtils.create("canvas", { attrs: { id: "aether-heatmap-canvas" } });
    canvasContainer.appendChild(canvas);
    layout.appendChild(canvasContainer);

    // Heatmap Color Legend
    const legend = this.createLegend();
    layout.appendChild(legend);

    this.container.appendChild(layout);

    // Create Tooltip Overlay
    this.tooltip = DomUtils.create("div", {
      className: "heatmap-tooltip",
      style: {
        position: "absolute",
        display: "none",
        backgroundColor: "rgba(15, 23, 42, 0.95)",
        color: "#F8FAFC",
        border: "1px solid rgba(139, 92, 246, 0.4)",
        padding: "8px 12px",
        borderRadius: "8px",
        fontSize: "12px",
        pointerEvents: "none",
        zIndex: "1000",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.4)",
        fontFamily: "'Inter', sans-serif"
      }
    });
    layout.appendChild(this.tooltip);

    // Compile Correlation Matrix Data
    const matrix = this.computeCorrelationMatrix(numericCols);

    // Render Canvas Drawing
    this.drawHeatmap(canvas, numericCols, matrix);
  }

  computeCorrelationMatrix(columns) {
    const rows = this.store.getRows();
    const matrix = {};

    columns.forEach(colX => {
      matrix[colX] = {};
      columns.forEach(colY => {
        // Extract paired numeric coordinates
        const xVals = [];
        const yVals = [];
        
        rows.forEach(row => {
          const x = Number(row[colX]);
          const y = Number(row[colY]);
          if (!isNaN(x) && !isNaN(y) && row[colX] !== "" && row[colY] !== "") {
            xVals.push(x);
            yVals.push(y);
          }
        });

        // Compute coefficient
        matrix[colX][colY] = MathUtils.pearsonCorrelation(xVals, yVals);
      });
    });

    return matrix;
  }

  drawHeatmap(canvas, columns, matrix) {
    const n = columns.length;
    const isDark = document.body.classList.contains("light-theme") === false;

    // Define size boundaries
    const paddingLeft = 140;   // Space for Y-axis labels
    const paddingTop = 140;    // Space for X-axis labels
    const paddingRight = 20;
    const paddingBottom = 20;
    const cellSize = 60;       // Cell grid height/width in px
    
    const width = paddingLeft + n * cellSize + paddingRight;
    const height = paddingTop + n * cellSize + paddingBottom;

    // Adjust high-DPI retina display resolution scale
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    // Clear background
    ctx.fillStyle = isDark ? "#0F172A" : "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    // Core Drawing
    for (let i = 0; i < n; i++) {
      const colX = columns[i];
      for (let j = 0; j < n; j++) {
        const colY = columns[j];
        const r = matrix[colX][colY];

        // Draw Cell Box
        const x = paddingLeft + i * cellSize;
        const y = paddingTop + j * cellSize;

        // Map correlation value (-1 to 1) to colors (Blue to Gray to Red)
        ctx.fillStyle = this.getCorrelationColor(r, isDark);
        ctx.fillRect(x, y, cellSize, cellSize);

        // Draw cell border
        ctx.strokeStyle = isDark ? "#1E293B" : "#E2E8F0";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cellSize, cellSize);

        // Draw numerical correlation labels
        ctx.fillStyle = this.getCorrelationTextColor(r, isDark);
        ctx.font = "bold 11px 'Inter', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const sign = r >= 0 ? "+" : "";
        ctx.fillText(`${sign}${r.toFixed(2)}`, x + cellSize / 2, y + cellSize / 2);
      }
    }

    // Draw Column Headers along X (top)
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isDark ? "#E2E8F0" : "#334155";
    ctx.font = "bold 11px 'Inter', sans-serif";

    for (let i = 0; i < n; i++) {
      const col = columns[i];
      const x = paddingLeft + i * cellSize + cellSize / 2;
      const y = paddingTop - 10;
      
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 4); // Rotate 45 deg for text fit
      ctx.fillText(col.length > 15 ? col.slice(0, 13) + ".." : col, 0, 0);
      ctx.restore();
    }

    // Draw Row Headers along Y (left)
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isDark ? "#E2E8F0" : "#334155";
    ctx.font = "bold 11px 'Inter', sans-serif";

    for (let j = 0; j < n; j++) {
      const col = columns[j];
      const x = paddingLeft - 10;
      const y = paddingTop + j * cellSize + cellSize / 2;
      ctx.fillText(col.length > 18 ? col.slice(0, 16) + ".." : col, x, y);
    }

    // Handle interactive hovers
    canvas.addEventListener("mousemove", (e) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Check if mouse is inside the grid boundary
      if (mouseX >= paddingLeft && mouseX < width - paddingRight &&
          mouseY >= paddingTop && mouseY < height - paddingBottom) {
        
        const i = Math.floor((mouseX - paddingLeft) / cellSize);
        const j = Math.floor((mouseY - paddingTop) / cellSize);
        
        if (i >= 0 && i < n && j >= 0 && j < n) {
          const colX = columns[i];
          const colY = columns[j];
          const r = matrix[colX][colY];

          this.hoveredCell = { colX, colY, idxX: i, idxY: j, r };
          this.showTooltip(e, colX, colY, r);
          canvas.style.cursor = "pointer";
          return;
        }
      }

      this.hoveredCell = null;
      this.hideTooltip();
      canvas.style.cursor = "default";
    });

    canvas.addEventListener("mouseleave", () => {
      this.hoveredCell = null;
      this.hideTooltip();
      canvas.style.cursor = "default";
    });
  }

  getCorrelationColor(r, isDark) {
    // Red-Blue HSL Interpolation
    // Positive correlation (r > 0) -> Red HSL(0, S, L)
    // Negative correlation (r < 0) -> Blue HSL(220, S, L)
    const abs = Math.abs(r);
    
    if (r >= 0) {
      // White/Gray to Red
      const l = isDark 
        ? 20 + (1 - abs) * 20  // Range 20% to 40%
        : 95 - abs * 45;       // Range 95% to 50%
      const s = abs * 90;
      return `hsl(0, ${s}%, ${l}%)`;
    } else {
      // White/Gray to Blue
      const l = isDark 
        ? 20 + (1 - abs) * 20
        : 95 - abs * 45;
      const s = abs * 90;
      return `hsl(230, ${s}%, ${l}%)`;
    }
  }

  getCorrelationTextColor(r, isDark) {
    const abs = Math.abs(r);
    if (abs > 0.45) {
      return "#FFFFFF"; // High contrast text on saturated background
    }
    return isDark ? "#CBD5E1" : "#1E293B";
  }

  showTooltip(event, colX, colY, r) {
    if (!this.tooltip) return;
    
    let strength = "No linear correlation";
    const abs = Math.abs(r);
    
    if (abs > 0.8) strength = "Very strong";
    else if (abs > 0.6) strength = "Strong";
    else if (abs > 0.4) strength = "Moderate";
    else if (abs > 0.2) strength = "Weak";

    const dir = r >= 0 ? "positive" : "negative";
    const phrase = abs <= 0.2 ? strength : `${strength} ${dir}`;

    this.tooltip.style.display = "block";
    this.tooltip.innerHTML = `
      <div style="font-weight: bold; font-family: 'Outfit'; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 4px; margin-bottom: 4px;">Pearson Interaction</div>
      <div><strong>X:</strong> ${colX}</div>
      <div><strong>Y:</strong> ${colY}</div>
      <div style="margin-top: 4px; font-size: 13px;"><strong>r = ${r.toFixed(4)}</strong></div>
      <div style="color: #A78BFA; font-style: italic; font-size: 11px; margin-top: 2px;">${phrase} correlation</div>
    `;

    // Retrieve container offset to position relative to absolute layout container
    const layoutRect = this.container.querySelector(".heatmap-layout").getBoundingClientRect();
    const x = event.clientX - layoutRect.left + 15;
    const y = event.clientY - layoutRect.top + 15;

    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${y}px`;
  }

  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.style.display = "none";
    }
  }

  createLegend() {
    const isDark = document.body.classList.contains("light-theme") === false;
    const textColor = isDark ? "#94A3B8" : "#475569";
    
    const legendContainer = DomUtils.create("div", { 
      className: "heatmap-legend mt-4", 
      style: { display: "flex", flexDirection: "column", alignItems: "center", width: "100%" } 
    });

    const labelsRow = DomUtils.create("div", { 
      style: { display: "flex", justifyContent: "space-between", width: "300px", marginBottom: "4px" } 
    }, [
      DomUtils.create("span", { className: "text-xs font-semibold", style: { color: textColor }, text: "-1.0 (Inverse)" }),
      DomUtils.create("span", { className: "text-xs font-semibold", style: { color: textColor }, text: "0.0 (Neutral)" }),
      DomUtils.create("span", { className: "text-xs font-semibold", style: { color: textColor }, text: "+1.0 (Direct)" })
    ]);

    const bar = DomUtils.create("div", {
      style: {
        width: "300px",
        height: "12px",
        borderRadius: "6px",
        // Linear HSL gradient bar representation
        background: isDark
          ? "linear-gradient(to right, hsl(230, 90%, 25%), hsl(230, 0%, 20%), hsl(0, 90%, 25%))"
          : "linear-gradient(to right, hsl(230, 90%, 55%), hsl(230, 0%, 90%), hsl(0, 90%, 55%))",
        boxShadow: "inset 0 1px 3px rgba(0,0,0,0.2)"
      }
    });

    legendContainer.appendChild(labelsRow);
    legendContainer.appendChild(bar);

    return legendContainer;
  }
}
