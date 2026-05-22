// Lightweight, zero-dependency Node.js HTTP Static Server
// Designed for local serving of AetherEDA Studio on http://localhost:3000

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".csv": "text/csv",
  ".ico": "image/x-icon"
};

const server = http.createServer((req, res) => {
  // Strip query parameters
  const safeUrl = req.url.split("?")[0];
  
  // Resolve absolute path to the requested file
  let filePath = path.join(__dirname, safeUrl === "/" ? "index.html" : safeUrl);
  
  // Prevent directory traversal attacks
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end("403 Forbidden");
    return;
  }

  const extname = path.extname(filePath);
  const contentType = MIME_TYPES[extname] || "application/octet-stream";

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === "ENOENT") {
        // Return index.html for SPA-style fallback (fallback for clean URLs)
        const fallbackPath = path.join(__dirname, "index.html");
        fs.readFile(fallbackPath, (fallbackErr, fallbackContent) => {
          if (fallbackErr) {
            res.writeHead(404, { "Content-Type": "text/html" });
            res.end("<h1>404 File Not Found</h1><p>The requested path does not exist.</p>");
          } else {
            res.writeHead(200, { "Content-Type": "text/html" });
            res.end(fallbackContent, "utf-8");
          }
        });
      } else {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end(`Internal Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, {
        "Content-Type": contentType,
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate", // Strict cache-busting
        "Pragma": "no-cache",
        "Expires": "0"
      });
      res.end(content, "utf-8");
    }
  });
});

server.listen(PORT, () => {
  console.log("==========================================================");
  console.log("🌟 AetherEDA Studio Server Initialized Successfully! 🌟");
  console.log(`🔗 Interface: http://localhost:${PORT}/`);
  console.log("🛡️  All data processing runs locally in your browser.");
  console.log("==========================================================");
});
