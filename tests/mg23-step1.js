#!/usr/bin/env node
/* MG-23 Step 1 (rungs 1-3): engine checks for fightCtx, the rung pools, RUNG_TUNE, SETTLE(r), Composure and KO,
   plus the KO-text lint over the seated result card. node tests/mg23-step1.js */
"use strict";
const { LD } = require("./mg23-load.js");
let fails = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fails++; console.log("FAIL " + msg); } }
const clone = (x) => JSON.parse(JSON.stringify(x));
function run(rung, q, o) {
  const st = LD.createRun(Object.assign({ seed: "mg23-" + rung + "-" + q, executiveId: "mara", rating: 0, perks: [], packs: [], level: rung, ladder: { rung } }, o || {}));
  st.turn = q; return st;
}
function fightAt(rung, q, enc, o) { const st = run(rung, q, o); LD.fyStartEncounter(st, enc || "regulator", {}); return st; }

/* ---- fightCtx and the pools ---- */
const st13 = run(1, 3);
ok(JSON.stringify(LD.fightCtx(st13)) === JSON.stringify({ rung: 1, era: 1, band: 3 }), "fightCtx {rung, era, band}");
const REG = Object.keys(LD.OPPONENTS).filter((id) => { const o = LD.OPPONENTS[id]; return o.act === 1 && !o.boss && o.base !== "hearing"; });
const pool = (st) => REG.filter((id) => LD.oppEligible(st, id)).sort().join(",");
ok(pool(run(1, 1)) === "benny,dunn,grace,moretti,odell", "rung 1 pool " + pool(run(1, 1)));
ok(pool(run(2, 1)) === "benny,dunn,grace,june,mickey,moretti,odell,pops", "rung 2 pool " + pool(run(2, 1)));
ok(pool(run(3, 1)) === "dunn,grace,june,mickey,moretti,odell,pops", "rung 3 pool (Grace extended to 3) " + pool(run(3, 1)));
const j3 = run(3, 2); j3.fy.fates = { june: { how: "crushed", q: 1 } };
ok(LD.bossOpp(j3, "rourke") === "june_r3" && pool(j3).split(",").indexOf("june") === -1, "June in Ike's chair leaves the regular pool");
[1, 2, 3].forEach((r) => {
  const bases = {}; REG.filter((id) => LD.oppEligible(run(r, 1), id)).forEach((id) => { bases[LD.OPPONENTS[id].base] = 1; });
  ok(["regulator", "rival", "protest", "journalist"].every((b) => bases[b]), "rung " + r + " has a face for every base");
  const j = run(r, 1); j.fy.fates = { june: { how: "crushed" } };
  const b2 = {}; REG.filter((id) => LD.oppEligible(j, id)).forEach((id) => { b2[LD.OPPONENTS[id].base] = 1; });
  ok(b2.journalist, "rung " + r + " keeps a journalist even with June in the chair");
});
ok(LD.OPPONENTS.odell.travel === "stays" && LD.OPPONENTS.pops.travel === "stays" && LD.OPPONENTS.dunn.travel === "visits" && LD.OPPONENTS.dunn.era === 1, "travel and era tags");
/* every pick across 3 rungs x 4 quarters x 12 seeds x 4 encounters is eligible (the door assertion never has to fire) */
let picks = 0, bad = 0;
[1, 2, 3].forEach((r) => [1, 2, 3, 4].forEach((q) => ["regulator", "rival", "protest", "journalist"].forEach((enc) => { for (let s = 0; s < 12; s++) {
  const st = LD.createRun({ seed: "pk" + r + q + enc + s, executiveId: "mara", rating: 0, perks: [], packs: [], level: r, ladder: { rung: r } }); st.turn = q;
  const fg = LD.fyStartEncounter(st, enc, {}); picks++; if (!fg.opp || !LD.oppEligible(st, fg.opp) || fg.ctx.assertFail) bad++;
} })));
ok(bad === 0, "every face at the door is rung-eligible (" + picks + " picks, " + bad + " bad)");
/* the assertion re-picks a face that slipped through */
const sa = run(1, 2); const fga = LD.fyStartEncounter(sa, "regulator", {}); fga.opp = "mickey"; fga.ctx = null;
LD.fightTune(sa, fga); ok(fga.ctx.assertFail === "mickey" && fga.opp !== "mickey" && LD.oppEligible(sa, fga.opp), "door assertion re-picks an out-of-range face (" + fga.opp + ")");

