/* MG-23 Step 1: the sim harness behind tests/rung-tune-sim.js. A copy of /workspace/lw/mg23/sim/core.js (itself a copy of the MG-23
   balance sim with one patch: the o.regBot hook in drive). It loads the real src/js into a vm; nothing is written back. */
/* Last Dividend, MG-23 balance sim for ladder rungs 4-10 (and the 2008 credit trial).
   READ-ONLY against the repo: it loads the real src/js/*.js into a vm (same loader as tests/ladder-boss-sim.js), then adds the
   rungs 4-10 data, the boss moves, the era room powers and the not-yet-built MG-23 attacks as overlays inside the vm only.
   Nothing here is written back to the game.
     node balance-sim.js calib              rungs 2-3 with the live packets (must match the UI executor's numbers)
     node balance-sim.js table              the headline table: rungs 4-10, Q sweep, rooms on / off
     node balance-sim.js tune               find S per rung/Q that lands 45-55% on, 10-25% off
     node balance-sim.js credit             2008 credit trial (rungs 4-6)
     node balance-sim.js keene | ward       the two hooks
   env: REPO, N (runs per cell), Q (quarters), SIGS=wk,is,vt,es (model the unbuilt signatures), FILE=starter|typ|rich, BOT=greedy|plan */
const fs = require("fs"), path = require("path"), vm = require("vm");
const REPO = process.env.REPO || path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(REPO, "tests/run-tests.js"), "utf8");
const JS_NAMES = JSON.parse(src.match(/const JS_NAMES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
const elStub = { style: { setProperty() {}, getPropertyValue() { return ""; } }, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, getBoundingClientRect() { return {}; } };
const ctx = { console, setTimeout, clearTimeout, module: { exports: {} }, exports: {}, addEventListener() {}, removeEventListener() {}, requestAnimationFrame() { return 0; }, innerWidth: 1280, innerHeight: 800, visualViewport: { addEventListener() {} }, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; }, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
ctx.globalThis = ctx; ctx.window = ctx;
ctx.document = { documentElement: elStub, body: elStub, getElementById: () => elStub, querySelector: () => elStub, querySelectorAll: () => [], createElement: () => elStub, addEventListener() {} };
vm.createContext(ctx);
for (const n of JS_NAMES) vm.runInContext(fs.readFileSync(path.join(REPO, "src/js", n), "utf8"), ctx, { filename: n });
const LD = ctx.LD; LD.HOUSE_RULES = true;
/* Approved 2026-12-06: Externalize and Layoff cost 1◆. The live repo has landed this; overlay if a checkout has not. */
["externalize", "layoff"].forEach((id) => { const c = LD.cardDef(id); if (c && c.cost !== 1) c.cost = 1; });

const clone = (x) => JSON.parse(JSON.stringify(x));
function wrap(name, fn) { const o = LD[name]; LD[name] = function () { return fn.apply(null, [o].concat([].slice.call(arguments))); }; }

/* ===================== configuration (all sim-only) ===================== */
const EXECS = ["mara", "reid", "imani", "julian", "soren", "cassius"];
const CFG = {
  Q: 4,                    // Doverfjell: every rung is a 4-quarter year. No 6-quarter year.
  bot: process.env.BOT || "greedy",
  sigs: { wk: false, is: false, vt: false, es: false },   // MG-23 signatures that are NOT built (all F): off in the base case
  file: process.env.FILE || "typ",
  start: "kit",            // "kit" = power 1 + water 1 (as rung 3), "empty"
  credit: null,            // null | { line, rate, parts, curse, missAt }
  keeneStrip: "fin",       // fin | high | low | finNoPower
  broken: false,           // Ward promise hook: DROPPED (do not move the heal to R1)
  wardHook: false,
  upkeep: true,
  deals: process.env.DEALS || "first",   // "first" = the executor's rule; "sensible" = cash-aware, used by the credit trial
  banned: {},
  jobBeforeDoor: process.env.JOB4 !== "0", // Q4 home job finishes before the door (4 jobs, then the deal). Doverfjell 2026-12-06.
  wardAlwaysStrip: process.env.WARDSTRIP !== "0", // Ward R2 Overtopping always strips Water
  doorDue: process.env.DOORDUE === "1",   // credit term test: the current part is due at the door, even if borrowed this quarter
};
CFG.borrowLast = process.env.BORROWLAST ? process.env.BORROWLAST !== "0" : CFG.jobBeforeDoor;
if (process.env.SIGS) process.env.SIGS.split(",").forEach((k) => { if (k) CFG.sigs[k] = true; });

/* ---------- eras, rooms, powers ---------- */
const ERA_OF = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 3 };
const ERA_INTENT = { 1: 4, 2: 7, 3: 10 };
const ROOM_COST = { 1: { water: [8, 14], air: [12, 20], power: [10, 18], food: [10, 16] }, 2: { all: [15, 24, 30] }, 3: { all: [15, 24, 30] } };
const POW = { 1: [0, 1, 2], 2: (process.env.POW2 || "0,1,2,3").split(",").map(Number), 3: (process.env.POW3 || "0,2,3,4").split(",").map(Number) };      // Pressure / Deniability / cash-cut per room level (plan: 2008 +1/+2/+3, Now +2/+3/+4)
const MAXLV = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 3 };
const CREDIT_LINE = { 4: 20, 5: 40, 6: 60 };
const NAMES = { ticker: "The Ticker", keene: "Cora Keene", rex: "Rex Lang", sorel: "Lena Sorel", ward: "Elise Ward", nightdesk: "The Night Desk", vale: "Director Vale" };

/* ---------- rung definitions 4-10 ---------- */
/* MG-32: once the repo has the real rung 4 (2008, the Ticker as boss "crash"), rung 4 runs on the LIVE engine: its own def,
   packet, bar, 2008 deals, room costs and powers. Rungs 5-10 stay sim overlays. LIVE4=0 restores the old overlay. */
