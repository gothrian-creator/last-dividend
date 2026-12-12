#!/usr/bin/env node
/* MG-23 Step 1 regression sim: the LIVE engine's rung tuning and Composure (no overlays) against the v4 sim report
   (/workspace/lw/mg23/sim/report.md). A port of the sim drive (mg23-sim-core.js) with the sim's "aware" fight policy,
   now reading the engine's own fg.comp. Regular fights: the whole ladder year per seed. Bosses: the Q4 door states,
   replayed with the live packet.
     node tests/rung-tune-sim.js            N=300 per rung (about a minute)
   env: N, RUNGS=1,2,3, STRICT=0 (report only) */
"use strict";
const m = require("./mg23-sim-core.js");
const { LD, CFG } = m; CFG.Q = 4;
const N = +(process.env.N || 300), STRICT = process.env.STRICT !== "0";
const RUNGS = (process.env.RUNGS || "1,2,3,4").split(",").map(Number);
/* sweeps: BOSSTUNE='lang:43:3:24' = id:S:TS:bar overrides the live packet for this run only */
(process.env.BOSSTUNE || "").split(",").filter(Boolean).forEach((x) => { const [id, S, TS, bar] = x.split(":"); LD.LADDER_PACKETS[id] = Object.assign({}, LD.LADDER_PACKETS[id], { s: +S, tsk: +TS }); if (bar) LD.BOSS_BAR[id] = +bar; });
const BOSS_ID = { 2: "loomis", 3: "rourke", 4: "crash", 5: "keene", 6: "lang", 7: "sorel", 8: "ward", 9: "nightdesk", 10: "vale" };
/* v4 report (aware policy, N=600): regular win %, boss win % */
const TARGET = { 1: { reg: 98.7 }, 2: { reg: 98.8, boss: 52.5 }, 3: { reg: 97.0, boss: 52.0 }, 4: { reg: 96.4, boss: 52.0 }, 5: { reg: 95.1, boss: 51.1 }, 6: { reg: 94.7, boss: 51.1 }, 7: { reg: 93.3, boss: 52.9 }, 8: { reg: 92.4, boss: 52.4 }, 9: { reg: 91, boss: 52.4, floor: 88 }, 10: { reg: 90.5, boss: 52.4, floor: 88 } };   /* rows 9-10: phase4-plan P4-05 (regular within 3 of v4 and >= 88) */   /* rows 5-6: plan rev 6 §3 sim targets (MG-33) */   /* row 4: overnight gate (live 2008 deals, bar 22), regular 96.4; boss 47-57 band centre */

