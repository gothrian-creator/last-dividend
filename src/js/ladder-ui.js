/* Life ladder screens (2026-12-06): the home hub (bedsit plate, window stages, meter strip, rooms), the Port Calder
   1978 map, the deal card and the end of a ladder run. Pure string renderers plus layout maths; ui.js binds them.
   Matte Art Deco: bone, ochre and oxblood on ink panels. Touch-first; motion is opacity and transform only. */
(function (root) {
  "use strict";
  var LD = root.LD = root.LD || {};
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var PW = 720, PH = 1280;
  /* Each rung's home: the plate, its glass (x, y, w, h in plate px), the window's four collapse stages, the room
     hotspots and the focus point kept on screen. Rung 1 is the tall bedsit; rungs 2-3 are 16:9 plates. */
  var HOMES = {
    1: { plate: "bedsit-1978", w: 720, h: 1280, glass: [290, 195, 362, 533], win: "window-street", focus: [420, 620], endFocus: [420, 560],
      spots: { air: [150, 772], water: [118, 905], power: [210, 1040], food: [560, 905] } },
    2: { plate: "home-flat-1978", w: 1280, h: 720, glass: [386, 54, 248, 326], win: "window-docks", focus: [510, 330], endFocus: [510, 300],
      spots: { air: [176, 560], water: [470, 532], power: [600, 440] } },
    3: { plate: "home-rowhouse-1978", w: 1280, h: 720, glass: [340, 90, 229, 315], win: "window-steel", focus: [470, 360], endFocus: [455, 330],
      spots: { air: [160, 520], water: [880, 520], power: [677, 372], food: [1140, 430] } },
    /* rung 4 (2008): the condo by the old mill. Glass measured inside the frame (the stage art covers the central mullion);
       the stages are cropped to the glass's 243:310 so the 458x630 files land unstretched. */
    4: { plate: "home-condo-2008", w: 1280, h: 720, glass: [340, 94, 243, 310], win: "window-flats", focus: [480, 360], endFocus: [470, 330],
      spots: { air: [210, 440], water: [1000, 288], power: [700, 452], food: [880, 392] } },
    /* rungs 5-6 (MG-33): glass measured inside the frame on the 1280x720 plates; stages cropped to the glass ratio, stored at 2x */
    5: { plate: "home-hills-2008", w: 1280, h: 720, glass: [413, 198, 197, 183], win: "window-hills", focus: [520, 380], endFocus: [515, 360],
      spots: { air: [337, 312], water: [1025, 331], power: [737, 337], food: [850, 440] } },
    6: { plate: "home-villa-2008", w: 1280, h: 720, glass: [431, 163, 210, 232], win: "window-island", focus: [546, 368], endFocus: [541, 348],
      spots: { air: [337, 312], water: [987, 425], power: [270, 330], food: [800, 437] } },
    /* rungs 7-8 (MG-34, Now): the penthouse and the sea-wall estate. Glass measured inside the frame on the 1280x720 plates (the
       estate's glass stops above the armchair, under the steel shutters); stages centre-cropped to the glass ratio, stored at 2x */
    7: { plate: "home-penthouse-now", w: 1280, h: 720, glass: [306, 148, 374, 271], win: "window-spires", focus: [493, 300], endFocus: [488, 280],
      spots: { air: [1180, 400], water: [830, 470], power: [950, 270], food: [170, 470] } },
    8: { plate: "home-estate-now", w: 1280, h: 720, glass: [309, 202, 390, 230], win: "window-seawall", focus: [504, 330], endFocus: [499, 310],
      spots: { air: [815, 340], water: [780, 500], power: [960, 460], food: [250, 530] } },
    /* Phase 4: the bunker estate at Lighthouse Point (rung 9) and the bunker (rung 10); glass measured on the 1280x720 plates, stages at 2x */
    9: { plate: "home-bunker-estate-now", w: 1280, h: 720, glass: [172, 118, 466, 268], win: "window-lighthouse", focus: [391, 300], endFocus: [386, 280],
      spots: { air: [180, 480], water: [560, 520], power: [640, 470], food: [1010, 560] } },
    10: { plate: "home-bunker-now", w: 1280, h: 720, glass: [356, 190, 292, 170], win: "window-hatch", focus: [480, 300], endFocus: [475, 280],
      spots: { air: [1030, 360], water: [690, 600], power: [300, 560], food: [760, 450] } }
  };
  function have(name) { return (LD.LADDER_ART_FILES || []).indexOf(name) !== -1; }
  /* The home art for a rung, falling back to the bedsit while a rung's plate is missing. */
  LD.ladderHomeArt = function (rung) {
    var H = HOMES[rung] && have(HOMES[rung].plate) ? HOMES[rung] : HOMES[1], dir = "assets/ladder/";
    return { rung: H === HOMES[1] ? 1 : rung, plate: dir + H.plate + ".webp", pw: H.w, ph: H.h, glass: H.glass, spots: H.spots, focus: H.focus, endFocus: H.endFocus,
      win: [1, 2, 3, 4].map(function (i) { return dir + H.win + "-" + i + ".webp"; }), map: dir + "map-1978.webp" };
  };
  LD.LADDER_HOMES = HOMES;
  LD.LADDER_ART = LD.ladderHomeArt(1);   /* old name: the bedsit art and the map */

  /* Fit a plate (default the 720x1280 bedsit). Tall plates cover in portrait (with a focus point) and sit contained
     between the side columns in landscape. Wide plates always cover; in landscape the middle band between the
     columns (mx, mw) is where hotspots go. */
  LD.ldFrame = function (w, h, fx, fy, P) {
    w = w || 412; h = h || 915;
    var pw = P && P.pw || PW, ph = P && P.ph || PH, wide = pw > ph;
    var land = w / Math.max(1, h) >= 1.05;
    if (land && !wide) { var s0 = h / ph; return { land: true, s: s0, x: Math.round((w - pw * s0) / 2), y: 0, w: w, h: h, pw: pw * s0, ph: h, mx: Math.round((w - pw * s0) / 2), mw: pw * s0 }; }
    var s = Math.max(w / pw, h / ph);
    var x = clamp(w / 2 - (fx == null ? pw / 2 : fx) * s, w - pw * s, 0), y = clamp(h / 2 - (fy == null ? ph / 2 : fy) * s, h - ph * s, 0);
    var band = land ? clamp(w - 800, 380, 560) : w;
    return { land: land, cover: wide, s: s, x: Math.round(x), y: Math.round(y), w: w, h: h, pw: land ? band : pw * s, ph: ph * s, mx: Math.round((w - band) / 2), mw: band };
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

  /* ---------- The boss gate (plan §7): offered on the hub once the rung goal is met ---------- */
  function gatePanel(g, rung) {
    if (!g || g.beaten || !g.goal && !g.forced) return "";
    if (g.forced) return "";
    var face = LD.ladderHasArt && LD.ladderHasArt("opp-" + (g.boss === "loomis" ? "loomis" : "ike") + "-idle") ? "assets/fight/opp-" + (g.boss === "loomis" ? "loomis" : "ike") + "-idle.webp" : "";
    var up = g.waited ? " \u00b7 waiting " + g.waited + "Q: boss +" + g.bossUp + "%, dividends +" + g.divUp + "%" : "";
    var h = '<div class="ld-panel ld-gate' + (g.choice ? " is-open" : "") + '" id="ld-gate">' + (face ? '<img class="ld-gate-face" src="' + face + '" alt="" draggable="false">' : "");
    if (g.choice) {
      h += "<b>" + esc(g.retry ? "One more try" : "The meeting") + "</b><em>" + esc(g.who) + "</em><p>\u201c" + esc(g.pre) + "\u201d</p><small>" + esc((g.retry ? "Lose again and the year is lost." : "Take it now, or keep building: you still get the Q" + LD.LADDER_QUARTERS + " job, then the meeting.") + up) + "</small>";
      h += '<div class="ld-gate-acts"><button type="button" class="ld-btn go" id="ld-gate-take">Take the meeting</button><button type="button" class="ld-btn ghost" id="ld-gate-wait">Finish the year</button></div>';
    } else if (g.taken || g.open && g.last) {
      h += "<b>" + esc(g.last && !g.taken ? "Last quarter" : "Meeting this quarter") + "</b><em>" + esc(g.who) + "</em><p>This quarter's job finishes, then the meeting.</p>";
    } else if (g.declined || g.waited) {
      h += "<b>Keep building</b><em>" + esc(g.who) + "</em><p>The meeting waits for Q" + LD.LADDER_QUARTERS + "." + esc(up) + "</p>";
    } else return "";
    return h + "</div>";
  }
  LD.renderLadderGate = gatePanel;

  /* ---------- Moving day (plan line 79): boxes out, a new door, the new home and its window. ~3.6s, tap skips ---------- */
  LD.renderMovingDay = function (rung, w, hh) {
    var d = LD.rungDef(rung) || {}, A = LD.ladderHomeArt(rung), F = LD.ldFrame(w, hh, A.focus[0], A.focus[1], A), g = A.glass;
    var art = have("moving-day-1978") ? "assets/ladder/moving-day-1978.webp" : "";
    var M = { pw: 1280, ph: 720 }, FM = LD.ldFrame(w, hh, 640, 400, M);
    var h = '<div class="ld-move ld-raw" id="ld-move" role="dialog" aria-label="Moving day">';
    if (art) h += '<div class="ld-move-a"><div class="ld-world" style="width:1280px;height:720px;transform:translate(' + FM.x + "px," + FM.y + "px) scale(" + FM.s.toFixed(4) + ')"><img class="ld-plate" src="' + art + '" alt="" style="width:1280px;height:720px"></div></div>';
    h += '<div class="ld-move-boxes" aria-hidden="true"><i></i><i></i><i></i></div>';
    h += '<div class="ld-move-door" aria-hidden="true"><span></span></div>';
    h += '<div class="ld-move-home"><div class="ld-world" style="width:' + A.pw + "px;height:" + A.ph + "px;transform:translate(" + F.x + "px," + F.y + "px) scale(" + F.s.toFixed(4) + ')"><img class="ld-plate" src="' + A.plate + '" alt="" style="width:' + A.pw + "px;height:" + A.ph + 'px"><img class="ld-win on" src="' + A.win[0] + '" alt="" style="left:' + g[0] + "px;top:" + g[1] + "px;width:" + g[2] + "px;height:" + g[3] + 'px"></div></div>';
    h += '<div class="ld-move-card ld-panel"><small>Moving day \u00b7 Rung ' + rung + " \u00b7 " + esc(d.year || "") + "</small><h2>" + esc(d.home || "") + "</h2><p>" + esc(d.district || "") + "</p></div>";
    h += '<button type="button" class="ld-move-skip" id="ld-move-skip">Tap to skip</button>';
    return h + "</div>";
  };

  /* Trophy cards filed on a boss win, for the end screen. */
  function trophyReveal(lad) {
    var t = lad && lad.trophies; if (!t || !t.length || !LD.cardFace) return "";
    var who = lad.boss && LD.BOSSES && LD.BOSSES[lad.boss] ? LD.BOSSES[lad.boss].name : "the boss";
    var h = '<div class="ld-troph" id="ld-troph"><small>Off ' + esc(who) + " \u00b7 into the Card File</small><div class=\"ld-troph-row\">";
    t.forEach(function (x, i) { h += '<div class="ld-troph-c" style="animation-delay:' + (0.25 + i * 0.22).toFixed(2) + 's">' + LD.cardFace(x.id, false, { tag: "div" }) + "<em>" + (x.how === "filed" ? "New" : "Duplicate") + "</em></div>"; });
    return h + "</div></div>";
  }
  LD.renderTrophyReveal = trophyReveal;

  /* ---------- The home hub ---------- */
  /* o: { mode: "pre" | "run", state, meta, exec, rung, sel, w, h, lastStage, canEnd } */
  LD.renderLadderHome = function (o) {
    o = o || {};
    var st = o.state, run = o.mode === "run" && st, rung = run ? LD.rungOf(st) : (o.rung || 1), d = LD.rungDef(rung);
    var meta = o.meta || {}, ex = o.exec || (st && st.executiveId) || "mara", exec = LD.execById ? LD.execById(ex) : { name: ex };
    var cur = LD.ladderRung ? LD.ladderRung(meta, ex) : 1, promo = LD.ladderPromo ? LD.ladderPromo(meta, ex) : 1;
    var xp = ((meta.xp || {})[ex]) | 0, L = LD.levelFromXp ? LD.levelFromXp(xp) : { level: 1, into: xp, need: 100 };
    var cash = run ? st.cash : 30, unrest = run ? st.unrest : 14, collapse = run ? st.collapse : (o.collapse != null ? o.collapse | 0 : 20);
    var stage = LD.ladderStage(collapse), A = LD.ladderHomeArt(rung), F = LD.ldFrame(o.w, o.h, A.focus[0], A.focus[1], A), SPOTS = A.spots;
    var prev = o.lastStage || stage;
    var h = '<div class="ld-hub ld-raw' + (F.land ? " land" : "") + (F.cover ? " wide" : "") + (run ? " is-run" : " is-pre") + '" id="ld-hub" data-home="' + A.rung + '" data-stage="' + stage + '" data-prev="' + prev + '" style="--ld-pw:' + Math.round(F.pw) + 'px">';
    if (F.land && !F.cover) h += '<div class="ld-backdrop" style="background-image:url(' + A.plate + ')"></div>';
    h += '<div class="ld-world" style="width:' + A.pw + "px;height:" + A.ph + "px;transform:translate(" + F.x + "px," + F.y + "px) scale(" + F.s.toFixed(4) + ')">';
    h += '<img class="ld-plate" src="' + A.plate + '" alt="" draggable="false" style="width:' + A.pw + "px;height:" + A.ph + 'px">';
    var g = A.glass;
    A.win.forEach(function (src, i) {
      h += '<img class="ld-win' + (i + 1 === prev ? " on" : "") + '" data-st="' + (i + 1) + '" src="' + src + '" alt="" draggable="false" style="left:' + g[0] + "px;top:" + g[1] + "px;width:" + g[2] + "px;height:" + g[3] + 'px">';
    });
    h += '<div class="ld-win-dark' + (collapse >= 100 ? " on" : "") + '" style="left:' + g[0] + "px;top:" + g[1] + "px;width:" + g[2] + "px;height:" + g[3] + 'px"></div>';
    h += "</div>";

    /* window chip, at the foot of the glass */
    var cm = LD.meterView("collapse", rung), sl = cm.stages[stage - 1] || ["", ""];
    var wc = at(F, g[0] + g[2] / 2, g[1] + g[3] * (A.rung === 1 ? 1 : 0.86) - (A.rung === 1 ? 70 : 0));
    var chipW = Math.min(F.w - 24, Math.max(LD.ldTextW("Outside: " + sl[0].toLowerCase(), 15, 700), LD.ldTextW(cm.name + " " + collapse + " \u00b7 stage " + stage + " of 4", 13, 400)) + 52);
    if (F.cover && !F.land) wc[1] = Math.max(wc[1], F.h * 0.53);   /* a wide plate's glass sits high, under the panels on a phone */
    if (!(o.sel && F.cover && !F.land)) h += '<button type="button" class="ld-wchip" id="ld-wchip" style="left:' + Math.round(clamp(wc[0] - chipW / 2, 12, F.w - chipW - 12)) + "px;top:" + Math.round(wc[1]) + "px;width:" + Math.round(chipW) + 'px"><i class="s' + stage + '"></i><b>Outside: ' + esc(sl[0].toLowerCase()) + "</b><small>" + esc(cm.name + " " + collapse + " \u00b7 stage " + stage + " of 4") + "</small></button>";

    /* hotspots */
    var chipX = Math.round(clamp(wc[0] - chipW / 2, 12, F.w - chipW - 12)), chipBox = { l: chipX, r: chipX + chipW, t: wc[1], b: wc[1] + 54 }, placedSpots = [chipBox];
    var rooms = LD.ladderRooms(run ? st : { ladder: { rung: rung }, house: null });
    rooms.forEach(function (r) {
      if (!r.open || !SPOTS[r.id] || o.sel) return;
      var p = at(F, SPOTS[r.id][0], SPOTS[r.id][1]), tw = LD.ldTextW(r.name, 15, 700) + 30;
      var x = clamp(p[0] - tw / 2, 10, F.w - tw - 10), y = p[1] - 22;
      if (F.land && (x < F.mx || x + tw > F.mx + F.mw)) x = clamp(x, F.mx + 6, F.mx + F.mw - tw - 6);
      if (F.cover && !F.land) {   /* wide plate on a phone: keep pills under the window chip and off each other */
        y = Math.max(y, chipBox.b + 8);
        var free = function (cx, cy) { return cx >= 10 && cx + tw <= F.w - 10 && cy + 44 <= F.h - 210 && !placedSpots.some(function (q) { return cx < q.r + 6 && cx + tw > q.l - 6 && cy < q.b + 6 && cy + 44 > q.t - 6; }); };
        var best = null;
        for (var dy = 0; dy <= 156 && !best; dy += 52) for (var dx = 0; dx <= 2 && !best; dx++) {
          var side = x + tw / 2 > F.w / 2 ? -1 : 1, cx2 = x + side * dx * (tw + 12);
          if (free(cx2, y + dy)) best = [cx2, y + dy];
        }
        if (best) { x = best[0]; y = best[1]; }
        placedSpots.push({ l: x, r: x + tw, t: y, b: y + 44 });
      }
      h += '<button type="button" class="ld-spot' + (o.sel === r.id ? " sel" : "") + (r.lv ? " built" : "") + '" data-room="' + r.id + '" style="left:' + Math.round(x) + "px;top:" + Math.round(y) + "px;width:" + tw + 'px">' + esc(r.name) + "</button>";
    });

    /* column A: who you are, what is next, the meters */
    h += '<div class="ld-col ld-col-a">';
    h += '<header class="ld-panel ld-head"><div class="ld-head-t"><small>Rung ' + rung + " of 10 \u00b7 " + esc(d.year) + "</small><h2>" + esc(d.who) + "</h2><p>" + esc(d.home + " \u00b7 " + d.district) + "</p></div>";
    h += '<div class="ld-head-r">' + pips(rung, Math.max(cur, promo - 1 > cur ? cur : cur)) + '<span class="ld-xp">' + esc(exec.name) + " \u00b7 Lv " + L.level + (L.need ? " \u00b7 XP " + L.into + " / " + L.need : "") + "</span></div></header>";
    if (run) {
      var goal = LD.ladderGoalMet(st), q = st.turn, need = d.rooms.map(function (k) { var R = LD.LADDER_ROOMS[k], lv = st.house.era.company[k].lv, b = st.house.era.company[k].build; return '<span class="' + (lv ? "ok" : b ? "soon" : "") + '">' + (lv ? "\u2713 " : b ? "\u2026 " : "") + esc(LD.ladderRoomName(k, rung)) + "</span>"; }).join("");
      var forced = st.ladder.forced;
      h += '<div class="ld-panel ld-next' + (forced ? " is-forced" : "") + '"><b>' + (forced ? "Forced fight" : "This year") + '</b><em>Q' + q + " of " + LD.LADDER_QUARTERS + "</em>" +
        "<p>" + esc(forced ? cm.name + " hit 100. " + d.bossName + (forced.q === q ? " comes after this quarter's job." : " is next quarter.") + " Win it or the run is lost." : d.goal + (goal ? " \u00b7 rooms done" : "")) + "</p><div class=\"ld-need\">" + need + "</div></div>";
    } else {
      var nx = LD.ladderNext(meta, ex);
      if (rung < cur) h += '<div class="ld-panel ld-next is-replay"><b>Replay</b><p>Rung ' + rung + " at half XP. No promotion from here.</p></div>";
      else h += '<div class="ld-panel ld-next"><b>Next</b><span>' + esc(nx.title || "") + "</span><p>" + esc(nx.need) + "</p></div>";
    }
    if (run && LD.ladderGate && !o.sel) h += gatePanel(LD.ladderGate(st), rung);
    if (run && LD.ladderCreditDoorDue) {
      var due = LD.ladderCreditDoorDue(st);
      if (due) h += '<div class="ld-panel ld-loan" id="ld-loan" role="status"><b>Loan</b><p>' + esc(due.warn) + "</p></div>";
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
        if (run && LD.ladderPowerLines) LD.ladderPowerLines(st).forEach(function (pl) { if (pl.room === sel.id) h += '<p class="ld-power"><b>At the door</b> ' + esc(pl.text.replace(/^[^:]*: /, "")) + "</p>"; });
        if (run) h += '<button type="button" class="ld-btn ld-build hv-era-up" id="ld-build" data-room="' + sel.id + '"' + (why ? ' data-why="' + esc(why) + '" aria-disabled="true"' : "") + ">" +
          (cost == null ? "Done for this home" : (sel.build ? "Being done" : "Build Lv " + nextLv + " \u00b7 " + esc(LD.fmtMoney(cost, rung)))) + "</button>" + (why && cost != null && !sel.build ? '<p class="ld-why">' + esc(why) + "</p>" : "");
        var bn = run && LD.ladderBorrowNeed ? LD.ladderBorrowNeed(st, sel.id) : null;
        if (bn && why) h += '<button type="button" class="ld-btn ld-borrow" id="ld-borrow" data-room="' + sel.id + '">Build Lv ' + bn.lv + " on credit \u00b7 borrow " + esc(LD.fmtMoney(bn.need, rung)) + "</button>" +
          '<p class="ld-why">' + LD.LADDER_CREDIT.parts + " parts, " + Math.round(100 * LD.LADDER_CREDIT.rate) + "% interest. Due at the boss door. Miss one and the room is repossessed.</p>";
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
    else h += '<div class="ldc-deco" aria-hidden="true"><i></i><span>' + (deal.isCrisis ? "Crisis" : esc(deal.kicker || String(deal.band || 1978))) + "</span><i></i></div>";
    h += '<div class="ldc-body"><small>' + esc(deal.isCrisis ? "Crisis \u00b7 " + (deal.band || 1978) : (deal.kicker || "") + " \u00b7 " + (deal.band || 1978)) + "</small><h3>" + esc(deal.title) + "</h3><p class=\"ldc-flav\">" + esc(deal.body) + "</p>";
    if (deal.choices) h += '<ul class="ldc-ch">' + deal.choices.map(function (c) { return "<li><b>" + esc(c.label) + "</b><span>" + esc(LD.ladderText(c.hint, rung)) + "</span></li>"; }).join("") + "</ul>";
    else h += '<p class="ldc-hint">' + esc(LD.ladderText(deal.hint, rung)) + "</p>";
    h += '<div class="ldc-acts"><button type="button" class="ld-btn ghost" id="ldc-close">Close</button>' + (opts.table === false ? "" : '<button type="button" class="ld-btn go" id="ldc-take" data-deal="' + esc(deal.id) + '">Take it to the table</button>') + "</div></div></article>";
    return h;
  };

  /* ---------- End of a ladder run ---------- */
  LD.renderLadderEnd = function (state, info, meta, w, hh) {
    var e = state.ending || {}, rung = LD.rungOf(state), d = LD.rungDef(rung), win = e.kind === "win", A = LD.ladderHomeArt(rung);
    var lad = info && info.ladder, xp = info && info.xp;
    var stage = LD.ladderStage(state.collapse);
    var nd = LD.rungDef(rung + 1);
    var stamp = win && rung >= 10 ? (lad && lad.replay ? "Replay cleared" : "Top of the ladder") : win ? (lad && lad.promoted ? (nd && !LD.rungComing(rung + 1) ? "Moving day \u00b7 " + nd.home : "Rung " + (rung + 1) + " earned \u00b7 " + (nd ? nd.year : "") + " is coming") : lad && lad.replay ? "Replay cleared" : "Year closed") : "Same " + d.homeShort + ", another year";
    var F = LD.ldFrame(w, hh, A.endFocus[0], A.endFocus[1], A), g = A.glass;
    var h = '<div class="ld-end ld-raw ' + (win ? "win" : "lose") + (F.land ? " land" : "") + '" id="ld-end">';
    if (F.land && !F.cover) h += '<div class="ld-backdrop" style="background-image:url(' + A.plate + ')"></div>';
    h += '<div class="ld-world" style="width:' + A.pw + "px;height:" + A.ph + "px;transform:translate(" + F.x + "px," + F.y + "px) scale(" + F.s.toFixed(4) + ')"><img class="ld-plate" src="' + A.plate + '" alt="" style="width:' + A.pw + "px;height:" + A.ph + 'px"><img class="ld-win on" src="' + A.win[stage - 1] + '" alt="" style="left:' + g[0] + "px;top:" + g[1] + "px;width:" + g[2] + "px;height:" + g[3] + 'px"></div>' + (win ? "" : '<div class="ld-end-veil"></div>');
    h += '<section class="ld-panel ld-end-card"><small>Rung ' + rung + " \u00b7 " + esc(d.year) + " \u00b7 Q" + state.turn + " of " + LD.LADDER_QUARTERS + "</small><h2>" + esc(e.title) + "</h2><p>" + esc(e.body) + "</p>";
    h += '<div class="ld-stamp ' + (win ? "win" : "lose") + '">' + esc(stamp) + "</div>";
    h += trophyReveal(lad);
    h += '<div class="ld-end-m">' + '<span><small>Cash</small><b>' + esc(LD.fmtMoney(state.cash, rung)) + "</b></span><span><small>" + esc(LD.meterView("unrest", rung).name) + "</small><b>" + state.unrest + "</b></span><span><small>" + esc(LD.meterView("collapse", rung).name) + "</small><b>" + state.collapse + "</b></span></div>";
    if (xp) h += '<div class="ld-end-xp"><b>Lv ' + xp.after.level + "</b> \u00b7 +" + xp.gain + " XP" + (xp.levelUp ? " \u00b7 <b>Level up</b>" : "") + '<span class="ld-bar"><span style="transform:scaleX(' + (xp.after.need ? clamp(xp.after.into / xp.after.need, 0, 1) : 1).toFixed(3) + ')"></span></span></div>';
    if (info && info.payout) h += '<p class="ld-end-div">Dividends \u25c8 ' + info.payout.total + (meta ? " \u00b7 balance \u25c8 " + meta.dividends : "") + "</p>";
    h += '<div class="ld-acts"><button type="button" class="ld-btn go" id="ld-end-home">Home</button><button type="button" class="ld-btn ghost" id="ld-end-again">Run rung ' + rung + ' again</button><button type="button" class="ld-btn ghost" id="ld-end-title">Title</button></div>';
    h += "</section></div>";
    return h;
  };

  /* Place Penny's dialogue off a target hole (and, if possible, off reserved controls).
     Pure geometry: used by the tour in ui.js. Prefers flipping the card to the top or the bottom
     of the screen; if both overlap the hole, slides it just above or below, then into a side column.
     Never a one-off pixel nudge. */
  LD.pennyBoxSlot = function (vw, vh, hole, box, reserved) {
    vw = vw | 0; vh = vh | 0;
    var phone = vw <= 720, mx = phone ? 8 : 12, mt = phone ? 24 : 14, mb = 10, gap = 8;
    var W = Math.max(160, (box && box.w) || Math.min(860, vw - mx * 2)), H = Math.max(80, (box && box.h) || 200);
    var Wb = Math.max(160, (box && (box.wBottom || box.w)) || W), Hb = Math.max(80, (box && (box.hBottom || box.h)) || H);
    var fullW = Math.min(W, vw - mx * 2), fullWb = Math.min(Wb, vw - mx * 2);
    function area(a, b) {
      if (!a || !b) return 0;
      var ix = Math.min(a.r, b.r) - Math.max(a.l, b.l), iy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      return ix > 0 && iy > 0 ? ix * iy : 0;
    }
    function make(l, t, w, h, atTop, side, prefer) {
      if (w < 140 || h < 60) return null;
      if (l < mx - 1 || t < mt - 1 || l + w > vw - mx + 1 || t + h > vh - mb + 1) return null;
      return { l: l, t: t, r: l + w, b: t + h, w: w, h: h, atTop: !!atTop, side: side, prefer: prefer || 0 };
    }
    var cands = [
      make(mx, mt, fullW, H, true, "top", 3),
      make(mx, vh - mb - Hb, fullWb, Hb, false, "bottom", 3),
      hole ? make(mx, hole.t - gap - H, fullW, H, true, "above", 2) : null,
      hole ? make(mx, hole.b + gap, fullWb, Hb, false, "below", 2) : null
    ];
    if (hole) {
      var sideMin = 160, leftRoom = hole.l - mx - gap, rightRoom = vw - mx - hole.r - gap;
      if (leftRoom >= sideMin) {
        var lw = Math.min(fullW, leftRoom);
        cands.push(make(mx, mt, lw, H, true, "left", 1));
        cands.push(make(mx, Math.max(mt, Math.min(hole.t, vh - mb - H)), lw, H, hole.t > vh / 2, "left", 1));
      }
      if (rightRoom >= sideMin) {
        var rw = Math.min(fullW, rightRoom);
        cands.push(make(hole.r + gap, mt, rw, H, true, "right", 1));
        cands.push(make(hole.r + gap, Math.max(mt, Math.min(hole.t, vh - mb - H)), rw, H, hole.t > vh / 2, "right", 1));
      }
    }
    var mid = hole ? (hole.t + hole.b) / 2 : vh;
    var wantTop = mid > vh * 0.45;
    var best = null, bestScore = -1e15;
    cands.forEach(function (c) {
      if (!c) return;
      var ov = area(c, hole), resOv = 0;
      (reserved || []).forEach(function (r) { resOv += area(c, r); });
      var score = -ov * 100000 - resOv + c.prefer * 50 + (c.atTop === wantTop ? 20 : 0);
      if (score > bestScore) { bestScore = score; best = c; }
    });
    return best || make(mx, mt, fullW, Math.min(H, vh - mt - mb), true, "top", 0);
  };

  if (typeof module !== "undefined" && module.exports) module.exports = LD;
})(typeof globalThis !== "undefined" ? globalThis : this);
