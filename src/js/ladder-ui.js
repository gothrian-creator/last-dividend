/* Life ladder screens (2026-12-06): the home hub (bedsit plate, window stages, meter strip, rooms), the Port Calder
   1978 map, the deal card and the end of a ladder run. Pure string renderers plus layout maths; ui.js binds them.
   Matte Art Deco: bone, ochre and oxblood on ink panels. Touch-first; motion is opacity and transform only. */
(function (root) {
  "use strict";
  var LD = root.LD = root.LD || {};
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var PW = 720, PH = 1280;
  LD.LADDER_ART = {
    plate: "assets/ladder/bedsit-1978.webp",
    win: ["assets/ladder/window-street-1.webp", "assets/ladder/window-street-2.webp", "assets/ladder/window-street-3.webp", "assets/ladder/window-street-4.webp"],
    glass: [290, 195, 362, 533],
    map: "assets/ladder/map-1978.webp"
  };
  /* Hotspots on the bedsit plate (720x1280 plate px). */
  var SPOTS = { air: [150, 772], water: [118, 905], power: [210, 1040], food: [560, 905] };

  /* Fit a 720x1280 plate: cover in portrait (with a focus point), contain with side columns in landscape. */
  LD.ldFrame = function (w, h, fx, fy) {
    w = w || 412; h = h || 915;
    var land = w / Math.max(1, h) >= 1.05;
    if (land) { var s0 = h / PH; return { land: true, s: s0, x: Math.round((w - PW * s0) / 2), y: 0, w: w, h: h, pw: PW * s0, ph: h }; }
    var s = Math.max(w / PW, h / PH);
    var x = clamp(w / 2 - (fx == null ? 360 : fx) * s, w - PW * s, 0), y = clamp(h / 2 - (fy == null ? 640 : fy) * s, h - PH * s, 0);
    return { land: false, s: s, x: Math.round(x), y: Math.round(y), w: w, h: h, pw: PW * s, ph: PH * s };
  };
  function at(F, px, py) { return [F.x + px * F.s, F.y + py * F.s]; }

  /* Real text measurement for pill sizing (falls back to an estimate where there is no canvas). */
  var MC = null;
  LD.ldTextW = function (text, px, weight, family) {
    try {
      if (!MC && typeof document !== "undefined" && document.createElement) { var c = document.createElement("canvas"); MC = c && c.getContext ? c.getContext("2d") : null; }
      if (MC && MC.measureText) { MC.font = (weight || 600) + " " + px + "px " + (family || '"Source Sans Pro", "Segoe UI", system-ui, sans-serif'); var m = MC.measureText(text); if (m && m.width) return Math.ceil(m.width); }
    } catch (e) {}
    return Math.ceil(String(text).length * px * 0.55);
  };
  var SERIF = '"Playfair Display", Palatino, Georgia, serif';

  function meterChip(kind, v, rung, extra) {
    var m = LD.meterView(kind, rung), st = m.stages[LD.ladderStage(v) - 1] || ["", ""];
    var hot = v >= 75 ? " hot" : v >= 50 ? " warm" : "";
    return '<div class="ld-meter' + hot + '" role="group" aria-label="' + esc(m.name + " " + v + " of 100") + '">' + m.icon +
      '<span class="ld-mt"><b>' + esc(m.short) + '</b><i>' + (v | 0) + '</i></span><span class="ld-bar"><span style="transform:scaleX(' + clamp(v / 100, 0, 1).toFixed(3) + ')"></span></span>' +
      '<small>' + esc(st[0]) + (extra || "") + "</small></div>";
  }
  function pips(cur, reached) {
    var h = '<span class="ld-pips" aria-label="Rung ' + cur + ' of 10">';
    for (var i = 1; i <= 10; i++) h += '<i class="' + (i === cur ? "on" : i <= reached ? "got" : "") + (i > LD.LADDER_BUILT ? " soon" : "") + '"></i>';
    return h + "</span>";
  }
  function lockSvg() { return '<svg class="ld-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="1.5"/></svg>'; }

  /* ---------- The home hub ---------- */
  /* o: { mode: "pre" | "run", state, meta, exec, rung, sel, w, h, lastStage, canEnd } */
  LD.renderLadderHome = function (o) {
    o = o || {};
    var st = o.state, run = o.mode === "run" && st, rung = run ? LD.rungOf(st) : (o.rung || 1), d = LD.rungDef(rung);
    var meta = o.meta || {}, ex = o.exec || (st && st.executiveId) || "mara", exec = LD.execById ? LD.execById(ex) : { name: ex };
    var cur = LD.ladderRung ? LD.ladderRung(meta, ex) : 1, promo = LD.ladderPromo ? LD.ladderPromo(meta, ex) : 1;
    var xp = ((meta.xp || {})[ex]) | 0, L = LD.levelFromXp ? LD.levelFromXp(xp) : { level: 1, into: xp, need: 100 };
    var cash = run ? st.cash : 30, unrest = run ? st.unrest : 14, collapse = run ? st.collapse : 20;
    var stage = LD.ladderStage(collapse), F = LD.ldFrame(o.w, o.h, 420, 620), A = LD.LADDER_ART;
    var prev = o.lastStage || stage;
    var h = '<div class="ld-hub ld-raw' + (F.land ? " land" : "") + (run ? " is-run" : " is-pre") + '" id="ld-hub" data-stage="' + stage + '" data-prev="' + prev + '" style="--ld-pw:' + Math.round(F.pw) + 'px">';
    if (F.land) h += '<div class="ld-backdrop" style="background-image:url(' + A.plate + ')"></div>';
    h += '<div class="ld-world" style="transform:translate(' + F.x + "px," + F.y + "px) scale(" + F.s.toFixed(4) + ')">';
    h += '<img class="ld-plate" src="' + A.plate + '" alt="" draggable="false">';
    var g = A.glass;
    A.win.forEach(function (src, i) {
      h += '<img class="ld-win' + (i + 1 === prev ? " on" : "") + '" data-st="' + (i + 1) + '" src="' + src + '" alt="" draggable="false" style="left:' + g[0] + "px;top:" + g[1] + "px;width:" + g[2] + "px;height:" + g[3] + 'px">';
    });
    h += '<div class="ld-win-dark' + (collapse >= 100 ? " on" : "") + '" style="left:' + g[0] + "px;top:" + g[1] + "px;width:" + g[2] + "px;height:" + g[3] + 'px"></div>';
    h += "</div>";

    /* window chip, at the foot of the glass */
    var cm = LD.meterView("collapse", rung), sl = cm.stages[stage - 1] || ["", ""];
    var wc = at(F, g[0] + g[2] / 2, g[1] + g[3] - 70);
    var chipW = Math.min(F.w - 24, Math.max(LD.ldTextW("Outside: " + sl[0].toLowerCase(), 15, 700), LD.ldTextW(cm.name + " " + collapse + " \u00b7 stage " + stage + " of 4", 13, 400)) + 52);
    h += '<button type="button" class="ld-wchip" id="ld-wchip" style="left:' + Math.round(clamp(wc[0] - chipW / 2, 12, F.w - chipW - 12)) + "px;top:" + Math.round(wc[1]) + "px;width:" + Math.round(chipW) + 'px"><i class="s' + stage + '"></i><b>Outside: ' + esc(sl[0].toLowerCase()) + "</b><small>" + esc(cm.name + " " + collapse + " \u00b7 stage " + stage + " of 4") + "</small></button>";

    /* hotspots */
    var rooms = LD.ladderRooms(run ? st : { ladder: { rung: rung }, house: null });
    rooms.forEach(function (r) {
      if (!r.open || !SPOTS[r.id] || o.sel) return;
      var p = at(F, SPOTS[r.id][0], SPOTS[r.id][1]), tw = LD.ldTextW(r.name, 15, 700) + 30;
      var x = clamp(p[0] - tw / 2, 10, F.w - tw - 10);
      if (F.land && (x < F.x || x + tw > F.x + F.pw)) x = clamp(x, F.x + 6, F.x + F.pw - tw - 6);
      h += '<button type="button" class="ld-spot' + (o.sel === r.id ? " sel" : "") + (r.lv ? " built" : "") + '" data-room="' + r.id + '" style="left:' + Math.round(x) + "px;top:" + Math.round(p[1] - 22) + "px;width:" + tw + 'px">' + esc(r.name) + "</button>";
    });

    /* column A: who you are, what is next, the meters */
    h += '<div class="ld-col ld-col-a">';
    h += '<header class="ld-panel ld-head"><div class="ld-head-t"><small>Rung ' + rung + " of 10 \u00b7 " + esc(d.year) + "</small><h2>" + esc(d.who) + "</h2><p>" + esc(d.home + " \u00b7 " + d.district) + "</p></div>";
    h += '<div class="ld-head-r">' + pips(rung, Math.max(cur, promo - 1 > cur ? cur : cur)) + '<span class="ld-xp">' + esc(exec.name) + " \u00b7 Lv " + L.level + (L.need ? " \u00b7 XP " + L.into + " / " + L.need : "") + "</span></div></header>";
    if (run) {
      var goal = LD.ladderGoalMet(st), q = st.turn, need = d.rooms.map(function (k) { var R = LD.LADDER_ROOMS[k], lv = st.house.era.company[k].lv, b = st.house.era.company[k].build; return '<span class="' + (lv ? "ok" : b ? "soon" : "") + '">' + (lv ? "\u2713 " : b ? "\u2026 " : "") + esc(R.name) + "</span>"; }).join("");
      var forced = st.ladder.forced;
      h += '<div class="ld-panel ld-next' + (forced ? " is-forced" : "") + '"><b>' + (forced ? "Forced fight" : "This year") + '</b><em>Q' + q + " of " + LD.LADDER_QUARTERS + "</em>" +
        "<p>" + esc(forced ? cm.name + " hit 100. " + d.bossName + " is next quarter. Win it or the run is lost." : d.goal + (goal ? " \u00b7 rooms done" : "")) + "</p><div class=\"ld-need\">" + need + "</div></div>";
    } else {
      var nx = LD.ladderNext(meta, ex);
      if (rung < cur) h += '<div class="ld-panel ld-next is-replay"><b>Replay</b><p>Rung ' + rung + " at half XP. No promotion from here.</p></div>";
      else h += '<div class="ld-panel ld-next"><b>Next</b><span>' + esc(nx.title || "") + "</span><p>" + esc(nx.need) + "</p></div>";
    }
    h += '<div class="ld-panel ld-meters"><div class="ld-cash"><small>Cash</small><b>' + esc(LD.fmtMoney(cash, rung)) + "</b></div>" + meterChip("unrest", unrest, rung) + meterChip("collapse", collapse, rung) + "</div>";
    if (!run) {
      h += '<div class="ld-rungs" role="group" aria-label="Choose a rung">';
      for (var i = 1; i <= LD.LADDER_BUILT; i++) {
        var ok = i <= cur, R = LD.rungDef(i);
        h += '<button type="button" class="ld-rung' + (i === rung ? " on" : "") + '" data-rung="' + i + '"' + (ok ? "" : ' disabled aria-disabled="true"') + "><b>" + i + "</b><small>" + esc(R.homeShort) + "</small>" + (ok ? "" : lockSvg()) + "</button>";
      }
      h += '<button type="button" class="ld-rung soon" disabled aria-disabled="true"><b>2008</b><small>coming</small></button></div>';
    }
    h += "</div>";

    /* column B: actions and rooms */
    h += '<div class="ld-col ld-col-b">';
    var sel = o.sel ? rooms.filter(function (r) { return r.id === o.sel; })[0] : null;
    if (sel) {
      var R2 = LD.LADDER_ROOMS[sel.id], nextLv = Math.min(sel.max || 1, Math.max(sel.lv, sel.build) + 1);
      var why = null, cost = null;
      if (run) { why = LD.eraCanUpgrade(st, sel.id); cost = LD.eraUpgradeCost(st, sel.id); }
      h += '<div class="ld-panel ld-sheet" role="dialog" aria-label="' + esc(sel.name) + '"><button type="button" class="ld-x" id="ld-sheet-x" aria-label="Close">\u00d7</button><small>' + esc(sel.tag) + "</small><h3>" + esc(sel.name) + "</h3>";
      if (!sel.open) h += "<p>Opens at rung " + sel.from + ".</p>";
      else {
        h += "<p>" + esc(LD.ladderText(R2.fx(nextLv, rung), rung)) + (sel.lv ? " (now Lv " + sel.lv + ")" : "") + "</p>";
        if (run) h += '<button type="button" class="ld-btn ld-build hv-era-up" id="ld-build" data-room="' + sel.id + '"' + (why ? ' data-why="' + esc(why) + '" aria-disabled="true"' : "") + ">" +
          (cost == null ? "Done for this home" : (sel.build ? "Being done" : "Build Lv " + nextLv + " \u00b7 " + esc(LD.fmtMoney(cost, rung)))) + "</button>" + (why && cost != null && !sel.build ? '<p class="ld-why">' + esc(why) + "</p>" : "");
        else h += '<p class="ld-why">Cost ' + esc(LD.fmtMoney(R2.cost[0], rung)) + ". You set up the home during a run, one job a quarter.</p>";
      }
      h += "</div>";
    }
    h += '<div class="ld-acts">';
    if (run) {
      h += '<button type="button" class="ld-btn ghost" id="ld-map">Port Calder</button><button type="button" class="ld-btn ghost" id="ld-desk">Back to the desk</button>';
      if (o.canEnd) h += '<button type="button" class="ld-btn go" id="ld-endq">End Q' + st.turn + "</button>";
    } else {
      h += '<button type="button" class="ld-btn ghost" id="ld-seats">\u2039 Seats</button><button type="button" class="ld-btn ghost" id="ld-map">Port Calder</button>';
      h += '<button type="button" class="ld-btn go" id="ld-go">Find work \u00b7 Start run</button>';
    }
    h += "</div>";
    h += '<nav class="ld-tabs" aria-label="Rooms">';
    rooms.forEach(function (r) {
      var box = "";
      if (r.open) { box = '<span class="ld-lv">'; for (var k = 0; k < Math.max(1, r.max); k++) box += "<i" + (k < r.lv ? ' class="on"' : k < r.build ? ' class="soon"' : "") + "></i>"; box += "</span>"; }
      h += '<button type="button" class="ld-tab' + (r.open ? "" : " locked") + (o.sel === r.id ? " on" : "") + '" data-room="' + r.id + '"><b>' + esc(r.short) + "</b><small>" + (r.open ? esc(r.tag) : "Locked \u00b7 Rung " + r.from) + "</small>" + (r.open ? box : lockSvg()) + "</button>";
    });
    h += "</nav></div>";
    return h + "</div>";
  };

  /* ---------- Port Calder, 1978 ---------- */
  /* o: { state, rung, w, h, reveal: district id fading in, sel } */
  LD.renderPortCalder = function (o) {
    o = o || {};
    var M = LD.ladderMap(o.state || null, o.rung), F = LD.ldFrame(o.w, o.h, 360, 700), s = F.s, A = LD.LADDER_ART;
    var h = '<div class="pc ld-raw' + (F.land ? " land" : "") + '" id="pc" role="dialog" aria-label="Port Calder map">';
    if (F.land) h += '<div class="ld-backdrop" style="background-image:url(' + A.map + ')"></div>';
    h += '<div class="pc-zoom" id="pc-zoom">';
    h += '<div class="ld-world pc-world" style="transform:translate(' + F.x + "px," + F.y + "px) scale(" + s.toFixed(4) + ')"><img class="ld-plate" src="' + A.map + '" alt="" draggable="false">';
    h += '<svg class="pc-veils" viewBox="0 0 720 1280" width="720" height="1280" aria-hidden="true"><defs><filter id="pc-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="16"/></filter></defs>';
    M.districts.forEach(function (dd) {
      if (!dd.veil) return;
      var show = !dd.open || o.reveal === dd.id;
      if (!show) return;
      h += '<polygon class="pc-veil' + (o.reveal === dd.id ? " lifting" : "") + '" data-d="' + dd.id + '" points="' + dd.veil.map(function (p) { return p.join(","); }).join(" ") + '" filter="url(#pc-soft)"/>';
    });
    h += "</svg></div>";
    /* labels, locks, pins: fixed px, measured, clamped to the screen */
    var placed = [], W = F.w, H = F.h, top = 100, bottom = H - 100;
    function hit(r) { for (var i = 0; i < placed.length; i++) { var p = placed[i]; if (r.l < p.r + 4 && r.r > p.l - 4 && r.t < p.b + 4 && r.b > p.t - 4) return true; } return false; }
    /* Nudge a box off the ones already placed: alternate down / up, staying between the header and the footer. */
    function place(x, y, w, hh) {
      var r = null, k, t, c;
      for (k = 0; k <= 60 && !r; k++) {
        for (var sg = 0; sg < (k ? 2 : 1) && !r; sg++) {
          t = y + (sg ? -k : k) * 6; if (t < top || t + hh > bottom) continue;
          c = { l: x, t: t, r: x + w, b: t + hh }; if (!hit(c)) r = c;
        }
      }
      if (!r) { t = clamp(y, top, bottom - hh); r = { l: x, t: t, r: x + w, b: t + hh }; }
      placed.push(r); return r;
    }
    var minX = F.land ? F.x + 6 : 8, maxX = F.land ? F.x + F.pw - 6 : W - 8;
    M.districts.forEach(function (dd) {
      if (!dd.open && dd.lock) {
        var p = at(F, dd.lock[0], dd.lock[1]), tw = Math.max(LD.ldTextW(dd.name, 15, 700), LD.ldTextW(dd.req, 12, 400)) + 54;
        var x = clamp(p[0], minX, maxX - tw), y = clamp(p[1], top, bottom - 50), r = place(x, y, tw, 48);
        h += '<button type="button" class="pc-lock" data-district="' + dd.id + '" style="left:' + Math.round(r.l) + "px;top:" + Math.round(r.t) + "px;width:" + tw + 'px">' + lockSvg() + "<b>" + esc(dd.name) + "</b><small>" + esc(dd.req) + "</small></button>";
      } else if (dd.open && dd.label) {
        var p2 = at(F, dd.label[0], dd.label[1]), name = dd.name.toUpperCase(), tw2 = LD.ldTextW(name, 16, 700, SERIF) + 30;
        var x2 = clamp(p2[0], minX, maxX - tw2), y2 = clamp(p2[1], top, bottom - 36), r2 = place(x2, y2, tw2, 36);
        h += '<button type="button" class="pc-label' + (o.reveal === dd.id ? " fresh" : "") + '" data-district="' + dd.id + '" style="left:' + Math.round(r2.l) + "px;top:" + Math.round(r2.t) + "px;width:" + tw2 + 'px">' + esc(name) + "</button>";
      }
    });
    var hm = at(F, M.home.x, M.home.y), hw = LD.ldTextW(M.home.label, 14, 700) + 26, hx = clamp(hm[0], minX + 14, maxX - hw - 24), hy = clamp(hm[1], top, bottom - 36);
    var hr = place(hx - 14, hy - 16, hw + 26, 34);
    h += '<div class="pc-home" style="left:' + Math.round(hr.l) + "px;top:" + Math.round(hr.t) + 'px"><i></i><span style="width:' + hw + 'px">' + esc(M.home.label) + "</span></div>";
    M.pins.forEach(function (p) {
      var c = at(F, p.x, p.y), tw = LD.ldTextW(p.title, 14, 700) + 26;
      var cx = clamp(c[0], minX + 20, maxX - 20), cy = clamp(c[1], top + 20, bottom - 20);
      var left = cx + 24 <= maxX - tw ? cx + 24 : cx - 24 - tw, flip = left < cx;
      left = clamp(left, minX, maxX - tw);
      var r = place(Math.min(cx - 20, left), cy - 20, tw + 44, 40);
      var dy = r.t - (cy - 20);
      h += '<button type="button" class="pc-pin' + (p.crisis ? " crisis" : "") + (o.sel === p.id ? " sel" : "") + (flip ? " flip" : "") + '" data-deal="' + esc(p.id) + '" aria-label="' + esc(p.title) + '" style="left:' + Math.round(cx - 20) + "px;top:" + Math.round(cy - 20 + dy) + 'px">' +
        "<i>" + (p.crisis ? "!" : "$") + '</i><span style="width:' + tw + "px;" + (flip ? "right:44px" : "left:44px") + '">' + esc(p.title) + "</span></button>";
    });
    h += "</div>";
    var d = LD.rungDef(M.rung);
    h += '<header class="ld-panel pc-head"><h2>Port Calder \u00b7 ' + esc(M.year) + "</h2><p>Rung " + M.rung + " \u00b7 you can work " + esc(M.work.join(", ").replace(/, ([^,]*)$/, " and $1")) + '</p><button type="button" class="ld-x" id="pc-x" aria-label="Close map">\u00d7</button></header>';
    var live = o.state && !o.state.ended;
    h += '<footer class="ld-panel pc-foot"><small>' + (live ? (o.state.phase === "deal" ? "Tap a pin to see the deal \u00b7 tap a district to zoom" : "The quarter's deal is signed \u00b7 tap a district to zoom") : "Start a run to open the quarter's deals \u00b7 tap a district to zoom") + "</small><b>" +
      (live ? (M.count + " deal" + (M.count === 1 ? "" : "s") + " open this quarter") : esc(d.home + " \u00b7 " + d.district)) + "</b></footer>";
    if (o.sel && o.state) { var deal = LD.dealById(o.sel); if (deal) h += LD.renderLadderCard(deal, M.rung, { table: o.state.phase === "deal" }); }
    return h + "</div>";
  };

  /* ---------- A deal card: the painted card when there is art, a clean typeset card when not ---------- */
  LD.renderLadderCard = function (deal, rung, opts) {
    opts = opts || {};
    var art = deal.isCrisis ? null : LD.ladderDealArt(deal.id);
    var h = '<div class="ldc-scrim" id="ldc-scrim"></div><article class="ldc ld-raw' + (art ? " has-art" : " no-art") + (deal.isCrisis ? " crisis" : "") + '" role="dialog" aria-label="' + esc(deal.title) + '" data-deal="' + esc(deal.id) + '">';
    if (art) h += '<div class="ldc-art"><img src="' + art + '" alt="" draggable="false"></div>';
    else h += '<div class="ldc-deco" aria-hidden="true"><i></i><span>' + (deal.isCrisis ? "Crisis" : esc(deal.kicker || "1978")) + "</span><i></i></div>";
    h += '<div class="ldc-body"><small>' + esc(deal.isCrisis ? "Crisis \u00b7 1978" : (deal.kicker || "") + " \u00b7 1978") + "</small><h3>" + esc(deal.title) + "</h3><p class=\"ldc-flav\">" + esc(deal.body) + "</p>";
    if (deal.choices) h += '<ul class="ldc-ch">' + deal.choices.map(function (c) { return "<li><b>" + esc(c.label) + "</b><span>" + esc(LD.ladderText(c.hint, rung)) + "</span></li>"; }).join("") + "</ul>";
    else h += '<p class="ldc-hint">' + esc(LD.ladderText(deal.hint, rung)) + "</p>";
    h += '<div class="ldc-acts"><button type="button" class="ld-btn ghost" id="ldc-close">Close</button>' + (opts.table === false ? "" : '<button type="button" class="ld-btn go" id="ldc-take" data-deal="' + esc(deal.id) + '">Take it to the table</button>') + "</div></div></article>";
    return h;
  };

  /* ---------- End of a ladder run ---------- */
  LD.renderLadderEnd = function (state, info, meta, w, hh) {
    var e = state.ending || {}, rung = LD.rungOf(state), d = LD.rungDef(rung), win = e.kind === "win", A = LD.LADDER_ART;
    var lad = info && info.ladder, xp = info && info.xp;
    var stage = LD.ladderStage(state.collapse);
    var nd = LD.rungDef(rung + 1);
    var stamp = win ? (lad && lad.promoted ? (nd && !nd.coming ? "Moving day \u00b7 " + nd.home : "Rung " + (rung + 1) + " earned \u00b7 " + (nd ? nd.year : "") + " is coming") : lad && lad.replay ? "Replay cleared" : "Year closed") : "Same " + d.homeShort + ", another year";
    var h = '<div class="ld-end ld-raw ' + (win ? "win" : "lose") + (LD.ldFrame(w, hh).land ? " land" : "") + '" id="ld-end">';
    var F = LD.ldFrame(w, hh, 420, 560), g = A.glass;
    if (F.land) h += '<div class="ld-backdrop" style="background-image:url(' + A.plate + ')"></div>';
    h += '<div class="ld-world" style="transform:translate(' + F.x + "px," + F.y + "px) scale(" + F.s.toFixed(4) + ')"><img class="ld-plate" src="' + A.plate + '" alt=""><img class="ld-win on" src="' + A.win[stage - 1] + '" alt="" style="left:' + g[0] + "px;top:" + g[1] + "px;width:" + g[2] + "px;height:" + g[3] + 'px"></div>' + (win ? "" : '<div class="ld-end-veil"></div>');
    h += '<section class="ld-panel ld-end-card"><small>Rung ' + rung + " \u00b7 " + esc(d.year) + " \u00b7 Q" + state.turn + " of " + LD.LADDER_QUARTERS + "</small><h2>" + esc(e.title) + "</h2><p>" + esc(e.body) + "</p>";
    h += '<div class="ld-stamp ' + (win ? "win" : "lose") + '">' + esc(stamp) + "</div>";
    h += '<div class="ld-end-m">' + '<span><small>Cash</small><b>' + esc(LD.fmtMoney(state.cash, rung)) + "</b></span><span><small>" + esc(LD.meterView("unrest", rung).name) + "</small><b>" + state.unrest + "</b></span><span><small>" + esc(LD.meterView("collapse", rung).name) + "</small><b>" + state.collapse + "</b></span></div>";
    if (xp) h += '<div class="ld-end-xp"><b>Lv ' + xp.after.level + "</b> \u00b7 +" + xp.gain + " XP" + (xp.levelUp ? " \u00b7 <b>Level up</b>" : "") + '<span class="ld-bar"><span style="transform:scaleX(' + (xp.after.need ? clamp(xp.after.into / xp.after.need, 0, 1) : 1).toFixed(3) + ')"></span></span></div>';
    if (info && info.payout) h += '<p class="ld-end-div">Dividends \u25c8 ' + info.payout.total + (meta ? " \u00b7 balance \u25c8 " + meta.dividends : "") + "</p>";
    h += '<div class="ld-acts"><button type="button" class="ld-btn go" id="ld-end-home">Home</button><button type="button" class="ld-btn ghost" id="ld-end-again">Run rung ' + rung + ' again</button><button type="button" class="ld-btn ghost" id="ld-end-title">Title</button></div>';
    h += "</section></div>";
    return h;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = LD;
})(typeof globalThis !== "undefined" ? globalThis : this);
