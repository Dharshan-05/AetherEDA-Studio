/**
 * AetherEDA DOM Utilities
 * Common tools for dynamic UI rendering, safe string escaping, and formatting.
 */

export const DomUtils = {
  /**
   * Safe HTML Escaper to prevent XSS in data tables
   */
  escapeHtml: (str) => {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  /**
   * Fluid DOM element creator helper
   */
  create: (tag, options = {}, children = []) => {
    const el = document.createElement(tag);
    
    // Assign classes
    if (options.className) {
      el.className = options.className;
    }
    
    // Assign styles
    if (options.style && typeof options.style === "object") {
      Object.assign(el.style, options.style);
    }
    
    // Assign attributes
    if (options.attrs) {
      for (const [key, value] of Object.entries(options.attrs)) {
        if (value !== null && value !== undefined) {
          el.setAttribute(key, String(value));
        }
      }
    }
    
    // Assign text content or HTML content (safe preferred)
    if (options.text !== undefined) {
      el.textContent = options.text;
    } else if (options.html !== undefined) {
      el.innerHTML = options.html;
    }
    
    // Assign events
    if (options.events) {
      for (const [evt, fn] of Object.entries(options.events)) {
        el.addEventListener(evt, fn);
      }
    }
    
    // Nest children
    children.forEach(child => {
      if (typeof child === "string") {
        el.appendChild(document.createTextNode(child));
      } else if (child instanceof HTMLElement) {
        el.appendChild(child);
      }
    });
    
    return el;
  },

  /**
   * Empty an element completely
   */
  empty: (el) => {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
    return el;
  },

  /**
   * Formats decimal numbers to a clean, readable string
   */
  formatNum: (num, precision = 4) => {
    if (num === null || num === undefined || isNaN(num)) return "N/A";
    if (typeof num !== "number") num = Number(num);
    if (isNaN(num)) return "N/A";
    
    // If it's a whole integer, don't force unnecessary trailing decimals unless requested
    if (Number.isInteger(num)) return String(num);
    
    return num.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: precision
    });
  },

  /**
   * Formats numbers to clean percentage representations
   */
  formatPercent: (num, precision = 2) => {
    if (num === null || num === undefined || isNaN(num)) return "0.00%";
    return `${Number(num).toFixed(precision)}%`;
  },

  /**
   * Formats large currency values for dashboards
   */
  formatCurrency: (num) => {
    if (num === null || num === undefined || isNaN(num)) return "$0.00";
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(num);
  }
};
