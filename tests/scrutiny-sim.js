#!/usr/bin/env node
"use strict";
/* MG-14 P5: Board Scrutiny sim matrix. Reuses the house-sim driver (3 policies × 3 fight styles × N seeds, 6 execs).
   CFG=default,d2,d3,money,public,law,wall,mixed (comma list)   N=seeds per style (216 → 324 runs per exec)
   FROM/TO = seed index window (for background chunks)   BS=n forces the tier (else derived from the deck)   OUT=json file */
const fs = require("fs");
const { LD, drive } = require("./house-sim.js");
const EX = ["mara", "reid", "imani", "julian", "soren", "cassius"], ST = ["any", "bribe", "crush"], POL = ["greedy", "pragmatic", "ruthless"];
const PRESET = {
  default: null,
  money: ["darkmoney", "envelope", "handshake", "sunday", "campaign", "campaign", "tab", "tab"],
  public: ["crisiscomms", "photoop", "presence", "dossier", "astro", "astro", "funded", "funded"],
  law: ["countersue", "injunction", "zoning", "discovery", "externalize", "externalize", "layoff", "layoff"],
  wall: ["crisiscomms", "injunction", "chair", "unsettled", "objection", "objection", "pause", "pause"],
  mixed: ["darkmoney", "injunction", "photoop", "zoning", "externalize", "astro", "funded", "tab"]
};
/* LOADOUT=a,b,... adds a "custom" preset (ablation probes) */
if (process.env.LOADOUT) PRESET.custom = process.env.LOADOUT.split(",");
/* config name: <preset><grade>, e.g. d3 = default deck at ★3, money3, law1. "default" = today's deck, no grades. */
function cfg(name, exec) {
  const m = /^([a-z]+?)(\d)?$/.exec(name), pre = m[1] === "d" ? "default" : m[1], g = +(m[2] || 1);
  if (!(pre in PRESET)) throw new Error("unknown preset " + name);
  const lo = PRESET[pre], ids = (lo || ["talking", "nocomment"]).concat(LD.sigFixer(exec).cards), grades = {};
  if (g > 1) ids.forEach((id) => { grades[id] = g; });
  const o = {}; if (lo) o.loadout = lo.slice(); if (g > 1) o.grades = grades;
  if (process.env.BS != null && process.env.BS !== "") o.bs = +process.env.BS;
  return o;
}
/* tuning overrides: BS_HARD=0,0.25,... BS_SCRUT=1,1,1.05,... BS_THICK=2 */
["HARD", "SCRUT", "INT"].forEach((k) => { if (process.env["BS_" + k]) LD.BS[k] = process.env["BS_" + k].split(",").map(Number); });
["THICK", "THICK_AT", "R2_AT", "WEAK", "RES", "PAY"].forEach((k) => { if (process.env["BS_" + k]) LD.BS[k] = +process.env["BS_" + k]; });
const N = +(process.env.N || 36), FROM = +(process.env.FROM || 0), TO = Math.min(N, +(process.env.TO || N));
const CFGS = (process.env.CFG || "default").split(",");
const res = {};
for (const c of CFGS) {
  const R = res[c] = { n: 0, win: 0, div: 0, bs: {}, exec: {}, pol: {}, fw: 0, fl: 0, fs: 0 };
  for (const policy of POL) for (const style of ST) for (let i = FROM; i < TO; i++) {
    const exec = EX[i % 6], o = cfg(c, exec);
    const st = drive(Object.assign({ seed: "hs2-" + policy + "-" + style + "-" + i, exec, style, policy, perks: i % 9 === 0 ? ["offshore"] : [] }, o));
    const win = !!(st && st.ended && st.ending && st.ending.kind === "win"), bs = (st && st.fy && st.fy.bs) | 0;
    R.n++; if (win) R.win++;
    R.bs[bs] = (R.bs[bs] || 0) + 1;
    const E = R.exec[exec] = R.exec[exec] || { n: 0, win: 0 }; E.n++; if (win) E.win++;
    const P = R.pol[policy] = R.pol[policy] || { n: 0, win: 0 }; P.n++; if (win) P.win++;
    if (st && st.ended) R.div += LD.computeDividends(st).total;
    const ff = st && st.fy && st.fy.fights; if (ff) { R.fw += ff.won | 0; R.fl += ff.lost | 0; R.fs += ff.settled | 0; }
  }
  const pc = (a, b) => (b ? (100 * a / b).toFixed(1) : "-") + "%";
  console.log(c.padEnd(9) + " win " + R.win + "/" + R.n + " " + pc(R.win, R.n) + "  ◈/run " + (R.div / R.n).toFixed(0) + "  fights W/L/S " + (R.fw / R.n).toFixed(2) + "/" + (R.fl / R.n).toFixed(2) + "/" + (R.fs / R.n).toFixed(2) + "  BS " + JSON.stringify(R.bs) +
    "  pol " + POL.map((p) => p[0] + pc(R.pol[p].win, R.pol[p].n)).join(" ") + "  exec " + EX.map((e) => e.slice(0, 3) + (R.exec[e] ? pc(R.exec[e].win, R.exec[e].n) : "-")).join(" "));
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(res));
