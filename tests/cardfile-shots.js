#!/usr/bin/env node
"use strict";
/* The Card File book (MG-14) screenshot tour + touch checks. SHOT_DIR, VPS=360x800,412x915,800x1280,800x1150,1280x800 */
const fs = require("fs"), http = require("http"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DIST = path.join(ROOT, "dist");
const OUT = process.env.SHOT_DIR || "/workspace/lw/deck-book/sh";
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
      root.querySelectorAll(".cfb-top, .cfb-book, .cfb-paper, .cfb-tabs, .cfb-tab, .cfb-drawer, .cfb-bars, .cfb-dside, .cfb-cell, .cf-sheet, .cf-upsheet, .cfb-arr:not([disabled])").forEach((n) => { const b = n.getBoundingClientRect(); if (b.width && (b.left < -1 || b.right > W + 1)) out.over.push((n.className + " x " + Math.round(b.left) + ".." + Math.round(b.right))); if (b.height && b.bottom > H + 1) out.over.push(n.className + " bottom " + Math.round(b.bottom)); });
      root.querySelectorAll("button:not([disabled])").forEach((n) => {
        const b = n.getBoundingClientRect(); if (!b.width || !b.height) return;
        const cs = getComputedStyle(n); if (cs.visibility === "hidden" || cs.display === "none") return;
        /* scrolled-off chips/cards are reachable by scroll; size still matters */
        if (b.width < 44 || b.height < 44) out.small.push((n.id || n.className.split(" ").slice(0, 2).join(".")) + " " + Math.round(b.width) + "x" + Math.round(b.height));
      });
      root.querySelectorAll(".cf-sheet .dc-txt, .cf-up-cost span, .cf-up-perk, .cfb-pgno, .cfb-dt, .cfb-tools").forEach((n) => { if (n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).textOverflow !== "ellipsis") out.over.push("text " + n.className); });
      return out;
    }, scope);
    if (r.over.length) errors.push(vp + " " + label + " overflow: " + r.over.join("; "));
    if (r.small.length) errors.push(vp + " " + label + " small targets: " + [...new Set(r.small)].slice(0, 8).join(", "));
  };

  /* Cost diamonds hang off the card corner; they must stay fully on the page (no "$10M" clip). */
  const badgeClip = async (vp, label) => {
    const clipped = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll(".cfb-cell .dc-cost, .cfb-cell .dc-cost em").forEach((n) => {
        const r = n.getBoundingClientRect();
        if (!r.width) return;
        let p = n.parentElement;
        while (p && p !== document.body) {
          const cs = getComputedStyle(p), pr = p.getBoundingClientRect();
          const clipX = cs.overflowX !== "visible", clipY = cs.overflowY !== "visible";
          if (clipX && (r.left < pr.left - 0.75 || r.right > pr.right + 0.75)) out.push((n.textContent || n.className) + " x in " + (p.className || p.id).toString().split(" ")[0] + " " + Math.round(r.left) + ".." + Math.round(r.right) + " vs " + Math.round(pr.left) + ".." + Math.round(pr.right));
          if (clipY && (r.top < pr.top - 0.75 || r.bottom > pr.bottom + 0.75)) out.push((n.textContent || n.className) + " y in " + (p.className || p.id).toString().split(" ")[0]);
          p = p.parentElement;
        }
        if (r.left < -0.75 || r.right > innerWidth + 0.75 || r.top < -0.75) out.push((n.textContent || "") + " off viewport " + Math.round(r.left) + "," + Math.round(r.top));
      });
      return [...new Set(out)];
    });
    if (clipped.length) errors.push(vp + " " + label + " badge clip: " + clipped.slice(0, 6).join("; "));
  };

  const META = { penny: { offered: true, done: true, tipsOff: true, tips: {} }, audioOff: true, seenTutorial: true, dividends: 240, finished: 3, wins: 1,
    owned: ["exec:mara","exec:reid","exec:imani","exec:julian","exec:soren","exec:cassius"], equipped: [], cosmetics: {}, xp: { mara: 300, julian: 80 }, grades: { talking: 2 }, cardDups: { injunction: 2 }, lifetime: { dividends: 420, runs: 3, wins: 1, quarters: 21 }, history: [],
    cardSeen: { injunction: 1, darkmoney: 1, oped: 1, longterm: 1, carveout: 1 } };
  for (const [vw, vh] of (process.env.VPS || "360x800,412x915,800x1280,800x1150,1280x800").split(",").map((s) => s.split("x").map(Number))) {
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
    await must(vp, "#btn-deck"); await page.waitForSelector("#screen-cardfile.on .cfb-book"); await ready(); await sleep(300);
    const pgText = () => page.evaluate(() => (document.querySelector(".cfb-pgno") || {}).textContent || "");
    const phone = vw <= 500, want = phone ? 4 : 8;
    const cells = await page.evaluate(() => document.querySelectorAll(".cfb-cell").length);
    if (cells !== want) errors.push(vp + " first page has " + cells + " cards, want " + want);
    if (phone) {
      const open = await page.evaluate(() => document.querySelector(".cfb.dr-open"));
      if (open) errors.push(vp + " phone drawer should start collapsed");
      const wrap = await page.evaluate(() => { const t = document.querySelector(".cfb-tools"); if (!t) return "no tools"; const r = t.getBoundingClientRect(), kids = [...t.children].filter((n) => getComputedStyle(n).display !== "none" && n.offsetParent !== null); const overflow = t.scrollWidth > t.clientWidth + 1 || r.bottom - r.top > 52; return overflow ? ("wrap " + Math.round(t.scrollWidth) + "x" + Math.round(r.height) + " vis " + kids.map((n) => n.className).join(",")) : ""; });
      if (wrap) errors.push(vp + " filters not one row: " + wrap);
    }
    if (!/Page 1 \/ \d+/.test(await pgText())) errors.push(vp + " page number " + (await pgText()));
    await shot(vp, "03-book"); await audit(vp, "book", "#screen-cardfile"); await badgeClip(vp, "book");

    if (phone) {
      const names = { mara: "Mara", reid: "Reid", imani: "Imani", julian: "Julian", soren: "Soren", cassius: "Cassius" };
      for (const id of Object.keys(names)) {
        if (!(await page.$('[data-cf-exec="' + id + '"]'))) { errors.push(vp + " missing exec tab " + id); continue; }
        await must(vp, '[data-cf-exec="' + id + '"]'); await sleep(200);
        if (await page.$(".cfb.dr-open")) { await must(vp, "#btn-cf-drawer"); await sleep(150); }
        const info = await page.evaluate((want) => {
          const dt = document.querySelector(".cfb-dt"), who = document.querySelector(".cfb-who");
          const done = document.getElementById("btn-cf-done"), dh = document.querySelector(".cfb-dh");
          if (!dt || !who || !done || !dh) return { err: "missing bar" };
          const t = (dh.innerText || "").replace(/\s+/g, " ").trim();
          const wr = who.getBoundingClientRect(), dr = done.getBoundingClientRect();
          return {
            text: t, who: (who.textContent || "").trim(),
            ellipsis: dt.scrollWidth > dt.clientWidth + 1,
            whoW: Math.round(wr.width), whoH: Math.round(wr.height),
            doneW: Math.round(dr.width), doneH: Math.round(dr.height),
            doneVis: dr.top >= 0 && dr.bottom <= innerHeight + 1 && dr.left >= 0 && dr.right <= innerWidth + 1
          };
        }, names[id]);
        if (info.err) errors.push(vp + " " + id + " " + info.err);
        else {
          if (!new RegExp(names[id], "i").test(info.who) || !new RegExp(names[id], "i").test(info.text)) errors.push(vp + " " + id + " name missing in bar: " + JSON.stringify(info));
          if (!/10\/10/.test(info.text) || !/BS/.test(info.text)) errors.push(vp + " " + id + " count/BS missing: " + info.text);
          if (info.ellipsis) errors.push(vp + " " + id + " name ellipsized: " + info.text);
          if (info.doneH < 44 || info.doneW < 44 || !info.doneVis) errors.push(vp + " " + id + " Done not a 44px target " + JSON.stringify(info));
        }
        await shot(vp, "03b-bar-" + id);
      }
      await must(vp, '[data-cf-exec="mara"]'); await sleep(200);
    }

    /* index tab → the Lawyer family; Injunction is seen but not owned: greyed, padlock, Buy */
    await must(vp, '[data-cf-tab="Lawyer"]'); await sleep(450); await ready();
    for (let k = 0; k < 8 && !(await page.$('[data-cf-pick="injunction"]')); k++) { await must(vp, ".cfb-arr.next"); await sleep(200); }
    const lk = await page.evaluate(() => { const c = document.querySelector('[data-cf-pick="injunction"]'); return c ? (c.querySelector(".cfb-lock b") || {}).textContent : null; });
    if (!lk || !/^Buy \d+/.test(lk)) errors.push(vp + " injunction not shown locked with Buy: " + lk);
    if (!(await page.$(".cfb-cell.k-unseen .cfb-cback img"))) errors.push(vp + " no unseen card backs on the Lawyer page");
    await shot(vp, "04-tab-lawyer-locked"); await audit(vp, "lawyer", "#screen-cardfile");
    await must(vp, '[data-cf-pick="injunction"]'); await ready();
    await shot(vp, "05-sheet-buy"); await audit(vp, "sheet", "#screen-cardfile");
    await must(vp, '[data-cf-buy="injunction"]');
    const own = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return [m.dividends, m.cards && m.cards.injunction]; });
    if (own[0] !== 150 || own[1] !== 1) errors.push(vp + " buy did not save " + JSON.stringify(own));
    await must(vp, '[data-cf-add="injunction"]');
    let deck = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return (m.decks && m.decks.mara) || []; });
    if (deck.indexOf("injunction") === -1) errors.push(vp + " add did not save " + JSON.stringify(deck));
    /* upgrade from the card sheet (80 ◈ + 1 of the 2 duplicates) */
    await must(vp, '[data-cf-up="injunction"]'); await ready();
    const upT = await page.evaluate(() => { const s = document.querySelector(".cf-upsheet"); return s ? s.textContent : ""; });
    if (!/Upgrade · Injunction/i.test(upT) || !/80\s*◈ Dividends/.test(upT) || !/1 duplicate \(you have 2\)/.test(upT) || !/★3 adds/.test(upT)) errors.push(vp + " upgrade sheet text " + upT.slice(0, 200));
    await shot(vp, "06-upgrade-sheet"); await audit(vp, "upsheet", "#screen-cardfile");
    await must(vp, '[data-cf-upgo="injunction"]'); await ready();
    const gm = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return [m.dividends, m.grades && m.grades.injunction, m.cardDups && m.cardDups.injunction]; });
    if (gm[0] !== 70 || gm[1] !== 2 || gm[2] !== 1) errors.push(vp + " upgrade did not save " + JSON.stringify(gm));
    await must(vp, "[data-cf-upx]"); await must(vp, "[data-cf-close]");
    /* tap a card in the book to add it: find Externalize by flipping with the edge arrow */
    await must(vp, '[data-cf-tab="Shared"]'); await sleep(400);
    for (let k = 0; k < 12 && !(await page.$('[data-cf-pick="externalize"]')); k++) await must(vp, ".cfb-arr.next");
    await sleep(400);
    await must(vp, '[data-cf-pick="externalize"]'); await sleep(250);
    deck = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return (m.decks && m.decks.mara) || []; });
    if (deck.indexOf("externalize") === -1) errors.push(vp + " tap-to-add did not save " + JSON.stringify(deck));
    if (phone) { await shot(vp, "07-tap-added-collapsed"); await must(vp, "#btn-cf-drawer"); await sleep(200); }
    if (!(await page.$('[data-cf-bar="externalize"]'))) errors.push(vp + " no Externalize bar in the drawer");
    await shot(vp, "07-tap-added"); await audit(vp, "added", "#screen-cardfile");
    /* tap its deck bar to take it out */
    await must(vp, '[data-cf-bar="externalize"]');
    deck = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return (m.decks && m.decks.mara) || []; });
    if (deck.indexOf("externalize") !== -1) errors.push(vp + " bar tap did not remove");
    /* locked fixer bar opens its sheet */
    await must(vp, "[data-cf-lock]"); await shot(vp, "08-sheet-locked"); await must(vp, "[data-cf-close]");
    /* swipe left = next page, with the page-turn caught mid-swing */
    const p0 = await pgText();
    await page.evaluate(() => { const el = document.getElementById("cfb-pages"), r = el.getBoundingClientRect(), y = r.top + r.height / 2, f = (t, x) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerType: "touch", isPrimary: true }));
      f("pointerdown", r.left + r.width * 0.8); f("pointermove", r.left + r.width * 0.5); f("pointerup", r.left + r.width * 0.2); });
    await sleep(120); await shot(vp, "09-page-turn"); await sleep(400);
    const p1 = await pgText();
    if (p0 === p1) errors.push(vp + " swipe did not turn the page (" + p0 + ")");
    /* long-press a card → its big sheet */
    await page.evaluate(() => { const c = document.querySelector("[data-cf-lp]"), r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: r.left + 20, clientY: r.top + 30, pointerType: "touch", isPrimary: true })); });
    await sleep(650); await page.evaluate(() => { const c = document.getElementById("cfb-pages"); if (c) c.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch" })); });
    await sleep(200);
    if (!(await page.$(".cf-sheet"))) errors.push(vp + " long-press did not open the card"); else { await shot(vp, "10-long-press-sheet"); await must(vp, "[data-cf-close]"); }
    /* ⓘ opens it too */
    await must(vp, "[data-cf-info]"); if (!(await page.$(".cf-sheet"))) errors.push(vp + " info button did not open the card"); await must(vp, "[data-cf-close]");
    /* filters: cost 2 + To buy; then search */
    await must(vp, '[data-cf-cost="1"]'); await must(vp, "#btn-cf-own"); await shot(vp, "11-filter-cost1-owned");
    const fo = await page.evaluate(() => [document.querySelectorAll("[data-cf-pick]").length, (document.getElementById("btn-cf-own") || {}).textContent]);
    if (!fo[0] || !/Owned/.test(fo[1])) errors.push(vp + " filter cost 1 + owned " + JSON.stringify(fo));
    await must(vp, '[data-cf-cost="1"]'); await must(vp, "#btn-cf-own"); await must(vp, "#btn-cf-own");
    if (phone) {
      if (await page.$(".cfb.dr-open")) { await must(vp, "#btn-cf-drawer"); await sleep(200); }
      await must(vp, "#btn-cf-q"); await sleep(200);
    }
    await page.focus("#cf-q"); await page.keyboard.type("money"); await sleep(300);
    const qn = await page.evaluate(() => [...document.querySelectorAll("[data-cf-pick]")].map((b) => b.getAttribute("data-cf-pick")));
    if (!qn.length) errors.push(vp + " search found nothing");
    await shot(vp, "12-search"); await audit(vp, "search", "#screen-cardfile"); await badgeClip(vp, "search");
    await page.evaluate(() => { const q = document.getElementById("cf-q"); q.value = ""; q.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(200);
    /* the exec's own tab, then Julian's book, then the drawer collapsed */
    await must(vp, '[data-cf-tab="exec"]'); await sleep(400); await ready(); await shot(vp, "13-exec-tab"); await audit(vp, "exec", "#screen-cardfile");
    await must(vp, '[data-cf-exec="julian"]'); await ready(); await must(vp, "#btn-cf-drawer"); await sleep(200); await shot(vp, "14-julian-drawer-closed"); await audit(vp, "closed", "#screen-cardfile");
    await must(vp, "#btn-cf-drawer"); await must(vp, '[data-cf-exec="mara"]');
    /* Back to the gate shows the edited chip, then start a run with the deck */
    await must(vp, "#btn-cf-back"); await page.waitForSelector("#screen-exec.on");
    const t2 = await page.evaluate(() => (document.getElementById("btn-deck") || {}).textContent || "");
    if (!/·/.test(t2)) errors.push(vp + " chip not marked edited: " + t2);
    await must(vp, "#btn-deck");
    if (vw <= 500 && await page.$(".cfb.dr-closed")) { await must(vp, "#btn-cf-drawer"); await sleep(200); }
    await must(vp, "#btn-cf-reset");
    deck = await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("lastDividend.v1")); return m.decks && m.decks.mara; });
    if (deck) errors.push(vp + " reset left a saved deck");
    if (vp === "412x915") {
      /* End to end: the edited deck is the run's starting deck */
      for (let k = 0; k < 12 && !(await page.$('[data-cf-pick="externalize"]')); k++) await must(vp, ".cfb-arr.next");
      await must(vp, '[data-cf-pick="externalize"]');
      await must(vp, "#btn-cf-done"); await page.waitForSelector("#screen-exec.on");
      await must(vp, "#btn-start");
      await page.waitForSelector("#screen-cardfile.on #btn-cf-done", { timeout: 8000 }).catch(() => errors.push(vp + " start did not open the book"));
      const depL = await page.evaluate(() => ((document.getElementById("btn-cf-done") || {}).textContent || "").trim());
      if (depL !== "Depart") errors.push(vp + " start should open the book at Depart, got " + depL);
      await must(vp, "#btn-cf-done"); await sleep(6000);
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