const LIVE4 = !!(LD.LADDER[4] && LD.LADDER[4].boss === "crash") && process.env.LIVE4 !== "0";
/* MG-33: rungs 5 (Keene) and 6 (Lang) are live too once the repo defines them (LIVE56=0 restores the overlays) */
const LIVE5 = !!(LD.LADDER[5] && LD.LADDER[5].boss === "keene") && process.env.LIVE56 !== "0", LIVE6 = !!(LD.LADDER[6] && LD.LADDER[6].boss === "lang") && process.env.LIVE56 !== "0";
/* MG-34: rungs 7 (Sorel) and 8 (Ward) are live too once defined (LIVE78=0 restores the overlays) */
const LIVE7 = !!(LD.LADDER[7] && LD.LADDER[7].boss === "sorel") && process.env.LIVE78 !== "0", LIVE8 = !!(LD.LADDER[8] && LD.LADDER[8].boss === "ward") && process.env.LIVE78 !== "0";
/* Phase 4: rungs 9 (the Duty Commander) and 10 (Vale) are live once defined (LIVE910=0 restores the overlays) */
const LIVE9 = !!(LD.LADDER[9] && LD.LADDER[9].boss === "nightdesk" && LD.LADDER_PACKETS.nightdesk && LD.LADDER_PACKETS.nightdesk.s < 60) && process.env.LIVE910 !== "0", LIVE10 = !!(LD.LADDER[10] && LD.LADDER[10].boss === "vale" && LD.LADDER_PACKETS.vale && LD.LADDER_PACKETS.vale.s < 60) && process.env.LIVE910 !== "0";
const isLive = (r) => (LIVE4 && r === 4) || (LIVE5 && r === 5) || (LIVE6 && r === 6) || (LIVE7 && r === 7) || (LIVE8 && r === 8) || (LIVE9 && r === 9) || (LIVE10 && r === 10);
const LIVE_POWERS = LD.ladderPowers;
const RATE_ID = LD.cardDef && LD.cardDef("c_rate") && process.env.RATE_SUBPOENA !== "1" ? "c_rate" : "c_subpoena";   /* the live loan curse (MG-33: c_rate) */
const BOSS_OF = { 4: LIVE4 ? "crash" : "ticker", 5: "keene", 6: LIVE6 ? "lang" : "rex", 7: "sorel", 8: "ward", 9: "nightdesk", 10: "vale" };
for (let r = 4; r <= 10; r++) {
  if (isLive(r)) continue;
  const d = LD.LADDER[r];
  Object.assign(d, { rooms: ["water", "air", "power", "food"], maxLv: MAXLV[r], power: 0, boss: BOSS_OF[r], bossName: NAMES[BOSS_OF[r]], coming: false, goal: "all four rooms, then the door", homeShort: d.home.toLowerCase(), next: "", nextNeed: "" });
}
LD.LADDER_BUILT = 10;
function setStart() { for (let r = 4; r <= 10; r++) { if (isLive(r)) continue; if (CFG.start === "kit") LD.LADDER[r].start = { power: 1, water: 1 }; else delete LD.LADDER[r].start; } }

