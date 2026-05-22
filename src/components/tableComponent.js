import { DomUtils } from "../utils/domUtils.js";

/**
 * AetherEDA Interactive Data Table Component
 * Coordinates pagination, sorting, filtering, and real-time inline editing.
 */
export class TableComponent {
  constructor(containerId, store) {
    this.container = document.getElementById(containerId);
    this.store = store;
    
    // Grid rendering state
    this.currentPage = 1;
    this.pageSize = 10;
    this.searchQuery = "";
    this.sortColumn = null;
    this.sortDirection = "none"; // 'asc' | 'desc' | 'none'
    
    this.setupListeners();
  }

  setupListeners() {
    // Reactive binding to store events
    this.store.subscribe("data_changed", () => {
      this.currentPage = 1; // Reset page on dataset changes
      this.render();
    });
  }

  /**
   * Performs searching, sorting, and retrieves the current page slice of rows
   */
  processRows() {
    const rawRows = this.store.getRows();
    const columns = this.store.getColumns();
    if (!rawRows || rawRows.length === 0) return { paginated: [], total: 0 };

    // 1. Search Filter
    let filtered = [...rawRows];
    if (this.searchQuery.trim() !== "") {
      const q = this.searchQuery.toLowerCase();
      filtered = filtered.filter(row => {
        return columns.some(col => {
          const val = row[col];
          return val !== undefined && val !== null && String(val).toLowerCase().includes(q);
        });
      });
    }

    // 2. Column Sorting
    if (this.sortColumn && this.sortDirection !== "none") {
      const col = this.sortColumn;
      const dir = this.sortDirection === "asc" ? 1 : -1;
      const type = this.store.getColumnType(col);

      filtered.sort((a, b) => {
        let valA = a[col];
        let valB = b[col];

        // Handle missing values (push to the bottom)
        if (valA === undefined || valA === null || valA === "") return 1;
        if (valB === undefined || valB === null || valB === "") return -1;

        if (type === "numeric") {
          return (Number(valA) - Number(valB)) * dir;
        } else {
          return String(valA).localeCompare(String(valB)) * dir;
        }
      });
    }

    // 3. Paginate
    const total = filtered.length;
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const paginated = filtered.slice(startIndex, startIndex + this.pageSize);

    return { paginated, total };
  }

  toggleSort(col) {
    if (this.sortColumn !== col) {
      this.sortColumn = col;
      this.sortDirection = "asc";
    } else {
      if (this.sortDirection === "asc") {
        this.sortDirection = "desc";
      } else if (this.sortDirection === "desc") {
        this.sortDirection = "none";
        this.sortColumn = null;
      } else {
        this.sortDirection = "asc";
      }
    }
    this.render();
  }

