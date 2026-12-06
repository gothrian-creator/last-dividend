#!/usr/bin/env node
"use strict";
/* 1978 ladder bosses: play each fight from a real 4-quarter run with four home jobs (the Q4 job finishes
   before the door), once with the home's rooms on and once with them off (LD.LADDER_POWERS_OFF). The fight
   bot is greedy. Rewards use a best-of-three picker (the realistic player); REWARD=first keeps the old
   take-the-first-card rule. Typical-player grades (diversions earned on earlier rungs, spent on Talking
   Points / No Comment) ride on the File. At the door: Loomis is unchanged (already max after three jobs);
   Ike's Air often reaches Lv 2.
   N=200 node tests/ladder-boss-sim.js
   S2= / S3= override Loomis's / Ike's Scrutiny
   GRID=24,28,32,... sweeps S
   CHEESE=1 also runs the 4 Talking Point + 2 Externalize + 2 Layoff File, rooms off */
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

/* Diversions in hand before this rung (one clean first clear of each earlier year). Spent on the starter pair. */
const DIV_BEFORE = [0, 0, 48, 117, 204, 311, 418, 525, 664, 803, 942];
function typGrades(rung) {
  let b = DIV_BEFORE[rung] || 0; const g = {};
  [["talking", 2, 50], ["nocomment", 2, 50], ["talking", 3, 200], ["nocomment", 3, 200]].forEach((step) => {
    if (b >= step[2]) { b -= step[2]; g[step[0]] = step[1]; }
  });
  return g;
}
function cardValue(id) {
  const c = LD.cardDef(id); if (!c || c.t === "Curse") return 0;
  const cost = Math.max(0.6, c.cost || 0), cashPen = c.cash ? c.cash * 0.25 : 0;
  return ((c.p || 0) + 0.6 * (c.d || 0) + (c.draw || 0) * 2 + (c.sp === "cancel" ? 4 : 0) + (c.gain || 0) * 0.3 - cashPen) / cost + (c.cost ? 0 : 1);
}
function pickReward(cards) {
  if (!cards || !cards.length) return null;
  if ((process.env.REWARD || "smart") === "first") return cards[0];
  let best = null, bv = 0;
  cards.forEach((id) => { const v = cardValue(id); if (v > bv) { bv = v; best = id; } });
  return bv >= 4.4 ? best : null;
}

const origCreate = LD.createRun;
LD.createRun = function (opts) {
  opts = Object.assign({}, opts);
  if (LD._simLoadout) opts.loadout = LD._simLoadout;
  if (LD._simGrades !== undefined) opts.grades = LD._simGrades;
  else if (opts.ladder && opts.ladder.rung && !opts.grades) opts.grades = typGrades(opts.ladder.rung);
  return origCreate(opts);
};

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

