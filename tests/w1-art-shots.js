#!/usr/bin/env node
"use strict";
/* MG-15 Wave 1: contact sheet of all 24 W1 cards × 3 tiers, plus viewport shots
   at 360x800, 412x915, 800x1150, 800x1280, 800x1130, 1280x800. Fight hand at
   412x915 shows a ★2 and a ★3 W1 card. */
const fs = require("fs"), http = require("http"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DIST = path.join(ROOT, "dist");
const OUT = process.env.SHOT_DIR || "/workspace/lw/cardpool/w1-sh";
const puppeteer = require(process.env.PPTR || "/workspace/tools/node_modules/puppeteer-core");
const DRIVER = fs.readFileSync(path.join(__dirname, "era-driver.js"), "utf8");
const MIME = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".mp4": "video/mp4", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W1 = ["favorbank","kompromat","callin","dirtylaundry","coffee","consultancy","speakersfee","wellfunded","leakedmemo","shiny","newscycle","lookdown","rehearsed","pressroom","precedent","handoff","reroute","scapegoat","reroll","flowers","bridge","emergency","wedge","veil"];
const XA = ["talking","nocomment","objection","buryit","carveout","campaign","oped","astro","study","unsettled","discovery","billable","stall","externalize","codb","synergy","golden","layoff","tab","glance","pause","watch","nda","funded"];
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
  const shot = async (name) => { const f = path.join(OUT, name + ".png"); await page.screenshot({ path: f }); console.log("shot", f); };
  const click = (sel) => page.evaluate((s) => { const n = document.querySelector(s); if (!n) return false; n.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })); return true; }, sel);
  const must = async (vp, sel, ms) => { if (!(await click(sel))) errors.push(vp + " missing " + sel); await sleep(ms || 350); };
  const ready = () => page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; })))).then(() => sleep(250));
  const hidePenny = () => page.evaluate(() => { const p = document.getElementById("penny"); if (p) p.hidden = true; });
  const GRADES = { talking: 3, nocomment: 2, objection: 3, buryit: 2 };
  W1.forEach((id, i) => { GRADES[id] = (i % 2 === 0) ? 3 : 2; });
  XA.forEach((id, i) => { if (!GRADES[id]) GRADES[id] = (i % 2 === 0) ? 3 : 2; });
  const seen = {}; W1.concat(XA).forEach((id) => { seen[id] = 1; });
  const owned = {}; W1.concat(["talking","nocomment","objection","buryit"]).forEach((id) => { owned[id] = 1; });
  const META = { penny: { offered: true, done: true, tipsOff: true, tips: {} }, audioOff: true, seenTutorial: true, coachDone: true, dividends: 400, finished: 3, wins: 1,
    owned: ["exec:mara"], equipped: [], cosmetics: {}, xp: { mara: 120 }, lifetime: { dividends: 420, runs: 3, wins: 1, quarters: 21 }, history: [],
    grades: GRADES, cards: owned, cardSeen: seen };

  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto(origin, { waitUntil: "networkidle0" });
  const sheetH = await page.evaluate((ids) => {
    const wrap = document.createElement("div");
    wrap.id = "tier-sheet";
    wrap.style.cssText = "position:fixed;inset:0;z-index:99999;overflow:auto;background:#1a1a16;padding:16px 20px 24px;color:#f1dba0;font:700 13px/1.2 sans-serif;";
    let h = "<h1 style='margin:0 0 12px;font:700 22px/1.1 Georgia,serif;color:#f1dba0'>Wave 1 · 24 cards × 3 tiers</h1>";
    h += "<div style='display:grid;grid-template-columns:110px repeat(3,minmax(0,1fr));gap:10px 12px;align-items:stretch'>";
    h += "<div></div><div style='text-align:center'>★1 Field Print</div><div style='text-align:center'>★2 Boardroom</div><div style='text-align:center'>★3 Chairman</div>";
    ids.forEach((id) => {
      const d = LD.cardDef(id);
      h += "<div style='display:flex;align-items:center;font:700 12px/1.15 sans-serif;color:#ecd9a8'>" + (d ? d.name : id) + "</div>";
      [1, 2, 3].forEach((g) => { h += '<div class="ts-c" style="min-height:210px;display:flex">' + LD.cardFace(id, 0, { tag: "div", gr: g === 1 ? 0 : g }) + "</div>"; });
    });
    h += "</div>";
    wrap.innerHTML = h;
    document.body.appendChild(wrap);
    document.querySelectorAll("#tier-sheet .dc").forEach((n) => { n.style.width = "100%"; n.style.minHeight = "210px"; });
    return wrap.scrollHeight;
  }, W1);
  await ready(); await sleep(400);
  await page.setViewport({ width: 1280, height: Math.min(9000, Math.max(800, sheetH + 20)), deviceScaleFactor: 1 });
  await sleep(200);
  const el = await page.$("#tier-sheet");
  const contact = path.join(OUT, "contact-w1-24x3.png");
  await el.screenshot({ path: contact });
  console.log("shot", contact, "h", sheetH);
  const arts = await page.evaluate(() => [...document.querySelectorAll("#tier-sheet .dc-art")].map((n) => {
    const bg = n.style.backgroundImage || "";
    const m = /card-([a-z0-9]+)(-s[23])?\.webp/.exec(bg);
    const card = n.closest(".dc");
    return { id: m && m[1], tier: (m && m[2]) || "", cls: card ? card.className : "", bg };
  }));
  if (arts.length !== 72) errors.push("contact has " + arts.length + " art windows, expected 72");
  const badArt = arts.filter((a, i) => {
    const col = i % 3;
    if (col === 0) return a.tier !== "";
    if (col === 1) return a.tier !== "-s2" || !/\bg2\b/.test(a.cls);
    return a.tier !== "-s3" || !/\bg3\b/.test(a.cls);
  });
  if (badArt.length) errors.push("contact art mismatch: " + JSON.stringify(badArt.slice(0, 4)));
  await page.evaluate(() => { const n = document.getElementById("tier-sheet"); if (n) n.remove(); });

  const VPS = (process.env.VPS || "360x800,412x915,800x1150,800x1280,800x1130,1280x800").split(",").map((s) => s.split("x").map(Number));
  for (const [vw, vh] of VPS) {
    const vp = vw + "x" + vh;
    await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, hasTouch: true, isMobile: vw < 900 });

    await page.goto(origin, { waitUntil: "networkidle0" });
    await page.evaluate((m) => { localStorage.clear(); localStorage.setItem("lastDividend.audio", "off"); localStorage.setItem("lastDividend.v1", JSON.stringify(m)); }, META);
    await page.reload({ waitUntil: "networkidle0" }); await ready(); await sleep(300);
    await must(vp, "#btn-boardroom"); await page.waitForSelector("#screen-boardroom.on .lg-rack"); await sleep(600); await hidePenny();
    await must(vp, "#btn-cardfile, #btn-deck");
    if (!(await page.$("#screen-cardfile.on"))) {
      if (await page.$("#btn-cardfile")) await must(vp, "#btn-cardfile");
      else if (await page.$("#btn-br-play")) { await must(vp, "#btn-br-play"); await page.waitForSelector("#screen-exec.on"); await must(vp, "#btn-deck"); }
    }
    const opened = await page.waitForSelector("#screen-cardfile.on .cfb-book, #screen-cardfile.on .cf-grid", { timeout: 8000 }).then(() => true).catch(() => false);
    if (!opened) { errors.push(vp + " card file did not open"); await shot(vp + "-00-cardfile-missing"); }
    else {
      await ready(); await hidePenny(); await sleep(300);
      const used = await page.evaluate(() => [...document.querySelectorAll("#screen-cardfile .dc.g2 .dc-art, #screen-cardfile .dc.g3 .dc-art")].map((n) => n.style.backgroundImage).join(" "));
      if (!/-s2\.webp/.test(used) && !/-s3\.webp/.test(used)) errors.push(vp + " card file has no tier art " + used.slice(0, 180));
      await shot(vp + "-01-cardfile");
    }

    const planted = await page.evaluate((DRIVER, M, GRADES) => {
      localStorage.clear();
      const LD = window.LD, eraDrive = new Function("module", DRIVER + "; return eraDrive;")(undefined);
      const st = eraDrive(LD, { seed: "eras-1", exec: "mara", style: "any", stop: "fight:dunn" });
      if (!st || !st.fy || !st.fy.fight) return null;
      const f = st.fy, fg = f.fight;
      f.grades = Object.assign({}, GRADES);
      (f.deck || []).forEach((c) => { if (f.grades[c.id]) c.gr = f.grades[c.id]; });
      const add = (id, gr) => { f.uid += 1; f.deck.push({ u: f.uid, id: id, up: 0, fx: null, gr: gr || 0 }); return f.uid; };
      fg.draw = fg.draw.concat(fg.hand);
      /* ★2 wellfunded + lookdown, ★3 shiny + veil + emergency (coin, heads, clock, gold frame) */
      fg.hand = [add("wellfunded", 2), add("shiny", 3), add("lookdown", 2), add("veil", 3), add("emergency", 3)];
      fg.hasLev = true; fg.lev = 3;
      localStorage.setItem("lastDividend.v1", JSON.stringify(Object.assign({}, M, { midRun: st })));
      return fg.opp;
    }, DRIVER, META, GRADES);
    if (!planted) { errors.push(vp + " no fight state"); continue; }
    await page.goto(origin, { waitUntil: "networkidle0" });
    await must(vp, "#btn-continue", 300);
    if (await page.waitForSelector("#fy-boss-ok", { timeout: 900 }).catch(() => null)) await click("#fy-boss-ok");
    const fightOn = await page.waitForFunction(() => document.getElementById("door") && document.getElementById("door").classList.contains("on"), { timeout: 15000 }).then(() => true).catch(() => false);
    if (!fightOn) { errors.push(vp + " fight never opened"); await shot(vp + "-02-fight-missing"); }
    else {
      await sleep(1800); await ready(); await hidePenny();
      await page.evaluate(() => { const c = document.getElementById("sc-cb-ok"); if (c) c.click(); });
      await sleep(300);
      const hand = await page.evaluate(() => [...document.querySelectorAll("#door .dc-art")].map((n) => n.style.backgroundImage).join(" "));
      if (!/wellfunded-s2\.webp/.test(hand)) errors.push(vp + " fight hand missing wellfunded-s2 " + hand.slice(0, 280));
      if (!/shiny-s3\.webp/.test(hand)) errors.push(vp + " fight hand missing shiny-s3");
      if (!/veil-s3\.webp/.test(hand)) errors.push(vp + " fight hand missing veil-s3");
      /* no X-A regression: talking etc. may not be in this planted hand, that's ok */
      await shot(vp + "-02-fight-hand");
    }

    const deckBtn = (await page.$("#df-deck")) ? "#df-deck" : (await page.$("#run-deck")) ? "#run-deck" : (await page.$("#btn-deck")) ? "#btn-deck" : null;
    if (deckBtn) {
      await must(vp, deckBtn, 500);
      const dk = await page.waitForSelector(".dk-in, .rw-in .dk-cards, .dk-cards", { timeout: 4000 }).then(() => true).catch(() => false);
      if (!dk) errors.push(vp + " deck view missing");
      else {
        await ready(); await hidePenny();
        await shot(vp + "-03-deck");
      }
    } else errors.push(vp + " no deck button from fight/desk");
  }

  /* Dedicated 412x915 close-ups of the fight hand for the report. */
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const planted2 = await page.evaluate((DRIVER, M, GRADES) => {
    localStorage.clear();
    const LD = window.LD, eraDrive = new Function("module", DRIVER + "; return eraDrive;")(undefined);
    const st = eraDrive(LD, { seed: "eras-1", exec: "mara", style: "any", stop: "fight:dunn" });
    if (!st || !st.fy || !st.fy.fight) return null;
    const f = st.fy, fg = f.fight;
    f.grades = Object.assign({}, GRADES);
    const add = (id, gr) => { f.uid += 1; f.deck.push({ u: f.uid, id: id, up: 0, fx: null, gr: gr || 0 }); return f.uid; };
    fg.draw = fg.draw.concat(fg.hand);
    fg.hand = [add("coffee", 2), add("shiny", 3), add("wellfunded", 2), add("emergency", 3)];
    fg.hasLev = true; fg.lev = 2;
    localStorage.setItem("lastDividend.v1", JSON.stringify(Object.assign({}, M, { midRun: st })));
    return true;
  }, DRIVER, META, GRADES);
  if (planted2) {
    await page.goto(origin, { waitUntil: "networkidle0" });
    await must("412x915", "#btn-continue", 300);
    if (await page.waitForSelector("#fy-boss-ok", { timeout: 900 }).catch(() => null)) await click("#fy-boss-ok");
    const fightOn = await page.waitForFunction(() => document.getElementById("door") && document.getElementById("door").classList.contains("on"), { timeout: 15000 }).then(() => true).catch(() => false);
    if (fightOn) {
      await sleep(1800); await ready(); await hidePenny();
      await page.evaluate(() => { const c = document.getElementById("sc-cb-ok"); if (c) c.click(); });
      await sleep(400);
      await shot("412x915-hand-w1-mix");
      /* tighter crop of just the hand dock if present */
      const dock = await page.$("#door .fb-dock, #door .df-hand, #door .fb-hand");
      if (dock) {
        await dock.screenshot({ path: path.join(OUT, "412x915-hand-dock.png") });
        console.log("shot", path.join(OUT, "412x915-hand-dock.png"));
      }
    } else { errors.push("412 close-up fight missing"); await shot("412x915-hand-missing"); }
  }

  await browser.close();
  server.close();
  if (errors.length) { console.error("FAIL " + errors.length + "\n" + errors.join("\n")); process.exit(1); }
  console.log("ok  W1 art shots, 0 errors");
})().catch((e) => { console.error(e); process.exit(1); });
