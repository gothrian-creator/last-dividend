#!/usr/bin/env node
"use strict";
/* Unit test for the dev menu's engine side (no browser): unlock-all, backup / restore of the real save, and every state builder the jump list uses. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const JS_NAMES = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/run-tests.js"), "utf8").match(/const JS_NAMES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
const style = { setProperty() {}, getPropertyValue() { return ""; } };
const el = { style, setAttribute() {}, addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; } };
const store = new Map();
const ls = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); }, key: (i) => [...store.keys()][i] || null, get length() { return store.size; } };
const ctx = { console, setTimeout, clearTimeout, module: { exports: {} }, exports: {}, addEventListener() {}, removeEventListener() {}, requestAnimationFrame(f) { return setTimeout(f, 0); }, innerWidth: 1280, innerHeight: 800, visualViewport: { height: 800, width: 1280, addEventListener() {} }, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; }, localStorage: ls, location: { search: "", hash: "", pathname: "/", reload() {} }, history: {} };
ctx.globalThis = ctx; ctx.window = ctx;
ctx.document = { readyState: "complete", documentElement: el, body: el, head: el, getElementById: () => null, querySelector: () => el, querySelectorAll: () => [], createElement: () => Object.assign({}, el, { style: {} }), addEventListener() {} };
vm.createContext(ctx);
for (const n of JS_NAMES) vm.runInContext(fs.readFileSync(path.join(ROOT, "src/js", n), "utf8"), ctx, { filename: n });
ctx.LD.HOUSE_RULES = true; ctx.LD.DEV_UI = false;
for (const f of ["src/js/dev-boot.js", "src/dev/devmenu.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
const LD = ctx.LD, kit = LD.devKit;
let pass = 0, fail = 0;
function T(name, fn) { try { const r = fn(); if (r) pass++; else { fail++; console.log("FAIL " + name); } } catch (e) { fail++; console.log("ERR  " + name + " " + String(e.stack).split("\n").slice(0, 3).join(" | ")); } }

/* unlock everything */
const m = LD.devUnlockAll({});
T("unlock: cash, every seat owned, every seat promoted past rung 10", () => m.dividends >= 999999 && LD.EXECUTIVES.every((e) => m.owned.indexOf("exec:" + e.id) >= 0 && m.promotions[e.id] >= 11 && m.ladderSeen[e.id + ":home"] === 10));
T("unlock: every card seen", () => LD.CARDS.every((c) => m.cardSeen[c.id]));
T("unlock: deck cards at their copy cap", () => Object.keys(m.cards).length > 20);
T("unlock: idempotent and no run in progress", () => JSON.stringify(LD.devUnlockAll(JSON.parse(JSON.stringify(m)))) === JSON.stringify(m) && m.midRun === null);

/* save isolation: backup, enable, restore */
store.set("lastDividend.v1", '{"dividends":7,"marker":"real"}'); store.set("lastDividend.audio", "off"); store.set("unrelated", "x");
const snap = JSON.stringify([...store.entries()].sort());
LD.devEnable();
T("enable: on, own slot, real key swapped away", () => LD.devOn() && LD.SAVE_KEY === "lastDividend.dev.save.v1" && JSON.parse(store.get(LD.SAVE_KEY)).dividends === 999999);
T("enable: real save untouched", () => store.get("lastDividend.v1") === '{"dividends":7,"marker":"real"}');
store.set("lastDividend.endingSeen.mara", "1"); store.set("lastDividend.audio", "on");
T("info reports the backup", () => LD.devInfo().backupKeys === 2);
T("backup is taken once (a second enable keeps the first snapshot)", () => { LD.devEnable(); return LD.devInfo().backupKeys === 2; });
LD.devDisable();
T("restore: every real key back, keys added in dev removed, other sites' keys untouched", () => !LD.devOn() && LD.SAVE_KEY === "lastDividend.v1" && !store.has("lastDividend.endingSeen.mara") && store.get("lastDividend.audio") === "off" && store.get("unrelated") === "x" && store.get("lastDividend.v1") === '{"dividends":7,"marker":"real"}');
T("restore: only the dev slot is left behind", () => { const k = [...store.keys()].filter((x) => x.indexOf("lastDividend.dev.") === 0); return k.length === 1 && k[0] === "lastDividend.dev.save.v1"; });
store.delete("lastDividend.dev.save.v1");
T("whole store identical to before", () => JSON.stringify([...store.entries()].sort()) === snap);

/* the state builders, every rung */
const mm = LD.devUnlockAll({});
for (let r = 1; r <= LD.LADDER_BUILT; r++) {
  const d = LD.rungDef(r);
  T("make rung " + r + " at stages 1-4", () => [1, 2, 3, 4].every((n) => { const s = kit.make(r, { meta: mm, exec: "mara", stage: n }); return s && LD.rungOf(s) === r && LD.ladderStage(s.collapse) === n; }));
  T("make rung " + r + ": every quarter, rooms built", () => [1, 2, 3, 4].every((q) => { const s = kit.make(r, { meta: mm, exec: "mara", q }); return s && s.turn === q; }));
  for (const [enc] of kit.ENCOUNTERS) T("rung " + r + " regular fight " + enc + " at all venues", () => [null, "home", "away", "lobby"].every((v) => { const b = kit.regular(kit.make(r, { meta: mm, exec: "mara", q: 2 }), enc, v); return b && b.fy.fight && !b.fy.fight.done; }));
  T("rung " + r + " boss: " + (d.boss || "none"), () => { const b = kit.boss(kit.make(r, { meta: mm, exec: "mara" })); return d.boss ? !!(b && b.fy.fight && b.fy.fight.boss) : b === null; });
  if (d.boss) {
    T("rung " + r + " boss won -> reward or end", () => { const x = kit.bossResult(kit.make(r, { meta: mm, exec: "mara" }), true); return x && (x.fy.reward || x.ended); });
    T("rung " + r + " boss lost", () => { const x = kit.bossResult(kit.make(r, { meta: mm, exec: "mara" }), false); return !!x; });
  }
  for (const k of ["win", "goal", "unrest", "collapse"].concat(d.boss ? ["boss"] : [])) T("rung " + r + " end " + k, () => { const s = kit.ended(r, k, { meta: mm, exec: "mara" }); return s && s.ended && s.ending && (k === "win" ? s.ending.kind === "win" : s.ending.kind === "lose"); });
}
T("every opponent in code has a rung", () => { const bad = Object.keys(LD.OPPONENTS).filter((id) => { const r = kit.faceRung(id); return !(r >= 1 && r <= LD.LADDER_BUILT); }); if (bad.length) console.log("  no rung for: " + bad.join(", ")); return !bad.length; });
T("ending full", () => { const s = kit.ended(10, "win", { meta: mm, exec: "mara", ending: "full" }); return s && LD.endingDue(s, true) && LD.endingFull(s); });
T("ending alone", () => { const s = kit.ended(10, "win", { meta: mm, exec: "mara", ending: "alone" }); return s && LD.endingDue(s, true) && !LD.endingFull(s); });
T("ending has five beats", () => { const s = kit.ended(10, "win", { meta: mm, exec: "mara", ending: "full" }); return LD.endingBeats(s).length === 5; });
T("fightForce settles a fight and refuses a finished one", () => { const b = kit.boss(kit.make(4, { meta: mm, exec: "mara" })); const w = LD.fightForce(b, true), again = LD.fightForce(w.state, false); return w.ok && w.state.fy.fight.done && w.state.fy.fight.done.win && !again.ok; });
console.log("dev unit: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