/* ---- RUNG_TUNE ---- */
[1, 2, 3].forEach((r) => [1, 2, 3, 4].forEach((q) => {
  const st = fightAt(r, q, "regulator"), fg = st.fy.fight, T = LD.RUNG_TUNE[r], tut = r === 1 && q === 1;
  ok(fg.ctx.rung === r && fg.ctx.band === q, "ctx on the fight r" + r + " q" + q);
  ok(fg.max === (tut ? 7 : T.scrut[q - 1]), "Scrutiny r" + r + " q" + q + " = " + fg.max);
  ok(fg.rounds === (tut ? 1 : LD.DOOR.ROUNDS), "rounds r" + r + " q" + q + " = " + fg.rounds);
  ok(fg.comp && fg.comp.max === T.bar && fg.comp.tut === tut, "bar r" + r + " q" + q);
  if (tut) ok(fg.intent.n === 3, "the tutorial knock stays plain (intent 3)");
  if (!tut && q === 1) ok(fg.intent.n === T.intent, "Q1 on rung " + r + " opens at the target intent " + T.intent + " (" + fg.intent.n + ")");
  ok(Math.abs(LD.settleRate(st) - 0.5 / T.g) < 1e-9 && LD.fightSettleCost(st) === Math.max(1, Math.ceil(fg.scrut * 0.5 / T.g)), "SETTLE(r) = 0.5 / g(r) at rung " + r);
}));
ok(Math.round(2.3 * 4) === 9 && Math.round(2.3 * 5) === 12 && Math.round(2.3 * 6) === 14, "bars = round(2.3 x intent)");
ok(LD.LADDER_PACKETS.loomis.s === 23 && LD.LADDER_PACKETS.rourke.s === 35 && LD.BOSS_BAR.loomis === 12 && LD.BOSS_BAR.rourke === 18, "boss packets 23 / 35, bars 12 / 18");
const lb = fightAt(2, 4, "loomis"), lfg = lb.fy.fight;
ok(lfg.boss === "loomis" && lfg.comp.max === 12 && lfg.max >= 23 && LD.fightVenue(lfg) === "away", "Loomis door: bar 12, S " + lfg.max + ", away");
const ib = fightAt(3, 4, "rourke"), ifg = ib.fy.fight;
ok(ifg.boss === "rourke" && ifg.comp.max === 18 && ifg.max >= 35, "Ike door: bar 18, S " + ifg.max);
const classic = LD.createRun({ seed: "cl", executiveId: "mara", rating: 0, perks: [], packs: [], level: 1 }); classic.turn = 2;
const cfg = LD.fyStartEncounter(classic, "regulator", {});
ok(!cfg.comp && !cfg.ctx && LD.settleRate(classic) === LD.DOOR.SETTLE, "the retired twelve-quarter run has no Composure, no rung tuning");

