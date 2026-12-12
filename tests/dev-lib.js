"use strict";
/* Shared helpers for the dev menu browser tests: a tiny static server over dist/ + the pages repo assets, a browser, an error collector. */
const fs = require("fs"), http = require("http"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DIST = process.env.DIST || path.join(ROOT, "dist");
const PAGES = "/workspace/last-dividend-pages";
const PPTR = process.env.PPTR || "/workspace/tools/node_modules/puppeteer-core";
const MIME = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".webm": "video/webm", ".mp4": "video/mp4" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let url = decodeURIComponent((req.url || "/").split("?")[0]); if (url === "/") url = "/index.html";
      let file = path.normalize(path.join(DIST, url));
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.normalize(path.join(PAGES, url));
      fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); res.end("no"); return; } res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" }); res.end(data); });
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, origin: "http://127.0.0.1:" + server.address().port + "/" }));
  });
}
async function launch() {
  const puppeteer = require(PPTR);
  return puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--font-render-hinting=none"] });
}
function watch(page, errors, tagFn) {
  const tag = () => (tagFn ? tagFn() : "");
  page.on("pageerror", (e) => errors.push(tag() + " pageerror " + e.message));
  page.on("console", (m) => { if (m.type() === "error") { const t = m.text(); if (!/Failed to load resource/.test(t)) errors.push(tag() + " console " + t); } });
  page.on("response", (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(tag() + " http " + r.status() + " " + r.url().replace(/^https?:\/\/[^/]+/, "")); });
}
const click = (page, sel) => page.evaluate((s) => { const n = document.querySelector(s); if (!n) return false; n.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })); return true; }, sel);
module.exports = { ROOT, DIST, sleep, serve, launch, watch, click };
