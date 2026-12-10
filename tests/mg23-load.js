/* Loads the game's src/js into a vm with DOM stubs (the same list and stubs as run-tests.js) for the MG-23 Step 1 tests. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "tests/run-tests.js"), "utf8");
const JS_NAMES = JSON.parse(src.match(/const JS_NAMES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
const styleStub = { setProperty() {}, getPropertyValue() { return ""; } };
const elStub = { style: styleStub, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; } };
const ctx = { console, setTimeout, clearTimeout, module: { exports: {} }, exports: {}, addEventListener() {}, removeEventListener() {}, requestAnimationFrame(fn) { return setTimeout(fn, 0); },
  innerWidth: 1280, innerHeight: 800, visualViewport: { height: 800, width: 1280, addEventListener() {} }, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
ctx.globalThis = ctx; ctx.window = ctx;
ctx.document = { documentElement: elStub, body: elStub, getElementById: () => elStub, querySelector: () => elStub, querySelectorAll: () => [], createElement: () => elStub, addEventListener() {} };
vm.createContext(ctx);
for (const n of JS_NAMES) vm.runInContext(fs.readFileSync(path.join(ROOT, "src/js", n), "utf8"), ctx, { filename: n });
const LD = ctx.LD; LD.HOUSE_RULES = true;
const DRIVER = fs.readFileSync(path.join(ROOT, "tests/era-driver.js"), "utf8");
const eraDrive = new Function("module", DRIVER + "; return eraDrive;")(undefined);
module.exports = { LD, ctx, eraDrive, ROOT };