/* ---------- boss data: S / TS are overwritten per experiment ---------- */
const BOSS = {
  ticker: { rung: 4, res: { im: "t:Silent", r: ["d"], w: "t:Fellow" }, pattern: ["tic_crash", "tic_margin", "tic_drain", "tic_margin"], face: "ticker_b", S: 52, TS: 4 },
  keene: { rung: 5, res: { im: "t:PR", r: [], w: "t:Lawyer" }, pattern: ["kn_note", "kn_repo", "kn_adj", "kn_repo"], S: 54, TS: 4 },
  rex: { rung: 6, res: { im: "f:money", r: [], w: "t:Lawyer" }, pattern: ["rx_green", "rx_strip", "rx_board", "rx_strip"], S: 56, TS: 4 },
  sorel: { rung: 7, res: { im: "t:Lobbyist", r: [], w: "p:shame" }, pattern: ["sr_report", "sr_expose", "sr_shares", "sr_expose"], S: 58, TS: 5 },
  ward: { rung: 8, res: { im: "f:money", r: [], w: "t:Fellow" }, pattern: ["wd_reg", "wd_over", "wd_names", "wd_over"], S: 61, TS: 5 },
  nightdesk: { rung: 9, res: { im: "t:PR", r: [], w: "t:Fellow" }, pattern: ["nd_map", "nd_heat", "nd_all", "nd_heat"], S: 63, TS: 5 },
  vale: { rung: 10, res: { im: "t:PR", r: [], w: "t:Fellow" }, pattern: ["vl_insp", "vl_nc", "vl_offer", "vl_nc"], S: 67, TS: 5 },
};
const MOVES = {
  kn_note: { label: "The Note Comes Due", meter: "cash", cashTax: 2, say: "Payment is due." },
  kn_repo: { label: "Repossession", meter: "cash", rider: "simrider", at: 6, say: "That's what the subdivision looks like, after." },
  kn_adj: { label: "The Adjustment", meter: "collapse", ramp: 2, say: "The fire was an exclusion." },
  rx_green: { label: "Greenmail", meter: "cash", say: "Buy my stake back." },
  rx_strip: { label: "Asset Strip", meter: "cash", rider: "simrider", at: 6, say: "I'll sell the Villa first." },
  rx_board: { label: "The Board's Number", meter: "cash", ramp: 2, say: "Shall we call them?" },
  sr_report: { label: "The Report", meter: "unrest", say: "Ninety pages." },
  sr_expose: { label: "Expose", meter: "unrest", rider: "asset", at: 5, say: "Appendix." },
  sr_shares: { label: "Borrowed Shares", meter: "cash", ramp: 3, say: "Report drops at nine." },
  wd_reg: { label: "The Register", meter: "unrest", say: "All the names." },
  wd_over: { label: "Overtopping", meter: "collapse", rider: "simrider", at: 6, say: "The wall was a promise too." },
  wd_names: { label: "The Names Come Due", meter: "unrest", ramp: 2, say: "They were told they had a bed." },
  wd_overH: { label: "Overtopping", meter: "collapse", rider: "simrider", at: 6, heal: 3, say: "The wall was a promise too." },
  wd_regH: { label: "The Register", meter: "unrest", heal: 3, say: "All the names." },
  wd_namesR4: { label: "The Names Come Due", meter: "unrest", ramp: 4, say: "They were told they had a bed." },
  wd_namesH: { label: "The Names Come Due", meter: "unrest", heal: 3, say: "They were told they had a bed." },
  nd_map: { label: "The Map is Red", meter: "collapse", say: "Your tower is in the red." },
  nd_heat: { label: "Heat Advisory", meter: "collapse", rider: "simrider", at: 6, say: "The grid goes, then the rooms." },
  nd_all: { label: "All Stations", meter: "collapse", ramp: 3, say: "Stay off the coast." },
  vl_insp: { label: "The Inspection", meter: "collapse", say: "We'll see what you built." },
  vl_nc: { label: "Non-compliant", meter: "cash", rider: "simrider", at: 6, say: "That fixture would not pass." },
  vl_offer: { label: "The Authority's Offer", meter: "collapse", ramp: 2, say: "Buy mine. Tonight." },
};
if (LIVE4) delete BOSS.ticker;
if (LIVE5) { delete BOSS.keene; ["kn_note", "kn_repo", "kn_adj"].forEach((k) => delete MOVES[k]); }
if (LIVE7) { delete BOSS.sorel; ["sr_report", "sr_expose", "sr_shares"].forEach((k) => delete MOVES[k]); }
if (LIVE8) { delete BOSS.ward; ["wd_reg", "wd_over", "wd_names"].forEach((k) => delete MOVES[k]); }
if (LIVE9) { delete BOSS.nightdesk; ["nd_map", "nd_heat", "nd_all"].forEach((k) => delete MOVES[k]); }
if (LIVE10) { delete BOSS.vale; ["vl_insp", "vl_nc", "vl_offer"].forEach((k) => delete MOVES[k]); }
if (LIVE6) { delete BOSS.rex; ["rx_green", "rx_strip", "rx_board"].forEach((k) => delete MOVES[k]); }
Object.keys(MOVES).forEach((k) => { LD.INTENTS[k] = MOVES[k]; if (LD.oppMoves) LD.oppMoves[k] = MOVES[k]; });
Object.keys(BOSS).forEach((id) => {
  const B = BOSS[id], face = id + "_b";
  LD.ENCOUNTERS[id] = { name: NAMES[id] + "'s door", sub: "Rung " + B.rung + " boss", icon: "B", boss: true, pattern: B.pattern.slice(), win: "promotion" };
  LD.BOSSES[id] = { name: NAMES[id], icon: "B", kicker: "Rung " + B.rung + " boss", act: ERA_OF[B.rung] };
  if (!B.face) LD.OPPONENTS[face] = Object.assign({}, LD.OPPONENTS.ticker_b, { id: face, boss: id, who: NAMES[id], short: NAMES[id], pattern: B.pattern.slice(), act: 1 });
  LD.RES_BOSS[id] = Object.assign({}, B.res, { tsk: B.TS });
  LD.LADDER_PACKETS[id] = { s: B.S, tsk: B.TS };
  LD.LADDER_TROPHIES[id] = [];
});
if (!LIVE4) LD.OPPONENTS.ticker_b = Object.assign({}, LD.OPPONENTS.ticker_b, { id: "ticker_b", boss: "ticker", pattern: BOSS.ticker.pattern.slice() });
wrap("bossOpp", (o, state, id) => (BOSS[id] ? id + "_b" : o(state, id)));
LD.INTENTS.wd_overH.rider = "simrider"; if (LD.oppMoves) { LD.oppMoves.wd_overH = LD.INTENTS.wd_overH; }
if (process.env.WARD_PAGES) { const q = process.env.WARD_PAGES.split(",").map(Number); LD.WARD_PAGES = { per: q[0], tear: q[1], cap: q[2] || 12 }; }
if (process.env.P4_PAGES) { const q = process.env.P4_PAGES.split(",").map(Number); ["nightdesk", "vale"].forEach((id) => { LD.BOSS_PAGES[id] = { per: q[0], tear: q[1], cap: q[2] || 16 }; }); }
if (process.env.SOREL_PAGES) { const q = process.env.SOREL_PAGES.split(",").map(Number); LD.SOREL_PAGES = { per: q[0], tear: q[1], cap: q[2] || 24 }; }
if (process.env.RTUNE) { const [r, q] = process.env.RTUNE.split(":"); LD.RUNG_TUNE[+r].scrut = q.split(",").map(Number); }
function setPacket(id, S, TS) { const B = BOSS[id] || {}; LD.LADDER_PACKETS[id] = { s: S, tsk: TS }; LD.RES_BOSS[id] = Object.assign({}, LD.RES_BOSS[id], { tsk: TS }); }

/* ---------- ladder overlay hooks ---------- */
function rungNow(state) { return state && state.ladder ? Math.max(1, Math.min(10, state.ladder.rung | 0 || 1)) : 0; }
function co(state) { return state && state.house && state.house.era ? state.house.era.company : null; }
function lvOf(state, k) { const c = co(state); return c && c[k] ? c[k].lv | 0 : 0; }
wrap("ladderDealOk", (o, state, d) => {
  const r = rungNow(state);
  if (r >= 4 && (!isLive(r) || process.env.GENERIC_DEALS === "1")) { if (!d || d.band || CFG.banned[d.id]) return false; return (d.minRung || 1) <= r; }
  return o(state, d);
});
wrap("eraUpgradeCost", (o, state, slot, era) => {
  const r = rungNow(state); if (r < 4 || isLive(r)) return o(state, slot, era);
  const c = co(state), e = ERA_OF[r]; if (!c || !c[slot]) return null;
  const s = c[slot], lv = Math.max(s.lv, s.build), max = e === 2 ? (state.simx && state.simx.l3 ? 3 : 2) : 3;
  if (lv >= max) return null;
  return ROOM_COST[e].all[lv];
});
LD.ladderPowers = function (state) {
  if (!state || !state.ladder) return null;
  if (isLive(rungNow(state))) return LIVE_POWERS(state);
  const r = rungNow(state), T = POW[ERA_OF[r]], p = lvOf(state, "power"), a = lvOf(state, "air"), w = lvOf(state, "water"), f = r >= 3 ? lvOf(state, "food") : 0;
  return { pres: T[p] || 0, deny: T[a] || 0, cash: T[w] || 0, draw: f >= 1 ? 1 : 0, inf: f >= 2 ? 1 : 0, door: r >= 2 && LD.ladderGoalMet(state) };
};
/* upkeep (Now rungs): 1 point a quarter per room at Lv 2+ */
wrap("houseBeforeClose", (o, state) => {
  const r = rungNow(state);
  if (r >= 7 && !isLive(r) && CFG.upkeep && co(state)) { let n = 0; ["water", "air", "power", "food"].forEach((k) => { if ((co(state)[k].lv | 0) >= 2) n++; }); state.cash = Math.max(0, state.cash - n); }
  if (CFG.credit && CFG.credit.con && r >= 4 && r <= 6 && state.simx) { const open = state.simx.loans.filter((l) => l.left > 0).length; if (open) state.collapse = Math.min(LD.MAX_COLLAPSE - 1, state.collapse + CFG.credit.con * open); }
  return o(state);
});

