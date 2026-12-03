/* Last Dividend — Phase 2 house view (1978 Mara shell). Render only; ui.js drives the turn.
   Behind LD.HOUSE_RULES / state.ruleset. Shop runs never call this. */
(function () {
  var BASE = "assets/house/1978/";
  LD.HOUSE_TURN_MS = 1000;
  LD.HOUSE_FRAMES = [
    { id: "turn-1-before", src: BASE + "turn-1-before-clean.webp", at: 0 }, /* brass pins painted out (turn-1-before.webp kept): matches the glass-pin desk */
    { id: "turn-2-push", src: BASE + "turn-2-push.webp", at: 0.14 },
    { id: "turn-3-spin1", src: BASE + "turn-3-spin1.webp", at: 0.32 },
    /* spin2b: a repaint at the same camera distance as 3 and 5 (the old turn-4-spin2 used a wider camera; the original is kept in art-src/house-originals) */
    { id: "turn-4-spin2b", src: BASE + "turn-4-spin2b.webp", at: 0.5 },
    { id: "turn-5-warm", src: BASE + "turn-5-warm.webp", at: 0.68 },
    { id: "turn-6-after", src: BASE + "turn-6-after.webp", at: 0.86 }
  ];

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function hasRes(state, id) {
    return !!(state && state.house && state.house.residents && state.house.residents.some(function (r) { return r.id === id; }));
  }
  function roomOf(state, id) { return state.house && state.house.rooms ? state.house.rooms[id] : null; }
  function fyBusy(state) {
    if (LD.fyBusy) return !!LD.fyBusy(state);
    var f = state && state.fy;
    return !!(f && (f.fight && !f.fight.done || f.reward || f.memo || f.draft));
  }
  function away(state) { return !!(state && state.fy && state.fy.fight && state.fy.fight.venue === "away"); }
  function visitorSeated(state) {
    var f = state && state.fy;
    return !!(f && f.fight && !f.fight.done);
  }

  /* At home, no visitor, no fight: you may peek at the house and still pick a deal. */
  LD.houseCanPeek = function (state) {
    if (!LD.isHouse(state) || !state || state.ended) return false;
    if (visitorSeated(state) || fyBusy(state) || away(state)) return false;
    return true;
  };
  /* Auto-turn once you are at home and out of table moves for the quarter. */
  LD.houseCanAutoTurn = function (state) {
    if (!LD.houseCanPeek(state)) return false;
    if (state.phase !== "bunker" || !state.dealPickedThisTurn) return false;
    return true;
  };

  var BAND = {
    helen: { name: "Helen", role: "Power", line: "Lights on once a fight. Unthanked." },
    tom: { name: "Tom", role: "Water", line: "Water deals soften. Tank \u201cis fine\u201d." },
    lila: { name: "Lila", role: "Press", line: "Eases the street. Writes it all down." },
    nia: { name: "Nia", role: "Food", line: "Stores stretch. Door starts guarded." },
    eli: { name: "Eli", role: "Air", line: "Dirty jobs sting less. Unpaid overtime." }
  };
  var ROOM_EMPTY = {
    power: { name: "Power", line: "Hums along. Nobody home." },
    water: { name: "Water", line: "Full tank. Nobody to blame." },
    air: { name: "Air", line: "Fans turning. Nobody home." },
    food: { name: "Food", line: "Pantry stocked. Nobody hungry." }
  };
  var ROOM_OF_RES = { helen: "power", tom: "water", nia: "food", eli: "air" };
  var DOOR_LINE = {
    helen: "Knows which fixes were cheap.",
    tom: "Says the cistern is fine.",
    lila: "Reporter. Brought a notebook.",
    nia: "Cook. Keeps the pantry honest.",
    eli: "Junior tech. Has read the dials."
  };
  var PROM_SHORT = {
    "helen-parts": "A crate for the generator",
    "helen-nights": "Cover her quiet night",
    "tom-sister": "A bunk saved for Rosa",
    "tom-well": "Leave the town well alone",
    "nia-plate": "A plate for whoever is in",
    "nia-door": "Nobody turned from her door",
    "lila-notes": "Her notes stay in the house",
    "lila-file": "She files at the seal, not before",
    "eli-filter": "A real filter for the intake",
    "eli-hours": "Off nights before the doors close"
  };
  LD.houseBreakCost = function (state, rec) {
    var def = LD.housePromiseDef && LD.housePromiseDef(rec.defId);
    var fx = def && def.brk ? def.brk(state, rec) : { unrest: 4 };
    var parts = [];
    if (fx.unrest) parts.push("Unrest +" + fx.unrest);
    if (fx.cheap) parts.push(cap(fx.cheap) + " cheap");
    if (fx.leak) parts.push("a leak");
    if (fx.blockBonus) parts.push("no house bonus");
    return parts.join(", ");
  };
  LD.houseKeepCost = function (state, rec) {
    var def = LD.housePromiseDef && LD.housePromiseDef(rec.defId);
    var fx = def && def.keep ? def.keep(state, rec) : {};
    var parts = [];
    if (fx.cash) parts.push("$" + fx.cash + "M");
    if (fx.stores) parts.push(fx.stores < 0 ? (-fx.stores) + " Stores" : "+" + fx.stores + " Stores");
    if (fx.reserve && !parts.length) parts.push("a bunk held");
    return { text: parts.join(" + "), blocked: !!fx.blocked };
  };

  LD.houseBandItems = function (state) {
    var items = [], seen = {};
    if (!state || !state.house) return items;
    (state.house.residents || []).forEach(function (r) {
      var b = BAND[r.id];
      if (!b) return;
      seen[ROOM_OF_RES[r.id] || r.id] = true;
      items.push({ id: r.id, name: b.name, role: b.role, line: b.line, kind: "person" });
    });
    ["power", "water", "air", "food"].forEach(function (id) {
      var room = roomOf(state, id);
      if (!room || !room.on || seen[id]) return;
      var e = ROOM_EMPTY[id];
      items.push({ id: id, name: e.name, role: "", line: e.line, kind: "room" });
    });
    return items;
  };

  /* Act III (Now) feeds show the present-day bunker; Acts I-II (and old saves before Q9) keep the 1978 feeds */
  function feedBase(state) { return LD.eraAct && LD.eraAct(state) === 3 ? "assets/house/now/feed/" : BASE + "feed/"; }
  LD.houseFeedBase = feedBase;
  /* Per-exec Now bunkers: an exec listed here has his own on/dark feeds under now/feed/<id>/; the kinds not painted for him
     (the empty rooms) and Lila keep the shared feed; `only` limits it to the rooms painted for her (Imani: her hydroponics, food) */
  LD.HOUSE_EXEC_FEED = { reid: { on: 1, dark: 1 }, imani: { on: 1, dark: 1 } };
  function feedSrc(state, systemId, kind) {
    var x = LD.HOUSE_EXEC_FEED[state && state.executiveId], now = LD.eraAct && LD.eraAct(state) === 3;
    var own = now && x && x[kind] && (!x.only || x.only.indexOf(systemId) >= 0);
    return feedBase(state) + (own ? state.executiveId + "/" : "") + systemId + "-" + kind + ".webp";
  }
  LD.houseFeedSrc = feedSrc;
  /* On-state loops that passed QA. 1978-power shipped on the v2 regen (steady lamp, static generator). */
  LD.HOUSE_FEED_VID = {
    "1978/air": 1, "1978/food": 1, "1978/power": 1, "1978/water": 1,
    "now/air": 1, "now/food": 1, "now/power": 1, "now/water": 1,
    "now/imani/air": 1, "now/imani/food": 1, "now/imani/power": 1, "now/imani/water": 1,
    "now/reid/air": 1, "now/reid/food": 1, "now/reid/power": 1, "now/reid/water": 1
  };
  function feedVidStub(state, systemId) {
    var stub = feedSrc(state, systemId, "on").replace(/\.webp$/, "");
    var key = stub.replace(/^assets\/house\//, "").replace("/feed/", "/").replace(/-on$/, "");
    return LD.HOUSE_FEED_VID[key] ? stub : "";
  }
  LD.houseFeedVidStub = feedVidStub;
  var PUB_TAPE = { water: "LOW PRESSURE", power: "BROWNOUT", air: "BAD AIR", food: "SHORT SUPPLY" };
  function feedCell(state, systemId, resId, picked) {
    var room = roomOf(state, systemId) || { on: false };
    var occupied = resId && hasRes(state, resId);
    var failing = !!(room.on && room.quality === "cheap" && !hasRes(state, "helen"));
    /* Now: a failing public network reaches the bunker feed (static + tape) until it recovers */
    var pub = LD.eraAct && LD.eraAct(state) === 3 && LD.gridLevel ? LD.gridLevel(state, systemId) : 0;
    var kind = !room.on ? "dark" : occupied ? "on" : "empty";
    var src = feedSrc(state, systemId, kind);
    var label = occupied ? (LD.houseResident(resId) || {}).name : room.on ? (ROOM_EMPTY[systemId] || {}).name : systemId;
    var cls = "hv-cell is-" + kind + (failing ? " is-failing" : "") + (room.on ? " is-lit" : "");
    if (picked === systemId) cls += " is-picked";
    var tap = occupied ? " data-leave=\"" + resId + "\"" : " data-pick=\"" + systemId + "\"";
    var vid = "";
    if (kind === "on") {
      var stub = feedVidStub(state, systemId);
      if (stub) vid = " data-feedvid=\"" + stub + "\"";
    }
    return '<button type="button" class="' + cls + '" data-feed="' + systemId + '"' + tap + vid + ' aria-label="' + esc(label || systemId) + '">' +
      '<img src="' + src + '" alt="" draggable="false">' +
      (failing || pub ? '<i class="hv-static' + (pub && !failing ? " is-pub" : "") + '" aria-hidden="true"></i>' : "") +
      (pub ? '<span class="hv-tape" aria-hidden="true">' + PUB_TAPE[systemId] + "</span>" : "") +
      '<span class="hv-ftag is-' + (failing ? "fail" : room.on ? "on" : "off") + '" aria-hidden="true"><i></i>' + systemId.toUpperCase() + "</span>" +
      "</button>";
  }

  /* Lila is not a system room: she gets a tall strip of the feed, inside the glass, only once she is in. */
  LD.renderHouseFeed = function (state, ui) {
    var pk = LD.housePickFeed ? LD.housePickFeed(state, ui && ui.feed) : null;
    var lila = hasRes(state, "lila");
    var h = '<div class="hv-screen' + (lila ? " has-lila" : "") + '" aria-label="Bunker feed">';
    h += feedCell(state, "power", "helen", pk);
    h += feedCell(state, "water", "tom", pk);
    h += feedCell(state, "air", "eli", pk);
    h += feedCell(state, "food", "nia", pk);
    if (lila) {
      var lr = LD.houseResident("lila") || { name: "Lila Brenner" };
      h += '<button type="button" class="hv-cell hv-lila is-on is-lit" data-leave="lila" aria-label="' + esc(lr.name) + '">' +
        '<img src="' + feedBase(state) + 'lila.webp" alt="" draggable="false"></button>';
    }
    h += "</div>";
    return h;
  };

  LD.renderHouseBand = function (state) {
    var items = LD.houseBandItems(state);
    if (!items.length) return "";
    var stores = state.house && state.house.stores != null ? state.house.stores : 0;
    var mood = stores >= 6 ? "comfortable" : stores >= 4 ? "holding" : "tight";
    var h = '<aside class="hv-band" aria-label="This run">';
    h += '<p class="hv-band-k">This run</p>';
    h += '<ul class="hv-band-list">';
    items.forEach(function (it) {
      h += '<li class="hv-band-item hv-' + it.kind + '"><b>' + esc(it.name) + (it.role ? " \u00b7 " + esc(it.role) : "") + "</b><span>" + esc(it.line) + "</span></li>";
    });
    h += "</ul>";
    h += '<p class="hv-stores">Stores <b>' + stores + "</b> \u00b7 " + mood + "</p>";
    var inl = LD.eraInheritLine ? LD.eraInheritLine(state) : "";
    if (inl) h += '<p class="hv-inherit">' + esc(inl) + "</p>";
    h += "</aside>";
    return h;
  };

  function promiseChoices(state, residentId, selected) {
    var list = (LD.HOUSE_PROMISES || []).filter(function (p) { return p.residentId === residentId; });
    if (!list.length) return "";
    var h = '<div class="hv-promises" role="radiogroup" aria-label="Give your word, optional">';
    h += '<p class="hv-prom-k">Give your word <small>optional</small></p>';
    list.forEach(function (p) {
      var on = selected === p.id;
      var due = Math.min(12, (state.turn | 0) + (p.dueIn || 2));
      h += '<label class="hv-prom' + (on ? " on" : "") + '"><input type="radio" name="hv-prom" value="' + esc(p.id) + '"' + (on ? " checked" : "") + ">" +
        "<span>" + esc(PROM_SHORT[p.id] || p.text) + "<small> \u00b7 Q" + due + "</small></span></label>";
    });
    h += '<label class="hv-prom' + (!selected ? " on" : "") + '"><input type="radio" name="hv-prom" value=""' + (!selected ? " checked" : "") + "><span>No promise</span></label>";
    h += "</div>";
    return h;
  }

  LD.renderHouseArrival = function (state, opts) {
    opts = opts || {};
    var arr = LD.houseArrival && LD.houseArrival(state);
    if (!arr) return "";
    var res = LD.houseResident(arr.id) || { id: arr.id, name: arr.id };
    var can = LD.houseCanAdmit ? LD.houseCanAdmit(state, arr.id) : null;
    var replace = can === "replace";
    var blocked = can && can !== "replace";
    var cost = LD.housePayOffCost ? LD.housePayOffCost(state, arr.id) : 0;
    var occupant = null;
    if (replace && res.room && state.house.rooms[res.room]) occupant = LD.houseResident(state.house.rooms[res.room].by);
    var h = '<article class="hv-card hv-arrival" role="dialog" aria-label="Someone at the door">' + cardX();
    h += "<header><small>At the door</small><h2>" + esc(res.name) + "</h2></header>";
    h += '<p class="hv-line">' + esc(DOOR_LINE[res.id] || "") + "</p>";
    if (replace && occupant) h += '<p class="hv-note">' + esc(occupant.name.split(" ")[0]) + " leaves. Unrest +3.</p>";
    if (blocked) h += '<p class="hv-note">' + esc(can) + "</p>";
    var openN = (state.house.promises || []).filter(function (p) { return p.status === "open"; }).length;
    if (openN < 2) h += promiseChoices(state, res.id, opts.promiseId || null);
    h += '<div class="hv-verbs v3">';
    if (replace) h += '<button type="button" class="btn btn-coral" id="hv-admit" data-verb="replace"><b>Replace</b></button>';
    else h += '<button type="button" class="btn btn-coral" id="hv-admit" data-verb="admit"' + (blocked ? " disabled" : "") + "><b>Admit</b></button>";
    h += '<button type="button" class="btn" id="hv-payoff"><b>Pay off</b><small>$' + cost + "M</small></button>";
    h += '<button type="button" class="btn" id="hv-turnaway"><b>Turn away</b></button>';
    h += "</div></article>";
    return h;
  };

  /* Someone at the door waits as a chip by the door; tap opens her card. */
  LD.renderHouseKnock = function (state, kind) {
    var who = null, what = "knocking";
    if (kind === "arrival") { var arr = LD.houseArrival && LD.houseArrival(state); if (arr) who = LD.houseResident(arr.id) || { name: arr.id }; }
    else if (kind === "word") { var rec = LD.houseDuePromise && LD.houseDuePromise(state); if (rec) { who = LD.houseResident(rec.residentId); what = "your word is due"; } }
    if (!who) return "";
    return '<button type="button" class="hv-knock" id="hv-knock" data-kind="' + kind + '" aria-label="' + esc(who.name + ", " + what + ". Open") + '"><i class="hv-knock-dot" aria-hidden="true"></i><b>' + esc(who.name) + "</b><span> \u00b7 " + what + "</span></button>";
  };
  function cardX() { return '<button type="button" class="hv-card-x" id="hv-card-x" aria-label="Back to the room">\u00d7</button>'; }
  LD.renderHouseWord = function (state) {
    var rec = LD.houseDuePromise && LD.houseDuePromise(state);
    if (!rec) return "";
    var who = LD.houseResident(rec.residentId) || { name: "them" };
    var keep = LD.houseKeepCost(state, rec);
    var brk = LD.houseBreakCost(state, rec);
    var h = '<article class="hv-card hv-word" role="dialog" aria-label="A promise comes due">' + cardX();
    h += "<header><small>The Word \u00b7 due</small><h2>" + esc(who.name) + "</h2></header>";
    h += '<p class="hv-line">' + esc(PROM_SHORT[rec.defId] || rec.text) + ".</p>";
    if (keep.blocked) h += '<p class="hv-note">You turned someone away. This one cannot be kept.</p>';
    h += '<div class="hv-verbs v3">';
    h += '<button type="button" class="btn btn-coral" id="hv-keep"' + (keep.blocked ? " disabled" : "") + "><b>Keep</b>" + (keep.text ? "<small>" + esc(keep.text) + "</small>" : "") + "</button>";
    h += '<button type="button" class="btn" id="hv-postpone"' + (rec.postponed ? " disabled" : "") + "><b>Postpone</b><small>" + (rec.postponed ? "used" : "once") + "</small></button>";
    h += '<button type="button" class="btn" id="hv-break"><b>Break</b><small>' + esc(brk) + "</small></button>";
    h += "</div></article>";
    return h;
  };

  LD.houseLeaveCopy = function (state, id) {
    var res = LD.houseResident(id);
    if (!res) return { title: "", line: "" };
    var unrest = 4;
    if (id === "nia") unrest = 6;
    if (id === "lila") unrest = 2;
    var room = res.room ? roomOf(state, res.room) : null;
    var stays = !!(room && room.base && room.base !== id);
    var line = "Ask " + res.name + " to leave?";
    if (res.room) line += stays ? " " + cap(res.room) + " stays on, empty." : " " + cap(res.room) + " goes dark.";
    line += " Unrest +" + unrest + ".";
    if (id === "nia") line += " The house bonus is off the table.";
    if (id === "lila") line += " One leak roll as she leaves.";
    return { title: "Ask " + res.name + " to leave?", line: line, unrest: unrest };
  };
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  LD.renderHouseLeave = function (state, id) {
    var c = LD.houseLeaveCopy(state, id);
    if (!c.title) return "";
    var h = '<div class="hv-sheet" role="dialog" aria-label="' + esc(c.title) + '">';
    h += "<p>" + esc(c.line) + "</p>";
    h += '<div class="hv-verbs">';
    h += '<button type="button" class="btn btn-coral" id="hv-leave-ok">Ask to leave</button>';
    h += '<button type="button" class="btn" id="hv-leave-no">Close</button>';
    h += "</div></div>";
    return h;
  };

  LD.renderHouseHud = function (state) {
    if (!state) return "";
    return '<div class="hv-hud" aria-label="Meters">' +
      '<span class="hv-m cash"><small>Cash</small><b>$' + (state.cash | 0) + "M</b></span>" +
      '<span class="hv-m unrest"><small>Unrest</small><b>' + (state.unrest | 0) + "</b></span>" +
      '<span class="hv-m collapse"><small>Collapse</small><b>' + (state.collapse | 0) + "</b></span>" +
      '<span class="hv-m q"><small>Quarter</small><b>Q' + (state.turn | 0) + "</b></span>" +
      "</div>";
  };


  /* ---------- Era goals view: 1978 holdings board, 2008 island model, Now bunker. Mara has the full plates; every other
     exec keeps their own TV and shows the same facility / site vignettes in its four cells. ---------- */
  var ERA_ART = "assets/house/era/";
  var ERA_YEAR = { 1: "1978", 2: "2008", 3: "Now" };
  var ERA_GOAL_LINE = { 1: "Act I goal \u00b7 all four facilities running by Q4", 2: "Act II goal \u00b7 build the island by Q8", 3: "Act III goal \u00b7 seal with all four rooms holding" };
  /* Mara's plates, % of the 720x1280 rig: the board's four glass panels, the island model's four sites (pin, chip). */
  var BOARD_PANELS = { power: [101, 307, 152, 134], water: [294, 315, 143, 129], air: [102, 497, 151, 133], food: [295, 497, 143, 128] };
  var ISLE_SITES = { water: { pin: [125, 545], chip: [158, 440] }, power: { pin: [360, 520], chip: [362, 396] }, food: { pin: [190, 690], chip: [172, 808] }, air: { pin: [430, 650], chip: [470, 790] } };
  var SLOT_ORDER = { 1: ["power", "water", "air", "food"], 2: ["water", "power", "food", "air"] };
  function pct(v, of) { return (100 * v / of).toFixed(2) + "%"; }
  LD.eraFullArt = function (state) { return !!(state && state.executiveId === "mara"); };
  LD.eraShows = function (state) { return !!(state && state.house && state.house.era && LD.eraAct && LD.eraAct(state) <= 2); };
  /* Mara's chair turn per era: the plates she turns between and the clip of the turn (ui.js plays it, plate crossfade fallback).
     start/end: 720x1280 plates (start null = the shared 1978 turn plates); clip: base name of <clip>.mp4 (H.264) + <clip>.webm (VP9)
     in the row's dir: the whip pan made by scripts/whip_turn.py from these same plates (no generated video); false = plate crossfade only.
     cls: extra .hv-root class (is-now-panel lays the feed on the frameless wall panel); fg: Mara cut out of the end plate, drawn above
     the feed where her head overlaps the panel. */
  var MARA_DIR = ERA_ART + "mara/";
  LD.MARA_TURN = {
    1978: { start: null, end: MARA_DIR + "board-after.webp", clip: "whip-1978" },
    2008: { start: MARA_DIR + "2008-start.webp", end: MARA_DIR + "2008-end.webp", clip: "whip-2008" },
    /* Now: the start plate's window shows the island stage (2 smoke off the far city, 3 the city burning), each with its own whip */
    now: { start: MARA_DIR + "now-start.webp", end: MARA_DIR + "now-end.webp", clip: "whip-now", cls: "is-now-panel", fg: MARA_DIR + "now-end-fg.webp",
      stages: { 2: { start: MARA_DIR + "now-start-2.webp", clip: "whip-now-2" }, 3: { start: MARA_DIR + "now-start-3.webp", clip: "whip-now-3" } } }
  };
  LD.MARA_TURN_DIR = MARA_DIR;
  /* Per-exec house turns (MG-11): exec id -> { dir, eraOnly, eras: { 1978, 2008, now } }. Each era row has the MARA_TURN shape plus,
     for an exec with his own painted screen:
       screen: { quad: [TL, TR, BR, BL] in rig px, size: [w, h] flat layout px, gap, r } — the feed / era cells are laid out flat at
               size and mapped onto the painted glass (a perspective quad), instead of the shared CRT rect;
       keep: [top, bottom] plate px kept clear of the HUD / goal / dock on short screens (sizeHouseRig).
     clip: "whip-<era>" = the whip pan in dir (scripts/whip_turn.py); false = plate crossfade (the six frames in 1978, start -> end in 2008/Now).
     eraOnly: the rows need the era block (Mara's 1978/2008 end plates are the board / island); old saves get the shared TV turn.
     Execs with no row (and Mara with no era block) keep the shared 1978 TV room and its six frames; LD.SHARED_TURN gives that turn its
     whip, frame 1 -> frame 6, one clip per exec in every era. */
  var REID_DIR = ERA_ART + "reid/";
  var IMANI_DIR = ERA_ART + "imani/";
  var JULIAN_DIR = ERA_ART + "julian/", SOREN_DIR = ERA_ART + "soren/", CASSIUS_DIR = ERA_ART + "cassius/";
  LD.EXEC_TURN = {
    mara: { dir: MARA_DIR, eraOnly: true, eras: LD.MARA_TURN },
    reid: { dir: REID_DIR, eras: {
      /* 1978: his six frames (exec/reid/turn-*), the console TV's glass */
      1978: { start: null, end: null, clip: "whip-1978", screen: { quad: [[84, 450], [357, 461], [358, 671], [83, 685]], size: [300, 244], gap: 2, r: 14 }, keep: [440, 700] },
      /* 2008: wall-hung screen; his shoulder overlaps its lower right corner */
      2008: { start: REID_DIR + "2008-start.webp", end: REID_DIR + "2008-end.webp", clip: "whip-2008", fg: REID_DIR + "2008-end-fg.webp",
        screen: { quad: [[39, 415], [471, 424], [471, 771], [39, 792]], size: [540, 452], gap: 6, r: 0 }, keep: [405, 800], keepX: 30 },
      /* Now: the bunker wall panel; his head overlaps its right edge; the start's window shows the island stage, each with its own whip */
      now: { start: REID_DIR + "now-start.webp", end: REID_DIR + "now-end.webp", clip: "whip-now", cls: "is-now-panel", fg: REID_DIR + "now-end-fg.webp",
        stages: { 2: { start: REID_DIR + "now-start-2.webp", clip: "whip-now-2" }, 3: { start: REID_DIR + "now-start-3.webp", clip: "whip-now-3" } },
        screen: { quad: [[100, 209], [540, 231], [540, 635], [100, 651]], size: [880, 846], gap: 10, r: 0 }, keep: [200, 660] }
    } },
    /* Imani Okoye (2026-12-01): her own turn plates every era (start / end, the whip between them, her head and shoulders cut out as fg).
       1978: a 2x2 bank of four CRTs, one era cell per glass (cols / rows = the four glasses, the gaps the bezels, clear = no backing
       so the cabinets show between them); 2008: the wall screen; Now: the bunker wall panel. Her head overlaps each screen's lower right. */
    imani: { dir: IMANI_DIR, eras: {
      1978: { start: IMANI_DIR + "1978-start.webp", end: IMANI_DIR + "1978-end.webp", clip: "whip-1978", fg: IMANI_DIR + "1978-end-fg.webp",
        screen: { quad: [[31, 305], [487, 320], [487, 746], [31, 761]], size: [456, 456], gap: "85px 52px", cols: "222fr 182fr", rows: "189fr 182fr", cellR: 18, clear: true }, keep: [295, 770], keepX: 30 },
      2008: { start: IMANI_DIR + "2008-start.webp", end: IMANI_DIR + "2008-end.webp", clip: "whip-2008", fg: IMANI_DIR + "2008-end-fg.webp",
        screen: { quad: [[40, 231], [531, 267], [531, 662], [40, 692]], size: [540, 470], gap: 8, r: 0 }, keep: [225, 700], keepX: 30 },
      /* Now: the start plate's window shows the island stage too (2 smoke off the far city, 3 the city burning), with its own whip */
      now: { start: IMANI_DIR + "now-start.webp", end: IMANI_DIR + "now-end.webp", clip: "whip-now", cls: "is-now-panel", fg: IMANI_DIR + "now-end-fg.webp",
        stages: { 2: { start: IMANI_DIR + "now-start-2.webp", clip: "whip-now-2" }, 3: { start: IMANI_DIR + "now-start-3.webp", clip: "whip-now-3" } },
        screen: { quad: [[52, 194], [546, 251], [546, 682], [52, 712]], size: [900, 860], gap: 10, r: 0 }, keep: [190, 715], keepX: 30 }
    } },
    /* Julian, Soren and Cassius (2026-12-01): their own turn every era. 1978: from behind in the red swivel chair, turned to the
       console TV (its glass one screen, like Reid's); 2008: turned to a 2x2 video wall on a credenza (cols / rows = its four panels,
       the gaps its bezels); Julian's chair back and Cassius's decanter overlap the wall's lower right, so those are cut out as fg.
       Now: start from behind in his
       own chair, the island stage in the window; end: turned to a wall of four CCTV monitors, the feed's four cells one per glass
       (cols / rows / gap measured off the painted glasses, mapped through the bank's perspective quad). Julian's head overlaps the
       lower right bezel, so his is cut out as fg. */
    julian: { dir: JULIAN_DIR, eras: {
      1978: { start: JULIAN_DIR + "1978-start.webp", end: JULIAN_DIR + "1978-end.webp", clip: "whip-1978",
        screen: { quad: [[113, 596], [366, 590], [363, 770], [113, 790]], size: [277, 206], gap: 2, r: 14 }, keep: [580, 800], keepX: 105 },
      2008: { start: JULIAN_DIR + "2008-start.webp", end: JULIAN_DIR + "2008-end.webp", clip: "whip-2008", fg: JULIAN_DIR + "2008-end-fg.webp",
        screen: { quad: [[44, 420], [467, 430], [467, 770], [44, 792]], size: [529, 445], gap: "16px 6px", cols: "214fr 204fr", rows: "172fr 171fr", cellR: 2, clear: true }, keep: [410, 802], keepX: 36 },
      now: { start: JULIAN_DIR + "now-start.webp", end: JULIAN_DIR + "now-end.webp", clip: "whip-now", fg: JULIAN_DIR + "now-end-fg.webp",
        stages: { 2: { start: JULIAN_DIR + "now-start-2.webp", clip: "whip-now-2" }, 3: { start: JULIAN_DIR + "now-start-3.webp", clip: "whip-now-3" } },
        screen: { quad: [[137, 242], [490, 250], [490, 540], [137, 544]], size: [706, 592], gap: "90px 78px", cols: "319fr 309fr", rows: "253fr 249fr", cellR: 36, clear: true }, keep: [232, 585], keepX: 130 }
    } },
    soren: { dir: SOREN_DIR, eras: {
      1978: { start: SOREN_DIR + "1978-start.webp", end: SOREN_DIR + "1978-end.webp", clip: "whip-1978",
        screen: { quad: [[100, 561], [321, 549], [318, 710], [100, 729]], size: [242, 180], gap: 2, r: 14 }, keep: [539, 739], keepX: 92 },
      2008: { start: SOREN_DIR + "2008-start.webp", end: SOREN_DIR + "2008-end.webp", clip: "whip-2008",
        screen: { quad: [[37, 486], [460, 478], [460, 743], [38, 788]], size: [528, 355], gap: "5px 5px", cols: "211fr 207fr", rows: "143fr 137fr", cellR: 2, clear: true }, keep: [468, 798], keepX: 29 },
      now: { start: SOREN_DIR + "now-start.webp", end: SOREN_DIR + "now-end.webp", clip: "whip-now",
        stages: { 2: { start: SOREN_DIR + "now-start-2.webp", clip: "whip-now-2" }, 3: { start: SOREN_DIR + "now-start-3.webp", clip: "whip-now-3" } },
        screen: { quad: [[116, 285], [450, 293], [450, 575], [115, 578]], size: [669, 575], gap: "96px 88px", cols: "296fr 285fr", rows: "242fr 237fr", cellR: 6, clear: true }, keep: [275, 600], keepX: 108 }
    } },
    cassius: { dir: CASSIUS_DIR, eras: {
      1978: { start: CASSIUS_DIR + "1978-start.webp", end: CASSIUS_DIR + "1978-end.webp", clip: "whip-1978",
        screen: { quad: [[127, 575], [355, 571], [347, 749], [129, 755]], size: [245, 197], gap: 2, r: 14 }, keep: [561, 765], keepX: 119 },
      2008: { start: CASSIUS_DIR + "2008-start.webp", end: CASSIUS_DIR + "2008-end.webp", clip: "whip-2008", fg: CASSIUS_DIR + "2008-end-fg.webp",
        screen: { quad: [[44, 423], [461, 439], [461, 747], [44, 788]], size: [521, 420], gap: "8px 6px", cols: "206fr 206fr", rows: "168fr 162fr", cellR: 2, clear: true }, keep: [413, 798], keepX: 36 },
      now: { start: CASSIUS_DIR + "now-start.webp", end: CASSIUS_DIR + "now-end.webp", clip: "whip-now",
        stages: { 2: { start: CASSIUS_DIR + "now-start-2.webp", clip: "whip-now-2" }, 3: { start: CASSIUS_DIR + "now-start-3.webp", clip: "whip-now-3" } },
        screen: { quad: [[131, 240], [473, 250], [472, 540], [131, 545]], size: [683, 595], gap: "91px 77px", cols: "307fr 298fr", rows: "253fr 250fr", cellR: 36, clear: true }, keep: [230, 585], keepX: 124 }
    } }
  };
  /* the shared 1978 TV room's turn (frame 1 -> frame 6 of the exec's own six frames): its whip clip, per exec */
  LD.SHARED_TURN = { mara: BASE, imani: BASE + "exec/imani/", julian: BASE + "exec/julian/", soren: BASE + "exec/soren/", cassius: BASE + "exec/cassius/" };
  LD.execTurn = function (state) {
    if (!state || !(LD.isHouse && LD.isHouse(state))) return null;
    var x = LD.EXEC_TURN[state.executiveId], sd = LD.SHARED_TURN[state.executiveId];
    var act = LD.eraAct ? LD.eraAct(state) : 3;
    var key = act === 1 ? "1978" : act === 2 ? "2008" : "now";
    var c = x && !(x.eraOnly && act < 3 && !LD.eraShows(state)) ? x.eras[key] : null; /* eraOnly with no era block: the shared turn */
    if (!c) return sd ? { key: "shared", start: null, end: null, clip: "whip", cls: "", fg: null, dir: sd, screen: null, keep: null, keepX: 0 } : null;
    var sg = c.stages && key === "now" && LD.seatIslandStage ? c.stages[LD.seatIslandStage(state)] : null; /* the island stage in the window */
    if (sg) c = { start: sg.start || c.start, end: c.end, clip: sg.clip || c.clip, cls: c.cls, fg: c.fg, screen: c.screen, keep: c.keep, keepX: c.keepX };
    return { key: key, start: c.start || null, end: c.end || null, clip: c.clip || null, cls: c.cls || "", fg: c.fg || null, dir: x.dir, screen: c.screen || null, keep: c.keep || null, keepX: c.keepX || 0 };
  };
  /* portrait phones crop the plate's left edge (the shared framing keeps the right side, where the exec sits); a screen painted
     further left (keepX: plate x that must stay in) slides the rig right, never past the plate's own edge */
  LD.houseKeepX = function (tx, s, state) {
    var t = LD.execTurn(state);
    return t && t.keepX ? Math.min(0, Math.max(tx, -t.keepX * s)) : tx;
  };
  LD.maraTurn = LD.execTurn; /* the old name: Mara's row is now one row of the table */
  /* the CSS matrix3d that maps a w x h box onto quad q (TL, TR, BR, BL) */
  LD.quadMatrix = function (w, h, q) {
    var A = [], B = [], src = [[0, 0], [w, 0], [w, h], [0, h]], i, j, k;
    for (i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = q[i][0], v = q[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    for (i = 0; i < 8; i++) {
      var p = i; for (j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
      var t = A[i]; A[i] = A[p]; A[p] = t; t = B[i]; B[i] = B[p]; B[p] = t;
      for (j = i + 1; j < 8; j++) { var f = A[j][i] / A[i][i]; for (k = i; k < 8; k++) A[j][k] -= f * A[i][k]; B[j] -= f * B[i]; }
    }
    var X = []; for (i = 7; i >= 0; i--) { var sm = B[i]; for (k = i + 1; k < 8; k++) sm -= A[i][k] * X[k]; X[i] = sm / A[i][i]; }
    var m = [X[0], X[3], 0, X[6], X[1], X[4], 0, X[7], 0, 0, 1, 0, X[2], X[5], 0, 1];
    return "matrix3d(" + m.map(function (n) { return +n.toPrecision(8); }).join(", ") + ")";
  };
  /* sc.gap: px or a "row col" string; cols / rows: grid tracks (separate glasses); cellR: each cell's corner radius; clear: no backing */
  function screenStyle(sc) {
    return "left:0;top:0;width:" + sc.size[0] + "px;height:" + sc.size[1] + "px;transform-origin:0 0;transform:" + LD.quadMatrix(sc.size[0], sc.size[1], sc.quad) +
      ";gap:" + (typeof sc.gap === "string" ? sc.gap : (sc.gap || 0) + "px") + ";border-radius:" + (sc.r || 0) + "px" +
      (sc.cols ? ";grid-template-columns:" + sc.cols : "") + (sc.rows ? ";grid-template-rows:" + sc.rows : "") + (sc.cellR ? ";--cell-r:" + sc.cellR + "px" : "");
  }
  /* the six plate srcs for this turn */
  LD.housePlates = function (state) {
    var t = LD.maraTurn(state), nF = LD.HOUSE_FRAMES.length;
    if (t && t.start && t.end) return LD.HOUSE_FRAMES.map(function (f, i) { return i < nF / 2 ? t.start : t.end; });
    var eraPlate = LD.eraPlate ? LD.eraPlate(state) : null;
    return LD.HOUSE_FRAMES.map(function (f, i) { return (t && t.end && i >= nF - 2) ? t.end : eraPlate && i >= nF - 2 ? eraPlate : f.src; });
  };
  LD.eraPlate = function (state) {
    if (!LD.eraShows(state) || !LD.eraFullArt(state)) return null;
    return ERA_ART + "mara/" + (LD.eraAct(state) === 1 ? "board" : "island") + "-after.webp";
  };
  function slotState(state, era, k) {
    var s = LD.eraSlots(state, era)[k];
    if (s.build) return "building";
    if (s.lv >= 1) return "on";
    return LD.eraUpgradeCost(state, k, era) != null && LD.eraFunds(state, era) >= LD.eraUpgradeCost(state, k, era) ? "open" : "locked";
  }
  /* the chip's one-line effect: short enough for the narrowest phone (the full line is on the card) */
  function chipFx(era, k, lv) {
    if (era === 1) return { power: "+$" + 2 * lv + "M a deal", water: "+$" + 3 * lv + "M a qtr", air: "Unrest \u2212" + lv + " a qtr", food: "Banks $" + 4 * lv + "M a qtr" }[k];
    if (k === "food") return "+" + lv + " Stores" + (lv >= 2 ? ", room on" : "");
    return lv >= 3 ? "Starts on, sound" : lv >= 2 ? "Room starts on" : "Starts sound";
  }
  function slotSub(state, era, k) {
    var s = LD.eraSlots(state, era)[k], st = slotState(state, era, k);
    if (st === "building") return "Building \u00b7 ready Q" + (state.turn + 1);
    if (s.lv >= 1) return "Lv " + s.lv + " \u00b7 " + chipFx(era, k, s.lv);
    var c = LD.eraUpgradeCost(state, k, era);
    return (st === "open" ? "Not built \u00b7 $" : "Locked \u00b7 $") + c + "M";
  }
  /* one glyph says the state; the sentence lives behind the action bar's (i) */
  function stIcon(st) {
    if (st === "on") return '<i class="hv-est is-on" aria-hidden="true"></i>';
    if (st === "building") return '<i class="hv-est is-building" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 13l6-6M8 3l5 5-2 2-5-5z"/></svg></i>';
    if (st === "locked") return '<i class="hv-est is-locked" aria-hidden="true"><svg viewBox="0 0 16 16"><rect x="3.5" y="7" width="9" height="7" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2"/></svg></i>';
    return '<i class="hv-est is-open" aria-hidden="true"></i>';
  }
  function pips(lv, build) {
    var h = '<i class="hv-pips" aria-hidden="true">';
    for (var i = 1; i <= LD.ERA_MAX_LV; i++) h += '<i class="' + (i <= lv ? "on" : build && i === build ? "bd" : "") + '"></i>';
    return h + "</i>";
  }
  LD.eraPick = function (state, want) {
    var era = LD.eraAct(state), order = SLOT_ORDER[era] || LD.ERA_SLOTS;
    if (want && order.indexOf(want) !== -1) return want;
    var first = null, fresh = null;
    order.forEach(function (k) { if (!LD.eraCanUpgrade(state, k)) { if (!first) first = k; if (!fresh && !LD.eraSlots(state, era)[k].lv) fresh = k; } });
    if (!fresh) order.forEach(function (k) { var s = LD.eraSlots(state, era)[k]; if (!fresh && !s.lv && !s.build) fresh = k; });
    return fresh || first || order[0];
  };
  LD.renderEraScreen = function (state, ui) {
    var era = LD.eraAct(state), full = LD.eraFullArt(state), sel = LD.eraPick(state, ui && ui.eraSlot);
    var order = SLOT_ORDER[era];
    var kind = era === 1 ? "board" : "isle";
    var h = '<div class="hv-screen hv-era is-' + kind + (full ? " is-full" : " is-tv") + '" aria-label="' + esc(LD.ERA_DEFS[era].title) + '">';
    order.forEach(function (k) {
      var s = LD.eraSlots(state, era)[k], st = slotState(state, era, k), name = LD.eraSlotName(state, era, k);
      if (era === 1 && k === "air") name = "Capitol"; else if (era === 1 && k === "food") name = "Offshore";
      var cls = "hv-eslot is-" + st + (k === sel ? " is-sel" : "");
      var img = ERA_ART + (era === 1 ? "fac-" : "site-") + k + ".webp";
      var chip = '<span class="hv-echip" title="' + esc(slotSub(state, era, k)) + '">' + pips(s.lv, s.build).replace(/<\/i>$/, stIcon(st) + "</i>") + "<b>" + esc(name) + "</b></span>";
      var lock = st === "locked" ? '<em class="hv-elock">Locked</em>' : "";
      if (full && era === 1) {
        var p = BOARD_PANELS[k];
        h += '<button type="button" class="' + cls + '" data-eslot="' + k + '" style="left:' + pct(p[0], 720) + ";top:" + pct(p[1], 1280) + ";width:" + pct(p[2], 720) + ";height:" + pct(p[3], 1280) + '">' +
          '<img src="' + img + '" alt="" draggable="false">' + lock + chip + "</button>";
      } else if (full) {
        var g = ISLE_SITES[k];
        h += '<button type="button" class="' + cls + ' is-site" data-eslot="' + k + '" style="left:' + pct(g.chip[0], 720) + ";top:" + pct(g.chip[1], 1280) + '">' + chip + "</button>" +
          '<i class="hv-epin is-' + st + (k === sel ? " is-sel" : "") + '" style="left:' + pct(g.pin[0], 720) + ";top:" + pct(g.pin[1], 1280) + '" aria-hidden="true"></i>' +
          (st === "locked" || st === "building" ? '<i class="hv-eveil is-' + st + '" style="left:' + pct(g.pin[0], 720) + ";top:" + pct(g.pin[1], 1280) + '" aria-hidden="true"></i>' : "");
      } else {
        h += '<button type="button" class="' + cls + ' hv-cell" data-eslot="' + k + '"><img src="' + img + '" alt="" draggable="false">' + lock + chip + "</button>";
      }
    });
    h += "</div>";
    return h;
  };
  function firmOf(state) { var ex = LD.execById ? LD.execById(state.executiveId) : null; return ex && ex.firm ? ex.firm : "The firm"; }
  function slotRow(state, era, k, compact) {
    var why = LD.eraCanUpgrade(state, k), c = LD.eraUpgradeCost(state, k, era), s = LD.eraSlots(state, era)[k];
    var name = LD.eraSlotName(state, era, k), def = LD.ERA_DEFS[era].slots[k];
    var nextLv = Math.max(s.lv, s.build) + 1;
    var line = c == null ? "Fully built." : s.build ? "Being built \u00b7 ready Q" + (state.turn + 1) + "." : "Lv " + nextLv + ": " + def.fx(nextLv) + ".";
    var verb = s.lv || s.build ? "Expand" : "Build";
    var btn = c == null || s.build ? "" : '<button type="button" class="btn' + (why ? "" : " btn-coral") + ' hv-era-up" data-eslot="' + k + '"' + (why ? ' aria-disabled="true" data-why="' + esc(why) + '"' : "") + "><b>" + verb + "</b><small>$" + c + "M</small></button>";
    return '<div class="hv-erow' + (compact ? " is-compact" : "") + '"><div class="hv-erow-t"><b>' + esc(name) + "</b><span>" + esc(line) + "</span></div>" + btn + "</div>";
  }
  LD.renderEraCard = function (state, ui) {
    var era = LD.eraAct(state), e = state.house.era, sel = LD.eraPick(state, ui && ui.eraSlot);
    var land = !!(ui && ui.land);
    if (!land) return eraBar(state, era, e, sel, ui);
    var h = '<aside class="hv-band hv-ecard" aria-label="' + esc(LD.ERA_DEFS[era].title) + '">';
    h += '<p class="hv-band-k">' + esc(firmOf(state)) + " \u00b7 " + ERA_YEAR[era] + "</p>";
    h += '<h3 class="hv-etitle">' + esc(LD.ERA_DEFS[era].title) + "</h3>";
    if (land) {
      h += '<p class="hv-egoal">' + esc(LD.ERA_DEFS[era].goal) + "</p>";
      (SLOT_ORDER[era]).forEach(function (k) { h += slotRow(state, era, k, true); });
    } else {
      h += slotRow(state, era, sel, false);
    }
    var foot = [];
    if (era === 2 && e.bank) foot.push("Offshore $" + e.bank + "M");
    if (era === 1 && e.bank) foot.push("Offshore banked $" + e.bank + "M");
    if (e.actQ === state.turn) foot.push("Order placed this quarter");
    var staff = (state.house.residents || []).map(function (r) { var b = BAND[r.id]; return b ? '<button type="button" class="hv-estaff" data-leave="' + r.id + '">' + esc(b.name) + "</button>" : ""; }).join("");
    h += '<p class="hv-stores">' + (foot.length ? esc(foot.join(" \u00b7 ")) + " \u00b7 " : "") + "Stores <b>" + (state.house.stores | 0) + "</b></p>";
    if (staff) h += '<p class="hv-estaff-row"><small>Staff</small>' + staff + "</p>";
    h += "</aside>";
    return h;
  };
  function eraFoot(state, era, e) {
    var foot = [];
    if (era === 2 && e.bank) foot.push("Offshore $" + e.bank + "M");
    if (era === 1 && e.bank) foot.push("Offshore banked $" + e.bank + "M");
    if (e.actQ === state.turn) foot.push("Order placed this quarter");
    return '<p class="hv-stores">' + (foot.length ? esc(foot.join(" \u00b7 ")) + " \u00b7 " : "") + "Stores <b>" + (state.house.stores | 0) + "</b></p>";
  }
  function staffRow(state) {
    var staff = (state.house.residents || []).map(function (r) { var b = BAND[r.id]; return b ? '<button type="button" class="hv-estaff" data-leave="' + r.id + '">' + esc(b.name) + "</button>" : ""; }).join("");
    return staff ? '<p class="hv-estaff-row"><small>Staff</small>' + staff + "</p>" : "";
  }
  function infoBtn(open) {
    return '<button type="button" class="hv-info" id="hv-info" aria-expanded="' + (open ? "true" : "false") + '" aria-label="' + (open ? "Hide details" : "Details") + '"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2"/><path d="M10 9v5.2M10 5.6v.1"/></svg></button>';
  }
  /* Portrait: one bar. The selected screen's name and pips, (i), and its one order. The full line, the goal,
     stores and staff fold out above it on (i). */
  function eraBar(state, era, e, sel, ui) {
    var s = LD.eraSlots(state, era)[sel], c = LD.eraUpgradeCost(state, sel, era), why = LD.eraCanUpgrade(state, sel);
    var name = LD.eraSlotName(state, era, sel), open = !!(ui && ui.info);
    var verb = s.lv || s.build ? "Expand" : "Build";
    var btn = c == null ? '<span class="hv-ebar-st">Fully built</span>' : s.build ? '<span class="hv-ebar-st">Ready Q' + (state.turn + 1) + "</span>" :
      '<button type="button" class="btn' + (why ? "" : " btn-coral") + ' hv-era-up" data-eslot="' + sel + '"' + (why ? ' aria-disabled="true" data-why="' + esc(why) + '"' : "") + "><b>" + verb + "</b><small>$" + c + "M</small></button>";
    var h = '<aside class="hv-band hv-ecard hv-ebar' + (open ? " is-info" : "") + '" aria-label="' + esc(LD.ERA_DEFS[era].title) + '">';
    h += '<div class="hv-ebar-more" id="hv-more"' + (open ? "" : " hidden") + ">";
    h += '<p class="hv-band-k">' + esc(firmOf(state)) + " \u00b7 " + ERA_YEAR[era] + "</p>";
    h += '<p class="hv-egoal">' + esc(LD.ERA_DEFS[era].goal) + "</p>";
    h += slotRow(state, era, sel, true).replace(/<button[\s\S]*<\/button>/, "");
    h += eraFoot(state, era, e) + staffRow(state);
    h += "</div>";
    h += '<div class="hv-ebar-row"><div class="hv-ebar-t"><b>' + esc(name) + "</b>" + pips(s.lv, s.build) + "</div>" + infoBtn(open) + btn + "</div>";
    h += "</aside>";
    return h;
  }
  /* Now: the same bar for the bunker. The picked feed (or the one most in trouble), its state, (i) for the run list. */
  var ROOM_NAME = { power: "Power", water: "Water", air: "Air", food: "Food" };
  function roomPips(room) {
    var lv = !room || !room.on ? 0 : room.quality === "cheap" ? 1 : room.quality === "sound" ? 3 : 2;
    return { lv: lv, word: !room || !room.on ? "Dark" : room.quality === "cheap" ? "Failing" : room.quality === "sound" ? "Sound" : "On" };
  }
  LD.housePickFeed = function (state, want) {
    var ids = ["power", "water", "air", "food"];
    if (want && ids.indexOf(want) !== -1) return want;
    var bad = null, dark = null;
    ids.forEach(function (id) { var r = roomOf(state, id); if (!r || !r.on) { if (!dark) dark = id; } else if (r.quality === "cheap" && !bad) bad = id; });
    return bad || dark || "power";
  };
  LD.renderHouseBar = function (state, ui) {
    if (!state || !state.house) return "";
    var id = LD.housePickFeed(state, ui && ui.feed), room = roomOf(state, id), rp = roomPips(room), open = !!(ui && ui.info);
    var band = LD.renderHouseBand(state);
    var h = '<aside class="hv-band hv-nbar hv-ebar' + (open ? " is-info" : "") + '" aria-label="The bunker">';
    h += '<div class="hv-ebar-more" id="hv-more"' + (open ? "" : " hidden") + ">";
    h += band ? band.replace(/^<aside[^>]*>/, "").replace(/<\/aside>$/, "") : '<p class="hv-stores">Stores <b>' + (state.house.stores | 0) + "</b></p>";
    h += "</div>";
    var p = '<i class="hv-pips" aria-hidden="true">';
    for (var i = 1; i <= 3; i++) p += '<i class="' + (i <= rp.lv ? "on" : "") + '"></i>';
    p += "</i>";
    var occ = room && room.by && hasRes(state, room.by) ? room.by : null;
    var act = occ && state.phase === "bunker" && !state.bunkerActedThisTurn ? '<button type="button" class="btn hv-nbar-act" data-leave="' + occ + '"><b>Ask to leave</b><small>' + esc((LD.houseResident(occ) || {}).name || "") + "</small></button>" : "";
    h += '<div class="hv-ebar-row"><div class="hv-ebar-t"><b>' + ROOM_NAME[id] + "</b>" + p + '<span class="hv-ebar-w is-' + rp.word.toLowerCase() + '">' + rp.word + "</span></div>" + infoBtn(open) +
      (act || '<span class="hv-ebar-st">Stores <b>' + (state.house.stores | 0) + "</b></span>") + "</div>";
    h += "</aside>";
    return h;
  };
  /* The act strip under the HUD: act, four pips (done), the deadline. The goal sentence is its label and sits behind (i). */
  var ACT_ROMAN = { 1: "I", 2: "II", 3: "III" }, ACT_DUE = { 1: 4, 2: 8, 3: 12 };
  LD.eraActDone = function (state) {
    var era = LD.eraAct ? LD.eraAct(state) : 3, n = 0;
    if (era <= 2 && state.house && state.house.era) LD.ERA_SLOTS.forEach(function (k) { if (LD.eraSlots(state, era)[k].lv >= 1) n++; });
    else ["power", "water", "air", "food"].forEach(function (id) { var r = roomOf(state, id); if (r && r.on && r.quality !== "cheap") n++; });
    return n;
  };
  LD.renderEraGoal = function (state) {
    var era = LD.eraAct ? LD.eraAct(state) : 3, n = LD.eraActDone(state);
    var dots = "";
    for (var i = 0; i < 4; i++) dots += '<i class="' + (i < n ? "on" : "") + '"></i>';
    var lbl = (ERA_GOAL_LINE[era] || "") + ". " + n + " of 4 done.";
    return '<p class="hv-goal hv-act" aria-live="polite" aria-label="' + esc(lbl) + '"><b>Act ' + ACT_ROMAN[era] + '</b><span class="hv-act-pips" aria-hidden="true">' + dots + "</span><span>Q" + ACT_DUE[era] + '</span><button type="button" class="hv-help" id="hv-help" aria-label="Penny explains this act">?</button></p>';
  };
  LD.eraInheritLine = function (state) {
    var inh = state && state.house && state.house.era && state.house.era.inherited;
    if (!inh || inh.legacy) return "";
    var p = [];
    if (inh.rooms && inh.rooms.length) p.push(inh.rooms.map(cap).join(", ") + " on from the island");
    if (inh.sound && inh.sound.length) p.push(inh.sound.map(cap).join(", ") + " recertified");
    if (inh.stores) p.push("Stores +" + inh.stores + " from Offshore and the Villa");
    return p.length ? p.join(" \u00b7 ") : "The island left the bunker nothing.";
  };

  /* ui.mode: "before" | "turning" | "after" | "back"
     ui.card: "arrival" | "word" | null; ui.leaveId; ui.auto; ui.canEnd */
  LD.renderHouseStage = function (state, ui) {
    ui = ui || {};
    if (LD.seatUseExec) LD.seatUseExec(state && state.executiveId);
    var mode = ui.mode || "after";
    var cls = "hv-root is-" + mode + (LD.eraShows && LD.eraShows(state) ? " is-era is-era-" + LD.eraAct(state) + (LD.eraFullArt(state) ? " is-era-full" : "") : "") + (ui.auto ? " is-auto" : "") + (ui.card && ui.cardOpen ? " has-card" : "") + (ui.card && !ui.cardOpen ? " has-knock" : "") + (ui.leaveId ? " has-sheet" : "");
    var eraOn = LD.eraShows ? LD.eraShows(state) : false, turn = LD.maraTurn ? LD.maraTurn(state) : null;
    var frames = LD.housePlates(state).map(function (src, i) {
      return '<img class="hv-plate" data-frame="' + i + '" src="' + src + '" alt="" draggable="false">';
    }).join("");
    if (turn && turn.cls) cls += " " + turn.cls;
    var showSet = mode === "after" || mode === "turning";
    var h = '<div class="' + cls + '" id="hv-stage" role="dialog" aria-label="The house">';
    h += '<div class="hv-bg" aria-hidden="true"><img src="' + BASE + 'turn-bg.webp" alt="" draggable="false"><i class="e l"></i><i class="e r"></i></div>';
    h += ui.seated && LD.seatHud ? LD.seatHud(state, { menu: false, nets: false }).replace('class="sd-menu"', 'class="sd-menu" tabindex="-1" aria-hidden="true"') : LD.renderHouseHud(state);
    h += '<div class="hv-clip"><div class="hv-rig">';
    h += '<div class="hv-plates" aria-hidden="true">' + frames + "</div>";
    if (showSet) {
      var scr = eraOn ? LD.renderEraScreen(state, ui) : LD.renderHouseFeed(state, ui);
      /* an exec's own painted screen: the same layer, mapped onto his glass */
      if (turn && turn.screen) scr = scr.replace('<div class="hv-screen', '<div style="' + screenStyle(turn.screen) + '" class="hv-screen' + (turn.screen.clear ? " is-cells" : ""));
      h += scr;
    }
    /* his foreground (head / shoulder cut out of the end plate) over the screen layer; Mara's is the Now panel only */
    if (showSet && turn && turn.fg) h += '<img class="hv-fg" src="' + turn.fg + '" alt="" aria-hidden="true" draggable="false">';
    h += "</div></div>";
    if (showSet && LD.isHouse(state) && state.house && state.house.era) h += LD.renderEraGoal(state);
    if (showSet) h += eraOn ? LD.renderEraCard(state, ui) : ui.land ? LD.renderHouseBand(state) : LD.renderHouseBar(state, ui);
    if (mode === "turning") h += '<button type="button" class="hv-skip" id="hv-skip">Skip</button>';
    h += '<div class="hv-dock">';
    if (mode === "after") {
      h += '<button type="button" class="btn hv-back-btn" id="hv-back">Turn back</button>';
      if (ui.canEnd) h += '<button type="button" class="btn btn-coral" id="hv-endq">End quarter</button>';
    }
    h += "</div>";
    if (ui.card && !ui.cardOpen) h += LD.renderHouseKnock(state, ui.card);
    else if (ui.card === "word") h += LD.renderHouseWord(state);
    else if (ui.card === "arrival") h += LD.renderHouseArrival(state, ui);
    if (ui.leaveId) h += LD.renderHouseLeave(state, ui.leaveId);
    h += "</div>";
    return h;
  };

})();
