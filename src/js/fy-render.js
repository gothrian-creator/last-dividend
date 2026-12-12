
/* Last Dividend — Fiscal Year renderers: draft, Portfolio, boss cards, act chips. Pure string builders. Browser + Node. */
(function (root) {
  var LD = root.LD || (root.LD = {});
  /* Painted icons (assets/icons/*.webp) for Assets, briefcase items, fixers, curses, bosses, memos and encounters; the emoji stays as the fallback. */
  var ICON_ART = ("shell lobby creative vertical regcap press thoughts astro philan narrative bulk prefab oncall redund easement plantmgr utility toll " +
    "hedge chaser short offsets geo consult buyback loyalty toobig overtime penthouse surge influencer brine privgrid disfut futures rolodex chief soundproof holo " +
    "doorman prblitz gala hotline contract rush cloud security liquidity hush pod c_class c_subpoena c_whistle c_leak c_crack c_stranded c_rate " +
    "hollis chip pike ines tamsin bryce dex priya gus lorne margo").split(" ");
  ICON_ART = ICON_ART.concat("boss-earnings boss-shortseller boss-strike boss-bid boss-crash boss-reckoning boss-heatdome boss-seawall".split(" "),
    "memo-leak memo-celebrity memo-troll memo-wedding memo-summit memo-union memo-activist memo-space memo-collab memo-taxholiday memo-pension memo-drought memo-headhunter memo-distressed memo-oldfriend".split(" "),
    "enc-regulator enc-rival enc-protest enc-journalist enc-hearing".split(" "));
  var ICON_SET = {}; ICON_ART.forEach(function (k) { ICON_SET[k] = 1; });
  /* The 1978 ladder bosses have their own portraits (from their fight sprites). ICON_ALIAS lets a new icon borrow a
     painting until its own lands; empty now. */
  ICON_SET["boss-loomis"] = ICON_SET["boss-rourke"] = ICON_SET["boss-keene"] = ICON_SET["boss-lang"] = ICON_SET["boss-sorel"] = ICON_SET["boss-ward"] = ICON_SET["boss-nightdesk"] = ICON_SET["boss-vale"] = 1;
  var ICON_ALIAS = {};
  LD.ICON_ALIAS = ICON_ALIAS;
  LD.ICON_ART = ICON_ART; LD.ICON_SET = ICON_SET;
  /* MG-32: a ladder run shows its rung's era (rung 4 = Act II, 2008), not the quarter's act */
  function actShown(state) {
    var f = state.fy, d = state.ladder && LD.rungDef && LD.rungOf ? LD.rungDef(LD.rungOf(state)) : null;
    return d && d.era ? d.era : f.act;
  }
  function IA(o, kind, id) {
    if (!o) return "";
    var k = (kind ? kind + "-" : "") + (id || o.id), em = o.icon || "";
    if (!ICON_SET[k]) return em;
    return '<span class="ia"><img src="assets/icons/' + (ICON_ALIAS[k] || k) + '.webp" alt="" draggable="false" onerror="this.parentNode.className+=\' ia-x\'"><i>' + em + "</i></span>";
  }
  LD.iconArt = IA;
  /* Encounters that are also bosses share the boss painting */
  LD.encArt = function (E, id) { if (!E) return ""; return ICON_SET["boss-" + id] ? IA(E, "boss", id) : IA(E, "enc", id); };
  function esc(s) { return LD.escapeHtml(s); }
  function money(n) { return (n < 0 ? "−$" : "$") + Math.abs(n) + "M"; }
  var RCLS = { C: "r-c", U: "r-u", R: "r-r", L: "r-l" };

  function setLine(state, arch, plus) {
    var a = LD.ARCHETYPES[arch];
    if (!a || !a.set) return "";
    var n = LD.fyArchCount(state, arch) + (plus || 0);
    return n >= a.set ? "✓ " + a.setName + ": " + a.setText : a.name + " " + Math.min(n, a.set) + "/" + a.set + " → " + a.setName;
  }

  function card(state, id, sel, rider, idx) {
    var c = LD.assetById(id);
    var h = '<button class="fy-card ' + RCLS[c.r] + (sel ? " sel" : "") + '" data-asset="' + id + '" aria-pressed="' + (sel ? "true" : "false") + '" style="--i:' + (idx | 0) + '">';
    h += '<span class="fy-ico" aria-hidden="true">' + IA(c) + '</span><span class="fy-txt"><b>' + esc(c.name) + "</b>";
    h += '<em><i class="fy-gem" aria-hidden="true"></i>' + esc(LD.RARITY[c.r].name) + " · " + esc(LD.ARCHETYPES[c.arch].name) + "</em>";
    h += '<span class="fy-eff">' + esc(c.text) + "</span>";
    var sl = setLine(state, c.arch, 1);
    if (sl) h += '<span class="fy-set">' + esc(sl) + "</span>";
    h += "</span>";
    if (rider) h += '<span class="fy-stamp" aria-label="Liability rider">Rider</span>';
    return h + "</button>";
  }

  function renderDraft(state, ui) {
    ui = ui || {};
    var f = state.fy, d = f.draft;
    var used = LD.fySlotsUsed(state), full = used >= f.cap;
    var selC = ui.sel ? LD.assetById(ui.sel) : null;
    var h = '<div class="fy-draft' + (ui.replacing ? " replacing" : "") + (ui.reveal ? " reveal" : "") + '" role="dialog" aria-label="Quarterly Acquisitions">';
    h += '<div class="fy-head"><div class="dz-k">Q' + d.closed + " closed · Quarterly Acquisitions</div>";
    h += "<h2>" + (d.rare ? "Boss beaten: a rare draft" : "Choose one Asset") + "</h2>";
    h += '<div class="fy-chips"><button class="fx-chip own fy-pf" id="fy-pf">💼 Portfolio ' + used + "/" + f.cap + '</button><span class="fx-chip good">Cash ' + money(state.cash) + "</span>";
    if (d.rider) h += '<button class="fx-chip bad fy-explain" data-explain="liabilities">⚠ Rider: picking adds a random Liability ⓘ</button>';
    else h += '<span class="fx-chip meh">Free pick · skip pays $' + f.skipCash + "M</span>";
    h += "</div></div>";
    if (ui.replacing && selC) {
      h += '<div class="fy-replace"><p class="fy-rq">Portfolio full. Divest one to make room for <b>' + esc(selC.name) + "</b> (+$" + LD.FY.DIVEST_CASH + "M).</p><div class=\"fy-minis\">";
      f.hand.forEach(function (hd) {
        var c = LD.assetById(hd.id);
        if (!c || c.liability) return;
        h += '<button class="fy-mini ' + RCLS[c.r] + '" data-replace="' + hd.id + '"><span aria-hidden="true">' + IA(c) + "</span><b>" + esc(c.name) + "</b><em>" + esc(c.text) + "</em></button>";
      });
      h += "</div></div>";
      h += '<div class="fy-foot"><button class="btn btn-ghost" id="fy-back">Back</button></div>';
    } else {
      h += '<div class="fy-cards" style="--n:' + Math.max(3, d.offer.length) + '">';
      d.offer.forEach(function (id, i) { h += card(state, id, ui.sel === id, d.rider, i); });
      if (!d.offer.length) h += '<p class="muted">Nothing left to buy. The market is yours.</p>';
      h += "</div>";
      h += '<div class="fy-foot"><button class="btn btn-ghost" id="fy-skip">Skip · +$' + f.skipCash + "M</button>";
      if (f.rerolls > 0) h += '<button class="btn" id="fy-reroll">↻ Reroll (' + f.rerolls + ")</button>";
      h += '<button class="btn btn-coral" id="fy-take"' + (selC ? "" : " disabled") + ">" + (selC ? (full ? "Acquire · divest one ▸" : "Acquire " + esc(selC.name) + " ▸") : "Tap an Asset") + "</button></div>";
    }
    return h + "</div>";
  }

  function itemTile(it, cls, attrs, inner) {
    return '<button class="bc-tile ' + cls + '" ' + attrs + '><span class="bc-ico" aria-hidden="true">' + IA(it) + '</span><span class="bc-nm">' + esc(it.name) + "</span>" + (inner || "") + "</button>";
  }
  /* The briefcase (Portfolio Assets + Liabilities) and the desk drawer (office items). ui.sel = selected id. */
  function renderPortfolio(state, ui) {
    ui = ui || {};
    var f = state.fy;
    var assets = f.hand.filter(function (hd) { var c = LD.assetById(hd.id); return c && !c.liability; });
    var liab = f.hand.filter(function (hd) { var c = LD.assetById(hd.id); return c && c.liability; });
    var tab = ui.tab || "wall";
    var n = (f.deck || []).length;
    var bonusOn = (f.level | 0) >= 3;
    var deckL = bonusOn && n === 11 ? "Deck · 10/10 +1" : n === 10 ? "Deck · 10/10" : "Deck · " + n;
    var sel = ui.sel || (tab === "items" ? (((f.drawer || [])[0] && f.drawer[0].id) || null) : ((assets[0] && assets[0].id) || ((f.drawer || [])[0] && f.drawer[0].id) || null));
    var title = tab === "deck" ? "Your deck" : tab === "items" ? "Briefcase items" : "Trophy wall";
    var kicker = tab === "deck" ? deckL : tab === "items" ? ("Briefcase " + (f.drawer || []).length + "/" + (f.dcap || 3)) : ("Wall · " + LD.fySlotsUsed(state) + "/" + f.cap);
    var h = '<div class="fy-pfsheet bcase' + (tab === "deck" ? " is-deck" : "") + '"><div class="fy-head"><div class="dz-k">' + kicker + "</div><h2>" + title + "</h2></div>";
    h += '<div class="dk-tabs" role="tablist">';
    [["wall", "Wall"], ["items", "Items"], ["deck", deckL]].forEach(function (t) {
      h += '<button type="button" class="dk-tab' + (tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (tab === t[0]) + '" data-pftab="' + t[0] + '"' + (tab === t[0] ? ' aria-current="page"' : "") + ">" + t[1] + "</button>";
    });
    h += "</div>";
    if (tab === "deck") {
      h += LD.renderDeck(state, { mode: ui.mode || "" });
      return h + "</div>";
    }
    if (tab === "wall") {
      var fc = LD.fyForecast(state);
      h += '<p class="fy-fc"><b>At quarter close:</b> ' + (fc.items.length ? fc.items.map(function (it) { return IA(it) + " " + esc(it.text); }).join(" · ") : "nothing automatic.") + "</p>";
      h += '<div class="bc-grid" style="--n:' + f.cap + '">';
      for (var i = 0; i < f.cap; i++) {
        var hd = assets[i];
        if (!hd) { h += '<div class="bc-tile empty" aria-label="Empty slot"><span class="bc-ico">＋</span><span class="bc-nm">Empty</span></div>'; continue; }
        var c = LD.assetById(hd.id);
        h += itemTile(c, RCLS[c.r] + (sel === c.id ? " sel" : ""), 'data-bsel="' + c.id + '" aria-pressed="' + (sel === c.id) + '"');
      }
      h += "</div>";
      if (liab.length) h += '<div class="bc-liabs">' + liab.map(function (hd) { var c = LD.assetById(hd.id); return '<button class="bc-liab' + (sel === c.id ? " sel" : "") + '" data-bsel="' + c.id + '">' + IA(c) + " " + esc(c.name) + "</button>"; }).join("") + "</div>";
    } else {
      h += '<div class="dz-k bc-dk">Briefcase · items</div><div class="bc-drawer" style="--n:' + (f.dcap || 3) + '">';
      for (var j = 0; j < (f.dcap || 3); j++) {
        var d = (f.drawer || [])[j];
        if (!d) { h += '<div class="bc-tile empty drawer"><span class="bc-ico">＋</span><span class="bc-nm">Empty</span></div>'; continue; }
        var it = LD.itemById(d.id), why = LD.itemBlock(state, d.id);
        var status = it.office ? '<span class="bc-st on">Always on</span>' : !LD.itemReady(state, d) ? '<span class="bc-st used">' + (it.per === "act" ? "Used this act" : "Used") + "</span>" : '<span class="bc-st ready">' + (it.per === "act" ? "Once per act" : "Once per run") + "</span>";
        h += '<div class="bc-dslot ' + RCLS[it.r] + (sel === it.id ? " sel" : "") + '">' + itemTile(it, "drawer", 'data-bsel="' + it.id + '"', status) +
          (it.office ? "" : '<button class="btn bc-use' + (why ? "" : " btn-coral") + '" data-use="' + it.id + '"' + (why ? ' aria-disabled="true"' : "") + ">" + (why ? "Use" : "Use ▸") + "</button>") + "</div>";
      }
      h += "</div>";
    }
    var dc = tab === "items" ? (sel && LD.itemById(sel)) : (sel && LD.assetById(sel));
    if (dc) {
      var isItem = tab === "items";
      var w2 = isItem ? LD.itemBlock(state, sel) : null;
      var kind = isItem ? (dc.office ? "Office fixture" : dc.per === "act" ? "Active · once per act" : "Active · once per run") : dc.liability ? "Liability" : LD.RARITY[dc.r].name + " · " + LD.ARCHETYPES[dc.arch].name;
      h += '<p class="bc-detail"><b>' + IA(dc) + " " + esc(dc.name) + "</b> <em>" + esc(kind) + "</em> " + esc(dc.text) + (isItem && w2 && !dc.office ? ' <span class="bc-why">' + esc(w2) + "</span>" : "") + "</p>";
    } else h += '<p class="bc-detail">' + (tab === "items" ? "Tap an item for details. Loot rides on fight rewards." : "Tap an Asset for details. Assets come from bosses, the Hearing, act openings and calls.") + "</p>";
    return h + "</div>";
  }

  /* Loot reveal */

  /* Office explain sheet: what the room is telling you */
  LD.officeExplain = function (state) {
    var stage = LD.cityStage(state), door = LD.doorLevel(state), m = LD.mods(state), mood = LD.execMood(state);
    var h = '<div class="fy-pfsheet ex-sheet"><div class="fy-head"><div class="dz-k">Your office</div><h2>Reading the room</h2></div><ul class="fy-list ex-list">';
    h += '<li><span class="fy-ico">$</span><div><b>Cash ' + money(state.cash) + "</b><span>The desk ticker. Pays for bunker works, crisis pay-offs, bosses and some items.</span></div></li>";
    h += '<li><span class="fy-ico">✊</span><div><b>Unrest ' + state.unrest + " · " + esc(LD.doorQuiet(state) ? (LD.has(state, "soundproof") ? "Soundproofed" : "Quiet this quarter") : LD.DOOR_NAMES[door]) + "</b><span>The door. Knocks at 20, pounding at 40, the mob at 60. Crises likely from 48, unpayable from " + m.crisisNoPayAt + ", removed at " + LD.MAX_UNREST + ".</span></div></li>";
    h += '<li><span class="fy-ico">☢</span><div><b>Collapse ' + state.collapse + " · " + esc(LD.CITY_NAMES[stage]) + "</b><span>The window. Rises about +" + LD.collapseTickAmountPreview(state) + " a quarter; breach in ~" + LD.forecastQuarters(state) + "Q. Squeeze deals darken the mainland, Soothe deals relight it. From Smog alerts on, the mainland adds unrest each quarter (now +" + Math.max(0, stage - 1) + ").</span></div></li>";
    h += '<li><span class="fy-ico">🙂</span><div><b>Your executive: ' + ({ confident: "confident", nervous: "nervous", panic: "panicking" })[mood] + "</b><span>Nervous from unrest 35 or collapse 55; panicking from unrest 60 or collapse 78.</span></div></li>";
    return h + "</ul></div>";
  };

  /* Asset Prospectus: everything you have seen and found, across runs */
  LD.renderProspectus = function (meta, ui) {
    ui = ui || {};
    var cx = (meta && meta.codex) || { seen: {}, found: {} };
    var tab = ui.tab || "assets";
    var curses = LD.CARDS.filter(function (c) { return c.t === "Curse"; }).map(function (c) { return { id: c.id, icon: c.icon, name: c.name, text: LD.curseText(c.id) }; });
    var list = tab === "items" ? LD.ITEMS : tab === "liabs" ? curses : LD.FY_ASSETS;
    if (tab === "liabs") { cx = { seen: {}, found: {} }; curses.forEach(function (c) { cx.seen[c.id] = 1; }); }
    var found = list.filter(function (x) { return cx.found[x.id]; }).length, seen = list.filter(function (x) { return cx.seen[x.id] || cx.found[x.id]; }).length;
    var h = '<div class="fy-pfsheet prosp"><div class="fy-head"><div class="dz-k">Asset Prospectus · kept across runs</div><h2>The collection</h2></div>';
    h += '<div class="pr-tabs" role="tablist">' + [["assets", "Assets " + LD.FY_ASSETS.length], ["items", "Office items " + LD.ITEMS.length], ["liabs", "Curses 6"]].map(function (t) { return '<button class="lens-btn' + (tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (tab === t[0]) + '" data-ptab="' + t[0] + '">' + t[1] + "</button>"; }).join("") + "</div>";
    h += '<p class="pr-count">Found <b>' + found + "</b> · seen <b>" + seen + "</b> of " + list.length + "</p>";
    h += '<div class="pr-grid">';
    list.forEach(function (x) {
      var st = cx.found[x.id] ? "found" : cx.seen[x.id] ? "seen" : "unseen";
      h += '<button class="pr-cell ' + st + " " + (x.r ? RCLS[x.r] : "liab") + (ui.sel === x.id ? " sel" : "") + '" data-psel="' + x.id + '" aria-label="' + esc(st === "unseen" ? "Unknown" : x.name) + '">' + (st === "unseen" ? "?" : IA(x)) + "</button>";
    });
    h += "</div>";
    var dx = ui.sel && (LD.assetById(ui.sel) || LD.itemById(ui.sel) || curses.filter(function (c) { return c.id === ui.sel; })[0]);
    var dst = dx ? (cx.found[dx.id] ? "found" : cx.seen[dx.id] ? "seen" : "unseen") : null;
    h += '<p class="bc-detail">' + (dx ? (dst === "unseen" ? "<b>? Unknown</b> Not seen yet. Keep winning fights, beating bosses and answering calls." : "<b>" + dx.icon + " " + esc(dx.name) + "</b> <em>" + (dst === "found" ? "Found" : "Seen") + (dx.r ? " · " + esc(LD.RARITY[dx.r].name) : "") + "</em> " + esc(dx.text)) : "Tap a cell for details. Glowing cells are ones you have held.") + "</p>";
    return h + "</div>";
  };

  function fcText(fc) {
    var b = [];
    if (fc.cash) b.push((fc.cash > 0 ? "+$" : "−$") + Math.abs(fc.cash) + "M");
    if (fc.unrest) b.push((fc.unrest > 0 ? "+" : "−") + Math.abs(fc.unrest) + " unrest");
    if (fc.collapse) b.push((fc.collapse > 0 ? "+" : "−") + Math.abs(fc.collapse) + " collapse");
    return b.join(" · ");
  }
  /* Quarter-close forecast as a plain tag in the office header (the briefcase button moved to the side rail). */
  function forecastTag(state) {
    if (!state.fy) return "";
    var fc = LD.fyForecast(state), ft = fcText(fc);
    if (!ft) return "";
    return '<span class="of-fc pf-fc ' + (fc.cash - fc.unrest - 2 * fc.collapse >= 0 ? "up" : "down") + '" title="At quarter close: ' + esc(ft) + '" aria-label="At quarter close: ' + esc(ft) + '">▸ ' + esc(ft.split(" · ")[0]) + (ft.indexOf(" · ") > 0 ? " +" : "") + "</span>";
  }

  /* ---------- The office: executive, door (unrest), window on the mainland (collapse), desk (cash) ----------
     Layered markup with data-art slots so painted art can replace each layer later. */
  function ogauge(cls, icon, label, num, isMoney, sub, title) {
    var pct = isMoney ? Math.max(0, Math.min(100, num)) : Math.max(0, Math.min(100, num));
    var lvl = LD.resLevel ? LD.resLevel(cls, num) : "ok";
    return '<div class="meter of-g m-' + cls + " lvl-" + lvl + '" data-num="' + num + '" style="--v:' + pct + '"' + (isMoney ? ' data-money="1"' : "") + ' data-tip="' + esc(title || "") + '" tabindex="0" role="meter" aria-label="' + esc(label) + " " + (isMoney ? money(num) : num) + (isMoney ? "" : " of 100") + '" aria-valuenow="' + num + '" aria-valuemin="0" aria-valuemax="100">' +
      '<span class="m-lab">' + (LD.tok ? LD.tok(cls) : '<i aria-hidden="true">' + icon + "</i>") + '<span class="m-name">' + esc(label) + "</span></span>" +
      '<b class="m-val">' + (isMoney ? money(num) : num) + "</b>" +
      '<div class="m-bar"><span style="width:' + pct + '%"></span></div>' + (sub ? '<small class="m-sub">' + esc(sub) + "</small>" : "") + "</div>";
  }
  LD.renderOffice = function (state, o) {
    o = o || {};
    var f = state.fy || {};
    var mood = LD.execMood ? LD.execMood(state) : "confident";
    var door = LD.doorLevel ? LD.doorLevel(state) : 0;
    var stage = LD.cityStage ? LD.cityStage(state) : 0, decay = LD.cityDecay ? LD.cityDecay(state) : state.collapse;
    var holo = LD.hasItem && LD.has(state, "holo"), padded = LD.hasItem && LD.has(state, "soundproof");
    var quiet = LD.doorQuiet && LD.doorQuiet(state);
    var exec = LD.execById(state.executiveId);
    var m = LD.mods(state);
    var ring = !!(f.memo), ERA = LD.ERAS && LD.eraOf ? LD.ERAS[LD.eraOf(state)] : null;
    var cashG = ogauge("cash", "$", "Cash", state.cash, true, o.cashSub || "", "Cash " + money(state.cash) + ". Buys bunker works, crisis pay-offs and boss demands." + (state.cash < 5 ? " Running dry: you cannot cover most pay-offs." : ""));
    var h = '<div class="panel-k of-head"><span class="of-q">' + (LD.tok ? LD.tok("quarter") : "") + "Q" + state.turn + '<span class="of-ht"> · Office</span></span>' + cashG + '<span class="of-tools">' + forecastTag(state) + "</span></div>";
    var exk = execArt(state.executiveId);
    h += '<div class="of-room ex-' + exk + " mood-" + mood + " door-" + door + " city-" + (holo ? 0 : stage) + (holo ? " holo" : "") + (quiet ? " quiet" : "") + (padded ? " padded" : "") + '" data-door="' + door + '" data-city="' + stage + '" data-mood="' + mood + '">';
    /* The 40s office: office.js paints the room and walks the executive into the slot; the meters stay real DOM on top. */
    var dn4 = quiet ? (padded ? "Soundproofed" : "Quiet (doorman paid)") : LD.DOOR_NAMES[door];
    h = h.replace('<div class="of-room ', '<div class="of-room o4 ');
    h += '<div class="o4-slot"></div>' + (holo ? '<span class="of-tag holo-tag">HOLO-VIEW</span>' : "");
    /* framed assets on the wall: gilt frames, empty ones visible so a fresh pick has somewhere to land */
    if (f.hand) { h += '<div class="of-wallart o4-wa" aria-hidden="true">'; for (var wj = 0; wj < (f.cap || 5); wj++) { var wb = f.hand[wj] && LD.assetById(f.hand[wj].id); h += wb ? '<i title="' + esc(wb.name) + '">' + IA(wb) + "</i>" : '<i class="empty"></i>'; } h += "</div>"; }
    h += '<div class="of-window o4-w">' + ogauge("collapse", "☢", "Collapse", state.collapse, false,
      (holo ? "Holo-View · real: " : "") + LD.CITY_NAMES[stage] + " · ~" + LD.forecastQuarters(state) + "Q to breach",
      "Collapse " + state.collapse + "/100 · rises about +" + LD.collapseTickAmountPreview(state) + " a quarter · breach in ~" + LD.forecastQuarters(state) + " quarters. Crisis deals likely from 55. The mainland: " + LD.CITY_NAMES[stage] + (stage >= 2 ? " (unrest +" + (stage - 1) + " a quarter)" : "") + ".") + "</div>";
    h += '<div class="of-door o4-d">' + (door >= 3 && !quiet ? '<span class="of-voices" aria-hidden="true">“Open up!”</span>' : "") + ogauge("unrest", "✊", "Unrest", state.unrest, false, dn4,
      "Unrest " + state.unrest + "/100 · " + dn4 + ". Crisis deals likely from 48; crises cannot be paid off from " + m.crisisNoPayAt + "; the board removes you at " + LD.MAX_UNREST + ".") + "</div>";
    return h + "</div>";
  };


  /* Board Memo: a typed transcript slip and telegram forms (room-ui, 2026-12-02) */
  function memoStamp(label) {
    var t = String(label || "").replace(/^Hire\s+/, "").replace(/^Dr\.\s*/, "").toUpperCase();
    t = t.replace(/\s+(IT|THEM|THIS|THAT)$/, "");
    if (t.length > 14) t = t.split(/\s+/)[0];
    return t || "OK";
  }
  function memoStampKind(label, k) {
    var L = String(label || "").toLowerCase();
    if (/pass|decline|refuse|leave it|not now|send a gift|nothing happens|voicemail/.test(L)) return "pass";
    if (k === "c") return "pass";
    if (/buy|take it|borrow|settle|crush|sell|post it|attend|bury|give them|write the plan|sponsor|photo op|recognise/.test(L) || k === "a") return "buy";
    return "alt";
  }
  function memoCard(state) {
    var f = state.fy, m = f && f.memo && LD.memoById(f.memo.id);
    if (!m) return "";
    var mm = f.memo, thumb = "", fx = "";
    if (m.id === "distressed" && mm.asset) {
      var da = LD.assetById(mm.asset);
      if (da) { thumb = IA(da); fx = da.name + ": " + da.text; }
    }
    if (m.id === "oldfriend" && mm.card) {
      var dc0 = LD.cardDef(mm.card);
      if (dc0) { thumb = (dc0.t === "Curse" ? IA(dc0) : IA(dc0)); fx = "The favour: " + dc0.name + " · " + LD.cardText(mm.card, 0); }
    }
    if (!thumb) thumb = IA(m, "memo");
    var h = '<div class="call-sheet"><article class="call-slip">';
    var kEra = LD.eraOf ? LD.eraOf(state) : 1;
    h += "<header>" + (kEra === 2 ? "The desk phone rings" : kEra >= 3 ? "Your phone buzzes" : "The rotary phone rings") + " · Q" + state.turn + "</header>";
    h += '<div class="call-row">';
    h += '<div class="call-copy"><h2>' + esc(m.title) + "</h2><p>" + esc(m.body) + "</p>";
    if (fx) h += '<p class="call-fx">' + esc(fx) + "</p>";
    h += "</div>";
    h += '<div class="call-thumb" aria-hidden="true">' + thumb + "</div>";
    h += "</div>";
    if (m.id === "headhunter" && mm.offer) {
      h += '<ul class="call-offers">';
      mm.offer.forEach(function (fid, i) { var x = LD.fixerById(fid); if (!x) return;
        h += "<li><b>" + (i ? "Second" : "First") + ": " + esc(x.name) + "</b> — " + esc(x.t + ", " + x.role + " · $" + x.pay + "M a quarter. Cards: " + x.cards.map(function (c) { return LD.cardDef(c).name; }).join(", ")) + "</li>"; });
      h += "</ul>";
      if (f.fixers.length >= LD.DOOR.FIXER_CAP) h += '<p class="call-fx">Your roster is full (' + LD.DOOR.FIXER_CAP + "). Let someone go from the deck view first.</p>";
    }
    h += "</article>";
    h += LD.renderMemoButtons(state);
    return h + "</div>";
  }
  function memoButtons(state) {
    var m = LD.memoById(state.fy.memo.id);
    function form(id, label, sub, kind, ok) {
      return '<button type="button" class="call-tg tg-' + kind + ' fy-mchoice" id="fy-m-' + id + '"' + (ok ? "" : " disabled") + '><i class="tg-stamp">' + esc(memoStamp(label)) + "</i><small>" + esc(ok ? (sub || "") : "Not enough cash · " + (sub || "")) + "</small></button>";
    }
    var three = !!(m.c || (m.id === "headhunter" && state.fy.memo.offer));
    var h = '<div class="call-forms n-' + (three ? 3 : 2) + '">';
    if (m.id === "headhunter" && state.fy.memo.offer) {
      var off = state.fy.memo.offer, full = state.fy.fixers.length >= LD.DOOR.FIXER_CAP;
      off.forEach(function (fid, i) {
        var x = LD.fixerById(fid), lab = "Hire " + x.name.replace(/^Dr\. /, "").split(" ")[0];
        h += form(i ? "b" : "a", lab, x.cards.length + " cards · $" + x.pay + "M/Q", i ? "alt" : "buy", !full);
      });
      h += form("c", "Not now", "Let it go to voicemail", "pass", true);
      return h + "</div>";
    }
    ["a", "b", "c"].forEach(function (k) {
      if (!m[k]) return;
      var o = m[k], ok = LD.memoAffordable(state, k);
      h += form(k, o.label, o.text, memoStampKind(o.label, k), ok);
    });
    return h + "</div>";
  }
  LD.renderMemo = memoCard;
  LD.renderMemoButtons = memoButtons;

  /* Tap-to-explain sheets */
  LD.explainHtml = function (kind, state) {
    var h = "";
    if (kind === "liabilities") {
      h += '<div class="fy-head"><div class="dz-k">Curses</div><h2>What clogs your deck</h2></div><ul class="fy-list ex-list">';
      LD.CARDS.filter(function (c) { return c.t === "Curse"; }).forEach(function (l) { h += '<li class="liab"><span class="fy-ico" aria-hidden="true">' + IA(l) + "</span><div><b>" + esc(l.name) + "</b><span>" + esc(LD.curseText(l.id)) + "</span></div></li>"; });
      h += "</ul><p class=\"fy-note\">Curses come from audits, leaks, riders and calls. Shred them at a reward, or use Hush Money or Settle Quietly.</p>";
    } else if (kind === "ratings") {
      var cur = state && state.rating != null ? state.rating : null;
      h += '<div class="fy-head"><div class="dz-k">Credit ratings</div><h2>Every tier adds one rule</h2></div><ol class="ex-rules">';
      LD.RATINGS.forEach(function (r, i) { h += "<li" + (cur === i ? ' class="on"' : "") + "><b>" + esc(r.id) + '</b> <span>' + esc(r.text) + "</span> <em>×" + LD.ratingMultiplier(i).toFixed(1) + "</em></li>"; });
      h += '</ol><p class="fy-note">Rules stack: a tier keeps every rule above it. Exits pay ×(1 + 0.3 × tier) Dividends.</p>';
    } else if (kind === "bosses") {
      h += '<div class="fy-head"><div class="dz-k">Boss quarters</div><h2>Who can show up</h2></div><ul class="fy-list ex-list">';
      [["earnings", "shortseller"], ["strike", "crash"], ["reckoning", "heatdome", "seawall"]].forEach(function (grp, ai) {
        grp.forEach(function (id) { var b = LD.BOSSES[id], bo = LD.bossOpp && state && state.fy ? LD.oppById(LD.bossOpp(state, id)) : null, bo0 = !bo && LD.oppById ? LD.oppById({ earnings: "ashby_b", shortseller: "sorel_b", strike: "varga_b", bid: "crowe_b", crash: "ticker_b" }[id]) : null; bo = bo || bo0;
          h += '<li><span class="fy-ico" aria-hidden="true">' + IA(b, "boss", id) + "</span><div><b>" + esc(b.name) + "</b> <em>Act " + LD.ACTS[ai].roman + " · " + esc(LD.ACTS[ai].year) + "</em>" + (bo ? "<span>" + esc(bo.who + " · " + bo.role) + "</span>" : "") + "</div></li>"; });
      });
      h += '</ul><p class="fy-note">Each act draws one boss from its row. The timeline shows yours from the start.</p>';
    }
    return '<div class="fy-pfsheet ex-sheet">' + h + "</div>";
  };

  /* End screen: picks that carried the run */
  LD.renderCarried = function (state) {
    var list = LD.fyRunSummary ? LD.fyRunSummary(state).filter(function (x) { return x.score > 0; }).slice(0, 3) : [];
    if (!list.length) return "";
    return '<div class="end-carried"><b>Carried by</b>' + list.map(function (x) { return '<span class="ec ' + RCLS[x.r] + '"><i aria-hidden="true">' + IA(x) + "</i>" + esc(x.name) + "<small>" + esc(x.text) + "</small></span>"; }).join("") + "</div>";
  };

  function actChip(state) {
    var f = state.fy; if (!f) return "Quarter";
    var AE = LD.ACTS[actShown(state) - 1]; return "Act " + AE.roman + " · " + AE.year;
  }

  function nextBossQ(state) {
    var qs = LD.bossQuarters(state);
    for (var i = 0; i < qs.length; i++) if (qs[i] >= state.turn) return qs[i];
    return null;
  }

  function bossCard(state, q, mode) {
    var info = LD.bossInfo(state, q);
    if (!info) return "";
    var act = LD.ACTS[LD.actOf(q) - 1];
    var h = '<div class="fy-boss b-' + info.id + '"><div class="fy-boss-ico" aria-hidden="true">' + IA(info, "boss") + "</div>";
    var bopp = LD.bossOpp && !info.final ? LD.oppById(LD.bossOpp(state, info.id)) : null;
    h += '<div class="dz-k">' + (mode === "confirm" ? "Boss quarter · Q" + q : "Act " + act.roman + " · " + esc(act.name) + " (" + esc(act.year) + ") · boss at Q" + q) + ' · <button class="link-btn fy-whoboss fy-explain" data-explain="bosses">ⓘ All bosses</button></div>';
    h += "<h2>" + esc(info.name) + "</h2>";
    if (bopp) h += '<p class="fy-who">' + esc(bopp.who + " · " + bopp.role) + (state.fy && state.fy.strikeSwap && info.id === "strike" ? " · ★ a familiar face" : "") + "</p>";
    if (info.pre) h += '<p class="fy-pre">\u201c' + esc(info.pre) + "\u201d</p>";
    h += '<p class="fy-demand">' + esc(info.demand) + "</p>";
    h += '<div class="fy-outs"><div class="fy-out good"><b>Beat it</b><span>' + esc(info.beat) + ' · +10 ◈</span></div><div class="fy-out bad"><b>Miss it</b><span>' + esc(info.miss) + "</span></div></div>";
    if (mode === "confirm" && info.id === "strike") h += '<p class="fy-note">Unrest now ' + state.unrest + (state.unrest >= 40 ? " · the big hit applies" : " · under 40, the small hit applies") + ".</p>";
    if (mode === "confirm" && info.choice) h += '<p class="fy-note">Cash now ' + money(state.cash) + ". It resolves when you end the quarter.</p>";
    if (mode === "confirm" && info.id === "crash") h += '<p class="fy-note">Cash now ' + money(state.cash) + " · after the drop about " + money(state.cash - Math.round(state.cash * 0.3)) + (state.cash - Math.round(state.cash * 0.3) >= info.line ? " · you ride it out" : " · not enough to ride it out") + ".</p>";
    if (mode === "confirm" && info.id === "shortseller" && state.fy.hand.length) { var nw = null; state.fy.hand.forEach(function (hd) { var c0 = LD.assetById(hd.id); if (c0 && !c0.liability) nw = c0; }); if (nw) h += '<p class="fy-note">Your newest Asset: ' + IA(nw) + " " + esc(nw.name) + ".</p>"; }
    if (mode === "confirm" && info.final) h += '<p class="fy-note">' + esc(LD.readinessSummary(state).tally) + ". " + (LD.readinessSummary(state).canWin ? "Your bunker would hold." : "Your bunker would not hold.") + "</p>";
    return h + "</div>";
  }

  /* Executive dossier block: act, next boss, sealing rule. */
  function fyDossier(state) {
    var f = state.fy; if (!f) return "";
    var q = nextBossQ(state), info = q ? LD.bossInfo(state, q) : null;
    var AE = LD.ACTS[actShown(state) - 1];
    var h = '<div class="target fy-target"><span>⚑</span><b>Act ' + AE.roman + " · " + esc(AE.name) + " · " + esc(AE.year) + "</b> · Q" + state.turn + " of " + f.rules.finalQ;
    if (info) h += '<button class="fy-bosslink" data-boss-q="' + q + '">' + IA(info, "boss") + " " + esc(info.name) + " · Q" + q + " ▸</button>";
    return h + "</div>";
  }

  /* ---------- Drop 1: the door fight, the reward, the deck (pure string builders) ---------- */
  var TYPE_CLS = { Shared: "t-shared", Silent: "t-silent", Lobbyist: "t-lob", Lawyer: "t-law", PR: "t-pr", Fellow: "t-fel", Curse: "t-curse", Room: "t-room", Private: "t-priv" };
  var METER_ICO = { cash: "$", unrest: "✊", collapse: "☢", heat: "🔥" };
  var METER_NAME = { cash: "Cash", unrest: "Unrest", collapse: "Collapse", heat: "Heat" };
  var CARD_ART = {};
  ["talking","nocomment","externalize","codb","synergy","golden","presence","backup","cutcorners","privsec","carveout","campaign",
   "zoning","stall","whisper","fasttrack","revolving","darkmoney","objection","buryit","billable","nda","discovery","injunction",
   "settle","countersue","astro","oped","spin","tnp","photoop","crisiscomms","study","funded","unsettled","longterm",
   "c_class","c_subpoena","c_whistle","c_leak","c_crack","c_stranded",
   "glance","pause","smirk","watch","chair","handshake","envelope","played","stoop","chainmail","deepfake","dossier","poll","ratio","frontpage",
   "perpwalk","lunch","mortgage","marker","margincall","consent","arbitration","layoff","eviction","gig","boardseat","bothstages","turnwitness","littleleague","botswarm","tab","sunday","grandmas","godparent",
   "favorbank","kompromat","callin","dirtylaundry","coffee","consultancy","speakersfee","wellfunded","leakedmemo","shiny","newscycle","lookdown",
   "rehearsed","pressroom","precedent","handoff","reroute","scapegoat","reroll","flowers","bridge","emergency","wedge","veil","shortfloor","circuitbreaker","pastdue","deedoftrust","c_rate","rexgreenmail","poisonpill","ninetypages","footnote47","theregister","seawallbond","holdtheline","authorityoffer","compliancemodel"].forEach(function (k) { CARD_ART[k] = "assets/cardart/card-" + k + ".webp"; });
  /* Boss trophies borrow a painting until their own are made (the plan's reuse precedent, e.g. card-ht-greenmail). */
  var CARD_ART_ALIAS = { cleanbooks: "buryit", bondpile: "margincall", picketline: "chair", walkout: "astro" };
  Object.keys(CARD_ART_ALIAS).forEach(function (k) { CARD_ART[k] = "assets/cardart/card-" + CARD_ART_ALIAS[k] + ".webp"; });
  LD.CARD_ART_ALIAS = CARD_ART_ALIAS;
  LD.CARD_ART = CARD_ART;
  /* MG-15: which grade paintings exist. "23" means card-<id>-s2.webp and -s3.webp are present.
     cardArt() returns the highest existing tier at or below the grade, then the base art, else null. */
  var CARD_ART_TIERS = {
    talking: "23", nocomment: "23", objection: "23", buryit: "23",
    carveout: "23", campaign: "23", oped: "23", astro: "23",
    study: "23", unsettled: "23", discovery: "23", billable: "23",
    stall: "23", externalize: "23", codb: "23", synergy: "23",
    golden: "23", layoff: "23", tab: "23", glance: "23",
    pause: "23", watch: "23", nda: "23", funded: "23",
    favorbank: "23", kompromat: "23", callin: "23", dirtylaundry: "23",
    coffee: "23", consultancy: "23", speakersfee: "23", wellfunded: "23",
    leakedmemo: "23", shiny: "23", newscycle: "23", lookdown: "23",
    rehearsed: "23", pressroom: "23", precedent: "23", handoff: "23",
    reroute: "23", scapegoat: "23", reroll: "23", flowers: "23",
    bridge: "23", emergency: "23", wedge: "23", veil: "23",
    presence: "23", zoning: "23", whisper: "23",
    fasttrack: "23", settle: "23", tnp: "23", photoop: "23",
    smirk: "23", chair: "23", handshake: "23", envelope: "23",
    dossier: "23", sunday: "23", godparent: "23", spin: "23",
    poll: "23", lunch: "23", revolving: "23", darkmoney: "23",
    countersue: "23", crisiscomms: "23", longterm: "23", played: "23",
    margincall: "23", boardseat: "23", turnwitness: "23", grandmas: "23",
    injunction: "23"
  };
  LD.CARD_ART_TIERS = CARD_ART_TIERS;
  LD.cardArt = function (id, gr) {
    var base = CARD_ART[id] || null, t = CARD_ART_TIERS[id] || "";
    gr = Math.min(3, gr | 0);
    if (gr >= 3 && t.indexOf("3") !== -1) return "assets/cardart/card-" + id + "-s3.webp";
    if (gr >= 2 && t.indexOf("2") !== -1) return "assets/cardart/card-" + id + "-s2.webp";
    return base;
  };
  var RAR_NAME = { S: "Starter", C: "Common", U: "Uncommon", R: "Rare", M: "Fixture", X: "Curse" };
  function cardFace(id, up, opts) {
    opts = opts || {};
    var gr = Math.min(3, opts.gr | 0), o = LD.cardValues(id, up, gr), d = LD.cardDef(id); if (!o || !d) return "";
    var tag = opts.tag || "button";
    var rr = String(d.r || "C").toLowerCase();
    var pres = LD.cardPressure ? LD.cardPressure(id) : null, tg = d.tags || {};
    var cls = "dc " + (TYPE_CLS[d.t] || "t-shared") + " r-" + rr + (up ? " up" : "") + (pres ? " pr-" + pres : "") + (/^silent:/.test(tg.voice || "") ? " is-silent" : "") + (gr > 1 ? " g" + gr : "") + (o.ret ? " is-ret" : "") + (o.bribe ? " is-bribe" : "") + (opts.cls ? " " + opts.cls : "") + (opts.why ? " no" : "");
    var attrs = (opts.attrs || "") + (tag === "button" ? ' type="button"' : "") + (opts.why && tag === "button" ? ' aria-disabled="true"' : "");
    var cost = o.unplay ? "—" : (o.cash ? "$" + o.cash + "M" + (opts.cost ? "+" + opts.cost + "◆" : "") : (opts.cost != null ? opts.cost : o.cost || 0) + "◆");
    var stats = "";
    /* MG-14 P4: in a fight with rule tags the number that lands is shown, the face value struck through (15→8), green up / grey down. */
    var rzN = function (v, v0) { return v0 != null && v0 !== v ? "<s>" + v0 + "</s>" + v : v; }, rzC = function (v, v0) { return v0 != null && v0 !== v ? (v > v0 ? " rz-up" : " rz-dn") : ""; };
    var pv = opts.p != null ? opts.p : o.p, dv = opts.d != null ? opts.d : o.d;
    if (opts.p || o.p || opts.p0) stats += '<i class="dc-p' + (o.gup === "p" ? " gup" : "") + rzC(pv, opts.p0) + '" title="Pressure"><small>P</small>' + rzN(pv, opts.p0) + "</i>";
    if (opts.d || o.d || opts.d0) stats += '<i class="dc-d' + (o.gup === "d" ? " gup" : "") + rzC(dv, opts.d0) + '" title="Deniability"><small>D</small>' + rzN(dv, opts.d0) + "</i>";
    var label = (d.name + (up ? "+" : "")) + (gr > 1 ? " ★" + gr : "") + ". " + cost + ". " + LD.cardText(id, up, gr) + (opts.rz ? " " + opts.rz.aria : "") + (opts.why ? " " + opts.why : "");
    var art = LD.cardArt(id, gr);
    return "<" + tag + ' class="' + cls + '"' + attrs + ' aria-label="' + esc(label) + '">' +
      '<span class="dc-cost' + (o.cash ? " cash" : "") + '"><em>' + esc(cost) + "</em></span>" +
      '<b class="dc-name">' + esc(d.name) + (up ? "<sup>+</sup>" : "") + "</b>" +
      '<span class="dc-art"' + (art ? ' style="background-image:url(' + art + ')"' : "") + '><span class="dc-ico" aria-hidden="true">' + (d.t === "Curse" ? IA(d) : d.icon) + "</span>" +
      (stats ? '<span class="dc-stats">' + stats + "</span>" : "") + (gr > 1 ? '<span class="dc-gr" aria-hidden="true">' + "★★★".slice(0, gr) + '<i>' + "☆☆☆".slice(0, 3 - gr) + "</i></span>" : "") + (o.ret ? '<span class="dc-ret" title="Retain">Keep</span>' : "") + (o.bribe ? '<span class="dc-bribe" title="Bribe">$</span>' : "") + "</span>" +
      '<span class="dc-type">' + (pres && d.t !== "Curse" ? '<i class="dc-pres">' + esc(LD.PRESSURE_LABEL[pres]) + "</i> " : "") + esc(d.t === "Curse" ? "Curse" : d.t) + (d.r && d.r !== "X" ? '<span class="dc-rar"> · ' + (RAR_NAME[d.r] || "") + "</span>" : "") + "</span>" +
      '<span class="dc-txt">' + esc(LD.cardText(id, up, gr)) + "</span>" +
      (opts.why ? '<span class="dc-why">' + esc(opts.why) + "</span>" : opts.rz ? '<span class="dc-why dc-rz ' + opts.rz.cls + '">' + esc(opts.rz.t) + "</span>" : "") +
      "</" + tag + ">";
  }
  LD.cardFace = cardFace;

  /* ---------- Card face top row (MG-31): the name sits beside the cost diamond ----------
     CSS (the "Card face top row" block in style.css) lays the row out; this step only measures what CSS can't know:
     how far right the diamond (and a wide cash cost like "$2M+1◆") reaches, and how low it hangs. It sets --dc-nl
     (name left offset) and --dc-row (row height = the diamond's lower point) on the card, then shrinks the name from
     its base size (--dc-nbase) until it fits: two lines where it can, three tight lines, never under FLOOR px unless
     a single word is wider than the space left (then down to HARD). Runs on render (MutationObserver, before paint),
     when the card resizes, and when fonts finish loading. Layout reads only (offset sizes, scrollWidth/Height), no animation. */
  var NM_FLOOR = 9, NM_HARD = 6, NM_STEP = 0.25, nmCache = {};
  /* [squeeze, long words may break] in the order they are tried: whole words first, then a slight condense, then word breaks, then a stronger condense */
  var NM_TIERS = [[1, false], [0.9, false], [0.9, true], [0.8, true]];
  /* where a long word may break (soft hyphens), used only when a name will not fit at the floor size with whole words */
  var NM_SHY = ("Ar|bi|tra|tion Astro|turf Bill|able Busi|ness Cam|paign Check|ing Com|mis|sion Com|ment Con|sent Con|sult|ing Con|trac|tors Con|tri|bu|tion Cor|ners Cor|po|rate Counter|sue " +
    "Deep|fake Dis|clo|sure Dis|cov|ery Dos|sier Emer|gen|cy En|ve|lope Evic|tion Exec|u|tive Ex|ter|nal|ize Flow|ers Gen|er|a|tor God|par|ent Grand|moth|ers Guid|ance Hand|off Hand|shake " +
    "In|dus|try In|junc|tion In|vi|ta|tion Kom|pro|mat Laun|dry Leav|ing Mort|gage Ob|jec|tion Opin|ion Out|look Pre|cise Prec|e|dent Pres|ence Pri|vate Qui|et|ly Re|clas|si|fy Re|hearsed " +
    "Re|route Re|struc|tur|ing Re|tain|er Re|volv|ing Scape|goat Sci|ence Se|cu|ri|ty Ses|sion Slid|ing Some|thing Spon|sor Speak|er's Strand|ed Strike|break|er Study|ing Sub|poe|na Sub|sid|i|ary " +
    "Talk|ing Un|set|tled Vari|ance Walk|out Whis|per Whis|tle|blow|er Wit|ness").split(" ").reduce(function (m, w) { m[w.replace(/\|/g, "")] = w.replace(/\|/g, "\u00ad"); return m; }, {});
  function nmHyphenate(t) { return t.replace(/[A-Za-z']+/g, function (w) { return NM_SHY[w] || w; }); }
  function diamondExtent(card, cost) {
    var cs = getComputedStyle(cost), t = cs.transform, w = cost.offsetWidth, h = cost.offsetHeight, ox = cost.offsetLeft, oy = cost.offsetTop;
    var a = 1, b = 0, c = 0, d = 1, e = 0, f = 0;
    if (t && t !== "none") { var v = t.match(/-?[\d.]+(?:e-?\d+)?/g); if (v && v.length === 6) { a = +v[0]; b = +v[1]; c = +v[2]; d = +v[3]; e = +v[4]; f = +v[5]; } }
    /* getComputedStyle().transform is relative to transform-origin, so apply the origin explicitly */
    var to = cs.transformOrigin.split(" "), tx = parseFloat(to[0]) || 0, ty = parseFloat(to[1]) || 0;
    var map = function (px, py) { var dx = px - tx, dy = py - ty; return [a * dx + c * dy + e + tx + ox, b * dx + d * dy + f + ty + oy]; };
    var xs = [0, w, w, 0], ys = [0, 0, h, h], R = -1e9, B = -1e9, i, q;
    for (i = 0; i < 4; i++) { q = map(xs[i], ys[i]); if (q[0] > R) R = q[0]; if (q[1] > B) B = q[1]; }
    var s = Math.sqrt(a * a + b * b), em = cost.firstElementChild;
    if (em) { var tr = map(w / 2, h / 2)[0] + em.offsetWidth * s / 2; if (tr > R) R = tr; }
    return { right: R + 2 * s, bottom: B + 2 * s };   /* + the 2px ink ring */
  }
  function fitCardName(card) {
    var nm = card.querySelector(".dc-name"), cost = card.querySelector(".dc-cost");
    if (!nm || !card.offsetWidth) return;
    var st = card.style, tn = nm.firstChild && nm.firstChild.nodeType === 3 ? nm.firstChild : null, text;
    if (tn) { if (card._nmOrig === undefined) card._nmOrig = tn.nodeValue; else tn.nodeValue = card._nmOrig; }
    text = nm.textContent;
    ["--dc-nfs", "--dc-nl", "--dc-nr", "--dc-row", "--dc-sx"].forEach(function (v) { st.removeProperty(v); });
    var base = parseFloat(getComputedStyle(nm).fontSize) || 12, nlV, row;
    /* the room the diamond takes (nlV) and the row height it needs; no diamond (hidden in the narrow Card File strip): a plain two-line row */
    if (cost && cost.offsetWidth) {
      var ex = diamondExtent(card, cost);
      nlV = Math.max(4, Math.ceil(ex.right + 3 - nm.offsetLeft));
      /* The row reaches the diamond's lower point and is never shorter than the lines the name needs: three tight lines at the floor size in the fight hand
         (where the art is the point), two lines elsewhere, where the diamond's tip may dip a few px into the corner of the art, as it always has. */
      var inHand = card.parentElement && card.parentElement.classList.contains("sd-fhand");
      row = Math.max(inHand ? Math.ceil(NM_FLOOR * 3.12 + 4) : Math.ceil(base * 2.08 + 4), Math.ceil(ex.bottom + 1 - nm.offsetTop - (inHand ? 0 : 6)));
    } else { nlV = 6; row = Math.ceil(base * 2.08 + 4); }
    /* the right-hand space: the default, or in a fanned hand the strip the next card covers (+ a little for the tilt) */
    var nrV = parseFloat(getComputedStyle(nm).borderRightWidth) || 6;
    var nx = card.parentElement && card.parentElement.classList.contains("sd-fhand") ? card.nextElementSibling : null;
    if (nx && nx.classList.contains("dc")) nrV = Math.max(4, Math.ceil(card.offsetLeft + card.offsetWidth - nx.offsetLeft + 1));
    st.setProperty("--dc-row", row + "px");
    var wide = nm.offsetWidth;   /* layout width of the band at sx = 1 */
    /* one candidate = size, horizontal squeeze (sx < 1 condenses the letters), whether long words may break */
    var apply = function (fs, sx, hy) {
      if (tn) tn.nodeValue = hy ? nmHyphenate(card._nmOrig) : card._nmOrig;
      st.setProperty("--dc-sx", sx); st.setProperty("--dc-nl", nlV / sx + "px"); st.setProperty("--dc-nr", nrV / sx + "px"); st.setProperty("--dc-nfs", fs + "px");
    };
    var fits = function () { return nm.scrollHeight <= nm.clientHeight + 0.5 && nm.scrollWidth <= nm.clientWidth + 0.5; };
    var key = text + "|" + Math.round(wide * 4) + "|" + nlV + "|" + nrV + "|" + row + "|" + base, hit = nmCache[key];
    if (hit === undefined) {
      var floor = Math.min(NM_FLOOR, base), t, fs, ok = false;
      /* the first tier that fits at some size >= floor wins; the largest such size */
      for (t = 0; t < NM_TIERS.length && !ok; t++)
        for (fs = base; fs >= floor - 1e-6 && !ok; fs -= NM_STEP) { apply(fs, NM_TIERS[t][0], NM_TIERS[t][1]); ok = fits(); if (ok) hit = { fs: fs, sx: NM_TIERS[t][0], hy: NM_TIERS[t][1] }; }
      if (!ok) {   /* nothing fits at the floor: keep shrinking with the strongest squeeze and word breaks, down to NM_HARD */
        var last = NM_TIERS[NM_TIERS.length - 1];
        for (fs = floor - NM_STEP; fs >= NM_HARD - 1e-6 && !ok; fs -= NM_STEP) { apply(fs, last[0], last[1]); ok = fits(); if (ok) hit = { fs: fs, sx: last[0], hy: last[1] }; }
        if (!ok) hit = { fs: NM_HARD, sx: last[0], hy: last[1] };
      }
      nmCache[key] = hit;
    }
    apply(hit.fs, hit.sx, hit.hy);
    if (hit.fs === base) st.removeProperty("--dc-nfs");
    if (hit.sx === 1) st.removeProperty("--dc-sx");
    card._nmSig = card.offsetWidth + "|" + text;
    if (nmRO) nmRO.observe(card);
    card._nmFs = hit.fs; card._nmSx = hit.sx;
  }
  function fitCardNames(root) {
    if (typeof document === "undefined") return;
    var cards = (root || document).querySelectorAll ? (root || document).querySelectorAll(".dc:not(.chip)") : [], i;
    if (root && root.matches && root.matches(".dc:not(.chip)")) fitCardName(root);
    for (i = 0; i < cards.length; i++) fitCardName(cards[i]);
  }
  LD.fitCardNames = fitCardNames;
  var nmRO = null, nmQueued = false;
  function nmRefit() {
    if (nmQueued) return; nmQueued = true;
    requestAnimationFrame(function () {
      nmQueued = false;
      var cards = document.querySelectorAll(".dc:not(.chip)"), i, c;
      for (i = 0; i < cards.length; i++) { c = cards[i]; if (c.offsetWidth && c._nmSig !== c.offsetWidth + "|" + (c.querySelector(".dc-name") || {}).textContent) fitCardName(c); }
    });
  }
  function nmInit() {
    if (typeof MutationObserver === "undefined" || !document.body) return;
    if (typeof ResizeObserver !== "undefined") nmRO = new ResizeObserver(nmRefit);
    new MutationObserver(function (muts) {
      var i, j, n, nodes;
      for (i = 0; i < muts.length; i++) {
        nodes = muts[i].addedNodes;
        for (j = 0; j < nodes.length; j++) { n = nodes[j]; if (n.nodeType === 1) fitCardNames(n); }
      }
    }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", function () { nmCache = {}; nmRefit(); });
    window.addEventListener("orientationchange", function () { nmCache = {}; nmRefit(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { nmCache = {}; fitCardNames(document); });
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { nmCache = {}; nmRefit(); });
    fitCardNames(document);
  }
  if (typeof document !== "undefined") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", nmInit); else nmInit(); }

  /* ---------- Fight scenes: one shared stage, a room and a face per faction ---------- */
  var FACTIONS = {
    regulator: { who: "Agnes Hale", role: "Federal Regulator", art: "hale", room: "regulator", place: "Her hearing room" },
    rival: { who: "Victor Crowe", role: "Gannet Freight Exchange", art: "crowe", room: "exchange", place: "Gannet Freight Exchange, top floor" },
    bid: { who: "Victor Crowe", role: "Hostile takeover", art: "crowe", room: "exchange", place: "Gannet Freight Exchange, top floor" },
    protest: { who: "Rosa Lind", role: "The People", art: "rosa", room: "protest", place: "Your lobby glass" },
    journalist: { who: "Dev Okafor", role: "The Ledger", art: "okafor", room: "journalist", place: "The Ledger's front steps" },
    hearing: { who: "Sen. Walt Brennan", role: "Senate Committee", art: "brennan", room: "senate", place: "The Senate chamber" },
    earnings: { who: "Gail Ashby", role: "Lead Analyst", art: "ashby", room: "earnings", place: "The broadcast studio" },
    shortseller: { who: "Lena Sorel", role: "Nightjar Capital", art: "sorel", room: "garage", place: "Garage, level B3" },
    strike: { who: "Tomas Varga", role: "United Workers", art: "varga", room: "union", place: "The union hall" },
    crash: { who: "The Ticker", role: "The Market", art: "ticker", room: "crash", place: "The trading floor" },
    keene: { who: "Cora Keene", role: "Hills Mortgage & Fire", art: "keene", room: "keene", place: "Her glass floor" },
    lang: { who: "Rex Lang", role: "Lang & Site", art: "rex", room: "lang", place: "A rented war room" }
  };
  var ART_AR = { nightdesk: 0.424, vale: 0.537, ward: 0.441, iris: 0.423, rao: 0.482, solis: 0.482, ashby: 0.575, brennan: 0.69, crowe: 0.571, hale: 0.667, okafor: 0.485, dunn: 0.526, moretti: 0.522, june: 0.575, mickey: 0.534, odell: 0.583, delacroix: 0.521, harrow: 0.52, gray: 0.52, rosa: 0.63, sorel: 0.71, ticker: 0.606, keene: 0.606, rex: 0.606, varga: 0.854, loomis: 0.854, ike: 0.854,
    "back-cassius": 0.817, "back-imani": 0.778, "back-julian": 0.817, "back-mara": 0.778, "back-reid": 0.778, "back-soren": 0.817,
    };
  var POSES = ["idle", "attack", "hit", "block", "defeated"];
  LD.FACTIONS = FACTIONS;
  LD.factionFor = function (enc) { return FACTIONS[enc] || FACTIONS.regulator; };
  function execArt(id) { return ART_AR["back-" + id] ? id : "mara"; }
  /* The face at the door: the act cast (eras.js) or the old faction table for saves from before the eras. */
  LD.fightFace = function (fg) {
    var O = fg && fg.opp && LD.oppById ? LD.oppById(fg.opp) : null;
    if (O) return { who: O.who, short: O.short, role: O.role, art: O.art, room: O.room, place: O.place, ar: O.ar, paid: !!O.paid, opp: O };
    var F = LD.factionFor(fg ? fg.enc : "regulator");
    return { who: F.who, short: F.who.split(" ").slice(-1)[0], role: F.role, art: F.art, room: F.room, place: F.place, ar: ART_AR[F.art], paid: false, opp: null };
  };
  function homeRoom(fg) { var a = LD.actOf ? LD.actOf(Math.min(12, fg.q || 1)) : 3; return a < 3 ? "home-" + a : "home"; }
  /* What they say right now (speech bubble). */
  function bubbleText(state, fg, ui) {
    if (ui.say && ui.say.t) return ui.say;
    if (fg.done) return { t: LD.oppLine(fg, "end"), k: "end" };
    if (fg.round === 1 && !fg.played) return { t: LD.oppLine(fg, "open"), k: "open" };
    var I = fg.intent && LD.INTENTS[fg.intent.k];
    return { t: LD.moveSay ? LD.moveSay(fg, fg.intent.k) : I && I.say ? I.say : "", k: "move" };
  }
  /* Opponent art drawn head to toe (the rest are framed to the old 3/4 crop and stand a little lower, fading at the knee). */
  var FULL_BODY = { benny: 1, dana: 1, gil: 1, grace: 1, honoria: 1, pip: 1, pops: 1, theo: 1, loomis: 1, ike: 1 };
  /* Phase 4: the boss props stand beside them in their own fight (the Commandeer's harbour map, Vale's drier model). */
  var PROPS = { nightdesk: { src: "prop-commander-map", box: [172, 694, 184, 145], rot: -5 }, vale: { src: "prop-vale-model", box: [492, 696, 150, 129], rot: 0 } };
  var VENUE_PILL = { home: "At your desk", lobby: "At the glass" };
  /* The fight happens in the scene: a visitor stands in your own office (the live 40s room, borrowed by office.js),
     or you have gone out to their room and stand there full-body. Cards fly into it; the hand stays docked below. */
  function sceneHtml(state, fg, ui) {
    var F = LD.fightFace(fg), venue = LD.fightVenue(fg);
    var room = venue === "home" ? homeRoom(fg) : F.room;
    var stage = LD.cityStage ? LD.cityStage(state) : 0;
    var how = fg.done ? fg.done.how || (fg.done.win ? "crushed" : fg.done.settled ? "paid" : "walked") : null;
    var out = fg.done ? fg.done.out : null;
    var base = !fg.done ? "idle" : out === "martyred" || how === "walked" ? "attack" : out === "bought" || out === "converted" || out === "deal" || how === "paid" ? (F.paid ? "paid" : "idle") : "defeated";
    var ex = execArt(state.executiveId), era = Math.max(1, Math.min(3, LD.eraOf ? LD.eraOf(state) : 3));
    var office = venue === "home" || ui.entering, o4 = !!(LD.O4 && LD.O4_ATLAS);
    var h = '<div class="df-stage sc fb-stage v-' + venue + " room-" + room + (office && o4 ? " fb-office" : " fb-away") + (ui.entering ? " fb-entering" : "") + (ui.enter ? " enter" : "") + '" data-room="' + room + '" data-venue="' + venue + '" data-city="' + stage + '">';
    if (office && o4) h += '<div class="fb-room of-room o4" aria-hidden="true"><div class="o4-slot"></div></div>';
    else h += '<div class="sc-room" aria-hidden="true" style="background-image:url(assets/fight/room-' + room + '.webp)"></div><div class="sc-haze" aria-hidden="true"></div>';
    if (ui.entering) return h;
    h += '<div class="sc-opp ' + (FULL_BODY[F.art] ? "full" : "crop") + '" id="sc-opp" data-base="' + base + '" data-pose="' + base + '" style="--ar:' + (F.ar || ART_AR[F.art] || 0.6) + '" aria-hidden="true">';
    POSES.concat(F.paid ? ["paid"] : []).forEach(function (p) { h += '<img class="p-' + p + '" src="assets/fight/opp-' + F.art + "-" + p + '.webp" alt="" draggable="false">'; });
    h += "</div>";
    if (office && o4) h += '<div class="sc-you fb-you-anchor" id="sc-you" aria-hidden="true"></div>';
    else {
      var fig = o4 && LD.O4.figureHtml ? LD.O4.figureHtml(ex, era, fg.done && !fg.done.win && !fg.done.settled ? "panic" : "idle", 100, true) : "";
      h += '<div class="sc-you fb-exec' + (fig ? "" : " fb-back") + '" id="sc-you" style="--ar:' + ART_AR["back-" + ex] + '" aria-hidden="true">' + (fig || '<img src="assets/fight/back-' + ex + '.webp" alt="" draggable="false">') + "</div>";
    }
    var bt = F.opp && !(ui.cap && ui.cap.t && !fg.done) ? bubbleText(state, fg, ui) : null;
    if (bt && bt.t) h += '<div class="sc-bubble k-' + bt.k + '" id="sc-bubble" role="status" aria-live="polite"><b>' + esc(F.who) + "</b>" + esc(bt.t) + "</div>";
    if (fg.cb && !fg.done && fg.round === 1 && !fg.played && !ui.cbHide) {
      var cb = fg.cb, img = cb.art ? "assets/fight/" + cb.art + ".webp" : "";
      h += '<div class="sc-cb' + (cb.inset ? " is-witness" : "") + '" id="sc-cb" role="note"><div class="sc-cb-k">★ A FAMILIAR FACE ★</div>' +
        (img ? '<img src="' + img + '" alt="" draggable="false">' : "") + '<div class="sc-cb-t"><b>' + esc(cb.who) + '</b><q>' + esc(cb.line) + "</q><em>" + esc(cb.effect) + '</em></div><button class="sc-cb-ok" id="sc-cb-ok">Face them ▸</button></div>';
    }
    if (!fg.done && !fg.played && (fg.round | 0) <= 1 && !(ui.cap && ui.cap.t) && !(fg.cb && !ui.cbHide)) { var opener = LD.fightOpener(state, fg); if (opener) h += '<div class="sc-cap sc-why e' + era + '" id="sc-why" role="note"><span>' + esc(opener) + "</span></div>"; }
    if (ui.cap && ui.cap.t && !fg.done) h += '<div class="sc-cap e' + ui.cap.era + (ui.cap.w4 ? " w4" : "") + '" id="sc-cap" role="note"><span>' + esc(ui.cap.t) + "</span></div>";
    /* the away telemetry plaque (at home the office's own painted meters read out) */
    h += '<div class="df-meters fb-plaque" aria-label="Cash $' + state.cash + "M, unrest " + state.unrest + ", collapse " + state.collapse + '">' +
      '<span data-tip="Cash $' + state.cash + 'M. Settling costs $' + LD.DOOR.SETTLE + 'M per Scrutiny left; some cards cost cash."><small>Cash</small><b>$' + state.cash + "M</b></span>" +
      '<span data-tip="Unrest ' + state.unrest + '/100. Grievance hits that get through raise it."><small>Unrest</small><b>' + state.unrest + "</b></span>" +
      '<span data-tip="Collapse ' + state.collapse + '/100. Hits aimed at collapse land at half strength."><small>Collapse</small><b>' + state.collapse + "</b></span></div>";
    return h;
  }
  /* ---------- Fight opener: the narrator line that used to sit on the intro card. Shown in the fight as the
     yellow caption until your first play (the opponent's own opening words stay in their speech bubble). ---------- */
  var FI_LINES = {
    home: ["The door swings open. {s} doesn't knock twice.", "Nothing on the calendar. {s} walks in anyway.", "No invite, no ping. {s} is already in the room."],
    lobby: ["Down in the lobby, the crowd is pressed to the glass.", "The lobby glass is rattling. Somebody brought a camera.", "The lobby glass is shaking, and it's streaming live."],
    away: ["Out the back stairs, collar up. Next stop: {p}.", "Out the service exit before the press sees. {p}.", "Out the back, phone face-down. {p}."]
  };
  LD.fightIntroKey = function (state) { var fg = state && state.fy && state.fy.fight; return fg ? (fg.q || 0) + ":" + (fg.enc || "") + ":" + (fg.opp || "") : ""; };
  LD.fightOpener = function (state, fg, atVenue) {
    fg = fg || (state && state.fy && state.fy.fight); if (!fg) return "";
    var F = LD.fightFace(fg), venue = atVenue || LD.fightVenue(fg), era = Math.max(1, Math.min(3, LD.eraOf ? LD.eraOf(state) : 3));
    return (F.opp && F.opp.why && LD.missionText ? LD.missionText(F.opp.why, fg) : F.opp && F.opp.why) || (FI_LINES[venue] || FI_LINES.home)[era - 1].replace("{s}", F.short || F.who).replace("{p}", F.place || "their turf");
  };
  /* ---------- Office strip entrance (hub): the visitor walks in to the desk, or you leave by the back door
     and a car / plane pulls away in the window. Pure DOM sprites over the existing strip; CSS does the motion. ---------- */
  var OFX_FAR = { senate: 1, crash: 1, keys: 1 };
  var OFX_VEH = { car: [1, 2, 3].map(function (e) { return '<img src="assets/office/veh-car-e' + e + '.webp" alt="" draggable="false">'; }),
    air: [1, 2, 3].map(function (e) { return '<img src="assets/office/veh-air-e' + e + '.webp" alt="" draggable="false">'; }) };
  /* full-body door poses (the fight art is framed to the old 3/4 crop for some opponents) */
  /* Milestone B: full-body door art per opponent (opp-<id>-door.webp). Held until the restyled opponents ship; empty = door scene uses the idle art. */
  var OPP_DOOR = {}; /* Milestone B list: "ashby benny brennan crowe dana delacroix dunn gil grace gray hale harrow honoria june mickey mina moretti odell okafor pip pops rosa sorel theo ticker varga" */
  LD.officeEntrance = function (state) {
    var fg = state && state.fy && state.fy.fight; if (!fg) return null;
    var F = LD.fightFace(fg), venue = LD.fightVenue(fg), era = Math.max(1, Math.min(3, LD.eraOf ? LD.eraOf(state) : 3));
    var away = venue === "away", air = away && !!OFX_FAR[F.room];
    return { away: away, air: air, era: era, who: F.who, place: F.place || "", opp: "assets/fight/opp-" + F.art + (OPP_DOOR[F.art] ? "-door" : "-idle") + ".webp", ar: F.ar || ART_AR[F.art] || 0.6,
      veh: away ? OFX_VEH[air ? "air" : "car"][era - 1] : "", back: "assets/fight/back-" + execArt(state.executiveId) + ".webp" };
  };
  /* The Gallery: a 7-notch crowd meter between you and them. */
  function galHtml(fg) {
    var g = Math.max(-3, Math.min(3, fg.gal | 0)), h = '<div class="df-gal g' + (g > 0 ? "p" : g < 0 ? "n" : "0") + '" role="meter" aria-label="Gallery ' + (g > 0 ? "+" : "") + g + '" aria-valuemin="-3" aria-valuemax="3" aria-valuenow="' + g + '"><small>Them</small><span class="dg-row">';
    for (var i = -3; i <= 3; i++) h += '<i class="' + (i === 0 ? "mid " : "") + (i === g ? "on" : (i < 0 && g <= i) || (i > 0 && g >= i) ? "lit" : "") + '"></i>';
    return h + '</span><small>You</small><b>' + (g >= 2 ? "The room is with you" : g <= -2 ? "The room is with them" : g > 0 ? "Gallery leans your way" : g < 0 ? "Gallery leans their way" : "Gallery: undecided") + "</b></div>";
  }
  LD.galHtml = galHtml;
  function levHtml(fg) {
    if (!fg || (!(fg.lev | 0) && !fg.hasLev)) return "";
    var n = fg.lev | 0;
    return '<div class="df-lev" role="meter" aria-label="Leverage ' + n + ' of 6" aria-valuemin="0" aria-valuemax="6" aria-valuenow="' + n + '"><small>Lev</small><b>' + n + "</b><i>/6</i></div>";
  }
  function stHtml(fg) {
    if (!fg) return "";
    var bits = [];
    if ((fg.cmp | 0) > 0) bits.push('<span class="df-st-c cmp">Compromised ' + fg.cmp + "</span>");
    if ((fg.dis | 0) > 0) bits.push('<span class="df-st-c dis">Distracted ' + fg.dis + "</span>");
    if (fg.flags && fg.flags.redir) bits.push('<span class="df-st-c redir">Redirected</span>');
    if (fg.flags && fg.flags.icut) bits.push('<span class="df-st-c icut">Intents −' + Math.round(fg.flags.icut * 100) + "%</span>");
    if (!bits.length) return "";
    return '<div class="df-st">' + bits.join("") + "</div>";
  }
  /* ---------- MG-14 P4: rule-tag badges (tap for one line), the hand card note ---------- */
  function rzNote(ci) {
    if (!ci || ci.p0 == null) return null;
    var bits = [], dn = false, upx = false;
    if (ci.pm === 0 || ci.dm === 0) { bits.push("Immune ×0"); dn = true; }
    else {
      if ((ci.pm && ci.pm < 1 && ci.p0) || (ci.dm && ci.dm < 1 && ci.d0)) { bits.push("Resisted ×½"); dn = true; }
      if ((ci.pm > 1 && ci.p0) || (ci.dm > 1 && ci.d0)) { bits.push("Weak ×1.5"); upx = true; }
    }
    if (ci.tsk) { bits.push("Thick Skin −" + ci.tsk); dn = true; }
    if (!bits.length) return null;
    var aria = (ci.p0 !== ci.p ? "Pressure " + ci.p0 + " becomes " + ci.p + ". " : "") + (ci.d0 !== ci.d ? "Deniability " + ci.d0 + " becomes " + ci.d + ". " : "") + bits.join(", ") + ".";
    return { t: bits.join(" · "), cls: upx && !dn ? "rz-up" : upx ? "rz-mix" : "rz-dn", aria: aria };
  }
  function handOpts(ci, extra) {
    var o = { gr: ci.gr, why: ci.why, cost: ci.o.cash ? (ci.cost || null) : ci.cost, p: ci.p, d: ci.d };
    if (ci.p0 != null) { o.p0 = ci.p0; o.d0 = ci.d0; o.rz = rzNote(ci); }
    Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  LD.fightHandOpts = handOpts;
  function rzTagText(fg) { var R = fg && fg.res; return !R ? "" : R.kind === "boss" ? "Boss rules" : "Hardened"; }
  /* badges only (tag:false) for the seated name plate; with the tag for the classic door header */
  function rzRow(fg, ui, tag) {
    var B = LD.resBadges ? LD.resBadges(fg) : []; if (!B.length) return "";
    var R = fg.res, tt = rzTagText(fg) + (R.t ? " · " + R.t : "");
    var h = '<div class="rz-row k-' + R.kind + '" role="group" aria-label="' + esc(tt) + ': rule tags, tap one for details">' + (tag === false ? "" : '<span class="rz-hard">' + esc(tt) + "</span>");
    B.forEach(function (b, i) {
      h += '<button type="button" class="rz-b k-' + b.k + (ui && ui.rz === i ? " on" : "") + '" data-rz="' + i + '" aria-label="' + esc(b.label + ", " + b.short + ". Tap for details") + '"><i aria-hidden="true">' + b.ico + "</i><span><b>" + esc(b.label.replace(/^(Resists|Immune:|Weak:|Read you:) ?/, "")) + "</b><small>" + esc(b.short) + "</small></span></button>";
    });
    return h + "</div>";
  }
  function rzSheet(fg, ui) {
    var B = LD.resBadges ? LD.resBadges(fg) : []; if (!ui || ui.rz == null || !B[ui.rz]) return "";
    var b = B[ui.rz];
    return '<div class="rz-scrim" data-rz-x="1" aria-hidden="true"></div><div class="rz-sheet k-' + b.k + '" role="dialog" aria-label="' + esc(b.label) + '"><b><i aria-hidden="true">' + b.ico + "</i> " + esc(b.label) + " <small>" + esc(b.short) + "</small></b><p>" + esc(b.text) + '</p><button type="button" class="rz-x" data-rz-x="1">Got it</button></div>';
  }
  LD.rzRow = rzRow;
  LD.renderFight = function (state, ui) {
    ui = ui || {};
    var f = state.fy, fg = f.fight; if (!fg) return "";
    var it = fg.done || ui.entering ? null : LD.fightIntent(state);
    var F = LD.fightFace(fg), venue = LD.fightVenue(fg);
    var pct = fg.max ? Math.max(0, Math.round(100 * Math.max(0, fg.scrut) / fg.max)) : 0;
    var h = '<div class="door-in fight2 fb' + (fg.boss ? " is-boss" : fg.elite ? " is-elite" : "") + (fg.done ? " is-done" : "") + (ui.entering ? " is-entering" : "") + '" data-enc="' + fg.enc + '" data-venue="' + venue + '">';
    var place = venue === "away" ? (F.opp && F.opp.place ? F.opp.place : F.place || "Their turf") : "";
    var pill = (fg.boss ? "Boss · " : fg.elite ? "Hearing · " : "") + (VENUE_PILL[venue] || "Away · " + place.replace(/^The /, "the ").replace(/,.*$/, ""));
    h += '<header class="df-top fb-head"><div class="df-title"><small class="fb-venue v-' + venue + '" title="Q' + fg.q + " · " + esc(fg.dealTitle || "") + '">' + esc(pill) + "</small><b>" + esc(F.who) + (fg.cb ? ' <i class="df-cbchip" title="A familiar face">★</i>' : "") + "</b><em>" + esc(F.opp ? F.role : F.role + " · " + (fg.encName || fg.name)) + "</em></div>" +
      '<div class="df-scrut lvl-' + (LD.resLevel ? LD.resLevel("scrutiny", fg.max ? Math.max(0, fg.scrut) / fg.max : 0) : "ok") + '"><div class="df-k">' + (LD.tok ? LD.tok("scrutiny") : "") + 'Scrutiny <span class="fb-sn"><b id="df-scrut-n">' + Math.max(0, fg.scrut) + "</b>/" + fg.max + '</span></div><div class="df-bar" role="meter" aria-label="Scrutiny" aria-valuemin="0" aria-valuemax="' + fg.max + '" aria-valuenow="' + Math.max(0, fg.scrut) + '"><i style="width:' + pct + '%"></i></div>' +
      '<div class="df-goal">' + (fg.done ? "" : "Pressure to 0 to win · " + esc(LD.ENCOUNTERS[fg.enc].win)) + "</div></div>" + galHtml(fg) + levHtml(fg) + stHtml(fg) +
      '<div class="df-round" aria-label="Round ' + fg.round + " of " + fg.rounds + '"><small>Round</small> ' + Math.min(fg.round, fg.rounds) + "<i>/" + fg.rounds + "</i></div>" +
      '<button class="icon-btn df-help" id="df-help" aria-label="How fights work">?</button></header>';
    h += rzRow(fg, ui) + rzSheet(fg, ui);
    h += sceneHtml(state, fg, ui);
    h += "</div>";
    if (it) {
      var thr = it.through, ico = METER_ICO[it.meter] || "!", pk = LD.fightPeek ? LD.fightPeek(state) : null;
      h += '<div class="df-intent fb-intent m-' + it.meter + (thr ? "" : " blocked") + '" id="df-intent" aria-live="polite">' +
        '<div class="di-main"><span class="df-k">Next:</span> <span class="di-say">' + esc(F.short) + " will <b>" + esc(it.label) + "</b>" + (F.opp && F.opp.sig === it.k ? '<i class="di-sig" title="Signature move">★</i>' : "") + "</span></div>" +
        '<div class="di-chips"><span class="di-chip di-hit m-' + it.meter + '"><span class="di-ico" aria-hidden="true">' + ico + "</span>" + it.n + " → " + esc(METER_NAME[it.meter] || it.meter) + (it.meter === "collapse" ? " ×½" : "") + "</span>" +
        '<span class="di-chip di-math">' + esc(LD.TERM.block) + ' <b>' + it.block + "</b> · <b>" + thr + "</b> through</span>" +
        (it.rtext ? '<span class="di-chip di-rider' + (it.rider && it.at && thr >= it.at ? " live" : "") + '">' + esc(it.rtext) + "</span>" : "") +
        (it.notes.length ? '<span class="di-chip di-notes">' + esc(it.notes.join(" · ")) + "</span>" : "") +
        (pk ? '<span class="di-chip di-peek">Then: ' + esc(pk.label) + " " + pk.n + "</span>" : "") + "</div></div>";
    }
    var pileN = fg.done ? f.deck.length : fg.draw.length;
    h += '<div class="fb-dock' + (fg.done ? " is-out" : "") + (ui.entering ? " is-wait" : "") + '">';
    h += '<button class="df-pile fb-pile" id="df-deck" aria-label="' + (fg.done ? "Your deck, " + pileN + " cards" : "Draw pile, " + pileN + " cards left") + '. Open the deck list"><img src="assets/ui/card-back.webp" alt="" draggable="false"><em class="rd-count">' + pileN + "</em></button>";
    if (fg.done) {
      var d = fg.done, L = d.leaks, bits = [];
      if (L.cash) bits.push("−$" + L.cash + "M"); if (L.unrest) bits.push("unrest +" + L.unrest); if (L.collapse) bits.push("collapse +" + L.collapse); if (L.heat) bits.push("Heat +" + L.heat);
      var bye = venue === "home" || venue === "lobby" ? "Show them out ▸" : "Back to the office ▸";
      var how2 = d.how, O2 = F.opp, remember = O2 && !O2.boss && O2.act < 3 && how2 !== "walked";
      var out2 = d.out, aside = LD.execAside ? LD.execAside(state) : null;
      var stampT = (out2 && LD.OUT_LABEL && LD.OUT_LABEL[out2]) || LD.HOW_LABEL[how2] || (d.win ? "Deal closed" : d.settled ? "Settled" : "They got through");
      var endLine = '<div class="sc-ending h-' + (how2 || (d.win ? "crushed" : d.settled ? "paid" : "walked")) + (out2 ? " o-" + out2 : "") + '"><i class="sc-end-stamp sc-stamp ' + (how2 || "lost") + (out2 ? " o-" + out2 : "") + '">' + esc(stampT) + "</i></div>";
      var title = (d.win ? "You won the room" : d.settled ? "Settled for $" + d.cost + "M" : "They got through") + (remember ? " · They'll remember this" : "");
      var sub = O2 && out2 && LD.OUT_NOTE && LD.OUT_NOTE[out2] ? LD.OUT_NOTE[out2] : how2 === "walked" && O2 ? F.short + " walks out with what they came for." : "";
      var notes = d.win ? (d.notes.length ? d.notes : ["The deal closes."]) : d.settled ? ["No bonus, no more damage."].concat(d.notes) : ["The deal still signs."].concat(d.notes);
      h += '<div class="df-result fb-out ' + (d.win ? "win" : d.settled ? "settled" : "lost") + '" role="status">' + endLine +
        '<div class="fb-out-t"><b>' + esc(title) + "</b>" + (sub ? "<em>" + esc(sub) + "</em>" : "") + (aside ? '<q class="sc-aside">' + esc(aside.t) + "</q>" : "") + "</div>" +
        '<div class="fb-out-chips">' + notes.filter(Boolean).map(function (n) { return '<span class="fb-chip good">' + esc(n) + "</span>"; }).join("") +
        (bits.length ? '<span class="fb-chip bad df-leaks">This fight cost you: ' + esc(bits.join(", ")) + "</span>" : "") + "</div>" +
        '<button class="btn btn-coral df-close" id="df-close">' + bye + "</button></div>";
    } else if (!ui.entering) {
      h += '<div class="fb-dock-main"><div class="df-hud fb-bar"><div class="df-inf" aria-label="Influence ' + fg.inf + '">';
      for (var i = 0; i < Math.max(fg.inf, LD.DOOR.INF); i++) h += '<i class="' + (i < fg.inf ? "on" : "") + '"></i>';
      h += '<b>' + fg.inf + "/" + LD.DOOR.INF + "◆</b></div>";
      h += '<span class="df-piles fb-piles">Draw ' + fg.draw.length + " · Disc " + fg.disc.length + "</span>";
      var sc = LD.fightSettleCost(state), noSet = LD.ladderNoSettle && LD.ladderNoSettle(state);
      h += '<div class="df-actions"><button class="btn df-settle" id="df-settle"' + (noSet || state.cash < sc ? " disabled" : "") + '><b>Settle $' + sc + "M</b><small>" + (noSet ? "No settling here" : state.cash < sc ? "Not enough cash" : "Pay it off now") + "</small></button>" +
        '<button class="btn btn-coral df-end" id="df-end"><b>End round</b><small>' + (it ? (it.through ? esc(it.label) + " hits for " + it.through : "Fully guarded") : "") + (fg.round >= fg.rounds ? " · last round" : "") + "</small></button></div></div>";
      h += '<div class="df-hand" role="group" aria-label="Your hand">';
      fg.hand.forEach(function (u) {
        var ci = LD.fightCardInfo(state, u); if (!ci) return;
        h += cardFace(ci.id, ci.up, handOpts(ci, { attrs: ' data-u="' + u + '"', cls: ui.flashU === u ? "pop" : "" }));
      });
      if (!fg.hand.length) h += '<p class="df-empty">No cards left. End the round.</p>';
      h += "</div></div>";
    }
    h += "</div>";
    h += '<div class="df-log" id="df-log" aria-live="polite">' + esc(ui.log || "") + "</div>";
    h += '<div class="fx" id="df-fx" aria-hidden="true"></div>';
    return h + "</div>";
  };
  /* ---------- House rules, seated desk: the fight across the table (first person). Same ids and hooks as renderFight;
     the visitor sits in the chair opposite, the played card lies on the table, the hand fans up over your own hands. ---------- */
  /* Ladder bosses meet you in their own room: the room plate replaces the seated set's back wall (the table, your
     hands and the played card stay), in both orientations. */
  function seatAwayRoom(state, fg, F) {
    if (!(LD.ladderNoSettle && LD.ladderNoSettle(state)) || !F.room) return "";
    return "assets/fight/room-" + F.room + ".webp";
  }
  LD.renderSeatedFight = function (state, ui) {
    ui = ui || {};
    if (LD.COMP_ON && LD.renderSeatedFightV3) return LD.renderSeatedFightV3(state, ui);
    var f = state.fy, fg = f.fight; if (!fg) return "";
    var it = fg.done ? null : LD.fightIntent(state);
    var F = LD.fightFace(fg), venue = LD.fightVenue(fg);
    var how = fg.done ? fg.done.how || (fg.done.win ? "crushed" : fg.done.settled ? "paid" : "walked") : null, out = fg.done ? fg.done.out : null;
    var base = !fg.done ? "idle" : out === "martyred" || how === "walked" ? "attack" : out === "bought" || out === "converted" || out === "deal" || how === "paid" ? (F.paid ? "paid" : "idle") : "defeated";
    var awayR = seatAwayRoom(state, fg, F);
    var h = '<div class="door-in sd-fin' + (fg.boss ? " is-boss" : fg.elite ? " is-elite" : "") + (fg.done ? " is-done" : "") + (awayR ? " has-away" : "") + '" data-enc="' + fg.enc + '" data-venue="' + venue + '">';
    h += '<div class="sd-bg' + (awayR ? " has-away" : "") + '" aria-hidden="true"' + (awayR ? ' style="--away:url(' + awayR + ')"' : "") + "></div>";
    var card = "";
    if (ui.lastCard && !fg.done) card = '<div class="sd-tcard' + (ui.landing ? " is-landing" : "") + '" id="sd-tcard">' + cardFace(ui.lastCard.id, ui.lastCard.up, { gr: ui.lastCard.gr, cls: "sd-tc" }).replace(/^<button/, "<div").replace(/<\/button>$/, "</div>") + "</div>";
    else card = '<div class="sd-tcard is-empty" id="sd-tcard"></div>';
    h += '<div class="df-stage sd-fstage' + (ui.enter ? " enter" : "") + '" data-venue="' + venue + '">' +
      LD.seatStage({ opp: LD.seatOppHtml(F.art, base, POSES.concat(F.paid ? ["paid"] : [])), card: card, youId: "sc-you", hands: "dip" }) + "</div>";
    h += LD.seatHud(state, { fight: fg, menu: false, nets: false }).replace('class="sd-menu"', 'class="sd-menu" id="df-help" aria-label="How fights work"').replace(' aria-label="Menu"', "");
    /* who (brass plaque on the desk's front edge), round + gallery (small plaque beside it) */
    var g = Math.max(-3, Math.min(3, fg.gal | 0)), gal = '<span class="df-gal sd-gal" role="meter" aria-label="Gallery ' + (g > 0 ? "+" : "") + g + '" aria-valuemin="-3" aria-valuemax="3" aria-valuenow="' + g + '"><small>Them</small>';
    for (var gi = -3; gi <= 3; gi++) gal += '<i class="' + (gi === 0 ? "mid " : "") + (gi === g ? "on" : (gi < 0 && g <= gi) || (gi > 0 && g >= gi) ? "lit" : "") + '"></i>';
    gal += "<small>You</small></span>";
    var rzOn = fg.res && !fg.done;
    var kick = fg.boss ? "Boss" : fg.elite ? "Hearing" : "";
    var plaqueH = '<div class="sd-fhead' + (rzOn ? " has-rz" : "") + '"><span class="sd-plaque"><span class="sd-who">' + (kick ? "<small>" + kick + "</small>" : "") + "<b>" + esc(F.who) + (fg.cb ? ' <i title="A familiar face">★</i>' : "") + "</b>" +
      "<em>" + (rzOn ? '<i class="rz-hard">' + esc(rzTagText(fg)) + "</i> " + esc(fg.res.t || F.role) : esc(F.role)) + "</em>" + "</span></span>" +
      '<span class="sd-round" aria-label="Round ' + fg.round + " of " + fg.rounds + '"><small>Round</small><b>' + Math.min(fg.round, fg.rounds) + "<i>/" + fg.rounds + "</i></b>" + gal + "</span>" +
      ((levHtml(fg) || stHtml(fg)) ? '<span class="df-w1meta">' + levHtml(fg) + stHtml(fg) + "</span>" : "") +
      (rzOn ? rzRow(fg, ui, false) : "") + "</div>";
    var rzSheetH = rzOn ? rzSheet(fg, ui) : "";
    if (rzSheetH) h += rzSheetH;
    var bt = F.opp && !(ui.cap && ui.cap.t && !fg.done) ? bubbleText(state, fg, ui) : null;
    if (fg.cb && !fg.done && fg.round === 1 && !fg.played && !ui.cbHide) {
      var cb = fg.cb, im = cb.art ? "assets/fight/" + cb.art + ".webp" : "";
      h += '<div class="sd-cb' + (cb.inset ? " is-witness" : "") + '" id="sc-cb" role="note"><small>★ A familiar face ★</small>' + (im ? '<img src="' + im + '" alt="" draggable="false">' : "") +
        "<b>" + esc(cb.who) + "</b><q>" + esc(cb.line) + "</q><em>" + esc(cb.effect) + '</em><button type="button" class="sd-cb-ok" id="sc-cb-ok">Face them ▸</button></div>';
    }
    /* the visitor's line: an Art Deco speech bubble, tail to the speaker. A silent / special caption takes its place when there is one. */
    h += '<div class="sd-talk">';
    if (bt && bt.t) h += '<div class="sd-bubble k-' + bt.k + '" id="sc-bubble" role="status" aria-live="polite"><b>' + esc(F.who) + "</b>" + esc(bt.t) + "</div>";
    else if (ui.cap && ui.cap.t && !fg.done) h += '<div class="sd-bubble k-cap" id="sc-cap" role="note"><span>' + esc(ui.cap.t) + "</span></div>";
    h += "</div>";
    if (it) {
      var thr = it.through, pk = LD.fightPeek ? LD.fightPeek(state) : null;
      /* the visitor's next move: a manila folder in their hand, the move and its numbers inked as red stamps */
      h += '<div class="df-intent sd-intent sd-folder m-' + it.meter + (thr ? "" : " blocked") + '" id="df-intent" aria-live="polite"><span class="sd-sr">' + esc(F.short) + " will " + esc(it.label) + ". </span>" +
        '<span class="sd-fl-in"><span class="sd-stamp-l">' + esc(it.label) + (F.opp && F.opp.sig === it.k ? ' <i title="Signature move">★</i>' : "") + "</span>" +
        '<span class="sd-stamp-n m-' + it.meter + '">' + it.n + " → " + esc(METER_NAME[it.meter] || it.meter) + (it.meter === "collapse" ? " ×½" : "") + "</span>" +
        '<span class="sd-fl-type">' + esc(LD.TERM.block) + ' ' + it.block + " · <b>" + thr + "</b> through</span>" +
        (it.rtext ? '<span class="sd-stamp-r' + (it.rider && it.at && thr >= it.at ? " live" : "") + '">' + esc(it.rtext) + "</span>" : "") +
        (it.notes.length ? '<span class="sd-fl-type">' + esc(it.notes.join(" · ")) + "</span>" : "") +
        (pk ? '<span class="sd-fl-type">Then: ' + esc(pk.label) + " " + pk.n + "</span>" : "") + "</span></div>";
    }
    var pileN = fg.done ? f.deck.length : fg.draw.length;
    h += '<div class="sd-fdock' + (fg.done ? " is-out" : "") + '">';
    if (fg.done) {
      h += plaqueH;
      var d = fg.done, L = d.leaks, bits = [];
      if (L.cash) bits.push("−$" + L.cash + "M"); if (L.unrest) bits.push("unrest +" + L.unrest); if (L.collapse) bits.push("collapse +" + L.collapse); if (L.heat) bits.push("Heat +" + L.heat);
      var O2 = F.opp, remember = O2 && !O2.boss && O2.act < 3 && how !== "walked", aside = LD.execAside ? LD.execAside(state) : null;
      var stampT = (out && LD.OUT_LABEL && LD.OUT_LABEL[out]) || LD.HOW_LABEL[how] || (d.win ? "Deal closed" : d.settled ? "Settled" : "They got through");
      var title = (d.win ? "You won the room" : d.settled ? "Settled for $" + d.cost + "M" : "They got through") + (remember ? " · They'll remember this" : "");
      var sub = O2 && out && LD.OUT_NOTE && LD.OUT_NOTE[out] ? LD.OUT_NOTE[out] : how === "walked" && O2 ? F.short + " walks out with what they came for." : "";
      var notes = d.win ? (d.notes.length ? d.notes : ["The deal closes."]) : d.settled ? ["No bonus, no more damage."].concat(d.notes) : ["The deal still signs."].concat(d.notes);
      h += '<div class="df-result sd-result ' + (d.win ? "win" : d.settled ? "settled" : "lost") + '" role="status"><i class="sd-stamp h-' + (how || "lost") + (out ? " o-" + out : "") + '">' + esc(stampT) + "</i>" +
        "<b>" + esc(title) + "</b>" + (sub ? "<em>" + esc(sub) + "</em>" : "") + (aside ? '<q class="sc-aside">' + esc(aside.t) + "</q>" : "") +
        '<span class="sd-chips">' + notes.filter(Boolean).map(function (n) { return '<span class="sd-chip good">' + esc(n) + "</span>"; }).join("") +
        (bits.length ? '<span class="sd-chip bad df-leaks">This fight cost you: ' + esc(bits.join(", ")) + "</span>" : "") + "</span>" +
        '<span class="sd-rfoot"><button type="button" class="sd-pile" id="df-deck" aria-label="Your deck, ' + pileN + ' cards. Open the deck list"><img src="assets/ui/card-back.webp" alt="" draggable="false"><em>' + pileN + "</em></button>" +
        '<button type="button" class="btn btn-coral df-close" id="df-close">' + LD.fightLeaveLabel(fg) + "</button></span></div>";
    } else {
      var sc = LD.fightSettleCost(state);
      var noSet2 = LD.ladderNoSettle && LD.ladderNoSettle(state), broke = noSet2 || state.cash < sc, bandT = "Settle $" + sc + "M";
      h += '<div class="sd-acts">' +
        '<button type="button" class="sd-cashbtn df-settle" id="df-settle"' + (broke ? " disabled" : "") + ' aria-label="' + esc(bandT + ". " + (noSet2 ? "No settling here" : broke ? "Not enough cash" : "Pay it off")) + '"><span class="cs-img" aria-hidden="true"></span><b class="cs-band">$' + sc + 'M</b><small class="cs-tag">' + (noSet2 ? "No settling" : broke ? "Not enough cash" : "Settle") + "</small></button>" +
        '<span class="sd-mid"><span class="sd-inf" aria-label="Influence ' + fg.inf + " of " + LD.DOOR.INF + '">';
      for (var i = 0; i < Math.max(fg.inf, LD.DOOR.INF); i++) h += '<i class="' + (i < fg.inf ? "on" : "") + '"></i>';
      h += "<b>" + fg.inf + "/" + LD.DOOR.INF + '</b></span><button type="button" class="sd-pile" id="df-deck" aria-label="Draw pile, ' + pileN + ' cards left. Open the deck list"><img src="assets/ui/card-back.webp" alt="" draggable="false"><em>' + pileN + "</em></button></span>" +
        '<button type="button" class="sd-bellbtn df-end" id="df-end"><span class="bl-img" aria-hidden="true"></span><span class="bl-card"><b>End round</b><small>' + (it ? (it.through ? esc(it.label) + " hits " + it.through : "Fully guarded") : "") + (fg.round >= fg.rounds ? " · last" : "") + "</small></span></button></div>";
      h += plaqueH;
      h += '<div class="df-hand sd-fhand" role="group" aria-label="Your hand" style="--n:' + Math.max(1, fg.hand.length) + '">';
      fg.hand.forEach(function (u, k) {
        var ci = LD.fightCardInfo(state, u); if (!ci) return;
        h += cardFace(ci.id, ci.up, handOpts(ci, { attrs: ' data-u="' + u + '" style="--c:' + k + '"', cls: ui.flashU === u ? "pop" : "" }));
      });
      if (!fg.hand.length) h += '<p class="sd-empty">No cards left. End the round.</p>';
      h += "</div>";
    }
    h += "</div>";
    h += '<div class="sd-log df-log" id="df-log" aria-live="polite">' + esc(ui.log || "") + "</div>";
    h += '<div class="fx" id="df-fx" aria-hidden="true"></div>';
    return h + "</div>";
  };
  /* ---------- MG-23 Step 1 (2026-12-10): the seated fight, declutter v3 + Composure (behind LD.COMP_ON) ----------
     Six groups: a 56px HUD strip, the visitor's line (two lines, tap for all), the threat slip (+ opens the full folder),
     one brass plaque (name, role, Rules, round, gallery), a 44px rail of brass glyph plates, the hand with the Composure bar.
     Anchors #df-end, #df-intent, #df-deck, #df-settle keep their ids. Hit and ghost state come from LD.fightComposure each paint. */
  var V3_BELL = '<svg class="mk-gl" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="6.2" r="2.3" fill="#2b1d08"/><path d="M5 22.5a11 11 0 0 1 22 0z" fill="#2b1d08"/><path d="M9 18.6a7.4 7.4 0 0 1 4.6-5.2" fill="none" stroke="#e8cf8a" stroke-width="1.5" stroke-linecap="round"/><rect x="3" y="23.8" width="26" height="3.6" rx="1.6" fill="#2b1d08"/></svg>';
  var V3_CASH = '<svg class="mk-gl" viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="8" width="28" height="16" rx="2" fill="#2b1d08"/><rect x="4.4" y="10.4" width="23.2" height="11.2" rx="1" fill="none" stroke="#e8cf8a" stroke-width="1.2"/><circle cx="16" cy="16" r="3.7" fill="#e8cf8a"/><circle cx="7.4" cy="16" r="1.1" fill="#e8cf8a"/><circle cx="24.6" cy="16" r="1.1" fill="#e8cf8a"/></svg>';
  var V3_TIE = '<svg class="cm-tie" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6l-1 3.8h-4zM10.2 6.8h3.6l3.4 9.2L12 22.4 6.8 16z"/></svg>';
  var V3_ICO = {
    cash: '<circle cx="12" cy="12" r="7"/><path d="M12 8v8M9.5 10.2c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.4-2.5 1.8-2.5.8-2.5 1.8 1 1.6 2.5 1.6 2.5-.6 2.5-1.6"/>',
    unrest: '<path d="M5 15v-4a2 2 0 0 1 4 0v4M11 15v-5a2 2 0 0 1 4 0v5M17 15v-4a2 2 0 0 1 4 0v4"/><path d="M3 19h18"/>',
    collapse: '<path d="M4 18h18M7 18V9l4-3v12M13 18V4l5 4v10"/>',
    heat: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5"/>'
  };
  var V3_MC = { cash: "#1f6a60", unrest: "#a85630", collapse: "#7a2c28", heat: "#b0461e" };
  /* Placeholder rider strings (MG-23 WP11, accepted for now): one line on the slip, at most 26 characters. The full rider text stays behind +. */
  LD.RIDER = {
    dunn_paper: "4+ through: Subpoena", gra_fine: "4+ through: Leak", dunn_price: "+2 per paid card", lm_walk: "+2 per paid card", lm_bond: "+2 per paid card",
    mor_rent: "Grows +2 each time", ben_word: "Grows +2 each time", odell_pet: "Grows +2 each time", pop_week: "Grows +2 each time", june_walk: "Grows +2 each time",
    gra_record: "Leaks to the press", june_griev: "Leaks to the press", mor_evict: "Sours the street", odell_meet: "Wins back 3 Scrutiny",
    mick_vig: "Cash cards cost +$2M", mick_fire: "Rattles the room", lm_miss: "Rattles the room", ik_down: "The mills walk out",
    ik_picket: "Hits the street ×1.5", ik_general: "Hits the street ×1.5"
  };
  /* MG-36: one voice for every rider on the slip, rungs 1-8 and the shared intents. LD.RIDER above is the hand-written table; every other intent's
     rtext is shortened by these rules (first clause only, "signature" marker dropped), so no slip shows a clipped sentence, "Signature" or a bare "x1.5". */
  var RIDER_RULES = [
    [/^(\d\+|any) through: (?:a |an )?(\w+) curse$/i, function (m) { return cap(m[1]) + " through: " + m[2]; }],
    [/^(\d\+|any) through: (?:a |an )?(Subpoena|Leak)$/i, function (m) { return cap(m[1]) + " through: " + m[2]; }],
    [/^(\d\+) through: you lose the claim$/i, function (m) { return m[1] + " through: lose the claim"; }],
    [/^(\d\+) through: (?:you lose your newest|lose newest) Asset$/i, function (m) { return m[1] + " through: lose an Asset"; }],
    [/^(\d\+) through: a (?:bunker )?room loses a level/i, function (m) { return m[1] + " through: room −1 level"; }],
    [/^(\d\+) through: a site loses a level/i, function (m) { return m[1] + " through: site −1 level"; }],
    [/^any through: lose (\d+)% of your cash$/i, function (m) { return "Any through: −" + m[1] + "% cash"; }],
    [/^grows \+(\d)(?: each time(?: it lands)?)?$/i, function (m) { return "Grows +" + m[1] + " each time"; }],
    [/^your cash cards cost \+(\$\d+M)(?: this round)?$/i, function (m) { return "Cash cards cost +" + m[1]; }],
    [/^your cards cost \+(\d◆)(?: this round)?$/i, function (m) { return "Your cards cost +" + m[1]; }],
    [/^\+(\d) for every paid card you've played$/i, function (m) { return "+" + m[1] + " per paid card"; }],
    [/^they win back (\d) Scrutiny$/i, function (m) { return "Wins back " + m[1] + " Scrutiny"; }],
    [/^your Deniability is halved this round$/i, function () { return "Halves your Deniability"; }],
    [/^−(\d) for every Lobbyist card you play/i, function (m) { return "−" + m[1] + " per Lobbyist card"; }],
    [/^Heat \+1 per 4, unrest half$/i, function () { return "Leaks to the press"; }],
    [/^×1\.5$/, function () { return "Hits the street ×1.5"; }]
  ];
  function cap(t) { return String(t).charAt(0).toUpperCase() + String(t).slice(1); }
  LD.riderFor = function (it) {
    if (!it || !it.rtext) return "";
    var r = LD.RIDER[it.k]; if (r) return r;
    var segs = String(it.rtext).split(" · ").filter(function (x) { return x && x.toLowerCase() !== "signature"; });
    if (!segs.length) return "Signature move";
    var seg = segs[0].trim(), i, m;
    for (i = 0; i < RIDER_RULES.length; i++) { m = RIDER_RULES[i][0].exec(seg); if (m) return RIDER_RULES[i][1](m); }
    var t = cap(seg);
    return t.length <= 26 ? t : t.slice(0, 25).replace(/\s+\S*$/, "") + "…";
  };
  /* WP9: the way out names the venue. Home / lobby: the visitor leaves your room. Away: you leave theirs. */
  LD.fightLeaveLabel = function (fg) { return LD.fightVenue(fg) === "away" ? "Head home ▸" : "Show them out ▸"; };
  /* WP5 / WP6: which painted plate the fight sits in. Home desks per rung (rim = the desk's front edge in plate px),
     the two boss rooms as bg + fg layers, regular away places behind LD.PLACES_V5 (off until the art exists). */
  /* keyed by seat table (1978: 1-3) or era*10 + table (2008: 21-23, Now: 31-33). 21 = rung 4's corner office (glass desk far edge, measured y 617). */
  var RUNG_RIM = { 1: 503, 2: 498, 3: 514, 21: 617, 22: 650, 23: 640, 31: 714, 32: 714, 33: 714, 34: 714 };   /* 31 / 32: rung 7 penthouse, rung 8 estate desks (MG-34; table back edge, plate +24) */   /* 22 / 23: rung 5 Hills study, rung 6 island HQ (MG-33) */
  var RUNG_TONE = { 1: "brightness(.92) sepia(.12)", 2: "brightness(.92) sepia(.1)", 3: "brightness(.9) saturate(.93) sepia(.08)", 21: "brightness(.92) sepia(.06)", 22: "brightness(.92) sepia(.08)", 23: "brightness(.92) saturate(.95)", 31: "brightness(.92) sepia(.06)", 32: "brightness(.9) sepia(.06)", 33: "brightness(.9) sepia(.06)", 34: "brightness(.88) sepia(.08)" };
  function rimKey(RS) { return RS.era > 1 ? RS.era * 10 + RS.rung : RS.rung; }
  LD.BOSS_PLATE = {
    /* MG-36: Loomis and Ike get a same-image wide (plate pixels at x0 640, mirrored-and-blurred flanks) instead of the old room-books / room-steelgate cover, which met the plate in a hard vertical edge at 1280x800 */
    loomis: { bg: "assets/fight/away/loomis-bg.webp", fg: "assets/fight/away/loomis-fg.webp", rim: 560, tone: "brightness(.8) sepia(.2) contrast(1.05)", cover: "books", wide: "loomis" },
    rourke: { bg: "assets/fight/away/ike-bg.webp", fg: "assets/fight/away/ike-fg.webp", rim: 560, tone: "sepia(.16) brightness(.96) saturate(.92)", cover: "steelgate", wide: "ike" },
    keene: { bg: "assets/fight/away/keene-bg.webp", fg: "assets/fight/away/keene-fg.webp", rim: 560, tone: "", wide: "keene" },   /* Keene's glass floor (rung 5): the window sill is the rim; the 16:9 painting is plate and wide at once (scale 1.5625, ox -640, rim src y 590) */
    sorel: { bg: "assets/fight/away/sorel-bg.webp", fg: "assets/fight/away/sorel-fg.webp", rim: 560, tone: "", wide: "sorel" },   /* MG-34: Sorel in garage B3 (rung 7) */
    ward: { bg: "assets/fight/away/ward-bg.webp", fg: "assets/fight/away/ward-fg.webp", rim: 560, tone: "", wide: "ward" },   /* MG-34: Ward on the estate's flooded inner walk (rung 8) */
    lang: { bg: "assets/fight/away/lang-bg.webp", fg: "assets/fight/away/lang-fg.webp", rim: 560, tone: "", wide: "lang" },   /* Lang's rented war room (rung 6): the table's far edge is the rim (src y 585) */
    crash: { bg: "assets/fight/away/crash-bg.webp", fg: "assets/fight/away/crash-fg.webp", rim: 560, tone: "", cover: "crash4", wide: "crash" }   /* the Ticker's dead trading floor (rung 4, 2008): one oval desk as the rim; cover = the same painting, 16:9, for the landscape gutters */
  };
  /* Regular away places (PLACES_V5): Pops and Ike share the steelgate plate. A face whose file is not in LD.AWAY_ART has no plate yet. */
  LD.AWAY = {
    /* the 1978 places (MG-36): wide:1 = a same-image wide (plate at x0 640, blurred mirrored flanks), so the landscape flanks continue the place instead of the hub desk */
    dunn: { place: "precinct", surface: "desk", wide: 1 }, mickey: { place: "alley", surface: "crate", wide: 1 }, moretti: { place: "tenement", surface: "crate", wide: 1 },
    june: { place: "diner", surface: "counter", wide: 1 }, benny: { place: "grocery", surface: "counter", wide: 1 }, grace: { place: "library", surface: "counter", wide: 1 },
    odell: { place: "stoop", surface: "steps", wide: 1 }, pops: { place: "steelgate", surface: "trestle", plate: "ike", wide: 1 },
    /* rung 4 (2008, MG-32): each place is one 16:9 painting fitted at scale 1.5625, so its 2000x1280 wide is the same image (no seam) */
    dana: { place: "flats", surface: "rail", wide: 1 }, delacroix: { place: "cityhall", surface: "desk", wide: 1 }, okafor: { place: "newsroom", surface: "desk", wide: 1 },
    pip: { place: "mutual", surface: "table", wide: 1 }, harrow: { place: "club", surface: "table", wide: 1 },
    /* rungs 5-6 (MG-33): same 16:9 fit (scale 1.5625, ox -640); rims src y 430 / 559 / 506 */
    gil: { place: "culdesac", surface: "lawn", wide: 1 }, hale: { place: "regulator", surface: "table", wide: 1 }, gray: { place: "policehq", surface: "desk", wide: 1 },
    /* rungs 7-8 (MG-34, the Now era): Crowe's office above the freight exchange, Honoria's Outer Keys terrace, Ashby's studio, Theo's Pier 9 promenade */
    crowe: { place: "exchange", surface: "desk", wide: 1 }, honoria: { place: "keys", surface: "table", wide: 1 }, ashby: { place: "earnings", surface: "desk", wide: 1 }, theo: { place: "seawall", surface: "rail", wide: 1 }
  };
  /* where the visitor is hidden from: the lodge counter's back edge and the hatch window's sill (the other lobbies keep their desk at 560) */
  var LOBBY_RIM = { "lobby-lodge": 652, "lobby-hatch": 792 };
  LD.LOBBY_PLATE = { 7: "lobby-penthouse", 8: "lobby-gatehouse", 9: "lobby-lodge", 10: "lobby-hatch" };
  function wideOf(name) { var F = LD.LADDER_ART_FILES; return F && F.indexOf("away-" + name + "-wide") >= 0 ? "assets/fight/away/" + name + "-wide.webp" : null; }
  LD.AWAY_ART = { loomis: 1, ike: 1, crash: 1, precinct: 1, alley: 1, tenement: 1, diner: 1, grocery: 1, library: 1, stoop: 1 };   /* without a build manifest (tests): the plates known to exist under assets/fight/away/ */
  /* a plate is live when both layers are on disk (build.py lists them in LD.LADDER_ART_FILES as away-<name>-bg / -fg), so new art needs no code change */
  LD.awayArtHas = function (name) {
    var F = LD.LADDER_ART_FILES;
    return F ? F.indexOf("away-" + name + "-bg") >= 0 && F.indexOf("away-" + name + "-fg") >= 0 : !!LD.AWAY_ART[name];
  };
  LD.awayPlateFor = function (id) {
    var A = LD.AWAY[id]; if (!A) return null;
    var name = A.plate || A.place; if (!LD.awayArtHas(name)) return null;
    return { bg: "assets/fight/away/" + name + "-bg.webp", fg: "assets/fight/away/" + name + "-fg.webp", rim: 560, tone: "", place: A.place, surface: A.surface, wide: A.wide ? wideOf(name) : null };
  };
  LD.awayMissingPlates = function () {
    var out = []; Object.keys(LD.AWAY).forEach(function (id) { if (!LD.awayPlateFor(id)) out.push(id + " (" + LD.AWAY[id].place + ", " + LD.AWAY[id].surface + ")"); }); return out;
  };
  LD.fightPlate = function (state, fg) {
    var venue = LD.fightVenue(fg), RS = LD.seatRungSet ? LD.seatRungSet(state) : null, hands = RS && RS.hands ? RS.hands.dip : null;
    if (!RS) return null;
    if (fg.boss && LD.AWAY_BOSS_PLATES && LD.BOSS_PLATE[fg.boss] && LD.awayArtHas(fg.boss === "rourke" ? "ike" : fg.boss)) { var B = LD.BOSS_PLATE[fg.boss], bw = B.wide ? wideOf(B.wide) : null; return { room: B.bg, fg: B.fg, rim: B.rim, tone: B.tone, hands: hands, away: true, cover: bw ? null : B.cover, wide: bw, key: fg.boss }; }
    if (!RUNG_RIM[rimKey(RS)]) return null;   /* a rung desk without a measured rim (Now) is not built yet; boss plates (above) work in any era */
    /* MG-34: the Now lobby plates (rung 7 penthouse lobby glass, rung 8 estate gatehouse): the visitor stands behind the desk, the desk is the rim */
    var lob = venue === "lobby" && state && state.ladder ? LD.LOBBY_PLATE[LD.rungOf ? LD.rungOf(state) : state.ladder.rung] : null;
    if (lob && LD.awayArtHas(lob)) return { room: "assets/fight/away/" + lob + "-bg.webp", fg: "assets/fight/away/" + lob + "-fg.webp", rim: LOBBY_RIM[lob] || 560, tone: "", hands: hands, away: true, wide: wideOf(lob), key: lob };
    /* Phase 4: the last two bosses come to you; they fight at your own rung desk (the home plate is the boss room) */
    if (fg.boss === "nightdesk" || fg.boss === "vale") return { room: RS.room, fg: null, rim: RUNG_RIM[rimKey(RS)], tone: RUNG_TONE[rimKey(RS)], hands: hands, away: false, key: "r" + rimKey(RS) };
    if (venue === "away") {
      if (!LD.PLACES_V5) return null;
      var P = LD.awayPlateFor(fg.opp);
      if (!P) return null;   /* no plate yet: today's look for this fight (LD.awayMissingPlates lists them) */
      return { room: P.bg, fg: P.fg, rim: P.rim, tone: P.tone, hands: hands, away: true, wide: P.wide, key: fg.opp };
    }
    return { room: RS.room, fg: null, rim: RUNG_RIM[rimKey(RS)], tone: RUNG_TONE[rimKey(RS)], hands: hands, away: false, key: "r" + rimKey(RS) };
  };
  /* MG-36: every image the seated fight paints on its first frame (room / foreground plates, the landscape wide, the hands, the visitor's poses), so ui.js
     can decode them before the door opens. A face or plate with no art simply contributes nothing. */
  LD.fightPlateUrls = function (state) {
    var fg = state && state.fy && state.fy.fight, out = [];
    if (!fg || !LD.fightPlate || !LD.seatOppHtml) return out;
    var F = LD.fightFace(fg), P = LD.fightPlate(state, fg);
    if (P) {
      out.push(P.room, P.fg, P.wide || null, P.hands && P.hands.src);
      if (!P.wide && !P.away) { var ES = LD.seatEraSet && LD.seatEraSet(state); out.push(((ES && ES.roomWide) || (LD.SEAT && LD.SEAT.roomWide) || {}).src); }
      if (P.cover) out.push("assets/fight/room-" + P.cover + ".webp");
    } else {
      out.push(seatAwayRoom(state, fg, F) || null);
    }
    if (PROPS[F.art]) out.push("assets/fight/" + PROPS[F.art].src + ".webp");
    var html = LD.seatOppHtml(F.art, "idle", POSES.concat(F.paid ? ["paid"] : [])), re = /src="([^"]+)"/g, m;
    while ((m = re.exec(html))) out.push(m[1]);
    return out.filter(function (u, i) { return u && out.indexOf(u) === i; });
  };
  function propHtml(art) {
    var q = PROPS[art]; if (!q) return "";
    return '<img class="sd-prop" src="assets/fight/' + q.src + '.webp" alt="" draggable="false" style="left:' + q.box[0] + "px;top:" + q.box[1] + "px;width:" + q.box[2] + "px;height:" + q.box[3] + "px" + (q.rot ? ";transform:rotate(" + q.rot + "deg)" : "") + '">';
  }
  function v3Rig(state, fg, F, base, card, P) {
    var b = P.hands && P.hands.box, hd = P.hands ? '<img class="sd-hands sd-hands-dip" id="sc-you" src="' + P.hands.src + '" alt="" draggable="false" style="left:' + b[0] + "px;top:" + b[1] + "px;width:" + b[2] + "px;height:" + b[3] + 'px">' : "";
    return '<div class="sd-clip"><div class="sd-rig has-plate" aria-hidden="true" data-rim="' + P.rim + '"><img class="sd-room" src="' + P.room + '" alt="" draggable="false">' +
      '<div class="sd-oclip" style="height:' + P.rim + "px" + (P.tone ? ";filter:" + P.tone : "") + '">' + LD.seatOppHtml(F.art, base, POSES.concat(F.paid ? ["paid"] : [])) + '<i class="sd-rimshade"></i></div>' + propHtml(F.art) +
      (P.fg ? '<img class="sd-pfg" src="' + P.fg + '" alt="" draggable="false">' : "") + card + hd + "</div></div>";
  }
  function v3Bar(C) {
    var mx = Math.max(1, C.max), cur = Math.max(0, C.cur), pct = function (v) { return (100 * v / mx).toFixed(3) + "%"; };
    var f = cur / mx, col = f > 0.55 ? "#2f7d6e" : f > 0.3 ? "#c48c30" : "#a0342a", hit = C.ko ? 0 : Math.min(C.hit, cur);
    var gh = hit ? '<i class="cm-gh ' + (C.warn ? "is-red" : C.live ? "is-live" : "is-quiet") + '" style="left:calc(' + pct(cur - hit) + ' + 2px);width:calc(' + pct(hit) + ' - 2px)"></i>' : "";
    var word = C.ko ? "Knocked out" : C.warn ? "KO risk" : "";
    return '<div class="cm-a mk-bar' + (C.warn || C.ko ? " dng" : "") + (C.tut ? " is-tut" : "") + '" role="meter" aria-label="Your Composure ' + cur + " of " + mx + '. Lose at 0." aria-valuemin="0" aria-valuemax="' + mx + '" aria-valuenow="' + cur + '" style="--mx:' + mx + '">' +
      '<span class="lab">' + V3_TIE + "Composure</span>" +
      '<span class="trk"><span class="tk"></span><i class="cm-fill" style="left:2px;width:calc(' + pct(cur) + " - 4px * " + f.toFixed(3) + ");background:" + col + '"></i>' + gh + "</span>" +
      '<span class="num">' + cur + "<i>/" + mx + "</i></span>" +
      '<span class="kow-w" aria-live="polite">' + (word ? '<span class="kow">' + word + "</span>" : "") + "</span></div>";
  }
  LD.renderSeatedFightV3 = function (state, ui) {
    ui = ui || {};
    var f = state.fy, fg = f.fight; if (!fg) return "";
    var it = fg.done ? null : LD.fightIntent(state), C = LD.fightComposure ? LD.fightComposure(state) : null;
    var F = LD.fightFace(fg), venue = LD.fightVenue(fg), P = LD.fightPlate(state, fg);
    var how = fg.done ? fg.done.how || (fg.done.win ? "crushed" : fg.done.settled ? "paid" : "walked") : null, out = fg.done ? fg.done.out : null, ko = !!(fg.done && fg.done.ko);
    var base = !fg.done ? "idle" : out === "martyred" || how === "walked" ? "attack" : out === "bought" || out === "converted" || out === "deal" || how === "paid" ? (F.paid ? "paid" : "idle") : "defeated";
    var cover = P && P.cover ? "assets/fight/room-" + P.cover + ".webp" : !P ? seatAwayRoom(state, fg, F) : "";
    var h = '<div class="door-in sd-fin sd-v3' + (fg.boss ? " is-boss" : fg.elite ? " is-elite" : "") + (fg.done ? " is-done" : "") + (ko ? " is-ko" : "") + (P ? " has-plate" : cover ? " has-away" : "") + (C ? " has-comp" : "") + '" data-enc="' + fg.enc + '" data-venue="' + venue + '"' + (P ? ' data-plate="' + P.key + '"' : "") + (P && P.wide ? ' data-wide="' + P.wide + '"' : "") + ">";
    h += '<div class="sd-bg' + (cover ? " has-away" : "") + '" aria-hidden="true"' + (cover ? ' style="--away:url(' + cover + ')"' : "") + "></div>";
    var card = "";
    if (ui.lastCard && !fg.done) card = '<div class="sd-tcard' + (ui.landing ? " is-landing" : "") + '" id="sd-tcard">' + cardFace(ui.lastCard.id, ui.lastCard.up, { gr: ui.lastCard.gr, cls: "sd-tc" }).replace(/^<button/, "<div").replace(/<\/button>$/, "</div>") + "</div>";
    else card = '<div class="sd-tcard is-empty" id="sd-tcard"></div>';
    h += '<div class="df-stage sd-fstage' + (ui.enter ? " enter" : "") + '" data-venue="' + venue + '">' +
      (P ? v3Rig(state, fg, F, base, card, P) : LD.seatStage({ opp: LD.seatOppHtml(F.art, base, POSES.concat(F.paid ? ["paid"] : [])), card: card, youId: "sc-you", hands: "dip" })) + "</div>";
    h += LD.seatHud(state, { fight: fg, menu: false, nets: false }).replace('class="sd-menu"', 'class="sd-menu" id="df-help" aria-label="How fights work"').replace(' aria-label="Menu"', "");
    /* the plaque: who, role, Rules ▾ (boss / hardened rules folded in), round, gallery */
    var g = Math.max(-3, Math.min(3, fg.gal | 0)), gal = '<span class="df-gal sd-gal" role="meter" aria-label="Gallery ' + (g > 0 ? "+" : "") + g + '" aria-valuemin="-3" aria-valuemax="3" aria-valuenow="' + g + '"><small>Them</small>';
    for (var gi = -3; gi <= 3; gi++) gal += '<i class="' + (gi === 0 ? "mid " : "") + (gi === g ? "on" : (gi < 0 && g <= gi) || (gi > 0 && g >= gi) ? "lit" : "") + '"></i>';
    gal += "<small>You</small></span>";
    var rzOn = fg.res && !fg.done, B = rzOn && LD.resBadges ? LD.resBadges(fg) : [];
    var rules = B.length ? '<button type="button" class="mk-rh" id="sd-rules" aria-expanded="' + (ui.rzAll ? "true" : "false") + '" aria-label="' + esc(rzTagText(fg)) + ", " + B.length + '. Tap to open"><span class="ic" aria-hidden="true">' +
      B.map(function (b) { return '<i class="k-' + b.k + '">' + b.ico + "</i>"; }).join("") + "</span><b>Rules<u>▾</u></b></button>" : "";
    var plaqueH = '<div class="sd-fhead"><span class="sd-plaque' + (rules ? " has-rules" : "") + '"><span class="sd-who"><b>' + esc(F.who) + (fg.cb ? ' <i title="A familiar face">★</i>' : "") + "</b><em>" + esc(F.role) + "</em></span>" + rules +
      '<span class="sd-round" aria-label="Round ' + Math.min(fg.round, fg.rounds) + " of " + fg.rounds + '"><b>' + Math.min(fg.round, fg.rounds) + "<i>/" + fg.rounds + "</i></b>" + gal + "</span></span>" +
      ((levHtml(fg) || stHtml(fg)) ? '<span class="df-w1meta">' + levHtml(fg) + stHtml(fg) + "</span>" : "") + "</div>";
    var rzSheetH = rzOn ? rzSheet(fg, ui) : "";
    if (rzSheetH) h += rzSheetH;
    if (ui.rzAll && B.length && !rzSheetH) h += '<div class="rz-scrim" id="sd-rules-x" aria-hidden="true"></div><div class="sd-rsheet" role="dialog" aria-label="' + esc(rzTagText(fg)) + '"><h6><span>' + esc(rzTagText(fg)) + (fg.res.t ? " · " + esc(fg.res.t) : "") + "</span><span>tap a rule for details</span></h6>" + rzRow(fg, ui, false) + "</div>";
    var bt = F.opp && !(ui.cap && ui.cap.t && !fg.done) ? bubbleText(state, fg, ui) : null;
    if (ko && F.opp) bt = { t: LD.oppLine(fg, "end"), k: "end" };
    if (fg.cb && !fg.done && fg.round === 1 && !fg.played && !ui.cbHide) {
      var cb = fg.cb, im = cb.art ? "assets/fight/" + cb.art + ".webp" : "";
      h += '<div class="sd-cb' + (cb.inset ? " is-witness" : "") + '" id="sc-cb" role="note"><small>★ A familiar face ★</small>' + (im ? '<img src="' + im + '" alt="" draggable="false">' : "") +
        "<b>" + esc(cb.who) + "</b><q>" + esc(cb.line) + "</q><em>" + esc(cb.effect) + '</em><button type="button" class="sd-cb-ok" id="sc-cb-ok">Face them ▸</button></div>';
    }
    h += '<div class="sd-talk">';
    if (bt && bt.t) h += '<button type="button" class="sd-bubble k-' + bt.k + (ui.talkOpen ? " open" : "") + '" id="sc-bubble" role="status" aria-live="polite"><span class="sd-btxt"><b class="sd-sr">' + esc(F.who) + ": </b>" + esc(bt.t) + "</span></button>";
    else if (ui.cap && ui.cap.t && !fg.done) h += '<div class="sd-bubble k-cap" id="sc-cap" role="note"><span>' + esc(ui.cap.t) + "</span></div>";
    h += "</div>";
    if (it) {
      var thr = it.through, pk = LD.fightPeek ? LD.fightPeek(state) : null, mn = METER_NAME[it.meter] || it.meter, rider = LD.riderFor(it);
      var warn = C && C.warn, hitN = C ? C.hit : thr;
      var more = '<p><b>' + esc(it.label) + "</b>: " + it.n + " → " + esc(mn) + (it.meter === "collapse" ? " ×½" : "") + "</p>" +
        "<p>" + esc(LD.TERM.block) + " " + it.block + " · <b>" + thr + "</b> through</p>" +
        (it.rtext ? "<p><b>" + esc(it.rtext) + "</b></p>" : "") + (it.notes.length ? "<p>" + esc(it.notes.join(" · ")) + "</p>" : "") +
        (C ? "<p>Hits land at the end of the round: −" + hitN + " Composure" + (C.tut ? " (this first knock can't knock you out)" : C.lethal ? ". That would knock you out." : ".") + "</p>" : "") +
        (pk ? "<p>Then: " + esc(pk.label) + " " + pk.n + "</p>" : "");
      h += '<div class="df-intent sd-intent sd-slip m-' + it.meter + (thr ? "" : " blocked") + (ui.slipOpen ? " is-open" : "") + '" id="df-intent" aria-live="polite"><span class="sd-sr">' + esc(F.short) + " will " + esc(it.label) + ". </span>" +
        '<span class="mk-sl"><span class="mk-sl-n">' + esc(it.label) + (F.opp && F.opp.sig === it.k ? ' <i title="Signature move">★</i>' : "") + "</span>" +
        '<span class="mk-sl-m">' + it.n + ' → <span class="mi" style="background:' + (V3_MC[it.meter] || "#7a2c28") + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + (V3_ICO[it.meter] || V3_ICO.collapse) + "</svg></span>" + esc(mn) + (it.meter === "collapse" ? " ×½" : "") + "</span>" +
        '<span class="mk-sl-t">through <b>' + thr + "</b></span>" +
        (C ? '<span class="mk-sl-c' + (warn ? " ko" : "") + (hitN ? "" : " zero") + '">' + (warn ? "KO · " : "") + (hitN ? "−" + hitN : "0") + " Composure</span>" : "") +
        (C && ui.learn ? '<span class="mk-sl-l">' + (C.tut ? "Lands at round end · this one can't KO you" : "Lands at round end · 0 = knocked out") + "</span>" : "") +
        (rider ? '<span class="mk-sl-r' + (it.rider && it.at && thr >= it.at ? " live" : "") + '">' + esc(rider) + "</span>" : "") +
        '<span class="mk-sl-more">' + more + "</span>" +
        '<button type="button" class="mk-sl-plus" id="sd-slip-x" aria-expanded="' + (ui.slipOpen ? "true" : "false") + '" aria-label="' + (ui.slipOpen ? "Close the full intent" : "Open the full intent") + '"><i aria-hidden="true">+</i></button></span>' +
        (ui.slipOpen ? '<button type="button" class="sd-slip-ok" id="sd-slip-ok">Got it</button>' : "") + "</div>";
      if (ui.slipOpen) h += '<div class="sd-slip-scrim" id="sd-slip-scrim" aria-hidden="true"></div>';
    }
    var pileN = fg.done ? f.deck.length : fg.draw.length;
    h += '<div class="sd-fdock' + (fg.done ? " is-out" : "") + '">';
    if (fg.done) {
      h += plaqueH;
      var d = fg.done, L = d.leaks, bits = [];
      if (L.cash) bits.push("−$" + L.cash + "M"); if (L.unrest) bits.push("unrest +" + L.unrest); if (L.collapse) bits.push("collapse +" + L.collapse); if (L.heat) bits.push("Heat +" + L.heat);
      var O2 = F.opp, remember = O2 && !O2.boss && O2.act < 3 && how !== "walked", aside = LD.execAside ? LD.execAside(state) : null;
      var stampT = ko ? LD.OUT_LABEL.ko : (out && LD.OUT_LABEL && LD.OUT_LABEL[out]) || LD.HOW_LABEL[how] || (d.win ? "Deal closed" : d.settled ? "Settled" : "They got through");
      var title = ko ? (venue === "away" ? "You were shown out" : "They rattled you") : (d.win ? "You won the room" : d.settled ? "Settled for $" + d.cost + "M" : "They got through") + (remember ? " · They'll remember this" : "");
      var sub = ko ? (venue === "away" ? (F.place ? "At " + F.place.replace(/^The /, "the ") + ", " + F.who + " has the room." : F.who + " has the room.") + " You blinked first." : "Composure gone. " + F.short + " walks out with what they came for.")
        : O2 && out && LD.OUT_NOTE && LD.OUT_NOTE[out] ? LD.OUT_NOTE[out] : how === "walked" && O2 ? F.short + " walks out with what they came for." : "";
      var notes = d.win ? (d.notes.length ? d.notes : ["The deal closes."]) : d.settled ? ["No bonus, no more damage."].concat(d.notes) : ["The deal still signs."].concat(d.notes);
      h += '<div class="df-result sd-result ' + (d.win ? "win" : d.settled ? "settled" : "lost") + (ko ? " ko" : "") + '" role="status"><i class="sd-stamp h-' + (how || "lost") + (out ? " o-" + out : "") + (ko ? " o-ko" : "") + '">' + esc(stampT) + "</i>" +
        "<b>" + esc(title) + "</b>" + (sub ? "<em>" + esc(sub) + "</em>" : "") + (aside && !ko ? '<q class="sc-aside">' + esc(aside.t) + "</q>" : "") +
        '<span class="sd-chips">' + notes.filter(Boolean).map(function (n) { return '<span class="sd-chip good">' + esc(n) + "</span>"; }).join("") +
        (bits.length ? '<span class="sd-chip bad df-leaks">This fight cost you: ' + esc(bits.join(", ")) + "</span>" : "") + (ko && fg.comp ? '<span class="sd-chip bad">Composure 0/' + fg.comp.max + "</span>" : "") + "</span>" +
        '<span class="sd-rfoot"><button type="button" class="sd-pile" id="df-deck" aria-label="Your deck, ' + pileN + ' cards. Open the deck list"><img src="assets/ui/card-back.webp" alt="" draggable="false"><em>' + pileN + "</em></button>" +
        '<button type="button" class="btn btn-coral df-close" id="df-close">' + LD.fightLeaveLabel(fg) + "</button></span></div>";
    } else {
      var sc = LD.fightSettleCost(state), noSet = LD.ladderNoSettle && LD.ladderNoSettle(state), broke = state.cash < sc, money = "$" + sc + "M";
      h += '<div class="sd-acts">' +
        (noSet ? '<span class="sd-noset" aria-hidden="true"></span>' :
          '<button type="button" class="sd-cashbtn df-settle" id="df-settle"' + (broke ? " disabled" : "") + ' aria-label="' + esc("Settle " + money + ". " + (broke ? "Not enough cash" : "Pay it off")) + '">' + V3_CASH + '<span class="mk-tx"><b class="cs-band">Settle</b><small>' + money + "</small></span></button>") +
        '<span class="sd-inf" aria-label="Influence ' + fg.inf + " of " + LD.DOOR.INF + '">';
      for (var i = 0; i < Math.max(fg.inf, LD.DOOR.INF); i++) h += '<i class="' + (i < fg.inf ? "on" : "") + '"></i>';
      h += "<b>" + fg.inf + "/" + LD.DOOR.INF + '</b></span><button type="button" class="sd-pile" id="df-deck" aria-label="Draw pile, ' + pileN + ' cards left. Open the deck list"><img src="assets/ui/card-back.webp" alt="" draggable="false"><em>' + pileN + "</em></button>" +
        '<button type="button" class="sd-bellbtn df-end' + (ui.endArmed ? " armed" : "") + '" id="df-end" aria-label="' + esc(ui.endArmed ? "This ends the round and knocks you out. Tap again to end it" : "End round" + (it ? (it.through ? ". " + it.label + " hits " + it.through : ". Fully guarded") : "") + (fg.round >= fg.rounds ? ", last round" : "")) + '">' + V3_BELL +
        '<span class="mk-tx"><b>' + (ui.endArmed ? "KO · tap again" : "End round") + "</b><small>" + (it ? (it.through ? esc(it.label) + " hits " + it.through : "Fully guarded") : "") + (fg.round >= fg.rounds ? " · last" : "") + "</small></span></button></div>";
      h += plaqueH;
      h += '<div class="df-hand sd-fhand" role="group" aria-label="Your hand" style="--n:' + Math.max(1, fg.hand.length) + '">';
      fg.hand.forEach(function (u, k) {
        var ci = LD.fightCardInfo(state, u); if (!ci) return;
        h += cardFace(ci.id, ci.up, handOpts(ci, { attrs: ' data-u="' + u + '" style="--c:' + k + '"', cls: ui.flashU === u ? "pop" : "" }));
      });
      if (!fg.hand.length) h += '<p class="sd-empty">No cards left. End the round.</p>';
      h += "</div>";
      if (C) h += v3Bar(C);
    }
    h += "</div>";
    h += '<div class="sd-log df-log" id="df-log" aria-live="polite">' + esc(ui.log || "") + "</div>";
    h += '<div class="fx" id="df-fx" aria-hidden="true"></div>';
    return h + "</div>";
  };
  LD.renderReward = function (state, ui) {
    ui = ui || {};
    var f = state.fy, r = f.reward; if (!r) return "";
    var lf = r.from || {}, E = LD.ENCOUNTERS[lf.enc] || { name: "The door" }, LO = lf.opp && LD.oppById ? LD.oppById(lf.opp) : null;
    var head = '<header class="rw-head"><small>' + (lf.how && LD.HOW_LABEL[lf.how] ? LD.HOW_LABEL[lf.how].charAt(0) + LD.HOW_LABEL[lf.how].slice(1).toLowerCase() + " · " : lf.win ? "Won · " : lf.settled ? "Settled · " : "Lost · ") + esc(LO ? LO.who : E.name) + " · Q" + (lf.q || state.turn) + "</small>";
    var h = '<div class="rw-in">';
    if (!r.itemDone && r.item) {
      var it = LD.itemById(r.item), full = f.drawer.length >= f.dcap;
      h += head + "<h2>Loot on the desk</h2></header>";
      h += '<div class="rw-item r-' + String(it.r).toLowerCase() + '"><span class="rw-ico" aria-hidden="true">' + IA(it) + "</span><b>" + esc(it.name) + "</b><span>" + esc(it.text || "") + "</span><em>Briefcase " + f.drawer.length + "/" + f.dcap + "</em></div>";
      if (full && ui.replaceItem) {
        h += '<p class="rw-q">Briefcase full. Sell one to make room:</p><div class="rw-minis">';
        f.drawer.forEach(function (d) { var x = LD.itemById(d.id); h += '<button class="fy-mini" data-isell="' + d.id + '"><span>' + IA(x) + "</span><b>" + esc(x.name) + "</b><em>Sell $" + LD.ITEM_SELL[x.r] + "M</em></button>"; });
        h += "</div>";
        h += '<div class="rw-foot"><button class="btn" id="rw-back">Back</button></div>';
      } else h += '<div class="rw-foot"><button class="btn" id="rw-sell">Sell for $' + LD.ITEM_SELL[it.r] + 'M</button><button class="btn btn-coral" id="rw-keep">' + (full ? "Keep (swap one)" : "Into the briefcase") + "</button></div>";
      return h + "</div>";
    }
    if (!r.assetDone && r.asset) {
      var wallFull = LD.fySlotsUsed(state) >= f.cap;
      h += head + "<h2>" + (r.why === "boss" ? "Boss beaten: frame an Asset" : r.why === "elite" ? "The Hearing is over: frame an Asset" : lf.q === 1 ? "Your first trophy: frame an Asset" : "A new act: frame an Asset") + "</h2><p class=\"rw-sub\">Wall " + LD.fySlotsUsed(state) + "/" + f.cap + (wallFull ? " · full: pick one to take down (+$" + LD.FY.DIVEST_CASH + "M)" : "") + "</p></header>";
      if (ui.replaceFor) {
        h += '<div class="rw-minis">';
        f.hand.forEach(function (c) { var a = LD.assetById(c.id); if (!a) return; h += '<button class="fy-mini" data-areplace="' + a.id + '"><span>' + IA(a) + "</span><b>" + esc(a.name) + "</b><em>" + esc(a.text) + "</em></button>"; });
        h += '</div><div class="rw-foot"><button class="btn" id="rw-back">Back</button></div>';
        return h + "</div>";
      }
      h += '<div class="rw-assets">';
      r.asset.forEach(function (id) { var a = LD.assetById(id); if (!a) return;
        h += '<button class="fy-card rw-asset r-' + String(a.r).toLowerCase() + '" data-asset="' + id + '"><span class="fy-ico" aria-hidden="true">' + IA(a) + '</span><span class="fy-txt"><b>' + esc(a.name) + "</b><em><i class=\"fy-gem\"></i>" + ({ C: "Common", U: "Uncommon", R: "Rare", L: "Legendary" })[a.r] + '</em><span class="fy-eff">' + esc(a.text) + "</span></span></button>"; });
      h += '</div><div class="rw-foot"><button class="btn" id="rw-apass">Pass</button></div>';
      return h + "</div>";
    }
    /* Cards */
    h += head + "<h2>" + (r.rare ? "A rare pick" : "Add a card") + '</h2><p class="rw-sub">Deck ' + f.deck.length + " cards" + (r.rider ? " · ⚠ activist rider: taking a card adds a curse" : "") + (lf.win || lf.settled ? "" : " · lost fights offer 2") + "</p></header>";
    if (ui.shredding) {
      h += '<p class="rw-q">Shred one card for $' + LD.shredCost(state) + 'M:</p><div class="rw-deck">';
      f.deck.forEach(function (c) { var why = LD.shredBlock(state, c.u); h += cardFace(c.id, c.up, { gr: c.gr, attrs: ' data-shred="' + c.u + '"', why: why, cls: "chip" }); });
      h += '</div><div class="rw-foot"><button class="btn" id="rw-back">Back</button></div>';
      return h + "</div>";
    }
    if (ui.upgrading) {
      h += '<p class="rw-q">Upgrade one card (once per card):</p><div class="rw-deck">';
      f.deck.forEach(function (c) { var why = LD.upgradeBlock(state, c.u); if (LD.isCurse(c.id)) return; h += cardFace(c.id, c.up, { gr: c.gr, attrs: ' data-upg="' + c.u + '"', why: why, cls: "chip" }); });
      h += '</div><div class="rw-foot"><button class="btn" id="rw-back">Back</button></div>';
      return h + "</div>";
    }
    h += '<div class="rw-cards">';
    r.cards.forEach(function (id) { var gr = (f.grades && f.grades[id]) || 0; h += cardFace(id, 0, { gr: gr, attrs: ' data-card="' + id + '"', cls: "big" + (ui.sel === id ? " sel" : "") }); });
    h += "</div>";
    var scost = LD.shredCost(state), canShred = state.cash >= scost && f.deck.length > 6;
    h += '<div class="rw-foot">' +
      (f.rerolls > 0 ? '<button class="btn" id="rw-reroll">Reroll (' + f.rerolls + ")</button>" : "") +
      (f.upTokens > 0 ? '<button class="btn" id="rw-upg">Upgrade (' + f.upTokens + ")</button>" : "") +
      '<button class="btn" id="rw-shred"' + (canShred ? "" : " disabled") + ">Shred a card $" + scost + "M</button>" +
      '<button class="btn" id="rw-skip">Skip +$' + (f.skipCash || LD.DOOR.SKIP) + "M</button>" +
      '<button class="btn btn-coral" id="rw-take"' + (ui.sel ? "" : " disabled") + ">" + (ui.sel ? "Take " + esc(LD.cardDef(ui.sel).name) : "Pick a card") + "</button></div>";
    return h + "</div>";
  };
  LD.renderDeck = function (state, ui) {
    ui = ui || {};
    var f = state.fy; if (!f || !f.deck) return "";
    var h = '<div class="dk-in"><header class="rw-head"><small>Your deck · ' + f.deck.length + " cards" + (f.upTokens ? " · " + f.upTokens + " upgrade" + (f.upTokens > 1 ? "s" : "") : "") + (f.freeShreds ? " · " + f.freeShreds + " free shred" + (f.freeShreds > 1 ? "s" : "") : "") + "</small><h2>Deck and fixers</h2></header>";
    h += '<div class="dk-fixers">';
    f.fixers.forEach(function (r) { var x = LD.fixerById(r.id); if (!x) return;
      h += '<div class="dk-fixer"><span class="dk-fi" aria-hidden="true">' + IA(x) + "</span><div><b>" + esc(x.name) + "</b><em>" + esc(x.t + " · " + x.role + " · $" + x.pay + "M/Q") + '</em><span class="dk-heat">Heat ' + "🔥".repeat(r.heat || 0) + (r.heat ? "" : "0") + "/3" + (f.hearing === r.id ? " · Hearing due" : "") + "</span></div>" +
        (f.fixers.length > 1 ? '<button class="btn dk-fire" data-fire="' + r.id + '">Let go</button>' : "") + "</div>"; });
    h += "</div>";
    var mode = ui.mode || "";
    if (mode) h += '<p class="rw-q">' + (mode === "shred" ? "Tap a card to shred it (free)." : "Tap a card to upgrade it.") + "</p>";
    h += '<div class="dk-cards">';
    var order = f.deck.slice().sort(function (a, b) { var A = LD.cardDef(a.id), B = LD.cardDef(b.id); return (A.t === "Curse") - (B.t === "Curse") || A.name.localeCompare(B.name); });
    order.forEach(function (c) {
      var why = mode === "shred" ? LD.shredBlock(state, c.u) : mode === "upgrade" ? LD.upgradeBlock(state, c.u) : null;
      h += cardFace(c.id, c.up, { gr: c.gr, tag: mode ? "button" : "div", attrs: mode ? ' data-dk="' + c.u + '"' : "", why: why, cls: "mini" });
    });
    h += "</div></div>";
    return h;
  };
  /* MG-23: the help sheet names the real price (SETTLE(r) by rung), drops Settle on bosses, and explains Composure */
  function settleHelp(state) {
    var fg = state && state.fy && state.fy.fight, noSet = fg && LD.ladderNoSettle && LD.ladderNoSettle(state);
    if (noSet) return '<li><span class="fy-ico">🤝</span><div><b>No settling here</b><span>A boss won\'t take cash to go away: win the room or take the hit. Losing still signs the deal, but the region takes stress.</span></div></li>';
    var now = fg && !fg.done && LD.fightSettleCost ? " Right now it costs $" + LD.fightSettleCost(state) + "M." : "";
    var per = LD.settleRateFor ? LD.settleRateFor(state) : LD.DOOR.SETTLE;
    return '<li><span class="fy-ico">🤝</span><div><b>Settle or lose</b><span>' + (per === LD.DOOR.SETTLE ? "Settle pays $" + per + "M per Scrutiny left" : "Settle buys out the Scrutiny left (the price is on the plate)") + " and ends it with no more damage." + now + " Losing still signs the deal, but the region takes stress.</span></div></li>";
  }
  function compHelp(state) {
    var fg = state && state.fy && state.fy.fight; if (!fg || !fg.comp) return "";
    return '<li><span class="fy-ico">😤</span><div><b>Composure ' + fg.comp.cur + "/" + fg.comp.max + "</b><span>What you can take. Whatever gets through your " + esc(LD.TERM.block) + " at the end of a round hits it too. At 0 you're knocked out and the fight is lost" + (fg.comp.tut ? " (not on this first knock)" : "") + ". The bar's ghost shows the next hit; red means it would knock you out, and End round then asks twice.</span></div></li>";
  }
  LD.fightHelpHtml = function (state) {
    var T = state && LD.execTraits ? LD.execTraits(state.executiveId) : null;
    return '<div class="fy-explain"><h2>Door fights</h2><ul class="fy-list">' +
      '<li><span class="fy-ico">👥</span><div><b>The Gallery</b><span>The crowd meter under Scrutiny. Shame, Rumour, Crowd and Favour cards win it; Debt and Precarity lose it, and so do hard hits that get through. With the room at +2 their moves land 2 softer; against you, 2 harder.</span></div></li>' +
      '<li><span class="fy-ico">🎭</span><div><b>How you win matters</b><span>The pressure that did most of the work picks the ending: Debt buys them, Legal breaks them, Shame with the room on your side exposes them. Win with the room against you and you make a martyr.</span></div></li>' +
      (T ? '<li><span class="fy-ico">🪞</span><div><b>' + esc(T.good.name) + " · " + esc(T.bad.name) + "</b><span>" + esc(T.good.text) + " " + esc(T.bad.text) + "</span></div></li>" : "") +
      '<li><span class="fy-ico">🎯</span><div><b>Win: Scrutiny to 0</b><span>Pressure cards lower Scrutiny. Hit 0 and they leave. Each encounter pays a bonus.</span></div></li>' +
      '<li><span class="fy-ico">🛡️</span><div><b>Guard against the intent</b><span>The badge shows what lands when you end the round, and on which meter. Deniability builds your Guard, which cancels it point for point.</span></div></li>' +
      '<li><span class="fy-ico">◆</span><div><b>3 Influence a round</b><span>Cards cost ◆ (some cost cash). 5 cards a round. Unplayed cards go to the discard.</span></div></li>' +
      settleHelp(state) + compHelp(state) +
      '<li><span class="fy-ico">🃏</span><div><b>Then a reward</b><span>Pick a card, shred one, or skip for cash. Fixers bring their own cards. Curses clog your hand until shredded.</span></div></li></ul></div>';
  };

  /* ---------- The Card File (MG-14 phases 1–2) ----------
     Deck strip on top (2 locked fixer cards + 8 slots, + the Lv3 signature copy), cost curve and rarity counts, sort + filter chips,
     the collection grid, a bottom sheet with Add / Remove / Buy / Upgrade, and the upgrade sheet (before → after, ★ pips, cost).
     Tap only: no hover, no drag. Cards are the game's own .dc faces; a Grade only adds pips, a gold rim and the coloured number. */
  var CF_SORTS = [["cost", "Cost"], ["type", "Type"], ["rarity", "Rarity"], ["name", "Name"], ["pressure", "Pressure"], ["grade", "Grade"]];
  var CF_FILTERS = [["all", "All"], ["t:Shared", "Shared"], ["t:Silent", "Silent"], ["t:Lobbyist", "Lobbyist"], ["t:Lawyer", "Lawyer"], ["t:PR", "PR"], ["t:Fellow", "Fellow"],
    ["r:C", "Common"], ["r:U", "Uncommon"], ["r:R", "Rare"], ["deck", "In deck"], ["buy", "To buy"], ["up", "Upgradable"]];
  var CF_RANK = { S: 0, C: 1, U: 2, R: 3 }, CF_TORD = ["Shared", "Silent", "Lobbyist", "Lawyer", "PR", "Fellow"];
  function cfCost(id) { var o = LD.cardValues(id, 0); return o.cash ? 9 : o.cost | 0; }
  function cfSigCards(execId) { var x = LD.FIXERS.filter(function (f) { return f.sig === execId; })[0] || LD.FIXERS[0]; return { fixer: x, cards: x.cards.slice(0, 2) }; }
  LD.cfSigCards = cfSigCards;
  /* The Lv3+ perk: a second copy of the signature card rides on top of the 10. */
  function cfBonus(meta, execId) { return LD.execLevel && LD.execLevel(meta, execId) >= 3 ? cfSigCards(execId).cards[0] : null; }
  LD.cfBonus = cfBonus;
  function cfCurve(meta, ids) {
    var b = { "0": 0, "1": 0, "2": 0, "3": 0, "$": 0 }, P = 0, D = 0;
    ids.forEach(function (id) { var o = LD.cardValues(id, 0, LD.cardGrade(meta, id)); if (!o) return; if (o.cash) b.$++; else b[String(Math.min(3, o.cost | 0))]++; P += o.p || 0; D += o.d || 0; });
    return { b: b, p: P, d: D };
  }
  function cfSummary(meta, slots, locked) {
    var c = cfCurve(meta, locked.concat(slots)), mx = 1, rar = { U: 0, R: 0 };
    Object.keys(c.b).forEach(function (k) { mx = Math.max(mx, c.b[k]); });
    slots.forEach(function (id) { var d = LD.cardDef(id); if (d && rar[d.r] != null) rar[d.r]++; });
    var h = '<div class="cf-sum"><div class="cf-curve" role="img" aria-label="Cost curve: ' + ["0", "1", "2", "3"].map(function (k) { return c.b[k] + " at " + k + (k === "3" ? "+" : "") + "◆"; }).join(", ") + ", " + c.b.$ + ' cost cash"><small>Cost</small>';
    ["0", "1", "2", "3", "$"].forEach(function (k) { h += '<span class="cf-bar"><b>' + c.b[k] + '</b><span class="cf-tr"><i style="height:' + Math.round(c.b[k] * 100 / mx) + '%"></i></span><em>' + (k === "$" ? "$" : k === "3" ? "3+" : k + "◆") + "</em></span>"; });
    h += "</div>";
    h += '<div class="cf-tot"><span class="cf-p">Pressure <b>' + c.p + '</b></span><span class="cf-d">Deniability <b>' + c.d + "</b></span></div>";
    h += '<div class="cf-rar"><span class="cf-r' + (rar.R >= LD.CF.RARITY_CAP.R ? " full" : "") + '">Rare <b>' + rar.R + "/" + LD.CF.RARITY_CAP.R + '</b></span><span class="cf-u' + (rar.U >= LD.CF.RARITY_CAP.U ? " full" : "") + '">Uncommon <b>' + rar.U + "/" + LD.CF.RARITY_CAP.U + "</b></span></div>" + cfPower(meta, slots, locked) + "</div>";
    return h;
  }
  /* MG-14 P5: deck power meter and the Board Scrutiny it brings (bands from LD.BS). */
  function cfPower(meta, slots, locked) {
    if (!LD.deckPower || !LD.BS) return "";
    var dp = LD.deckPower(locked.concat(slots), LD.gradesFor ? LD.gradesFor(meta) : {}), bs = LD.bsOfDp(dp), mx = LD.BS.MAX_DP, pay = Math.round(LD.BS.PAY * bs * 100);
    var h = '<div class="cf-bs bs' + bs + '"><div class="cf-bs-k"><span>Deck power <b>' + dp + '</b></span><span class="cf-bs-t">Board Scrutiny <b>▲' + bs + "</b>" + (pay ? " · +" + pay + "% Dividends" : " · no bonus") + "</span></div>" +
      '<div class="cf-bs-bar" role="meter" aria-label="Deck power ' + dp + ", Board Scrutiny " + bs + '" aria-valuemin="0" aria-valuemax="' + mx + '" aria-valuenow="' + Math.min(dp, mx) + '"><i style="width:' + Math.round(100 * Math.min(dp, mx) / mx) + '%"></i>';
    LD.BS.BANDS.forEach(function (x, k) { h += '<em style="left:' + Math.round(100 * x / mx) + '%" class="' + (bs > k ? "on" : "") + '">▲' + (k + 1) + "</em>"; });
    h += "</div><small class=\"cf-bs-n\">" + esc(bs ? "Stronger decks meet hardened faces with resistances, and pay more." : "Today's Board. Upgrades and rarer cards raise Board Scrutiny.") + "</small></div>";
    return h;
  }
  LD.cfPower = cfPower;
  function cfMatches(meta, id, filt, inDeck) {
    var d = LD.cardDef(id);
    if (!filt || filt === "all") return true;
    if (filt === "deck") return inDeck[id] > 0;
    if (filt === "buy") return LD.cfSeen(meta, id) && LD.cfOwned(meta, id) < LD.cfCap(id) && LD.cardPrice(id) > 0;
    if (filt === "up") return LD.upgradeQuote(meta, id).ok;
    if (filt.indexOf("t:") === 0) return d.t === filt.slice(2);
    if (filt.indexOf("r:") === 0) return d.r === filt.slice(2) || (filt === "r:C" && d.r === "S");
    return true;
  }
  function cfSort(meta, ids, sort) {
    var name = function (id) { return LD.cardDef(id).name; };
    return ids.slice().sort(function (a, b) {
      var A = LD.cardDef(a), B = LD.cardDef(b), k = 0;
      if (sort === "type") k = CF_TORD.indexOf(A.t) - CF_TORD.indexOf(B.t);
      else if (sort === "rarity") k = (CF_RANK[A.r] | 0) - (CF_RANK[B.r] | 0);
      else if (sort === "grade") k = LD.cardGrade(meta, b) - LD.cardGrade(meta, a);
      else if (sort === "pressure") { var pa = LD.cardPressure(a) || "zz", pb = LD.cardPressure(b) || "zz"; k = pa < pb ? -1 : pa > pb ? 1 : 0; }
      else if (sort === "cost") k = cfCost(a) - cfCost(b);
      return k || name(a).localeCompare(name(b));
    });
  }
  function cfFace(meta, id, opts) { opts.gr = LD.cardGrade(meta, id); return cardFace(id, 0, opts); }
  function cfPips(g, next) { var h = '<span class="cf-pips" aria-label="Grade ' + g + ' of 3">'; for (var i = 1; i <= 3; i++) h += '<i class="' + (i <= g ? "on" : "") + (next && i === g ? " new" : "") + '">★</i>'; return h + "</span>"; }
  function upLine(q) { return q.max ? "★3 · fully graded" : "Upgrade to ★" + q.next; }
  function cfSheet(meta, ui, execId, slots, locked) {
    var id = ui.sel; if (!id || !LD.cardDef(id)) return "";
    var d = LD.cardDef(id), isLocked = ui.selSlot != null && ui.selSlot < 0;
    var own = LD.cfOwned(meta, id), cap = LD.cfCap(id), used = slots.filter(function (x) { return x === id; }).length, price = LD.cardPrice(id), seen = LD.cfSeen(meta, id), g = LD.cardGrade(meta, id);
    var q = LD.upgradeQuote(meta, id);
    var h = '<div class="cf-scrim" data-cf-close="1" aria-hidden="true"></div><section class="cf-sheet" role="dialog" aria-label="' + esc(d.name) + '">';
    h += '<button type="button" class="cf-x" data-cf-close="1" aria-label="Close">×</button>';
    h += '<div class="cf-sh-card">' + cfFace(meta, id, { tag: "div" }) + "</div><div class=\"cf-sh-body\">";
    h += '<b class="cf-sh-name">' + esc(d.name) + (g > 1 ? " " + cfPips(g) : "") + "</b><span class=\"cf-sh-type\">" + esc((LD.PRESSURE_LABEL[LD.cardPressure(id)] ? LD.PRESSURE_LABEL[LD.cardPressure(id)] + " · " : "") + d.t + " · " + (RAR_NAME[d.r] || "")) + "</span>";
    h += '<p class="cf-sh-txt">' + esc(LD.cardText(id, 0, g)) + "</p>";
    var why = "", upBtn = "";
    if (LD.cfEligible(id) && (own || isLocked)) upBtn = '<button type="button" class="cf-btn upg" data-cf-up="' + id + '"' + (q.max ? " disabled" : "") + "><b>" + (q.max ? "★★★" : "Upgrade ★" + q.next) + "</b><small>" + (q.max ? "fully graded" : q.total + " ◈" + (q.dups ? " · " + q.dups + " duplicate" + (q.dups > 1 ? "s" : "") : "")) + "</small></button>";
    if (isLocked) {
      var sg = cfSigCards(execId);
      h += '<p class="cf-sh-own">🔒 Comes with ' + esc(sg.fixer.name) + ", " + esc(LD.execById(execId).name.replace(/^Dr\.\s*/, "").split(" ")[0]) + "'s signature fixer. Always in the deck.</p>";
      if (upBtn) h += '<div class="cf-acts">' + upBtn + "</div>";
    } else {
      h += '<p class="cf-sh-own"><b>' + used + "/" + own + "</b> in deck · you own " + own + " · max " + cap + " per deck" + ((meta.cardDups && meta.cardDups[id]) ? " · " + meta.cardDups[id] + " duplicate" + (meta.cardDups[id] > 1 ? "s" : "") : "") + "</p>";
      var acts = "";
      var canAdd = own > used && used < cap;
      if (!LD.cfEligible(id)) why = "This card only turns up during a run.";
      else if (!own && !seen) why = "Not filed yet: pick it from a reward in a run, then buy more copies here.";
      if (LD.cfEligible(id) && (own || seen)) {
        var tryAdd = canAdd ? LD.editDeck(meta, execId, { kind: "add", id: id }) : null;
        var addWhy = !canAdd ? (own ? "All your copies are in the deck." : "") : (!tryAdd.ok && !tryAdd.needSlot ? tryAdd.error : "");
        acts += '<button type="button" class="cf-btn add" data-cf-add="' + id + '"' + (canAdd && !addWhy ? "" : " disabled") + "><b>+ Add to deck</b>" + (tryAdd && tryAdd.needSlot ? "<small>then tap a card to swap</small>" : "") + "</button>";
        acts += '<button type="button" class="cf-btn rem" data-cf-rem="' + id + '"' + (used && d.r !== "S" ? "" : " disabled") + "><b>− Remove</b>" + (used ? "<small>" + (d.r === "S" ? "starters fill free slots" : "a starter takes the slot") + "</small>" : "") + "</button>";
        if (own < cap && price) acts += '<button type="button" class="cf-btn buy" data-cf-buy="' + id + '"' + (meta.dividends >= price ? "" : " disabled") + "><b>Buy ◈" + price + "</b><small>" + (meta.dividends >= price ? "copy " + (own + 1) + " of " + cap : "you have ◈" + meta.dividends) + "</small></button>";
        acts += upBtn;
        if (addWhy && !why) why = addWhy;
        h += '<div class="cf-acts">' + acts + "</div>";
      }
    }
    if (ui.notice) h += '<p class="cf-why" role="status">' + esc(ui.notice) + "</p>";
    else if (why) h += '<p class="cf-why">' + esc(why) + "</p>";
    return h + "</div></section>";
  }
  /* The upgrade sheet: the card now → the card at the next Grade, ★ pips, what ★3 adds, the price, Upgrade / Close. */
  function cfUpSheet(meta, ui) {
    var id = ui.up, d = LD.cardDef(id); if (!d) return "";
    var q = LD.upgradeQuote(meta, id), g = q.grade, n = Math.min(3, g + 1), pk = LD.GRADE_PERK[LD.gradePerk(id)];
    var h = '<div class="cf-scrim dark" data-cf-upx="1" aria-hidden="true"></div><section class="cf-upsheet" role="dialog" aria-label="Upgrade ' + esc(d.name) + '">';
    h += '<header class="cf-up-h"><h3>Upgrade · ' + esc(d.name) + '</h3><span class="cf-up-bal">Balance ' + (LD.tok ? LD.tok("div") : "◈") + "<b>" + meta.dividends + "</b></span></header>";
    h += '<div class="cf-up-cards"><div class="cf-up-c"><small>Now · ★' + g + "</small>" + cardFace(id, 0, { tag: "div", gr: g }) + '</div><span class="cf-up-arrow" aria-hidden="true">➔</span>' +
      '<div class="cf-up-c next"><small>' + (q.max ? "Fully graded" : "After · ★" + n) + "</small>" + cardFace(id, 0, { tag: "div", gr: q.max ? g : n, cls: "next" }) + "</div></div>";
    h += '<div class="cf-up-mid">' + cfPips(q.max ? g : n, !q.max) + '<p class="cf-up-perk">' + (pk ? "★3 adds: " + esc(d.name) + " " + esc(pk.text) + "." : "") + "</p></div>";
    if (!q.max) {
      h += '<div class="cf-up-cost"><span><b>' + q.div + "</b> ◈ Dividends</span><span><b>" + q.dups + "</b> duplicate" + (q.dups > 1 ? "s" : "") + " (you have " + q.have + ")" +
        (q.buyDups ? '<em>+' + q.buyDups * LD.CF.GRADE.DUP_PRICE + " ◈ for " + (q.buyDups > 1 ? q.buyDups + " missing copies" : "the missing copy") + "</em>" : "") + "</span></div>";
    }
    if (ui.notice) h += '<p class="cf-why" role="status">' + esc(ui.notice) + "</p>";
    if (!q.ok && !q.max && (!ui.notice || q.need)) h += '<p class="cf-why' + (q.need ? " cf-need" : "") + '">' + esc(q.error) + "</p>";
    h += '<div class="cf-up-acts"><button type="button" class="cf-btn gold" id="btn-cf-upgo" data-cf-upgo="' + id + '"' + (q.ok ? "" : " disabled") + "><b>Upgrade</b>" + (q.ok ? "<small>" + q.total + " ◈ total</small>" : q.need ? "<small>Need " + q.need + " ◈ more</small>" : "") + '</button><button type="button" class="cf-btn rem" data-cf-upx="1"><b>Close</b></button></div>';
    return h + "</section>";
  }
  /* 1280×800 side column: what can be graded now, and the deck rules. */
  function cfSide(meta, execId, slots, locked) {
    var ids = []; locked.concat(slots).forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); });
    var ready = ids.filter(function (id) { return LD.upgradeQuote(meta, id).ok; });
    var h = '<aside class="cf-side"><h3 class="cf-plaque"><span>Upgrades</span><small>' + (ready.length ? ready.length + " ready in this deck" : "none affordable yet") + "</small></h3><div class=\"cf-side-list\">";
    ids.slice(0, 6).forEach(function (id) {
      var q = LD.upgradeQuote(meta, id), d = LD.cardDef(id);
      h += '<button type="button" class="cf-side-row' + (q.ok ? " ok" : "") + '" data-cf-up="' + id + '"' + (q.max ? " disabled" : "") + "><b>" + esc(d.name) + "</b>" + cfPips(q.grade) + "<em>" + (q.max ? "★3" : q.total + " ◈") + "</em></button>";
    });
    h += '</div><p class="cf-side-rule">10 cards: 2 from your fixer, 8 you choose. Copies: 4 starters, 2 commons, 1 uncommon or rare. At most 3 uncommons and 1 rare. A Grade lasts across runs and stacks with the run’s + upgrade.</p></aside>';
    return h;
  }
  /* ---------- The Card File as a book (MG-14 book, 2026-12-01) ----------
     A leather ledger on the desk: 8 real card faces a page (a 4+4 spread on wide landscape), coloured index tabs per family,
     search + cost + owned filters, Page n / N, and a deck drawer of slim name bars. Tap a card to add it, a bar to take it out,
     long-press or ⓘ for the big card with Add / Remove / Buy / Upgrade (the existing sheets). Data and rules are unchanged. */
  var CFB_FAMS = ["Shared", "Lobbyist", "Lawyer", "PR", "Fellow", "Silent"];
  var CFB_SHORT = { Shared: "Shared", Lobbyist: "Lobby", Lawyer: "Law", PR: "PR", Fellow: "Fellow", Silent: "Silent" };
  var CFB_OWN = [["all", "All"], ["owned", "Owned"], ["buy", "To buy"]];
  function cfbFirst(ex) { return ex.name.replace(/^Dr\.\s*/, "").split(" ")[0]; }
  function cfbMatch(meta, id, ui) {
    var d = LD.cardDef(id), o = LD.cardValues(id, 0) || {};
    if (ui.cost != null && ui.cost !== "") { var c = o.cash ? 3 : Math.min(3, o.cost | 0); if (String(c) !== String(ui.cost)) return false; }
    if (ui.own === "owned" && !LD.cfOwned(meta, id)) return false;
    if (ui.own === "buy" && !(LD.cfSeen(meta, id) && LD.cfOwned(meta, id) < LD.cfCap(id) && LD.cardPrice(id) > 0)) return false;
    var q = String(ui.q || "").trim().toLowerCase();
    if (q) { if (!LD.cfSeen(meta, id) && !LD.cfOwned(meta, id)) return false; if ((d.name + " " + LD.cardText(id, 0) + " " + d.t).toLowerCase().indexOf(q) === -1) return false; }
    return true;
  }
  /* The book's pages: each family starts a fresh page; the last page is the exec's own (coming) cards. */
  function cfBook(meta, execId, ui) {
    ui = ui || {};
    var pool = LD.cfPool().filter(function (id) { return cfbMatch(meta, id, ui); }), pages = [], tabs = {};
    var per = (ui.perPage | 0) === 4 ? 4 : 8;
    CFB_FAMS.forEach(function (f) {
      var ids = cfSort(meta, pool.filter(function (id) { return LD.cardDef(id).t === f; }), "cost");
      if (!ids.length) return;
      tabs[f] = pages.length;
      for (var i = 0; i < ids.length; i += per) pages.push({ fam: f, ids: ids.slice(i, i + per), n: i / per + 1, of: Math.ceil(ids.length / per) });
    });
    if (!pages.length) pages.push({ fam: "none", ids: [], n: 1, of: 1 });
    tabs.exec = pages.length; pages.push({ fam: "exec", ids: [], n: 1, of: 1 });
    return { pages: pages, tabs: tabs };
  }
  LD.cfBook = cfBook;
  function cfbCell(meta, id, inDeck, ui) {
    var own = LD.cfOwned(meta, id), seen = LD.cfSeen(meta, id), d = LD.cardDef(id), used = inDeck[id] | 0;
    if (!own && !seen) {
      return '<div class="cfb-cell k-unseen"><button type="button" class="cfb-cback" data-cf-unseen="' + id + '" aria-label="Unknown card. Find it in a run to file it"><img src="assets/ui/card-back.webp" alt="" draggable="false"></button><span class="cfb-foot"><span class="cfb-n">?</span></span></div>';
    }
    var kind = own ? "own" : "seen", full = own && used >= Math.min(own, LD.cfCap(id));
    var over = !own ? '<span class="cfb-lock" aria-hidden="true"><i>🔒</i><b>Buy ' + LD.cardPrice(id) + "</b></span>" : used ? '<span class="cfb-in" aria-hidden="true">' + (full ? "All in deck" : used + " in deck") + "</span>" : "";
    var face = cfFace(meta, id, { attrs: ' data-cf-pick="' + id + '" data-cf-lp="' + id + '"', cls: "mini" }).replace(/<\/button>$/, over + "</button>");
    return '<div class="cfb-cell k-' + kind + (full ? " k-full" : "") + (ui.flash === id ? " flash" : "") + '">' + face +
      '<span class="cfb-foot"><span class="cfb-n" aria-label="You own ' + own + '">' + (own ? "x" + own : "—") + '</span><button type="button" class="cfb-i" data-cf-info="' + id + '" aria-label="' + esc(d.name) + ': details, upgrade, buy"><i aria-hidden="true">i</i></button></span></div>';
  }
  function cfbExecPage(meta, execId) {
    var ex = LD.execById(execId), sg = cfSigCards(execId), first = cfbFirst(ex);
    return '<div class="cfb-exec"><img class="cfb-exec-p" src="assets/exec/exec-' + execId + '.webp" alt="" draggable="false"><h4>' + esc(first) + "'s own cards</h4>" +
      '<p class="cfb-soon">Exec cards coming: three signature cards only ' + esc(first) + " can put in a deck.</p>" +
      '<p class="cfb-fixer">Until then ' + esc(sg.fixer.name) + " brings " + sg.cards.map(function (c) { return esc(LD.cardDef(c).name); }).join(" and ") + " to every deck.</p></div>";
  }
  function cfbCurve(meta, ids) {
    var c = cfCurve(meta, ids), mx = 1; ["0", "1", "2", "3", "$"].forEach(function (k) { mx = Math.max(mx, c.b[k]); });
    var h = '<div class="cfb-curve" role="img" aria-label="Cost curve: ' + ["0", "1", "2", "3"].map(function (k) { return c.b[k] + " at " + k + (k === "3" ? "+" : "") + "◆"; }).join(", ") + ", " + c.b.$ + ' cost cash">';
    ["0", "1", "2", "3", "$"].forEach(function (k) { h += '<span class="cfb-cb"><b>' + c.b[k] + '</b><span><i style="height:' + Math.round(c.b[k] * 100 / mx) + '%"></i></span><em>' + (k === "$" ? "$" : k === "3" ? "3+" : k) + "</em></span>"; });
    return h + "</div>";
  }
  function cfbBar(meta, id, n, attrs, cls, tail) {
    var d = LD.cardDef(id), o = LD.cardValues(id, 0, LD.cardGrade(meta, id)) || {}, g = LD.cardGrade(meta, id);
    var cost = o.cash ? "$" + o.cash : (o.cost | 0);
    return '<button type="button" class="cfb-bar ' + (TYPE_CLS[d.t] || "t-shared") + (cls ? " " + cls : "") + '"' + attrs + ' aria-label="' + esc(d.name + (n > 1 ? ", " + n + " copies" : "") + ". " + (tail || "")) + '">' +
      '<span class="cfb-cd' + (o.cash ? " cash" : "") + '"><em>' + esc(String(cost)) + "</em></span><b>" + esc(d.name) + (g > 1 ? ' <i class="cfb-g">' + "★★★".slice(0, g) + "</i>" : "") + "</b>" +
      (cls && cls.indexOf("locked") !== -1 ? '<span class="cfb-lk" aria-hidden="true">' + (cls.indexOf("bonus") !== -1 ? "+1" : "🔒") + "</span>" : "") + '<span class="cfb-x">x' + n + "</span></button>";
  }
  LD.renderCardFile = function (opts) {
    opts = opts || {};
    var meta = LD.migrateMeta(opts.meta || {}), ui = opts.ui || {};
    var execId = LD.execById(ui.exec) ? ui.exec : "mara", ex = LD.execById(execId), first = cfbFirst(ex);
    var slots = LD.deckFor(meta, execId), sig = cfSigCards(execId), locked = sig.cards, bonus = cfBonus(meta, execId);
    var inDeck = {}; slots.forEach(function (id) { inDeck[id] = (inDeck[id] | 0) + 1; });
    var book = cfBook(meta, execId, ui), P = book.pages.length, pg = Math.max(0, Math.min(P - 1, ui.pg | 0)), page = book.pages[pg];
    var open = ui.drawer !== "closed";
    var h = '<div class="page cardfile cfb' + (open ? " dr-open" : " dr-closed") + (ui.swap ? " swapping" : "") + '">';
    /* top bar: back, exec selector, balance */
    h += '<header class="cfb-top"><button type="button" class="cfb-back" id="btn-cf-back" aria-label="Back to the ' + (ui.from === "lounge" ? "Lounge" : "Gate") + '">◂<span> ' + esc(ui.from === "lounge" ? "Lounge" : "Gate") + "</span></button>";
    h += '<nav class="cfb-execs" aria-label="Executive">';
    LD.EXECUTIVES.forEach(function (e) {
      if (!LD.isExecutiveUnlocked(e.id, meta)) return;
      var on = e.id === execId;
      h += '<button type="button" class="cfb-ex' + (on ? " on" : "") + '" data-cf-exec="' + e.id + '" aria-pressed="' + on + '" aria-label="' + esc(cfbFirst(e)) + "'s deck" + (LD.isDefaultDeck(LD.deckFor(meta, e.id)) ? "" : ", edited") + '"><img src="assets/exec/exec-' + e.id + '.webp" alt="" draggable="false">' + (on ? "<b>" + esc(cfbFirst(e)) + "</b>" : "") + (LD.isDefaultDeck(LD.deckFor(meta, e.id)) ? "" : '<i class="cf-dot" aria-hidden="true"></i>') + "</button>";
    });
    h += "</nav>";
    h += '<span class="cf-bal" aria-label="' + meta.dividends + ' Dividends">' + (LD.tok ? LD.tok("div") : "◈") + "<b>" + meta.dividends + "</b></span></header>";
    /* the book */
    h += '<div class="cfb-desk"><div class="cfb-book"><i class="cfb-corner c1"></i><i class="cfb-corner c2"></i><i class="cfb-corner c3"></i><i class="cfb-corner c4"></i><i class="cfb-ribbon" aria-hidden="true"></i>';
    h += '<div class="cfb-paper"><div class="cfb-head"><h2>The Card File</h2>';
    var qOpen = !!(ui.qOpen || (ui.q && String(ui.q).trim()));
    h += '<div class="cfb-tools' + (qOpen ? " q-open" : "") + '" role="toolbar" aria-label="Search and filter"><button type="button" class="cfb-qbtn" id="btn-cf-q" aria-label="Search cards" aria-expanded="' + qOpen + '">⌕</button>';
    h += '<label class="cfb-q"><span class="sr">Search cards</span><input type="search" id="cf-q" placeholder="Search" autocomplete="off" enterkeyhint="search" value="' + esc(ui.q || "") + '"><i aria-hidden="true">⌕</i></label>';
    h += '<button type="button" class="cfb-qhide" id="btn-cf-qhide" aria-label="Close search">×</button>';
    h += '<span class="cfb-pills" role="group" aria-label="Cost">';
    ["0", "1", "2", "3"].forEach(function (k) { var on = String(ui.cost) === k && ui.cost !== "" && ui.cost != null; h += '<button type="button" class="cfb-pill' + (on ? " on" : "") + '" data-cf-cost="' + k + '" aria-pressed="' + on + '" aria-label="Cost ' + k + (k === "3" ? " or more" : "") + '"><em><b>' + (k === "3" ? "3+" : k) + "</b></em></button>"; });
    h += "</span>";
    var own = ui.own || "all", ownL = CFB_OWN.filter(function (o) { return o[0] === own; })[0] || CFB_OWN[0];
    h += '<button type="button" class="cfb-own' + (own !== "all" ? " on" : "") + '" id="btn-cf-own" aria-label="Show: ' + ownL[1] + ', tap to change"><span class="lg">' + esc(ownL[1]) + ' ▾</span><span class="sh">' + esc(ownL[1] === "To buy" ? "Buy" : ownL[1] === "Owned" ? "Own" : "All") + "</span></button></div></div>";
    h += '<div class="cfb-pages" id="cfb-pages"><button type="button" class="cfb-arr prev" data-cf-pg="' + (pg - 1) + '" aria-label="Previous page"' + (pg <= 0 ? " disabled" : "") + '>‹</button>';
    h += '<div class="cfb-spread fam-' + page.fam.toLowerCase() + (ui.turn ? " turn-" + ui.turn : "") + '" data-pg="' + pg + '">';
    if (page.fam === "exec") h += '<div class="cfb-leaf solo">' + cfbExecPage(meta, execId) + "</div>";
    else if (page.fam === "none") h += '<div class="cfb-leaf solo"><div class="cfb-exec cfb-none"><h4>No cards match</h4><p class="cfb-fixer">Nothing in the file fits this search and these filters.</p><button type="button" class="cfb-own on" id="btn-cf-clear">Clear filters</button></div></div>';
    else {
      var cells = page.ids.map(function (id) { return cfbCell(meta, id, inDeck, ui); });
      h += '<div class="cfb-leaf l">' + cells.slice(0, 4).join("") + '</div><div class="cfb-leaf r">' + cells.slice(4).join("") + "</div>";
    }
    h += '</div><button type="button" class="cfb-arr next" data-cf-pg="' + (pg + 1) + '" aria-label="Next page"' + (pg >= P - 1 ? " disabled" : "") + ">›</button></div>";
    var famL = page.fam === "exec" ? first + "'s cards" : page.fam === "none" ? "No match" : page.fam + (page.of > 1 ? " " + page.n + "/" + page.of : "");
    h += '<p class="cfb-pgno" aria-live="polite"><span>' + esc(famL) + "</span> · Page " + (pg + 1) + " / " + P + "</p></div>";
    /* index tabs */
    h += '<nav class="cfb-tabs" aria-label="Families">';
    CFB_FAMS.concat(["exec"]).forEach(function (f) {
      var at = book.tabs[f], on = page.fam === f;
      h += '<button type="button" class="cfb-tab tab-' + f.toLowerCase() + (on ? " on" : "") + '" data-cf-tab="' + f + '"' + (at == null ? " disabled" : "") + ' aria-label="' + esc(f === "exec" ? first + "'s own cards" : f) + (at == null ? ", none match" : "") + '"' + (on ? ' aria-current="page"' : "") + ">" +
        (f === "exec" ? '<img src="assets/exec/exec-' + execId + '.webp" alt="" draggable="false"><span>' + esc(first) + "</span>" : '<span class="lg">' + esc(f) + '</span><span class="sh" aria-hidden="true">' + esc(CFB_SHORT[f] || f) + "</span>") + "</button>";
    });
    h += "</nav></div></div>";
    /* the deck drawer */
    var groups = [], seenG = {};
    cfSort(meta, slots.slice(), "cost").forEach(function (id) { if (seenG[id]) return; seenG[id] = 1; groups.push(id); });
    var total = slots.length + locked.length;
    h += '<section class="cfb-drawer" aria-label="' + esc(first) + "'s deck\">";
    h += '<button type="button" class="cfb-dh" id="btn-cf-drawer" aria-expanded="' + open + '"><span class="cfb-dt"><span class="cfb-who">' + esc(first) + "’s </span>deck</span>" +
      '<span class="cfb-count"><b>' + total + "/" + (LD.CF.SLOTS + 2) + "</b>" + (bonus ? ' <i class="cx-plus">(+1)</i>' : "") + "</span>" +
      (function () { var b = LD.deckBS ? LD.deckBS(meta, execId) : { bs: 0, pay: 0 }; return '<span class="cfb-dbs">Board Scrutiny <b>▲' + b.bs + "</b>" + (b.pay ? " · +" + b.pay + "%" : "") + '</span><span class="cfb-dbs-sm">· BS <b>▲' + b.bs + "</b></span>"; })() + '<i class="cfb-chev" aria-hidden="true">' + (open ? "▾" : "▴") + "</i></button>";
    if (ui.swap) h += '<p class="cfb-note swap" role="status">Tap a deck card to swap out for <b>' + esc(LD.cardDef(ui.swap).name) + '</b> <button type="button" class="cfb-swapx" data-cf-close="1">Cancel</button></p>';
    else if (ui.notice && !ui.sel && !ui.up) h += '<p class="cfb-note" role="status">' + esc(ui.notice) + "</p>";
    if (open) {
      h += '<div class="cfb-dbody"><div class="cfb-bars">';
      groups.forEach(function (id) {
        var n = inDeck[id], S = LD.cardDef(id).r === "S";
        h += cfbBar(meta, id, n, ' data-cf-slot="' + slots.lastIndexOf(id) + '" data-cf-bar="' + id + '"', (ui.flash === id ? "flash" : "") + (S ? " starter" : ""), ui.swap ? "Tap to swap out" : S ? "Starter. Add a card to replace it" : "Tap to take one out");
      });
      locked.forEach(function (id) { h += cfbBar(meta, id, 1, ' data-cf-lock="' + id + '"', "locked", "Fixer card, always in the deck"); });
      if (bonus) h += cfbBar(meta, bonus, 1, ' data-cf-lock="' + bonus + '"', "locked bonus", "Lv 3 perk: a second copy joins every run");
      var rar = { U: 0, R: 0 }; slots.forEach(function (id) { var d = LD.cardDef(id); if (d && rar[d.r] != null) rar[d.r]++; });
      h += '</div><div class="cfb-dside">' + cfbCurve(meta, locked.concat(slots, bonus ? [bonus] : [])) +
        '<p class="cfb-rar"><span class="' + (rar.R >= LD.CF.RARITY_CAP.R ? "full" : "") + '">Rare <b>' + rar.R + "/" + LD.CF.RARITY_CAP.R + '</b></span> <span class="' + (rar.U >= LD.CF.RARITY_CAP.U ? "full" : "") + '">Uncommon <b>' + rar.U + "/" + LD.CF.RARITY_CAP.U + "</b></span></p>" + cfPower(meta, slots, bonus ? locked.concat([bonus]) : locked) +
        '<div class="cfb-dacts"><button type="button" class="cfb-reset" id="btn-cf-reset"' + (LD.isDefaultDeck(slots) ? " disabled" : "") + '>Reset</button><button type="button" class="cfb-done" id="btn-cf-done">' + (ui.from === "depart" ? "Depart" : "Done") + '</button></div></div></div>';
    } else h += '<div class="cfb-dacts mini"><button type="button" class="cfb-done" id="btn-cf-done">' + (ui.from === "depart" ? "Depart" : "Done") + '</button></div>';
    h += "</section>";
    if (ui.up) h += cfUpSheet(meta, ui);
    else if (ui.sel) h += cfSheet(meta, ui, execId, slots, locked);
    h += "</div>";
    return h;
  };
  LD.renderDraft = renderDraft;
  LD.renderPortfolio = renderPortfolio;
  LD.actChip = actChip;
  LD.renderBossCard = bossCard;
  LD.fyDossier = fyDossier;
  LD.nextBossQ = nextBossQ;
  if (typeof module !== "undefined" && module.exports) module.exports = LD;
})(typeof globalThis !== "undefined" ? globalThis : this);

  
/* ---------- "What can I do now": one source of truth for highlights ----------
   LD.actionable(state, ctx) returns { ids, prio, dim, badges }.
   ids    : every action that is truly available right now (UI maps them to elements).
   prio   : ordered candidates for the single pointing-hand marker (UI shows the first that is on screen).
   dim    : things on screen you cannot act on yet.
   badges : map tabs that hold something new since you last looked (needs ctx.lensSeen). */
(function (root) {
  var LD = root.LD;
  function lensSig(state, lens) {
    var w = state.world || {}, regs = w.regions || {};
    if (lens === "mood") return Object.keys(regs).filter(function (id) { return (LD.willRevolt && LD.willRevolt(state, id)) || (regs[id].stress | 0) >= LD.STRESS_STRIKE; }).sort().join(",");
    if (lens === "networks") return (LD.SYSTEMS || []).map(function (s) { return s.id + ":" + LD.gridLabel(LD.gridLevel(state, s.id)); }).join(",");
    if (lens === "holdings") return Object.keys(regs).filter(function (id) { return regs[id].owned; }).sort().join(",");
    return "";
  }
  LD.LENSES = ["mood", "networks", "holdings"];
  LD.lensSig = lensSig;
  LD.actionable = function (state, ctx) {
    ctx = ctx || {};
    var out = { ids: [], prio: [], dim: [], badges: [] };
    if (!state || state.ended) return out;
    function add(id) { if (out.ids.indexOf(id) < 0) out.ids.push(id); }
    var f = state.fy || null;
    /* A fight in progress owns the screen. */
    if (f && f.fight) {
      var fg = f.fight;
      if (fg.done) { add("fightclose"); out.prio.push("fightclose"); return out; }
      add("door");
      var playable = (fg.hand || []).filter(function (u) { var ci = LD.fightCardInfo(state, u); return ci && !ci.why; });
      playable.forEach(function (u) { add("card:" + u); });
      if (!playable.length) { add("endround"); out.prio.push("endround"); }
      out.prio.push("door");
      return out;
    }
    if (f && f.reward) { add("reward"); out.prio.push("reward-take", "reward"); return out; }
    if (f && f.memo) {
      add("phone");
      ["a", "b", "c"].forEach(function (k) {
        if (k === "c") return; /* "Not now" is always there; never pushed */
        var m = LD.memoById(f.memo.id); if (!m) return;
        if (m.id === "headhunter") { if (f.memo.offer && f.memo.offer[k === "a" ? 0 : 1] && f.fixers.length < LD.DOOR.FIXER_CAP) add("memo:" + k); return; }
        if (m[k] && LD.memoAffordable(state, k)) add("memo:" + k);
      });
      out.prio.push("phone");
    }
    /* Office items in the briefcase that can be used right now. */
    var usable = ((f && f.drawer) || []).filter(function (d) { return LD.itemReady(state, d) && !LD.itemBlock(state, d.id); });
    usable.forEach(function (d) { add("item:" + d.id); });
    if (usable.length) add("briefcase");
    if (state.phase === "deal") {
      (state.offered || []).forEach(function (id) { add("deal:" + id); });
      out.dim.push("endq", "bunker");
    } else if (state.phase === "bunker") {
      var orders = [];
      if (!state.bunkerActedThisTurn) (LD.availableUpgrades(state) || []).forEach(function (u) {
        if (u.inbound) return;
        if (u.canSound) orders.push("order:" + u.systemId + ":sound");
        if (u.canCheap) orders.push("order:" + u.systemId + ":cheap");
        if (u.canSound || u.canCheap) add("room:" + u.systemId);
      });
      if (orders.length) {
        add("bunker"); orders.forEach(add);
        out.prio.push("order-sound", "room", "bunker");
        out.dim.push("endq-soft");
      } else {
        add("endq"); out.prio.push("endq");
      }
    }
    if (ctx.lensSeen) LD.LENSES.forEach(function (l) {
      if (ctx.lensSeen[l] != null && ctx.lensSeen[l] !== lensSig(state, l)) { out.badges.push("tab:" + l); }
    });
    return out;
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