/* ---------- MG-23 attacks and the unbuilt signatures, as fight wrappers ---------- */
function simfg(state) { return state.fy && state.fy.fight; }
function lowestRoom(state) { const c = co(state); let best = null; ["water", "air", "power", "food"].forEach((k) => { if ((c[k].lv | 0) > 0 && (best === null || c[k].lv < c[best].lv)) best = k; }); return best; }
function highestRoom(state) { const c = co(state); let best = null; ["power", "air", "water", "food"].forEach((k) => { if ((c[k].lv | 0) > 0 && (best === null || c[k].lv > c[best].lv)) best = k; }); return best; }
function stripOne(state, id) {
  const c = co(state); if (!c) return null; const sx = state.simx || (state.simx = {});
  let k = null;
  if (id === "kn_repo") {
    const pol = CFG.keeneStrip, fin = Object.keys(sx.fin || {}).filter((x) => (c[x].lv | 0) > 0);
    if (pol === "fin") k = fin.length ? fin.sort((a, b) => c[b].lv - c[a].lv)[0] : lowestRoom(state);
    else if (pol === "finNoPower") { const f2 = fin.filter((x) => x !== "power"); k = f2.length ? f2[0] : null; if (!k && !fin.length) k = lowestRoom(state); }
    else if (pol === "high") k = highestRoom(state); else k = lowestRoom(state);
  } else if (id === "rx_strip") k = highestRoom(state);
  else if (id === "wd_over" || id === "vl_nc") k = (c.water.lv | 0) > 0 ? "water" : lowestRoom(state);
  else if (id === "nd_heat") k = (c.power.lv | 0) > 0 ? "power" : lowestRoom(state);
  if (!k) return null;
  c[k].lv -= 1; sx.stripped = (sx.stripped || 0) + 1; sx.strippedRooms = (sx.strippedRooms || []).concat([k]);
  return k;
}
function lockOne(state) {
  const fg = simfg(state), f = state.fy; let n = 0;
  const isRP = (u) => { const d = LD.deckCard(state, u), cd = d && LD.cardDef(d.id); return cd && (cd.t === "Room" || cd.t === "Private"); };
  ["hand", "draw", "disc"].forEach((p) => { if (n) return; const u = fg[p].filter(isRP)[0]; if (u) { fg[p] = fg[p].filter((x) => x !== u); fg.exh.push(u); n = 1; } });
  return n;
}
wrap("fightEndRound", (o, state) => {
  const fg0 = simfg(state), it = fg0 && !fg0.done ? LD.fightIntent(state) : null;
  const pre = it && MOVES[it.k] && MOVES[it.k].rider === "simrider" ? { k: it.k, through: it.through } : null;
  const esWant = CFG.sigs.es && it && fg0.boss && !(fg0.simx && fg0.simx.esUsed) && it.through >= 5;
  let st = state;
  if (esWant) { st = clone(state); const g = simfg(st); g.simx = g.simx || {}; g.simx.esUsed = 1; g.flags.cancel = true; }
  const res = o(st);
  if (!res.ok || !pre || esWant) return res;
  const s2 = res.state, g2 = simfg(s2), sx = s2.simx || (s2.simx = {});
  if (g2 && g2.done) return res;
  const at = (CFG.wardAlwaysStrip && (pre.k === "wd_over" || pre.k === "wd_overH")) ? 0 : MOVES[pre.k].at;
  if ((pre.through | 0) >= at) {
    let blocked = false;
    if (CFG.sigs.vt && !(g2.simx && g2.simx.vtUsed)) { g2.simx = g2.simx || {}; g2.simx.vtUsed = 1; blocked = true; }
    stripOne(s2, pre.k);        // the strip is the siege; the Panic Room cancels Lock / Junk / Downgrade only
    if (!blocked) {
      if (pre.k === "kn_repo" && !(g2.simx && g2.simx.junk)) { g2.simx = g2.simx || {}; g2.simx.junk = 1; LD.fyAddCurse(s2, "c_subpoena", "Adjustable Rate"); }
      if (pre.k === "rx_strip") lockOne(s2);
    }
  }
  return res;
});
/* Vale's grade-read: a ★1 File card deals half Pressure (is_sig counts ★1 as ★2). Wk_sig: Thick Skin skips the first card each round. */
wrap("fightCardInfo", (o, state, u) => {
  const info = o(state, u); if (!info) return info;
  const fg = simfg(state); if (!fg || !fg.boss || !fg.res) return info;
  if (fg.boss === "vale" && info.p > 0 || fg.boss === "vale" && info.tsk > 0) {
    const d = LD.deckCard(state, u), cd = LD.cardDef(info.id);
    if (d && cd && cd.t !== "Room" && cd.t !== "Private" && cd.t !== "Curse" && !(d.gr >= 2) && !CFG.sigs.is && (info.p + (info.tsk || 0)) > 0) {
      const pre = Math.ceil((info.p + (info.tsk || 0)) / 2), t = Math.min(pre, fg.tskLeft | 0);
      info.tsk = t; info.p = pre - t; info.gradeRead = true;
    }
  }
  if (CFG.sigs.wk && fg.rp === 0 && info.tsk > 0) { info.p += info.tsk; info.tsk = 0; }
  return info;
});

/* ===================== the File (what the player brings) ===================== */
/* ◈ earned by one clean first clear of each earlier rung (live formula: 4/quarter + 6/room level + 15 boss + 20 year; Q4 rungs 1-3 live,
   Q6 for 2008, Q8 for Now). Spent in priority order on the starter pair: ★2 Talking Points, ★2 No Comment, ★3 TP, ★3 NC (CF.GRADE.COST). */
