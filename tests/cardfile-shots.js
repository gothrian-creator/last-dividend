#!/usr/bin/env node
"use strict";
/* The Card File (MG-14 phases 1–2) screenshot tour + touch checks. SHOT_DIR, VPS=360x800,412x915,800x1280,1280x800 */
const fs = require("fs"), http = require("http"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DIST = path.join(ROOT, "dist");
const OUT = process.env.SHOT_DIR || "/workspace/lw/deck-p2/sh";
const puppeteer = require(process.env.PPTR || "/workspace/tools/node_modules/puppeteer-core");
const MIME = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".mp4": "video/mp4", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent((req.url || "/").split("?")[0]); if (url === "/") url = "/index.html";
    const file = path.normalize(path.join(DIST, url));
    fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" }); res.end(data); });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console " + m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push("http " + r.status() + " " + r.url()); });
  fs.mkdirSync(OUT, { recursive: true });
  const shot = async (vp, name) => { const f = path.join(OUT, vp + "-" + name + ".png"); await page.screenshot({ path: f }); console.log("shot", f); };
  const click = (sel) => page.evaluate((s) => { const n = document.querySelector(s); if (!n) return false; n.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })); return true; }, sel);
  const must = async (vp, sel) => { if (!(await click(sel))) errors.push(vp + " missing " + sel); await sleep(350); };
  const ready = () => page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; })))).then(() => sleep(250));
  const hidePenny = () => page.evaluate(() => { const p = document.getElementById("penny"); if (p) p.hidden = true; });
  /* No page overflow, nothing in the screen wider than the viewport, every visible control >= 44px. */
  const audit = async (vp, label, scope) => {
    const r = await page.evaluate((scope) => {
      const out = { over: [], small: [] }, W = window.innerWidth, H = window.innerHeight;
      if (document.documentElement.scrollWidth > W + 1) out.over.push("doc width " + document.documentElement.scrollWidth);
      if (document.documentElement.scrollHeight > H + 1) out.over.push("doc height " + document.documentElement.scrollHeight);
      const root = document.querySelector(scope);
      root.querySelectorAll(".cf-head, .cf-deck, .cf-coll, .cf-sheet, .cf-chips, .cf-execs, .cf-upsheet, .cf-side").forEach((n) => { const b = n.getBoundingClientRect(); if (b.width && (b.left < -1 || b.right > W + 1)) out.over.push((n.className + " x " + Math.round(b.left) + ".." + Math.round(b.right))); if (b.height && b.bottom > H + 1) out.over.push(n.className + " bottom " + Math.round(b.bottom)); });
      root.querySelectorAll("button:not([disabled])").forEach((n) => {
        const b = n.getBoundingClientRect(); if (!b.width || !b.height) return;
        const cs = getComputedStyle(n); if (cs.visibility === "hidden" || cs.display === "none") return;
        /* scrolled-off chips/cards are reachable by scroll; size still matters */
        if (b.width < 44 || b.height < 44) out.small.push((n.id || n.className.split(" ").slice(0, 2).join(".")) + " " + Math.round(b.width) + "x" + Math.round(b.height));
      });
      root.querySelectorAll(".cf-sheet .dc-txt, .cf-title small, .cf-up-cost span, .cf-up-perk").forEach((n) => { if (n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).textOverflow !== "ellipsis") out.over.push("text " + n.className); });
      return out;
    }, scope);
    if (r.over.length) errors.push(vp + " " + label + " overflow: " + r.over.join("; "));
    if (r.small.length) errors.push(vp + " " + label + " small targets: " + [...new Set(r.small)].slice(0, 8).join(", "));
  };
  const META = { penny: { offered: true, done: true, tipsOff: true, tips: {} }, audioOff: true, seenTutorial: true, dividends: 240, finished: 3, wins: 1,
    owned: ["exec:julian"], equipped: [], cosmetics: {}, xp: { mara: 300, julian: 80 }, grades: { talking: 2 }, cardDups: { injunction: 2 }, lifetime: { dividends: 420, runs: 3, wins: 1, quarters: 21 }, history: [],
    cardSeen: { injunction: 1, darkmoney: 1, oped: 1, longterm: 1, carveout: 1 } };
  for (const [vw, vh] of (process.env.VPS || "360x800,412x915,800x1280,1280x800").split(",").map((s) => s.split("x").map(Number))) {
    const vp = vw + "x" + vh;
    await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, hasTouch: true, isMobile: vw < 900 });
    await page.goto(origin, { waitUntil: "networkidle0" });
    await page.evaluate((m) => { localStorage.clear(); localStorage.setItem("lastDividend.audio", "off"); localStorage.setItem("lastDividend.v1", JSON.stringify(m)); }, META);
    await page.reload({ waitUntil: "networkidle0" }); await ready(); await sleep(400);
    /* Lounge: the Card File tag is live, not "soon" */
    await must(vp, "#btn-boardroom"); await page.waitForSelector("#screen-boardroom.on .lg-rack"); await sleep(900); await hidePenny();
    await must(vp, '[data-lt="rolodex"]'); await hidePenny();
    if (!(await page.$("[data-cardfile]"))) errors.push(vp + " lounge has no Open the Card File");
    await shot(vp, "01-lounge-cardfile-tag");
    /* Gate: the Deck chip */
    await must(vp, "#btn-br-play"); await page.waitForSelector("#screen-exec.on"); await sleep(900); await hidePenny();
    await page.evaluate(() => { const b = document.getElementById("btn-deck"); if (b) b.scrollIntoView({ block: "center" }); });
    const chip = await page.evaluate(() => { const b = document.getElementById("btn-deck"); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.textContent, w: r.width, h: r.height, vis: r.bottom <= innerHeight && r.top >= 0 }; });
    if (!chip) errors.push(vp + " no Deck chip at the gate"); else { if (!/Deck 10\/10 \+1/.test(chip.t)) errors.push(vp + " chip text " + chip.t); if (chip.h < 44 || chip.w < 44) errors.push(vp + " deck chip small " + Math.round(chip.w) + "x" + Math.round(chip.h)); if (!chip.vis) errors.push(vp + " deck chip off screen"); }
    await page.evaluate(() => { const b = document.getElementById("btn-deck"); if (b) b.classList.add("ld-shot"); });
    await shot(vp, "02-gate-deck-chip");
    await must(vp, "#btn-deck"); await page.waitForSelector("#screen-cardfile.on .cf-grid"); await ready(); await sleep(300);
    await shot(vp, "03-cardfile"); await audit(vp, "cardfile", "#screen-cardfile");
    /* Seen-not-owned: buy */
    await must(vp, '[data-cf="injunction"]'); await ready();
    await shot(vp, "04-sheet-buy"); await audit(vp, "sheet", "#screen-cardfile");
    await must(vp, '[data-cf-buy="injunction"]');
    const own = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return [m.dividends, m.cards && m.cards.injunction]; });
    if (own[0] !== 150 || own[1] !== 1) errors.push(vp + " buy did not save " + JSON.stringify(own));
    await must(vp, '[data-cf-add="injunction"]');
    let deck = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return (m.decks && m.decks.mara) || []; });
    if (deck.indexOf("injunction") === -1) errors.push(vp + " add did not save " + JSON.stringify(deck));
    await shot(vp, "05-sheet-added");
    /* MG-14 phase 2: upgrade it from the card sheet (80 ◈ + 1 of the 2 duplicates) */
    await must(vp, '[data-cf-up="injunction"]'); await ready();
    const upT = await page.evaluate(() => { const s = document.querySelector(".cf-upsheet"); return s ? s.textContent : ""; });
    if (!/Upgrade · Injunction/i.test(upT) || !/80\s*◈ Dividends/.test(upT) || !/1 duplicate \(you have 2\)/.test(upT) || !/★3 adds/.test(upT)) errors.push(vp + " upgrade sheet text " + upT.slice(0, 200));
    await shot(vp, "05b-upgrade-sheet"); await audit(vp, "upsheet", "#screen-cardfile");
    await must(vp, '[data-cf-upgo="injunction"]'); await ready();
    const gm = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return [m.dividends, m.grades && m.grades.injunction, m.cardDups && m.cardDups.injunction]; });
    if (gm[0] !== 70 || gm[1] !== 2 || gm[2] !== 1) errors.push(vp + " upgrade did not save " + JSON.stringify(gm));
    await shot(vp, "05c-upgraded-to-3"); await audit(vp, "upsheet3", "#screen-cardfile");
    await must(vp, "[data-cf-upx]"); await shot(vp, "05d-sheet-graded");
    await must(vp, "[data-cf-close]");
    /* Owned common: add, then tap it in the strip and remove */
    await must(vp, '[data-cf="externalize"]'); await must(vp, '[data-cf-add="externalize"]'); await must(vp, "[data-cf-close]");
    await shot(vp, "06-deck-edited"); await audit(vp, "edited", "#screen-cardfile");
    const ix = await page.evaluate(() => { const b = [...document.querySelectorAll("[data-cf-slot]")].find((n) => /Externalize/.test(n.getAttribute("aria-label"))); return b ? b.getAttribute("data-cf-slot") : null; });
    if (ix == null) errors.push(vp + " externalize not in strip");
    else { await must(vp, '[data-cf-slot="' + ix + '"]'); await shot(vp, "07-sheet-remove"); await must(vp, '[data-cf-rem="externalize"]'); }
    deck = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return (m.decks && m.decks.mara) || []; });
    if (deck.indexOf("externalize") !== -1) errors.push(vp + " remove did not save");
    /* Locked fixer card */
    await must(vp, "[data-cf-lock]"); await shot(vp, "08-sheet-locked"); await must(vp, "[data-cf-close]");
    /* Filter + sort */
    await must(vp, '[data-cf-filt="buy"]'); await must(vp, "#btn-cf-sort"); await shot(vp, "09-filter-tobuy"); await must(vp, '[data-cf-filt="all"]');
    /* Back to the gate shows the edited chip, then start a run with the deck */
    await must(vp, "#btn-cf-back"); await page.waitForSelector("#screen-exec.on");
    const t2 = await page.evaluate(() => (document.getElementById("btn-deck") || {}).textContent || "");
    if (!/·/.test(t2)) errors.push(vp + " chip not marked edited: " + t2);
    await must(vp, "#btn-deck"); await must(vp, "#btn-cf-reset");
    deck = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return m.decks && m.decks.mara; });
    if (deck) errors.push(vp + " reset left a saved deck");
    if (vp === "412x915") {
      /* End to end: the edited deck is the run's starting deck */
      await must(vp, '[data-cf="externalize"]'); await must(vp, '[data-cf-add="externalize"]'); await must(vp, "[data-cf-close]");
      await must(vp, "#btn-cf-back"); await page.waitForSelector("#screen-exec.on"); await must(vp, "#btn-start"); await sleep(6000);
      const run = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return m.midRun && m.midRun.fy && m.midRun.fy.deck.map((c) => c.id); });
      const gr = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return m.midRun && m.midRun.fy && m.midRun.fy.deck.filter((c) => c.id === "talking").map((c) => c.gr); });
      if (!run || run.length !== 11 || run.indexOf("externalize") === -1 || run.filter((x) => x === "talking").length !== 3) errors.push(vp + " run did not start with the edited deck (+1 Lv3) " + JSON.stringify(run));
      else console.log("run deck", run.join(","));
      if (!gr || !gr.every((g) => g === 2)) errors.push(vp + " run Talking Points not ★2 " + JSON.stringify(gr)); else console.log("talking grades", gr.join(","));
    }
  }
  await browser.close(); server.close();
  if (errors.length) { console.log("ERRORS\n" + errors.join("\n")); process.exit(1); }
  console.log("cardfile-shots OK");
})();
