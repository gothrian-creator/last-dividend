/* Last Dividend — dev menu bootstrap (2026-12-12). Always loaded, tiny, inert for normal players.
   Opens by ?dev=1, #dev, or seven quick taps on the rung title plaque (or the title-screen logo). Turning it on:
     1. snapshots every "lastDividend.*" key (the real save, ending flags, audio...) into lastDividend.dev.backup,
     2. points the game at its own save slot, lastDividend.dev.save.v1 (a copy of the real save with everything unlocked),
     3. shows a DEV pill on every screen. The pill lazy-loads assets/dev/devmenu.js (the menu, the jump list, the galleries).
   Turning it off ("Restore my real save") puts the snapshot back and reloads. The real save key is never written while dev is on. */
(function () {
  var LD = window.LD; if (!LD || typeof document === "undefined" || typeof localStorage === "undefined") return;
  var P = "lastDividend.dev.", K = { on: P + "on", backup: P + "backup", slot: P + "save.v1", corner: P + "corner" };
  LD.DEV_REAL_KEY = LD.SAVE_KEY; LD.DEV_SLOT_KEY = K.slot;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function keys() { var o = []; try { for (var i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); } catch (e) {} return o; }
  function mine(k) { return k.indexOf("lastDividend.") === 0 && k.indexOf(P) !== 0; }   /* the game's keys, not the dev menu's */
  LD.devOn = function () { return get(K.on) === "1"; };

  /* Everything unlocked: every seat at Lv 10 and promoted past rung 10, every shop item, every card filed and seen, full codex. */
  LD.devUnlockAll = function (meta) {
    meta = LD.migrateMeta(meta || {});
    var big = 1e6, ids = LD.EXECUTIVES.map(function (e) { return e.id; });
    meta.dividends = 999999; meta.finished = Math.max(meta.finished | 0, 12); meta.wins = Math.max(meta.wins | 0, 12);
    meta.seenTutorial = true; meta.coachDone = true; meta.midRun = null;
    meta.penny = { offered: true, done: true, tipsOff: true, tips: {} };
    meta.promotions = meta.promotions || {}; meta.ladderSeen = meta.ladderSeen || {}; meta.xp = meta.xp || {}; meta.ratingByExec = meta.ratingByExec || {};
    ids.forEach(function (id) {
      meta.xp[id] = Math.max(meta.xp[id] | 0, big); meta.promotions[id] = 11; meta.ladderSeen[id + ":home"] = 10; meta.ladderSeen[id + ":map"] = 10;
      meta.ratingByExec[id] = LD.RATINGS.length - 1;
      if (meta.owned.indexOf("exec:" + id) === -1) meta.owned.push("exec:" + id);
    });
    (LD.shopItems ? LD.shopItems() : []).forEach(function (it) { if (meta.owned.indexOf(it.key) === -1) meta.owned.push(it.key); });
    meta.mandatesDone = (LD.MANDATES || []).map(function (m) { return m.id; });
    meta.cards = meta.cards || {}; meta.cardSeen = meta.cardSeen || {};
    var CF = LD.CF || {}, caps = CF.COPY_CAP || {};
    (LD.CARDS || []).forEach(function (c) {
      meta.cardSeen[c.id] = 1;
      if (CF.TYPES && CF.TYPES.indexOf(c.t) !== -1 && caps[c.r] != null && !c.era && !c.liability) meta.cards[c.id] = Math.max(meta.cards[c.id] | 0, caps[c.r]);
    });
    var cx = meta.codex = meta.codex || { seen: {}, found: {} }; cx.seen = cx.seen || {}; cx.found = cx.found || {};
    (LD.FY_ASSETS || []).concat(LD.ITEMS || []).forEach(function (a) { if (a && a.id) { cx.seen[a.id] = 1; cx.found[a.id] = 1; } });
    return meta;
  };

  /* Snapshot the real game's keys once; restore puts them back exactly (keys the dev session added are removed). */
  LD.devBackup = function () {
    if (get(K.backup)) return false;
    var snap = {}; keys().forEach(function (k) { if (mine(k)) snap[k] = get(k); });
    return set(K.backup, JSON.stringify({ at: Date.now(), keys: snap }));
  };
  LD.devRestore = function () {
    var raw = get(K.backup), b = null; try { b = raw ? JSON.parse(raw) : null; } catch (e) { b = null; }
    if (b && b.keys) { keys().forEach(function (k) { if (mine(k) && !(k in b.keys)) del(k); }); Object.keys(b.keys).forEach(function (k) { set(k, b.keys[k]); }); }
    del(K.backup); del(K.on);
    return !!b;
  };
  LD.devInfo = function () { var raw = get(K.backup), b = null; try { b = raw ? JSON.parse(raw) : null; } catch (e) {} return { on: LD.devOn(), backupAt: b ? b.at : 0, backupKeys: b ? Object.keys(b.keys).length : 0, slot: K.slot, real: LD.DEV_REAL_KEY }; };
  /* A fresh dev slot: a copy of the real save with everything unlocked (the real run in progress is left out). */
  LD.devSeedSlot = function (force) {
    if (!force && get(K.slot)) return false;
    var real = null; try { real = JSON.parse(get(LD.DEV_REAL_KEY) || "null"); } catch (e) {}
    var m = LD.devUnlockAll(real || {}); set(K.slot, JSON.stringify(m)); return true;
  };
  LD.devEnable = function () {
    LD.devBackup(); set(K.on, "1"); LD.SAVE_KEY = K.slot; LD.devSeedSlot(false);
  };
  LD.devDisable = function () { var ok = LD.devRestore(); LD.SAVE_KEY = LD.DEV_REAL_KEY; return ok; };

  /* ?dev=1 / #dev on, ?dev=0 / #dev=off off. The flag is stripped from the address bar so a refresh is plain. */
  var urlFlag = null;
  try {
    var q = String(location.search || ""), h = String(location.hash || "");
    if (/[?&]dev=(?:1|on|true)(?:&|$)/.test(q) || /^#dev(?:=(?:1|on))?$/.test(h)) urlFlag = "on";
    else if (/[?&]dev=(?:0|off)(?:&|$)/.test(q) || /^#dev=off$/.test(h)) urlFlag = "off";
    if (urlFlag) { var clean = location.pathname + q.replace(/([?&])dev=[^&]*&?/, "$1").replace(/[?&]$/, "") ; if (history.replaceState) history.replaceState(null, "", clean); }
  } catch (e) {}
  if (urlFlag === "off" && LD.devOn()) LD.devDisable();
  if (urlFlag === "on" || LD.devOn()) LD.devEnable();

  /* Seven quick taps on the rung title plaque (.ld-head) or the title logo (.jy-word): turn dev on (reloads), or open the menu if it is on. */
  var taps = [];
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest(".ld-head, .jy-word") : null;
    if (!t && e.clientX != null) { /* the title's stop layer sits over the logo, so match by position too */
      var ns = document.querySelectorAll(".ld-head, .jy-word"), i, r;
      for (i = 0; i < ns.length && !t; i++) { r = ns[i].getBoundingClientRect(); if (r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) t = ns[i]; }
    }
    if (!t) { return; }
    var now = Date.now(); taps = taps.filter(function (x) { return now - x < 4000; });
    if (taps.length && now - taps[taps.length - 1] >= 1200) taps = [];
    taps.push(now);
    if (taps.length >= 7 && now - taps[taps.length - 2] < 1200) {
      taps = [];
      if (LD.devOn()) { LD.devOpen(); return; }
      LD.devEnable(); try { location.reload(); } catch (x) {}
    }
  }, true);

  /* The pill. Fixed to a corner (tap the corner button in the menu to move it), above every overlay. */
  var CORNERS = { tl: "top:max(6px,env(safe-area-inset-top));left:6px", tr: "top:max(6px,env(safe-area-inset-top));right:6px", bl: "bottom:max(6px,env(safe-area-inset-bottom));left:6px", br: "bottom:max(6px,env(safe-area-inset-bottom));right:6px" };
  LD.devCorner = function (c) {
    if (c) set(K.corner, c);
    var cur = get(K.corner); if (!CORNERS[cur]) cur = "bl";
    var p = document.getElementById("ld-dev-pill"); if (p) p.style.cssText = pillCss(cur);
    return cur;
  };
  function pillCss(c) { return "position:fixed;" + CORNERS[c] + ";z-index:2147483000;min-width:46px;height:30px;padding:0 10px;border:2px solid #f3d9a4;border-radius:15px;background:#7a1f1a;color:#f8ecd2;font:700 13px/26px system-ui,sans-serif;letter-spacing:.08em;opacity:.88;touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer"; }
  LD.devVer = "";
  var loading = false, queue = [];
  LD.devLoad = function (cb) {
    if (LD.devMenu) { if (cb) cb(); return; }
    if (cb) queue.push(cb);
    if (loading) return; loading = true;
    var s = document.createElement("script"); s.src = "assets/dev/devmenu.js?v=" + (LD.DEV_VER || "0");
    s.onload = function () { loading = false; var q2 = queue; queue = []; q2.forEach(function (f) { try { f(); } catch (e) { if (window.console) console.error(e); } }); };
    s.onerror = function () { loading = false; queue = []; var p = document.getElementById("ld-dev-pill"); if (p) p.textContent = "DEV !"; };
    document.head.appendChild(s);
  };
  LD.devOpen = function () { LD.devLoad(function () { if (LD.devMenu && LD.devMenu.open) LD.devMenu.open(); }); };
  function mount() {
    if (!LD.devOn() || document.getElementById("ld-dev-pill")) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "ld-dev-pill"; b.textContent = "DEV"; b.setAttribute("aria-label", "Dev menu");
    b.style.cssText = pillCss(LD.devCorner());
    b.addEventListener("click", function (e) { e.stopPropagation(); LD.devOpen(); });
    document.body.appendChild(b);
    /* the menu itself loads when the browser is idle, so the fight tools and the first tap are instant */
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 600); };
    idle(function () { LD.devLoad(); }, { timeout: 4000 });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