const DIV_BEFORE = [0, 0, 48, 117, 204, 311, 418, 525, 664, 803, 942];
function gradesFor(rung, tier) {
  if (tier === "starter") return {};
  const mult = tier === "rich" ? 3 : 1; let b = DIV_BEFORE[rung] * mult; const g = {};
  const steps = [["talking", 2, 50], ["nocomment", 2, 50], ["talking", 3, 200], ["nocomment", 3, 200]];
  for (const [id, lv, c] of steps) { if (b >= c) { b -= c; g[id] = lv; } }
  return g;
}

/* The best legal File for one door: eight cards under the Card File caps, every one ★3 (the ceiling the plan calls a "perfect-play File"). */
function perfectFile(bossId) {
  const R = Object.assign({}, LD.RES_BOSS[bossId], { tsk: 0 }), fake = { res: R, cmp: 0 }, CF = LD.CF;
  const step = (c, m) => (c[m] >= 10 ? 2 : 1) * 2;
  const rows = LD.cfPool().map((id) => {
    const c = LD.cardDef(id), cost = Math.max(0.6, c.cost || 0);
    const pm = LD.resMult(fake, id, "p"), dm = LD.resMult(fake, id, "d");
    const p = c.p ? (c.p + step(c, "p")) * pm : 0, d = c.d ? (c.d + step(c, "d")) * dm : 0;
    const v = (p + 0.45 * d + (c.draw || 0) * 2 + (c.gain || 0) * 0.3 - (c.cash || 0) * 0.35) / cost + (c.cost ? 0 : 1.5);
    return { id, r: c.r, v };
  }).sort((a, b) => b.v - a.v);
  const take = [], cnt = {}; let U = 0, Rr = 0;
  for (const x of rows) {
    if (take.length >= 8) break;
    const cap = CF.COPY_CAP[x.r] | 0; let k = 0;
    while (k < cap && take.length < 8) { if (x.r === "U" && U >= 3 && !k) break; if (x.r === "R" && Rr >= 1) break; if (x.r === "U" && k === 0) U++; if (x.r === "R") Rr++; take.push(x.id); k++; }
  }
  const grades = {}; take.forEach((id) => { grades[id] = 3; });
  return { loadout: take, grades };
}
/* ===================== the driver: a real run to the boss's door ===================== */
function crushPick(st) {
  const fg = st.fy.fight;
  const infos = fg.hand.map((u) => LD.fightCardInfo(st, u)).filter((i) => i && !i.why && i.id !== "c_subpoena");
  return infos.filter((i) => i.p && !i.cash)[0] || infos.filter((i) => i.d && !i.cash)[0] || infos.filter((i) => !i.cash && i.o.sp !== "codb")[0];
}
/* Reward cards: a human picks the best of three and skips filler. "first" = the executor's rule (always take the first offer). */
function cardValue(id) {
  const c = LD.cardDef(id); if (!c || c.t === "Curse") return 0;
  const cost = Math.max(0.6, c.cost || 0), cashPen = c.cash ? c.cash * 0.25 : 0;
  return ((c.p || 0) + 0.6 * (c.d || 0) + (c.draw || 0) * 2 + (c.sp === "cancel" ? 4 : 0) + (c.gain || 0) * 0.3 - cashPen) / cost + (c.cost ? 0 : 1);
}
function pickReward(cards) {
  if (!cards.length) return null;
  if ((process.env.REWARD || "smart") === "first") return cards[0];
  let best = null, bv = 0;
  cards.forEach((id) => { const v = cardValue(id); if (v > bv) { bv = v; best = id; } });
  return bv >= 4.4 ? best : null;       // better than a Talking Point per ◆, else skip (+3 cash)
}
const ROOMS = ["power", "air", "food", "water"];
function pickBuild(state, allowCredit) {
  const c = co(state), r = rungNow(state), sx = state.simx, cr = allowCredit && CFG.credit && r <= 6 ? CFG.credit : null;
  const missing = ROOMS.filter((k) => (c[k].lv | 0) + (c[k].build | 0) < 1);
  const lvOf2 = (k) => Math.max(c[k].lv | 0, c[k].build | 0);
  // job order: goal rooms first, power to Lv 2, (financed power Lv 3), then air / food / water to Lv 2, then financed Lv 3s.
  // "rushPower": a borrower who wants the Lv 3 in a 4-quarter year raises Power first, then finances, then the missing rooms.
  const rush = CFG.build === "rushPower" || (cr && cr.rushPower);
  let seq;
  if (rush) {
    seq = [{ k: "power" }];
    if (cr && cr.l3) seq.push({ k: "power", l3: true });
    missing.forEach((k) => seq.push({ k }));
    ["air", "food", "water"].forEach((k) => seq.push({ k }));
    if (cr && cr.l3) ["air", "food", "water"].forEach((k) => seq.push({ k, l3: true }));
  } else {
    seq = missing.map((k) => ({ k })).concat([{ k: "power" }]);
    if (cr && cr.l3) seq.push({ k: "power", l3: true });
    ["air", "food", "water"].forEach((k) => seq.push({ k }));
    if (cr && cr.l3) ["air", "food", "water"].forEach((k) => seq.push({ k, l3: true }));
  }
  const out = cr ? sx.loans.reduce((a, l) => a + (l.left > 0 ? l.principal : 0), 0) : 0, nOpen = cr ? sx.loans.filter((l) => l.left > 0).length : 0;
  const last = (CFG.borrowLast || (cr && cr.borrowLast)) ? CFG.Q : CFG.Q - 1;
  const canBorrow = cr && nOpen < (cr.maxOpen || 2) && state.turn <= last && !(cr.closeOnMiss && sx.missed) && sx.loans.length < (cr.maxLoans || 99);
  for (const it of seq) {
    const k = it.k, lvNow = lvOf2(k);
    if (it.l3) {
      if (lvNow !== 2 || !canBorrow) continue;
      sx.l3 = true; const cost = LD.eraUpgradeCost(state, k); sx.l3 = false; if (cost == null) continue;
      const need = Math.max(5, Math.ceil(cost * (cr.l3Share != null ? cr.l3Share : 0.5)), cost - state.cash);
      if (need <= cr.line[r] - out && state.cash + need >= cost) return { k, borrow: need, l3: true };
      continue;
    }
    if (lvNow >= (ERA_OF[r] === 3 ? 3 : 2)) continue;
    if (LD.eraCanUpgrade(state, k) === null) return { k, borrow: 0 };
    if (canBorrow) {
      const cost = LD.eraUpgradeCost(state, k); if (cost == null || state.cash >= cost) continue;
      const need = Math.max(5, cost - state.cash);
      if (need <= cr.line[r] - out) return { k, borrow: need, l3: false };
    }
  }
  return null;
}
function payLoan(state, forceMiss, opt) {
  const sx = state.simx, c = co(state); if (!sx || !sx.loans.length) return;
  const dueNow = opt && opt.dueNow;
  sx.loans.forEach((L) => {
    if (L.left <= 0 || (!dueNow && L.turn === state.turn)) return;
    if (forceMiss && !L.missed) state.cash = 0;
    if (state.cash >= L.part) { state.cash -= L.part; L.left -= 1; L.paid += L.part; }
    else {
      L.missed = true; L.left = 0; sx.missed = (sx.missed || 0) + 1; if (CFG.credit && CFG.credit.missUnrest) state.unrest = Math.min(LD.MAX_UNREST - 1, state.unrest + CFG.credit.missUnrest);
      if (CFG.credit && CFG.credit.fallback === "interest") { L.left = 3; L.owed = Math.ceil(L.owed * 1.1); L.part = Math.ceil(L.owed / 3); state.unrest = Math.min(LD.MAX_UNREST - 1, state.unrest + 8); sx.missed = (sx.missed || 0); }
      else if (c[L.room] && c[L.room].lv > 0) { c[L.room].lv -= 1; sx.repo = (sx.repo || 0) + 1; }
    }
    if (L.left <= 0 && !L.missed) { sx.paidOff = (sx.paidOff || 0) + 1; }
  });
  syncCurse(state);
}
function syncCurse(state) {
  const sx = state.simx, f = state.fy; if (!CFG.credit || !CFG.credit.curse) return;
  const want = sx.loans.filter((l) => l.left > 0).length + (CFG.credit.curseStays ? sx.loans.filter((l) => l.missed).length : 0);
  let have = f.deck.filter((d) => d.id === RATE_ID && d.rate).length;
  while (have < want) { const cc = LD.fyAddCurse(state, RATE_ID, "Adjustable Rate"); cc.rate = 1; have++; }
  while (have > want) { const x = f.deck.filter((d) => d.id === RATE_ID && d.rate)[0]; f.deck = f.deck.filter((d) => d !== x); have--; }
}
function drive(seed, ex, rung, o) {
  o = o || {};
  const boss = BOSS_OF[rung] || (rung === 2 ? "loomis" : "rourke"), oppIds = rung === 2 ? ["loomis_b"] : rung === 3 ? ["ike_b", "june_r3"] : isLive(rung) ? [rung === 4 ? "ticker_b" : rung === 7 ? "sorel_l" : boss + "_b"] : [boss + "_b"];
  let state = LD.createRun({ seed, executiveId: ex, rating: 0, perks: [], packs: [], level: rung, ladder: { rung }, grades: o.grades || gradesFor(rung, CFG.file), loadout: o.loadout });
  state.simx = { fin: {}, loans: [], l3: false, trace: [] };
  let guard = 0; const sx = state.simx;
  const hit = (st) => { const fg = st.fy && st.fy.fight; return fg && !fg.done && fg.round === 1 && !fg.played && oppIds.indexOf(fg.opp) !== -1; };
  function finishBuilds(st) {
    const c = co(st); if (!c) return;
    ["water", "air", "power", "food"].forEach((k) => { if (c[k] && c[k].build) { c[k].lv = c[k].build; c[k].build = 0; } });
  }
  function doHome(st, instant) {
    const s0 = st.simx;
    if (!st.ladder || (s0.homeTurn === st.turn)) return st;
    s0.homeTurn = st.turn;
    if (rung >= 4 && CFG.credit) payLoan(st, !!o.forceMiss);
    const saved = { phase: st.phase, dealPickedThisTurn: st.dealPickedThisTurn };
    st.phase = "bunker"; st.dealPickedThisTurn = true;
    const pb = pickBuild(st, true);
    if (pb) {
      if (pb.borrow) {
        const I = Math.max(1, Math.ceil(CFG.credit.rate * pb.borrow)), tot = pb.borrow + I;
        st.cash += pb.borrow; s0.loans.push({ principal: pb.borrow, interest: I, owed: tot, part: Math.ceil(tot / CFG.credit.parts), left: CFG.credit.parts, paid: 0, turn: st.turn, room: pb.k });
        s0.fin[pb.k] = true; if (pb.l3) s0.l3 = true; syncCurse(st);
      }
      const hu = LD.eraUpgrade(st, pb.k); if (hu.ok) st = hu.state;
      st.simx.l3 = false;
      if (instant) finishBuilds(st);
    }
    st.phase = saved.phase; st.dealPickedThisTurn = saved.dealPickedThisTurn;
    if (CFG.doorDue && CFG.credit && rung >= 4) payLoan(st, !!o.forceMiss, { dueNow: true });
    const c = co(st);
    st.simx.trace.push({ t: st.turn, cash: st.cash, un: st.unrest, col: st.collapse, rooms: ["water", "air", "power", "food"].map((k) => (c[k].lv | 0) + "/" + (c[k].build | 0)).join(" "), debt: st.simx.loans.reduce((s, l) => s + (l.left > 0 ? l.part * l.left : 0), 0) });
    return st;
  }
  const qYear = rung <= 3 ? 4 : CFG.Q;
  while (!state.ended && guard++ < 900) {
    /* 4th job: on the boss quarter, the home job finishes before the deal that opens the door. */
    if (CFG.jobBeforeDoor && state.ladder && state.turn === qYear && state.simx.homeTurn !== state.turn && !(state.fy && state.fy.fight) && !(state.fy && state.fy.reward)) {
      state = doHome(state, true);
    }
    if (hit(state)) return state;
    const f = state.fy;
    if (f && f.fight) {
      const fg = f.fight;
      if (fg.done) { state = LD.fightClose(state).state; continue; }
      if (o.regBot) { state = o.regBot(state); continue; }   /* SIM PATCH (mg23/sim): own fight policy for regular fights */
      const pick = crushPick(state);
      if (pick) { const r = LD.fightPlay(state, pick.u); if (r.ok) { state = r.state; continue; } }
      state = LD.fightEndRound(state).state; continue;
    }
    if (f && f.reward) {
      const rw = f.reward;
      if (!rw.cardDone) { const cid = pickReward(rw.cards || []); const rc = cid ? LD.fyReward(state, { kind: "card", id: cid }) : LD.fyReward(state, { kind: "skip" }); state = rc.ok ? rc.state : LD.fyReward(state, { kind: "skip" }).state; continue; }
      if (!rw.assetDone) { const ra = rw.asset && rw.asset[0] ? LD.fyReward(state, { kind: "asset", id: rw.asset[0] }) : null; state = ra && ra.ok ? ra.state : LD.fyReward(state, { kind: "assetPass" }).state; continue; }
      if (!rw.itemDone) { const ri = LD.fyReward(state, { kind: "item", keep: true }); state = ri.ok ? ri.state : LD.fyReward(state, { kind: "item", keep: false }).state; continue; }
    }
    if (f && f.memo) { let rm = LD.fyMemo(state, "b"); if (!rm.ok) rm = LD.fyMemo(state, "a"); if (!rm.ok) rm = LD.fyMemo(state, "c"); state = rm.state; continue; }
    if (f && f.draft) { const dp = f.draft.offer && f.draft.offer[0] ? LD.fyPick(state, f.draft.offer[0]) : null; state = dp && dp.ok ? dp.state : LD.fyPick(state, null).state; continue; }
    if (state.phase === "deal") {
      let done = false;
      if (CFG.deals === "sensible") {   // cash-aware: weigh cash up when a payment or the next build is out of reach (the squeeze that makes debt dangerous)
        const sxx = state.simx, due = sxx.loans.reduce((a, l) => a + (l.left > 0 && l.turn < state.turn + 1 ? l.part : 0), 0);
        const nb = (() => { const c = co(state), r = rungNow(state), cost = ROOMS.map((k) => { sxx.l3 = false; const x = LD.eraUpgradeCost(state, k); return x; }).filter((x) => x != null); return cost.length ? Math.min.apply(null, cost) : 0; })();
        const want = due + nb, wc = state.cash < want ? 2.2 : 1.0;
        let best = null, bs = -1e9;
        state.offered.forEach((id) => { const dd = LD.dealById(id); (dd.choices || [{ id: null }]).forEach((c) => { const t = LD.selectDeal(state, id, c.id); if (!t.ok) return; const ts = t.state; const sc = (ts.cash - state.cash) * wc - 1.2 * (ts.unrest - state.unrest) - 1.0 * (ts.collapse - state.collapse); if (sc > bs) { bs = sc; best = ts; } }); });
        if (best) { state = best; continue; }
      }
      for (let i = 0; i < state.offered.length && !done; i++) {
        const d = LD.dealById(state.offered[i]), chs = d.choices || [{ id: null }];
        for (let j = 0; j < chs.length; j++) { const r2 = LD.selectDeal(state, state.offered[i], chs[j].id); if (r2.ok) { state = r2.state; done = true; break; } }
      }
      if (!done) break; continue;
    }
    /* quarter's home phase (after the deal, on non-door quarters) */
    if (state.ladder && state.simx.homeTurn !== state.turn) state = doHome(state, false);
    const b = LD.bossInfo(state, state.turn);
    const rq = LD.closeQuarter(state, { bossChoice: b && b.choice ? "pay" : undefined });
    if (!rq.ok) break;
    state = rq.state;
  }
  return hit(state) ? state : (o.full ? state : null);
}

