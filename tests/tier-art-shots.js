#!/usr/bin/env node
"use strict";
/* MG-15: grade-tier card art. Contact sheet of the 24 X-A cards at ★1/★2/★3 as they
   render in game, plus the deck view, reward pick and fight hand at 360x800, 412x915,
   800x1280 and 1280x800. SHOT_DIR, VPS. */
const fs = require("fs"), http = require("http"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DIST = path.join(ROOT, "dist");
const OUT = process.env.SHOT_DIR || "/workspace/lw/cardpool/sh";
const puppeteer = require(process.env.PPTR || "/workspace/tools/node_modules/puppeteer-core");
const DRIVER = fs.readFileSync(path.join(__dirname, "era-driver.js"), "utf8");
const MIME = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".mp4": "video/mp4", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TIER_IDS = ["talking","nocomment","objection","buryit","carveout","campaign","oped","astro","study","unsettled","discovery","billable","stall","externalize","codb","synergy","golden","layoff","tab","glance","pause","watch","nda","funded"];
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
  const GRADES = {};
  TIER_IDS.forEach((id, i) => { GRADES[id] = (i % 2 === 0) ? 3 : 2; }); /* half ★3, half ★2 so both frames show */
  const META = { penny: { offered: true, done: true, tipsOff: true, tips: {} }, audioOff: true, seenTutorial: true, coachDone: true, dividends: 400, finished: 3, wins: 1,
    owned: ["exec:mara"], equipped: [], cosmetics: {}, xp: { mara: 120 }, lifetime: { dividends: 420, runs: 3, wins: 1, quarters: 21 }, history: [],
    grades: Object.assign({ talking: 3, nocomment: 2, objection: 3, buryit: 2 }, GRADES) };

  /* Contact sheet: every X-A card at ★1 / ★2 / ★3, rendered with the game's cardFace + CSS. */
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto(origin, { waitUntil: "networkidle0" });
  const sheetH = await page.evaluate((ids) => {
    const wrap = document.createElement("div");
    wrap.id = "tier-sheet";
    wrap.style.cssText = "position:fixed;inset:0;z-index:99999;overflow:auto;background:#1a1a16;padding:16px 20px 24px;color:#f1dba0;font:700 13px/1.2 sans-serif;";
    let h = "<h1 style='margin:0 0 12px;font:700 22px/1.1 Georgia,serif;color:#f1dba0'>Grade art · 24 starter cards</h1>";
    h += "<div style='display:grid;grid-template-columns:88px repeat(3,minmax(0,1fr));gap:10px 12px;align-items:stretch'>";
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
  }, TIER_IDS);
  await ready(); await sleep(400);
  await page.setViewport({ width: 1280, height: Math.min(8000, Math.max(800, sheetH + 20)), deviceScaleFactor: 1 });
  await sleep(200);
  const el = await page.$("#tier-sheet");
  await el.screenshot({ path: path.join(OUT, "contact-24-tiers.png") });
  console.log("shot", path.join(OUT, "contact-24-tiers.png"), "h", sheetH);
  const arts = await page.evaluate((ids) => {
    const out = [];
    ids.forEach((id) => {
      const cells = [...document.querySelectorAll("#tier-sheet .ts-c")].filter((n, i, a) => {
        /* 3 cells per id, but easier: match background */
        return true;
      });
    });
    return [...document.querySelectorAll("#tier-sheet .dc-art")].map((n) => {
      const bg = n.style.backgroundImage || "";
      const m = /card-([a-z0-9]+)(-s[23])?\.webp/.exec(bg);
      const card = n.closest(".dc");
      return { id: m && m[1], tier: (m && m[2]) || "", cls: card ? card.className : "", bg };
    });
  }, TIER_IDS);
  if (arts.length !== 72) errors.push("contact has " + arts.length + " art windows, expected 72");
  const badArt = arts.filter((a, i) => {
    const col = i % 3; /* 0=★1, 1=★2, 2=★3 */
    if (col === 0) return a.tier !== "";
    if (col === 1) return a.tier !== "-s2" || !/\bg2\b/.test(a.cls);
    return a.tier !== "-s3" || !/\bg3\b/.test(a.cls);
  });
  if (badArt.length) errors.push("contact art mismatch: " + JSON.stringify(badArt.slice(0, 4)));
  await page.evaluate(() => { const n = document.getElementById("tier-sheet"); if (n) n.remove(); });

  for (const [vw, vh] of (process.env.VPS || "360x800,412x915,800x1280,1280x800").split(",").map((s) => s.split("x").map(Number))) {
    const vp = vw + "x" + vh;
    await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, hasTouch: true, isMobile: vw < 900 });

    /* Card File / collection book with graded X-A cards. */
    await page.goto(origin, { waitUntil: "networkidle0" });
    await page.evaluate((m) => { localStorage.clear(); localStorage.setItem("lastDividend.audio", "off"); localStorage.setItem("lastDividend.v1", JSON.stringify(m)); }, META);
    await page.reload({ waitUntil: "networkidle0" }); await ready(); await sleep(300);
    await must(vp, "#btn-boardroom"); await page.waitForSelector("#screen-boardroom.on .lg-rack"); await sleep(600); await hidePenny();
    await must(vp, "#btn-cardfile, #btn-deck"); /* lounge may use either, gate uses #btn-deck after boardroom play. Prefer the lounge file. */
    /* From the lounge (boardroom), The Card File is #btn-cardfile. If we landed on exec, use #btn-deck. */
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

    /* Mid-run deck view and reward pick and fight. */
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
      fg.hand = [add("talking", 3), add("nocomment", 2), add("carveout", 3), add("study", 2), add("golden", 3)];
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
      if (!/talking-s3\.webp/.test(hand)) errors.push(vp + " fight hand missing talking-s3 " + hand.slice(0, 240));
      if (!/nocomment-s2\.webp/.test(hand)) errors.push(vp + " fight hand missing nocomment-s2");
      await shot(vp + "-02-fight-hand");
    }

    /* Deck view from the desk rail, or after backing out of the fight if needed. */
    const deckBtn = (await page.$("#df-deck")) ? "#df-deck" : (await page.$("#run-deck")) ? "#run-deck" : (await page.$("#btn-deck")) ? "#btn-deck" : null;
    if (deckBtn) {
      await must(vp, deckBtn, 500);
      const dk = await page.waitForSelector(".dk-in, .rw-in .dk-cards, .dk-cards", { timeout: 4000 }).then(() => true).catch(() => false);
      if (!dk) errors.push(vp + " deck view missing");
      else {
        await ready(); await hidePenny();
        const dArt = await page.evaluate(() => [...document.querySelectorAll(".dk-in .dc-art, .dk-cards .dc-art")].map((n) => n.style.backgroundImage).join(" "));
        if (!/-s[23]\.webp/.test(dArt)) errors.push(vp + " deck view has no tier art " + dArt.slice(0, 180));
        await shot(vp + "-03-deck");
      }
    } else errors.push(vp + " no deck button from fight/desk");

    /* Reward pick with graded cards on offer. */
    const plantedRw = await page.evaluate((DRIVER, M, GRADES) => {
      localStorage.clear();
      const LD = window.LD, eraDrive = new Function("module", DRIVER + "; return eraDrive;")(undefined);
      const st = eraDrive(LD, { seed: "eras-1", exec: "mara", style: "any", stop: "fight:dunn" });
      if (!st || !st.fy) return false;
      const f = st.fy;
      f.grades = Object.assign({}, GRADES);
      delete f.fight; delete f.memo;
      f.reward = { cards: ["talking", "carveout", "injunction"], from: { win: true, enc: "regulator", q: 1, how: "broken" } };
      localStorage.setItem("lastDividend.v1", JSON.stringify(Object.assign({}, M, { midRun: st })));
      return true;
    }, DRIVER, META, GRADES);
    if (!plantedRw) { errors.push(vp + " no reward state"); continue; }
    await page.goto(origin, { waitUntil: "networkidle0" });
    await must(vp, "#btn-continue", 300);
    const rwOn = await page.waitForFunction(() => document.querySelector(".rw-cards .dc, .rw-in"), { timeout: 8000 }).then(() => true).catch(() => false);
    if (!rwOn) { errors.push(vp + " reward never opened"); await shot(vp + "-04-reward-missing"); }
    else {
      await ready(); await hidePenny(); await sleep(200);
      const rArt = await page.evaluate(() => [...document.querySelectorAll(".rw-cards .dc-art, .rw-in .dc-art")].map((n) => n.style.backgroundImage).join(" "));
      if (!/talking-s3\.webp/.test(rArt) || !/carveout-s3\.webp/.test(rArt)) errors.push(vp + " reward missing graded art " + rArt.slice(0, 240));
      if (!/card-injunction\.webp/.test(rArt) || /injunction-s3/.test(rArt)) errors.push(vp + " injunction should stay on base art");
      await shot(vp + "-04-reward");
    }
  }

  await browser.close();
  server.close();
  if (errors.length) { console.error("FAIL " + errors.length + "\\n" + errors.join("\\n")); process.exit(1); }
  console.log("ok  tier-art shots, 0 errors");
})().catch((e) => { console.error(e); process.exit(1); });
