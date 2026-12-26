// Only serve the demo and its static dependencies, never a project directory listing.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const prefix = "/tests/catalog-preview/";
const files = new Set([
  "/css/style.css",
  "/css/admin.css",
  "/tests/catalog-lab/model.mjs",
  "/tests/catalog-lab/icon.svg",
  ...[
    "index.html",
    "preview.css",
    "preview.mjs",
    "icons.svg",
    "catalog.png",
    "inter-latin-wght-normal.woff2",
    "space-grotesk-latin-wght-normal.woff2",
  ].map((name) => prefix + name),
]);
const types = {
  png: "image/png",
  html: "text/html",
  css: "text/css",
  mjs: "text/javascript",
  svg: "image/svg+xml",
  woff2: "font/woff2",
};
http
  .createServer((req, res) => {
    const url = req.url.split("?")[0];
    if (url === "/" || url === prefix)
      return res.writeHead(302, { location: prefix + "index.html" }).end();
    if (!files.has(url) || !["GET", "HEAD"].includes(req.method))
      return res.writeHead(404).end();
    fs.readFile(path.join(__dirname, "../..", url), (err, bytes) => {
      if (err) return res.writeHead(404).end();
      res
        .writeHead(200, {
          "Content-Type": types[url.split(".").at(-1)],
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
        })
        .end(bytes);
    });
  })
  .listen(4178, "127.0.0.1", () =>
    console.log("Catalog preview: http://127.0.0.1:4178/"),
  );
