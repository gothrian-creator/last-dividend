#!/usr/bin/env node
"use strict";
/* 1978 ladder bosses: play each boss fight from a real run (the shared driver builds the home and takes rewards to Q4),
   once with the home's rooms on and once with them off (LD.LADDER_POWERS_OFF), with a greedy bot.
   N=200 node tests/ladder-boss-sim.js   ·   S2= / S3= override Loomis's / Ike's Scrutiny */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "tests/run-tests.js"), "utf8");
const JS_NAMES = JSON.parse(src.match(/const JS_NAMES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
const elStub = { style: { setProperty() {}, getPropertyValue() { return ""; } }, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, getBoundingClientRect() { return {}; } };
const ctx = { console, setTimeout, clearTimeout, module: { exports: {} }, exports: {}, addEventListener() {}, removeEventListener() {}, requestAnimationFrame() { return 0; }, innerWidth: 1280, innerHeight: 800, visualViewport: { addEventListener() {} }, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; }, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
ctx.globalThis = ctx; ctx.window = ctx;
ctx.document = { documentElement: elStub, body: elStub, getElementById: () => elStub, querySelector: () => elStub, querySelectorAll: () => [], createElement: () => elStub, addEventListener() {} };
vm.createContext(ctx);
for (const n of JS_NAMES) vm.runInContext(fs.readFileSync(path.join(ROOT, "src/js", n), "utf8"), ctx, { filename: n });
const LD = ctx.LD; LD.HOUSE_RULES = true;
const eraDrive = new Function("module", fs.readFileSync(path.join(ROOT, "tests/era-driver.js"), "utf8") + "; return eraDrive;")(undefined);
const N = +(process.env.N || 120), EX = ["mara", "reid", "imani", "julian", "soren", "cassius"];
if (process.env.S2) LD.LADDER_PACKETS.loomis.s = +process.env.S2;
if (process.env.S3) LD.LADDER_PACKETS.rourke.s = +process.env.S3;

/* Greedy bot: Pressure first; block only what would get through; never settle (off against the boss). */
function playFight(st) {
  let guard = 0;
  while (st.fy.fight && !st.fy.fight.done && guard++ < 200) {
    const fg = st.fy.fight, it = LD.fightIntent(st);
    const through = it ? Math.max(0, it.n - fg.block) : 0;
    const infos = fg.hand.map((u) => LD.fightCardInfo(st, u)).filter((i) => i && !i.why && i.id !== "c_subpoena");
    let best = null, bs = 0;
    infos.forEach((i) => {
      const c = Math.max(0.6, i.cost || 0);
      let v = (i.p || 0) + Math.min(i.d || 0, through) * (st.unrest > 60 || st.collapse > 60 ? 1.2 : 0.7) + ((i.o.draw || 0) * 2) + (i.o.sp === "cancel" ? Math.min(through, 12) : 0) + (i.o.sp === "nextinf" ? 2 : 0);
      if (i.cash && st.cash < i.cash + 2) v = 0;
      v = v / c;
      if (v > bs) { bs = v; best = i; }
    });
    if (best) { const r = LD.fightPlay(st, best.u); if (r.ok) { st = r.state; continue; } }
    st = LD.fightEndRound(st).state;
  }
  return st;
}
function atBoss(seed, ex, rung) {
  const opp = rung === 2 ? "loomis_b" : "ike_b,june_r3";
  const s = eraDrive(LD, { seed, exec: ex, style: "crush", ladder: { rung }, level: rung, homeBuild: true, homeOrder: ["air", "food", "water", "power"].sort((a, b) => (a === "power" ? -1 : 0) - (b === "power" ? -1 : 0)), takeCards: true, stop: "fight:" + opp });
  return s;
}
for (const rung of [2, 3]) {
  const P = LD.LADDER_PACKETS[rung === 2 ? "loomis" : "rourke"], tag = (rung === 2 ? "Ned Loomis (rung 2" : "Ike Rourke (rung 3") + ", S " + P.s + " / TS " + P.tsk + " / R " + (P.s + 3 * P.tsk) + ")";
  const res = { on: { n: 0, win: 0, left: 0, dealt: 0, un: 0, co: 0 }, off: { n: 0, win: 0, left: 0, dealt: 0, un: 0, co: 0 } };
  let reached = 0, tried = 0;
  for (let i = 0; i < N; i++) {
    tried++;
    let s0 = atBoss("lb-" + rung + "-" + i, EX[i % 6], rung);
    if (!s0) continue;
    reached++;
    for (const mode of ["on", "off"]) {
      LD.LADDER_POWERS_OFF = mode === "off";
      let st = JSON.parse(JSON.stringify(s0));
      /* the hand at round 1 was drawn with the rooms on (Pantry draw): redraw for the off case */
      if (mode === "off") { const fg = st.fy.fight; fg.draw = fg.hand.concat(fg.draw); fg.hand = []; fg.inf = LD.DOOR.INF; fg.draw.splice(0, 0); for (let k = 0; k < LD.DOOR.HAND; k++) fg.hand.push(fg.draw.shift()); }
      const u0 = st.unrest, c0 = st.collapse, max = st.fy.fight.max;
      st = playFight(st);
      const fg = st.fy.fight, R = res[mode];
      R.n++; if (fg.done && fg.done.win) R.win++;
      R.left += fg.scrut; R.dealt += max - fg.scrut; R.un += st.unrest - u0; R.co += st.collapse - c0;
    }
    LD.LADDER_POWERS_OFF = false;
  }
  console.log(tag + " · run deck" + " · reached the boss in " + reached + "/" + tried + " runs");
  ["on", "off"].forEach((m) => { const R = res[m]; if (!R.n) return;
    console.log("  rooms " + m.padEnd(3) + " win " + R.win + "/" + R.n + " (" + Math.round(100 * R.win / R.n) + "%)  avg Scrutiny left " + (R.left / R.n).toFixed(1) + "  avg dealt " + (R.dealt / R.n).toFixed(1) + "  meters +" + (R.un / R.n).toFixed(1) + " unrest, +" + (R.co / R.n).toFixed(1) + " collapse"); });
}
