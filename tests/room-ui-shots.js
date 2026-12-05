#!/usr/bin/env node
"use strict";
/* Room-ui batch: title book entry, depart through the book, desk phone, call, report, fight overlap. */
const fs = require("fs"), http = require("http"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), DIST = path.join(ROOT, "dist");
const OUT = process.env.SHOT_DIR || "/workspace/lw/room-ui/sh";
const puppeteer = require(process.env.PPTR || "/workspace/tools/node_modules/puppeteer-core");
const DRIVER = fs.readFileSync(path.join(__dirname, "era-driver.js"), "utf8");
const MIME = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".mp4": "video/mp4", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = (process.env.VPS || "360x800,412x915,800x1150,800x1280,800x1130,1280x800").split(",").map((s) => s.split("x").map(Number));
const META = { dividends: 240, finished: 3, wins: 1, owned: ["exec:julian"], coachDone: true, seenTutorial: true, audioOff: true,
  penny: { offered: true, done: true, tipsOff: true, tips: {} } };

(async () => {
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent((req.url || "/").split("?")[0]); if (url === "/") url = "/index.html";
    const file = path.normalize(path.join(DIST, url));
    fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" }); res.end(data); });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = process.env.LIVE_ORIGIN || ("http://127.0.0.1:" + server.address().port + "/");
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
  const hidePenny = () => page.evaluate(() => {
    const p = document.getElementById("penny"); if (p) p.hidden = true;
    const skip = document.getElementById("btn-skip-react"); if (skip) skip.remove();
    document.querySelectorAll(".sd-knock").forEach((n) => n.remove());
  });
  const saveMid = async (shape, exec) => page.evaluate((DRIVER, META, shape, exec) => {
    localStorage.clear(); localStorage.setItem("lastDividend.audio", "off");
    const LD = window.LD, eraDrive = new Function("module", DRIVER + "; return eraDrive;")(undefined);
    let st = eraDrive(LD, { seed: "room-ui-1", exec: exec || "mara", stop: shape === "fight" ? "fight:dunn" : "deal:1", build: true });
    if (!st) return "";
    st.fy.actIntro = null; st.fy.bannerQ = st.turn;
    if (shape === "idle" || shape === "ring" || shape === "report") {
      st.fy.fight = null; st.fy.reward = null; st.fy.draft = null;
      if (shape !== "idle") {
        /* after a signed deal so the desk is post-deal / bunker */
        let r = null;
        for (const id of st.offered || []) {
          const d = LD.dealById(id), chs = d.choices || [{ id: null }];
          for (const c of chs) { r = LD.selectDeal(st, id, c.id); if (r && r.ok) break; }
          if (r && r.ok) { st = r.state; break; }
        }
        st.fy.fight = null; st.fy.reward = null; st.fy.draft = null; st.fy.actIntro = null;
        st.phase = "bunker"; st.dealPickedThisTurn = true; st.bunkerActedThisTurn = shape === "report";
      }
      if (shape === "ring") {
        const asset = (LD.FY_ASSETS && LD.FY_ASSETS[0] && LD.FY_ASSETS[0].id);
        st.fy.memo = { id: "distressed", q: st.turn, asset: asset || undefined };
      } else st.fy.memo = null;
    }
    if (shape === "fight" && (!st.fy || !st.fy.fight)) return "";
    /* Lv3 so the desk would have been 11 without the label fix */
    st.fy.level = Math.max(st.fy.level | 0, 3);
    localStorage.setItem("lastDividend.v1", JSON.stringify(Object.assign({}, META, { midRun: st, coachDone: true, seenTutorial: true, audioOff: true, penny: { offered: true, done: true, tipsOff: true, tips: {} } })));
    return "Q" + st.turn + " " + st.phase + (st.fy.memo ? " memo" : "") + (st.fy.fight ? " fight" : "") + " deck " + (st.fy.deck && st.fy.deck.length);
  }, DRIVER, META, shape, exec);

  /* the right desk hand is replaced by clip-path copies during the call: never doubled, and the desk hand and the phone hand are both
     visible only inside the short crossfade */
  const handChecks = (vp, c, tt, tag) => {
    if (c.nClones === 2) {
      if (!c.away || !c.origHidden) errors.push(vp + " " + tag + " original desk hands still showing t=" + tt);
      if (c.B > 0.05 && c.ho > 0.05 && !(tt >= 0.1 && tt <= 0.36)) errors.push(vp + " " + tag + " desk hand and phone hand both visible t=" + tt + " B=" + c.B + " ho=" + c.ho);
      if (c.B > 0.9 && c.ho > 0.9 && tt > 0.27) errors.push(vp + " " + tag + " doubled right hand t=" + tt);
      if (tt >= 0.4 && c.B > 0.01) errors.push(vp + " " + tag + " desk hand still there at t=" + tt);
      if (tt >= 0.3 && c.ho < 0.99) errors.push(vp + " " + tag + " phone hand not solid at t=" + tt);
      if (tt <= 0.1 && c.ho > 0.05) errors.push(vp + " " + tag + " phone hand showing too early t=" + tt);
      if (c.A < 0 || (c.A < 0.99 && tt > 0.1)) errors.push(vp + " " + tag + " left hand not holding at t=" + tt + " A=" + c.A);
    } else errors.push(vp + " " + tag + " desk hand clones missing t=" + tt + " n=" + c.nClones);
    if (!c.handOk) errors.push(vp + " " + tag + " phone hand sprite not loaded " + c.handSrc);
    if (c.hv && tt >= 0.34 && (c.hv[2] < 0 || c.hv[0] > 1e5)) errors.push(vp + " " + tag + " phone hand off screen t=" + tt);
  };
  const auditFight = async (vp) => {
    const r = await page.evaluate(() => {
      const hits = [], names = [];
      const caps = [...document.querySelectorAll("#door .sd-cap")];
      const blockers = [...document.querySelectorAll("#df-deck, .sd-inf, #df-settle, #df-end, .sd-fhand, .sd-acts")];
      const overlap = (a, b) => a.width && a.height && b.width && b.height && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      caps.forEach((c) => {
        const a = c.getBoundingClientRect(); if (a.height < 4) return;
        blockers.forEach((k) => { const b = k.getBoundingClientRect(); if (overlap(a, b)) hits.push((c.id || "cap") + " under " + (k.id || k.className)); });
      });
      document.querySelectorAll("#door .sd-fhand .dc-name").forEach((n) => {
        const t = (n.textContent || "").trim(), ellip = /\u2026|\.\.\.$/.test(t) || (n.scrollWidth > n.clientWidth + 2 && (getComputedStyle(n).webkitLineClamp | 0) < 2);
        names.push({ t, ellip, w: Math.round(n.clientWidth), sw: Math.round(n.scrollWidth) });
        if (ellip) hits.push("title ellipsis " + t);
      });
      const phone = document.getElementById("btn-phone"); /* not on fight */
      const settle = document.getElementById("df-settle"), end = document.getElementById("df-end");
      [settle, end].forEach((b) => { if (!b) return; const r = b.getBoundingClientRect(); if (r.height < 44 || r.width < 44) hits.push((b.id) + " " + Math.round(r.width) + "x" + Math.round(r.height)); });
      return { hits, names };
    });
    if (r.hits.length) errors.push(vp + " fight occlude: " + r.hits.join(" | "));
    return r;
  };

  const continueRun = async (vp) => {
    await page.goto(origin, { waitUntil: "networkidle0" });
    await must(vp, "#btn-continue", 600);
    for (let k = 0; k < 3 && (await page.$("#fy-boss-ok")); k++) { await click("#fy-boss-ok"); await sleep(350); }
    await hidePenny();
  };

  for (const [vw, vh] of VPS) {
    const vp = vw + "x" + vh;
    await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });

    /* 1. title + book entry */
    await page.goto(origin, { waitUntil: "networkidle0" });
    await page.evaluate(() => { localStorage.setItem("lastDividend.audio", "off"); const p = document.getElementById("penny"); if (p) p.hidden = true; });
    await ready();
    if (!(await page.$("#btn-cardfile"))) errors.push(vp + " title missing Card File");
    await shot(vp, "01-title-cardfile");

    /* 2. open book from title */
    await must(vp, "#btn-cardfile", 500);
    await page.waitForSelector("#screen-cardfile.on .cfb-book", { timeout: 8000 }).catch(() => errors.push(vp + " book did not open from title"));
    await ready(); await hidePenny();
    await shot(vp, "02-book-from-title");
    const doneL = await page.evaluate(() => { const b = document.getElementById("btn-cf-done"); return b ? b.textContent.trim() : ""; });
    if (doneL !== "Done") errors.push(vp + " title book Done label " + doneL);

    /* 3. depart flow: new climb -> exec -> depart -> book says Depart */
    await page.goto(origin, { waitUntil: "networkidle0" });
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem("lastDividend.audio", "off"); const p = document.getElementById("penny"); if (p) p.hidden = true; });
    await hidePenny();
    await must(vp, "#btn-new", 700);
    await page.waitForSelector("#screen-exec.on #btn-start:not([disabled])", { timeout: 8000 }).catch(() => errors.push(vp + " exec did not open"));
    await hidePenny();
    await must(vp, "#btn-start", 700);
    await page.waitForSelector("#screen-cardfile.on .cfb-book", { timeout: 8000 }).catch(() => errors.push(vp + " depart did not open the book"));
    await ready(); await hidePenny();
    const dep = await page.evaluate(() => { const b = document.getElementById("btn-cf-done"); return b ? b.textContent.trim() : ""; });
    if (dep !== "Depart") errors.push(vp + " depart book label " + dep);
    await shot(vp, "03-book-depart");

    /* 4. desk, idle phone */
    const idle = await saveMid("idle");
    if (!idle) errors.push(vp + " no idle desk state");
    await continueRun(vp);
    await page.waitForSelector("#screen-desk.on .desk.sd", { timeout: 10000 }).catch(() => errors.push(vp + " idle desk missing"));
    await ready(); await sleep(400); await hidePenny();
    const idleInfo = await page.evaluate(() => {
      const ph = document.getElementById("btn-phone"), pip = document.querySelector("#btn-portfolio em.dk-pip"), cas = document.getElementById("btn-portfolio");
      const b = ph ? ph.getBoundingClientRect() : null;
      return { phone: !!(ph && b && b.width >= 44 && b.height >= 44), ringing: ph && ph.classList.contains("ringing"), off: ph && ph.classList.contains("offhook"),
        tab: pip ? pip.textContent.replace(/\s+/g, " ").trim() : "", case: !!cas, left: b && Math.round(b.left), top: Math.round(b && b.top), w: Math.round(b && b.width), h: Math.round(b && b.height) };
    });
    if (!idleInfo.phone) errors.push(vp + " idle phone missing/small " + JSON.stringify(idleInfo));
    if (idleInfo.ringing) errors.push(vp + " idle phone should be still");
    if (!idleInfo.case) errors.push(vp + " Case button missing");
    if (/Deck · 11/.test(idleInfo.tab)) errors.push(vp + " desk still says 11: " + idleInfo.tab);
    await shot(vp, "04-desk-phone-idle");

    /* 5. ringing phone, two frames */
    const ring = await saveMid("ring");
    if (!/\bmemo\b/.test(ring)) errors.push(vp + " ring state " + ring);
    await continueRun(vp);
    await page.waitForSelector("#screen-desk.on .sd-rotary.ringing", { timeout: 10000 }).catch(() => errors.push(vp + " ringing phone missing"));
    /* do not auto-open: overlay should be off */
    const auto = await page.evaluate(() => !!(document.getElementById("overlay") && document.getElementById("overlay").classList.contains("on")));
    if (auto) errors.push(vp + " call auto-opened; phone never got to ring");
    await ready(); await hidePenny();
    await page.evaluate(() => { const p = document.getElementById("btn-phone"); if (p) { p.style.animationDelay = "0s"; p.querySelectorAll(".sd-rings i, .sd-incoming").forEach((n) => n.style.animationDelay = "0s"); } });
    await sleep(80);
    await shot(vp, "05-desk-phone-ring-a");
    await page.evaluate(() => { const p = document.getElementById("btn-phone"); if (p) { p.style.animationDelay = "-0.06s"; p.querySelectorAll(".sd-rings i, .sd-incoming").forEach((n) => n.style.animationDelay = "-0.06s"); } });
    await sleep(80);
    await shot(vp, "05-desk-phone-ring-b");
    const hit = await page.evaluate(() => { const p = document.getElementById("btn-phone"); if (!p) return null; const b = p.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
    if (!hit || hit.w < 44 || hit.h < 44) errors.push(vp + " ringing phone hit " + JSON.stringify(hit));

    /* 6. pick-up animation (held frames on phone sizes) then the call screen */
    const doFrames = (vw === 360 || vw === 412);
    if (doFrames) {
      await page.evaluate(() => { window.__LD_PICKUP_HOLD = true; });
      if (!(await click("#btn-phone"))) errors.push(vp + " missing #btn-phone");
      const gotFly = await page.waitForSelector("#sd-pickup .sd-hand", { timeout: 5000 }).then(() => true).catch(() => false);
      await page.waitForFunction(() => { const h = document.querySelector("#sd-pickup .sd-hand"); return h && h.complete && h.naturalWidth > 100; }, { timeout: 8000 }).catch(() => {});
      if (!gotFly) errors.push(vp + " pickup handset never appeared");
      else {
        const frame = async (t, name) => {
          await page.evaluate((x) => window.__pickupApply && window.__pickupApply(x), t);
          await hidePenny(); await sleep(40); await shot(vp, name);
        };
        /* hard rule: the cord stays plugged into the base's socket on every frame, and never ends in mid-air */
        for (const tt of [0, 0.1, 0.2, 0.3, 0.34, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
          const c = await page.evaluate((x) => {
            window.__pickupApply(x);
            const dbg = window.__pickupDbg || {}, sv = document.querySelector(dbg.vis === "over" ? "#sd-pickup .cd-over" : "#btn-phone .cd-under");
            const pa = sv && sv.querySelector(".cd-a"), d = pa ? pa.getAttribute("d") || "" : "";
            const m = d.match(/^M([\d.\-]+) ([\d.\-]+)/), pts = d.split(" L").length;
            const last = d.split(" L").pop().split(" ").map(Number);
            const shown = sv && getComputedStyle(sv).display !== "none";
            const hand = document.querySelector("#sd-pickup .sd-hand"), clones = [...document.querySelectorAll(".sd-rig > img.sd-hpk")];
            const orig = document.querySelector(".sd-rig > img.sd-hands-rest");
            return { shown, start: m ? [+m[1], +m[2]] : null, last, sock: dbg.sock, E: dbg.E, pts, vis: dbg.vis,
              away: document.body.classList.contains("hand-away"), origHidden: !orig || getComputedStyle(orig).visibility === "hidden",
              ho: hand ? parseFloat(getComputedStyle(hand).opacity) : -1, nClones: clones.length,
              A: clones[0] ? parseFloat(clones[0].style.opacity) : -1, B: clones[1] ? parseFloat(clones[1].style.opacity) : -1,
              handSrc: hand ? hand.getAttribute("src") : "", handOk: !!(hand && hand.complete && hand.naturalWidth > 100),
              hv: hand ? (() => { const r = hand.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })() : null };
          }, tt);
          handChecks(vp, c, tt, "pickup");
          if (process.env.SWEEP) { await hidePenny(); await sleep(30); await shot(vp, "sweep-" + String(Math.round(tt * 100)).padStart(3, "0")); }
          const dd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (!c.shown || !c.start || c.pts < 12) errors.push(vp + " cord missing at t=" + tt);
          else {
            if (dd(c.start, [c.sock.x, c.sock.y]) > 3) errors.push(vp + " cord not at the socket t=" + tt + " " + JSON.stringify(c.start));
            if (dd(c.last, [c.E.x, c.E.y]) > 3) errors.push(vp + " cord end off its anchor t=" + tt);
          }
        }
        await frame(0.18, "06a-pickup-1");
        await frame(0.42, "06a-pickup-2");
        await frame(0.9, "06a-pickup-3");
        await page.evaluate(() => { window.__LD_PICKUP_HOLD = false; if (window.__pickupFinish) window.__pickupFinish(false); });
      }
    } else {
      if (!(await click("#btn-phone"))) errors.push(vp + " missing #btn-phone");
    }
    await page.waitForSelector("#overlay.on .call-slip", { timeout: 8000 }).catch(() => errors.push(vp + " call slip missing"));
    await ready(); await hidePenny();
    await sleep(doFrames ? 600 : 900);
    if (doFrames) await shot(vp, "06a-pickup-4");
    const call = await page.evaluate(() => {
      const slip = document.querySelector(".call-slip"), forms = [...document.querySelectorAll(".call-tg")];
      const generic = [...document.querySelectorAll("#overlay .btn-row .btn")].filter((b) => b.offsetParent !== null);
      return { header: slip && slip.querySelector("header") ? slip.querySelector("header").textContent.trim() : "",
        title: slip && slip.querySelector("h2") ? slip.querySelector("h2").textContent.trim() : "",
        n: forms.length, stamps: forms.map((f) => (f.querySelector(".tg-stamp") || f).textContent.trim()),
        generic: generic.length, sizes: forms.map((f) => { const b = f.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; }) };
    });
    if (!/rotary phone rings/i.test(call.header)) errors.push(vp + " call header " + call.header);
    if (call.n < 2) errors.push(vp + " call forms " + call.n);
    if (call.generic) errors.push(vp + " generic buttons still visible");
    if (call.sizes.some((s) => s[0] < 44 || s[1] < 44)) errors.push(vp + " telegram too small " + JSON.stringify(call.sizes));
    await shot(vp, "06-call-telegram");

    /* 6b. closing the call plays the pick-up backwards: handset down, right hand back on the desk, cord plugged in all the way */
    if (doFrames) {
      await page.evaluate(() => { window.__LD_PICKUP_HOLD = true; });
      /* hold the follow-on scene (it starts 900ms after the choice) so the frames show the desk only */
      await page.evaluate(() => { window.__realST = window.setTimeout; window.setTimeout = (f, ms, ...a) => ms === 900 ? 0 : window.__realST(f, ms, ...a); });
      await page.evaluate(() => { const b = document.getElementById("fy-m-a"); if (b) b.click(); });
      const held = await page.waitForFunction(() => !!document.getElementById("sd-pickup") && window.__pickupEnd, { timeout: 4000 }).then(() => true).catch(() => false);
      if (!held) errors.push(vp + " putdown never started");
      else {
        const dd2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        for (const tt of [1, 0.8, 0.6, 0.5, 0.4, 0.34, 0.3, 0.2, 0.1, 0.02]) {
          const c = await page.evaluate((x) => {
            window.__pickupApply(x);
            const dbg = window.__pickupDbg || {}, sv = document.querySelector(dbg.vis === "over" ? "#sd-pickup .cd-over" : "#btn-phone .cd-under");
            const pa = sv && sv.querySelector(".cd-a"), d = pa ? pa.getAttribute("d") || "" : "";
            const m = d.match(/^M([\d.\-]+) ([\d.\-]+)/), last = d.split(" L").pop().split(" ").map(Number);
            const hand = document.querySelector("#sd-pickup .sd-hand"), clones = [...document.querySelectorAll(".sd-rig > img.sd-hpk")];
            const orig = document.querySelector(".sd-rig > img.sd-hands-rest");
            return { shown: sv && getComputedStyle(sv).display !== "none", start: m ? [+m[1], +m[2]] : null, last, sock: dbg.sock, E: dbg.E, pts: d.split(" L").length,
              away: document.body.classList.contains("hand-away"), origHidden: !orig || getComputedStyle(orig).visibility === "hidden",
              ho: hand ? parseFloat(getComputedStyle(hand).opacity) : -1, nClones: clones.length,
              A: clones[0] ? parseFloat(clones[0].style.opacity) : -1, B: clones[1] ? parseFloat(clones[1].style.opacity) : -1,
              handSrc: hand ? hand.getAttribute("src") : "", handOk: !!(hand && hand.complete && hand.naturalWidth > 100), hv: null };
          }, tt);
          handChecks(vp, c, tt, "putdown");
          if (!c.shown || !c.start || c.pts < 12) errors.push(vp + " putdown cord missing t=" + tt);
          else {
            if (dd2(c.start, [c.sock.x, c.sock.y]) > 3) errors.push(vp + " putdown cord not at the socket t=" + tt);
            if (dd2(c.last, [c.E.x, c.E.y]) > 3) errors.push(vp + " putdown cord end off its anchor t=" + tt);
          }
          if (process.env.SWEEP) { await hidePenny(); await sleep(30); await shot(vp, "down-" + String(Math.round(tt * 100)).padStart(3, "0")); }
        }
        await page.evaluate(() => { window.setTimeout = window.__realST || window.setTimeout; window.__LD_PICKUP_HOLD = false; window.__pickupEnd(); });
        await sleep(250);
        const after = await page.evaluate(() => {
          const orig = document.querySelector(".sd-rig > img.sd-hands-rest"), ph = document.getElementById("btn-phone");
          return { stage: !!document.getElementById("sd-pickup"), away: document.body.classList.contains("hand-away"), clones: document.querySelectorAll(".sd-rig > img.sd-hpk").length,
            origVis: orig ? getComputedStyle(orig).visibility : "none", off: ph && ph.classList.contains("offhook"), cord: !!document.querySelector(".sd-link") };
        });
        if (after.stage || after.away || after.clones || after.origVis === "hidden" || after.off || after.cord) errors.push(vp + " desk not restored after the call " + JSON.stringify(after));
      }
      await page.evaluate(() => { window.__LD_PICKUP_HOLD = false; });
    }

    /* 6c. each other exec's own hand on the handset, mid-lift (412 only; cassius with the clasped-hands desk state) */
    if (vw === 412) {
      for (const ex of ["reid", "imani", "julian", "soren", "cassius"]) {
        const st = await saveMid("ring", ex);
        if (!/\bmemo\b/.test(st)) { errors.push(vp + " " + ex + " ring state " + st); continue; }
        await continueRun(vp);
        await page.waitForSelector("#screen-desk.on .sd-rotary.ringing", { timeout: 10000 }).catch(() => errors.push(vp + " " + ex + " ringing phone missing"));
        await ready(); await hidePenny();
        if (ex === "cassius") await page.evaluate(() => { const d = document.querySelector("#screen-desk .desk.sd"); if (d) d.classList.add("has-props"); });
        await page.evaluate(() => { window.__LD_PICKUP_HOLD = true; });
        await click("#btn-phone");
        const got = await page.waitForSelector("#sd-pickup .sd-hand", { timeout: 5000 }).then(() => true).catch(() => false);
        if (!got) { errors.push(vp + " " + ex + " pickup never appeared"); continue; }
        await page.waitForFunction(() => { const h = document.querySelector("#sd-pickup .sd-hand"); return h && h.complete && h.naturalWidth > 100; }, { timeout: 8000 }).catch(() => {});
        for (const tt of [0.05, 0.14, 0.22, 0.5, 0.8]) {
          const c = await page.evaluate((x) => {
            window.__pickupApply(x);
            const hand = document.querySelector("#sd-pickup .sd-hand"), clones = [...document.querySelectorAll(".sd-rig > img.sd-hpk")], orig = document.querySelector(".sd-rig > img.sd-hands-rest");
            const dbg = window.__pickupDbg || {}, sv = document.querySelector(dbg.vis === "over" ? "#sd-pickup .cd-over" : "#btn-phone .cd-under"), pa = sv && sv.querySelector(".cd-a"), d = pa ? pa.getAttribute("d") || "" : "";
            const m = d.match(/^M([\d.\-]+) ([\d.\-]+)/), last = d.split(" L").pop().split(" ").map(Number);
            return { shown: sv && getComputedStyle(sv).display !== "none", start: m ? [+m[1], +m[2]] : null, last, sock: dbg.sock, E: dbg.E, pts: d.split(" L").length,
              away: document.body.classList.contains("hand-away"), origHidden: !orig || getComputedStyle(orig).visibility === "hidden",
              ho: hand ? parseFloat(getComputedStyle(hand).opacity) : -1, nClones: clones.length, A: clones[0] ? parseFloat(clones[0].style.opacity) : -1,
              B: clones[1] ? parseFloat(clones[1].style.opacity) : -1, handSrc: hand ? hand.getAttribute("src") : "", handOk: !!(hand && hand.complete && hand.naturalWidth > 100), hv: null };
          }, tt);
          if (!c.handSrc.includes("/" + ex + "/")) errors.push(vp + " " + ex + " wrong phone hand " + c.handSrc);
          if (ex !== "cassius") handChecks(vp + " " + ex, c, tt, "pickup");
          else if (!c.handOk || c.nClones !== 2) errors.push(vp + " cassius pickup (props) " + JSON.stringify(c));
          const dd3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (!c.shown || !c.start || dd3(c.start, [c.sock.x, c.sock.y]) > 3 || dd3(c.last, [c.E.x, c.E.y]) > 3) errors.push(vp + " " + ex + " cord not plugged t=" + tt);
          if (tt === 0.5) { await hidePenny(); await sleep(40); await shot(vp, "exec-" + ex); }
        }
        await page.evaluate(() => { window.__LD_PICKUP_HOLD = false; if (window.__pickupFinish) window.__pickupFinish(true); });
        await sleep(300);
      }
    }

    /* 7. quarterly report */
    const rep = await saveMid("report");
    if (!rep) errors.push(vp + " no report state");
    await continueRun(vp);
    await page.waitForSelector("#screen-desk.on", { timeout: 10000 }).catch(() => errors.push(vp + " report desk missing"));
    await hidePenny();
    if (await page.$("#hv-back")) { await must(vp, "#hv-back", 200); }
    await page.waitForFunction(() => !document.querySelector("#house-root.is-open, #hv-back"), { timeout: 8000 }).catch(() => {});
    await page.waitForSelector("#screen-desk.on #btn-endq:not([disabled])", { timeout: 10000 }).catch(() => errors.push(vp + " endq not ready"));
    await hidePenny();
    await must(vp, "#btn-endq", 400);
    const gotRep = await page.waitForFunction(() => {
      const n = document.querySelector("#overlay.on .rep-memo");
      if (!n) return false;
      const b = n.getBoundingClientRect();
      return b.width > 80 && b.height > 80 && b.top < window.innerHeight && b.bottom > 0;
    }, { timeout: 20000 }).then(() => true).catch(() => false);
    if (!gotRep) errors.push(vp + " report memo never appeared");
    else {
      await ready(); await hidePenny();
      await sleep(900);
      const houseLeft = await page.evaluate(() => !!(document.querySelector("#house-root.is-open") || document.getElementById("hv-back")));
      if (houseLeft) errors.push(vp + " house still open under the report");
      const info = await page.evaluate(() => {
        const tear = document.getElementById("ov-ok"), stamps = [...document.querySelectorAll(".rep-stamp")];
        const b = tear ? tear.getBoundingClientRect() : null;
        return {
          header: (document.querySelector(".rep-memo header") || {}).textContent,
          stamps: stamps.map((s) => {
            const r = s.getBoundingClientRect(), cs = getComputedStyle(s);
            return { t: (s.textContent || "").replace(/\s+/g, " ").trim(), op: parseFloat(cs.opacity), w: Math.round(r.width), h: Math.round(r.height) };
          }),
          tear: !!(b && b.height >= 44 && b.width >= 44)
        };
      });
      if (info.stamps.length !== 3) errors.push(vp + " report stamps " + info.stamps.length);
      info.stamps.forEach((s) => { if (!(s.op >= 0.95 && s.w >= 24 && s.h >= 24)) errors.push(vp + " stamp not visible " + JSON.stringify(s)); });
      if (!info.stamps.some((s) => /collapse/i.test(s.t))) errors.push(vp + " collapse stamp missing " + JSON.stringify(info.stamps));
      if (!info.tear) errors.push(vp + " tear strip not a 44px target");
      await shot(vp, "07-report-memo");
    }

    /* 8. fight occlusion, 360 and 412 especially, but all vps */
    const ft = await saveMid("fight");
    if (!/fight/.test(ft)) errors.push(vp + " no fight " + ft);
    await continueRun(vp);
    const opened = await page.waitForFunction(() => document.getElementById("door") && document.getElementById("door").classList.contains("on") && document.querySelector("#door.sd-fight, #door .sd-fin"), { timeout: 15000 }).then(() => true).catch(() => false);
    if (!opened) errors.push(vp + " fight never opened");
    else {
      await sleep(800); await ready(); await hidePenny();
      await page.evaluate(() => { const c = document.getElementById("sc-cb-ok"); if (c) c.click(); });
      await sleep(300);
      await auditFight(vp);
      await shot(vp, "08-fight");
    }
  }

  await browser.close(); server.close();
  if (errors.length) { console.log("ERRORS\n" + errors.join("\n")); process.exit(1); }
  console.log("room-ui-shots OK");
})().catch((e) => { console.error(e); process.exit(1); });
