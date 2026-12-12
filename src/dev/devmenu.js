/* Last Dividend — dev menu (lazy-loaded by dev-boot.js; source: src/dev/devmenu.js, served as assets/dev/devmenu.js).
   Part 1, the kit: pure state builders on the real engine (createRun, ladderOpenDoor, fyStartEncounter, fightForce, fyReward...). No DOM.
   Part 2, the menu: jump list, fight tools, card gallery, plate viewer, save tools. The jump targets seed a real run state and hand it to ui.js
   (LD.devApi.resume), so every screen you reach is the game's own. */
(function () {
  var LD = window.LD; if (!LD || LD.devMenu) return;
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var Q_END = function () { return LD.LADDER_QUARTERS || 4; };
  var STAGE_COLLAPSE = [0, 10, 35, 60, 85];       /* window stage 1-4 -> the collapse value that shows it (stage = 1 / 25 / 50 / 75 thresholds) */
  var kit = LD.devKit = {};

  kit.stageCollapse = function (stage) { return STAGE_COLLAPSE[Math.max(1, Math.min(4, stage | 0 || 1))]; };

  /* A run at a rung: the home built to its limit (or not), a deep purse, calm meters, the quarter you ask for. */
  kit.make = function (rung, o) {
    o = o || {}; rung = Math.max(1, Math.min(LD.LADDER_BUILT, rung | 0 || 1));
    var meta = o.meta || (LD.devApi ? LD.devApi.meta() : LD.migrateMeta({}));
    var ex = o.exec || (LD.devApi ? LD.devApi.exec() : "mara");
    var st = LD.createRun({ seed: "dev-" + rung + "-" + (o.seed || "a"), executiveId: ex, rating: 0, perks: [], packs: LD.activePacks ? LD.activePacks(meta) : [],
      level: LD.execLevel ? LD.execLevel(meta, ex) : 1, loadout: LD.deckFor ? LD.deckFor(meta, ex) : null, grades: LD.gradesFor ? LD.gradesFor(meta) : null, ladder: { rung: rung, replay: false } });
    var d = LD.rungDef(rung), co = st.house && st.house.era && st.house.era.company, f = st.fy;
    if (f) { f.actIntro = 0; f.bannerQ = Math.max(1, Math.min(Q_END(), o.q | 0 || 1)); }
    st.turn = Math.max(1, Math.min(Q_END(), o.q | 0 || 1));
    if (co && o.rooms !== "none") d.rooms.forEach(function (k) { if (co[k]) { co[k].lv = d.maxLv; co[k].build = 0; } });
    if (co && o.rooms === "none") LD.LADDER_ROOM_ORDER.forEach(function (k) { co[k].lv = 0; co[k].build = 0; });
    st.cash = o.cash != null ? o.cash : 999; st.unrest = o.unrest != null ? o.unrest : 12;
    st.collapse = o.collapse != null ? o.collapse : (o.stage ? kit.stageCollapse(o.stage) : 20);
    if (d.boss && o.rooms !== "none") st.ladder.gateQ = st.turn;
    return st;
  };
  /* The meeting at the end of the year's Q4 job: the same call the quarter close makes (ladderOpenDoor), in the quarter's "job signed" position. */
  kit.boss = function (st) {
    st.turn = Q_END(); st.phase = "bunker"; st.dealPickedThisTurn = true; st.ap = 1;
    if (st.fy) st.fy.bannerQ = st.turn;
    if (st.ladder) st.ladder.gateQ = st.ladder.gateQ || st.turn;
    if (!LD.rungDef(LD.rungOf(st)).boss) return null;
    return LD.ladderOpenDoor(st) && st.fy.fight ? st : null;
  };
  /* A regular door: enc is regulator | rival | protest | journalist | hearing; venue forces home / away / lobby; oppId forces the face. */
  kit.regular = function (st, enc, venue, oppId) {
    var deal = LD.dealById(st.offered[0]) || { id: "meeting", title: "The meeting" }, keep = LD.pickOpponent;
    if (oppId) LD.pickOpponent = function () { return oppId; };
    try { LD.fyStartEncounter(st, enc || "regulator", { deal: deal, cash: 8 }); } finally { LD.pickOpponent = keep; }
    var fg = st.fy.fight; if (!fg) return null;
    if (venue) fg.venue = venue;
    st.phase = "bunker"; st.dealPickedThisTurn = true; st.ap = 1;
    return st;
  };
  /* Skip any reward screens the engine puts up so the run can carry on to its end. */
  kit.clearRewards = function (st) {
    var g = 0;
    while (st.fy && st.fy.reward && !st.ended && g++ < 12) {
      var rw = st.fy.reward, a = !rw.cardDone ? { kind: "skip" } : !rw.assetDone ? { kind: "assetPass" } : !rw.itemDone ? { kind: "item", keep: false } : { kind: "skip" };
      var r = LD.fyReward(st, a); if (!r.ok) break; st = r.state;
    }
    return st;
  };
  /* The boss fight won or lost, door closed. win: reward screen up (rewards: true) or run on to its end (the win screen / next fight). */
  kit.bossResult = function (st, win) {
    var s = kit.boss(st); if (!s) return null;
    var r = LD.fightForce(s, win); if (!r.ok) return null;
    var c = LD.fightClose(r.state); return c.ok ? c.state : null;
  };
  /* End screens, built by the engine's own year-end rules. kind: win | goal | boss | unrest | collapse */
  kit.ended = function (rung, kind, o) {
    o = o || {}; var d = LD.rungDef(rung), st;
    if (kind === "win") {
      st = kit.make(rung, Object.assign({}, o, { q: Q_END() }));
      if (d.boss) { st = kit.bossResult(st, true); if (!st) return null; st = kit.clearRewards(st); }
      else { st.phase = "bunker"; st.dealPickedThisTurn = true; LD.ladderYearEnd(st); }
      if (rung === 10 && o.ending) { st.ladder.pages = o.ending === "full" ? { res: 2, ec: 0 } : { res: 0, ec: 100 }; }
    } else if (kind === "goal") {
      st = kit.make(rung, Object.assign({}, o, { q: Q_END(), rooms: "none" })); st.phase = "bunker"; st.dealPickedThisTurn = true; LD.ladderYearEnd(st);
    } else if (kind === "boss") {
      if (!d.boss) return null;
      st = kit.make(rung, Object.assign({}, o, { q: Q_END() })); st.phase = "bunker"; st.dealPickedThisTurn = true;
      st.fy.bossLog = [{ id: d.boss, q: 2, beaten: false }, { id: d.boss, q: Q_END(), beaten: false }]; LD.ladderYearEnd(st);
    } else if (kind === "unrest") {
      st = kit.make(rung, Object.assign({}, o, { q: 2, unrest: 100 })); LD.ladderMaybeEnd(st);
    } else if (kind === "collapse") {
      st = kit.make(rung, Object.assign({}, o, { q: 2, rooms: "none", collapse: 100 })); LD.ladderMaybeEnd(st);
    }
    return st && st.ended ? st : null;
  };
  /* Which rung does a face belong to? Its first FACE_RUNGS entry, else the rung that has it as boss, else its act's first rung. */
  kit.faceRung = function (id) {
    var o = LD.OPPONENTS[id], fr = LD.FACE_RUNGS && LD.FACE_RUNGS[id];
    if (fr && fr.length && fr[0] > 0) return fr[0];
    for (var r = 2; r <= LD.LADDER_BUILT; r++) { var d = LD.rungDef(r); if (d.boss && LD.bossOpp && LD.bossOpp({ fy: { fates: {} } }, d.boss) === id) return r; }
    var bm = { loomis_b: 2, ike_b: 3, june_r3: 3, ticker_b: 4, keene_b: 5, lang_b: 6, sorel_l: 7, ward_b: 8, nightdesk_b: 9, vale_b: 10 };
    if (bm[id]) return bm[id];
    return o && o.act ? [1, 2, 4, 7][o.act] || 1 : 1;
  };
  /* All engine pieces named in the plan, for the unit test. */
  kit.ENCOUNTERS = [["regulator", "Regulator"], ["rival", "Rival"], ["protest", "Protest"], ["journalist", "Journalist"], ["hearing", "Senate hearing"]];

  /* ================= Part 2: the menu (DOM) ================= */
  if (LD.DEV_UI === false) { LD.devMenu = { kit: kit }; return; }
  var D = document, api = LD.devApi, PK = "lastDividend.dev.prefs";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function q1(sel, root) { return (root || D).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || D).querySelectorAll(sel)); }
  var S = { tab: "jump", rung: 1, q: 1, venue: "", intro: true, god: false, cardTab: {}, plate: { cat: "", i: 0, fit: true, grid: false, bg: "ink" } };
  try { var sv = JSON.parse(localStorage.getItem(PK) || "null"); if (sv) { ["tab", "rung", "q", "venue", "intro"].forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } } catch (e) {}
  if (S.tab === "draw") S.tab = "jump";
  function save() { try { localStorage.setItem(PK, JSON.stringify({ tab: S.tab, rung: S.rung, q: S.q, venue: S.venue, intro: S.intro })); } catch (e) {} }

  /* ---------- styles (injected once, only when the menu loads) ---------- */
  var css = [
    "#dvm{position:fixed;inset:0;z-index:2147482000;display:none;background:rgba(10,12,14,.55);font:14px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;color:#f4ead2;-webkit-text-size-adjust:100%}",
    "#dvm.on{display:flex;align-items:flex-end;justify-content:center}",
    "#dvm *{box-sizing:border-box}",
    ".dvm-sheet{width:100%;max-width:820px;height:min(92vh,92dvh);background:#14181c;border:2px solid #c9a24a;border-bottom:0;border-radius:14px 14px 0 0;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 -6px 30px rgba(0,0,0,.5)}",
    ".dvm-top{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#7a1f1a;color:#f8ecd2}",
    ".dvm-top b{letter-spacing:.12em;font-size:13px}.dvm-top small{opacity:.8;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".dvm-x{min-width:44px;height:36px;border:1px solid #f3d9a4;background:transparent;color:#f8ecd2;border-radius:8px;font-size:18px;touch-action:manipulation}",
    ".dvm-tabs{display:flex;gap:2px;padding:6px 6px 0;background:#1d2227;overflow-x:auto;scrollbar-width:none}",
    ".dvm-tabs button{flex:1 0 auto;min-height:44px;padding:0 12px;border:0;border-radius:8px 8px 0 0;background:#262d33;color:#cdbf9d;font:600 13px system-ui;touch-action:manipulation}",
    ".dvm-tabs button.on{background:#c9a24a;color:#14181c}",
    ".dvm-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 10px 28px}",
    ".dvm-h{margin:14px 0 6px;font:700 11px system-ui;letter-spacing:.14em;text-transform:uppercase;color:#c9a24a}",
    ".dvm-h:first-child{margin-top:2px}",
    ".dvm-row{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 4px}",
    ".dvm-b{min-height:44px;padding:6px 12px;border:1px solid #5a4a22;border-radius:9px;background:#232a30;color:#f4ead2;font:600 13px system-ui;touch-action:manipulation;text-align:center}",
    ".dvm-b.on{background:#c9a24a;color:#14181c;border-color:#f3d9a4}.dvm-b.go{background:#3b5d3a;border-color:#7fb07a}.dvm-b.warn{background:#7a1f1a;border-color:#d97b72}",
    ".dvm-b small{display:block;font-weight:400;opacity:.75;font-size:11px}",
    ".dvm-b:active{transform:scale(.97)}",
    ".dvm-era{flex:1 0 100%;font:600 10px system-ui;letter-spacing:.14em;color:#8e8466;margin-top:2px}",
    ".dvm-rung{min-width:58px;padding:4px 6px}.dvm-rung b{display:block;font-size:16px}.dvm-rung small{font-size:10px}",
    ".dvm-note{color:#9d9478;font-size:12px;margin:2px 0 8px}",
    ".dvm-toast{position:fixed;left:50%;bottom:60px;transform:translateX(-50%);z-index:2147483100;background:#14181c;border:1px solid #c9a24a;color:#f4ead2;padding:8px 14px;border-radius:10px;font:600 13px system-ui;max-width:86vw;text-align:center;pointer-events:none}",
    ".dvm-faces{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:6px}",
    ".dvm-face{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border:1px solid #3a3320;border-radius:9px;background:#1d2227;color:#f4ead2;font:600 11px system-ui;text-align:center;min-height:44px;touch-action:manipulation}",
    ".dvm-face img{width:84px;height:84px;object-fit:contain;object-position:center bottom;background:#0c0e10;border-radius:6px}",
    ".dvm-face small{font-weight:400;opacity:.7;font-size:10px}",
    ".dvm-view{display:flex;flex-direction:column;align-items:center;gap:8px}",
    ".dvm-stage{position:relative;width:100%;display:flex;align-items:center;justify-content:center;touch-action:pan-y;user-select:none}",
    ".dvm-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:72px;border:1px solid #c9a24a;background:rgba(20,24,28,.82);color:#f4ead2;font-size:24px;border-radius:10px;z-index:2;touch-action:manipulation}",
    ".dvm-nav.l{left:0}.dvm-nav.r{right:0}",
    ".dvm-cardbox{width:min(80vw,360px,calc((100vh - 330px)*.714));min-width:200px;aspect-ratio:5/7;position:relative}",
    ".dvm-cardbox .dc{width:100%;height:100%;min-height:0;max-height:none;font-size:calc(var(--dvm-w,300px)/22);pointer-events:none}",
    ".dvm-meta{font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#cdbf9d;text-align:center;word-break:break-all}",
    ".dvm-meta b{color:#f4ead2}",
    ".dvm-plate{width:100%;height:min(54vh,calc(100vw*.62));display:flex;align-items:center;justify-content:center;border:1px solid #3a3320;border-radius:8px;overflow:auto;background:#0c0e10}",
    ".dvm-plate.chk{background:conic-gradient(#2a2f35 25%,#1b1f24 0 50%,#2a2f35 0 75%,#1b1f24 0) 0 0/24px 24px}",
    ".dvm-plate.paper{background:#e9dcc0}",
    ".dvm-plate img{max-width:100%;max-height:100%;object-fit:contain;display:block}",
    ".dvm-plate.actual{align-items:flex-start;justify-content:flex-start}.dvm-plate.actual img{max-width:none;max-height:none}",
    ".dvm-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:5px;margin-top:6px}",
    ".dvm-thumbs button{padding:0;border:1px solid #3a3320;border-radius:6px;background:#0c0e10;color:#cdbf9d;font:10px system-ui;overflow:hidden;min-height:44px;touch-action:manipulation}",
    ".dvm-thumbs button.on{border-color:#f3d9a4;outline:2px solid #c9a24a}",
    ".dvm-thumbs img{display:block;width:100%;height:68px;object-fit:contain;background:#0c0e10}",
    ".dvm-thumbs span{display:block;padding:2px 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".dvm-rowsc{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}.dvm-rowsc .dvm-b{flex:0 0 auto}",
    "#dvm-fight{position:fixed;z-index:2147482500;font:13px/1.35 system-ui,sans-serif;color:#f4ead2}",
    "#dvm-fight .dvm-fchip{min-width:64px;height:30px;padding:0 10px;border:2px solid #f3d9a4;border-radius:15px;background:#14181c;color:#f8ecd2;font:700 12px/26px system-ui;letter-spacing:.06em;touch-action:manipulation;opacity:.92}",
    "#dvm-fight .dvm-fpanel{position:absolute;width:min(94vw,430px);padding:8px;border:2px solid #c9a24a;border-radius:12px;background:rgba(20,24,28,.96);box-shadow:0 8px 28px rgba(0,0,0,.55);max-height:70vh;overflow:auto}",
    "#dvm-fight .dvm-b{min-height:40px;padding:4px 9px;font-size:12px}",
    ".dvm-int{font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;color:#e6d9b8;background:#0c0e10;border-radius:8px;padding:6px 8px;margin:4px 0}",
    ".dvm-int b{color:#f3d9a4}.dvm-int i{font-style:normal;color:#8e8466}",
    ".dvm-pick{display:flex;flex-direction:column;gap:4px;margin-top:6px}",
    ".dvm-pick button{display:flex;justify-content:space-between;gap:8px;min-height:44px;padding:6px 10px;border:1px solid #3a3320;border-radius:8px;background:#1d2227;color:#f4ead2;font:600 13px system-ui;text-align:left;touch-action:manipulation}",
    ".dvm-pick button small{font-weight:400;opacity:.7;white-space:nowrap}"
  ].join("\n");
  var st = D.createElement("style"); st.id = "dvm-css"; st.textContent = css; D.head.appendChild(st);

  function toast(msg, ms) {
    var t = D.createElement("div"); t.className = "dvm-toast"; t.textContent = msg; D.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, ms || 2200);
  }
  function btn(label, act, v, cls, sub) { return '<button type="button" class="dvm-b' + (cls ? " " + cls : "") + '" data-a="' + act + '"' + (v != null ? ' data-v="' + esc(v) + '"' : "") + ">" + esc(label) + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</button>"; }
  function row(h) { return '<div class="dvm-row">' + h + "</div>"; }
  function H(t) { return '<div class="dvm-h">' + esc(t) + "</div>"; }

  var root = D.createElement("div"); root.id = "dvm"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Dev menu");
  root.innerHTML = '<div class="dvm-sheet"><div class="dvm-top"><b>DEV</b><small id="dvm-sub"></small><button type="button" class="dvm-x" data-a="close" aria-label="Close">\u00d7</button></div><div class="dvm-tabs" id="dvm-tabs"></div><div class="dvm-body" id="dvm-body"></div></div>';
  D.body.appendChild(root);
  var TABS = [["jump", "Jump"], ["faces", "Faces & bosses"], ["cards", "Cards"], ["plates", "Plates"], ["tools", "Tools"], ["save", "Save"]];
  var DRAW = { type: "" };
  function pillShow(on) { var p = D.getElementById("ld-dev-pill"); if (p) p.style.visibility = on ? "" : "hidden"; }
  function open(tab) { if (tab) S.tab = tab; root.classList.add("on"); pillShow(false); paint(); save(); }
  function close() { root.classList.remove("on"); pillShow(true); }
  function paint() {
    var ex = LD.execById(api.exec()), meta = api.meta();
    q1("#dvm-sub").textContent = (ex ? ex.name : "") + " \u00b7 " + (api.screen() || "") + " \u00b7 " + (LD.rungOf && api.state() && api.state().ladder ? "run: rung " + LD.rungOf(api.state()) + " Q" + api.state().turn : "no run");
    q1("#dvm-tabs").innerHTML = TABS.map(function (t) { return '<button type="button" data-a="tab" data-v="' + t[0] + '" class="' + (S.tab === t[0] || (S.tab === "draw" && t[0] === "tools") ? "on" : "") + '">' + t[1] + "</button>"; }).join("");
    var fn = { jump: paintJump, faces: paintFaces, cards: paintCards, plates: paintPlates, tools: paintTools, save: paintSave, draw: paintDraw }[S.tab] || paintJump;
    var body = q1("#dvm-body"), keep = body.scrollTop; fn(body); if (S.keepScroll) { body.scrollTop = keep; S.keepScroll = false; }
  }

  /* ---------- Jump ---------- */
  var ERA_LABEL = { 1: "1978", 2: "2008", 3: "Now" };
  function paintJump(body) {
    var h = "", r = S.rung, d = LD.rungDef(r), execs = LD.EXECUTIVES, cur = api.exec();
    h += H("Seat (who you play)");
    h += '<div class="dvm-rowsc">' + execs.map(function (e) { return btn(e.name.split(" ")[0], "exec", e.id, e.id === cur ? "on" : ""); }).join("") + "</div>";
    h += H("Quarter for the jump (the door, the table and the deals follow it)");
    h += row([1, 2, 3, 4].map(function (n) { return btn("Q" + n, "q", n, S.q === n ? "on" : ""); }).join("") + btn("Entrances " + (S.intro ? "on" : "off"), "intro", null, S.intro ? "go" : "") +
      btn("Venue: " + (S.venue || "auto"), "venue", null));
    h += H("Rung (a home each era: 1978 \u00b7 2008 \u00b7 Now)");
    var lastEra = 0, rr = "";
    for (var i = 1; i <= LD.LADDER_BUILT; i++) {
      var di = LD.rungDef(i);
      if (di.era !== lastEra) { lastEra = di.era; rr += '<div class="dvm-era">' + ERA_LABEL[di.era] + "</div>"; }
      rr += '<button type="button" class="dvm-b dvm-rung' + (i === r ? " on" : "") + '" data-a="rung" data-v="' + i + '"><b>' + i + "</b><small>" + esc(di.homeShort) + "</small></button>";
    }
    h += row(rr);
    h += '<div class="dvm-note"><b>Rung ' + r + " \u00b7 " + esc(d.year) + "</b> \u00b7 " + esc(d.who) + " \u00b7 " + esc(d.home) + (d.boss ? " \u00b7 boss: " + esc(d.bossName) : " \u00b7 no boss") + "</div>";

    h += H("Home and windows");
    h += '<div class="dvm-era">Hub inside a run (the real home screen, window stage 1\u20134)</div>' + row([1, 2, 3, 4].map(function (n) { return btn("Stage " + n, "hub", n, ""); }).join(""));
    h += '<div class="dvm-era">Home before a run (the \u201cstart run\u201d screen, window stage 1\u20134)</div>' + row([1, 2, 3, 4].map(function (n) { return btn("Stage " + n, "homepre", n, ""); }).join(""));
    h += row(btn("Moving day", "moving") + btn("Port Calder map", "map"));

    h += H("Desk and deals (the seated desk with the quarter's offers)");
    h += row(btn("Desk, Q" + S.q, "desk", null, "deals on offer") + btn("Desk, home not built", "desk0", null, "rooms at Lv 0") + btn("Deal screen: sign a deal", "desk", null, "tap a pin"));

    h += H("Regular fights (door / away / lobby follow Venue)");
    h += row(kit.ENCOUNTERS.map(function (e) { return btn(e[1], "fight", e[0]); }).join(""));

    if (d.boss) {
      h += H("Boss: " + d.bossName);
      h += row(btn("Boss fight", "boss", null, "warn", "Scrutiny " + (LD.LADDER_PACKETS[d.boss] ? LD.LADDER_PACKETS[d.boss].s : "?")) + btn("Boss card (intro)", "bosscard") + btn("Boss confirm", "bossconfirm") + btn("Boss banner", "bossbanner"));
      h += row(btn("Reward after a win", "reward") + btn("Trophy / win screen", "end", "win", "go", "promotion"));
    } else h += H("This rung has no boss") + row(btn("Win screen", "end", "win", "go", "promotion"));

    h += H("Lose screens");
    h += row(btn("Year ran out", "end", "goal", "", "rooms not done") + (d.boss ? btn("Boss lost twice", "end", "boss") : "") + btn("Unrest 100", "end", "unrest") + btn("Collapse 100", "end", "collapse"));

    if (r === 10) {
      h += H("The ending (five beats on six plates)");
      h += row(btn("Full house: from the start", "ending", "full:0", "go") + [1, 2, 3, 4].map(function (n) { return btn("Full beat " + (n + 1), "ending", "full:" + n); }).join(""));
      h += row(btn("Alone: from the start", "ending", "alone:0", "go") + [1, 2, 3, 4].map(function (n) { return btn("Alone beat " + (n + 1), "ending", "alone:" + n); }).join(""));
      h += row(btn("Win screen with the ending (full)", "end", "win:full") + btn("Win screen with the ending (alone)", "end", "win:alone"));
    }

    h += H("Other screens");
    h += row(btn("Title", "go", "title") + btn("Seats", "go", "seats") + btn("Card File", "go", "cardfile") + btn("Summit Lounge", "go", "lounge") + btn("Run history", "go", "history") + btn("How to play", "go", "howto"));
    h += row(btn("Penny's tour", "go", "penny") + btn("Classic recap: win", "link", "?recap=mara&end=win&era=3") + btn("Classic recap: lose", "link", "?recap=mara&end=lose&era=2") + btn("Classic 12Q run", "link", "?classic=1"));
    h += '<div class="dvm-note">Every jump seeds a real run state at the chosen rung (home built to its limit, $999M, calm meters) and opens the game\u2019s own screen for it. Win and lose screens are the engine\u2019s own year end, recorded in the dev save only.</div>';
    body.innerHTML = h;
  }

  /* ---------- Faces & bosses: every opponent in code, one tap each ---------- */
  function faceArt(o, pose) { return "assets/fight/opp-" + (o.art || "") + "-" + (pose || "idle") + ".webp"; }
  function paintFaces(body) {
    var ids = Object.keys(LD.OPPONENTS), groups = {};
    ids.forEach(function (id) { var o = LD.OPPONENTS[id], key = o.boss ? "Bosses" : "Act " + o.act + " faces"; (groups[key] = groups[key] || []).push(id); });
    var order = ["Bosses", "Act 1 faces", "Act 2 faces", "Act 3 faces"], h = '<div class="dvm-note">Tap a face for a fight with them at the rung that uses them ("r4" etc.). Bosses of the ladder start the real meeting; the older 12-quarter bosses (Ashby, Sorel, Varga, June, Crowe) are started as encounters on a ladder run.</div>';
    order.forEach(function (g) {
      if (!groups[g]) return; h += H(g + " (" + groups[g].length + ")") + '<div class="dvm-faces">';
      groups[g].sort(function (a, b) { return kit.faceRung(a) - kit.faceRung(b) || (a < b ? -1 : 1); }).forEach(function (id) {
        var o = LD.OPPONENTS[id];
        h += '<button type="button" class="dvm-face" data-a="face" data-v="' + id + '"><img loading="lazy" alt="" src="' + esc(faceArt(o)) + '" onerror="this.style.visibility=\'hidden\'"><span>' + esc(o.who) + "</span><small>" + esc(id) + " \u00b7 r" + kit.faceRung(id) + (o.boss ? " \u00b7 " + esc(o.boss) : "") + "</small></button>";
      });
      h += "</div>";
    });
    body.innerHTML = h;
  }

  /* ---------- Cards: every card at full size ---------- */
  var CG = { type: "", rar: "", rung: 0, shared: true, i: 0, up: false, gr: 1, grid: false, ids: [] };
  function cardRung(c) { if (c.trophy) { for (var r = 1; r <= 10; r++) if (LD.rungDef(r).boss === c.trophy) return r; } return 0; }
  function cardEra(c) { return c.era || 0; }
  function cardList() {
    return LD.CARDS.filter(function (c) {
      if (CG.type && c.t !== CG.type) return false;
      if (CG.rar && c.r !== CG.rar) return false;
      if (CG.rung) { var cr = cardRung(c), ce = cardEra(c), re = LD.rungDef(CG.rung).era; if (cr) { if (cr !== CG.rung) return false; } else if (ce) { if (ce !== re) return false; } else if (!CG.shared) return false; }
      return true;
    }).map(function (c) { return c.id; });
  }
  function paintCards(body) {
    CG.ids = cardList(); if (CG.i >= CG.ids.length) CG.i = Math.max(0, CG.ids.length - 1);
    var types = []; LD.CARDS.forEach(function (c) { if (types.indexOf(c.t) < 0) types.push(c.t); });
    var h = H("Type") + '<div class="dvm-rowsc">' + btn("All", "ctype", "", !CG.type ? "on" : "") + types.map(function (t) { return btn(t, "ctype", t, CG.type === t ? "on" : ""); }).join("") + "</div>";
    h += H("Rarity") + '<div class="dvm-rowsc">' + btn("All", "crar", "", !CG.rar ? "on" : "") + ["S", "C", "U", "R", "M", "X"].map(function (t) { return btn({ S: "Starter", C: "Common", U: "Uncommon", R: "Rare", M: "Fixture", X: "Curse" }[t], "crar", t, CG.rar === t ? "on" : ""); }).join("") + "</div>";
    h += H("Rung (trophies of that rung's boss, era cards of its era)") + '<div class="dvm-rowsc">' + btn("All", "crung", 0, !CG.rung ? "on" : "") + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return btn("" + n, "crung", n, CG.rung === n ? "on" : ""); }).join("") + btn(CG.shared ? "+ shared" : "no shared", "cshared") + "</div>";
    var id = CG.ids[CG.i], c = id ? LD.cardDef(id) : null;
    h += '<div class="dvm-note">' + CG.ids.length + " of " + LD.CARDS.length + " cards" + (CG.ids.length ? " \u00b7 " + (CG.i + 1) + " / " + CG.ids.length : "") + "</div>";
    if (c) {
      var gr = CG.gr > 1 ? CG.gr : 0, art = LD.cardArt ? LD.cardArt(id, gr) : null;
      h += '<div class="dvm-view"><div class="dvm-stage"><button type="button" class="dvm-nav l" data-a="cprev" aria-label="Previous card">\u2039</button><div class="dvm-cardbox" id="dvm-cardbox">' + LD.cardFace(id, CG.up, { tag: "div", gr: gr }) + '</div><button type="button" class="dvm-nav r" data-a="cnext" aria-label="Next card">\u203a</button></div>';
      h += '<div class="dvm-row">' + btn("Plain", "cup", 0, !CG.up ? "on" : "") + btn("Upgraded +", "cup", 1, CG.up ? "on" : "") + [1, 2, 3].map(function (n) { return btn("\u2605" + n, "cgr", n, CG.gr === n ? "on" : ""); }).join("") + btn(CG.grid ? "Hide list" : "List", "cgrid") + "</div>";
      h += '<div class="dvm-meta"><b>' + esc(id) + "</b> \u00b7 " + esc(c.name) + " \u00b7 " + esc(c.t) + " \u00b7 rarity " + esc(c.r) + (c.trophy ? " \u00b7 trophy of " + esc(c.trophy) : "") + (c.era ? " \u00b7 era " + c.era : "") + "<br>art: " + (art ? esc(art) : "<b>none (icon only)</b>") + "</div></div>";
    } else h += '<div class="dvm-note">No card matches.</div>';
    if (CG.grid) h += '<div class="dvm-pick">' + CG.ids.map(function (cid, k) { var cd = LD.cardDef(cid); return '<button type="button" data-a="cpick" data-v="' + k + '"><span>' + esc(cd.name) + "</span><small>" + esc(cid) + " \u00b7 " + esc(cd.t) + " " + esc(cd.r) + "</small></button>"; }).join("") + "</div>";
    body.innerHTML = h;
    fitCard();
  }
  function fitCard() { var b = q1("#dvm-cardbox"); if (b) b.style.setProperty("--dvm-w", b.getBoundingClientRect().width + "px"); }

  /* ---------- Plates: every image in assets/, with its file name ---------- */
  var PL = { files: null, cats: null, loading: false };
  function plateCat(p) {
    var parts = p.split("/"), top = parts[0], n = parts[parts.length - 1];
    if (top === "ladder") return /^window-/.test(n) ? "Windows (stages 1-4)" : /^(home|bedsit)/.test(n) ? "Hubs (homes)" : "Map and moving day";
    if (top === "fight") {
      if (parts[1] === "away") return /^lobby-/.test(n) ? "Lobbies" : "Away places";
      if (/^opp-/.test(n)) return "Opponent sprites";
      if (/^room-/.test(n)) return "Rooms (home desks)";
      if (/^prop-/.test(n)) return "Boss props";
      return "Fight, other";
    }
    if (top === "deals") return "Deal art " + (parts[1] || "");
    if (top === "ending") return "Ending plates";
    if (top === "cardart" || (parts.length === 1 && /^card-/.test(n))) return "Card art";
    if (parts.length === 1) return "Root images";
    return top.charAt(0).toUpperCase() + top.slice(1);
  }
  function loadPlates(cb) {
    if (PL.files) { cb(); return; }
    if (PL.loading) return; PL.loading = true;
    fetch("assets/dev/manifest.json?v=" + (LD.DEV_VER || "0")).then(function (r) { return r.json(); }).then(function (m) {
      PL.files = m.files; PL.cats = {}; PL.order = [];
      m.files.forEach(function (f) { var c = plateCat(f[0]); if (!PL.cats[c]) { PL.cats[c] = []; PL.order.push(c); } PL.cats[c].push(f); });
      var pref = ["Hubs (homes)", "Windows (stages 1-4)", "Rooms (home desks)", "Lobbies", "Away places", "Boss props", "Opponent sprites", "Deal art 1978", "Deal art 2008", "Deal art now", "Ending plates", "Card art"];
      PL.order.sort(function (a, b) { var ia = pref.indexOf(a), ib = pref.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a < b ? -1 : 1); });
      if (!S.plate.cat || !PL.cats[S.plate.cat]) S.plate.cat = PL.order[0];
      PL.loading = false; cb();
    }).catch(function (e) { PL.loading = false; q1("#dvm-body").innerHTML = '<div class="dvm-note">Could not load the plate list: ' + esc(e.message) + "</div>"; });
  }
  function paintPlates(body) {
    if (!PL.files) { body.innerHTML = '<div class="dvm-note">Loading the plate list\u2026</div>'; loadPlates(function () { if (S.tab === "plates") paint(); }); return; }
    var cat = S.plate.cat, list = PL.cats[cat] || [], i = Math.max(0, Math.min(list.length - 1, S.plate.i)); S.plate.i = i;
    var h = H("Group (" + PL.files.length + " images)") + '<div class="dvm-rowsc">' + PL.order.map(function (c) { return btn(c + " " + PL.cats[c].length, "pcat", c, c === cat ? "on" : ""); }).join("") + "</div>";
    var f = list[i];
    if (f) {
      h += '<div class="dvm-view"><div class="dvm-stage"><button type="button" class="dvm-nav l" data-a="pprev" aria-label="Previous plate">\u2039</button>' +
        '<div class="dvm-plate ' + (S.plate.bg === "chk" ? "chk" : S.plate.bg === "paper" ? "paper" : "") + (S.plate.fit ? "" : " actual") + '" id="dvm-plate"><img id="dvm-plate-img" alt="" src="assets/' + esc(f[0]) + '"></div><button type="button" class="dvm-nav r" data-a="pnext" aria-label="Next plate">\u203a</button></div>';
      h += '<div class="dvm-row">' + btn(S.plate.fit ? "Fit" : "1:1", "pfit") + btn("Bg: " + S.plate.bg, "pbg") + btn(S.plate.grid ? "Hide thumbs" : "Thumbs", "pgrid") + btn("\u2039\u2039 10", "pjump", -10) + btn("10 \u203a\u203a", "pjump", 10) + "</div>";
      h += '<div class="dvm-meta"><b>' + esc(f[0]) + '</b><br><span id="dvm-plate-dim"></span> \u00b7 ' + Math.round(f[1] / 1024) + " KB \u00b7 " + (i + 1) + " / " + list.length + "</div></div>";
    }
    if (S.plate.grid) h += '<div class="dvm-thumbs">' + list.map(function (x, k) { return '<button type="button" class="' + (k === i ? "on" : "") + '" data-a="ppick" data-v="' + k + '"><img loading="lazy" alt="" src="assets/' + esc(x[0]) + '"><span>' + esc(x[0].split("/").pop()) + "</span></button>"; }).join("") + "</div>";
    body.innerHTML = h;
    var im = q1("#dvm-plate-img"); if (im) { var show = function () { var d = q1("#dvm-plate-dim"); if (d) d.textContent = im.naturalWidth + "\u00d7" + im.naturalHeight + " px"; }; if (im.complete) show(); else im.onload = show; }
  }

  /* ---------- Tools ---------- */
  function inRun() { var s = api.state(); return !!(s && s.ladder && !s.ended); }
  function paintTools(body) {
    var h = "", s = api.state(), fo = api.fightOpen();
    h += H("Fight tools (also on the FIGHT chip beside the DEV button while a door is open)");
    h += row(btn("God mode: " + (S.god ? "ON" : "off"), "god", null, S.god ? "go" : "") + btn("Draw a card into hand", "drawtab", null, fo ? "" : "", fo ? "" : "needs a fight"));
    h += '<div class="dvm-note">God mode: Composure never reaches 0 and the meters cannot reach 100 inside a fight (running out of rounds still loses: use Instant win).</div>';
    h += H("Live run");
    if (inRun() && !fo) {
      h += row([1, 2, 3, 4].map(function (n) { return btn("Window stage " + n, "stage", n, LD.ladderStage(s.collapse) === n ? "on" : ""); }).join("") + btn("Cash $999M", "cash") + btn("Unrest 0", "unrest0") + btn("Fill every room", "rooms"));
      h += '<div class="dvm-note">Re-opens the hub on the changed run. Collapse is ' + (s.collapse | 0) + ", unrest " + (s.unrest | 0) + ", cash " + (s.cash | 0) + ".</div>";
    } else h += '<div class="dvm-note">' + (fo ? "A fight is open: use the FIGHT chip." : "No run yet: jump to a rung first.") + "</div>";
    h += H("The DEV button");
    h += row(btn("Move it: " + { tl: "top left", tr: "top right", bl: "bottom left", br: "bottom right" }[LD.devCorner()], "corner"));
    body.innerHTML = h;
  }
  function paintDraw(body) {
    var types = []; LD.CARDS.forEach(function (c) { if (types.indexOf(c.t) < 0) types.push(c.t); });
    var h = row(btn("\u2039 Back", "tab", "tools") + btn("Close menu", "close")) + H("Pick a type, then a card: it goes straight into your hand");
    h += '<div class="dvm-rowsc">' + btn("All", "dtype", "", !DRAW.type ? "on" : "") + types.map(function (t) { return btn(t, "dtype", t, DRAW.type === t ? "on" : ""); }).join("") + "</div>";
    h += '<div class="dvm-pick">' + LD.CARDS.filter(function (c) { return !DRAW.type || c.t === DRAW.type; }).map(function (c) { return '<button type="button" data-a="draw" data-v="' + c.id + '"><span>' + esc(c.name) + "</span><small>" + esc(c.id) + " \u00b7 " + esc(c.t) + " " + esc(c.r) + "</small></button>"; }).join("") + "</div>";
    body.innerHTML = h;
  }

  /* ---------- Save ---------- */
  var CONFIRM = { k: "", t: 0 };
  function paintSave(body) {
    var info = LD.devInfo(), at = info.backupAt ? new Date(info.backupAt).toLocaleString() : "none";
    var h = '<div class="dvm-note">While dev is on the game uses its own save slot (<b>' + esc(info.slot) + "</b>). Your real save (<b>" + esc(info.real) + "</b>) and the game\u2019s other keys were copied at <b>" + esc(at) + "</b> (" + info.backupKeys + " keys) and are not touched.</div>";
    h += H("Restore");
    h += row(btn(CONFIRM.k === "restore" && Date.now() - CONFIRM.t < 4000 ? "Tap again: restore and leave dev" : "Restore my real save", "restore", null, "warn", "puts the backup back, turns dev off, reloads"));
    h += H("Dev save");
    h += row(btn("Unlock everything again", "unlock", null, "", "keeps the dev save, tops it up") + btn(CONFIRM.k === "reset" && Date.now() - CONFIRM.t < 4000 ? "Tap again: reset the dev save" : "Reset the dev save", "reset", null, "", "fresh copy of your real save, all unlocked"));
    h += '<div class="dvm-note">Unlocked: every seat at Lv 10 and promoted past rung 10, every rung, home and room, the whole shop, every card filed and seen in the Card File, the full codex, $999M-class dividends. Rooms and cash inside a run come from each jump.</div>';
    h += H("Dev mode");
    h += row(btn("Turn dev off (same as restore)", "restore", null, "", "") );
    h += '<div class="dvm-note">Open again with <b>?dev=1</b> or <b>#dev</b> on the address, or seven quick taps on the rung title plaque (or the title logo).</div>';
    body.innerHTML = h;
  }

  /* ---------- Fight chip + panel ---------- */
  var POSES = ["idle", "attack", "block", "hit", "defeated", "paid"], poseI = 0, FP = { open: false, node: null };
  function poseNodes() { return qa("#door .sc-opp, #door .sd-opp"); }
  function setPose(p) {
    var ns = poseNodes(), shown = 0;
    ns.forEach(function (n) { n.setAttribute("data-pose", p); n.setAttribute("data-base", p); n.classList.remove("shake", "lunge", "brace"); if (n.querySelector(".p-" + p)) shown++; });
    return { nodes: ns.length, art: shown };
  }
  function intentHtml() {
    var s = api.state(), fg = s && s.fy && s.fy.fight; if (!fg) return "";
    var it = null; try { it = LD.fightIntent(s); } catch (e) {}
    var pat = (fg.pattern || []).map(function (k, i) { var I = LD.INTENTS[k]; return (i + 1 === fg.round ? "<b>" : "<i>") + (I ? I.label : k) + (i + 1 === fg.round ? "</b>" : "</i>"); }).join(" \u2192 ");
    var I1 = it ? LD.INTENTS[it.k] : null;
    return "<b>" + esc(fg.name) + "</b> \u00b7 round " + fg.round + "/" + fg.rounds + " \u00b7 Scrutiny " + fg.scrut + "/" + fg.max + (fg.comp ? " \u00b7 Composure " + fg.comp.cur + "/" + fg.comp.max : "") + "<br>intent: " + (it ? "<b>" + esc(it.label) + " " + it.n + "</b> (" + esc(I1 && I1.meter ? I1.meter : "") + ")" + (I1 && I1.rtext ? " \u00b7 " + esc(I1.rtext) : "") : "\u2014") +
      "<br>block " + (fg.block | 0) + " \u00b7 pattern: " + pat + (fg.done ? "<br><b>done: " + (fg.done.win ? "win" : fg.done.settled ? "settled" : fg.done.ko ? "knocked out" : "loss") + "</b>" : "");
  }
  function fightNode() {
    var n = D.getElementById("dvm-fight"); if (n) return n;
    n = D.createElement("div"); n.id = "dvm-fight"; n.innerHTML = '<button type="button" class="dvm-fchip" data-f="chip">FIGHT</button><div class="dvm-fpanel" hidden></div>';
    D.body.appendChild(n);
    n.addEventListener("click", function (e) { var b = e.target.closest("[data-f]"); if (!b) return; e.stopPropagation(); fightAct(b.getAttribute("data-f"), b.getAttribute("data-v")); });
    return n;
  }
  function placeFight(n) {
    var c = LD.devCorner(), pill = D.getElementById("ld-dev-pill"), pw = pill ? pill.offsetWidth : 50, top = c.charAt(0) === "t", left = c.charAt(1) === "l";
    n.style.cssText = "position:fixed;z-index:2147482500;" + (top ? "top:max(6px,env(safe-area-inset-top));" : "bottom:max(6px,env(safe-area-inset-bottom));") + (left ? "left:" + (pw + 14) + "px;" : "right:" + (pw + 14) + "px;");
    var p = q1(".dvm-fpanel", n); p.style.cssText = "position:fixed;top:max(46px,calc(env(safe-area-inset-top) + 40px));max-height:64vh;overflow:auto;" + (left ? "left:6px;" : "right:6px;");
  }
  function fightPanelHtml() {
    var s = api.state(), fg = s && s.fy && s.fy.fight, done = !!(fg && fg.done);
    var h = '<div class="dvm-row">' + fb("God " + (S.god ? "ON" : "off"), "god", null, S.god ? "go" : "") + fb("Instant win", "win", null, "go") + fb("Instant lose", "lose", null, "warn") + fb("Draw card\u2026", "draw") + fb("Menu", "menu") + "</div>";
    h += '<div class="dvm-row">' + POSES.map(function (p) { return fb(p, "pose", p, p === POSES[poseI % POSES.length] ? "on" : ""); }).join("") + fb("Cycle \u25b6", "cycle") + "</div>";
    h += '<div class="dvm-int" id="dvm-int">' + intentHtml() + "</div>";
    return h + (done ? '<div class="dvm-note">The fight is over: close the door in the game, or jump again.</div>' : "");
  }
  function fb(label, f, v, cls) { return '<button type="button" class="dvm-b' + (cls ? " " + cls : "") + '" data-f="' + f + '"' + (v != null ? ' data-v="' + esc(v) + '"' : "") + ">" + esc(label) + "</button>"; }
  function fightAct(f, v) {
    var s = api.state();
    if (f === "chip") { FP.open = !FP.open; syncFight(true); return; }
    if (f === "menu") { open("tools"); return; }
    if (f === "god") { S.god = !S.god; toast("God mode " + (S.god ? "on: no knock-outs" : "off")); syncFight(true); return; }
    if (f === "win" || f === "lose") { var r = LD.fightForce(s, f === "win"); if (!r.ok) { toast(r.error); return; } api.fightUpdate(r.state); syncFight(true); return; }
    if (f === "draw") { DRAW.from = "fight"; open("draw"); return; }
    if (f === "pose") { poseI = POSES.indexOf(v); var pr = setPose(v); toast("pose: " + v + (pr.nodes ? (pr.art ? "" : " (no sprite for it)") : " (no visitor on screen)")); syncFight(true); return; }
    if (f === "cycle") { poseI = (poseI + 1) % POSES.length; var pc = setPose(POSES[poseI]); toast("pose: " + POSES[poseI] + (pc.nodes && !pc.art ? " (no sprite)" : "")); syncFight(true); return; }
  }
  function syncFight(force) {
    var live = api.fightOpen() && !root.classList.contains("on"), n = D.getElementById("dvm-fight");
    if (!live) { if (n) n.style.display = "none"; return; }
    n = fightNode(); n.style.display = ""; placeFight(n);
    var p = q1(".dvm-fpanel", n); p.hidden = !FP.open;
    if (FP.open) { if (force || !p.firstChild) p.innerHTML = fightPanelHtml(); else { var i = q1("#dvm-int", p); if (i) i.innerHTML = intentHtml(); } }
  }
  setInterval(function () { try { syncFight(false); } catch (e) {} }, 450);

  /* God mode: Composure holds and the meters stay under 100 for the hit; everything else is the engine's own. */
  var origEnd = LD.fightEndRound;
  LD.fightEndRound = function (state) {
    if (!S.god) return origEnd.apply(this, arguments);
    var s = clone(state), fg = s.fy && s.fy.fight;
    var cur0 = fg && fg.comp ? fg.comp.cur : 0;
    if (fg && fg.comp) fg.comp.cur = fg.comp.max + 9999;
    s.unrest = Math.min(s.unrest, 60); s.collapse = Math.min(s.collapse, 60);
    var r = origEnd.call(this, s), f2 = r && r.state && r.state.fy && r.state.fy.fight;
    if (f2 && f2.comp) { f2.comp.cur = Math.max(1, cur0 - (f2.comp.last | 0)); }
    if (r && r.ko) { r.ko = false; }
    return r;
  };

  /* ---------- Actions ---------- */
  function jump(st, o, msg) {
    if (!st) { toast("Could not build that state"); return; }
    close(); clearOverlays();
    setTimeout(function () {
      try { api.resume(st, Object.assign({ noIntro: !S.intro }, o || {})); } catch (e) { toast("Error: " + e.message, 4000); if (window.console) console.error(e); }
      if (msg) toast(msg);
    }, 30);
  }
  function endIt(st) {
    if (!st) { toast("Could not build that end"); return; }
    close(); clearOverlays(); setTimeout(function () { try { api.endScreen(st); } catch (e) { toast("Error: " + e.message, 4000); if (window.console) console.error(e); } }, 30);
  }
  function mk(o) { return kit.make(S.rung, Object.assign({ q: S.q }, o || {})); }
  function clearOverlays() { ["ld-ending", "ld-move"].forEach(function (id) { var n = D.getElementById(id); if (n && n.parentNode) n.parentNode.removeChild(n); }); Array.prototype.forEach.call(D.querySelectorAll(".boss-banner"), function (b) { if (b.parentNode) b.parentNode.removeChild(b); }); var mh = D.getElementById("ld-map-host"); if (mh) { mh.innerHTML = ""; mh.hidden = true; } }
  function go(fn) { close(); clearOverlays(); setTimeout(function () { try { fn(); } catch (e) { toast("Error: " + e.message, 4000); if (window.console) console.error(e); } }, 30); }
  var A = {
    close: close,
    tab: function (v) { S.tab = v; paint(); save(); },
    exec: function (v) { api.setExec(v); paint(); },
    q: function (v) { S.q = +v; save(); paint(); },
    rung: function (v) { S.rung = +v; save(); S.keepScroll = true; paint(); },
    intro: function () { S.intro = !S.intro; save(); S.keepScroll = true; paint(); },
    venue: function () { var o = ["", "home", "away", "lobby"]; S.venue = o[(o.indexOf(S.venue) + 1) % o.length]; save(); S.keepScroll = true; paint(); },
    hub: function (v) { jump(mk({ stage: +v }), { hub: true }); },
    homepre: function (v) { go(function () { api.homePre(S.rung, kit.stageCollapse(+v)); }); },
    moving: function () { go(function () { LD.qaMovingDay(S.rung); }); },
    map: function () { go(function () { api.map(S.rung); }); },
    desk: function () { jump(mk({}), {}); },
    desk0: function () { jump(mk({ rooms: "none" }), {}); },
    fight: function (v) { jump(kit.regular(mk({}), v, S.venue || null), {}); },
    boss: function () { jump(kit.boss(mk({ q: 4 })), {}); },
    bosscard: function () { jump(mk({ q: 4 }), { noIntro: true }); setTimeout(function () { try { api.bossCard(LD.LADDER_QUARTERS); } catch (e) { toast("Error: " + e.message); } }, 700); },
    bossconfirm: function () { jump(mk({ q: 4 }), { noIntro: true }); setTimeout(function () { try { api.bossConfirm(); } catch (e) { toast("Error: " + e.message); } }, 700); },
    bossbanner: function () { var s = mk({ q: 4 }); s.fy.bannerQ = 0; jump(s, { noIntro: true }); },
    reward: function () { jump(kit.bossResult(mk({ q: 4 }), true), {}); },
    end: function (v) { var p = String(v).split(":"), kind = p[0]; endIt(kit.ended(S.rung, kind, { ending: p[1] || null, exec: api.exec() })); },
    ending: function (v) { var p = v.split(":"), s = mk({}); s.ladder.pages = p[0] === "full" ? { res: 2, ec: 0 } : { res: 0, ec: 100 }; go(function () { api.ending(s, +p[1]); }); },
    go: function (v) { go(function () { api.go[v](); }); },
    link: function (v) { location.href = location.pathname + v; },
    face: function (id) {
      var o = LD.OPPONENTS[id], r = kit.faceRung(id), s = kit.make(r, { q: o.boss ? 4 : S.q });
      if (id === "june_r3") { s.fy.fates = s.fy.fates || {}; s.fy.fates.june = { how: "crushed", out: null, q: 2, act: 1, who: "June Park", dealId: null }; }
      if (o.boss && LD.LADDER_PACKETS[o.boss] && LD.rungDef(r).boss === o.boss) { jump(kit.boss(s), {}); return; }
      jump(kit.regular(s, o.boss || o.base || "regulator", S.venue || null, id), {});
    },
    /* cards */
    ctype: function (v) { CG.type = v; CG.i = 0; paint(); }, crar: function (v) { CG.rar = v; CG.i = 0; paint(); }, crung: function (v) { CG.rung = +v; CG.i = 0; paint(); },
    cshared: function () { CG.shared = !CG.shared; CG.i = 0; paint(); },
    cprev: function () { cardStep(-1); }, cnext: function () { cardStep(1); },
    cup: function (v) { CG.up = !!+v; S.keepScroll = true; paint(); }, cgr: function (v) { CG.gr = CG.gr === +v ? 1 : +v; S.keepScroll = true; paint(); },
    cgrid: function () { CG.grid = !CG.grid; paint(); }, cpick: function (v) { CG.i = +v; CG.grid = false; paint(); },
    /* plates */
    pcat: function (v) { S.plate.cat = v; S.plate.i = 0; paint(); }, pprev: function () { plateStep(-1); }, pnext: function () { plateStep(1); },
    pjump: function (v) { plateStep(+v); }, pfit: function () { S.plate.fit = !S.plate.fit; S.keepScroll = true; paint(); },
    pbg: function () { S.plate.bg = { ink: "chk", chk: "paper", paper: "ink" }[S.plate.bg]; S.keepScroll = true; paint(); },
    pgrid: function () { S.plate.grid = !S.plate.grid; paint(); }, ppick: function (v) { S.plate.i = +v; S.keepScroll = true; paint(); },
    /* tools */
    god: function () { S.god = !S.god; toast("God mode " + (S.god ? "on" : "off")); paint(); },
    drawtab: function () { if (!api.fightOpen()) { toast("Open a fight first"); return; } DRAW.from = "tools"; S.tab = "draw"; paint(); },
    dtype: function (v) { DRAW.type = v; paint(); },
    draw: function (v) {
      var s = clone(api.state()), f = s.fy, fg = f && f.fight; if (!fg || fg.done) { toast("No live fight"); return; }
      f.uid = (f.uid || 0) + 1; var c = { u: f.uid, id: v, up: 0, fx: null }; if (f.grades && f.grades[v] > 1 && !LD.isCurse(v)) c.gr = Math.min(3, f.grades[v] | 0);
      f.deck.push(c); fg.hand.push(c.u); fg.draw = (fg.draw || []).filter(function (u) { return u !== c.u; });
      api.fightUpdate(s); toast("In your hand: " + LD.cardDef(v).name);
    },
    stage: function (v) { var s = clone(api.state()); s.collapse = kit.stageCollapse(+v); go(function () { api.resume(s, { hub: true, keepIntro: true }); }); },
    cash: function () { var s = clone(api.state()); s.cash = 999; go(function () { api.resume(s, { hub: hubOpen(), keepIntro: true }); }); },
    unrest0: function () { var s = clone(api.state()); s.unrest = 0; go(function () { api.resume(s, { hub: hubOpen(), keepIntro: true }); }); },
    rooms: function () { var s = clone(api.state()), d = LD.rungDef(LD.rungOf(s)), co = s.house.era.company; d.rooms.forEach(function (k) { co[k].lv = d.maxLv; co[k].build = 0; }); go(function () { api.resume(s, { hub: true, keepIntro: true }); }); },
    corner: function () { var o = ["bl", "br", "tr", "tl"], c = o[(o.indexOf(LD.devCorner()) + 1) % 4]; LD.devCorner(c); paint(); syncFight(true); },
    /* save */
    restore: function () {
      if (!(CONFIRM.k === "restore" && Date.now() - CONFIRM.t < 4000)) { CONFIRM = { k: "restore", t: Date.now() }; paint(); setTimeout(function () { if (S.tab === "save") paint(); }, 4100); return; }
      LD.devDisable(); toast("Real save restored. Reloading\u2026"); setTimeout(function () { location.reload(); }, 400);
    },
    unlock: function () { var m = LD.devUnlockAll(api.meta()); var live = api.state(); api.saveMeta(m); toast("Everything unlocked again"); paint(); },
    reset: function () {
      if (!(CONFIRM.k === "reset" && Date.now() - CONFIRM.t < 4000)) { CONFIRM = { k: "reset", t: Date.now() }; paint(); setTimeout(function () { if (S.tab === "save") paint(); }, 4100); return; }
      LD.devSeedSlot(true); toast("Dev save reset. Reloading\u2026"); setTimeout(function () { location.reload(); }, 400);
    }
  };
  function hubOpen() { var r = D.getElementById("house-root"); return !!(r && r.classList.contains("is-open") && r.querySelector("#ld-hub")); }
  function cardStep(d) { if (!CG.ids.length) return; CG.i = (CG.i + d + CG.ids.length) % CG.ids.length; S.keepScroll = true; paint(); }
  function plateStep(d) { var l = PL.cats && PL.cats[S.plate.cat]; if (!l || !l.length) return; S.plate.i = (S.plate.i + d + l.length * 10) % l.length; S.keepScroll = true; paint(); }
  root.addEventListener("click", function (e) {
    if (e.target === root) { close(); return; }
    var b = e.target.closest("[data-a]"); if (!b) return;
    var a = b.getAttribute("data-a"), v = b.getAttribute("data-v"); if (A[a]) A[a](v);
  });
  /* swipe and arrow keys for the card and plate viewers */
  (function () {
    var x0 = null, y0 = 0;
    root.addEventListener("touchstart", function (e) { var t = e.touches[0]; if (e.target.closest(".dvm-stage")) { x0 = t.clientX; y0 = t.clientY; } else x0 = null; }, { passive: true });
    root.addEventListener("touchend", function (e) {
      if (x0 == null) return; var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (S.tab === "cards") cardStep(dx < 0 ? 1 : -1); else if (S.tab === "plates") plateStep(dx < 0 ? 1 : -1); }
    }, { passive: true });
    D.addEventListener("keydown", function (e) {
      if (!root.classList.contains("on")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") { if (S.tab === "cards") cardStep(1); else if (S.tab === "plates") plateStep(1); }
      if (e.key === "ArrowLeft") { if (S.tab === "cards") cardStep(-1); else if (S.tab === "plates") plateStep(-1); }
    });
    window.addEventListener("resize", function () { if (root.classList.contains("on") && S.tab === "cards") fitCard(); });
  })();

  LD.devMenu = { open: open, close: close, kit: kit, state: S, paint: paint, toast: toast };
})();