function playFight(st, P) {
  let fg = st.fy.fight;
  const rec = { rung: P.rung, opp: fg.opp, boss: !!fg.boss, q: st.turn, scrut0: fg.max, rounds: fg.rounds, C: fg.comp ? fg.comp.max : 0, hits: [], mismatch: 0, warnEnd: 0, warnStart: 0, out: "" };
  let guard = 0;
  while (fg && !fg.done && guard++ < 300) {
    { const cv0 = LD.fightComposure(st); if (cv0 && cv0.lethal) rec.warnStart++; }   /* MG-36: the KO warning the player sees at the START of the round, before any card is played */
    let g2 = 0;
    while (g2++ < 40) {
      fg = st.fy.fight; const it = LD.fightIntent(st), through = it ? it.through : 0, cur = fg.comp ? fg.comp.cur : 1e9;
      const infos = fg.hand.map((u) => LD.fightCardInfo(st, u)).filter((i) => i && !i.why && i.id !== "c_subpoena");
      let best = null, bs = 0;
      infos.forEach((i) => {
        const c = Math.max(0.6, i.cost || 0), base = (st.unrest > 60 || st.collapse > 60) ? 1.2 : 0.7;
        const wD = cur - through <= 0 ? 6 : (cur - 2 * through <= 0 && fg.round < fg.rounds) ? 1.8 : base;
        let v = (i.p || 0) + Math.min(i.d || 0, through) * wD + (i.o.draw || 0) * 2 + (i.o.sp === "cancel" ? Math.min(through, 12) * wD : 0) + (i.o.sp === "nextinf" ? 2 : 0);
        if ((i.p || 0) >= fg.scrut) v += 100;
        if (i.cash && st.cash < i.cash + 2) v = 0; v /= c; if (v > bs) { bs = v; best = i; }
      });
      if (best) { const r = LD.fightPlay(st, best.u); if (r.ok) { st = r.state; fg = st.fy.fight; if (fg.done) break; continue; } }
      break;
    }
    fg = st.fy.fight; if (fg.done) break;
    const it = LD.fightIntent(st), thr = it ? it.through : 0, cv = LD.fightComposure(st);
    if (cv && cv.lethal) rec.warnEnd++;
    const c0 = fg.comp ? fg.comp.cur : 0;
    const r = LD.fightEndRound(st); st = r.state; fg = st.fy.fight;
    const L = fg.log[fg.log.length - 1], applied = L ? L.through : 0, dc = fg.comp ? c0 - fg.comp.cur : applied;
    if (applied !== thr || (fg.comp && !fg.comp.tut && dc !== Math.min(c0, applied))) rec.mismatch++;
    rec.hits.push(applied);
  }
  const d = fg.done || {};
  rec.out = d.win ? "win" : d.settled ? "settle" : d.ko ? "ko" : (st.unrest >= LD.MAX_UNREST || st.collapse >= LD.MAX_COLLAPSE) ? "meter" : "time";
  rec.left = fg.comp ? fg.comp.cur : 0; rec.played = fg.round;
  P.rec.push(rec); return st;
}
function runRung(rung) {
  const P = { rung, rec: [] }, states = [];
  m.setRung(rung);
  for (let i = 0; i < N; i++) {
    const s = m.drive("mg23-" + rung + "-4-" + i, m.EXECS[i % 6], rung, { full: true, regBot: (st) => playFight(st, P) });
    if (s && s.fy && s.fy.fight && !s.fy.fight.done && s.fy.fight.boss) states.push(s);
  }
  const reg = P.rec.slice(), boss = [];
  if (BOSS_ID[rung]) {
    const id = BOSS_ID[rung], pk = LD.LADDER_PACKETS[id], Pb = { rung, rec: boss };
    for (const s0 of states) { playFight(m.prepare(s0, id, pk.s, pk.tsk, true), Pb); LD.LADDER_POWERS_OFF = false; }
  }
  return { reg, boss };
}
const pct = (a, n) => (n ? Math.round(1000 * a / n) / 10 : 0);
let fails = 0;
function check(c, msg) { console.log((c ? "ok   " : "FAIL ") + msg); if (!c) fails++; }
const t0 = Date.now();
console.log("rung-tune-sim N=" + N + " (live engine: COMP_ON=" + LD.COMP_ON + ", packets Loomis " + LD.LADDER_PACKETS.loomis.s + " / Ike " + LD.LADDER_PACKETS.rourke.s + ")");
for (const r of RUNGS) {
  const R = runRung(r), T = LD.RUNG_TUNE[r];
  const reg = R.reg, rw = reg.filter((x) => x.out === "win").length, rko = reg.filter((x) => x.out === "ko").length, mis = reg.concat(R.boss).reduce((a, x) => a + x.mismatch, 0);
  const tut = reg.filter((x) => x.q === 1), q1 = tut[0];
  console.log("rung " + r + ": regular fights " + reg.length + ", win " + pct(rw, reg.length) + "% (v4 " + TARGET[r].reg + "), KO " + pct(rko, reg.length) + "%, bar " + T.bar + ", Q4 Scrutiny " + T.scrut[3]);
  if (process.env.OUTS) { const oc = {}; reg.forEach((x) => { const k = x.out + "/q" + x.q; oc[k] = (oc[k] || 0) + 1; }); console.log("outs", JSON.stringify(oc)); }
  check(Math.abs(pct(rw, reg.length) - TARGET[r].reg) <= 3 || (TARGET[r].floor && pct(rw, reg.length) >= TARGET[r].reg - 3), "rung " + r + " regular win % within 3 points of v4");
  if (TARGET[r].floor) check(pct(rw, reg.length) >= TARGET[r].floor, "rung " + r + " regular win % >= " + TARGET[r].floor);
  check(pct(rko, reg.length) <= 1, "rung " + r + " regular KO <= 1% (Composure is tension, not a threat)");
  check(reg.every((x) => x.C === T.bar), "rung " + r + " every regular fight has the bar " + T.bar);
  check(reg.filter((x) => x.q >= 2 && x.opp !== "brennan" && x.opp !== "dunn").every((x) => T.scrut.indexOf(x.scrut0) !== -1 || x.scrut0 === T.scrut[x.q - 1]), "rung " + r + " regular Scrutiny is the rung table");
  if (r === 1) check(tut.length > 0 && tut.every((x) => x.scrut0 === 7 && x.rounds === 1 && x.out !== "ko"), "rung 1 Q1 is the plain tutorial knock (Scrutiny 7, 1 round, no KO)");
  else check(tut.every((x) => x.scrut0 === T.scrut[0] && x.rounds === LD.DOOR.ROUNDS), "rung " + r + " Q1 is a normal " + LD.DOOR.ROUNDS + "-round fight at Scrutiny " + T.scrut[0]);
  check(mis === 0, "rung " + r + " slip through === applied hit === Composure drop (" + mis + " mismatches)");
  if (R.boss.length) {
    const b = R.boss, bw = b.filter((x) => x.out === "win").length, bko = b.filter((x) => x.out === "ko").length;
    console.log("rung " + r + " boss: " + b.length + " doors, win " + pct(bw, b.length) + "% (v4 " + TARGET[r].boss + "), KO " + pct(bko, b.length) + "%, warn " + pct(b.filter((x) => x.warnEnd > 0).length, b.length) + "% (end of round), warnings " + pct(b.filter((x) => x.warnStart > 0).length, b.length) + "% (shown at round start), bar " + b[0].C);
    if (process.env.OUTS) { const oc = {}; b.forEach((x) => { oc[x.out] = (oc[x.out] || 0) + 1; }); console.log("boss outs", JSON.stringify(oc), "left avg", (b.reduce((a, x) => a + (x.out === "win" ? 0 : x.left), 0) / Math.max(1, b.filter((x) => x.out !== "win").length)).toFixed(1)); }
    check(Math.abs(pct(bw, b.length) - TARGET[r].boss) <= 6, "rung " + r + " boss win % within 6 points of v4");
    check(pct(bko, b.length) <= 3, "rung " + r + " boss KO <= 3%");
  }
}
console.log((fails ? "FAILED " + fails : "OK") + " in " + Math.round((Date.now() - t0) / 1000) + "s");
if (STRICT && fails) process.exit(1);