/* ===================== the fight bots ===================== */
function greedyBot(st) {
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
/* Planner bot ("human-like"): picks the best subset of the hand for the ◆ it has, valuing Pressure net of Thick Skin and the block it needs. */
function planBot(st) {
  let guard = 0;
  while (st.fy.fight && !st.fy.fight.done && guard++ < 200) {
    const fg = st.fy.fight, it = LD.fightIntent(st), M = LD.DOOR.METER;
    const infos = fg.hand.map((u) => LD.fightCardInfo(st, u)).filter((i) => i && !i.why && i.id !== "c_subpoena");
    const n = infos.length; let bestV = -1, bestSet = null;
    const meterW = it ? (M[it.meter] != null ? M[it.meter] : 1) : 1;
    const lethal = it && ((it.meter === "unrest" && st.unrest + Math.max(0, it.n - fg.block) * meterW >= LD.MAX_UNREST - 3) || (it.meter === "collapse" && false));
    const lam = (lethal ? 6 : 0.9) * meterW;
    for (let mask = 1; mask < (1 << n); mask++) {
      let cost = 0, cash = 0, P = 0, D = 0, bonus = 0;
      for (let k = 0; k < n; k++) if (mask & (1 << k)) {
        const i = infos[k]; cost += i.cost || 0; cash += i.cash || 0;
        P += i.p0 != null ? Math.ceil((i.p0) * (i.pm != null ? i.pm : 1)) : (i.p || 0); D += i.d || 0; bonus += (i.o.draw || 0) * 2 + (i.o.sp === "cancel" ? 4 : 0);
      }
      if (cost > fg.inf || cash > st.cash - 1) continue;
      const net = Math.max(0, P - (fg.tskLeft | 0)), P1 = Math.min(net, fg.scrut);
      const need = it ? Math.max(0, it.n - fg.block) : 0;
      const V = P1 * 1.0 + Math.min(D, need) * lam + bonus - cost * 0.05;
      if (V > bestV) { bestV = V; bestSet = mask; }
    }
    if (bestSet) {
      const pick = infos.filter((_, k) => bestSet & (1 << k)).sort((a, b) => (b.p || 0) - (a.p || 0))[0];
      const r = LD.fightPlay(st, pick.u); if (r.ok) { st = r.state; continue; }
    }
    st = LD.fightEndRound(st).state;
  }
  return st;
}
const BOTS = { greedy: greedyBot, plan: planBot };

/* ===================== evaluating one cell on cached boss-door states ===================== */
function prepare(s0, boss, S, TS, rooms) {
  const st = clone(s0), fg = st.fy.fight;
  LD.LADDER_POWERS_OFF = !rooms;
  fg.scrut = fg.max = S + (LD.ladderBossPages ? LD.ladderBossPages(st, boss) : 0); fg.res.tsk = TS; fg.tskLeft = TS;
  if (!rooms) { fg.draw = fg.hand.concat(fg.draw); fg.hand = []; fg.inf = LD.DOOR.INF; for (let k = 0; k < LD.DOOR.HAND; k++) fg.hand.push(fg.draw.shift()); }
  if (boss === "ward" && CFG.wardHook && CFG.broken) {
    const v = CFG.wardVariant || "dossier"; fg.pattern = fg.pattern.slice();
    if (v !== "kept") fg.intent.n += 2;                                  // R1 +2 unrest if a promise is broken
    if (v === "dossier") fg.pattern[2] = "wd_namesH";                    // R3 heal 3 (replaces ramp +2)
    if (v === "healR2") fg.pattern[1] = "wd_overH";                      // heal 3 moved to R2
    if (v === "healR1") { fg.pattern[0] = "wd_regH"; fg.intent.k = "wd_regH"; }  // heal 3 moved to R1
    if (v === "ramp4") fg.pattern[2] = "wd_namesR4";
  }
  return st;
}
function evalCell(states, boss, S, TS, rooms, botName) {
  const bot = BOTS[botName || CFG.bot], R = { n: 0, win: 0, dealt: 0, left: 0, un: 0, co: 0, cash: 0, dead: 0 };
  for (const s0 of states) {
    const st0 = prepare(s0, boss, S, TS, rooms), u0 = st0.unrest, c0 = st0.collapse, k0 = st0.cash;
    const st = bot(st0), fg = st.fy.fight;
    R.n++; if (fg.done && fg.done.win) R.win++; R.left += fg.scrut; R.dealt += S - fg.scrut; R.un += st.unrest - u0; R.co += st.collapse - c0; R.cash += st.cash - k0; if (st.unrest >= LD.MAX_UNREST) R.dead++; if (st.simx && st.simx.stripped) { R.nStrip = (R.nStrip || 0) + 1; if (fg.done && fg.done.win) R.winStrip = (R.winStrip || 0) + 1; } R.strip = (R.strip || 0) + ((st.simx && st.simx.stripped) || 0); R.junk = (R.junk || 0) + ((st.fy.fight && st.fy.fight.simx && st.fy.fight.simx.junk) ? 1 : 0); R.through = (R.through || 0) + (st.fy.fight.leaks ? st.fy.fight.leaks.unrest + st.fy.fight.leaks.collapse + st.fy.fight.leaks.cash : 0);
  }
  LD.LADDER_POWERS_OFF = false;
  return R;
}
function setRung(rung) {
  const e = ERA_OF[rung]; LD.DOOR.INTENT = [0, ERA_INTENT[e], ERA_INTENT[e], ERA_INTENT[e]];
  if (rung <= 3 || isLive(rung)) LD.DOOR.INTENT = [0, 4, 7, 10];   /* live rung 4: the engine's own boss base (LD.ladderIntentBase) */
  LD.LADDER_QUARTERS = rung <= 3 ? 4 : CFG.Q; setStart();
}
function gather(rung, N, o) {
  setRung(rung); o = o || {}; const out = [], stats = { tried: 0, reached: 0, rooms: [0, 0, 0, 0], levels: 0, cash: 0, un: 0, col: 0, deck: 0, cards: 0 };
  for (let i = 0; i < N; i++) {
    stats.tried++;
    const ex = EXECS[i % 6], s = drive("mg23-" + rung + "-" + CFG.Q + "-" + i, ex, rung, o);
    if (!s) continue; stats.reached++; out.push(s);
    const c = co(s); ROOMS.forEach((k, j) => { stats.rooms[j] += c[k].lv | 0; }); stats.cash += s.cash; stats.un += s.unrest; stats.col += s.collapse; stats.deck += s.fy.deck.length;
  }
  stats.rooms = stats.rooms.map((x) => +(x / Math.max(1, stats.reached)).toFixed(2));
  return { states: out, stats };
}
const pc = (R) => (R.n ? Math.round(100 * R.win / R.n) : 0);
module.exports = { crushPick, doneUnused: 0, BOTS, prepare, perfectFile, LD, CFG, BOSS, drive, gather, evalCell, setRung, setPacket, pc, gradesFor, EXECS, ROOMS, clone, co, BOT_OF: BOSS_OF, POW };

/* ===================== CLI ===================== */
if (require.main === module) {
  const mode = process.argv[2] || "help", N = +(process.env.N || 120);
  const OUT = process.env.OUT || "/tmp/mg23-out"; fs.mkdirSync(OUT, { recursive: true });
  if (mode === "cell") {            // node balance-sim.js cell <rung> <Q> : the S x TS grid for one door
    const rung = +process.argv[3], Q = +process.argv[4]; CFG.Q = Q;
    const id = BOSS_OF[rung], B = BOSS[id], g = gather(rung, N), st = g.stats, n = Math.max(1, st.reached);
    const grid = {}, TSs = (process.env.TSS || String(B.TS)).split(",").map(Number);
    for (const TS of TSs) {
      grid[TS] = [];
      for (let S = 10; S <= 100; S += 2) {
        const on = evalCell(g.states, id, S, TS, true), off = evalCell(g.states, id, S, TS, false);
        grid[TS].push({ S, on: on.win / on.n, off: off.win / off.n, dealtOn: on.dealt / on.n, dealtOff: off.dealt / off.n, unOn: on.un / on.n, coOn: on.co / on.n, cashOn: on.cash / on.n });
        if (on.win / on.n < 0.02) break;
      }
    }
    const tag = (process.env.TAG || "base") + "-r" + rung + "-Q" + Q;
    fs.writeFileSync(path.join(OUT, tag + ".json"), JSON.stringify({ rung, id, Q, TS: B.TS, S: B.S, reach: st.reached, tried: st.tried, rooms: st.rooms, cash: st.cash / n, un: st.un / n, col: st.col / n, deck: st.deck / n, grid, env: { POW2: process.env.POW2, POW3: process.env.POW3, FILE: CFG.file, BOT: CFG.bot, SIGS: process.env.SIGS } }));
    console.log("wrote", tag);
  }
}