/* ---- Composure and KO ---- */
function endWith(st, setCur) { const s = clone(st), fg = s.fy.fight; fg.flags.cancel = false; fg.block = 0; const it = LD.fightIntent(s); fg.comp.cur = setCur(it.through); return { s0: s, r: LD.fightEndRound(s), thr: it.through }; }
const base = fightAt(2, 2, "regulator");
const e1 = endWith(base, (t) => t);   /* exactly lethal */
ok(e1.thr > 0 && e1.r.ok && e1.r.ko && e1.r.state.fy.fight.done && e1.r.state.fy.fight.done.ko && !e1.r.state.fy.fight.done.win && e1.r.state.fy.fight.comp.cur === 0, "KO at the exact edge: hit = Composure left (" + e1.thr + ")");
ok(e1.r.state.fy.lastFight.ko && e1.r.state.fy.fight.done.how === "walked" && e1.r.state.fy.fight.done.out === "walked", "a KO is a loss with the mechanical result 'walked'");
const um = e1.s0.unrest; ok(e1.r.state.unrest > um || e1.r.state.cash < e1.s0.cash || e1.r.state.collapse > e1.s0.collapse, "the KO hit still lands on the meters");
const e2 = endWith(base, (t) => t + 1);
ok(e2.r.ok && !e2.r.ko && e2.r.state.fy.fight.comp.cur === 1 && !e2.r.state.fy.fight.done, "one point short of lethal: no KO, Composure 1");
const tutSt = fightAt(1, 1, "regulator"); const e3 = endWith(tutSt, () => 1);
ok(!e3.r.ko && e3.r.state.fy.fight.comp.cur === 1, "the rung-1 tutorial bar never drops below 1");
const fc = LD.fightComposure(base); ok(fc && fc.max === 12 && !fc.live && fc.hit === LD.fightIntent(base).through, "fightComposure: quiet at round start");
const old = clone(base); delete old.fy.fight.comp; delete old.fy.fight.ctx;
const e4 = LD.fightEndRound(old); ok(e4.ok && !e4.ko && LD.fightComposure(e4.state) === null, "an old save's open fight without a bar plays on");
LD.COMP_ON = false; const off = fightAt(2, 2, "regulator"); LD.COMP_ON = true;
ok(!off.fy.fight.comp, "COMP_ON false: no bar");
const se = clone(base); se.cash = 999; const sr = LD.fightSettle(se); ok(sr.ok && sr.state.fy.fight.comp.cur === 12, "Settle never touches the bar");
const bs = clone(lb); bs.cash = 999; ok(!LD.fightSettle(bs).ok, "no settling with the boss");

/* ---- KO-text lint: the seated result card names the right way out ---- */
let lint = 0, lintBad = [];
const OUTS = { win: (s) => { s.fy.fight.scrut = 0; return LD.fightPlay ? s : s; }, };
function finish(st, kind) {
  let s = clone(st); const fg = s.fy.fight;
  if (kind === "settle") { s.cash = 9999; return LD.fightSettle(s).state; }
  if (kind === "ko") { fg.comp.cur = 1; fg.block = 0; fg.intent.n = Math.max(fg.intent.n, 6); return LD.fightEndRound(s).state; }
  if (kind === "time") { fg.comp.cur = 999; fg.round = fg.rounds; return LD.fightEndRound(s).state; }
  if (kind === "win") { fg.scrut = 1; fg.hand = []; const card = s.fy.deck.filter((c) => c.id === "talking")[0]; fg.hand = [card.u]; fg.inf = 9; return LD.fightPlay(s, card.u).state; }
}
for (const r of [1, 2, 3]) for (const q of [2, 3]) for (const enc of ["regulator", "rival", "protest", "journalist"]) for (const kind of ["win", "settle", "ko", "time"]) {
  const st = fightAt(r, q, enc), fg = st.fy.fight, venue = LD.fightVenue(fg), done = finish(st, kind);
  if (!done.fy.fight.done) continue;
  const h = LD.renderSeatedFight(done, {}); lint++;
  const close = (h.match(/id="df-close">([^<]*)</) || [])[1] || "";
  if (venue === "away" && /Show them out/.test(close)) lintBad.push(r + "/" + q + "/" + enc + "/" + kind + " away: " + close);
  if (venue !== "away" && /Head home/.test(close)) lintBad.push(r + "/" + q + "/" + enc + "/" + kind + " home: " + close);
  if (venue === "away" && /Show them out/.test(h)) lintBad.push(r + "/" + q + "/" + enc + "/" + kind + " away card text");
  if (venue !== "away" && /shown out/i.test(h)) lintBad.push(r + "/" + q + "/" + enc + "/" + kind + " home card says shown out");
  if (kind === "ko" && done.fy.fight.done.ko && !/KNOCKED OUT/.test(h)) lintBad.push(r + "/" + q + "/" + enc + " KO card has no KNOCKED OUT stamp");
}
for (const [b, r] of [["loomis", 2], ["rourke", 3]]) for (const kind of ["win", "ko", "time"]) {
  const st = fightAt(r, 4, b), h = LD.renderSeatedFight(finish(st, kind), {}); lint++;
  if (/Show them out/.test(h)) lintBad.push(b + "/" + kind + " boss card says Show them out");
}
ok(lint > 60 && lintBad.length === 0, "KO-text lint over " + lint + " result cards: " + (lintBad.slice(0, 6).join("; ") || "clean"));