function runCell(rung, sVal, opts) {
  opts = opts || {};
  const id = rung === 2 ? "loomis" : "rourke";
  const keep = LD.LADDER_PACKETS[id].s;
  if (sVal != null) LD.LADDER_PACKETS[id].s = sVal;
  const modes = opts.modes || ["on", "off"];
  const res = {}; modes.forEach((m) => { res[m] = { n: 0, win: 0, left: 0, dealt: 0, un: 0, co: 0 }; });
  let reached = 0, tried = 0;
  LD._simLoadout = opts.loadout || null;
  LD._simGrades = opts.grades !== undefined ? opts.grades : undefined;
  const n = opts.n || N;
  const pick = opts.pickCard === undefined ? pickReward : opts.pickCard;
  for (let i = 0; i < n; i++) {
    tried++;
    const s0 = eraDrive(LD, {
      seed: (opts.seedPrefix || "lb-") + rung + "-" + i, exec: EX[i % 6], style: "crush",
      ladder: { rung }, level: rung, homeBuild: opts.homeBuild !== false,
      homeOrder: ["air", "food", "water", "power"].sort((a, b) => (a === "power" ? -1 : 0) - (b === "power" ? -1 : 0)),
      takeCards: true, pickCard: pick,
      stop: "fight:" + (rung === 2 ? "loomis_b" : "ike_b,june_r3")
    });
    if (!s0) continue;
    reached++;
    if (!res.rooms) res.rooms = { n: 0, water: 0, air: 0, power: 0, food: 0 };
    const co0 = s0.house && s0.house.era && s0.house.era.company;
    if (co0) { res.rooms.n++; ["water", "air", "power", "food"].forEach((k) => { res.rooms[k] += (co0[k].lv | 0); }); }
    for (const mode of modes) {
      LD.LADDER_POWERS_OFF = mode === "off";
      let st = JSON.parse(JSON.stringify(s0));
      if (mode === "off") {
        const fg = st.fy.fight;
        fg.draw = fg.hand.concat(fg.draw); fg.hand = []; fg.inf = LD.DOOR.INF;
        for (let k = 0; k < LD.DOOR.HAND; k++) if (fg.draw.length) fg.hand.push(fg.draw.shift());
      }
      const u0 = st.unrest, c0 = st.collapse, max = st.fy.fight.max;
      st = playFight(st);
      const fg = st.fy.fight, R = res[mode];
      R.n++; if (fg.done && fg.done.win) R.win++;
      R.left += fg.scrut; R.dealt += max - fg.scrut; R.un += st.unrest - u0; R.co += st.collapse - c0;
    }
    LD.LADDER_POWERS_OFF = false;
  }
  LD._simLoadout = null; LD._simGrades = undefined;
  LD.LADDER_PACKETS[id].s = keep;
  return { reached, tried, res, s: sVal != null ? sVal : keep, tsk: LD.LADDER_PACKETS[id].tsk };
}
function line(tag, out, note) {
  console.log(tag + " S " + out.s + " / TS " + out.tsk + " / R " + (out.s + 3 * out.tsk) + (note ? " · " + note : "") + " · reached the boss in " + out.reached + "/" + out.tried + " runs");
  Object.keys(out.res).forEach((m) => {
    const R = out.res[m]; if (!R.n) return;
    console.log("  rooms " + m.padEnd(3) + " win " + R.win + "/" + R.n + " (" + Math.round(100 * R.win / R.n) + "%)  avg Scrutiny left " + (R.left / R.n).toFixed(1) + "  avg dealt " + (R.dealt / R.n).toFixed(1) + "  meters +" + (R.un / R.n).toFixed(1) + " unrest, +" + (R.co / R.n).toFixed(1) + " collapse");
  });
  if (out.res.rooms && out.res.rooms.n) {
    const R = out.res.rooms;
    console.log("  rooms at the door  water " + (R.water / R.n).toFixed(2) + "  air " + (R.air / R.n).toFixed(2) + "  power " + (R.power / R.n).toFixed(2) + "  food " + (R.food / R.n).toFixed(2));
  }
}

const CHEESE = ["talking", "talking", "talking", "talking", "externalize", "externalize", "layoff", "layoff"];

function cheeseCell(rung, s) {
  return runCell(rung, s, {
    loadout: CHEESE, grades: {}, homeBuild: true, modes: ["off"], seedPrefix: "ch-",
    pickCard: function () { return null; }
  });
}
if (process.env.GRID) {
  const grid = (process.env.GRID === "1" ? "24,26,28,30,32,34,36,38,40" : process.env.GRID).split(",").map(Number);
  for (const rung of [2, 3]) {
    for (const s of grid) {
      line(rung === 2 ? "Ned Loomis (rung 2)" : "Ike Rourke (rung 3)", runCell(rung, s), "best-of-three typ");
      if (process.env.CHEESE) line(rung === 2 ? "Ned Loomis CHEESE" : "Ike Rourke CHEESE", cheeseCell(rung, s), "4 Talking Point + 2 Externalize + 2 Layoff · rooms off, no reward picks");
    }
  }
} else {
  for (const rung of [2, 3]) {
    const id = rung === 2 ? "loomis" : "rourke";
    line(rung === 2 ? "Ned Loomis (rung 2)" : "Ike Rourke (rung 3)", runCell(rung, LD.LADDER_PACKETS[id].s), "best-of-three typ File");
  }
  if (process.env.CHEESE !== "0") {
    for (const rung of [2, 3]) {
      const id = rung === 2 ? "loomis" : "rourke";
      line(rung === 2 ? "Ned Loomis CHEESE" : "Ike Rourke CHEESE", cheeseCell(rung, LD.LADDER_PACKETS[id].s), "4 Talking Point + 2 Externalize + 2 Layoff · rooms off, no reward picks");
    }
  }
}
