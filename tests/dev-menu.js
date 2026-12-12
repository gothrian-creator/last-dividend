#!/usr/bin/env node
"use strict";
/* Dev menu browser test. VP=412x915 (default) | 800x1280 | 1280x800 ; FULL=1 sweeps every rung, otherwise rungs 1,4,7,10.
   Opens dev by the URL flag, drives the menu by clicking its own buttons (the touch path), runs each jump target and checks the screen it should land on,
   exercises the fight tools, the card gallery and the plate viewer, then restores the real save and checks it came back byte for byte.
   Env: SHOT_DIR (default /workspace/lw/devmenu/shots). Exit 1 on any failure or page error. */
const fs = require("fs"), path = require("path");
const L = require("./dev-lib.js");
const [VW, VH] = (process.env.VP || "412x915").split("x").map(Number);
const VPN = VW + "x" + VH, FULL = process.env.FULL === "1";
const OUT = path.join(process.env.SHOT_DIR || "/workspace/lw/devmenu/shots", VPN);
const RUNGS = process.env.RUNGS ? process.env.RUNGS.split(",").map(Number) : FULL ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [1, 4, 7, 10];
const REAL = JSON.stringify({ dividends: 7, seenTutorial: true, coachDone: true, history: [], finished: 1, wins: 0, penny: { offered: true, done: true, tipsOff: true, tips: {} }, marker: "real-save-sentinel" });
const results = [], errors = []; let cur = "";
function rec(name, ok, note) { results.push({ name, ok, note }); if (!ok) console.log("FAIL", name, note || ""); }
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, origin } = await L.serve(), browser = await L.launch(), page = await browser.newPage();
  L.watch(page, errors, () => "[" + cur + "]");
  await page.setViewport({ width: VW, height: VH, deviceScaleFactor: 1, hasTouch: true, isMobile: VW < 700 });
  await page.goto(origin, { waitUntil: "networkidle0" });
  await page.evaluate((r) => { localStorage.clear(); localStorage.setItem("lastDividend.v1", r); localStorage.setItem("lastDividend.endingSeen.mara", "1"); localStorage.setItem("lastDividend.audio", "off"); }, REAL);
  const realKeys = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(o); });

  /* 1. the URL flag */
  cur = "open:url";
  await page.goto(origin + "?dev=1", { waitUntil: "networkidle0" }); await L.sleep(900);
  let s = await page.evaluate(() => ({ on: LD.devOn(), key: LD.SAVE_KEY, pill: !!document.getElementById("ld-dev-pill"), url: location.search, real: localStorage.getItem("lastDividend.v1"), div: (JSON.parse(localStorage.getItem(LD.SAVE_KEY) || "{}").dividends | 0) }));
  rec("url flag turns dev on", s.on && s.pill && s.key === "lastDividend.dev.save.v1" && s.url === "", JSON.stringify(s));
  rec("real save untouched while dev is on", s.real === REAL, "");
  rec("dev slot is unlocked", s.div >= 999999, "");
  await page.screenshot({ path: path.join(OUT, "00-title.jpg"), type: "jpeg", quality: 55 });

  const menuOpen = () => page.evaluate(() => document.getElementById("dvm") && document.getElementById("dvm").classList.contains("on"));
  async function openMenu(tab) {
    if (!(await menuOpen())) { await page.tap("#ld-dev-pill"); await L.sleep(250); }
    if (tab) { await act("tab", tab); }
  }
  async function act(a, v) {
    const ok = await page.evaluate((a, v) => { const q = '#dvm [data-a="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : ""); const n = document.querySelector(q); if (!n) return false; n.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })); return true; }, a, v == null ? null : String(v));
    return ok;
  }
  async function jumpTo(a, v, ms) { await openMenu("jump"); const ok = await act(a, v); await L.sleep(ms || 900); return ok; }
  const shot = async (n) => { await page.screenshot({ path: path.join(OUT, n + ".jpg"), type: "jpeg", quality: 55 }); };
  const state = (fn) => page.evaluate(fn);

  /* 2. every jump target, per rung */
  const API = "LD.devApi";
  for (const r of RUNGS) {
    await openMenu("jump"); await act("rung", r); await L.sleep(100);
    const d = await state(() => 0); const hasBoss = await page.evaluate((r) => !!LD.rungDef(r).boss, r);
    const T = [];
    for (const n of [1, 2, 3, 4]) T.push(["hub" + n, "hub", n, () => { const h = document.querySelector("#house-root.is-open #ld-hub"); return !!h && +h.getAttribute("data-stage") === window.__n; }, n]);
    for (const n of [1, 4]) T.push(["homepre" + n, "homepre", n, () => { const h = document.querySelector("#screen-ladder.on #ld-hub"); return !!h && +h.getAttribute("data-stage") === window.__n; }, n]);
    T.push(["moving", "moving", null, () => !!document.getElementById("ld-move"), 0]);
    T.push(["map", "map", null, () => !!document.getElementById("pc"), 0]);
    T.push(["desk", "desk", null, () => document.getElementById("screen-desk").classList.contains("on") && !document.getElementById("door").classList.contains("on"), 0]);
    T.push(["desk0", "desk0", null, () => document.getElementById("screen-desk").classList.contains("on"), 0]);
    for (const e of ["regulator", "rival", "protest", "journalist", "hearing"]) T.push(["fight-" + e, "fight", e, () => LD.devApi.fightOpen() && LD.devApi.state().fy.fight.enc === window.__e, e]);
    if (hasBoss) {
      T.push(["boss", "boss", null, () => LD.devApi.fightOpen() && !!LD.devApi.state().fy.fight.boss, 0]);
      T.push(["bosscard", "bosscard", null, () => document.getElementById("overlay").classList.contains("on"), 0]);
      T.push(["bossconfirm", "bossconfirm", null, () => document.getElementById("overlay").classList.contains("on"), 0]);
      T.push(["bossbanner", "bossbanner", null, () => !!document.querySelector(".boss-banner"), 0]);
      T.push(["reward", "reward", null, () => LD.devApi.fightOpen() === false && !!LD.devApi.state().fy.reward && document.getElementById("door").classList.contains("on"), 0]);
    }
    for (const k of ["win", "goal", "unrest", "collapse"].concat(hasBoss ? ["boss"] : [])) T.push(["end-" + k, "end", k, () => document.getElementById("screen-end").classList.contains("on") && !!LD.devApi.state().ended, k]);
    if (r === 10) for (const v of ["full:0", "full:3", "alone:0", "alone:4"]) T.push(["ending-" + v.replace(":", "-"), "ending", v, () => { const e = document.getElementById("ld-ending"); return !!e && e.classList.contains("on"); }, 0]);
    for (const [name, a, v, check, arg] of T) {
      cur = "r" + r + ":" + name; const before = errors.length;
      const ok = await jumpTo(a, v, name.startsWith("moving") ? 500 : 1100);
      const pass = ok && await page.evaluate((src, arg) => { window.__n = arg; window.__e = arg; window.__k = arg; return !!(new Function("return (" + src + ")()"))(); }, check.toString(), arg);
      rec(cur, pass && errors.length === before, !ok ? "button missing" : errors.slice(before).join(" | "));
      if (["hub1", "hub4", "desk", "fight-regulator", "boss", "reward", "end-win", "end-goal", "ending-full-0", "ending-alone-4", "homepre4", "bosscard"].indexOf(name) >= 0) await shot("r" + r + "-" + name);
      if (name === "moving") await L.sleep(300);
    }
    /* leave transient overlays tidy */
    await jumpTo("go", "title", 300);
  }

  /* 3. the other screens */
  for (const [v, sel] of [["title", "#screen-title.on"], ["seats", "#screen-exec.on"], ["cardfile", "#screen-cardfile.on"], ["lounge", "#screen-boardroom.on"], ["history", "#screen-history.on"], ["howto", "#overlay.on, #screen-tutorial.on, .htp, [id*=howto]"]]) {
    cur = "go:" + v; const before = errors.length; await jumpTo("go", v, 700);
    const pass = await page.evaluate((sel) => !!document.querySelector(sel), sel);
    rec(cur, pass && errors.length === before, errors.slice(before).join(" | ")); await shot("go-" + v);
  }

  /* 4. faces: every opponent in code */
  cur = "faces"; await openMenu("faces");
  const faceIds = await page.evaluate(() => Object.keys(LD.OPPONENTS));
  for (const id of faceIds) {
    cur = "face:" + id; const before = errors.length;
    await openMenu("faces"); const ok = await act("face", id); await L.sleep(900);
    const got = await page.evaluate(() => { const fg = LD.devApi.state() && LD.devApi.state().fy && LD.devApi.state().fy.fight; return fg ? fg.opp : null; });
    rec(cur, ok && got === id && errors.length === before, "opp " + got + " " + errors.slice(before).join(" | "));
    if (["vale_b", "nightdesk_b", "ward_b", "ticker_b", "benny", "crowe_b"].indexOf(id) >= 0) await shot("face-" + id);
  }

  /* 5. fight tools on a live boss fight */
  cur = "fight-tools"; { const before = errors.length;
    const F = (sel) => page.evaluate((s) => { const n = document.querySelector("#dvm-fight " + s); if (!n) return false; n.click(); return true; }, sel);
    await jumpTo("rung", 10, 100); await jumpTo("boss", null, 1500);
    await L.sleep(700);
    let chip = await page.evaluate(() => { const n = document.getElementById("dvm-fight"); return !!n && n.style.display !== "none"; });
    rec("fight chip appears on a fight", chip, "");
    await page.tap('#dvm-fight [data-f="chip"]'); await L.sleep(300);
    await shot("fight-tools-open");
    const intent = await page.evaluate(() => document.getElementById("dvm-int") ? document.getElementById("dvm-int").textContent : "");
    rec("intent readout", /intent:/.test(intent) && /Scrutiny/.test(intent), intent.slice(0, 160));
    for (const p of ["idle", "attack", "block", "hit", "defeated", "paid"]) {
      await F('[data-f="pose"][data-v="' + p + '"]'); await L.sleep(150);
      const got = await page.evaluate(() => { const n = document.querySelector("#door .sc-opp, #door .sd-opp"); return n ? n.getAttribute("data-pose") : null; });
      rec("pose " + p, got === p, "got " + got);
      if (p === "attack" || p === "defeated") await shot("fight-pose-" + p);
    }
    await F('[data-f="cycle"]'); await L.sleep(150);
    const god = await page.evaluate(() => {
      const s0 = JSON.parse(JSON.stringify(LD.devApi.state())); const fg = s0.fy.fight; fg.comp.cur = 1; fg.block = 0;
      const out = {};
      document.querySelector('#dvm-fight [data-f="god"]').click();
      const w = LD.fightEndRound(JSON.parse(JSON.stringify(s0)));
      out.godKo = !!(w && w.ko); out.godComp = w && w.state && w.state.fy.fight.comp ? w.state.fy.fight.comp.cur : null;
      document.querySelector('#dvm-fight [data-f="god"]').click();
      const n = LD.fightEndRound(JSON.parse(JSON.stringify(s0))); out.offKo = !!(n && n.ko); out.intent = LD.fightIntent(s0).label + " " + LD.fightIntent(s0).n;
      return out;
    });
    rec("god mode: no knock-out and Composure stays at 1 or more", god.godKo === false && god.godComp >= 1, JSON.stringify(god));
    await F('[data-f="draw"]'); await L.sleep(300);
    const dv = await page.evaluate(() => { const b = document.querySelector('#dvm [data-a="draw"]'); return b ? b.getAttribute("data-v") : null; });
    rec("draw-a-card list opens", !!dv, "");
    const hb = await page.evaluate(() => LD.devApi.state().fy.fight.hand.length);
    await act("draw", dv); await L.sleep(300);
    const hand = await page.evaluate((id) => { const s = LD.devApi.state(), f = s.fy; return { n: f.fight.hand.length, has: f.fight.hand.some((u) => f.deck.some((c) => c.u === u && c.id === id)) }; }, dv);
    rec("drawn card (" + dv + ") is in hand", hand.has && hand.n === hb + 1, JSON.stringify(hand));
    await page.evaluate(() => LD.devMenu.close()); await L.sleep(500);
    await F('[data-f="win"]'); await L.sleep(500);
    const w = await page.evaluate(() => { const fg = LD.devApi.state().fy.fight; return fg && fg.done && fg.done.win; });
    rec("instant win", !!w, ""); await shot("fight-instant-win");
    await jumpTo("rung", 10, 100); await jumpTo("boss", null, 1500); await L.sleep(600);
    await F('[data-f="lose"]'); await L.sleep(500);
    const l = await page.evaluate(() => { const fg = LD.devApi.state().fy.fight; return fg && fg.done && !fg.done.win; });
    rec("instant lose", !!l, ""); await shot("fight-instant-lose");
    rec("fight tools: no page errors", errors.length === before, errors.slice(before).join(" | "));
  }

  /* 6. the card gallery: every card at full size */
  cur = "cards"; { const before = errors.length;
    await openMenu("cards"); const total = await page.evaluate(() => LD.CARDS.length); let bad = [];
    for (let i = 0; i < total; i++) {
      const got = await page.evaluate(() => { const m = document.querySelector("#dvm .dvm-meta b"), c = document.querySelector("#dvm-cardbox > *"); const r = c ? c.getBoundingClientRect() : null; return { id: m ? m.textContent : null, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0 }; });
      if (!got.id || got.w < 180 || got.h < 250) bad.push(got.id + ":" + got.w + "x" + got.h);
      if (i === 0 || i === 70) await shot("card-" + i);
      await act("cnext"); await L.sleep(15);
    }
    rec("every card renders at full size (" + total + ")", bad.length === 0, bad.slice(0, 5).join(","));
    const types = await page.evaluate(() => [...document.querySelectorAll('#dvm [data-a="ctype"]')].map((b) => b.getAttribute("data-v")).filter(Boolean));
    await act("ctype", types[0]); const n1 = await page.evaluate(() => +document.querySelector("#dvm .dvm-note").textContent.match(/^(\d+) of/)[1]);
    await act("crung", 10); const n2 = await page.evaluate(() => +document.querySelector("#dvm .dvm-note").textContent.match(/^(\d+) of/)[1]);
    rec("card filters by type (" + types[0] + ": " + n1 + ") and rung 10 narrows it (" + n2 + ")", n1 > 0 && n1 < total && n2 <= n1, "");
    await act("ctype", ""); await act("crung", 0); await act("cgr", 3); await act("cup", 1); await L.sleep(100); await shot("card-star3-up");
    rec("cards: no page errors", errors.length === before, errors.slice(before).join(" | "));
  }

  /* 7. the plate viewer */
  cur = "plates"; { const before = errors.length;
    await openMenu("plates"); await L.sleep(800);
    const cats = await page.evaluate(() => (LD.devMenu.state.plate.cat, [...document.querySelectorAll('#dvm [data-a="pcat"]')].map((b) => b.getAttribute("data-v"))));
    let seen = 0, badImg = [];
    for (const c of cats) {
      await act("pcat", c); await L.sleep(80);
      const n = await page.evaluate(() => +((document.querySelector("#dvm .dvm-meta").textContent.match(/\/ (\d+)$/) || [])[1] || 0));
      const steps = Math.min(n, 3);
      for (let i = 0; i < steps; i++) {
        await L.sleep(120);
        const g = await page.evaluate(() => { const im = document.getElementById("dvm-plate-img"), m = document.querySelector("#dvm .dvm-meta b"); return { ok: !!im && im.complete && im.naturalWidth > 0, name: m ? m.textContent : "" }; });
        if (!g.ok) badImg.push(c + ":" + g.name); seen++; await act("pnext");
      }
    }
    rec("plate viewer steps through " + cats.length + " groups (" + seen + " plates sampled, image + file name each)", badImg.length === 0 && cats.length >= 8, badImg.slice(0, 4).join(","));
    const mf = await page.evaluate(() => fetch("assets/dev/manifest.json").then((r) => r.json()).then((m) => m.files.length));
    const sumCats = await page.evaluate(() => [...document.querySelectorAll('#dvm [data-a="pcat"]')].reduce((a, b) => a + (+b.textContent.match(/(\d+)$/)[1]), 0));
    rec("plate groups cover the whole manifest (" + mf + ")", sumCats === mf, sumCats + " vs " + mf);
    await act("pcat", "Windows (stages 1-4)"); await shot("plates-window"); await act("pcat", "Ending plates"); await shot("plates-ending");
    rec("plates: no page errors", errors.length === before, errors.slice(before).join(" | "));
  }

  /* 8. restore my real save */
  cur = "restore";
  await openMenu("save"); await shot("save-tab");
  await act("restore"); await L.sleep(200); await act("restore");
  await page.waitForNavigation({ waitUntil: "networkidle0", timeout: 20000 }).catch(() => {}); await L.sleep(800);
  const back = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return { all: JSON.stringify(o), on: LD.devOn(), key: LD.SAVE_KEY, pill: !!document.getElementById("ld-dev-pill") }; });
  const dk = []; { const A1 = JSON.parse(back.all), B1 = JSON.parse(realKeys); for (const k of new Set([...Object.keys(A1), ...Object.keys(B1)])) if (!/^lastDividend\.dev\./.test(k) && !/^lastDividend\.dev\./.test(k)) if (A1[k] !== B1[k]) dk.push(k + (A1[k] === undefined ? " (missing now)" : B1[k] === undefined ? " (extra now)" : " (changed)")); }
  rec("restore puts every real key back exactly", dk.length === 0 && !back.on && back.key === "lastDividend.v1" && !back.pill, back.on + " " + back.key + dk.join(", "));

  /* 9. the seven-tap gesture (title logo, then the rung plaque) */
  cur = "open:gesture"; await page.goto(origin, { waitUntil: "networkidle0" }); await L.sleep(500);
  for (let i = 0; i < 6; i++) { await page.tap(".jy-word"); await L.sleep(120); }
  let off = await page.evaluate(() => LD.devOn()); rec("six taps do not open dev", !off, "");
  await L.sleep(1300); for (let i = 0; i < 6; i++) { await page.tap(".jy-word"); await L.sleep(120); }
  off = await page.evaluate(() => LD.devOn()); rec("six more (slow) taps do not open dev either", !off, "");
  await L.sleep(1300);
  const nav = page.waitForNavigation({ waitUntil: "networkidle0", timeout: 20000 }).catch(() => {});
  for (let i = 0; i < 7; i++) { await page.tap(".jy-word"); await L.sleep(120); }
  await nav; await L.sleep(800);
  const g = await page.evaluate(() => ({ on: LD.devOn(), pill: !!document.getElementById("ld-dev-pill"), key: LD.SAVE_KEY }));
  rec("seven quick taps on the title logo turn dev on", g.on && g.pill && g.key.indexOf("dev") > 0, JSON.stringify(g));
  await page.evaluate(() => { LD.devDisable(); }); 
  /* the plaque: a real run's hub */
  cur = "open:plaque"; await page.goto(origin, { waitUntil: "networkidle0" });
  await page.evaluate((r) => { localStorage.setItem("lastDividend.v1", r); }, REAL); await page.goto(origin, { waitUntil: "networkidle0" }); await L.sleep(500);
  const plaque = await page.evaluate(() => {
    const ex = LD.EXECUTIVES[0].id, m = JSON.parse(localStorage.getItem("lastDividend.v1")); m.ladderSeen = {}; localStorage.setItem("lastDividend.v1", JSON.stringify(m));
    LD.goLadderHome(ex); return !!document.querySelector("#screen-ladder .ld-head");
  });
  if (plaque) {
    const nav2 = page.waitForNavigation({ waitUntil: "networkidle0", timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 7; i++) { await page.tap("#screen-ladder .ld-head"); await L.sleep(120); }
    await nav2; await L.sleep(800);
    const g2 = await page.evaluate(() => ({ on: LD.devOn(), pill: !!document.getElementById("ld-dev-pill") }));
    rec("seven quick taps on the rung title plaque turn dev on", g2.on && g2.pill, JSON.stringify(g2));
  } else rec("seven quick taps on the rung title plaque turn dev on", false, "no plaque on the home screen (goLadderHome not callable here)");
  await page.evaluate(() => { LD.devDisable(); });
  rec("page errors overall", errors.length === 0, errors.slice(0, 6).join(" | "));

  const failed = results.filter((x) => !x.ok);
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ vp: VPN, total: results.length, failed: failed.length, results }, null, 1));
  console.log("DEV MENU " + VPN + ": " + (results.length - failed.length) + "/" + results.length + " ok; " + errors.length + " page errors");
  failed.forEach((f) => console.log("  FAIL " + f.name + " " + (f.note || "")));
  await browser.close(); server.close(); process.exit(failed.length || errors.length ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(2); });