/* ---- plates, riders, static lint ---- */
const miss = LD.awayMissingPlates();
ok(!LD.PLACES_V5 || miss.length === 0, "PLACES_V5 may not flip while away plates are missing: " + miss.join(", "));
ok(LD.awayPlateFor("pops") && LD.awayPlateFor("pops").bg === LD.BOSS_PLATE.rourke.bg, "Pops and Ike share the steelgate plate");
ok(LD.BOSS_PLATE.crash && LD.BOSS_PLATE.crash.rim === 560 && LD.awayArtHas("crash"), "the Ticker's crash-floor plate is wired (rung 4, 2008)");
const fs = require("fs"), path = require("path"), ROOT = path.resolve(__dirname, "..");
["loomis-bg", "loomis-fg", "ike-bg", "ike-fg"].forEach((n) => ok(fs.existsSync(path.join(ROOT, "assets/fight/away", n + ".webp")), "plate file " + n + ".webp"));
Object.keys(LD.RIDER).forEach((k) => ok(LD.RIDER[k].length <= 26 && !/\b(Block|Guard)\b/.test(LD.RIDER[k]), "rider " + k + " <= 26 chars, no hard-coded Block/Guard"));
ok(LD.riderFor({ k: "zz", rtext: "an extremely long rider text that would never fit on the slip" }).length <= 26, "rider fallback is cut to 26");
const css = fs.readFileSync(path.join(ROOT, "src/css/style.css"), "utf8"), v3css = css.slice(css.indexOf("MG-23 Step 1 (2026-12-10): seated fight"));
ok(v3css.length > 1000 && !/:hover/.test(v3css), "v3 CSS has no hover states");
const tr = v3css.match(/transition:[^;]+;/g) || [], kf = v3css.match(/@keyframes[^{]+\{([^}]+\}[^}]*)+\}/g) || [];
ok(tr.every((t) => /^transition: (transform|opacity)[^,]*(, (transform|opacity)[^,]*)*;$/.test(t)), "v3 transitions touch only transform / opacity: " + tr.join(" "));
ok(kf.every((k) => !/(?:^|[{;\s])(?!opacity|transform)[a-z-]+\s*:/.test(k.replace(/@keyframes[^{]+\{/, "").replace(/(from|to|\d+%)\s*\{/g, "{"))), "v3 keyframes animate only opacity / transform");
const anims = (v3css.match(/animation:\s*([a-zA-Z-]+)/g) || []).map((x) => x.split(/:\s*/)[1]).filter((n) => n !== "none");
ok(anims.every((n) => n === "cmPulse" || n === "sdSlipFire"), "v3 uses only its own opacity / transform keyframes: " + anims.join(","));

console.log((fails ? "FAILED " + fails + " / " : "OK ") + n + " checks");
process.exit(fails ? 1 : 0);
