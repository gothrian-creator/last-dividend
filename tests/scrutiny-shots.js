#!/usr/bin/env node
"use strict";
/* MG-14 P4/P5 screenshot tour + touch checks: gate Board Scrutiny line, Card File deck-power meter, upgrade "need more",
   a fight with a Hardened face (badges, 15→8 hand numbers) and its tap sheet. SHOT_DIR, VPS=360x800,412x915,800x1280,1280x800 */
const fs = require("fs"), http = require("http"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DIST = path.join(ROOT, "dist");
const OUT = process.env.SHOT_DIR || "/workspace/lw/deck-p45/sh";
const puppeteer = require(process.env.PPTR || "/workspace/tools/node_modules/puppeteer-core");
const DRIVER = fs.readFileSync(path.join(__dirname, "era-driver.js"), "utf8");
const MIME = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".mp4": "video/mp4", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent((req.url || "/").split("?")[0]); if (url === "/") url = "/index.html";
    let file = path.normalize(path.join(DIST, url));
    if (!fs.existsSync(file) && url.startsWith("/assets/")) file = path.join("/workspace/last-dividend-pages", url);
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
  const must = async (vp, sel, ms) => { if (!(await click(sel))) errors.push(vp + " missing " + sel); await sleep(ms || 350); };
  const ready = () => page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; })))).then(() => sleep(250));
  const hidePenny = () => page.evaluate(() => { const p = document.getElementById("penny"); if (p) p.hidden = true; });
  /* No page overflow, the named regions inside the viewport, every visible control in scope >= 44px. */
  const audit = async (vp, label, scope, regions) => {
    const r = await page.evaluate((scope, regions) => {
      const out = { over: [], small: [] }, W = window.innerWidth, H = window.innerHeight;
      if (document.documentElement.scrollWidth > W + 1) out.over.push("doc width " + document.documentElement.scrollWidth);
      if (document.documentElement.scrollHeight > H + 1) out.over.push("doc height " + document.documentElement.scrollHeight);
      const root = document.querySelector(scope); if (!root) { out.over.push("no " + scope); return out; }
      root.querySelectorAll(regions).forEach((n) => { const b = n.getBoundingClientRect(); if (!b.width) return; if (b.left < -1 || b.right > W + 1) out.over.push(n.className.split(" ")[0] + " x " + Math.round(b.left) + ".." + Math.round(b.right)); if (b.bottom > H + 1 || b.top < -1) out.over.push(n.className.split(" ")[0] + " y " + Math.round(b.top) + ".." + Math.round(b.bottom)); });
      root.querySelectorAll(regions.split(",").map((x) => x.trim() + " button").join(",")).forEach((n) => {
        const b = n.getBoundingClientRect(); if (!b.width || !b.height || n.disabled) return;
        const cs = getComputedStyle(n); if (cs.visibility === "hidden" || cs.display === "none") return;
        if (b.width < 44 || b.height < 44) out.small.push((n.id || n.className.split(" ").slice(0, 2).join(".")) + " " + Math.round(b.width) + "x" + Math.round(b.height));
      });
      root.querySelectorAll(".rz-b b, .rz-hard, .cf-bs-k span, .cx-bs, .rz-sheet p").forEach((n) => { if (n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).textOverflow !== "ellipsis") out.over.push("text " + n.className + " " + n.textContent.slice(0, 20)); });
      return out;
    }, scope, regions);
    if (r.over.length) errors.push(vp + " " + label + " overflow: " + r.over.join("; "));
    if (r.small.length) errors.push(vp + " " + label + " small targets: " + [...new Set(r.small)].slice(0, 8).join(", "));
  };
  const META = { penny: { offered: true, done: true, tipsOff: true, tips: {} }, audioOff: true, seenTutorial: true, coachDone: true, dividends: 30, finished: 3, wins: 1,
    owned: [], equipped: [], cosmetics: {}, xp: { mara: 120 }, lifetime: { dividends: 420, runs: 3, wins: 1, quarters: 21 }, history: [],
    grades: { talking: 3, nocomment: 3, buryit: 3, objection: 3 } };
  for (const [vw, vh] of (process.env.VPS || "360x800,412x915,800x1280,1280x800").split(",").map((s) => s.split("x").map(Number))) {
    const vp = vw + "x" + vh;
    await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, hasTouch: true, isMobile: vw < 900 });
    await page.goto(origin, { waitUntil: "networkidle0" });
    await page.evaluate((m) => { localStorage.clear(); localStorage.setItem("lastDividend.audio", "off"); localStorage.setItem("lastDividend.v1", JSON.stringify(m)); }, META);
    await page.reload({ waitUntil: "networkidle0" }); await ready(); await sleep(400);
    /* Gate: Board Scrutiny line */
    await must(vp, "#btn-boardroom"); await page.waitForSelector("#screen-boardroom.on .lg-rack"); await sleep(900); await hidePenny();
    await must(vp, "#btn-br-play"); await page.waitForSelector("#screen-exec.on"); await sleep(900); await hidePenny();
    await page.evaluate(() => { const b = document.getElementById("cx-bs"); if (b) b.scrollIntoView({ block: "center" }); });
    const bsT = await page.evaluate(() => { const b = document.getElementById("cx-bs"); if (!b) return null; const r = b.getBoundingClientRect(); return { t: b.textContent, r: r.right, vis: r.bottom <= innerHeight && r.top >= 0 }; });
    if (!bsT || !/Board Scrutiny ▲3 · \+18% Dividends/.test(bsT.t)) errors.push(vp + " gate BS line " + JSON.stringify(bsT)); else if (!bsT.vis || bsT.r > vw + 1) errors.push(vp + " gate BS line off screen");
    await shot(vp, "01-gate-board-scrutiny");
    /* Card File: deck power meter, then an upgrade it can't afford */
    await must(vp, "#btn-deck"); await page.waitForSelector("#screen-cardfile.on .cfb-book"); await ready();
    if (vw <= 500 && await page.$(".cfb.dr-closed")) { await must(vp, "#btn-cf-drawer"); await sleep(200); }
    await page.evaluate(() => { const b = document.querySelector(".cf-bs"); if (b) b.scrollIntoView({ block: "nearest" }); document.documentElement.scrollTop = document.body.scrollTop = 0; const sc = document.getElementById("screen-cardfile"); if (sc) sc.scrollTop = 0; });
    const mt = await page.evaluate(() => (document.querySelector(".cf-bs") || {}).textContent || "");
    if (!/Deck power 22/.test(mt) || !/▲3/.test(mt)) errors.push(vp + " meter text " + mt.slice(0, 80));
    await shot(vp, "02-cardfile-deck-power"); await audit(vp, "cardfile", "#screen-cardfile", ".cfb-top, .cfb-drawer, .cf-bs");
    for (let k = 0; k < 12 && !(await page.$('[data-cf-info="externalize"]')); k++) await must(vp, ".cfb-arr.next");
    await must(vp, '[data-cf-info="externalize"]'); await must(vp, '[data-cf-up="externalize"]'); await ready();
    const nd = await page.evaluate(() => { const s = document.querySelector(".cf-upsheet"); return s ? s.textContent : ""; });
    if (!/Need 60 ◈ more/.test(nd)) errors.push(vp + " upgrade need-more text " + nd.slice(0, 160));
    await shot(vp, "03-upgrade-need-more"); await audit(vp, "upsheet", "#screen-cardfile", ".cf-upsheet");
    /* Fight: Dunn — Internal Affairs (Hardened at ▲5): Resists Money, Weak: Public, Thick Skin 2 */
    await page.goto(origin, { waitUntil: "networkidle0" });
    const okS = await page.evaluate((DRIVER, M) => {
      localStorage.clear();
      const LD = window.LD, eraDrive = new Function("module", DRIVER + "; return eraDrive;")(undefined);
      const st = eraDrive(LD, { seed: "eras-1", exec: "mara", style: "any", stop: "fight:dunn" });
      if (!st || !st.fy || !st.fy.fight) return false;
      const f = st.fy, fg = f.fight;
      f.bs = 5; f.dp = 34; st.cash = Math.max(st.cash, 60);
      fg.res = Object.assign(JSON.parse(JSON.stringify(LD.HARDENED.dunn)), { kind: "hard", tsk: LD.BS.THICK }); fg.tskLeft = LD.BS.THICK; fg.hard = fg.res.t;
      const add = (id) => { f.uid += 1; f.deck.push({ u: f.uid, id: id, up: 0, fx: null }); return f.uid; };
      const keep = fg.hand.filter((u) => { const c = f.deck.find((d) => d.u === u); return c && c.id === "talking"; }).slice(0, 1);
      fg.draw = fg.draw.concat(fg.hand.filter((u) => keep.indexOf(u) === -1));
      fg.hand = keep.concat([add("darkmoney"), add("oped"), add("astro"), add("nocomment")]);
      localStorage.setItem("lastDividend.v1", JSON.stringify(Object.assign({}, M, { midRun: st })));
      return st.turn + " " + fg.opp;
    }, DRIVER, META);
    if (!okS) { errors.push(vp + " no Dunn fight state"); continue; }
    await page.reload({ waitUntil: "networkidle0" }); await ready();
    await must(vp, "#btn-continue", 300);
    if (await page.waitForSelector("#fy-boss-ok", { timeout: 900 }).catch(() => null)) await click("#fy-boss-ok");
    const opened = await page.waitForFunction(() => document.getElementById("door") && document.getElementById("door").classList.contains("on") && document.querySelector("#door .rz-row"), { timeout: 15000 }).then(() => true).catch(() => false);
    if (!opened) { errors.push(vp + " hardened fight never opened"); await shot(vp, "04-fight-missing"); continue; }
    await sleep(2200); await ready(); await hidePenny();
    await page.evaluate(() => { const c = document.getElementById("sc-cb-ok"); if (c) c.click(); });
    await sleep(300);
    await shot(vp, "04-fight-hardened-start"); await audit(vp, "fight", "#door", ".rz-row, .sd-fhead, .sd-fhand, .sd-acts, .df-hand, .fb-head");
    /* play the Talking Point: Weak Public 4→6, Thick Skin eats 2 → 4 lands; after that the hand shows Dark Money 15→8, Astroturf 5→8 */
    const tp = await page.evaluate(() => { const b = [...document.querySelectorAll("#door .df-hand [data-u], #door .sd-fhand [data-u]")].find((n) => /Talking Points/.test(n.getAttribute("aria-label"))); return b ? b.getAttribute("data-u") : null; });
    if (tp) { await must(vp, '#door [data-u="' + tp + '"]', 1600); } else errors.push(vp + " no Talking Point in hand");
    await hidePenny();
    const hand = await page.evaluate(() => [...document.querySelectorAll("#door [data-u] .dc-stats i")].map((i) => i.textContent.replace(/\s+/g, "")).join(" "));
    if (!/15\D*8/.test(hand) || !/5\D*8/.test(hand)) errors.push(vp + " hand numbers " + hand);
    await shot(vp, "05-fight-hardened-hand"); await audit(vp, "fight2", "#door", ".rz-row, .sd-fhead, .sd-fhand, .sd-acts, .df-hand, .fb-head");
    await must(vp, '#door [data-rz="0"]');
    const sheet = await page.evaluate(() => { const s = document.querySelector("#door .rz-sheet"); return s ? s.textContent : ""; });
    if (!/Resists Money: Debt, Patronage and Favour cards deal half Pressure/.test(sheet)) errors.push(vp + " tap sheet " + sheet.slice(0, 120));
    await shot(vp, "06-fight-tap-sheet"); await audit(vp, "tapsheet", "#door", ".rz-sheet");
    await must(vp, "#door [data-rz-x]");
    if (await page.$("#door .rz-sheet")) errors.push(vp + " tap sheet did not close");
    await must(vp, '#door [data-rz="1"]'); await shot(vp, "07-fight-tap-weak"); await must(vp, "#door .rz-x");
  }
  await browser.close(); server.close();
  if (errors.length) { console.log("ERRORS\n" + errors.join("\n")); process.exit(1); }
  console.log("scrutiny-shots OK");
})();