  render() {
    if (!this.container) return;
    DomUtils.empty(this.container);

    const columns = this.store.getColumns();
    const { paginated, total } = this.processRows();
    const maxPage = Math.ceil(total / this.pageSize) || 1;

    // Boundary check for page adjustments
    if (this.currentPage > maxPage) {
      this.currentPage = maxPage;
      this.render();
      return;
    }

    // --- Create Table Control Panel ---
    const controls = DomUtils.create("div", { className: "table-controls" });
    
    // Left: Search Field
    const searchWrapper = DomUtils.create("div", { className: "search-wrapper" });
    const searchInput = DomUtils.create("input", {
      className: "input-field table-search",
      attrs: { type: "text", placeholder: "🔍 Search rows...", value: this.searchQuery },
      events: {
        input: (e) => {
          this.searchQuery = e.target.value;
          this.currentPage = 1;
          this.renderTableBody();
        }
      }
    });
    searchWrapper.appendChild(searchInput);
    controls.appendChild(searchWrapper);

    // Right: Page Size & Records Count
    const rightControls = DomUtils.create("div", { className: "right-table-controls" });
    const sizeSelectLabel = DomUtils.create("span", { className: "text-muted text-sm", text: "Rows per page: " });
    const sizeSelect = DomUtils.create("select", {
      className: "select-field page-size-select",
      events: {
        change: (e) => {
          this.pageSize = Number(e.target.value);
          this.currentPage = 1;
          this.render();
        }
      }
    }, [
      DomUtils.create("option", { attrs: { value: 10, selected: this.pageSize === 10 ? "selected" : null }, text: "10" }),
      DomUtils.create("option", { attrs: { value: 25, selected: this.pageSize === 25 ? "selected" : null }, text: "25" }),
      DomUtils.create("option", { attrs: { value: 50, selected: this.pageSize === 50 ? "selected" : null }, text: "50" }),
      DomUtils.create("option", { attrs: { value: 100, selected: this.pageSize === 100 ? "selected" : null }, text: "100" })
    ]);
    
    const countDisplay = DomUtils.create("span", { 
      className: "record-count text-sm font-semibold", 
      text: `Showing ${total === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1} - ${Math.min(this.currentPage * this.pageSize, total)} of ${total} entries` 
    });

    rightControls.appendChild(sizeSelectLabel);
    rightControls.appendChild(sizeSelect);
    rightControls.appendChild(countDisplay);
    controls.appendChild(rightControls);
    
    this.container.appendChild(controls);

    // --- Create Physical Table ---
    if (!columns || columns.length === 0) {
      const emptyState = DomUtils.create("div", { className: "empty-state-panel" });
      emptyState.appendChild(DomUtils.create("p", { text: "No dataset loaded. Please upload a file to begin." }));
      this.container.appendChild(emptyState);
      return;
    }

    const tableWrapper = DomUtils.create("div", { className: "table-responsive glass-panel" });
    const table = DomUtils.create("table", { className: "data-table" });

    // Table Header
    const thead = DomUtils.create("thead");
    const headerRow = DomUtils.create("tr");
    
    // Row Index Header Column
    headerRow.appendChild(DomUtils.create("th", { className: "row-index-hdr", text: "#" }));
    
    columns.forEach(col => {
      const sortIndicator = this.sortColumn === col
        ? (this.sortDirection === "asc" ? " 🔼" : " 🔽")
        : " ↕";
        
      const th = DomUtils.create("th", {
        className: `sortable-hdr ${this.sortColumn === col ? "active-sort" : ""}`,
        text: col + sortIndicator,
        events: {
          click: () => this.toggleSort(col)
        }
      });
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    // Table Body Container
    const tbody = DomUtils.create("tbody", { attrs: { id: "table-body-target" } });
    table.appendChild(tbody);
    tableWrapper.appendChild(table);
    this.container.appendChild(tableWrapper);

    this.tbodyTarget = tbody;
    this.renderTableBodyContent(paginated);

    // --- Create Pagination Controls Footer ---
    const paginationFooter = DomUtils.create("div", { className: "pagination-footer" });
    
    const prevBtn = DomUtils.create("button", {
      className: "btn btn-secondary btn-sm",
      attrs: { disabled: this.currentPage === 1 ? "disabled" : null },
      text: "Previous",
      events: {
        click: () => {
          if (this.currentPage > 1) {
            this.currentPage--;
            this.render();
          }
        }
      }
    });

    const pageIndicator = DomUtils.create("span", {
      className: "page-indicator text-sm font-semibold",
      text: `Page ${this.currentPage} of ${maxPage}`
    });

    const nextBtn = DomUtils.create("button", {
      className: "btn btn-secondary btn-sm",
      attrs: { disabled: this.currentPage === maxPage ? "disabled" : null },
      text: "Next",
      events: {
        click: () => {
          if (this.currentPage < maxPage) {
            this.currentPage++;
            this.render();
          }
        }
      }
    });

    paginationFooter.appendChild(prevBtn);
    paginationFooter.appendChild(pageIndicator);
    paginationFooter.appendChild(nextBtn);
    this.container.appendChild(paginationFooter);
  }

  /**
   * Optimized rendering subset focusing strictly on table rows to speed up key typing
   */
  renderTableBody() {
    const { paginated, total } = this.processRows();
    const countDisplay = this.container.querySelector(".record-count");
    if (countDisplay) {
      countDisplay.textContent = `Showing ${total === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1} - ${Math.min(this.currentPage * this.pageSize, total)} of ${total} entries`;
    }
    
    const nextBtn = this.container.querySelector(".pagination-footer button:last-child");
    const prevBtn = this.container.querySelector(".pagination-footer button:first-child");
    const pageIndicator = this.container.querySelector(".page-indicator");
    
    const maxPage = Math.ceil(total / this.pageSize) || 1;
    if (pageIndicator) pageIndicator.textContent = `Page ${this.currentPage} of ${maxPage}`;
    if (prevBtn) {
      if (this.currentPage === 1) prevBtn.setAttribute("disabled", "disabled");
      else prevBtn.removeAttribute("disabled");
    }
    if (nextBtn) {
      if (this.currentPage === maxPage) nextBtn.setAttribute("disabled", "disabled");
      else nextBtn.removeAttribute("disabled");
    }

    this.renderTableBodyContent(paginated);
  }

  renderTableBodyContent(rows) {
    if (!this.tbodyTarget) return;
    DomUtils.empty(this.tbodyTarget);

    const columns = this.store.getColumns();

    if (rows.length === 0) {
      const tr = DomUtils.create("tr");
      const td = DomUtils.create("td", {
        attrs: { colspan: columns.length + 1 },
        className: "text-center text-muted py-4",
        text: "No rows matching search query."
      });
      tr.appendChild(td);
      this.tbodyTarget.appendChild(tr);
      return;
    }

    rows.forEach((row) => {
      const tr = DomUtils.create("tr", { className: "data-row" });
      
      // Index column (1-indexed based on original dataset row number)
      tr.appendChild(DomUtils.create("td", { className: "row-index-cell text-muted", text: String(row.__idx + 1) }));
      
      columns.forEach(col => {
        const val = row[col];
        const displayVal = val === undefined || val === null || String(val).trim() === "" ? "[Missing]" : String(val);
        const isMissing = val === undefined || val === null || String(val).trim() === "";

        const td = DomUtils.create("td", {
          className: `table-cell ${isMissing ? "missing-cell text-muted" : ""}`,
          text: displayVal,
          attrs: { 
            "data-col": col, 
            "data-row-idx": row.__idx,
            title: "Double click to edit cell"
          },
          events: {
            dblclick: (e) => this.enableInlineEditing(e.currentTarget)
          }
        });
        
        tr.appendChild(td);
      });
      
      this.tbodyTarget.appendChild(tr);
    });
  }

  /**
   * Swaps a read-only table cell into a dynamic input box for live data correction
   */
  enableInlineEditing(td) {
    if (td.classList.contains("editing")) return;
    
    const col = td.getAttribute("data-col");
    const rowIdx = Number(td.getAttribute("data-row-idx"));
    const originalValue = this.store.getRows()[rowIdx][col];
    
    td.classList.add("editing");
    DomUtils.empty(td);

    const input = DomUtils.create("input", {
      className: "inline-edit-input",
      attrs: { type: "text", value: originalValue !== undefined && originalValue !== null ? String(originalValue) : "" },
      style: { width: "100%", padding: "2px 4px", fontSize: "inherit", fontFamily: "inherit" }
    });

    const commitChange = () => {
      const newValue = input.value;
      td.classList.remove("editing");
      
      // Only trigger reactive pipeline if data actually modified
      if (newValue !== String(originalValue)) {
        this.store.updateCell(rowIdx, col, newValue);
      } else {
        // Restore previous text directly without complete re-render
        td.textContent = originalValue === undefined || originalValue === null || String(originalValue).trim() === "" 
          ? "[Missing]" 
          : String(originalValue);
        if (originalValue === undefined || originalValue === null || String(originalValue).trim() === "") {
          td.classList.add("missing-cell");
        }
      }
    };

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        commitChange();
      } else if (e.key === "Escape") {
        input.value = String(originalValue); // Cancel
        commitChange();
      }
    });

    input.addEventListener("blur", commitChange);
    td.appendChild(input);
    input.focus();
    input.select();
  }
}
