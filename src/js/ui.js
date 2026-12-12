
/* Last Dividend — B3 touch-first UI. No hover-only actions. */
(function () {
  var state = null;
  var screen = "title";
  var tutorialPage = 0;
  var selectedExec = "mara";
  var seedDraft = "";
  var crisisOpen = null;
  var lastFired = [];
  var screenIntent = "title";
  var selectedRating = null;
  var lastEnd = null;
  var boardBack = "title";
  var boardNotice = "";
  var boardSel = null;
  var boardBought = null;
  var endLetter = false;

  function $(id) { return document.getElementById(id); }

  function defaultMeta() {
    return LD.migrateMeta({ seenTutorial: false, history: [], midRun: null, finished: 0, wins: 0 });
  }

  function loadMeta() {
    try {
      var raw = localStorage.getItem(LD.SAVE_KEY);
      if (!raw) return defaultMeta();
      var parsed = JSON.parse(raw);
      var meta = defaultMeta();
      Object.keys(parsed).forEach(function (k) { meta[k] = parsed[k]; });
      if (!Array.isArray(meta.history)) meta.history = [];
      return LD.migrateMeta(meta);
    } catch (e) {
      return defaultMeta();
    }
  }

  function saveMeta(meta) {
    try { localStorage.setItem(LD.SAVE_KEY, JSON.stringify(meta)); } catch (e) {}
  }

  /* Asset Prospectus: remember what the player has seen and found (meta, across runs). */
  function codexMark(ids, found) {
    if (!ids || !ids.length) return;
    var meta = loadMeta(); var cx = meta.codex || (meta.codex = { seen: {}, found: {} });
    cx.seen = cx.seen || {}; cx.found = cx.found || {};
    var ch = false;
    ids.forEach(function (id) { if (!id) return; if (!cx.seen[id]) { cx.seen[id] = 1; ch = true; } if (found && !cx.found[id]) { cx.found[id] = 1; ch = true; } });
    if (ch) saveMeta(meta);
  }
  function persistRun() {
    var meta = loadMeta();
    meta.midRun = state && !state.ended ? state : null;
    saveMeta(meta);
  }

  function clearMidRun() {
    var meta = loadMeta();
    meta.midRun = null;
    saveMeta(meta);
  }

  /* What this run newly opened: seats, harder ratings, level perks, mandates, and Lounge items now within reach. */
  function unlockDiff(before, after, applied, st) {
    var out = [];
    /* the seal bonus unlock leads: it is this run's headline */
    if (applied.payout && applied.payout.sealUnlock) {
      var cz = (LD.COSMETICS || []).filter(function (c) { return "cos:" + c.slot + ":" + c.id === applied.payout.sealUnlock; })[0];
      if (cz) out.push({ kind: "bonus", name: cz.name, text: "Fortress seal · yours in the Portfolio" });
    }
    LD.EXECUTIVES.forEach(function (ex) {
      if (!LD.isExecutiveUnlocked(ex.id, before) && LD.isExecutiveUnlocked(ex.id, after)) out.push({ kind: "seat", name: ex.name, text: ex.firm });
    });
    if (applied.newRating != null) out.push({ kind: "rating", name: LD.ratingName(applied.newRating), text: "Harder rules for " + LD.execById(st.executiveId).name });
    ((applied.xp && applied.xp.newPerks) || []).forEach(function (p) { out.push({ kind: "perk", name: "Lv " + p.lv, text: p.text }); });
    if (applied.payout && applied.payout.mandateMet && (before.mandatesDone || []).indexOf(st.mandate) === -1) {
      var md = (LD.MANDATES || []).filter(function (m) { return m.id === st.mandate; })[0];
      if (md) out.push({ kind: "mandate", name: md.text, text: "Board mandate" });
    }
    if (applied.cards) {
      var cfN = applied.cards.filed || [];
      cfN.slice(0, 2).forEach(function (id) { var d = LD.cardDef(id); if (d) out.push({ kind: "card", name: d.name, text: id === applied.cards.mandate ? "Mandate Rare · in the Card File" : "Filed in the Card File" }); });
      if (cfN.length > 2) out.push({ kind: "card", name: "+" + (cfN.length - 2) + " more", text: "Filed in the Card File" });
    }
    try {
      var n = 0;
      LD.shopItems().forEach(function (it) {
        if (n >= 2 || !it.price || LD.itemOwned(after, it.key)) return;
        if (it.price > (before.dividends | 0) && it.price <= (after.dividends | 0)) { out.push({ kind: "afford", name: it.name, text: "\u25c8 " + it.price + " in the Lounge" }); n++; }
      });
    } catch (e) {}
    return out;
  }
  function recordEnding() {
    var before = loadMeta();
    var applied = LD.applyRunEnd(before, state);
    var meta = applied.meta;
    lastEnd = { payout: applied.payout, newRating: applied.newRating, seed: state.seed, turn: state.turn, xp: applied.xp, toastShown: false, ladder: applied.ladder || null };
    meta.finished += 1;
    if (state.ending && state.ending.kind === "win") meta.wins += 1;
    lastEnd.unlocks = unlockDiff(before, meta, applied, state);
    meta.midRun = null;
    meta.history.unshift({
      at: Date.now(),
      seed: state.seedLabel,
      executiveId: state.executiveId,
      result: state.ending.kind,
      reason: state.ending.reason,
      title: state.ending.title,
      turn: state.turn,
      cash: state.cash,
      unrest: state.unrest,
      collapse: state.collapse,
      rating: state.rating | 0,
      dividends: applied.payout.total
    });
    var cap = meta.owned.indexOf("annual:history") !== -1 ? 50 : 12;
    if (meta.history.length > cap) meta.history.length = cap;
    saveMeta(meta);
  }

  /* ---------- Sound: generated WebAudio, starts after the first gesture, mute persists ---------- */
  var SFX = (function () {
    var KEY = "lastDividend.audio";
    var ctx = null, master = null, amb = null, unlocked = false;
    var muted = false;
    try { muted = localStorage.getItem(KEY) === "off"; } catch (e) {}
    function ensure() {
      if (!unlocked) return null;
      if (!ctx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try { ctx = new Ctx(); } catch (e) { return null; }
        master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
    function tone(f, dur, type, vol, delay, slide) {
      var c = ensure(); if (!c || muted) return;
      var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      env(g, t, 0.008, vol || 0.08, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
    }
    var nbuf = null;
    function noise(dur, vol, delay, freq, q, type) {
      var c = ensure(); if (!c || muted) return;
      if (!nbuf) { nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate); var d = nbuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      var t = c.currentTime + (delay || 0), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = nbuf; f.type = type || "bandpass"; f.frequency.value = freq || 1200; f.Q.value = q || 1;
      env(g, t, 0.005, vol || 0.1, dur); src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.05);
    }
    var lib = {
      tick: function () { tone(660, 0.05, "triangle", 0.035); },
      flip: function (i) { noise(0.09, 0.09, (i || 0) * 0.12, 2600, 0.8, "highpass"); tone(880 + 120 * (i || 0), 0.08, "triangle", 0.03, (i || 0) * 0.12 + 0.03); },
      rare: function () { [1046, 1318, 1568].forEach(function (f, i) { tone(f, 0.25, "sine", 0.05, 0.45 + i * 0.07); }); },
      pick: function () { tone(523, 0.09, "triangle", 0.06); tone(784, 0.14, "triangle", 0.06, 0.07); noise(0.05, 0.05, 0, 4000, 1, "highpass"); },
      stamp: function () { tone(150, 0.08, "square", 0.05); tone(95, 0.14, "triangle", 0.06, 0.03); },
      coin: function () { tone(1318, 0.07, "square", 0.025); tone(1760, 0.12, "square", 0.025, 0.06); },
      endq: function () { tone(196, 0.5, "sawtooth", 0.035, 0, 98); noise(0.35, 0.05, 0, 400, 0.7, "lowpass"); tone(392, 0.3, "triangle", 0.04, 0.05); },
      seal: function () { noise(0.5, 0.25, 0, 180, 0.8, "lowpass"); tone(70, 0.6, "sine", 0.2, 0, 40); noise(0.08, 0.12, 0.42, 900, 2); tone(110, 0.3, "square", 0.04, 0.45, 55); },
      boss: function () { tone(110, 0.9, "sawtooth", 0.05, 0, 104); tone(165, 0.9, "sawtooth", 0.04, 0.02, 156); tone(233, 0.7, "square", 0.025, 0.25); noise(0.6, 0.08, 0, 300, 0.6, "lowpass"); tone(55, 1.1, "sine", 0.12, 0.05); },
      levelup: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.22, "triangle", 0.06, i * 0.08); }); tone(1568, 0.6, "sine", 0.05, 0.42); },
      win: function () { [392, 523, 659, 784].forEach(function (f, i) { tone(f, 0.5, "triangle", 0.05, i * 0.14); }); tone(1046, 0.9, "sine", 0.05, 0.6); },
      lose: function () { [330, 294, 262, 196].forEach(function (f, i) { tone(f, 0.45, "sawtooth", 0.035, i * 0.2, f * 0.97); }); noise(0.9, 0.06, 0.2, 250, 0.5, "lowpass"); },
      bad: function () { tone(180, 0.18, "square", 0.03, 0, 150); },
      good: function () { tone(784, 0.1, "triangle", 0.04); tone(1046, 0.14, "triangle", 0.04, 0.06); },
      knock: function (lv) {
        lv = lv | 0;
        var n = [2, 3, 4, 6][lv], gap = [0.3, 0.2, 0.15, 0.1][lv], vol = [0.06, 0.12, 0.2, 0.28][lv];
        for (var i = 0; i < n; i++) { noise(0.07, vol, i * gap, 260 + lv * 40, 1.2, "lowpass"); tone(95 - lv * 6, 0.09, "sine", vol * 0.9, i * gap, 55); }
        if (lv >= 2) noise(0.25, vol * 0.4, n * gap, 1200, 3);
        if (lv >= 3) { for (var k = 0; k < 4; k++) noise(0.35, 0.05, 0.1 + k * 0.28, 520 + k * 90, 6); }
      },
      radio: function (lv) {
        lv = lv | 0;
        var n = [1, 2, 3, 4][lv], vol = [0.05, 0.08, 0.12, 0.16][lv];
        for (var i = 0; i < n; i++) noise(0.16 + 0.05 * lv, vol, i * 0.28, 1800 + i * 260, 2.2, "bandpass");
        if (lv >= 2) tone(1046, 0.08, "square", 0.02, n * 0.28);
        if (lv >= 3) { tone(880, 0.12, "square", 0.025, n * 0.28 + 0.14); tone(880, 0.12, "square", 0.025, n * 0.28 + 0.34); }
      },
      item: function () { tone(660, 0.08, "triangle", 0.05); tone(990, 0.12, "triangle", 0.05, 0.07); noise(0.12, 0.05, 0.04, 3000, 1, "highpass"); },
      loot: function () { noise(0.3, 0.06, 0, 2200, 0.8, "highpass"); [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.3, "sine", 0.05, 0.25 + i * 0.08); }); }
    };
    function ambStart() {
      var c = ensure(); if (!c || amb || muted) return;
      var g = c.createGain(); g.gain.value = 0.0001; g.connect(master);
      var lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; lp.connect(g);
      var o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator();
      o1.type = "sine"; o1.frequency.value = 55; o2.type = "sine"; o2.frequency.value = 82.6; o3.type = "triangle"; o3.frequency.value = 110.4;
      var g3 = c.createGain(); g3.gain.value = 0.25; o3.connect(g3); g3.connect(lp);
      o1.connect(lp); o2.connect(lp);
      var lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 160; lfo.connect(lg); lg.connect(lp.frequency);
      [o1, o2, o3, lfo].forEach(function (o) { o.start(); });
      g.gain.exponentialRampToValueAtTime(0.045, c.currentTime + 3);
      amb = { g: g, nodes: [o1, o2, o3, lfo] };
    }
    function ambStop() {
      if (!amb || !ctx) return;
      var a = amb; amb = null;
      a.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      setTimeout(function () { a.nodes.forEach(function (o) { try { o.stop(); } catch (e) {} }); }, 700);
    }
    function unlock() {
      if (unlocked) return;
      unlocked = true; ensure();
      if (!muted) ambStart();
    }
    ["pointerdown", "keydown", "touchstart"].forEach(function (ev) { window.addEventListener(ev, unlock, { capture: true, passive: true }); });
    document.addEventListener("visibilitychange", function () { if (!ctx) return; if (document.hidden) { try { ctx.suspend(); } catch (e) {} } else if (!muted) { try { ctx.resume(); } catch (e) {} } });
    return {
      play: function (name, arg) { if (muted || !unlocked) return; try { if (lib[name]) lib[name](arg); } catch (e) {} },
      muted: function () { return muted; },
      toggle: function () {
        muted = !muted;
        try { localStorage.setItem(KEY, muted ? "off" : "on"); } catch (e) {}
        if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.05);
        if (muted) ambStop(); else { unlock(); ambStart(); }
        return muted;
      },
      label: function () { return muted ? "🔇 Sound off" : "🔊 Sound on"; }
    };
  })();
  LD.SFX = SFX;
  function tick() { SFX.play("tick"); }
  /* Crisis flavor on short screens: one clamped line; tap to read it whole. */
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest(".deal-dz .dz-body") : null;
    Array.prototype.forEach.call(document.querySelectorAll(".deal-dz .dz-body.open"), function (o) { if (o !== b) o.classList.remove("open"); });
    if (b && (b.classList.contains("open") || b.scrollHeight > b.clientHeight + 2)) { b.classList.toggle("open"); }
  });

  function hideLevelUpToast() {
    var t = document.querySelector(".lvup-burst");
    if (t && t.parentNode) t.parentNode.removeChild(t);
  }
  /* Era skin: run screens wear the act's era (1978 / 2008 / now); title, rulebook, Summit Lounge and history stay timeless Art Deco. */
  function syncEra(name) {
    var nm = name || screen, run = !!(state && !state.ended && (nm === "desk" || nm === "bunker" || nm === "deal"));
    var act = run && LD.actOf ? LD.actOf(Math.min(12, state.turn || 1)) : 0;
    if (LD.applyEra) LD.applyEra(act);
    [1, 2, 3].forEach(function (n) { document.body.classList.toggle("era-" + n, act === n); });
    return act;
  }
  function show(name) {
    hideLevelUpToast();
    if (typeof hideTip === "function") hideTip();
    syncEra(name);
    if (typeof PN !== "undefined" && PN.on && (name !== "desk" || PN.mode === "tip")) pennyStop();
    screen = name;
    document.body.classList.toggle("on-desk", name === "desk");
    if (LD.setMoneyCtx) LD.setMoneyCtx((name === "desk" || name === "end") && state && state.ladder ? state : null);
    if (name !== "desk" && typeof ladderCloseAll === "function") ladderCloseAll();
    ["title", "tutorial", "exec", "deal", "bunker", "desk", "end", "history", "boardroom", "cardfile", "ladder"].forEach(function (id) {
      var el = $("screen-" + id);
      if (!el) return;
      el.classList.toggle("on", id === name);
    });
    hideOverlay();
    if (name !== "desk" && typeof hideDoor === "function") hideDoor();
    window.scrollTo(0, 0);
  }

  /* ---------- Journey title ---------- */
  var JY = { mq: null, land: null };
  function jyLand() { return window.innerWidth / Math.max(1, window.innerHeight) >= 1.05; }
  function jyApplyStage() {
    var jy = $("jy"); if (!jy) return;
    var land = jyLand();
    if (JY.land === land && jy.getAttribute("data-ready")) return;
    JY.land = land;
    jy.classList.toggle("land", land); jy.classList.toggle("port", !land);
    jy.setAttribute("data-ready", "1");
    var key = land ? "landscape" : "portrait";
    var img = $("jy-poster"), vid = $("jy-video");
    if (img) img.src = "assets/journey/journey-" + key + ".webp";
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (vid) {
      if (still) { vid.removeAttribute("src"); vid.hidden = true; return; }
      vid.hidden = false;
      vid.classList.remove("playing");
      vid.poster = "assets/journey/journey-" + key + ".webp";
      vid.src = "assets/journey/journey-" + key + ".mp4";
      vid.muted = true;
      vid.onplaying = function () { vid.classList.add("playing"); };
      var pr = vid.play && vid.play(); if (pr && pr.catch) pr.catch(function () {});
    }
  }
  window.addEventListener("resize", function () { if (screen === "title") jyApplyStage(); });
  function jyPostcard(era) {
    var pc = $("jy-postcard"); if (!pc) return;
    var st = (LD.JOURNEY_STOPS || []).filter(function (x) { return x.era === era; })[0];
    Array.prototype.forEach.call(document.querySelectorAll(".jy-stop"), function (b) { b.classList.toggle("open", +b.getAttribute("data-era") === era && pc.hidden !== false || false); });
    if (!st || (!pc.hidden && +pc.getAttribute("data-era") === era)) { pc.hidden = true; pc.removeAttribute("data-era"); Array.prototype.forEach.call(document.querySelectorAll(".jy-stop"), function (b) { b.classList.remove("open"); }); return; }
    var prog = LD.journeyProgress(loadMeta());
    var status = prog.best >= era ? (era === 4 ? "You have sealed the hatch before." : "Stamped: you have climbed this far.") : era === 1 ? "Every climb departs from here." : "Not reached yet. Climb further to stamp it.";
    pc.innerHTML = '<div class="pc-k">Postcard from</div><h3>' + LD.escapeHtml(st.year + " · " + st.name) + "</h3><p>" + LD.escapeHtml(st.blurb) + '</p><p class="pc-st">' + LD.escapeHtml(status) + '</p><button type="button" class="pc-x" id="jy-pc-x" aria-label="Close postcard">×</button>';
    pc.setAttribute("data-era", era);
    pc.hidden = false;
    $("jy-pc-x").addEventListener("click", function (e) { e.stopPropagation(); tick(); jyPostcard(era); });
  }
  function renderTitle() {
    $("screen-title").innerHTML = LD.renderTitle({ meta: loadMeta(), seedDraft: seedDraft });
    JY.land = null;
    jyApplyStage();
    $("btn-new").addEventListener("click", function () {
      tick();
      selectedExec = "mara";
      goExec();
    });
    var cont = $("btn-continue");
    if (cont) {
      cont.addEventListener("click", function () {
        tick();
        var mr = loadMeta().midRun;
        jyDepart({ label: "Return ticket", stamp: "Resumed", era: mr && LD.actOf ? LD.actOf(Math.min(12, mr.turn || 1)) : 1, sub: mr ? "Q" + mr.turn : "" }, function () {
          state = loadMeta().midRun;
          if (state && LD.adoptRun) LD.adoptRun(state);
          if (state && LD.ensureSupply) LD.ensureSupply(state);
          if (state && LD.ensureWorld) LD.ensureWorld(state);
          if (state && LD.ensureFY) LD.ensureFY(state);
          if (state && LD.ladderMigrateRun) LD.ladderMigrateRun(state);
          crisisOpen = null;
          enterPlay();
          if (state && !state.ended) fyAfterOpen();
        });
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll(".jy-stop"), function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); tick(); jyPostcard(+b.getAttribute("data-era")); });
    });
    $("btn-how").addEventListener("click", function () { tick(); openHowTo(false); });
    var pro = $("btn-prosp");
    if (pro) pro.addEventListener("click", function () { tick(); openProspectus("assets"); });
    var snd = $("btn-sound");
    if (snd) snd.addEventListener("click", function () {
      SFX.toggle(); tick();
      var on = !/off/i.test(SFX.label());
      snd.classList.toggle("on", on); snd.setAttribute("aria-pressed", on); snd.setAttribute("aria-label", on ? "Sound on" : "Sound off");
      snd.innerHTML = LD.radioSvg(on);
    });
    $("btn-history").addEventListener("click", function () { tick(); show("history"); renderHistory(); });
    var devH = $("dev-house");
    if (devH) {
      devH.checked = !!LD.HOUSE_RULES;
      devH.addEventListener("change", function () { LD.HOUSE_RULES = devH.checked; });
    }
    $("btn-cardfile").addEventListener("click", function () { tick(); goCardFile("title", selectedExec || "mara"); });
    $("btn-boardroom").addEventListener("click", function () { tick(); openBoardroom("title"); });
  }

  /* Departure: ticket punch + stamp, then a push up the path into the era. Tap to skip. */
  var JD = { busy: false };
  function jyDepart(o, run) {
    o = o || {};
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || JD.busy) { run(); return; }
    JD.busy = true;
    var ER = LD.ERAS && LD.ERAS[o.era || 1], year = o.era === 3 ? "Today" : ER ? ER.year : "1978";
    var fx = document.createElement("div");
    fx.className = "jy-fx" + (jyLand() ? " land" : "");
    fx.setAttribute("role", "presentation");
    fx.innerHTML = '<div class="jf-bg"></div><div class="jf-ticket"><span class="jf-main"><small>' + LD.escapeHtml(o.label || "Admit one") + "</small><b>" + LD.escapeHtml(year + " · " + (ER ? ER.name : "The Street")) + "</b><em>" + LD.escapeHtml(o.sub || "Port Calder") + '</em></span><span class="jf-stub"><i class="jf-hole"></i></span><span class="jf-stamp">' + LD.escapeHtml(o.stamp || "Departed") + "<small>" + LD.escapeHtml(year) + "</small></span></div>";
    document.body.appendChild(fx);
    var done = false, t1, t2;
    function go() { if (done) return; done = true; try { run(); } catch (e) { setTimeout(function () { throw e; }); } fx.classList.add("out"); t2 = setTimeout(end, 480); }
    function end() { JD.busy = false; if (fx.parentNode) fx.parentNode.removeChild(fx); }
    fx.addEventListener("click", function () { clearTimeout(t1); if (!done) go(); else { clearTimeout(t2); end(); } });
    SFX.play && SFX.play("stamp");
    t1 = setTimeout(go, 400);
  }

  /* ---------- The Summit Lounge (concierge key rack) ---------- */
  function openBoardroom(back) {
    boardBack = back || "title";
    boardNotice = "";
    boardSel = null;
    boardBought = null;
    show("boardroom");
    renderBoardroom();
  }
  function renderBoardroom(keepScroll) {
    var root = $("screen-boardroom");
    var scroll = null;
    if (keepScroll) {
      scroll = { rack: (root.querySelector("#lg-rack") || {}).scrollTop || 0, rows: {} };
      Array.prototype.forEach.call(root.querySelectorAll("[data-hooks]"), function (h) { scroll.rows[h.getAttribute("data-hooks")] = h.scrollLeft; });
    }
    root.innerHTML = LD.renderBoardroom({ meta: loadMeta(), notice: boardNotice, sel: boardSel, bought: boardBought });
    if (scroll) {
      var rk = root.querySelector("#lg-rack"); if (rk) rk.scrollTop = scroll.rack;
      Array.prototype.forEach.call(root.querySelectorAll("[data-hooks]"), function (h) { var v = scroll.rows[h.getAttribute("data-hooks")]; if (v) h.scrollLeft = v; });
    } else {
      /* First open: make sure the selected tag is in view in its row. */
      var s0 = root.querySelector(".lt.sel");
      if (s0) { var hk = s0.parentNode, hr = hk.getBoundingClientRect(), sr = s0.getBoundingClientRect(); if (sr.right > hr.right) hk.scrollLeft += sr.left - hr.left - 12; }
    }
    /* Rows that hold more tags than fit get a soft right-edge fade and a "swipe" cue until scrolled to the end. */
    Array.prototype.forEach.call(root.querySelectorAll("[data-hooks]"), function (h) {
      var row = h.parentNode;
      function upd() { row.classList.toggle("more", h.scrollWidth - h.clientWidth - h.scrollLeft > 6); }
      upd();
      h.addEventListener("scroll", upd, { passive: true });
    });
    if (boardBought) { setTimeout(function () { boardBought = null; var t = root.querySelector(".lt-thunk"); if (t) t.classList.remove("lt-thunk"); }, 900); }
    Array.prototype.forEach.call(root.querySelectorAll("[data-lt]"), function (b) {
      b.addEventListener("click", function () {
        tick();
        boardSel = b.getAttribute("data-lt");
        boardNotice = "";
        renderBoardroom(true);
      });
    });
    var sign = root.querySelector("#lg-sign");
    if (sign) sign.addEventListener("click", function () {
      var key = sign.getAttribute("data-buy");
      var res = LD.buyItem(loadMeta(), key);
      if (!res.ok) { tick(); boardNotice = res.error; renderBoardroom(true); return; }
      var m = res.meta;
      if (res.item.wing === "perks" && res.item.key.indexOf("perk:") === 0 && m.equipped.length < LD.perkSlots(m)) m.equipped.push(res.item.key.slice(5));
      if (res.item.wing === "portfolio") { m.cosmetics[res.item.slot] = res.item.id; }
      saveMeta(m);
      applyCosmetics();
      SFX.play && SFX.play("stamp");
      boardSel = key;
      boardBought = key;
      boardNotice = "Signed: " + res.item.name + ". The concierge hands you the key.";
      renderBoardroom(true);
    });
    Array.prototype.forEach.call(root.querySelectorAll("[data-equip]"), function (b) {
      b.addEventListener("click", function () {
        tick();
        var parts = b.getAttribute("data-equip").split(":");
        var m = loadMeta();
        m.cosmetics[parts[0]] = parts[1];
        saveMeta(m);
        applyCosmetics();
        boardNotice = "";
        renderBoardroom(true);
      });
    });
    var cfo = root.querySelector("[data-cardfile]");
    if (cfo) cfo.addEventListener("click", function () { tick(); goCardFile("lounge", selectedExec); });
    Array.prototype.forEach.call(root.querySelectorAll("[data-pack-toggle]"), function (b) {
      b.addEventListener("click", function () {
        tick();
        var id = b.getAttribute("data-pack-toggle");
        var m = loadMeta();
        if (!Array.isArray(m.packsOff)) m.packsOff = [];
        var i = m.packsOff.indexOf(id);
        if (i === -1) m.packsOff.push(id); else m.packsOff.splice(i, 1);
        saveMeta(m);
        boardNotice = "";
        renderBoardroom(true);
      });
    });
    $("btn-br-play").addEventListener("click", function () { tick(); seedDraft = ""; goExec(); });
    setTimeout(function () { if (screen === "boardroom") pennyTip("dividends"); }, 400);
    $("btn-br-back").addEventListener("click", function () {
      tick();
      if (boardBack === "exec") goExec();
      else if (boardBack === "end" && state && state.ended) showEnd();
      else { show("title"); renderTitle(); }
    });
  }

  /* ---------- The Card File book (MG-14) ---------- */
  var cfUi = { exec: null, sel: null, selSlot: null, swap: null, up: null, notice: "", from: "exec", pg: 0, q: "", cost: null, own: "all", drawer: "open", turn: null, flash: null, perPage: 8, qOpen: false };
  function cfPhone() { return typeof window !== "undefined" && window.innerWidth <= 500; }
  function goCardFile(from, execId) {
    cfUi.from = from || "exec"; cfUi.exec = execId || selectedExec || "mara"; cfUi.sel = null; cfUi.selSlot = null; cfUi.swap = null; cfUi.up = null; cfUi.notice = ""; cfUi.pg = 0; cfUi.turn = null; cfUi.flash = null; cfUi.qOpen = false;
    cfUi.perPage = cfPhone() ? 4 : 8; cfUi.drawer = cfPhone() ? "closed" : "open";
    show("cardfile");
    renderCardFile();
  }
  function renderCardFile(keep) {
    var root = $("screen-cardfile"); if (!root) return;
    cfUi.perPage = cfPhone() ? 4 : 8;
    var bars = root.querySelector(".cfb-bars"), bst = keep && bars ? bars.scrollTop : 0, tl = root.querySelector(".cfb-tools"), tsl = keep && tl ? tl.scrollLeft : 0;
    var qf = document.activeElement && document.activeElement.id === "cf-q", qpos = qf ? document.activeElement.selectionStart : 0;
    root.innerHTML = LD.renderCardFile({ meta: loadMeta(), ui: cfUi });
    cfUi.turn = null; cfUi.flash = null;
    if (keep) { var b2 = root.querySelector(".cfb-bars"); if (b2) b2.scrollTop = bst; var t2 = root.querySelector(".cfb-tools"); if (t2) t2.scrollLeft = tsl; }
    var qi = $("cf-q");
    if (qf && qi) { qi.focus(); try { qi.setSelectionRange(qpos, qpos); } catch (e) {} }
    var lpDone = 0; /* a long-press or a swipe swallows the click that follows */
    function on(sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), function (b) { b.addEventListener("click", function (ev) { ev.stopPropagation(); if (Date.now() - lpDone < 450) return; tick(); fn(b); }); }); }
    function edit(op) {
      var res = LD.editDeck(loadMeta(), cfUi.exec, op);
      if (!res.ok) { if (res.needSlot) { cfUi.swap = op.id; cfUi.sel = null; cfUi.notice = ""; cfUi.drawer = "open"; } else cfUi.notice = res.error; renderCardFile(true); return false; }
      saveMeta(res.meta); return true;
    }
    function bookN() { return LD.cfBook(loadMeta(), cfUi.exec, cfUi).pages.length; }
    function turnTo(p) { var n = bookN(); p = Math.max(0, Math.min(n - 1, p)); if (p === (cfUi.pg | 0)) return; cfUi.turn = p > (cfUi.pg | 0) ? "next" : "prev"; cfUi.pg = p; renderCardFile(true); }
    function openSheet(id) { cfUi.sel = id; cfUi.selSlot = null; cfUi.swap = null; cfUi.notice = ""; renderCardFile(true); }
    var back = function () {
      if (cfUi.from === "lounge") { show("boardroom"); renderBoardroom(); }
      else if (cfUi.from === "title") { show("title"); renderTitle(); }
      else goExec();
    };
    on("#btn-cf-back", back);
    on("#btn-cf-done", function () {
      if (cfUi.from === "depart") {
        selectedExec = cfUi.exec || selectedExec;
        if (LD.ladderOn && LD.ladderOn()) { goLadderHome(selectedExec); return; }
        jyDepart({ label: "Admit one · " + LD.execById(selectedExec).name, stamp: "Departed", era: 1, sub: "Port Calder · " + LD.ratingName(currentRating(loadMeta())) }, startRun);
        return;
      }
      back();
    });
    on("#btn-cf-reset", function () { edit({ kind: "reset" }); cfUi.sel = null; cfUi.swap = null; cfUi.notice = "Back to the starter deck."; renderCardFile(true); });
    on("[data-cf-exec]", function (b) { cfUi.exec = b.getAttribute("data-cf-exec"); cfUi.sel = null; cfUi.swap = null; cfUi.notice = ""; var n = bookN(); if (cfUi.pg >= n) cfUi.pg = 0; renderCardFile(true); });
    on("#btn-cf-drawer", function () { cfUi.drawer = cfUi.drawer === "closed" ? "open" : "closed"; renderCardFile(true); });
    on("[data-cf-pg]", function (b) { turnTo(+b.getAttribute("data-cf-pg")); });
    on("[data-cf-tab]", function (b) { var t = LD.cfBook(loadMeta(), cfUi.exec, cfUi).tabs[b.getAttribute("data-cf-tab")]; if (t != null) turnTo(t); });
    on("[data-cf-cost]", function (b) { var k = b.getAttribute("data-cf-cost"); cfUi.cost = String(cfUi.cost) === k ? null : k; cfUi.pg = 0; renderCardFile(true); });
    on("#btn-cf-own", function () { var O = ["all", "owned", "buy"]; cfUi.own = O[(O.indexOf(cfUi.own || "all") + 1) % O.length]; cfUi.pg = 0; renderCardFile(true); });
    on("#btn-cf-clear", function () { cfUi.q = ""; cfUi.cost = null; cfUi.own = "all"; cfUi.qOpen = false; cfUi.pg = 0; renderCardFile(true); });
    on("#btn-cf-q", function () { cfUi.qOpen = true; renderCardFile(true); var q = $("cf-q"); if (q) q.focus(); });
    on("#btn-cf-qhide", function () { cfUi.qOpen = false; renderCardFile(true); });
    if (qi) qi.addEventListener("input", function () { cfUi.q = qi.value; cfUi.pg = 0; cfUi.qOpen = true; renderCardFile(true); });
    /* tap a card in the book: add it (the editor's own swap rules); a card you don't own yet opens its Buy sheet */
    on("[data-cf-pick]", function (b) {
      var id = b.getAttribute("data-cf-pick"), m = loadMeta();
      if (!LD.cfOwned(m, id)) { openSheet(id); return; }
      if (cfUi.swap) cfUi.swap = null;
      if (edit({ kind: "add", id: id })) { cfUi.notice = LD.cardDef(id).name + " is in the deck."; cfUi.flash = id; renderCardFile(true); }
    });
    on("[data-cf-unseen]", function () { cfUi.notice = "Not found yet: pick it from a reward in a run to file it."; renderCardFile(true); });
    on("[data-cf-info]", function (b) { openSheet(b.getAttribute("data-cf-info")); });
    on("[data-cf-lock]", function (b) { cfUi.sel = b.getAttribute("data-cf-lock"); cfUi.selSlot = -1; cfUi.swap = null; cfUi.notice = ""; renderCardFile(true); });
    /* tap a deck bar: take one copy out, or (while swapping) put the waiting card in its place */
    on("[data-cf-bar]", function (b) {
      var id = b.getAttribute("data-cf-bar"), ix = +b.getAttribute("data-cf-slot");
      if (cfUi.swap) { var nid = cfUi.swap; cfUi.swap = null; if (edit({ kind: "add", id: nid, slot: ix })) { cfUi.notice = LD.cardDef(nid).name + " is in, " + LD.cardDef(id).name + " is out."; cfUi.flash = nid; } renderCardFile(true); return; }
      if (LD.cardDef(id).r === "S") { cfUi.notice = "Starters fill the free slots. Tap a card in the book to replace one."; renderCardFile(true); return; }
      if (edit({ kind: "remove", slot: ix })) { cfUi.notice = LD.cardDef(id).name + " is out. A starter took the slot."; } renderCardFile(true);
    });
    on("[data-cf-close]", function () { cfUi.sel = null; cfUi.selSlot = null; cfUi.swap = null; cfUi.up = null; cfUi.notice = ""; renderCardFile(true); });
    on("[data-cf-add]", function (b) { var id = b.getAttribute("data-cf-add"); if (edit({ kind: "add", id: id })) { cfUi.notice = LD.cardDef(id).name + " is in the deck."; } renderCardFile(true); });
    on("[data-cf-rem]", function (b) {
      var id = b.getAttribute("data-cf-rem"), list = LD.deckFor(loadMeta(), cfUi.exec);
      var ix = cfUi.selSlot != null && cfUi.selSlot >= 0 && list[cfUi.selSlot] === id ? cfUi.selSlot : list.lastIndexOf(id);
      if (edit({ kind: "remove", slot: ix })) { cfUi.notice = LD.cardDef(id).name + " is out. A starter took the slot."; cfUi.selSlot = null; } renderCardFile(true);
    });
    on("[data-cf-up]", function (b) { cfUi.up = b.getAttribute("data-cf-up"); cfUi.notice = ""; renderCardFile(true); });
    on("[data-cf-upx]", function () { cfUi.up = null; cfUi.notice = ""; renderCardFile(true); });
    on("[data-cf-upgo]", function (b) {
      var res = LD.upgradeCard(loadMeta(), b.getAttribute("data-cf-upgo"));
      if (!res.ok) { cfUi.notice = res.error; renderCardFile(true); return; }
      saveMeta(res.meta); SFX.play && SFX.play("stamp");
      cfUi.notice = LD.cardDef(res.quote.id).name + " is ★" + res.grade + "."; renderCardFile(true);
      var nx = $("screen-cardfile").querySelector(".cf-up-c.next .dc"); if (nx) { nx.classList.add("cf-stamped"); }
    });
    on("[data-cf-buy]", function (b) {
      var res = LD.buyCard(loadMeta(), b.getAttribute("data-cf-buy"));
      if (!res.ok) { cfUi.notice = res.error; renderCardFile(true); return; }
      saveMeta(res.meta); SFX.play && SFX.play("stamp"); cfUi.notice = "Filed: " + res.card.name + " (◈" + res.price + ")."; renderCardFile(true);
    });
    /* swipe the pages left / right; long-press a card for the big view */
    var pgs = $("cfb-pages");
    if (pgs) {
      var sx = 0, sy = 0, st = 0, lpT = null, lpId = null, moved = false;
      pgs.addEventListener("pointerdown", function (ev) {
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        sx = ev.clientX; sy = ev.clientY; st = Date.now(); moved = false;
        var c = ev.target.closest && ev.target.closest("[data-cf-lp]"); lpId = c ? c.getAttribute("data-cf-lp") : null;
        clearTimeout(lpT); if (lpId) lpT = setTimeout(function () { lpT = null; if (moved) return; lpDone = Date.now(); if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {} openSheet(lpId); }, 480);
      });
      pgs.addEventListener("pointermove", function (ev) { if (Math.abs(ev.clientX - sx) > 10 || Math.abs(ev.clientY - sy) > 10) { moved = true; clearTimeout(lpT); } });
      pgs.addEventListener("pointercancel", function () { clearTimeout(lpT); });
      pgs.addEventListener("pointerup", function (ev) {
        clearTimeout(lpT);
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - st < 900) { lpDone = Date.now(); tick(); turnTo((cfUi.pg | 0) + (dx < 0 ? 1 : -1)); }
      });
      pgs.addEventListener("contextmenu", function (ev) { if (ev.target.closest && ev.target.closest("[data-cf-lp]")) ev.preventDefault(); });
    }
  }

  function applyCosmetics() {
    var eq = LD.equippedCosmetics(loadMeta());
    var cls = document.body.className.split(" ").filter(function (c) { return c && c.indexOf("cos-") !== 0; });
    Object.keys(eq).forEach(function (k) { cls.push("cos-" + k + "-" + eq[k]); });
    document.body.className = cls.join(" ");
  }

  function renderTutorial() {
    LD.TUTORIAL = (state && !state.ended ? LD.isHouse(state) : LD.HOUSE_RULES) ? LD.TUTORIAL_HOUSE : LD.TUTORIAL_SHOP;
    $("screen-tutorial").innerHTML = LD.renderTutorial(tutorialPage);
    function finish() {
      var meta = loadMeta();
      meta.seenTutorial = true;
      saveMeta(meta);
      if (screenIntent === "exec") goExec();
      else if ((screenIntent === "deal" || screenIntent === "bunker" || screenIntent === "play") && state) enterPlay();
      else { show("title"); renderTitle(); }
    }
    var next = $("btn-next");
    if (next) next.addEventListener("click", function () { tick(); tutorialPage += 1; renderTutorial(); });
    var skip = $("btn-skip");
    if (skip) skip.addEventListener("click", function () { tick(); tutorialPage = LD.TUTORIAL.length - 1; finish(); });
    var done = $("btn-done");
    if (done) done.addEventListener("click", function () { tick(); finish(); });
  }

  function goExec() {
    var meta = loadMeta();
    screenIntent = "exec";
    if (false && !meta.seenTutorial) {
      tutorialPage = 0;
      show("tutorial");
      renderTutorial();
      return;
    }
    show("exec");
    renderExec();
  }

  function currentRating(meta) {
    var max = LD.ratingUnlocked(meta, selectedExec);
    if (selectedRating == null || selectedRating > max) selectedRating = max;
    return selectedRating;
  }

  var perkFocus = null;
  function execIndex(id) { for (var i = 0; i < LD.EXECUTIVES.length; i++) if (LD.EXECUTIVES[i].id === id) return i; return 0; }
  function execOpts(meta) { return { meta: meta, selectedExec: selectedExec, rating: currentRating(meta), seedDraft: seedDraft, perkFocus: perkFocus }; }
  function renderExec() {
    var meta = loadMeta();
    if (!LD.execById(selectedExec)) selectedExec = "mara";
    $("screen-exec").innerHTML = LD.renderExec(execOpts(meta));
    bindExecCarousel();
    bindExecSide();
    if ((meta.finished | 0) >= 1) setTimeout(function () { if (screen === "exec") pennyTip("ratings"); }, 400);
  }
  function renderExecSide() {
    var side = $("cx-side"); if (!side) return renderExec();
    var meta = loadMeta();
    side.innerHTML = LD.renderExecSide(execOpts(meta));
    bindExecSide();
  }
  /* Move the carousel without rebuilding it, so the posters slide. */
  function selectExec(i, opts) {
    var n = LD.EXECUTIVES.length;
    i = ((i % n) + n) % n;
    var id = LD.EXECUTIVES[i].id;
    if (id === selectedExec && !(opts && opts.force)) return;
    selectedExec = id; selectedRating = null; perkFocus = null;
    var track = $("cx-track");
    if (!track) return renderExec();
    Array.prototype.forEach.call(track.querySelectorAll(".cx-poster"), function (p, k) {
      var o = LD.execOffset(k, i, n), a = Math.abs(o);
      var prev = +p.style.getPropertyValue("--o");
      if (Math.abs(prev - o) > 1.5) p.classList.add("cx-jump"); else p.classList.remove("cx-jump");
      p.style.setProperty("--o", o); p.style.setProperty("--a", a);
      p.classList.toggle("on", o === 0);
      if (a > 1) p.setAttribute("aria-hidden", "true"); else p.removeAttribute("aria-hidden");
    });
    requestAnimationFrame(function () { Array.prototype.forEach.call(track.querySelectorAll(".cx-jump"), function (p) { p.classList.remove("cx-jump"); }); });
    Array.prototype.forEach.call(document.querySelectorAll(".cx-dot"), function (d, k) { d.classList.toggle("on", k === i); d.setAttribute("aria-selected", String(k === i)); });
    if (!(opts && opts.silent)) tick();
    renderExecSide();
  }
  LD.selectExec = function (id) { selectExec(execIndex(id)); };
  function bindExecCarousel() {
    var stage = $("cx-stage"), track = $("cx-track");
    if (!stage || !track) return;
    $("cx-prev").addEventListener("click", function () { selectExec(execIndex(selectedExec) - 1); });
    $("cx-next").addEventListener("click", function () { selectExec(execIndex(selectedExec) + 1); });
    Array.prototype.forEach.call(document.querySelectorAll(".cx-dot"), function (d) {
      d.addEventListener("click", function () { selectExec(+d.getAttribute("data-i")); });
    });
    Array.prototype.forEach.call(track.querySelectorAll(".cx-poster"), function (p, k) {
      p.addEventListener("click", function () { if (drag.moved) return; if (k !== execIndex(selectedExec)) selectExec(k); });
    });
    /* Touch / mouse swipe with snap */
    var drag = { id: null, x0: 0, y0: 0, dx: 0, moved: false, t0: 0 };
    stage.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".cx-arrow")) return;
      drag.id = e.pointerId; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.dx = 0; drag.moved = false; drag.t0 = Date.now();
    });
    stage.addEventListener("pointermove", function (e) {
      if (drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { drag.moved = true; stage.classList.add("dragging"); try { stage.setPointerCapture(e.pointerId); } catch (er) {} }
      if (drag.moved) {
        drag.dx = dx;
        var ps = track.querySelectorAll(".cx-poster"), on = track.querySelector(".cx-poster.on") || ps[0];
        var stepPx = Math.max(60, on.offsetWidth * (parseFloat(getComputedStyle(track).getPropertyValue("--step")) || 76) / 100);
        Array.prototype.forEach.call(ps, function (p) { var f = (+p.style.getPropertyValue("--o")) + dx / stepPx; p.style.setProperty("--f", f.toFixed(3)); p.style.setProperty("--af", Math.abs(f).toFixed(3)); });
      }
    });
    function end(e) {
      if (drag.id !== e.pointerId) return;
      drag.id = null;
      stage.classList.remove("dragging");
      Array.prototype.forEach.call(track.querySelectorAll(".cx-poster"), function (p) { p.style.removeProperty("--f"); p.style.removeProperty("--af"); });
      if (drag.moved) {
        var w = stage.getBoundingClientRect().width, fast = Math.abs(drag.dx) / Math.max(1, Date.now() - drag.t0) > 0.45;
        if (Math.abs(drag.dx) > Math.min(70, w * 0.12) || (fast && Math.abs(drag.dx) > 24)) selectExec(execIndex(selectedExec) + (drag.dx < 0 ? 1 : -1));
        setTimeout(function () { drag.moved = false; }, 0);
      }
    }
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    stage.addEventListener("keydown", function (e) { if (e.key === "Enter") { var b = $("btn-start"); if (b && !b.disabled) b.click(); } });
  }
  document.addEventListener("keydown", function (e) {
    if (screen !== "exec" || !$("cx-stage")) return;
    var t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if ($("overlay") && !$("overlay").hidden && $("overlay").classList.contains("on")) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); selectExec(execIndex(selectedExec) - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); selectExec(execIndex(selectedExec) + 1); }
  });
  function bindExecSide() {
    var meta = loadMeta();
    var si = $("seed-input");
    if (si) si.addEventListener("input", function () { seedDraft = this.value.trim(); });
    var roll = $("btn-roll");
    if (roll) roll.addEventListener("click", function () { tick(); seedDraft = String((Math.floor(Math.random() * 900000) + 100000)); $("seed-input").value = seedDraft; });
    var max = LD.ratingUnlocked(meta, selectedExec);
    var rp = $("cx-r-prev"), rn = $("cx-r-next");
    if (rp) rp.addEventListener("click", function () { var r = currentRating(loadMeta()); if (r > 0) { tick(); selectedRating = r - 1; renderExecSide(); } });
    if (rn) rn.addEventListener("click", function () {
      var r = currentRating(loadMeta());
      if (r < max) { tick(); selectedRating = r + 1; renderExecSide(); return; }
      var nx = document.querySelector(".cx-next"); if (nx) { nx.classList.remove("cx-shake"); void nx.offsetWidth; nx.classList.add("cx-shake"); }
    });
    Array.prototype.forEach.call(document.querySelectorAll(".cx-pip"), function (btn) {
      btn.addEventListener("click", function () { tick(); selectedRating = +btn.getAttribute("data-rating"); renderExecSide(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".cx-tag"), function (btn) {
      btn.addEventListener("click", function () {
        tick(); var id = btn.getAttribute("data-perk-tag"), m = loadMeta();
        /* One tap: an owned perk equips (or unequips) straight away, and its tip opens so you see what it does. Locked perks just show the tip. */
        if (m.owned.indexOf("perk:" + id) !== -1) {
          var i = m.equipped.indexOf(id);
          if (i !== -1) m.equipped.splice(i, 1);
          else { m.equipped.push(id); var slots = LD.perkSlots(m, currentRating(m)); if (m.equipped.length > slots) m.equipped = m.equipped.slice(-slots); }
          saveMeta(m); perkFocus = id;
        } else perkFocus = perkFocus === id ? null : id;
        renderExecSide();
      });
    });
    var tx = $("cx-tip-x"); if (tx) tx.addEventListener("click", function () { tick(); perkFocus = null; renderExecSide(); });
    bindLoadoutChips($("cx-side"), false);
    bindExplain($("screen-exec"), null, { rating: currentRating(meta) });
    var dk = $("btn-deck");
    if (dk) dk.addEventListener("click", function () { tick(); goCardFile("exec", selectedExec); });
    var lo = $("btn-loadout");
    if (lo) lo.addEventListener("click", function () { tick(); openLoadoutSheet(); });
    $("btn-boardroom2").addEventListener("click", function () { tick(); openBoardroom("exec"); });
    $("btn-start").addEventListener("click", function () {
      if (!LD.isExecutiveUnlocked(selectedExec, loadMeta())) return;
      tick(); var si2 = $("seed-input"); if (si2) seedDraft = si2.value.trim();
      goCardFile("depart", selectedExec);
    });
    $("btn-back").addEventListener("click", function () { tick(); show("title"); renderTitle(); });
  }
  function openLoadoutSheet() {
    var ex = $("lo-extra");
    if (!ex) return;
    showFy('<div class="lo-sheet"><div class="kicker">Executive loadout</div>' + ex.innerHTML + "</div>", '<button class="btn btn-coral" id="lo-done">Done</button>', function () {
      bindLoadoutChips($("overlay"), true);
      $("lo-done").addEventListener("click", function () { tick(); hideOverlay(); });
    });
  }
  function bindLoadoutChips(root, inSheet) {
    if (!root) return;
    var after = function () { if (inSheet) { renderExec(); openLoadoutSheet(); } else renderExecSide(); };
    Array.prototype.forEach.call(root.querySelectorAll(".perk-chip[data-perk], .cx-tip-btn[data-perk]"), function (btn) {
      btn.addEventListener("click", function () {
        tick();
        var m = loadMeta();
        var id = btn.getAttribute("data-perk");
        var i = m.equipped.indexOf(id);
        if (i !== -1) m.equipped.splice(i, 1);
        else {
          m.equipped.push(id);
          var slots = LD.perkSlots(m);
          if (m.equipped.length > slots) m.equipped = m.equipped.slice(-slots);
        }
        saveMeta(m);
        after();
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll(".pack-chip"), function (btn) {
      btn.addEventListener("click", function () {
        tick();
        var m = loadMeta();
        var id = btn.getAttribute("data-pack");
        var i = m.packsOff.indexOf(id);
        if (i === -1) m.packsOff.push(id); else m.packsOff.splice(i, 1);
        saveMeta(m);
        after();
      });
    });
  }

  /* ---------- Life ladder: the home hub, Port Calder and the ladder end (ladder.js / ladder-ui.js) ---------- */
  var LH = { rung: null, sel: null, lastStage: 0, open: false, map: false, mapSel: null, zoom: null, flashT: 0 };
  function ladderScreen() {
    var el = $("screen-ladder");
    if (!el) { el = document.createElement("section"); el.id = "screen-ladder"; el.className = "screen ld-screen"; var sh = document.querySelector(".shell") || document.body; sh.appendChild(el); }
    return el;
  }
  function vw() { return window.innerWidth; }
  function vh() { return window.innerHeight; }
  function goLadderHome(execId) {
    selectedExec = execId || selectedExec;
    var meta = loadMeta();
    LH.rung = LD.ladderRung(meta, selectedExec); LH.sel = null; LH.lastStage = 0; LH.devCollapse = null;
    ladderScreen();
    show("ladder");
    paintLadderHome();
    /* Moving day: once per rung reached, marked before it plays so a reload does not replay it. */
    var m2 = loadMeta(), key = selectedExec + ":home", seen = (m2.ladderSeen || {})[key] | 0, r = LH.rung;
    if (seen < r) {
      m2.ladderSeen = m2.ladderSeen || {}; m2.ladderSeen[key] = r; saveMeta(m2);
      if (r >= 2 && LD.renderMovingDay) playMovingDay(r);
    }
  }
  LD.goLadderHome = goLadderHome;
  function playMovingDay(r) {
    var host = document.createElement("div"); host.innerHTML = LD.renderMovingDay(r, vw(), vh());
    var el = host.firstChild; document.body.appendChild(el);
    var gone = false, t1 = 0;
    function finish() {
      if (gone) return; gone = true; clearTimeout(t1);
      el.classList.add("done"); el.classList.add("out");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380);
    }
    el.addEventListener("click", function () { tick(); finish(); });
    t1 = setTimeout(finish, reduced() ? 1600 : 4200);
    SFX.play("win");
  }
  LD.qaMovingDay = function (r) { playMovingDay(r || 2); };
  function ladderFlash(host, msg) {
    var f = host.querySelector(".ld-flash");
    if (!f) { f = document.createElement("div"); f.className = "ld-flash"; f.setAttribute("role", "status"); host.appendChild(f); }
    f.textContent = msg; f.classList.remove("on"); void f.offsetWidth; f.classList.add("on");
    clearTimeout(LH.flashT); LH.flashT = setTimeout(function () { f.classList.remove("on"); }, 2200);
  }
  function crossfadeWindow(host) {
    var hub = host.querySelector("#ld-hub"); if (!hub) return;
    var st = +hub.getAttribute("data-stage");
    var go = function () { Array.prototype.forEach.call(hub.querySelectorAll(".ld-win"), function (im) { im.classList.toggle("on", +im.getAttribute("data-st") === st); }); };
    if (+hub.getAttribute("data-prev") !== st && !reduced()) requestAnimationFrame(function () { requestAnimationFrame(go); }); else go();
    LH.lastStage = st;
  }
  function paintLadderHome() {
    var el = ladderScreen(), meta = loadMeta();
    el.innerHTML = LD.renderLadderHome({ mode: "pre", meta: meta, exec: selectedExec, rung: LH.rung, sel: LH.sel, w: vw(), h: vh(), lastStage: LH.lastStage, collapse: LH.devCollapse });
    crossfadeWindow(el);
    bindLadderCommon(el, false);
    var go = $("ld-go");
    if (go) go.addEventListener("click", function () {
      tick();
      var r = LH.rung, ex = LD.execById(selectedExec);
      jyDepart({ label: "Admit one \u00b7 " + ex.name, stamp: "Departed", era: 1, sub: "Port Calder \u00b7 Rung " + r }, function () { startRun({ rung: r }); });
    });
    var se = $("ld-seats"); if (se) se.addEventListener("click", function () { tick(); goExec(); });
    Array.prototype.forEach.call(el.querySelectorAll(".ld-rung[data-rung]:not([disabled])"), function (b) {
      b.addEventListener("click", function () { tick(); LH.rung = +b.getAttribute("data-rung"); LH.sel = null; paintLadderHome(); });
    });
  }
  function bindLadderCommon(host, run) {
    Array.prototype.forEach.call(host.querySelectorAll(".ld-spot[data-room], .ld-tab[data-room]"), function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); tick(); var k = b.getAttribute("data-room"); LH.sel = LH.sel === k ? null : k; run ? paintLadderHub() : paintLadderHome(); });
    });
    var sx = host.querySelector("#ld-sheet-x"); if (sx) sx.addEventListener("click", function () { tick(); LH.sel = null; run ? paintLadderHub() : paintLadderHome(); });
    var wc = host.querySelector("#ld-wchip");
    if (wc) wc.addEventListener("click", function () {
      tick();
      var r = run ? LD.rungOf(state) : LH.rung, m = LD.meterView("collapse", r), v = run ? state.collapse : 20, stg = m.stages[LD.ladderStage(v) - 1] || ["", ""];
      ladderFlash(host, m.name + ": " + stg[1]);
    });
    var mp = host.querySelector("#ld-map"); if (mp) mp.addEventListener("click", function () { tick(); openPortCalder(); });
  }
  /* In-run hub: the house turn is replaced by the home plate. */
  function openLadderHub() {
    if (!state || !state.ladder) return;
    if (document.body.classList.contains("in-fight") || (typeof doorOpen === "function" && doorOpen())) return;
    LH.open = true;
    var sb = $("house-peek"); if (sb) sb.hidden = true;
    paintLadderHub();
  }
  function paintLadderHub() {
    var root = $("house-root"); if (!root || !state) return;
    root.hidden = false; root.classList.add("is-open", "ld-host");
    root.innerHTML = LD.renderLadderHome({ mode: "run", state: state, meta: loadMeta(), sel: LH.sel, w: vw(), h: vh(), lastStage: LH.lastStage, canEnd: houseCanEndQ() });
    crossfadeWindow(root);
    bindLadderCommon(root, true);
    var dk = $("ld-desk"); if (dk) dk.addEventListener("click", function () { tick(); closeLadderHub(); });
    var eq = $("ld-endq"); if (eq) eq.addEventListener("click", function () { tick(); closeLadderHub(true); endQuarter(); });
    var gt = $("ld-gate-take");
    if (gt) gt.addEventListener("click", function () {
      tick();
      var r = LD.ladderTakeMeeting(state); if (!r.ok) { ladderFlash(root, r.error); return; }
      state = r.state; persistRun(); paintLadderHub(); SFX.play("boss");
      var g = LD.ladderGate(state); ladderFlash($("house-root"), "Meeting set. Sign this quarter's deal and " + (g ? g.who : "they") + " knocks.");
    });
    var gw = $("ld-gate-wait");
    if (gw) gw.addEventListener("click", function () {
      tick();
      var r = LD.ladderKeepBuilding(state); if (!r.ok) return;
      state = r.state; persistRun(); paintLadderHub();
      ladderFlash($("house-root"), "The meeting waits for Q" + LD.LADDER_QUARTERS + ". Each quarter it waits pays more and hits harder.");
    });
    var bw = $("ld-borrow");
    if (bw) bw.addEventListener("click", function () {
      tick();
      var k = bw.getAttribute("data-room"), r = LD.ladderBorrowToBuild(state, k);
      if (!r.ok) { ladderFlash(root, r.error); return; }
      state = r.state; persistRun(); paintLadderHub();
      ladderFlash($("house-root"), LD.ladderRoomName(k, LD.rungOf(state)) + " ordered on credit. Ready at the close of Q" + state.turn + ".");
    });
    var bu = $("ld-build");
    if (bu) bu.addEventListener("click", function () {
      tick();
      var why = bu.getAttribute("data-why"); if (why) { ladderFlash(root, why); return; }
      var k = bu.getAttribute("data-room"), r = LD.eraUpgrade(state, k);
      if (!r.ok) { ladderFlash(root, r.error); return; }
      state = r.state; persistRun(); paintLadderHub();
      ladderFlash($("house-root"), LD.ladderRoomName(k, LD.rungOf(state)) + " ordered. Ready at the close of Q" + state.turn + ".");
    });
  }
  function closeLadderHub(quiet) {
    if (!LH.open) return;
    LH.open = false; LH.sel = null;
    var root = $("house-root"); if (root) { root.innerHTML = ""; root.hidden = true; root.classList.remove("is-open", "ld-host"); }
    if (!quiet) { if (seatedNow() && SD.t > 0) seatPull("in"); attachHousePeek(); }
    else if (seatedNow() && SD.t > 0) seatPull("in");
  }
  /* Port Calder overlay: one per page, over whatever is under it. */
  function openPortCalder(sel) {
    LH.map = true; LH.mapSel = sel || null; LH.zoom = null;
    var meta = loadMeta(), r = state && state.ladder && !state.ended && LH.open ? LD.rungOf(state) : LH.rung || 1;
    var seen = (meta.ladderSeen || {})[selectedExec + ":map"] | 0, reveal = null;
    if (r >= 2 && seen < r && seen >= 1) reveal = "market";
    if (seen < r) { meta.ladderSeen = meta.ladderSeen || {}; meta.ladderSeen[selectedExec + ":map"] = r; saveMeta(meta); }
    paintPortCalder(reveal);
  }
  function paintPortCalder(reveal) {
    var host = $("ld-map-host");
    if (!host) { host = document.createElement("div"); host.id = "ld-map-host"; document.body.appendChild(host); }
    var live = state && state.ladder && !state.ended && LH.open ? state : null;
    var r = live ? LD.rungOf(live) : LH.rung || 1;
    host.innerHTML = LD.renderPortCalder({ state: live, rung: r, w: vw(), h: vh(), reveal: reveal || null, sel: LH.mapSel });
    host.hidden = false;
    if (reveal) requestAnimationFrame(function () { requestAnimationFrame(function () {
      Array.prototype.forEach.call(host.querySelectorAll(".pc-veil.lifting"), function (v) { v.classList.add("gone"); });
      Array.prototype.forEach.call(host.querySelectorAll(".pc-label.fresh"), function (v) { v.classList.add("in"); });
    }); });
    var x = $("pc-x"); if (x) x.addEventListener("click", function () { tick(); closePortCalder(); });
    Array.prototype.forEach.call(host.querySelectorAll(".pc-pin[data-deal]"), function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); tick(); LH.mapSel = b.getAttribute("data-deal"); paintPortCalder(); });
    });
    Array.prototype.forEach.call(host.querySelectorAll(".pc-lock[data-district]"), function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); tick(); var d = LD.PORT_CALDER.districts.filter(function (q) { return q.id === b.getAttribute("data-district"); })[0]; ladderFlash(host, d.name + " opens at " + d.req.toLowerCase() + "."); });
    });
    Array.prototype.forEach.call(host.querySelectorAll(".pc-label[data-district]"), function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation(); tick();
        var z = $("pc-zoom"), id = b.getAttribute("data-district"); if (!z) return;
        if (LH.zoom === id) { LH.zoom = null; z.style.transform = ""; z.classList.remove("zoomed"); return; }
        LH.zoom = id;
        var rc = b.getBoundingClientRect(), ox = rc.left + rc.width / 2, oy = rc.top + rc.height / 2;
        z.style.transformOrigin = Math.round(ox) + "px " + Math.round(oy) + "px"; z.classList.add("zoomed"); z.style.transform = "scale(1.6)";
      });
    });
    var cl = $("ldc-close"), sc = $("ldc-scrim");
    [cl, sc].forEach(function (n) { if (n) n.addEventListener("click", function () { tick(); LH.mapSel = null; paintPortCalder(); }); });
    var tk = $("ldc-take");
    if (tk) tk.addEventListener("click", function () {
      tick();
      var id = tk.getAttribute("data-deal");
      closePortCalder(); closeLadderHub(); 
      setTimeout(function () { selectDealPin(id); }, 60);
    });
  }
  function closePortCalder() {
    LH.map = false; LH.mapSel = null;
    var host = $("ld-map-host"); if (host) { host.innerHTML = ""; host.hidden = true; }
  }
  function ladderCloseAll() { if (LH.map) closePortCalder(); if (LH.open) closeLadderHub(true); }
  window.addEventListener("resize", function () {
    if (LH.map) paintPortCalder();
    if (LH.open) paintLadderHub();
    else if (screen === "ladder") paintLadderHome();
    else if (screen === "end" && state && state.ladder) paintLadderEnd(endInfo());
  });
  /* QA hatch (?qa=1 only): record and show a finished run built headless, for the ladder end screenshots. */
  try { if (/[?&]qa=1(?:&|$)/.test(location.search)) LD.qaEnd = function (st) { state = st; recordEnding(); showEnd(); }; } catch (e) {}
  function paintLadderEnd(info) {
    var host = $("screen-end"), meta = loadMeta();
    host.classList.remove("rc-host");
    host.innerHTML = LD.renderLadderEnd(state, info, meta, vw(), vh());
    if (info && !info.soundDone) { info.soundDone = true; SFX.play(state.ending && state.ending.kind === "win" ? "win" : "lose"); }
    $("ld-end-home").addEventListener("click", function () { tick(); goLadderHome(state.executiveId); });
    $("ld-end-again").addEventListener("click", function () { tick(); selectedExec = state.executiveId; seedDraft = ""; var r = LD.rungOf(state); startRun({ rung: r }); });
    $("ld-end-title").addEventListener("click", function () { tick(); show("title"); renderTitle(); });
  }

  function startRun(ladder) {
    var meta = loadMeta();
    var rating = currentRating(meta);
    /* Every new run is a ladder run (the twelve-quarter run is retired); ?classic=1 and ?fullyear=1 stay QA hatches. */
    if (!ladder && LD.ladderOn && LD.ladderOn()) ladder = { rung: LD.ladderRung(meta, selectedExec) };
    if (ladder && LD.ladderRung) { var cur = LD.ladderRung(meta, selectedExec); ladder = { rung: Math.min(ladder.rung || cur, cur), replay: (ladder.rung || cur) < cur }; }
    state = LD.createRun({ seed: seedDraft, executiveId: selectedExec, rating: rating, perks: meta.equipped.slice(0, LD.perkSlots(meta, rating)), packs: LD.activePacks(meta), level: LD.execLevel ? LD.execLevel(meta, selectedExec) : 1, loadout: LD.deckFor ? LD.deckFor(meta, selectedExec) : null, grades: LD.gradesFor ? LD.gradesFor(meta) : null, ladder: ladder || undefined });
    LH.sel = null; LH.lastStage = 0;
    if (state.fy) state.fy.actIntro = 1;
    lastEnd = null;
    crisisOpen = null;
    lastFired = [];
    clearSel();
    hidePins = false;
    persistRun();
    enterPlay();
    var startTour = false;
    if (PN.forceStart) { PN.forceStart = false; pennySave(function (p) { p.offered = true; }); startTour = true; }
    else if (rating === 0 && pennyShouldOffer()) { pennySave(function (p) { p.offered = true; }); startTour = true; }
    PN.pendingOffer = startTour;
    fyAfterOpen();
    if (PN.pendingOffer && !($("overlay") && $("overlay").classList.contains("on"))) {
      PN.pendingOffer = false;
      pennyStart({ offer: true });
    }
  }

  function enterPlay() {
    if (!state) { show("title"); renderTitle(); return; }
    if (LD.ensureWorld) LD.ensureWorld(state);
    if (state.ended) { showEnd(); return; }
    show("desk");
    renderDesk();
  }

  /* ---------- Desk (world map) ---------- */
  var sel = { deal: null, region: null, net: null, choice: null };
  var hidePins = false;
  var lens = "none";
  var mq = window.matchMedia ? window.matchMedia("(orientation: landscape) and (min-width: 900px)") : null;
  var rmq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function isPhone() { return !(mq && mq.matches); }
  function reduced() { return !!(rmq && rmq.matches); }

  function coachInfo() {
    var meta = loadMeta();
    if (meta.coachDone || !state || state.turn !== 1 || PN.on) return {};
    if (state.phase === "deal") {
      if (sel.deal) return {};
      var pick = state.offered[0];
      state.offered.forEach(function (id) { if (LD.dealKind(LD.dealById(id)) === "claim") pick = id; });
      return { coach: "pin", coachDeal: pick, coachText: "Tap the glowing pin to open a deal" };
    }
    if (!(LD.isHouse && LD.isHouse(state)) && !state.bunkerActedThisTurn) return { coach: "bunker", coachText: "Build your bunker (optional)" };
    return { coach: "end", coachText: "End the quarter and watch the world react" };
  }

  function uiOpts() {
    var c = coachInfo();
    var phone = isPhone();
    return { selDeal: seatedNow() && pkOn() ? null : sel.deal, selRegion: sel.region, selNet: sel.net, coach: c.coach, coachDeal: c.coachDeal, coachText: c.coachText,
      hidePins: hidePins, lens: lens, interactive: true, phone: phone, globe: !phone };
  }

  function renderDesk(from) {
    syncEra("desk");
    travelPrimeIdle();
    if (LD.seatedOn && LD.seatedOn(state)) { renderSeatedDesk(from); return; }
    var el = $("screen-desk");
    el.innerHTML = LD.renderDesk(state, uiOpts());
    bindDesk();
    if (LD.O4) LD.O4.mount(state);
    armTicker();
    if (from) animateMeters(from);
    if (LD.isHouse && LD.isHouse(state)) {
      preloadHousePlates();
      attachHousePeek();
      if (HV.facing && !HV.turning) refreshHouseChrome();
    }
  }
  var tickerTimer = null;
  function armTicker() {
    if (tickerTimer) { clearInterval(tickerTimer); tickerTimer = null; }
    var wrap = document.querySelector(".desk .tick-wrap");
    if (!wrap) return;
    var items = wrap.querySelectorAll(".tick-msg");
    if (items.length < 2) return;
    var i = 0;
    tickerTimer = setInterval(function () {
      if (!document.body.contains(wrap)) { clearInterval(tickerTimer); tickerTimer = null; return; }
      items[i].classList.remove("on");
      if (items[i].tagName === "BUTTON") items[i].tabIndex = -1;
      i = (i + 1) % items.length;
      items[i].classList.add("on");
      if (items[i].tagName === "BUTTON") items[i].tabIndex = 0;
    }, 4200);
  }

  function animateMeters(from) {
    var map = { cash: from.cash, unrest: from.unrest, collapse: from.collapse };
    Array.prototype.forEach.call(document.querySelectorAll(".desk .meter"), function (m) {
      var key = m.className.match(/m-(\w+)/)[1];
      var to = +m.getAttribute("data-num");
      var start = map[key];
      if (start == null || start === to) return;
      var bar = m.querySelector(".m-bar span");
      var val = m.querySelector(".m-val");
      var money = m.getAttribute("data-money");
      bar.style.transition = "none";
      bar.style.width = Math.max(0, Math.min(100, start)) + "%";
      /* office fixtures (dials, LED strips) read --v */
      if (m.style.getPropertyValue("--v")) m.style.setProperty("--v", Math.max(0, Math.min(100, start)));
      void bar.offsetWidth;
      bar.style.transition = "";
      bar.style.width = Math.max(0, Math.min(100, to)) + "%";
      if (m.style.getPropertyValue("--v")) requestAnimationFrame(function () { m.style.setProperty("--v", Math.max(0, Math.min(100, to))); });
      m.classList.add(to > start ? "rise" : "fall");
      var d = to - start, pop = document.createElement("span");
      var goodUp = key === "cash";
      pop.className = "m-pop " + ((d > 0) === goodUp ? "up" : "down");
      pop.textContent = (d > 0 ? "+" : "−") + (money ? LD.formatMoney(Math.abs(d)) : Math.abs(d));
      m.appendChild(pop);
      setTimeout(function () { if (pop.parentNode) pop.parentNode.removeChild(pop); }, 1700);
      if (key === "cash" && d > 0) SFX.play("coin");
      var t0 = null;
      function stepFn(t) {
        if (!t0) t0 = t;
        var k = Math.min(1, (t - t0) / 900);
        var v = Math.round(start + (to - start) * (1 - Math.pow(1 - k, 3)));
        val.textContent = money ? LD.formatMoney(v) : v;
        if (k < 1) requestAnimationFrame(stepFn);
      }
      requestAnimationFrame(stepFn);
    });
  }


  /* ---------- House rules, seated desk (B): first person at the 1978 desk. Only LD.seatedOn(state) runs reach this. ---------- */
  var SD = { fan: false, t: 0, raf: 0, pull: null, offhook: false, picking: false };
  function seatedNow() { return !!(state && LD.seatedOn && LD.seatedOn(state) && document.querySelector("#screen-desk .desk.sd")); }
  function seatK(W, H) { return W <= 500 ? 1 : LD.seatLandscape(W, H) ? 1.15 : 1.25; }
  function seatedUi() {
    return { sel: { deal: sel.deal, region: sel.region, net: sel.net }, fan: SD.fan, closing: hidePins, land: LD.seatLandscape(window.innerWidth, window.innerHeight),
      dossier: LD.renderDossier(state, uiOpts()), peek: !!(LD.houseCanPeek && LD.houseCanPeek(state)), badge: state.phase === "bunker" && !state.bunkerActedThisTurn && houseCardKind() ? "!" : "",
      offhook: !!SD.offhook };
  }
  var phonePre = {};
  function preloadPhoneHand() {   /* the exec's phone-hand sprite is ready before the phone rings, so the pick-up never pops in */
    var h = LD.seatPhoneHand && LD.seatPhoneHand(state);
    if (!h || phonePre[h.src]) return;
    var im = new Image(); im.onerror = function () { var f = new Image(); f.src = h.fallback; phonePre[h.fallback] = f; };
    im.src = h.src; phonePre[h.src] = im;
  }
  function renderSeatedDesk(from) {
    if (pkDefer(function () { renderSeatedDesk(from); })) return;
    var el = $("screen-desk");
    preloadPhoneHand();
    if (tickerTimer) { clearInterval(tickerTimer); tickerTimer = null; }
    seatPeekKill();
    el.innerHTML = LD.renderSeatedDesk(state, seatedUi());
    if (LD.seatIslandSync) LD.seatIslandSync(el);
    bindSeated();
    placeSeated();
    if (from) seatDeltas(from);
    preloadHousePlates();
    if (el.querySelector(".desk.sd.has-props")) { LD.seatPropsFor(state).forEach(function (q) { pkPreload(q.art); }); pkPreload("stamp"); }
    if (HV.facing && !HV.turning) refreshHouseChrome();
  }
  /* cash / unrest / collapse changes float off the HUD */
  function seatDeltas(from) {
    [["cash", state.cash - from.cash, true], ["unrest", state.unrest - from.unrest, false], ["collapse", state.collapse - from.collapse, false]].forEach(function (x, i) {
      if (!x[1]) return;
      var host = document.querySelector(".desk.sd .sd-hud " + (x[0] === "cash" ? ".sd-cash" : ".m-" + x[0]));
      if (!host) return;
      var pop = document.createElement("span"), good = x[2] ? x[1] > 0 : x[1] < 0;
      pop.className = "sd-pop " + (good ? "up" : "down");
      pop.textContent = (x[1] > 0 ? "+" : "−") + (x[0] === "cash" ? LD.formatMoney(Math.abs(x[1])) : Math.abs(x[1]));
      pop.style.animationDelay = i * 140 + "ms";
      host.appendChild(pop);
      setTimeout(function () { if (pop.parentNode) pop.parentNode.removeChild(pop); }, 1900);
      if (x[0] === "cash" && x[1] > 0) SFX.play("coin");
    });
  }
  /* Plate -> screen for the rig and every data-plate element. */
  function col2(W, H) { var c = LD.seatColumn(W, H); return [c[0], c[1]]; }
  function placeSeated() {
    var desk = document.querySelector("#screen-desk .desk.sd"); if (!desk) return;
    var W = window.innerWidth, H = window.innerHeight, k = seatK(W, H), f = LD.seatFrame(W, H), land = f.land;
    desk.style.setProperty("--k", k);
    desk.classList.toggle("is-land", land);
    var col = LD.seatColumn(W, H);
    desk.style.setProperty("--col-l", Math.round(col[0]) + "px"); desk.style.setProperty("--col-r", Math.round(W - col[1]) + "px");
    var hud = desk.querySelector(".sd-hud"), hb = hud ? hud.getBoundingClientRect().bottom : 0;
    desk.style.setProperty("--hud", Math.round(hb) + "px");
    seatApplyPose(desk, SD.t);
    layoutFan(desk);
    var ui = desk.querySelector(".sd-ui"); if (!ui) return;
    Array.prototype.forEach.call(ui.querySelectorAll("[data-plate]"), function (n) {
      var p = n.getAttribute("data-plate").split(",").map(Number), q = LD.seatToScreen(f, p[0], p[1]);
      n.style.left = q[0].toFixed(1) + "px"; n.style.top = q[1].toFixed(1) + "px";
      var pw = n.getAttribute("data-pw");
      if (pw) { pw = pw.split(",").map(Number); n.style.width = (pw[0] * f.s).toFixed(1) + "px"; n.style.height = (pw[1] * f.s).toFixed(1) + "px"; }
      var r = n.getAttribute("data-r");
      if (r) { r = r.split(",").map(Number); n.style.width = (2 * r[0] * f.s).toFixed(1) + "px"; n.style.height = (2 * r[1] * f.s).toFixed(1) + "px"; }
    });
    /* the rotary phone: a little smaller on phones, then slid fully inside the screen (the plate is cropped at the sides there) */
    var rot = ui.querySelector("#btn-phone.sd-rotary");
    if (rot) {
      if (W <= 500 && !rot.classList.contains("sd-ph")) { rot.style.width = (parseFloat(rot.style.width) * 0.8).toFixed(1) + "px"; rot.style.height = (parseFloat(rot.style.height) * 0.8).toFixed(1) + "px"; rot.style.top = (parseFloat(rot.style.top) - H * 0.04).toFixed(1) + "px"; }
      var rr = rot.getBoundingClientRect(), lim = land && W > 900 ? col2(W, H) : [0, W];
      var sx = 0;
      if (rr.right > lim[1] - 8) sx = lim[1] - 8 - rr.right; else if (rr.left < lim[0] + 8) sx = lim[0] + 8 - rr.left;
      if (sx) rot.style.left = (parseFloat(rot.style.left) + sx).toFixed(1) + "px";
    }
    /* prop stickers: keep each one inside the stage (the rim props sit near the edges) */
    Array.prototype.forEach.call(ui.querySelectorAll(".sd-stk"), function (t) {
      t.style.marginLeft = "0px"; t.style.marginTop = ""; var r = t.getBoundingClientRect(), dx = 0;
      if (r.left < 4) dx = 4 - r.left; else if (r.right > W - 4) dx = W - 4 - r.right;
      if (dx) t.style.marginLeft = dx.toFixed(1) + "px";
      /* paper tags sit low on the props: slide one clear of the chair-arm buttons (Case / Phone / Bunker) when they meet */
      r = t.getBoundingClientRect();
      Array.prototype.forEach.call(desk.querySelectorAll(".sd-left .sd-brass, .sd-bunker:not([hidden])"), function (b) {
        var q = b.getBoundingClientRect(); if (!q.width || q.bottom < r.top || q.top > r.bottom || q.right < r.left || q.left > r.right) return;
        var right = q.left + q.width / 2 < W / 2, m = parseFloat(t.style.marginLeft) || 0;
        m += right ? q.right + 4 - r.left : q.left - 4 - r.right;
        t.style.marginLeft = m.toFixed(1) + "px"; r = t.getBoundingClientRect();
      });
    });
    /* and never on each other: nudge a tag that meets its left neighbour apart, half each way (lower one down a touch if no room) */
    var tg = Array.prototype.slice.call(ui.querySelectorAll(".sd-prop .sd-stk")).sort(function (a, b) { return a.getBoundingClientRect().left - b.getBoundingClientRect().left; });
    for (var ti = 1; ti < tg.length; ti++) {
      var A = tg[ti - 1].getBoundingClientRect(), B = tg[ti].getBoundingClientRect();
      var ox = A.right + 3 - B.left, oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (ox <= 0 || oy <= 0) continue;
      var ma = parseFloat(tg[ti - 1].style.marginLeft) || 0, mb = parseFloat(tg[ti].style.marginLeft) || 0;
      var leftRoom = Math.max(0, A.left - 4), rightRoom = Math.max(0, W - 4 - B.right);
      var gb = Math.min(rightRoom, ox / 2), ga = Math.min(leftRoom, ox - gb); gb = Math.min(rightRoom, ox - ga);
      tg[ti - 1].style.marginLeft = (ma - ga).toFixed(1) + "px"; tg[ti].style.marginLeft = (mb + gb).toFixed(1) + "px";
      if (ga + gb < ox - 0.5) tg[ti].style.marginTop = (oy + 3).toFixed(1) + "px"; else tg[ti].style.marginTop = "";
    }
  }
  /* Landscape: the room carries on behind the side panels (a wider painting of the same office, lined up with the plate). */
  function seatWide(root, f, t) {
    var bg = root && root.querySelector(".sd-bg"); if (!bg) return;
    var im = bg.querySelector(".sd-wide");
    if (!f.land) { if (im) im.style.display = "none"; return; }
    var pw = root.querySelector && root.querySelector(".sd-v3[data-wide]");   /* a fight plate with its own wide (2008 places, the Ticker's floor) */
    var RW = pw ? { src: pw.getAttribute("data-wide"), x0: 640 } : ((LD.seatEraSet && LD.seatEraSet(state)) || {}).roomWide || LD.SEAT.roomWide, X0 = RW.x0;
    if (!im) { im = document.createElement("img"); im.className = "sd-wide"; im.alt = ""; im.draggable = false; bg.appendChild(im); }
    if (im.getAttribute("src") !== RW.src) im.setAttribute("src", RW.src);
    im.style.display = "";
    im.style.transform = "translate(" + (f.tx - X0 * f.s).toFixed(2) + "px," + f.ty.toFixed(2) + "px) scale(" + f.s.toFixed(5) + ")";
    im.style.opacity = String(Math.max(0, 1 - (t || 0) * 1.4).toFixed(3));
    /* Now: a wide painted with island stages carries the window's smoke / fire on past the plate (crossfaded like .sd-isl) */
    var ws = bg.querySelector(".sd-wide-st"), ST = RW.stages, isl = ST && LD.seatIslandEra && LD.seatIslandEra(state);
    if (!isl) { if (ws) ws.style.display = "none"; return; }
    if (!ws || ws.getAttribute("data-src") !== RW.src) {
      if (ws) ws.parentNode.removeChild(ws);
      ws = document.createElement("div"); ws.className = "sd-wide-st"; ws.setAttribute("data-src", RW.src);
      [2, 3].forEach(function (k) { if (ST[k]) { var x = document.createElement("img"); x.className = "sd-wide-p" + k; x.alt = ""; x.draggable = false; x.src = ST[k]; ws.appendChild(x); } });
      bg.appendChild(ws);
    }
    var st = LD.seatIslandStage(state), cls = "sd-wide-st st-" + st;
    if (ws.className !== cls) { if (!ws.getAttribute("data-st")) ws.className = cls; else requestAnimationFrame(function () { ws.className = cls; }); ws.setAttribute("data-st", st); }
    ws.style.display = ""; ws.style.transform = im.style.transform; ws.style.opacity = im.style.opacity;
  }
  /* Pose of the desk rig: t 0 = first person, 1 = the turn rig's frame 1 (Mara in, hands out). */
  function seatApplyPose(root, t) {
    if (!root) return;
    var W = window.innerWidth, H = window.innerHeight, a = LD.seatFrame(W, H), b = LD.seatRigFrame(W, H), P = LD.seatPullAt(t);
    /* an exec desk painted at another scale than his turn plates: the pull-back lands the desk on the turn's frame 1 */
    var FS = LD.seatEraSet && state ? LD.seatEraSet(state) : null;
    if (!b.land && LD.houseKeepX && state) b = { s: b.s, tx: LD.houseKeepX(b.tx, b.s, state), ty: b.ty, land: b.land }; /* same framing as the house rig */
    if (FS && FS.fit) b = LD.seatFitFrame(b, FS.fit);
    var f = t <= 0 ? a : t >= 1 ? b : LD.seatLerpFrame(a, b, P.e);
    var rig = root.querySelector(".sd-rig"); if (!rig) return;
    rig.style.transform = "translate(" + f.tx.toFixed(2) + "px," + f.ty.toFixed(2) + "px) scale(" + f.s.toFixed(5) + ")";
    seatWide(root, { land: a.land, tx: f.tx, ty: f.ty, s: f.s }, t);
    var tr = root.querySelector(".sd-trig");
    if (tr) { var tu = Math.max(0, Math.min(1, (t - 0.5) / 0.45)); tr.style.transform = rig.style.transform; tr.style.opacity = (tu * tu * (3 - 2 * tu)).toFixed(3); }
    var m = rig.querySelector(".sd-mara"), hs = rig.querySelectorAll(".sd-hands");
    if (m) {
      if (P.mara.a <= 0.001) { m.style.opacity = "0"; m.style.transform = ""; m.style.filter = ""; }
      else { m.style.opacity = P.mara.a.toFixed(3); m.style.transform = "translate(0," + P.mara.dy.toFixed(1) + "px) scale(" + P.mara.k.toFixed(4) + ")"; m.style.filter = P.mara.blur > 0.05 ? "blur(" + (P.mara.blur / f.s).toFixed(2) + "px)" : ""; }
    }
    Array.prototype.forEach.call(hs, function (n) {
      if (t <= 0) { n.style.transform = ""; n.style.filter = ""; n.style.removeProperty("--ha"); return; }
      n.style.setProperty("--ha", P.hands.a.toFixed(3));
      n.style.transform = "translate(0," + P.hands.dy.toFixed(1) + "px)"; n.style.filter = P.hands.blur > 0.05 ? "blur(" + (P.hands.blur / f.s).toFixed(2) + "px)" : "";
    });
    root.classList.toggle("is-pulling", t > 0);
    root.style.setProperty("--pull", t.toFixed(3));
  }
  LD.seatPose = function (t) { SD.t = t; seatApplyPose(document.querySelector("#screen-desk .desk.sd"), t); };
  /* Animate the pose. dir "out" 0 -> 1 (into the chair turn), "in" 1 -> 0 (back to the desk). Tap skips. */
  function seatPull(dir, done) {
    if (SD.raf) { cancelAnimationFrame(SD.raf); SD.raf = 0; }
    var from = dir === "out" ? 0 : 1, to = 1 - from, dur = LD.SEAT_PULL_MS || 620;
    if (reduced() || !seatedNow()) { SD.t = to; seatApplyPose(document.querySelector("#screen-desk .desk.sd"), to); if (done) done(); return; }
    var t0 = performance.now(), finished = false;
    var shield = document.createElement("div"); shield.id = "sd-shield"; document.body.appendChild(shield);
    function end() { if (finished) return; finished = true; if (SD.raf) cancelAnimationFrame(SD.raf); SD.raf = 0; SD.t = to; seatApplyPose(document.querySelector("#screen-desk .desk.sd"), to); if (shield.parentNode) shield.parentNode.removeChild(shield); SD.pull = null; if (done) done(); }
    shield.addEventListener("pointerdown", function (e) { e.preventDefault(); end(); });
    SD.pull = { end: end };
    function step(now) {
      var u = Math.min(1, (now - t0) / dur);
      SD.t = from + (to - from) * u;
      seatApplyPose(document.querySelector("#screen-desk .desk.sd"), SD.t);
      if (u >= 1) end(); else SD.raf = requestAnimationFrame(step);
    }
    SD.raf = requestAnimationFrame(step);
  }
  LD.SEAT_PULL_MS = 620;
  function seatSetFan(on) {
    /* The desk fan moved into the Case (MG-22). Callers still close it when a deal is picked. */
    SD.fan = false;
    var desk = document.querySelector("#screen-desk .desk.sd");
    if (desk) desk.classList.remove("is-fan");
  }
  /* The fan as an arc held in the hand: total spread up to 56deg, radius chosen so the outer cards just fit the stage width. */
  function layoutFan(desk) {
    var fan = desk && desk.querySelector(".sd-fan"); if (!fan) return;
    var W = window.innerWidth, H = window.innerHeight, k = seatK(W, H), land = LD.seatLandscape(W, H);
    var col = LD.seatColumn(W, H), l = land ? col[0] : 0, r = land ? W - col[1] : 0, avail = W - l - r - 16;
    var cards = fan.querySelectorAll(".dc"), n = cards.length, cw = 96 * k, ch = 134 * k;
    /* every card whole on screen: the outer corners of the tilted end cards stay inside the stage */
    var A = Math.min(26, Math.max(0, (n - 1) * 4.5)) * Math.PI / 180, ext = (cw / 2) * Math.cos(A / 2) + ch * Math.sin(A / 2);
    var span = Math.max(0, Math.min(avail - 2 * ext, (n - 1) * cw * 0.7)), R = n > 1 && A > 0 ? (span / 2) / Math.sin(A / 2) : 0, drop = R * (1 - Math.cos(A / 2));
    var lifted = -1, LS = W > 500 ? 1.25 : 1.4;
    Array.prototype.forEach.call(cards, function (c, i) {
      var ph = n > 1 ? -A / 2 + (A * i) / (n - 1) : 0, x = R * Math.sin(ph), y = R * (1 - Math.cos(ph)), up = c.classList.contains("is-lift");
      if (up) { lifted = i; var lim = Math.max(0, avail / 2 - (cw * LS) / 2); x = Math.max(-lim, Math.min(lim, x)); y = 0; }
      c.style.setProperty("--x", x.toFixed(1) + "px");
      c.style.setProperty("--y", y.toFixed(1) + "px");
      c.style.setProperty("--r", (up ? 0 : ph * 180 / Math.PI).toFixed(2) + "deg");
      c.style.setProperty("--s", up ? String(LS) : "1");
      c.style.zIndex = String(up ? 60 : i + 1);
    });
    fan.classList.toggle("has-lift", lifted >= 0);
    desk.style.setProperty("--fan-l", l + "px"); desk.style.setProperty("--fan-r", r + "px");
    var base = 10 * k + drop * 1.1 + 4;
    desk.style.setProperty("--fan-b", Math.round(base) + "px");
    desk.style.setProperty("--fan-h", Math.round(ch + base + 8) + "px");
    var lab = desk.querySelector(".sd-tabl"); if (lab) desk.style.setProperty("--tab-hw", Math.round(lab.offsetWidth / 2) + "px");
  }
  /* ---------- House desk deal props: tap a prop and it lifts and opens (the typed slip on it is the deal); tap another to compare;
     drag it to your hands (or tap Sign on the slip) and the slip grows into the contract, is signed and stamped.
     Every move is one object tweened (WAAPI); the open and the stamp are <video> slots that start and end on the exact stills,
     with a hard cut when the clip is missing. Never a crossfade between two paintings. ---------- */
  var PK = { id: null, busy: false, gen: 0 };
  function pkOn() { return !!document.querySelector("#screen-desk .desk.sd.has-props"); }
  function pkProp(id) { return LD.seatPropsFor(state).filter(function (p) { return p.id === id; })[0] || null; }
  function pkRoot() {
    var desk = document.querySelector("#screen-desk .desk.sd"); if (!desk) return null;
    var r = desk.querySelector(".sd-peek");
    if (!r) { r = document.createElement("div"); r.className = "sd-peek"; r.id = "sd-peek"; r.innerHTML = '<svg class="pk-thread" aria-hidden="true"><path/></svg>'; desk.appendChild(r); }
    return r;
  }
  function pkAnim(el, frames, ms, ease) {
    if (!el || !el.animate || reduced()) { var last = frames[frames.length - 1]; Object.keys(last).forEach(function (k) { if (k !== "offset") el.style[k] = last[k]; }); return Promise.resolve(); }
    var a = el.animate(frames, { duration: ms, easing: ease || "cubic-bezier(.2,.75,.25,1)", fill: "forwards" });
    return a.finished.then(function () { var last = frames[frames.length - 1]; Object.keys(last).forEach(function (k) { if (k !== "offset") el.style[k] = last[k]; }); try { a.cancel(); } catch (e) {} }, function () {});
  }
  function pkPose(p) { return "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + (p.r || 0).toFixed(2) + "deg) skewX(" + (p.sk || 0).toFixed(2) + "deg) scale(" + (p.s == null ? 1 : p.s).toFixed(4) + ")"; }
  function pkWait(ms) { return new Promise(function (res) { setTimeout(res, reduced() ? 0 : ms); }); }
  /* geometry of one peek for this viewport */
  function pkLayout(pr) {
    var W = window.innerWidth, H = window.innerHeight, f = LD.seatFrame(W, H), land = f.land, col = LD.seatColumn(W, H), P = LD.SEAT_PROPS;
    var desk = document.querySelector("#screen-desk .desk.sd"), hud = desk.querySelector(".sd-hud"), rib = desk.querySelector(".sd-ribbon");
    var top = Math.max(hud ? hud.getBoundingClientRect().bottom : 0, rib && rib.offsetParent ? rib.getBoundingClientRect().bottom : 0) + 8;
    var L = land ? col[0] + 10 : 8, R = land ? col[1] - 10 : W - 8, rimTop = 1e4;
    LD.seatPropsFor(state).forEach(function (q) { rimTop = Math.min(rimTop, LD.seatToScreen(f, q.x, q.y - q.h * 0.42)[1]); });
    var pinEl = desk.querySelector('.sd-pin[data-deal="' + pr.id + '"]'), pin = null;
    if (pinEl) { var pb = pinEl.getBoundingClientRect(); pin = [pb.left + pb.width / 2, pb.top + pb.height / 2]; }
    var nat = P.size[pr.open], r = nat[1] / nat[0];
    var box = LD.seatPeekBox({ r: r, pin: pin, top: top, bottom: Math.min(rimTop - 4, H * 0.74), left: L, right: R, maxW: land ? Math.min(470, (R - L) * 0.86) : Math.min(470, W * 0.9) }) || { x: L, y: top, w: (R - L) * 0.6, h: (R - L) * 0.6 * r };
    var ci = P.closedIn[pr.geo || pr.type], cw = ci[2] * box.w, ch = cw * P.size[pr.art][1] / P.size[pr.art][0];
    var rimC = LD.seatToScreen(f, pr.x, pr.y), rimW = pr.w * f.s;
    /* the closed art at the rim and inside the box must be the same picture at the same pose: solve the box transform that lands it on the rim */
    var lc = [ci[0] * box.w + cw / 2, ci[1] * box.h + ch / 2], k = rimW / cw, a = pr.rot * Math.PI / 180;
    var from = { x: rimC[0] - k * (Math.cos(a) * lc[0] - Math.sin(a) * lc[1]), y: rimC[1] - k * (Math.sin(a) * lc[0] + Math.cos(a) * lc[1]), r: pr.rot, s: k };
    var g = P.slip[pr.geo || pr.type], kk = W > 500 && !land ? 1.12 : 1;
    var sw = Math.min(box.w * 0.94, Math.max(g.w * box.w, (g.min || 196) * kk));
    var slip = { x: box.x + g.x * box.w, y: box.y + g.y * box.h, r: g.r, sk: g.sk, s: 1, w: sw };
    if (slip.x + sw * Math.cos(g.r * Math.PI / 180) > R) slip.x = Math.max(L, R - sw);
    var hands = LD.seatToScreen(f, 410, 940);
    return { W: W, H: H, f: f, land: land, box: box, from: from, closed: { x: ci[0], y: ci[1], w: ci[2] }, pin: pin, slip: slip, top: top, L: L, R: R, hands: hands, kk: kk };
  }
  function pkThread(root, lay, on) {
    var svg = root.querySelector(".pk-thread"), path = svg && svg.querySelector("path"); if (!path) return;
    if (!on || !lay.pin) { path.setAttribute("d", ""); return; }
    svg.setAttribute("viewBox", "0 0 " + lay.W + " " + lay.H); svg.setAttribute("width", lay.W); svg.setAttribute("height", lay.H);
    var b = lay.box, p = lay.pin, ex = Math.max(b.x + 16, Math.min(b.x + b.w - 16, p[0])), ey = b.y + b.h - 6;
    if (lay.box.side === "left") { ex = b.x + b.w - 6; ey = Math.max(b.y + 16, Math.min(b.y + b.h - 16, p[1])); }
    if (lay.box.side === "right") { ex = b.x + 6; ey = Math.max(b.y + 16, Math.min(b.y + b.h - 16, p[1])); }
    path.setAttribute("d", "M" + p[0].toFixed(1) + "," + p[1].toFixed(1) + " Q" + ((p[0] + ex) / 2).toFixed(1) + "," + (Math.max(p[1], ey) + 10).toFixed(1) + " " + ex.toFixed(1) + "," + ey.toFixed(1));
  }
  /* The living map while a prop is open: its region lights fully, the other props dim, money runs along the thread to the prop,
     small smoke marks rise from the region when the deal costs unrest, and one caption sits under the pin:
     "North America · +$28M · unrest +6". Touch-first: this is the tap state (no hover). id null clears it. */
  function pkUnrest(sd) {
    var rows = [].concat(sd.now || [], sd.later || []), u = null;
    rows.forEach(function (r) { if (u == null && /unrest/i.test(r.t)) { var m = /([+\u2212-]\s*\d+)/.exec(r.t); if (m) u = m[1].replace(/\s/g, "").replace("-", "\u2212"); } });
    return u;
  }
  function pkLive(id, lay) {
    var desk = document.querySelector("#screen-desk .desk.sd"); if (!desk) return;
    Array.prototype.forEach.call(desk.querySelectorAll(".sd-th, .sd-rglow"), function (n) { n.classList.toggle("is-on", !!id && n.getAttribute("data-deal") === id); });
    Array.prototype.forEach.call(desk.querySelectorAll(".sd-propimg, .sd-propref, .sd-prop"), function (n) { n.classList.toggle("is-dim", !!id && n.getAttribute("data-deal") !== id); });
    desk.classList.toggle("is-peeking", !!id);
    var root = desk.querySelector(".sd-peek");
    Array.prototype.forEach.call(desk.querySelectorAll(".sd-mcap, .pk-marks"), function (n) { n.parentNode.removeChild(n); });
    var tr = root && root.querySelector(".pk-trail"); if (tr) tr.setAttribute("d", "");
    if (!id || !root || !lay || !lay.pin) return;
    var sd = LD.dealSlip(state, id); if (!sd) return;
    var now = sd.now || [], money0 = now.length && /\$/.test(now[0].t) ? now[0].t : sd.choices ? sd.tag : sd.tag, un = sd.choices ? null : pkUnrest(sd);
    var parts = [sd.region || "", money0 || "", un ? "unrest " + un : ""].filter(Boolean);
    if (parts.length) {
      var cap = document.createElement("div"); cap.className = "sd-mcap"; cap.setAttribute("role", "status");
      cap.innerHTML = parts.map(function (t, i) { return '<span class="' + (i === 1 ? (/^[\u2212-]/.test(t) ? "c-neg" : "c-cash") : i === 2 ? "c-un" : "c-reg") + '">' + (i === 0 ? LD.escapeHtml(t) : t) + "</span>"; }).join("<i> · </i>");
      root.appendChild(cap);
      var W = lay.W, cw = cap.offsetWidth, ch = cap.offsetHeight, x = Math.max(lay.L + 2, Math.min(lay.R - cw - 2, lay.pin[0] - cw / 2)), y = lay.pin[1] + 16;
      /* never over the open prop: on a side layout it sits under the pin, which is always clear of the box */
      cap.style.left = x.toFixed(1) + "px"; cap.style.top = y.toFixed(1) + "px";
      if (W && x + cw > W) cap.style.left = Math.max(2, W - cw - 2) + "px";
    }
    /* money along the thread (the same curve pkThread drew), toward the prop */
    var th = root.querySelector(".pk-thread path"), svg = root.querySelector(".pk-thread");
    if (th && svg && th.getAttribute("d")) {
      if (!tr) { tr = document.createElementNS("http://www.w3.org/2000/svg", "path"); tr.setAttribute("class", "pk-trail"); tr.setAttribute("pathLength", "100"); svg.appendChild(tr); }
      tr.setAttribute("d", th.getAttribute("d"));
      tr.classList.remove("run"); void tr.getBoundingClientRect(); tr.classList.add("run");
    }
    if (un && !/^\u2212/.test(un)) {
      var mk = document.createElement("div"); mk.className = "pk-marks"; mk.setAttribute("aria-hidden", "true");
      var k = lay.f.s, xs = [-16, 2, 17];
      mk.innerHTML = xs.map(function (dx, i) { return '<svg class="pk-puff" style="left:' + (lay.pin[0] + dx * Math.max(0.8, k) - 6).toFixed(1) + "px;top:" + (lay.pin[1] - 30 * Math.max(0.8, k) - (i % 2) * 5).toFixed(1) + "px;--i:" + i + '" viewBox="0 0 12 20"><circle class="sm" cx="7" cy="4" r="2.6"/><circle class="sm" cx="4.6" cy="1.8" r="1.6"/><path class="fl" d="M6 19c-3 0-4.5-2-4.5-4.2 0-2.3 2-3.4 2.4-5.6 1.6 1 2 2.4 1.9 3.6 1-.5 1.6-1.6 1.6-2.8 1.8 1.2 3.1 3 3.1 5 0 2.3-1.6 4-4.5 4z"/></svg>'; }).join("");
      root.appendChild(mk);
    }
  }
  function pkRibbon(text) {
    var rib = document.querySelector("#screen-desk .desk.sd .sd-ribbon"); if (!rib) return;
    if (!rib.hasAttribute("data-base")) rib.setAttribute("data-base", rib.textContent);
    rib.textContent = text == null ? rib.getAttribute("data-base") : text;
  }
  function pkRim(id, show) {
    Array.prototype.forEach.call(document.querySelectorAll('#screen-desk .sd-propimg[data-deal="' + id + '"], #screen-desk .sd-propref[data-deal="' + id + '"], #screen-desk .sd-prop[data-deal="' + id + '"]'), function (n) { n.style.visibility = show ? "" : "hidden"; });
  }
  /* reveal / stamp clips: VP9-alpha WebM, fetched into memory when the desk renders so a tap never waits on the network.
     A clip only plays once it is fully loaded; otherwise (or on Apple WebKit, which has no WebM alpha) the move is the hard cut. */
  var PKV = {};
  function pkClipsOk() {
    if (PKV.ok != null) return PKV.ok;
    var v = document.createElement("video"), can = false;
    try { can = !!(v.canPlayType && v.canPlayType('video/webm; codecs="vp9"')); } catch (e) {}
    PKV.ok = can && !/Apple/.test(navigator.vendor || "") && !!window.fetch && !!(window.URL && URL.createObjectURL);
    return PKV.ok;
  }
  function pkClipFile(art) { return LD.PROP_CLIP_DIR + (art === "stamp" ? "stamp.webm" : art + "-open.webm"); }
  function pkPreload(art) {
    if (!LD.PROP_CLIPS || !LD.PROP_CLIPS[art] || PKV[art] || !pkClipsOk() || reduced()) return;
    var rec = PKV[art] = { url: null };
    fetch(pkClipFile(art)).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b && b.size) rec.url = URL.createObjectURL(b); }).catch(function () {});
  }
  function pkClip(art) { var r = PKV[art]; return r && r.url ? r.url : null; }
  LD.seatClipUrl = function (art) { return pkClip(art); };
  LD.seatClipState = function () { var o = { ok: pkClipsOk(), ready: [] }; for (var k in PKV) if (k !== "ok" && PKV[k] && PKV[k].url) o.ready.push(k); return o; };
  /* play a clip over its held stills, or resolve at once (hard cut) when there is none. The clip's first frame is the
     still under it, so the still is only hidden once the video has put a frame up; its last frame is the still that replaces it.
     nat = the still's pixel size (the encode is padded to even sizes, so the video is stretched by its own size / nat) */
  function pkPlay(host, src, nat) {
    if (!src || reduced()) return Promise.resolve();
    return new Promise(function (res) {
      var v = document.createElement("video"), done = false;
      v.className = "pk-vid"; v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.disablePictureInPicture = true;
      function end() { if (done) return; done = true; res(v); }
      function shown() { if (!done) host.classList.add("is-vid"); }
      v.addEventListener("loadedmetadata", function () {
        if (nat && v.videoWidth) { v.style.width = (v.videoWidth / nat[0] * 100).toFixed(3) + "%"; v.style.height = (v.videoHeight / nat[1] * 100).toFixed(3) + "%"; }
      });
      /* frame 0 and 1 are the closed still (1 is pulled onto it), so the still only steps aside once the clip has truly moved on */
      if (v.requestVideoFrameCallback) { var wait = function (now, md) { if (md && md.mediaTime > 0.02 && v.readyState >= 2) shown(); else if (!done) v.requestVideoFrameCallback(wait); }; v.requestVideoFrameCallback(wait); }
      else v.addEventListener("playing", function () { setTimeout(shown, 40); });
      v.addEventListener("ended", end); v.addEventListener("error", end); setTimeout(end, 2500 / (LD.PK_RATE || 1));
      v.src = src; host.appendChild(v); if (LD.PK_RATE) { try { v.defaultPlaybackRate = v.playbackRate = LD.PK_RATE; } catch (e) {} } /* test hook: slow clips to inspect the swaps */
      var pr = v.play(); if (pr && pr.catch) pr.catch(end);
    });
  }
  function seatPeekKill() {
    PK.gen++; PK.id = null; PK.busy = false; PK.drag = false; PK.lay = null; PK.el = null; PK.slip = null;
    var r = document.querySelector("#screen-desk .sd-peek"); if (r) r.parentNode.removeChild(r);
    Array.prototype.forEach.call(document.querySelectorAll("#screen-desk .sd-propimg, #screen-desk .sd-prop"), function (n) { n.style.visibility = ""; n.style.transform = n.classList.contains("sd-propimg") ? n.style.transform : ""; });
    Array.prototype.forEach.call(document.querySelectorAll("#screen-desk .sd-propref"), function (n) { n.style.visibility = ""; });
    pkLive(null);
  }
  /* close the open prop back to its rim slot (slip in, hard cut / clip to closed, one tween home) */
  function seatPeekClose(instant) {
    var id = PK.id, el = PK.el, slip = PK.slip, lay = PK.lay, root = pkRoot(); if (!id || !el) return Promise.resolve();
    PK.id = null; PK.el = null; PK.slip = null; PK.lay = null;
    pkRibbon(null); pkThread(root, lay, false); pkLive(null);
    Array.prototype.forEach.call(document.querySelectorAll('#screen-desk .sd-pin'), function (n) { n.classList.remove("sel"); });
    if (instant || reduced()) { if (el.parentNode) el.parentNode.removeChild(el); if (slip && slip.parentNode) slip.parentNode.removeChild(slip); pkRim(id, true); return Promise.resolve(); }
    var s0 = lay.slip;
    var a = slip ? pkAnim(slip, [{ transform: pkPose(s0), clipPath: "inset(0 0 0 0)" }, { transform: pkPose({ x: s0.x, y: s0.y + 26, r: s0.r, sk: s0.sk }), clipPath: "inset(0 0 100% 0)" }], 130, "ease-in") : Promise.resolve();
    return a.then(function () {
      if (slip && slip.parentNode) slip.parentNode.removeChild(slip);
      el.classList.remove("is-open");
      return pkAnim(el, [{ transform: pkPose({ x: lay.box.x, y: lay.box.y }) }, { transform: pkPose(lay.from) }], 200, "cubic-bezier(.4,0,.6,1)");
    }).then(function () { pkRim(id, true); if (el.parentNode) el.parentNode.removeChild(el); });
  }
  function seatPeek(id) {
    if (PK.busy) return;
    if (PK.id === id) { seatPeekClose(); clearSel(); seatSelSync(); return; }
    var pr = pkProp(id); if (!pr) return;
    if (PK.id) seatPeekClose();
    var root = pkRoot(), lay = pkLayout(pr), gen = ++PK.gen, b = lay.box;
    PK.id = id; PK.lay = lay; PK.pr = pr;
    var el = document.createElement("div");
    el.className = "pk t-" + pr.type; el.setAttribute("data-deal", id);
    el.style.width = b.w.toFixed(1) + "px"; el.style.height = b.h.toFixed(1) + "px";
    el.innerHTML = '<img class="pk-closed" src="' + LD.propSrc(pr.art) + '" alt="" draggable="false" style="left:' + (lay.closed.x * 100).toFixed(2) + "%;top:" + (lay.closed.y * 100).toFixed(2) + "%;width:" + (lay.closed.w * 100).toFixed(2) + '%">' +
      '<img class="pk-open" src="' + LD.propSrc(pr.open) + '" alt="" draggable="false">';
    el.style.transform = pkPose(lay.from);
    root.appendChild(el); PK.el = el;
    var tmp = document.createElement("div"); tmp.innerHTML = LD.seatSlipHtml(state, id, pr.type, pr.rung ? pr.geo : null); var slip = tmp.firstChild;
    slip.style.width = lay.slip.w.toFixed(1) + "px"; slip.style.setProperty("--kk", lay.kk); slip.style.transform = pkPose(lay.slip); slip.style.clipPath = "inset(0 0 100% 0)"; slip.style.visibility = "hidden";
    root.appendChild(slip); PK.slip = slip;
    /* a tall slip (a crisis with three responses) never runs down over the deal's own pin or the rim props: it rides up instead */
    var sh = slip.offsetHeight, lim = Math.min(lay.pin ? (lay.box.side === "above" ? lay.pin[1] - 20 : 1e4) : 1e4, lay.H * 0.74);
    if (lay.slip.y + sh > lim) { lay.slip.y = Math.max(lay.top - 2, lim - sh); slip.style.transform = pkPose(lay.slip); }
    bindPeek(el, slip, id);
    pkRim(id, false);
    Array.prototype.forEach.call(document.querySelectorAll('#screen-desk .sd-pin'), function (n) { n.classList.toggle("sel", n.getAttribute("data-deal") === id); });
    pkThread(root, lay, true); pkLive(id, lay);
    pkRibbon(lay.land ? null : (LD.dealById(id).choices ? "Tap a response to answer it" : "Drag to your hands to sign · or tap another"));
    SFX.play("tick");
    /* 1 lift (tween) -> 2 open (clip or hard cut) -> 3 slip slides out of its holder (tween) */
    pkAnim(el, [{ transform: pkPose(lay.from) }, { transform: pkPose({ x: b.x, y: b.y }) }], 230).then(function () {
      if (gen !== PK.gen) return;
      return pkPlay(el, pkClip(pr.art), LD.SEAT_PROPS.size[pr.open]).then(function (v) {
        if (gen !== PK.gen) return;
        el.classList.add("is-open"); el.classList.remove("is-vid"); if (v && v.parentNode) v.parentNode.removeChild(v);
        slip.style.visibility = "";
        var s0 = lay.slip;
        return pkAnim(slip, [{ transform: pkPose({ x: s0.x, y: s0.y + 26, r: s0.r, sk: s0.sk }), clipPath: "inset(0 0 100% 0)" }, { transform: pkPose(s0), clipPath: "inset(0 0 0% 0)" }], 190);
      });
    });
  }
  /* drag the open prop (slip rides with it) to your hands; tap the slip to read it at full size */
  /* Deal-sign gesture. Three ways to sign, all touch: tap Sign; HOLD the signature line (~0.5s, the ink fills, early release un-inks);
     drag the slip to your hands (it commits on the slip's overlap with the painted hands, or on a downward flick).
     The Sign button never swallows a drag. Axis locks at 10px (vertical only can sign). A crisis telegram / re-render that arrives mid-gesture waits (pkDefer). */
  var PKQ = [], PEN = {};
  function pkDefer(fn) { if (PK.drag) { PKQ.push(fn); return true; } return false; }
  function pkFlush() {
    if (PK.drag || !PKQ.length) return;
    if (PK.busy) { setTimeout(pkFlush, 200); return; }
    var q = PKQ.splice(0); q.forEach(function (f) { try { f(); } catch (e) {} });
  }
  var PK_HOLD_DELAY = 120, PK_HOLD_MS = 500, PK_DRAG = 12, PK_AXIS = 10;
  function bindPeek(el, slip, id) {
    var st = null;
    function pose(dx, dy, sc, o) { var lay = PK.lay, b = lay.box, s = lay.slip;
      el.style.transform = pkPose({ x: o[0] + (b.x - o[0]) * sc + dx, y: o[1] + (b.y - o[1]) * sc + dy, s: sc });
      slip.style.transform = pkPose({ x: o[0] + (s.x - o[0]) * sc + dx, y: o[1] + (s.y - o[1]) * sc + dy, r: s.r, sk: s.sk, s: sc }); }
    function desk() { return document.querySelector("#screen-desk .desk.sd"); }
    /* "over the hands": >= 40% of the slip's bottom edge lies inside the painted hands' box, and the edge has crossed its top;
       or the finger / pointer itself is down on the hands (the slip shrinks as it travels, so on a short landscape screen its edge can stop a few px short of them) */
    function overHands(px, py) {
      var hn = document.querySelector("#screen-desk .sd-hands-dip"), sr = slip.getBoundingClientRect(), lay = PK.lay, hr = hn ? hn.getBoundingClientRect() : null;
      if (!hr || hr.height < 8) return sr.bottom > lay.H * (lay.land ? 0.72 : 0.7);
      if (px != null && px >= hr.left && px <= hr.right && py >= hr.top + 6 && py <= hr.bottom) return true;
      var l = Math.max(sr.left, hr.left), r = Math.min(sr.right, hr.right);
      return sr.bottom >= hr.top + 6 && sr.width > 0 && (r - l) / sr.width >= 0.4;
    }
    function flicked(s, now) {
      var h = s.hist, n = h.length; if (n < 2 || now - h[n - 1].t > 90) return false;
      var i = n - 1; while (i > 0 && h[n - 1].t - h[i - 1].t <= 100) i--;
      var dt = Math.max(6, h[n - 1].t - h[i].t);
      return (h[n - 1].y - h[i].y) / dt > 0.9 && (h[n - 1].y - s.y) >= 60;
    }
    function setOver(on) {
      if (!st || on === st.over) return; st.over = on;
      var lay = PK.lay; pkRibbon(lay.land ? null : on ? "Let go to sign" : "Drag to your hands to sign · or tap another");
      var d = desk(); if (d) d.classList.toggle("pk-over", on);
    }
    /* hold-to-sign: ink the signature line; optional pen-hand sprite follows the ink tip (hidden when the sprite is absent) */
    function inkPath() { return slip.querySelector(".ps-line path"); }
    function penSrc(ex) {
      var era = LD.seatDeskEra ? LD.seatDeskEra(state) : LD.eraAct ? LD.eraAct(state) : 1, folder = era === 2 ? "2008" : era === 3 ? "now" : "1978";
      return { era: folder, src: "assets/house/" + folder + "/exec/" + ex + "/sd-pen-hand.webp", fb: "assets/house/1978/exec/" + ex + "/sd-pen-hand.webp" };
    }
    function penEl() {
      var ex = state && state.executiveId || "mara", pth = penSrc(ex), key = pth.era + ":" + ex;
      if (PEN[key] === false && (pth.era === "1978" || PEN["1978:" + ex] === false)) return null;
      var root = pkRoot(), im = root && root.querySelector(".ps-pen"); if (im) return im; if (!root) return null;
      im = document.createElement("img"); im.className = "ps-pen"; im.alt = ""; im.draggable = false; im.setAttribute("aria-hidden", "true");
      var useFb = PEN[key] === false, tryFb = pth.era !== "1978" && !useFb;
      im.onerror = function () {
        if (tryFb) { tryFb = false; PEN[key] = false; im.setAttribute("data-fb", "1"); im.src = pth.fb; return; }
        PEN["1978:" + ex] = false;
        if (im.parentNode) im.parentNode.removeChild(im);
      };
      im.onload = function () { PEN[useFb || im.getAttribute("data-fb") === "1" ? "1978:" + ex : key] = true; };
      im.style.width = (150 * (PK.lay ? PK.lay.kk : 1)).toFixed(0) + "px";
      if (useFb) im.setAttribute("data-fb", "1");
      im.src = useFb ? pth.fb : pth.src; root.appendChild(im); return im;
    }
    function penAt(p) {
      var root = pkRoot(), im = root && root.querySelector(".ps-pen"), ln = slip.querySelector(".ps-line"); if (!im || !ln || !im.complete || !im.naturalWidth) return;
      var lr = ln.getBoundingClientRect(), x = lr.left + lr.width * (0.04 + 0.7 * p), y = lr.top + lr.height * 0.75;
      im.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-3.3%,-48.3%)"; im.style.opacity = "1";
    }
    function holdBegin() {
      if (!st || st.moved || st.hold) return;
      var path = inkPath(); if (!path) return;
      st.hold = { t0: performance.now(), path: path, anim: null, raf: 0, done: false, tm: 0 };
      var h = st.hold; penEl(); slip.classList.add("is-holding");
      if (!reduced() && path.animate) {
        h.anim = path.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: PK_HOLD_MS, easing: "linear", fill: "forwards" });
        (function loop() { if (!st || st.hold !== h || h.done || h.undo) return; penAt(Math.min(1, (h.anim.currentTime || 0) / PK_HOLD_MS)); h.raf = requestAnimationFrame(loop); })();
      }
      h.tm = setTimeout(function () { holdDone(h); }, PK_HOLD_MS);
    }
    function holdDone(h) {
      if (!st || st.hold !== h || h.done || h.undo) return;
      h.done = true; st.signed = true; PK.noClick = Date.now() + 500;
      h.path.style.strokeDashoffset = "0"; if (h.anim) { try { h.anim.cancel(); } catch (e) {} } penAt(1); setTimeout(function () { var pe = document.querySelector("#sd-peek .ps-pen"); if (pe) pe.style.opacity = "0"; }, 160);
      var d = desk(); if (d) d.classList.remove("pk-over");
      PK.drag = false; slip.classList.remove("is-holding"); tick(); seatSign(id, null); pkFlush();
    }
    function holdUndo() {
      var h = st && st.hold; if (!h || h.done || h.undo) return;
      h.undo = true; clearTimeout(h.tm); cancelAnimationFrame(h.raf); slip.classList.remove("is-holding"); PK.noClick = Date.now() + 500;
      var im = document.querySelector("#sd-peek .ps-pen"); if (im) im.style.opacity = "0";
      if (h.anim && h.anim.playState !== "finished") {
        h.anim.onfinish = h.anim.oncancel = function () { try { h.anim.cancel(); } catch (e) {} };
        h.anim.playbackRate = -2.2; h.anim.play();
      } else if (h.anim) { try { h.anim.cancel(); } catch (e) {} }
    }
    function down(e) {
      if (PK.busy || PK.id !== id || !el.classList.contains("is-open") || (e.button && e.button > 0) || st) return;
      var t = e.target.closest ? e.target : null;
      if (t && t.closest(".ps-ch")) return;   /* a crisis response is a plain tap target */
      var sg = t && t.closest("#btn-sign"); if (sg && sg.disabled) sg = null;
      st = { x: e.clientX, y: e.clientY, moved: false, pid: e.pointerId, src: e.currentTarget, t0: performance.now(), hist: [{ t: performance.now(), y: e.clientY }], axis: null, onSign: !!sg, over: false };
      PK.drag = true;
      if (sg) st.holdT = setTimeout(holdBegin, PK_HOLD_DELAY);
    }
    function move(e) {
      if (!st || e.pointerId !== st.pid || st.signed) return;
      var dx = e.clientX - st.x, dy = e.clientY - st.y, dist = Math.sqrt(dx * dx + dy * dy), now = performance.now();
      if (!st.axis && dist >= PK_AXIS) st.axis = Math.abs(dy) >= Math.abs(dx) ? "v" : "h";
      if (!st.moved) {
        if (dist < PK_DRAG) return;
        st.moved = true; clearTimeout(st.holdT); holdUndo();
        try { st.src.setPointerCapture(e.pointerId); } catch (x) {}
      }
      e.preventDefault();
      st.hist.push({ t: now, y: e.clientY }); if (st.hist.length > 8) st.hist.shift();
      var ex = st.axis === "v" ? dx * 0.25 : dx, ey = st.axis === "v" ? dy : dy * 0.25;
      var lay = PK.lay, prog = Math.max(0, Math.min(1, ey / Math.max(1, lay.hands[1] - lay.box.y - lay.box.h * 0.5))), sc = 1 - 0.3 * prog;
      pose(ex, ey, sc, [st.x, st.y]); st.dx = ex; st.dy = ey; st.sc = sc;
      setOver(st.axis === "v" && overHands(e.clientX, e.clientY));
    }
    function end(e, cancel) {
      if (!st || (e && e.pointerId !== st.pid)) return;
      var s = st, now = performance.now(); clearTimeout(s.holdT);
      if (s.signed) { st = null; return; }
      st = null; PK.drag = false;
      var d = desk(); if (d) d.classList.remove("pk-over");
      if (s.hold) { st = s; holdUndo(); st = null; }
      if (!s.moved) {
        if (!cancel && !s.hold && !s.onSign && s.src === slip && now - s.t0 < 450) pkRead(slip);
        pkFlush(); return;
      }
      PK.noClick = Date.now() + 500;
      if (!cancel && s.axis === "v" && (overHands(e && e.clientX, e && e.clientY) || flicked(s, now))) {
        if (LD.dealById(id).choices) { flash("Pick a response on the telegram first."); pkBack(s); pkFlush(); return; }
        seatSign(id, null, s); pkFlush(); return;
      }
      pkBack(s); pkFlush();
    }
    function up(e) { end(e, false); }
    function pkBack(s) { var lay = PK.lay, b = lay.box, sl = lay.slip, o = [s.x, s.y], sc = s.sc || 1;
      pkRibbon(lay.land ? null : "Drag to your hands to sign · or tap another");
      pkAnim(el, [{ transform: pkPose({ x: o[0] + (b.x - o[0]) * sc + s.dx, y: o[1] + (b.y - o[1]) * sc + s.dy, s: sc }) }, { transform: pkPose({ x: b.x, y: b.y }) }], 180);
      pkAnim(slip, [{ transform: pkPose({ x: o[0] + (sl.x - o[0]) * sc + s.dx, y: o[1] + (sl.y - o[1]) * sc + s.dy, r: sl.r, sk: sl.sk, s: sc }) }, { transform: pkPose(sl) }], 180); }
    [el, slip].forEach(function (n) { n.addEventListener("pointerdown", down); n.addEventListener("pointermove", move); n.addEventListener("pointerup", up); n.addEventListener("pointercancel", function (e) { end(e, true); }); n.addEventListener("click", function (e) { e.stopPropagation(); }); n.addEventListener("contextmenu", function (e) { e.preventDefault(); }); });
    var sign = slip.querySelector("#btn-sign");
    if (sign) sign.addEventListener("click", function (e) { e.stopPropagation(); if (Date.now() < (PK.noClick || 0)) return; tick(); seatSign(id, null); });
    Array.prototype.forEach.call(slip.querySelectorAll(".ps-ch"), function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); tick(); seatSign(id, b.getAttribute("data-choice")); }); });
  }
  /* the contract pose: the same slip, straightened and grown (its extra rows unfold) */
  function pkBig(lay) {
    var W = lay.W, w = lay.land ? Math.min((lay.R - lay.L) * 0.86, 430) : Math.min(W * 0.9, 430), s = w / lay.slip.w;
    return { x: (lay.land ? (lay.L + lay.R) / 2 : W / 2) - w / 2, y: lay.top + 6, r: -0.8, sk: 0, s: s };
  }
  function pkRead(slip) {
    var lay = PK.lay; if (!lay || PK.busy) return;
    var more = slip.querySelector(".ps-more"), big = slip.classList.toggle("is-big");
    var to = big ? pkBig(lay) : lay.slip, fr = big ? lay.slip : pkBig(lay);
    if (more) { var hh = more.scrollHeight; pkAnim(more, [{ maxHeight: (big ? 0 : hh) + "px" }, { maxHeight: (big ? hh : 0) + "px" }], 260); }
    pkAnim(slip, [{ transform: pkPose(fr) }, { transform: pkPose(to) }], 260);
    pkRibbon(lay.land ? null : big ? "Tap Sign, or tap the slip to put it back" : "Drag to your hands to sign · or tap another");
  }
  /* sign: others leave the table, the prop goes to your hands, the slip grows into the contract, pen, stamp (clip or tween), then the real deal */
  function seatSign(id, choice, drag) {
    if (PK.busy || PK.id !== id) return;
    var d = LD.dealById(id), sd = LD.dealSlip(state, id);
    if (!choice && sd && sd.poor) { flash("Need " + sd.poor + " to sign this."); return; }
    PK.busy = true;
    var gen = PK.gen, lay = PK.lay, el = PK.el, slip = PK.slip, root = pkRoot(), f = lay.f;
    root.classList.add("is-signing"); pkThread(root, lay, false); pkLive(null); pkRibbon(lay.land ? null : "Signing…");
    if (reduced()) { PK.busy = false; seatPeekKill(); applyDeal(id, choice || undefined); return; }
    /* the others slide off the table edge (one tween each) */
    LD.seatPropsFor(state).forEach(function (p) {
      if (p.id === id) return;
      var dir = p.x < 410 ? -1 : 1;
      Array.prototype.forEach.call(document.querySelectorAll('#screen-desk .sd-propimg[data-deal="' + p.id + '"]'), function (n) {
        pkAnim(n, [{ transform: "rotate(" + p.rot + "deg)" }, { transform: "translateX(" + (dir * 560) + "px) rotate(" + (p.rot * 3) + "deg)" }], 260, "cubic-bezier(.5,0,.8,.4)"); });
      var btn = document.querySelector('#screen-desk .sd-prop[data-deal="' + p.id + '"]'); if (btn) btn.style.visibility = "hidden";
      var rf = document.querySelector('#screen-desk .sd-propref[data-deal="' + p.id + '"]'); if (rf) rf.style.visibility = "hidden";
    });
    /* the prop settles into your hands */
    var b = lay.box, hs = 0.6, cur = drag ? { x: drag.x + (b.x - drag.x) * (drag.sc || 1) + drag.dx, y: drag.y + (b.y - drag.y) * (drag.sc || 1) + drag.dy, s: drag.sc || 1 } : { x: b.x, y: b.y, s: 1 };
    var held = { x: lay.hands[0] - b.w * hs / 2, y: lay.hands[1] - b.h * hs * 0.62, s: hs };
    pkAnim(el, [{ transform: pkPose(cur) }, { transform: pkPose(held) }], 260);
    /* the slip grows into the contract (one object: pose + its folded rows) */
    var big = pkBig(lay), sc0 = slip.classList.contains("is-big") ? big : drag ? { x: drag.x + (lay.slip.x - drag.x) * (drag.sc || 1) + drag.dx, y: drag.y + (lay.slip.y - drag.y) * (drag.sc || 1) + drag.dy, r: lay.slip.r, sk: lay.slip.sk, s: drag.sc || 1 } : lay.slip;
    var more = slip.querySelector(".ps-more");
    if (more && !slip.classList.contains("is-big")) { var hh = more.scrollHeight; pkAnim(more, [{ maxHeight: "0px" }, { maxHeight: hh + "px" }], 320); }
    slip.classList.add("is-big", "is-contract");
    if (choice) Array.prototype.forEach.call(slip.querySelectorAll(".ps-ch"), function (n) { n.classList.toggle("is-chosen", n.getAttribute("data-choice") === choice); });
    pkAnim(slip, [{ transform: pkPose(sc0) }, { transform: pkPose(big) }], 320).then(function () {
      if (gen !== PK.gen) return;
      slip.classList.add("is-pen");
      return pkWait(420);
    }).then(function () {
      if (gen !== PK.gen) return;
      return seatStamp(root, slip);
    }).then(function () {
      if (gen !== PK.gen) return;
      return pkWait(260);
    }).then(function () {
      if (gen !== PK.gen) return;
      PK.busy = false; seatPeekKill();
      applyDeal(id, choice || undefined);
    });
  }
  /* the stamp: clip slot (starts and ends on the stamp held above the slip) or a two-tween fallback; the ink is live text and cuts in at impact */
  function seatStamp(root, slip) {
    var sr = slip.getBoundingClientRect(), w = Math.min(150, sr.width * 0.36), x = sr.right - w * 1.02, yHover = sr.bottom - w * 1.55 - 40, yDown = sr.bottom - w * 1.18;
    var st = document.createElement("img"); st.className = "pk-stamp"; st.src = LD.propSrc("stamp"); st.alt = ""; st.style.width = w + "px";
    st.style.transform = "translate(" + x.toFixed(1) + "px," + yHover.toFixed(1) + "px) rotate(-8deg)";
    root.appendChild(st);
    var clip = pkClip("stamp");
    if (clip) {
      /* clip frame: w x 2w, stamp held at the top (stamp-start.png), impact with its foot 0.62w lower, ends empty (stamp-end.png) */
      var host = document.createElement("div"); host.className = "pk-stamphost"; host.style.transform = "translate(" + x.toFixed(1) + "px," + (yDown - 0.62 * w).toFixed(1) + "px) rotate(-8deg)"; host.style.width = w + "px"; host.style.height = (w * 2) + "px"; root.appendChild(host);
      st.style.visibility = "hidden";
      setTimeout(function () { slip.classList.add("is-inked"); }, LD.PROP_CLIPS.stampImpactMs || 300);
      return pkPlay(host, clip, [512, 1024]).then(function (v) { if (v && v.parentNode) v.parentNode.removeChild(v); slip.classList.add("is-inked"); host.parentNode.removeChild(host); st.parentNode.removeChild(st); });
    }
    return pkAnim(st, [{ transform: "translate(" + x.toFixed(1) + "px," + yHover.toFixed(1) + "px) rotate(-8deg)" }, { transform: "translate(" + x.toFixed(1) + "px," + yDown.toFixed(1) + "px) rotate(-6deg) scale(.96)" }], 150, "cubic-bezier(.6,0,.9,.5)").then(function () {
      slip.classList.add("is-inked"); SFX.play("pick");
      var desk = document.querySelector("#screen-desk .desk.sd"); if (desk) { desk.classList.remove("pk-thud"); void desk.offsetWidth; desk.classList.add("pk-thud"); }
      /* impact: one squash of the same stamp (wider, shorter, foot planted) and back, then the lift */
      var dn = "translate(" + x.toFixed(1) + "px," + yDown.toFixed(1) + "px) rotate(-6deg) ";
      return pkAnim(st, [{ transform: dn + "scale(.96)" }, { transform: "translate(" + (x - w * 0.03).toFixed(1) + "px," + (yDown + w * 0.13).toFixed(1) + "px) rotate(-6deg) scale(1.02,.86)" }, { transform: dn + "scale(.97)" }], 120, "ease-out");
    }).then(function () {
      return pkAnim(st, [{ transform: "translate(" + x.toFixed(1) + "px," + yDown.toFixed(1) + "px) rotate(-6deg) scale(.97)" }, { transform: "translate(" + (x + 60).toFixed(1) + "px," + (yHover - 140).toFixed(1) + "px) rotate(-14deg)" }], 230, "cubic-bezier(.2,.6,.3,1)");
    }).then(function () { if (st.parentNode) st.parentNode.removeChild(st); });
  }
  LD.seatPeek = function (id) { seatPeek(id); };
  LD.seatRerender = function () { renderSeatedDesk(); };   /* test hook: what a late telegram / state change does mid-gesture */
  LD.seatPeekState = function () { return { id: PK.id, busy: PK.busy, box: PK.lay ? PK.lay.box : null, pin: PK.lay ? PK.lay.pin : null }; };
  function seatSelSync() {
    var desk = document.querySelector("#screen-desk .desk.sd"); if (!desk) return;
    Array.prototype.forEach.call(desk.querySelectorAll("[data-deal]"), function (n) { n.classList.toggle("sel", n.getAttribute("data-deal") === sel.deal); });
    Array.prototype.forEach.call(desk.querySelectorAll(".sd-region"), function (n) { n.classList.toggle("sel", n.getAttribute("data-region") === sel.region); });
    Array.prototype.forEach.call(desk.querySelectorAll(".sd-net[data-net], .sd-nrow"), function (n) { n.classList.toggle("sel", n.getAttribute("data-net") === sel.net); });
    var dz = $("dossier"); if (dz) dz.classList.toggle("on", !!((sel.deal && !pkOn()) || sel.region || sel.net));
    if (sel.deal || sel.region || sel.net) seatSetFan(false);
    if (PK.id && sel.deal !== PK.id) seatPeekClose();
  }
  function bindSeated() {
    var desk = document.querySelector("#screen-desk .desk.sd"); if (!desk) return;
    function on(selr, fn) { Array.prototype.forEach.call(desk.querySelectorAll(selr), function (n) { n.addEventListener("click", function (e) { e.stopPropagation(); fn(n, e); }); }); }
    on(".sd-pin, .sd-qrow, .sd-prop", function (n) { tick(); selectDealPin(n.getAttribute("data-deal")); });
    on(".sd-region", function (n) { tick(); selectRegion(n.getAttribute("data-region")); });
    on(".sd-net[data-net]", function (n) { tick(); selectNet(n.getAttribute("data-net")); });
    on(".sd-nrow[data-net]", function (n) { tick(); selectNet(n.getAttribute("data-net")); });
    on("#btn-menu", function () { tick(); openMenu(); });
    on("#btn-endq", function () { tick(); endQuarter(); });
    on("#house-peek", function () { tick(); if (document.body.classList.contains("in-fight") || doorOpen()) { flash("Finish the fight first."); return; } openHouse({ peek: true }); });
    var stage = desk.querySelector(".sd-clip"), bg = desk.querySelector(".sd-ui");
    [stage, bg].forEach(function (n) { if (n) n.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("button")) return;
      if (PK.busy) return;
      if (PK.id) { clearSel(); seatSelSync(); return; }
      if (sel.deal || sel.region || sel.net) { clearSel(); refreshSelection(); }
    }); });
    bindFyDesk();
    bindDossier();
  }
  window.addEventListener("resize", function () { if (seatedNow()) { if (PK.id && !PK.busy && !PK.drag) { seatPeekClose(true); clearSel(); seatSelSync(); } placeSeated(); } if (document.querySelector("#door.sd-fight")) placeSeatFight(); });
  /* the fight uses the same framing as the desk, so the room does not move when the visitor sits down */
  function placeSeatFight() {
    var d = doorEl(); if (!d || !d.classList.contains("sd-fight")) return;
    var W = window.innerWidth, H = window.innerHeight, col = LD.seatColumn(W, H), isL = LD.seatLandscape(W, H);
    d.style.setProperty("--k", seatK(W, H));
    /* the visitor is drawn larger than on the desk (CSS scale about their seat); frame so the bigger head still clears the HUD */
    var OS = isL ? 1.1 : 1.2; d.style.setProperty("--oppsc", OS);
    var op = d.querySelector("#sc-opp"), art = op && op.getAttribute("data-art"), box = art && LD.SEAT.opp[art];
    var hud = d.querySelector(".sd-hud"), hudB = hud ? hud.getBoundingClientRect().bottom : 0;
    d.style.setProperty("--hud", Math.round(hudB) + "px");
    d.style.setProperty("--col-l", Math.round(col[0]) + "px"); d.style.setProperty("--col-r", Math.round(W - col[1]) + "px");
    var f0 = LD.seatFrame(W, H), grow = box ? box[3] * 0.82 * (OS - 1) * f0.s : 0;
    /* On a narrow phone the side column is only ~150px, so a long line wraps to 6–7 lines beside the head.
       Reserve a band under the HUD and put a full-width bubble there, then sit the visitor just below it. */
    var v3 = !!d.querySelector(".sd-v3");
    /* v3 (MG-23): the line always sits in a band under the HUD in portrait, two lines at most */
    var wideTalk = !isL && (W < 600 || v3), speechClear = wideTalk ? (v3 ? 52 : 88) : 0;
    function applyFightFrame(extra) {
      var fr = LD.seatFightFrame(W, H, box, hudB + 4 + grow + extra);
      d.classList.toggle("is-land", fr.land);
      var rig = d.querySelector(".sd-rig"); if (rig) rig.style.transform = "translate(" + fr.tx.toFixed(2) + "px," + fr.ty.toFixed(2) + "px) scale(" + fr.s.toFixed(5) + ")";
      seatWide(d, fr, 0);
      return fr;
    }
    var f = applyFightFrame(speechClear);
    var talk = d.querySelector(".sd-talk");
    d.classList.toggle("talk-wide", wideTalk);
    if (wideTalk) {
      d.style.setProperty("--tcol", "8px");
      var bub0 = talk && talk.querySelector("#sc-bubble, .sd-bubble");
      if (bub0) {
        var need = Math.round(bub0.getBoundingClientRect().height + 12);
        if (Math.abs(need - speechClear) > 4) { speechClear = need; f = applyFightFrame(speechClear); }
        var hd0 = (LD.SEAT.head || {})[art];
        var hx0 = box ? LD.seatToScreen(f, box[0] + box[2] * (hd0 ? (hd0[0] + hd0[1]) / 2 : 0.5), 0)[0] : W / 2;
        var tr = talk.getBoundingClientRect(), tail = Math.round(hx0 - tr.left);
        talk.style.setProperty("--tail", Math.max(18, Math.min(tr.width - 18, tail)) + "px");
      }
    } else if (talk) talk.style.removeProperty("--tail");
    var rigE = d.querySelector(".sd-rig"), rimPx = rigE && +rigE.getAttribute("data-rim") || 548;
    var rim = LD.seatToScreen(f, 0, rimPx)[1]; d.style.setProperty("--rim", Math.round(rim) + "px");
    var it = $("df-intent"), dock = d.querySelector(".sd-fdock"), dockTop = dock ? dock.getBoundingClientRect().top : H;
    /* pop-ups (floats, the played-card toast) get their own lane on the table just above the dock */
    var lane = Math.round(dockTop - 20), laneC = f.land ? (col[0] + col[1]) / 2 : W / 2;
    d.style.setProperty("--lane", lane + "px"); d.style.setProperty("--lane-c", Math.round(laneC) + "px");
    var floor = lane - 98;
    if (it && v3) {
      /* the threat slip: right under the line, beside the head; 150 px on a phone up to 256 px (WP10 #5), type scales with it */
      var bubB = talk && talk.children.length ? talk.getBoundingClientRect().bottom : hudB, top3 = Math.round(bubB + 8), fw3, fr3 = 8;
      if (f.land) { fw3 = Math.max(150, Math.min(256, (W - col[1]) - 40)); fr3 = Math.max(8, Math.round((W - col[1] - fw3) / 2)); top3 = Math.round(hudB + 26); }
      else {
        fw3 = Math.max(150, Math.min(256, Math.round(W * 0.24)));
        if (box) {
          var hx3 = LD.seatToScreen(f, box[0] + box[2] * 0.5, 0)[0], hd3 = (LD.SEAT.head || {})[op.getAttribute("data-art")];
          var headR3 = hd3 ? hx3 + (LD.seatToScreen(f, box[0] + box[2] * hd3[1], 0)[0] - hx3) * OS : hx3 + 34;
          d.style.setProperty("--headx", Math.round(hx3) + "px");
          if (W - fr3 - fw3 < headR3 + 4 && W - fr3 - 4 - headR3 >= 140) fw3 = Math.round(W - fr3 - 4 - headR3);
        }
      }
      it.style.setProperty("--fw", fw3 + "px"); it.style.setProperty("--ft", top3 + "px"); it.style.setProperty("--fr", fr3 + "px"); it.style.setProperty("--sz", Math.min(1.3, fw3 / 150).toFixed(3));
    } else if (it) {
      var pk = +getComputedStyle(d).getPropertyValue("--pk") || 1, ASP = 677 / 560, maxW = 235 * pk, minW = 100;
      var left = 8, right = 8, top = hudB + 10, fw;
      if (!f.land && box) {
        var hx = LD.seatToScreen(f, box[0] + box[2] * 0.5, 0)[0], hd = (LD.SEAT.head || {})[op.getAttribute("data-art")];
        var headR = hd ? hx + (LD.seatToScreen(f, box[0] + box[2] * hd[1], 0)[0] - hx) * OS : hx + 34;
        var oy = LD.seatToScreen(f, 0, box[1] + box[3] * 0.82)[1];
        var cf = (LD.SEAT.chin || {})[op.getAttribute("data-art")], chinS = LD.seatToScreen(f, 0, box[1] + box[3] * (cf != null ? cf + 0.025 : (hd ? hd[2] + 0.3 : 0.3)))[1], chin = oy + (chinS - oy) * OS;
        if (!wideTalk) {
          var cl = Math.round(Math.min(W - 8 - 136 * (W > 500 ? 1.25 : 1), Math.max(W * 0.44, headR + 12)));
          d.style.setProperty("--tcol", cl + "px");
        }
        d.style.setProperty("--headx", Math.round(hx) + "px");
        top = (talk && talk.children.length ? talk.getBoundingClientRect().bottom : hudB) + 10;
        left = Math.round(headR + 6);
        if (W - 8 - left >= minW + 8) { /* beside the head: no part of the face is under it */
          fw = Math.min(W - 8 - left, maxW, Math.max(minW, (floor - top) / ASP));
        } else { /* below the chin, full width of the right side */
          top = Math.max(top, chin + 4); left = 8;
          fw = Math.min(W - 16, maxW, Math.max(minW, (floor - top) / ASP));
        }
      } else {
        left = Math.round(col[1] - 24 - maxW > col[0] + (col[1] - col[0]) * 0.6 ? col[1] - 24 - maxW : W - (W - col[1]) - 8); right = Math.round(W - col[1] + 24);
        top = hudB + 24; fw = Math.min(maxW, Math.max(minW, W - right - (W - (W - col[1]) ) ));
        fw = Math.min(maxW, (W - right) - left, Math.max(minW, (floor - top) / ASP));
        /* landscape: right-hand panel beside the desk */
        var panelW = (W - col[1]) - 48; fw = Math.max(minW, Math.min(maxW, panelW, (floor - top) / ASP));
        right = 24;
      }
      fw = Math.round(Math.max(96, fw));
      if (!f.land) right = 8;
      it.style.setProperty("--fw", fw + "px"); it.style.setProperty("--ft", Math.round(top) + "px"); it.style.setProperty("--fr", right + "px");
      /* the stamps always fit the sheet: shrink the type a step at a time */
      var fin = it.querySelector(".sd-fl-in"), z = 1; it.style.removeProperty("--flz");
      while (fin && fin.scrollHeight > fin.clientHeight + 1 && z > 0.72) { z -= 0.06; it.style.setProperty("--flz", z.toFixed(2)); }
    }
    var pqE = d.querySelector(".sd-plaque"); if (pqE) d.style.setProperty("--rs-b", Math.round(H - pqE.getBoundingClientRect().top + 10) + "px");
    var tbb = it ? it.getBoundingClientRect().bottom : rim;
    d.style.setProperty("--tbot", Math.round(Math.min(tbb + 8, dockTop - 40)) + "px");
    d.style.setProperty("--tcap", Math.round(dockTop - 8) + "px");
  }

  /* In-place update: dossier, selection classes, map preview and rail. No map rebuild. */
  function refreshSelection() {
    var desk = document.querySelector(".desk");
    if (!desk) return;
    var dz = $("dossier");
    dz.innerHTML = LD.renderDossier(state, uiOpts());
    desk.classList.toggle("has-sel", !!(sel.deal || sel.region || sel.net));
    Array.prototype.forEach.call(desk.querySelectorAll(".pin"), function (n) {
      n.classList.toggle("sel", n.getAttribute("data-deal") === sel.deal);
      if (sel.deal) n.classList.remove("coach");
    });
    Array.prototype.forEach.call(desk.querySelectorAll(".region"), function (n) {
      n.classList.toggle("sel", n.getAttribute("data-region") === sel.region);
    });
    Array.prototype.forEach.call(desk.querySelectorAll(".net-chip"), function (n) { n.classList.toggle("sel", n.getAttribute("data-net") === sel.net); });
    updatePreview(sel.deal, null);
    var cb = desk.querySelector(".coach-bubble.c-pin");
    if (cb && sel.deal) cb.remove();
    bindDossier();
    dz.classList.remove("pop");
    void dz.offsetWidth;
    dz.classList.add("pop");
    if (desk.classList.contains("sd")) { seatSelSync(); return; }
    if (isPhone() && (sel.deal || sel.region)) {
      var board = desk.querySelector(".board");
      if (board) window.scrollTo({ top: Math.max(0, board.getBoundingClientRect().top + window.scrollY - 8), behavior: reduced() ? "auto" : "smooth" });
    }
  }

  function updatePreview(dealId, choiceId) {
    var o = uiOpts();
    var pv = document.querySelector("#screen-desk #map-preview");
    if (pv) pv.innerHTML = LD.renderMapPreview(state, dealId, choiceId, o).replace(/href="#rg-/g, 'href="#mrg-');
    var rail = $("rail-wrap");
    if (rail) { rail.innerHTML = LD.renderRail(state, dealId, choiceId); bindBossLinks(rail); }
  }

  function clearSel() { sel.deal = null; sel.region = null; sel.net = null; }
  function selectDealPin(id) {
    if (state.phase !== "deal") return;
    if (seatedNow() && pkOn()) { if (PK.busy) return; var again = PK.id === id; clearSel(); if (!again) sel.deal = id; seatSelSync(); if (again) return; seatPeek(id); pennyEmit("pin"); if (!again && LD.dealKind(LD.dealById(id)) === "crisis") pennyTip("crisis"); return; }
    clearSel();
    sel.deal = id;
    refreshSelection();
    pennyEmit("pin");
    if (LD.dealKind(LD.dealById(id)) === "crisis") pennyTip("crisis");
  }
  function selectRegion(id) { clearSel(); sel.region = id; refreshSelection(); pennyTip("region"); }
  function selectNet(id) { clearSel(); sel.net = id; refreshSelection(); }

  function activateOnKey(n, fn) {
    n.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
    });
  }

  function flashRegion(id) {
    var g = document.querySelector('.desk .region[data-region="' + id + '"]');
    if (!g) return;
    g.classList.remove("flash");
    void g.getBoundingClientRect();
    g.classList.add("flash");
    setTimeout(function () { g.classList.remove("flash"); }, 1600);
  }

  function bindDesk() {
    var pins = Array.prototype.slice.call(document.querySelectorAll(".desk .pin"));
    pins.forEach(function (n, i) {
      function open() { tick(); selectDealPin(n.getAttribute("data-deal")); }
      n.addEventListener("click", function (e) { e.stopPropagation(); open(); });
      activateOnKey(n, open);
      /* Drag a pin to preview what it does; dropping it opens the deal. */
      n.addEventListener("pointerdown", function (e) {
        if (state.phase !== "deal" || (e.button && e.button > 0)) return;
        e.stopPropagation();
        var svg = n.ownerSVGElement;
        if (!svg || !svg.viewBox || !svg.viewBox.baseVal) return;
        var vb = svg.viewBox.baseVal, rr = svg.getBoundingClientRect();
        var k = Math.max(vb.width / Math.max(1, rr.width), vb.height / Math.max(1, rr.height));
        var orig = n.getAttribute("transform");
        var m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(orig || "");
        if (!m) return;
        var sx = e.clientX, sy = e.clientY, moved = false, id = n.getAttribute("data-deal");
        function mv(ev) {
          var dx = ev.clientX - sx, dy = ev.clientY - sy;
          if (!moved && Math.sqrt(dx * dx + dy * dy) < 8) return;
          if (!moved) { moved = true; n.classList.add("dragging"); hideTip(); updatePreview(id, null); }
          n.setAttribute("transform", "translate(" + (+m[1] + dx * k).toFixed(1) + " " + (+m[2] + dy * k).toFixed(1) + ")");
        }
        function up() {
          window.removeEventListener("pointermove", mv);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
          if (moved) { n.setAttribute("transform", orig); n.classList.remove("dragging"); selectDealPin(id); }
        }
        window.addEventListener("pointermove", mv);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
      });
      n.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); pins[(i + 1) % pins.length].focus(); }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); pins[(i + pins.length - 1) % pins.length].focus(); }
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".desk .sr-deal"), function (n) {
      n.addEventListener("click", function () { tick(); selectDealPin(n.getAttribute("data-deal")); var dz = $("dossier"); var f = dz && dz.querySelector("button:not(.dz-x)"); if (f) f.focus(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".desk .region, .desk .plant-node"), function (n) {
      function open() { if (Date.now() < suppressTap) return; tick(); selectRegion(n.getAttribute("data-region")); }
      n.addEventListener("click", function (e) { e.stopPropagation(); open(); });
      if (n.classList.contains("region")) activateOnKey(n, open);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".desk .net-chip"), function (n) {
      n.addEventListener("click", function () { tick(); selectNet(n.getAttribute("data-net")); });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".desk .lens-btn"), function (n) {
      n.addEventListener("click", function () {
        tick();
        lens = n.getAttribute("data-lens");
        var svg = document.querySelector(".desk .map");
        if (svg) svg.setAttribute("class", svg.getAttribute("class").replace(/lens-\w+/, "lens-" + lens));
        Array.prototype.forEach.call(document.querySelectorAll(".desk .lens-btn"), function (b) {
          var on = b.getAttribute("data-lens") === lens;
          b.classList.toggle("on", on);
          b.setAttribute("aria-pressed", on);
        });
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".desk .tick-item"), function (n) {
      n.addEventListener("click", function () { tick(); flashRegion(n.getAttribute("data-region")); });
    });
    var bunkerBtn = $("bunker-card");
    if (bunkerBtn) bunkerBtn.addEventListener("click", function (e) {
      tick();
      if (document.body.classList.contains("in-fight") || doorOpen()) { flash("Finish the fight first."); return; }
      var rm = e.target && e.target.closest ? e.target.closest("[data-room]") : null;
      openBunker(rm ? rm.getAttribute("data-room") : null);
    });
    $("btn-endq").addEventListener("click", function () { tick(); endQuarter(); });
    $("btn-menu").addEventListener("click", function () { tick(); openMenu(); });
    bindFyDesk();
    bindTips();
    bindZoom();
    bindDossier();
  }

  /* Region tooltip: hover on desktop, long-press on touch. */
  var suppressTap = 0;
  function showTip(id, x, y) {
    var tip = $("map-tip");
    var board = document.querySelector(".desk .board");
    if (!tip || !board) return;
    var b = board.getBoundingClientRect();
    tip.innerHTML = LD.regionTip(state, id);
    tip.hidden = false;
    tip.style.left = Math.min(b.width - 230, Math.max(6, x - b.left + 14)) + "px";
    tip.style.top = Math.max(6, y - b.top - 10) + "px";
  }
  function hideTip() { var tip = $("map-tip"); if (tip) tip.hidden = true; }
  function bindTips() {
    Array.prototype.forEach.call(document.querySelectorAll(".desk .region"), function (n) {
      var id = n.getAttribute("data-region");
      n.addEventListener("mousemove", function (e) { if (e.pointerType === "touch") return; showTip(id, e.clientX, e.clientY); });
      n.addEventListener("mouseleave", hideTip);
      n.addEventListener("focus", function () { var r = n.getBoundingClientRect(); showTip(id, r.left + r.width / 2, r.top + r.height / 2); });
      n.addEventListener("blur", hideTip);
      var timer = null;
      n.addEventListener("touchstart", function (e) {
        if (e.touches.length !== 1) return;
        var t = e.touches[0];
        timer = setTimeout(function () { suppressTap = Date.now() + 600; showTip(id, t.clientX, t.clientY); setTimeout(hideTip, 2600); }, 480);
      }, { passive: true });
      ["touchend", "touchmove", "touchcancel"].forEach(function (ev) { n.addEventListener(ev, function () { clearTimeout(timer); }, { passive: true }); });
    });
  }

  /* Phone: pinch to zoom, drag to pan, double-tap to reset. */
  var zoom = { s: 1, x: 0, y: 0 };
  function applyZoom(el) {
    el.style.transform = zoom.s === 1 ? "" : "translate(" + zoom.x + "px," + zoom.y + "px) scale(" + zoom.s + ")";
  }
  function bindZoom() {
    var el = $("map-zoom");
    if (!el) return;
    applyZoom(el);
    var pts = {}, start = null, lastTap = 0;
    function count() { return Object.keys(pts).length; }
    function clampZoom() {
      zoom.s = Math.max(1, Math.min(3, zoom.s));
      var w = el.offsetWidth, h = el.offsetHeight;
      zoom.x = Math.min(0, Math.max(w - w * zoom.s, zoom.x));
      zoom.y = Math.min(0, Math.max(h - h * zoom.s, zoom.y));
      if (zoom.s === 1) { zoom.x = 0; zoom.y = 0; }
    }
    el.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var now = Date.now();
      if (count() === 1 && now - lastTap < 300 && zoom.s > 1) { zoom = { s: 1, x: 0, y: 0 }; applyZoom(el); }
      lastTap = now;
      start = { zoom: { s: zoom.s, x: zoom.x, y: zoom.y }, pts: JSON.parse(JSON.stringify(pts)) };
    });
    el.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId] || !start) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      var r = el.parentNode.getBoundingClientRect();
      if (ids.length >= 2 && start.pts[ids[0]] && start.pts[ids[1]]) {
        var a0 = start.pts[ids[0]], b0 = start.pts[ids[1]], a1 = pts[ids[0]], b1 = pts[ids[1]];
        var d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y) || 1, d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y);
        var k = d1 / d0;
        var cx = (a0.x + b0.x) / 2 - r.left, cy = (a0.y + b0.y) / 2 - r.top;
        var nx = (a1.x + b1.x) / 2 - r.left, ny = (a1.y + b1.y) / 2 - r.top;
        zoom.s = start.zoom.s * k;
        zoom.x = nx - (cx - start.zoom.x) * k;
        zoom.y = ny - (cy - start.zoom.y) * k;
        suppressTap = Date.now() + 400;
      } else if (ids.length === 1 && start.zoom.s > 1) {
        var p0 = start.pts[ids[0]], p1 = pts[ids[0]];
        if (!p0) return;
        if (Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y) > 8) suppressTap = Date.now() + 300;
        zoom.x = start.zoom.x + (p1.x - p0.x);
        zoom.y = start.zoom.y + (p1.y - p0.y);
      } else return;
      clampZoom();
      applyZoom(el);
    });
    function up(e) {
      delete pts[e.pointerId];
      start = count() ? { zoom: { s: zoom.s, x: zoom.x, y: zoom.y }, pts: JSON.parse(JSON.stringify(pts)) } : null;
    }
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  function bindDossier() {
    var x = $("dz-close");
    if (x) x.addEventListener("click", function () { tick(); clearSel(); refreshSelection(); });
    bindBossLinks($("dossier"));
    var sign = $("btn-sign");
    if (sign) sign.addEventListener("click", function () { tick(); applyDeal(sign.getAttribute("data-deal")); });
    Array.prototype.forEach.call(document.querySelectorAll(".dz-choice"), function (b) {
      b.addEventListener("click", function () { tick(); applyDeal(b.getAttribute("data-deal"), b.getAttribute("data-choice")); });
      function pv() { updatePreview(b.getAttribute("data-deal"), b.getAttribute("data-choice")); }
      b.addEventListener("mouseenter", pv);
      b.addEventListener("focus", pv);
      b.addEventListener("mouseleave", function () { updatePreview(sel.deal, null); });
    });
    var build = $("btn-build");
    if (build) build.addEventListener("click", function () {
      tick();
      var rid = build.getAttribute("data-region");
      var prev = state;
      var res = LD.buildPlant(state, rid);
      if (!res.ok) { flash(res.error); return; }
      state = res.state;
      persistRun();
      renderDesk(prev);
      floatAt(rid, "Plant opened −" + LD.formatMoney(res.cost), "cost");
      popRegion(rid, "built");
    });
    var calm = $("btn-calm");
    if (calm) calm.addEventListener("click", function () {
      tick();
      var rid = calm.getAttribute("data-region");
      var prev = state;
      var res = LD.calmRegion(state, rid);
      if (!res.ok) { flash(res.error); return; }
      state = res.state;
      persistRun();
      renderDesk(prev);
      floatAt(rid, "Stress −" + LD.PR_PUSH.calm, "good");
      popRegion(rid, "calmed");
    });
    var aim = $("btn-aim");
    if (aim) aim.addEventListener("click", function () {
      tick();
      var res = LD.aimDeal(state, aim.getAttribute("data-deal"), aim.getAttribute("data-region"));
      if (!res.ok) { flash(res.error); return; }
      state = res.state;
      persistRun();
      var id = aim.getAttribute("data-deal");
      clearSel();
      renderDesk();
      selectDealPin(id);
    });
  }

  function boardPoint(regionId) {
    var sd = document.querySelector("#screen-desk .desk.sd");
    if (sd) { var rg = LD.SEAT.regions[regionId], f0 = LD.seatFrame(window.innerWidth, window.innerHeight); if (!rg) return null; var q = LD.seatToScreen(f0, rg[0], rg[1]); return { x: q[0], y: q[1] }; }
    var board = document.querySelector(".desk .board");
    var a = document.querySelector('.desk .anc[data-anc="' + regionId + '"]');
    if (!board || !a) return null;
    var b = board.getBoundingClientRect();
    var r = a.getBoundingClientRect();
    return { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top };
  }

  var floatStack = {};
  function floatAt(regionId, text, cls, delay) {
    var fx = $("fx");
    var p = boardPoint(regionId);
    if (!fx || !p) return;
    var now = Date.now();
    var st = floatStack[regionId];
    if (!st || now - st.t > 1600) st = floatStack[regionId] = { n: 0, t: now };
    var k = st.n++;
    st.t = now;
    placeFloat(fx, p.x, p.y + k * 34, text, cls, delay);
  }
  function floatCenter(text, cls, delay, dy) {
    var fx = $("fx");
    if (document.querySelector("#screen-desk .desk.sd")) { if (!fx) return; var c0 = LD.seatToScreen(LD.seatFrame(window.innerWidth, window.innerHeight), 380, 600); placeFloat(fx, c0[0], c0[1] + (dy || 0), text, cls, delay); return; }
    var slab = document.querySelector(".desk .board-slab");
    var board = document.querySelector(".desk .board");
    if (!fx || !slab || !board) return;
    var b = board.getBoundingClientRect(), r = slab.getBoundingClientRect();
    placeFloat(fx, r.left - b.left + r.width / 2, r.top - b.top + r.height * 0.18 + (dy || 0), text, cls, delay);
  }
  /* Seated quarter close: the beats file into a short ledger under the HUD instead of piling up on the map. */
  function seatLedger(fx, text, cls, delay) {
    var lg = fx.querySelector(".sd-ledger");
    if (!lg) { lg = document.createElement("div"); lg.className = "sd-ledger"; var hud = document.querySelector("#screen-desk .desk.sd .sd-hud"); var sk = document.getElementById("btn-skip-react"), top0 = Math.max(hud ? hud.getBoundingClientRect().bottom : 110, sk ? sk.getBoundingClientRect().bottom : 0); lg.style.top = Math.round(top0 + 10) + "px"; fx.appendChild(lg); }
    var n = document.createElement("div");
    n.className = "sd-lrow " + (cls || "");
    n.textContent = text;
    setTimeout(function () {
      lg.appendChild(n);
      var rows = lg.querySelectorAll(".sd-lrow:not(.out)"), cap = window.innerHeight < 700 ? 3 : 4;
      for (var i = 0; i < rows.length - cap; i++) { (function (o) { o.classList.add("out"); setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 260); })(rows[i]); }
      setTimeout(function () { n.classList.add("out"); setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 260); }, 3200);
    }, delay || 0);
  }
  function placeFloat(fx, x, y, text, cls, delay) {
    if (closing && document.querySelector("#screen-desk .desk.sd")) { seatLedger(fx, text, cls, delay); return; }
    var n = document.createElement("div");
    n.className = "float " + (cls || "");
    n.textContent = text;
    n.style.left = x + "px";
    n.style.top = y + "px";
    if (delay) n.style.animationDelay = delay + "ms";
    fx.appendChild(n);
    setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 2600 + (delay || 0));
  }

  function popRegion(regionId, cls, delay) {
    var g = document.querySelector('.desk .region[data-region="' + regionId + '"]');
    if (!g) return;
    setTimeout(function () {
      g.classList.add(cls);
      var p = boardPoint(regionId);
      var fx = $("fx");
      if (p && fx) {
        var ring = document.createElement("div");
        ring.className = "burst " + cls;
        ring.style.left = p.x + "px";
        ring.style.top = p.y + "px";
        fx.appendChild(ring);
        setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 1400);
      }
    }, delay || 0);
  }

  function applyDeal(id, choice) {
    var prev = state;
    var res = LD.selectDeal(state, id, choice);
    if (!res.ok) { if (state.fy && state.fy.fight) { openFight(); return; } if (state.fy && state.fy.reward) { openReward(); return; } if (state.fy && state.fy.memo) { openMemo(); return; } flash(res.error); return; }
    state = res.state;
    clearSel();
    persistRun();
    renderDesk(prev);
    if (LD.O4) LD.O4.on("deal", state);
    SFX.play("pick");
    pennyEmit("signed");
    var worse = feltDesk() ? feltNetsWorse(prev, state) : [];
    if (worse.length && !(state.fy && state.fy.fight)) {
      var why = (LD.dealById(id) || {}).title || "The deal";
      worse.forEach(function (nid, i) { setTimeout(function () { if (feltDesk() && !doorOpen() && !HV.facing) feltNet(nid, why); }, (reduced() ? 200 : 600) + i * 1300); });
    }
    var dcash = state.cash - prev.cash, dun = state.unrest - prev.unrest, dco = state.collapse - prev.collapse;
    if (dcash >= 15) officeReact("glee"); else if (dun >= 8 || dco >= 5) officeReact("shock");
    if (state.fy && state.fy.fight) { DF.start = prev; setTimeout(function () { if (screen === "desk" && state && state.fy && state.fy.fight && !doorOpen() && !FI.on) { setTimeout(function () { if (screen === "desk" && state && state.fy && state.fy.fight) startFight(); }, reduced() ? 120 : 200); } }, reduced() ? 200 : 450); }
    else setTimeout(function () { maybeAutoHouse(); }, (reduced() ? 80 : 400) + (worse.length && !(state.fy && state.fy.fight) ? (reduced() ? 900 : 700 + worse.length * 1300) : 0));
    var rid = res.region ? res.region.regionId : (prev.world && prev.world.pins[id]);
    if (rid) {
      var dc = state.cash - prev.cash;
      if (dc) floatAt(rid, (dc > 0 ? "+" : "−") + LD.formatMoney(Math.abs(dc)), dc > 0 ? "cash" : "cost");
      if (res.region && res.region.claim) {
        popRegion(rid, "claimed", 150);
        floatAt(rid, "Claimed!", "own", 350);
      } else if (res.region && res.region.stress > 0) {
        floatAt(rid, "Stress +" + res.region.stress, "bad", 350);
      } else if (res.region && res.region.stress < 0) {
        floatAt(rid, "Calmer", "good", 350);
      }
      var du = state.unrest - prev.unrest;
      if (du) floatAt(rid, "Unrest " + (du > 0 ? "+" : "−") + Math.abs(du), du > 0 ? "bad" : "good", 650);
    }
  }

  /* ---------- Bunker: zoomed, tappable cutaway ---------- */
  var bk = { focus: null, mode: "install", justBuilt: null };

  function bunkerUi(extra) {
    var u = { focus: bk.focus, mode: state.converting ? "install" : bk.mode, justBuilt: bk.justBuilt };
    if (extra) Object.keys(extra).forEach(function (k) { u[k] = extra[k]; });
    return u;
  }

  function openBunker(focus) {
    if (LD.isHouse && LD.isHouse(state)) { openHouse({ peek: true }); return; }
    bk.focus = focus || null;
    bk.justBuilt = null;
    if (state.converting) bk.mode = "install";
    var card = $("bunker-card");
    var from = card ? card.getBoundingClientRect() : null;
    var ov = $("overlay");
    ov.hidden = false;
    ov.className = "overlay on bunker-mode";
    ov.innerHTML = LD.renderBunkerView(state, bunkerUi());
    ov.onclick = function (e) { if (e.target === ov) { tick(); closeBunker(); } };
    bindBunkerView();
    zoomFrom(ov.querySelector(".bk-view"), from);
    pennyEmit("bunker-open");
  }

  function zoomFrom(view, from) {
    if (!view || !from) return;
    var to = view.getBoundingClientRect();
    if (!to.width) return;
    var sx = from.width / to.width, sy = from.height / to.height;
    var dx = from.left - to.left, dy = from.top - to.top;
    view.style.transformOrigin = "0 0";
    view.style.transition = "none";
    view.style.transform = "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")";
    view.style.opacity = "0.4";
    void view.offsetWidth;
    view.style.transition = "transform 0.42s cubic-bezier(.2,.9,.25,1), opacity 0.3s";
    view.style.transform = "none";
    view.style.opacity = "1";
  }

  function closeBunker(after) {
    var ov = $("overlay");
    var view = ov.querySelector(".bk-view");
    var card = $("bunker-card");
    if (!view || !card) { hideOverlay(); if (after) after(); return; }
    var to = card.getBoundingClientRect();
    var fr = view.getBoundingClientRect();
    view.style.transformOrigin = "0 0";
    view.style.transition = "transform 0.35s cubic-bezier(.5,0,.8,.4), opacity 0.35s";
    view.style.transform = "translate(" + (to.left - fr.left) + "px," + (to.top - fr.top) + "px) scale(" + (to.width / fr.width) + "," + (to.height / fr.height) + ")";
    view.style.opacity = "0.2";
    ov.classList.add("closing");
    setTimeout(function () { hideOverlay(); if (after) after(); }, 360);
  }

  function refreshBunkerPanel() {
    var ov = $("overlay");
    var stage = ov.querySelector(".bk-stage");
    var panel = $("bk-panel");
    if (!stage || !panel) return;
    Array.prototype.forEach.call(stage.querySelectorAll("[data-room],[data-spot]"), function (n) {
      var key = n.getAttribute("data-room") || n.getAttribute("data-spot");
      n.classList.toggle("sel", key === bk.focus);
    });
    ov.querySelector(".bk-view").classList.toggle("convert-mode", bk.mode === "convert" && !state.converting);
    panel.innerHTML = LD.renderBunkerPanel(state, bk.focus, state.converting ? "install" : bk.mode);
    panel.classList.remove("pop");
    void panel.offsetWidth;
    panel.classList.add("pop");
    bindBunkerPanel();
  }


  /* ---------- Phase 2 house view (1978 Mara chair-turn) ---------- */
  var HV = { open: false, facing: false, turning: false, dir: "to", auto: false, leaveId: null, card: null, promiseId: null, raf: 0, t0: 0, clipGen: 0, vid: null, clipPlayed: 0, clipFell: 0, feedVids: {} };

  function houseCardKind() {
    if (!state || !(LD.isHouse && LD.isHouse(state)) || state.ended) return null;
    if (state.phase !== "bunker") return null;
    if (!state.bunkerActedThisTurn && LD.houseDuePromise && LD.houseDuePromise(state)) return "word";
    if (!state.bunkerActedThisTurn && LD.houseArrival && LD.houseArrival(state)) return "arrival";
    return null;
  }
  function houseCanEndQ() {
    return !!(state && !state.ended && state.phase === "bunker" && !(LD.fyBusy && LD.fyBusy(state)));
  }
  function preloadHousePlates() {
    var srcs = state && LD.housePlates ? LD.housePlates(state) : (LD.HOUSE_FRAMES || []).map(function (f) { return f.src; });
    var t = state && LD.maraTurn ? LD.maraTurn(state) : null;
    if (t && t.fg) srcs = srcs.concat([t.fg]);
    srcs.forEach(function (src, i) { if (srcs.indexOf(src) === i) { var img = new Image(); img.src = src; } });
    turnClipPreload();
  }
  /* The chair-turn whip clips (LD.execTurn: every exec, every era): fetched into memory when the desk renders, so a turn never waits on the network.
     A clip plays only once fully loaded; missing, failed, slow to start, skipped or reduced motion = the plate crossfade.
     MP4 (H.264) where it plays (Safari/iOS, Chrome, Android), else the VP9 WebM. */
  var TC = {};
  function tcType() {
    if (TC.type !== undefined) return TC.type;
    var v = document.createElement("video"), t = null;
    try {
      if (v.canPlayType && v.canPlayType('video/mp4; codecs="avc1.640028"')) t = "mp4";
      else if (v.canPlayType && v.canPlayType('video/webm; codecs="vp9"')) t = "webm";
    } catch (e) {}
    if (!window.fetch || !(window.URL && URL.createObjectURL)) t = null;
    TC.type = t;
    return t;
  }
  function turnClipPreload() {
    var t = state && LD.maraTurn ? LD.maraTurn(state) : null;
    var ck = t && t.clip ? "c:" + (t.dir || LD.MARA_TURN_DIR) + t.clip : null; /* clip names repeat across execs: keyed by path */
    if (!ck || reduced() || !tcType() || TC[ck]) return;
    var rec = TC[ck] = { url: null, bad: false };
    fetch((t.dir || LD.MARA_TURN_DIR) + t.clip + "." + tcType()).then(function (r) { return r.ok ? r.blob() : null; })
      .then(function (b) { if (b && b.size) rec.url = URL.createObjectURL(b); else rec.bad = true; })
      .catch(function () { rec.bad = true; });
  }
  function turnClipUrl() {
    var t = state && LD.maraTurn ? LD.maraTurn(state) : null, r = t && t.clip ? TC["c:" + (t.dir || LD.MARA_TURN_DIR) + t.clip] : null;
    return r && r.url && !r.bad && !reduced() ? r.url : null;
  }
  function setTurnOverlays(show) {
    var screen = document.querySelector("#house-root .hv-screen");
    var band = document.querySelectorAll("#house-root .hv-band, #house-root .hv-goal, #house-root .hv-fg");
    if (screen) { screen.style.opacity = String(show); screen.style.filter = "brightness(" + (0.45 + 0.55 * show) + ")"; }
    for (var b2 = 0; b2 < band.length; b2++) band[b2].style.opacity = String(show);
  }
  /* the clip over the start plate: shown once it has put up a frame (its first frame is the start plate), then it fades out over the
     end plate while the feed / era layer, band and goal fade in */
  function playTurnClip(url) {
    var plates = document.querySelector("#house-root .hv-rig .hv-plates");
    if (!plates) return false;
    var gen = ++HV.clipGen, v = document.createElement("video"), started = false, landed = false, tStart = 0, tAll = 0;
    v.className = "hv-vid"; v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
    v.preload = "auto"; v.disablePictureInPicture = true; v.setAttribute("aria-hidden", "true");
    plates.parentNode.insertBefore(v, plates.nextSibling);
    HV.vid = v;
    setTurnOverlays(0);
    function live() { return gen === HV.clipGen && HV.turning && HV.dir === "to"; }
    function drop() { if (v.parentNode) v.parentNode.removeChild(v); if (HV.vid === v) HV.vid = null; }
    function fallback() {
      if (!live() || started) return;
      clearTimeout(tStart); clearTimeout(tAll); HV.clipGen++; drop(); HV.clipFell++;
      plateTurn();
    }
    function shown() { if (!live() || started) return; started = true; clearTimeout(tStart); v.classList.add("is-on"); HV.clipPlayed++; }
    function land() {
      if (!live() || landed) return;
      if (!started) { fallback(); return; }
      landed = true; clearTimeout(tAll);
      setPlateOpacities(1); setTurnOverlays(0);
      v.classList.add("is-out");
      var t0 = performance.now();
      function fade(now) {
        if (!live()) return;
        var u = Math.min(1, (now - t0) / 240);
        setTurnOverlays(u);
        if (u >= 1) { drop(); finishHouseTurn(); } else HV.raf = requestAnimationFrame(fade);
      }
      HV.raf = requestAnimationFrame(fade);
    }
    if (v.requestVideoFrameCallback) { var wait = function (now, md) { if (md && md.mediaTime > 0.01 && v.readyState >= 2) shown(); else if (live()) v.requestVideoFrameCallback(wait); }; v.requestVideoFrameCallback(wait); }
    else v.addEventListener("playing", function () { setTimeout(shown, 40); });
    v.addEventListener("ended", land);
    v.addEventListener("error", function () { if (started) land(); else fallback(); });
    v.addEventListener("loadedmetadata", function () { clearTimeout(tAll); tAll = setTimeout(land, ((v.duration || 2) * 1000) / (LD.TURN_CLIP_RATE || 1) + 1500); });
    tStart = setTimeout(fallback, LD.TURN_CLIP_START_MS || 900);
    v.src = url;
    if (LD.TURN_CLIP_RATE) { try { v.defaultPlaybackRate = v.playbackRate = LD.TURN_CLIP_RATE; } catch (e) {} } /* test hook */
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () { if (started) land(); else fallback(); });
    return true;
  }
  /* The plate is 720x1280 portrait. Phones show the whole width bar a sliver of left bezel (Mara's head stays in), with the top blended into
     the backdrop when the screen is taller than the plate. Landscape shows the full chair base and trims only the ceiling.
     On shorter portrait (a tablet with browser chrome, ~800x1130) a width-fit would slide the board / island chips / Now panel under the
     cash bar and the goal ribbon; sizeHouseRig then shifts (and only if needed, scales) so a keep-region of plate px stays in the safe
     band below the HUD and goal. The clip lives in the same .hv-rig, so it lands on the same framing. */
  function houseIsLandscape() { return window.innerWidth >= window.innerHeight * 1.2; }
  /* plate-px [top, bottom] that must stay clear of the HUD, the goal ribbon and the dock */
  function housePlateKeep() {
    var root = document.querySelector("#house-root .hv-root");
    var t = state && LD.execTurn ? LD.execTurn(state) : null;
    if (root && t && t.keep) return t.keep; /* an exec's own screen: its row says what to keep */
    if (root && root.classList.contains("is-now-panel")) return [220, 660]; /* wall panel (74,226)–(527,650) */
    if (root && root.classList.contains("is-era-full") && root.classList.contains("is-era-2")) return [330, 860]; /* island chips + pips */
    if (root && root.classList.contains("is-era-full")) return [288, 640]; /* 1978 board panels and their pips */
    return [318, 642]; /* shared CRT glass */
  }
  function sizeHouseRig() {
    var clip = document.querySelector("#house-root .hv-clip");
    var rig = document.querySelector("#house-root .hv-rig");
    if (!clip || !rig) return;
    var r = clip.getBoundingClientRect();
    var w = r.width, h = r.height, s, tx, ty, land = houseIsLandscape();
    if (land) {
      s = h / 1090; tx = (w - 720 * s) / 2; ty = -190 * s;
      if (document.querySelector("#house-root .hv-root.is-era-full")) ty = -110 * s;
    } else {
      s = Math.min(w / 658, Math.max(w / 720, h / 1280));
      tx = Math.max(w - 720 * s, Math.min(0, w - 713 * s));
      ty = h - 1280 * s;
    }
    var keep = housePlateKeep();
    /* portrait: goal sits at 116px, ~28px tall; tablet HUD is 100px, phone 112px. Landscape: the seated HUD still spans the plate, goal is at the bottom. */
    var safeTop = land ? 112 : 156, safeBot = land ? h - 50 : h - 72;
    if (keep[0] * s + ty < safeTop) ty = safeTop - keep[0] * s;
    if (keep[1] * s + ty > safeBot) {
      var need = keep[1] * s + ty - safeBot;
      var slack = keep[0] * s + ty - safeTop;
      if (need <= slack) ty -= need;
      else {
        s = (safeBot - safeTop) / (keep[1] - keep[0]);
        if (land) tx = (w - 720 * s) / 2;
        else tx = Math.max(w - 720 * s, Math.min(0, w - 713 * s));
        ty = safeTop - keep[0] * s;
      }
    }
    if (!land && LD.houseKeepX) tx = LD.houseKeepX(tx, s, state);
    rig.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")";
  }
  function houseModeNow() {
    if (HV.turning) return HV.dir === "back" ? "back" : "turning";
    return HV.facing ? "after" : "before";
  }
  function dropFeedVids() {
    var map = HV.feedVids || {};
    Object.keys(map).forEach(function (k) {
      var v = map[k];
      if (!v) return;
      try { v.pause(); } catch (e) {}
      if (HV.feedObs) try { HV.feedObs.unobserve(v); } catch (e2) {}
      if (v.parentNode) v.parentNode.removeChild(v);
    });
    HV.feedVids = {};
    if (HV.feedObs) { try { HV.feedObs.disconnect(); } catch (e3) {} HV.feedObs = null; }
  }
  function feedVidWanted() {
    return !!(HV.facing && !HV.turning && !document.hidden && !reduced());
  }
  function makeFeedVid(stub) {
    var v = document.createElement("video");
    v.className = "hv-feedvid";
    v.muted = true; v.defaultMuted = true; v.loop = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.setAttribute("muted", "");
    v.setAttribute("loop", "");
    v.preload = "none";
    v.poster = stub + ".webp";
    v.setAttribute("aria-hidden", "true");
    try { v.disablePictureInPicture = true; } catch (e) {}
    var w = document.createElement("source");
    w.src = stub + ".webm"; w.type = "video/webm";
    var m = document.createElement("source");
    m.src = stub + ".mp4"; m.type = "video/mp4";
    v.appendChild(w); v.appendChild(m);
    v.addEventListener("playing", function () { v.classList.add("is-on"); });
    v.addEventListener("error", function () {
      v.classList.remove("is-on");
      if (v.parentNode) v.parentNode.removeChild(v);
      if (HV.feedVids && HV.feedVids[stub] === v) delete HV.feedVids[stub];
    }, true);
    return v;
  }
  function playFeedVid(v) {
    if (!v) return;
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  function syncFeedVids() {
    if (!HV.feedVids) HV.feedVids = {};
    if (!feedVidWanted()) {
      if (HV.facing && !HV.turning && document.hidden) {
        Object.keys(HV.feedVids).forEach(function (k) { try { HV.feedVids[k].pause(); } catch (e) {} });
        return;
      }
      dropFeedVids();
      return;
    }
    var root = $("house-root");
    var seen = {};
    if (root && typeof IntersectionObserver === "function" && !HV.feedObs) {
      HV.feedObs = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          var v = en.target;
          if (!v || !v.classList || !v.classList.contains("hv-feedvid")) return;
          v._vis = !!en.isIntersecting;
          if (!feedVidWanted() || !v._vis) { try { v.pause(); } catch (e) {} }
          else playFeedVid(v);
        });
      }, { threshold: 0.2 });
    }
    if (root) {
      Array.prototype.forEach.call(root.querySelectorAll(".hv-cell[data-feedvid]"), function (cell) {
        var stub = cell.getAttribute("data-feedvid");
        if (!stub) return;
        seen[stub] = 1;
        var v = HV.feedVids[stub];
        if (!v) { v = makeFeedVid(stub); HV.feedVids[stub] = v; }
        if (v.parentNode !== cell) {
          var img = cell.querySelector("img");
          if (img) cell.insertBefore(v, img.nextSibling);
          else cell.insertBefore(v, cell.firstChild);
          if (HV.feedObs) HV.feedObs.observe(v);
        }
        if (!HV.feedObs) { v._vis = true; playFeedVid(v); }
        else if (v._vis) playFeedVid(v);
      });
    }
    Object.keys(HV.feedVids).forEach(function (stub) {
      var v = HV.feedVids[stub];
      if (!v) { delete HV.feedVids[stub]; return; }
      if (seen[stub]) return;
      try { v.pause(); } catch (e) {}
      if (HV.feedObs) try { HV.feedObs.unobserve(v); } catch (e2) {}
      if (v.parentNode) v.parentNode.removeChild(v);
      delete HV.feedVids[stub];
    });
  }
  document.addEventListener("visibilitychange", function () { syncFeedVids(); });

  function paintHouse(mode) {
    var root = $("house-root");
    if (!root || !state) return;
    Array.prototype.forEach.call(document.querySelectorAll(".boss-banner"), function (b) { if (b.parentNode) b.parentNode.removeChild(b); });
    HV.card = houseCardKind();
    var ckey = HV.card ? HV.card + ":" + state.turn + ":" + ((HV.card === "arrival" ? (LD.houseArrival(state) || {}).id : (LD.houseDuePromise(state) || {}).id) || "") : null;
    if (ckey !== HV.cardKey) { HV.cardKey = ckey; HV.cardOpen = false; }
    var land = houseIsLandscape();
    root.hidden = false;
    root.classList.add("is-open");
    root.innerHTML = LD.renderHouseStage(state, {
      mode: mode || houseModeNow(),
      auto: HV.auto,
      card: (HV.facing && !HV.turning) ? HV.card : null,
      leaveId: (HV.facing && !HV.turning) ? HV.leaveId : null,
      promiseId: HV.promiseId,
      canEnd: houseCanEndQ(),
      seated: !!(LD.seatedOn && LD.seatedOn(state)),
      eraSlot: HV.eraSlot || null,
      cardOpen: !!HV.cardOpen,
      info: !!HV.info,
      feed: HV.feed || null,
      land: land
    });
    var stage = root.querySelector(".hv-root");
    if (stage && land) stage.classList.add("is-landscape");
    if (stage && LD.seatedOn && LD.seatedOn(state)) stage.classList.add("is-seated");
    sizeHouseRig();
    bindHouseChrome();
    housePulsePlace();
    syncFeedVids();
  }
  /* One-time "Tap a screen" pulse per act (replaces Penny's era popup, which sat over the card it pointed at). */
  function housePulseKey() { return state && LD.eraAct ? "pulse" + LD.eraAct(state) : null; }
  function housePulseArm() {
    var k = housePulseKey(), m = pennyMeta();
    if (!k || m.penny.tipsOff || m.penny.tips[k] || PN.mode === "tour") return;
    HV.pulse = k;
    housePulsePlace();
  }
  function housePulseDone() {
    if (!HV.pulse) return;
    var k = HV.pulse;
    HV.pulse = null;
    pennySave(function (p) { p.tips = p.tips || {}; p.tips[k] = true; });
    Array.prototype.forEach.call(document.querySelectorAll("#house-root .hv-tapme"), function (n) { n.parentNode.removeChild(n); });
    Array.prototype.forEach.call(document.querySelectorAll("#house-root .is-pulse"), function (n) { n.classList.remove("is-pulse"); });
  }
  function housePulsePlace() {
    Array.prototype.forEach.call(document.querySelectorAll("#house-root .hv-tapme"), function (n) { n.parentNode.removeChild(n); });
    if (!HV.pulse || !HV.facing || HV.turning) return;
    var root = document.querySelector("#house-root .hv-root");
    if (!root || root.classList.contains("has-card") || root.classList.contains("has-sheet")) return;
    var t = root.querySelector(".hv-eslot.is-sel") || root.querySelector('.hv-cell[data-feed="' + (LD.housePickFeed ? LD.housePickFeed(state, HV.feed) : "power") + '"]') || root.querySelector(".hv-cell");
    if (!t) return;
    t.classList.add("is-pulse");
    var r = t.getBoundingClientRect(), R = root.getBoundingClientRect();
    var tag = document.createElement("span");
    tag.className = "hv-tapme";
    tag.setAttribute("aria-hidden", "true");
    tag.innerHTML = '<i></i>' + (LD.eraShows && LD.eraShows(state) ? "Tap a screen" : "Tap a feed");
    tag.style.left = Math.round(Math.max(R.left + 76, Math.min(R.right - 76, r.left + r.width / 2)) - R.left) + "px";
    tag.style.top = Math.round(r.bottom - R.top + 18) + "px";
    root.appendChild(tag);
  }
  function setPlateOpacities(t) {
    /* t 0 = before, 1 = after. Six plates at one camera distance, crossfaded in order; no blur needed to hide a jump. */
    var frames = document.querySelectorAll("#house-root .hv-plate");
    var n = frames.length;
    if (!n) return;
    var group = document.querySelector("#house-root .hv-plates");
    var i, op;
    if (t <= 0) { for (i = 0; i < n; i++) frames[i].style.opacity = i === 0 ? "1" : "0"; if (group) { group.style.filter = ""; group.style.transform = ""; } return; }
    if (t >= 1) { for (i = 0; i < n; i++) frames[i].style.opacity = i === n - 1 ? "1" : "0"; if (group) { group.style.filter = ""; group.style.transform = ""; } return; }
    /* stops: frame index and the t at which it is fully shown (LD.HOUSE_FRAMES[].at) */
    var stops = LD.HOUSE_FRAMES.map(function (f, ix) { return [ix, f.at]; });
    var a = 0;
    for (var k = 0; k < stops.length - 1; k++) if (t >= stops[k][1]) a = k;
    var lo = stops[a], hi = stops[a + 1];
    var u = Math.max(0, Math.min(1, (t - lo[1]) / (hi[1] - lo[1])));
    u = u * u * (3 - 2 * u);
    for (i = 0; i < n; i++) frames[i].style.opacity = "0";
    if (lo[0] === hi[0]) frames[lo[0]].style.opacity = "1";
    else { frames[lo[0]].style.opacity = String(1 - u); frames[hi[0]].style.opacity = String(u); }
    if (group) { group.style.filter = ""; group.style.transform = ""; }
    setTurnOverlays(t >= 0.7 ? Math.min(1, (t - 0.7) / 0.22) : 0);
  }
  function stopHouseAnim() {
    if (HV.raf) { cancelAnimationFrame(HV.raf); HV.raf = 0; }
    if (HV.vid) { HV.clipGen++; var v = HV.vid; HV.vid = null; try { v.pause(); } catch (e) {} if (v.parentNode) v.parentNode.removeChild(v); }
  }
  function finishHouseTurn() {
    stopHouseAnim();
    HV.turning = false;
    if (HV.dir === "to") {
      HV.facing = true;
      setPlateOpacities(1);
      paintHouse("after");
      if (state && state.house && state.house.era && LD.eraAct) setTimeout(function () { if (HV.facing && !HV.turning) housePulseArm(); }, 400);
    } else {
      HV.facing = false;
      HV.open = false;
      HV.auto = false;
      HV.leaveId = null;
      var root = $("house-root");
      if (root) { root.innerHTML = ""; root.hidden = true; root.classList.remove("is-open"); }
      dropFeedVids();
      attachHousePeek();
      if (seatedNow() && SD.t > 0) seatPull("in");
    }
  }
  function runHouseTurn(dir) {
    HV.dir = dir || "to";
    HV.turning = true;
    HV.open = true;
    stopHouseAnim();
    if (reduced()) { setPlateOpacities(HV.dir === "to" ? 1 : 0); finishHouseTurn(); return; }
    paintHouse(HV.dir === "back" ? "back" : "turning");
    setPlateOpacities(HV.dir === "to" ? 0 : 1);
    if (HV.dir === "to") { var url = turnClipUrl(); if (url && playTurnClip(url)) return; }
    plateTurn();
  }
  function plateTurn() {
    HV.t0 = performance.now();
    var dur = LD.HOUSE_TURN_MS || 1000;
    function step(now) {
      var t = Math.min(1, (now - HV.t0) / dur);
      setPlateOpacities(HV.dir === "to" ? t : 1 - t);
      if (t >= 1) finishHouseTurn();
      else HV.raf = requestAnimationFrame(step);
    }
    HV.raf = requestAnimationFrame(step);
  }
  function openHouse(opts) {
    opts = opts || {};
    if (state && state.ladder) { openLadderHub(opts); return; }
    if (!state || !(LD.isHouse && LD.isHouse(state))) return;
    if (document.body.classList.contains("in-fight") || (typeof doorOpen === "function" && doorOpen())) return;
    if (HV.facing && !HV.turning) { paintHouse("after"); return; }
    if (HV.turning) return;
    preloadHousePlates();
    Array.prototype.forEach.call(document.querySelectorAll(".boss-banner"), function (b) { if (b.parentNode) b.parentNode.removeChild(b); });
    HV.open = true;
    HV.auto = !!opts.auto;
    HV.leaveId = null;
    HV.promiseId = null;
    function go() { paintHouse("before"); setPlateOpacities(0); runHouseTurn("to"); }
    if (seatedNow() && SD.t < 1) { HV.turning = true; HV.dir = "to"; seatSetFan(false); seatPull("out", function () { HV.turning = false; go(); }); return; }
    go();
  }
  function closeHouse() {
    if (LH.open) { closeLadderHub(); return; }
    if (!HV.open && !HV.facing) return;
    if (HV.turning && HV.dir === "back") return;
    if (!HV.facing && !HV.turning) { finishHouseTurn(); return; }
    HV.leaveId = null;
    runHouseTurn("back");
  }
  function skipHouseTurn() {
    if (!HV.turning) return;
    setPlateOpacities(HV.dir === "to" ? 1 : 0);
    finishHouseTurn();
  }
  function refreshHouseChrome() {
    if (HV.facing && !HV.turning) paintHouse("after");
  }
  function maybeAutoHouse() {
    if (!state || !(LD.isHouse && LD.isHouse(state)) || state.ended) return;
    if (state.ladder && (LH.open || LH.map)) return;
    if (HV.facing || HV.turning || HV.open) return;
    if (document.body.classList.contains("in-fight") || (typeof doorOpen === "function" && doorOpen())) return;
    var ov = $("overlay");
    if (ov && ov.classList.contains("on")) return;
    if (!(LD.houseCanAutoTurn && LD.houseCanAutoTurn(state))) return;
    openHouse({ auto: true });
  }
  function attachHousePeek() {
    if (state && LD.isHouse && LD.isHouse(state)) turnClipPreload();
    if (seatedNow()) { var sb = $("house-peek"); if (sb) sb.hidden = !(LD.houseCanPeek && LD.houseCanPeek(state)) || HV.open || HV.facing || HV.turning; return; }
    Array.prototype.forEach.call(document.querySelectorAll("#house-peek"), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    if (!state || !(LD.isHouse && LD.isHouse(state)) || HV.open || HV.facing || HV.turning) return;
    if (!(LD.houseCanPeek && LD.houseCanPeek(state))) return;
    var host = document.querySelector(".dash-meters.office") || document.querySelector(".of-room") || document.querySelector("#screen-desk .desk") || $("screen-desk");
    if (!host) return;
    if (window.getComputedStyle(host).position === "static") host.style.position = "relative";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "house-peek";
    b.id = "house-peek";
    b.setAttribute("aria-label", "Look back at the house");
    b.textContent = "Look back";
    b.addEventListener("click", function (e) { e.stopPropagation(); tick(); openHouse({ peek: true }); });
    host.appendChild(b);
  }
  function applyHouseVerb(res, okMsg) {
    if (!res || !res.ok) { if (res && res.error) flash(res.error); return; }
    state = res.state;
    persistRun();
    HV.leaveId = null;
    HV.promiseId = null;
    refreshHouseChrome();
    if (okMsg) flash(okMsg);
  }
  function selectedPromiseId() {
    var on = document.querySelector("#house-root input[name='hv-prom']:checked");
    return on && on.value ? on.value : null;
  }
  function bindHouseChrome() {
    var skip = $("hv-skip");
    if (skip) skip.addEventListener("click", function () { tick(); skipHouseTurn(); });
    var back = $("hv-back");
    if (back) back.addEventListener("click", function () { tick(); closeHouse(); });
    var endq = $("hv-endq");
    if (endq) endq.addEventListener("click", function () {
      tick();
      stopHouseAnim();
      HV.facing = false; HV.open = false; HV.turning = false; HV.auto = false;
      var hr = $("house-root");
      if (hr) { hr.innerHTML = ""; hr.hidden = true; hr.classList.remove("is-open"); }
      dropFeedVids();
      if (seatedNow() && SD.t > 0) seatPull("in");
      endQuarter();
    });
    var admit = $("hv-admit");
    if (admit) admit.addEventListener("click", function () {
      tick();
      var arr = LD.houseArrival(state);
      if (!arr) return;
      var verb = admit.getAttribute("data-verb");
      var fn = verb === "replace" ? LD.houseReplace : LD.houseAdmit;
      applyHouseVerb(fn(state, { id: arr.id, promiseId: selectedPromiseId() }));
    });
    var pay = $("hv-payoff");
    if (pay) pay.addEventListener("click", function () {
      tick();
      var arr = LD.houseArrival(state);
      if (!arr) return;
      applyHouseVerb(LD.housePayOff(state, { id: arr.id }));
    });
    var away = $("hv-turnaway");
    if (away) away.addEventListener("click", function () {
      tick();
      var arr = LD.houseArrival(state);
      if (!arr) return;
      applyHouseVerb(LD.houseTurnAway(state, { id: arr.id }));
    });
    var keep = $("hv-keep");
    if (keep) keep.addEventListener("click", function () { tick(); applyHouseVerb(LD.houseKeepPromise(state)); });
    var post = $("hv-postpone");
    if (post) post.addEventListener("click", function () { tick(); applyHouseVerb(LD.housePostponePromise(state)); });
    var brk = $("hv-break");
    if (brk) brk.addEventListener("click", function () { tick(); applyHouseVerb(LD.houseBreakPromise(state)); });
    Array.prototype.forEach.call(document.querySelectorAll("#house-root .hv-prom input"), function (inp) {
      inp.addEventListener("change", function () {
        HV.promiseId = selectedPromiseId();
        Array.prototype.forEach.call(document.querySelectorAll("#house-root .hv-prom"), function (lab) {
          lab.classList.toggle("on", !!(lab.querySelector("input") && lab.querySelector("input").checked));
        });
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("#house-root [data-leave]"), function (n) {
      n.addEventListener("click", function (e) {
        e.stopPropagation();
        tick();
        if (state.phase !== "bunker") { flash("Choose a deal first."); return; }
        if (state.bunkerActedThisTurn) { flash("Bunker action already taken this quarter."); return; }
        HV.leaveId = n.getAttribute("data-leave");
        refreshHouseChrome();
      });
    });
    var ok = $("hv-leave-ok");
    if (ok) ok.addEventListener("click", function () {
      tick();
      var id = HV.leaveId;
      applyHouseVerb(LD.houseAskToLeave(state, { id: id }));
    });
    var no = $("hv-leave-no");
    if (no) no.addEventListener("click", function () { tick(); HV.leaveId = null; refreshHouseChrome(); });
    Array.prototype.forEach.call(document.querySelectorAll("#house-root .hv-eslot[data-eslot]"), function (n) {
      n.addEventListener("click", function (e) {
        e.stopPropagation();
        tick();
        HV.eraSlot = n.getAttribute("data-eslot");
        refreshHouseChrome();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("#house-root .hv-era-up[data-eslot]"), function (n) {
      n.addEventListener("click", function (e) {
        e.stopPropagation();
        tick();
        var k = n.getAttribute("data-eslot");
        HV.eraSlot = k;
        var why = n.getAttribute("data-why");
        if (why) { flash(why); return; }
        var r = LD.eraUpgrade(state, k);
        if (r && r.ok) pennyEmit("era-order");
        applyHouseVerb(r);
      });
    });
    var stage = $("hv-stage");
    if (stage) stage.addEventListener("click", function (e) {
      if (HV.turning) { tick(); skipHouseTurn(); }
    });
    if (stage) stage.addEventListener("pointerdown", function () { if (HV.pulse && HV.facing) housePulseDone(); }, true);
    var help = $("hv-help");
    if (help) help.addEventListener("click", function (e) { e.stopPropagation(); tick(); housePulseDone(); if (LD.eraAct) pennyTip("era" + LD.eraAct(state), true); });
    var knock = $("hv-knock");
    if (knock) knock.addEventListener("click", function (e) { e.stopPropagation(); tick(); HV.cardOpen = true; refreshHouseChrome(); });
    var cx = $("hv-card-x");
    if (cx) cx.addEventListener("click", function (e) { e.stopPropagation(); tick(); HV.cardOpen = false; refreshHouseChrome(); });
    var info = $("hv-info");
    if (info) info.addEventListener("click", function (e) { e.stopPropagation(); tick(); HV.info = !HV.info; refreshHouseChrome(); });
    Array.prototype.forEach.call(document.querySelectorAll("#house-root .hv-cell[data-feed]"), function (n) {
      n.addEventListener("click", function () { HV.feed = n.getAttribute("data-feed"); if (n.hasAttribute("data-pick")) { tick(); refreshHouseChrome(); } });
    });
  }
  window.addEventListener("resize", function () { if (HV.open || HV.facing) sizeHouseRig(); });
  LD.houseUi = {
    open: openHouse, close: closeHouse, skip: skipHouseTurn, refresh: refreshHouseChrome,
    facing: function () { return HV.facing; }, turning: function () { return HV.turning; },
    clip: function () {
      var t = state && LD.maraTurn ? LD.maraTurn(state) : null;
      return { key: t ? t.key : null, clip: t ? t.clip : null, type: tcType(), ready: !!turnClipUrl(), playing: !!(HV.vid && HV.vid.classList.contains("is-on")), played: HV.clipPlayed, fell: HV.clipFell };
    },
    seek: function (t) {
      stopHouseAnim();
      HV.open = true; HV.auto = true; HV.leaveId = null;
      t = Number(t);
      if (isNaN(t)) t = 0;
      t = Math.max(0, Math.min(1, t));
      if (t <= 0) { HV.facing = false; HV.turning = false; HV.dir = "to"; paintHouse("before"); setPlateOpacities(0); sizeHouseRig(); return; }
      if (t >= 1) { HV.facing = true; HV.turning = false; HV.dir = "to"; paintHouse("after"); setPlateOpacities(1); sizeHouseRig(); return; }
      HV.facing = false; HV.turning = true; HV.dir = "to";
      paintHouse("turning");
      setPlateOpacities(t);
      sizeHouseRig();
    }
  };


  function bindBunkerView() {
    var x = $("bs-close");
    if (x) x.addEventListener("click", function () { tick(); closeBunker(); });
    Array.prototype.forEach.call(document.querySelectorAll(".bk-view [data-room], .bk-view [data-spot]"), function (n) {
      n.addEventListener("click", function (e) {
        e.stopPropagation();
        tick();
        bk.focus = n.getAttribute("data-room") || n.getAttribute("data-spot");
        refreshBunkerPanel();
        if (n.getAttribute("data-room")) pennyEmit("room");
        if (bk.focus === "private" && !state.converting) pennyTip("private");
      });
    });
    bindBunkerPanel();
  }

  function afterBunker(prev, focus, msg) {
    var ot = !!(state.fy && state.fy.otNow);
    if (ot) { state.fy.otNow = false; msg += " · 🌙 Overtime Crew: order once more"; }
    persistRun();
    bk.justBuilt = focus;
    var ov = $("overlay");
    ov.innerHTML = LD.renderBunkerView(state, bunkerUi({ focus: focus }));
    bindBunkerView();
    var stage = ov.querySelector(".bk-stage");
    if (stage) {
      var t = document.createElement("div");
      t.className = "toast";
      t.textContent = msg;
      stage.appendChild(t);
    }
    renderDeskBehind(prev);
    pennyEmit("built");
    if (ot) { SFX.play("good"); return; }
    setTimeout(function () {
      if ($("overlay").classList.contains("bunker-mode")) closeBunker(function () { animateMeters(prev); var c = $("bunker-card"); if (c) c.classList.add("installed"); if (LD.O4) LD.O4.on("bunker", state); });
    }, 1700);
  }

  function renderDeskBehind(prev) {
    var el = $("screen-desk");
    el.innerHTML = LD.renderDesk(state, uiOpts());
    bindDesk();
    if (LD.O4) LD.O4.mount(state);
  }

  function bindBunkerPanel() {
    Array.prototype.forEach.call(document.querySelectorAll("#bk-panel [data-roster]"), function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation(); tick();
        bk.focus = b.getAttribute("data-roster");
        refreshBunkerPanel();
        pennyEmit("room");
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("#bk-panel [data-up]"), function (b) {
      b.addEventListener("click", function () {
        tick();
        var prev = state;
        var id = b.getAttribute("data-up");
        var res = LD.buyUpgrade(state, id, b.getAttribute("data-q"));
        if (!res.ok) { flash(res.error); return; }
        state = res.state;
        afterBunker(prev, id, res.delayed ? "Paid · arrives Q" + res.due : "Installed ✓");
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("#bk-panel [data-convert]"), function (b) {
      b.addEventListener("click", function () {
        tick();
        var prev = state;
        var sys = b.getAttribute("data-convert") || "";
        var res = LD.beginConversion(state, sys || null, sys ? b.getAttribute("data-q") : null);
        if (!res.ok) { flash(res.error); return; }
        state = res.state;
        bk.mode = "install";
        afterBunker(prev, sys || "private", sys ? "Private supply ✓ room secured" : "Private supply ✓");
      });
    });
    var cs = $("bp-convert-secure");
    if (cs) cs.addEventListener("click", function () {
      tick();
      bk.mode = bk.mode === "convert" ? "install" : "convert";
      refreshBunkerPanel();
    });
    var hire = $("btn-engineer");
    if (hire) hire.addEventListener("click", function () {
      tick();
      var prev = state;
      var res = LD.hireEngineer(state);
      if (!res.ok) { flash(res.error); return; }
      state = res.state;
      afterBunker(prev, "engineer", "Engineer hired ✓");
    });
    var seal = $("btn-seal");
    if (seal) seal.addEventListener("click", function () { tick(); showEvacConfirm(); });
  }

  function showSealed() {
    SFX.play("seal");
    var ov = $("overlay");
    ov.hidden = false;
    ov.className = "overlay on bunker-mode";
    ov.onclick = null;
    ov.innerHTML = LD.renderBunkerView(state, { sealed: true });
    var x = $("bs-close");
    if (x) x.addEventListener("click", function () { tick(); hideOverlay(); showEnd(); });
    setTimeout(function () { if (screen === "desk") { hideOverlay(); showEnd(); } }, 2600);
  }

  /* ---------- Quarter close: the world reacts, one beat at a time, then the report ---------- */
  var closing = false;
  var seq = null;
  /* ---------- Felt events (2026-11-27, sheet 3). One beat at a time on the seated desk: the scene changes,
     the number flies from where it happened to its HUD meter with its cause, and the mark stays (seated.js renders marks from state). ---------- */
  function feltDesk() { return document.querySelector("#screen-desk .desk.sd"); }
  function feltPt(px, py) {
    var d = feltDesk(); if (!d) return [0, 0];
    var q = LD.seatToScreen(LD.seatFrame(window.innerWidth, window.innerHeight), px, py), r = d.getBoundingClientRect();
    return [q[0] - r.left, q[1] - r.top];
  }
  function feltHud(sel) {
    var d = feltDesk(), t = d && d.querySelector(".sd-hud " + sel);
    if (!t) return null;
    var a = t.getBoundingClientRect(), r = d.getBoundingClientRect();
    return { el: t, xy: [a.left + a.width / 2 - r.left, a.top + a.height / 2 - r.top] };
  }
  function feltToken(text, from, sel, cls) {
    var d = feltDesk(); if (!d) return;
    var t = feltHud(sel);
    var k = document.createElement("span");
    k.className = "sd-token " + (cls || "bad");
    k.setAttribute("aria-hidden", "true");
    k.textContent = text;
    k.style.left = Math.round(from[0]) + "px"; k.style.top = Math.round(from[1]) + "px";
    if (t) { k.style.setProperty("--dx", Math.round(t.xy[0] - from[0]) + "px"); k.style.setProperty("--dy", Math.round(t.xy[1] - from[1]) + "px"); }
    d.appendChild(k);
    setTimeout(function () { if (t && t.el) { t.el.classList.remove("felt-hit"); void t.el.offsetWidth; t.el.classList.add("felt-hit"); } }, reduced() ? 300 : 820);
    setTimeout(function () { if (k.parentNode) k.parentNode.removeChild(k); }, reduced() ? 1000 : 1150);
  }
  function feltCap(cause, effect, cls) {
    var d = feltDesk(); if (!d) return;
    var c = d.querySelector(".sd-fcap");
    if (!c) { c = document.createElement("p"); c.className = "sd-fcap"; c.setAttribute("role", "status"); d.appendChild(c); }
    var xy = feltPt(380, 596);
    c.style.left = Math.round(xy[0]) + "px"; c.style.top = Math.round(xy[1]) + "px";
    c.className = "sd-fcap " + (cls || "bad");
    c.innerHTML = "<b>" + LD.escapeHtml(cause) + "</b><i aria-hidden=\"true\">\u2192</i><span>" + LD.escapeHtml(effect) + "</span>";
    c.classList.remove("show"); void c.offsetWidth; c.classList.add("show");
  }
  function feltClear() {
    var d = feltDesk(); if (!d) return;
    Array.prototype.forEach.call(d.querySelectorAll(".sd-token, .sd-fcap"), function (n) { n.parentNode.removeChild(n); });
  }
  function feltPin(rid) { var p = LD.SEAT && LD.SEAT.pins[rid]; return p ? feltPt(p[0], p[1]) : feltPt(380, 680); }
  /* A. riots / protests / revolts: the window, the region, the door */
  function feltRiot(ev) {
    var d = feltDesk(); if (!d) return;
    var big = ev.kind === "riot" || ev.kind === "revolt", name = LD.REGION_NAMES[ev.regionId] || "The street";
    if (big) { var w = d.querySelector(".sd-fwin"); if (w) w.classList.add("on"); }
    var g = d.querySelector('.sd-burn[data-region="' + ev.regionId + '"]');
    if (g) { g.classList.add("on", big ? "is-riot" : "is-protest"); g.classList.remove("flare"); void g.getBoundingClientRect(); g.classList.add("flare"); }
    if (big) setTimeout(function () { knockNow(); }, 380);
    var what = ev.kind === "riot" ? "Riots" : ev.kind === "revolt" ? "Nationalised" : "Protests";
    feltToken("Unrest +" + (ev.unrest | 0), feltPin(ev.regionId), ".m-unrest", "bad");
    feltCap(what + ", " + name, "unrest +" + (ev.unrest | 0), "bad");
  }
  function feltWorld(ev) {
    var name = LD.REGION_NAMES[ev.regionId] || "";
    if (ev.kind === "riot" || ev.kind === "protest" || ev.kind === "revolt") return feltRiot(ev);
    if (ev.kind === "income") { feltToken("+" + LD.formatMoney(ev.cash), feltPin(ev.regionId), ".sd-cash", "cash"); feltCap("Plant pays, " + name, "+" + LD.formatMoney(ev.cash), "cash"); return; }
    if (ev.kind === "strike") { feltToken("Strike", feltPin(ev.regionId), ".sd-cash", "bad"); feltCap("Strike, " + name, "no income", "bad"); return; }
    if (ev.kind === "brine") { feltToken("Collapse +" + (ev.collapse | 0), feltPt(380, 680), ".m-collapse", "bad"); feltCap("Plant brine", "collapse +" + (ev.collapse | 0), "bad"); return; }
    feltCap(ev.text || "The map moves", "", "bad");
  }
  /* C. a delayed effect lands: in 2008 it lands as a newspaper on the table, and the paper stays for the act */
  function feltUnrestOf(f) { var m = /([+\u2212-]\d+) unrest/.exec(f.text || ""); return m ? parseInt(m[1].replace("\u2212", "-"), 10) : 0; }
  function feltFired(f, era) {
    var d = feltDesk(); if (!d) return;
    var u = feltUnrestOf(f), src = f.source || "A filing", from = feltPt(380, 680);
    if (era === 2 && !f.item) {
      var p = d.querySelector(".sd-paper");
      if (p) { p.classList.add("on"); p.classList.remove("drop"); void p.offsetWidth; p.classList.add("drop"); var b = LD.FELT.paper; from = feltPt(b[0] + b[2] / 2, b[1] + b[3] / 2); }
    }
    if (u) feltToken("Unrest " + (u > 0 ? "+" : "\u2212") + Math.abs(u), from, ".m-unrest", u > 0 ? "bad" : "good");
    else if (f.item) feltToken("Arrives", from, ".sd-cash", "good");
    feltCap(src + (f.item ? " arrives" : " lands"), u ? "unrest " + (u > 0 ? "+" : "\u2212") + Math.abs(u) : (/\(([^)]*)\)/.exec(f.text || "") || [0, "on the books"])[1], u > 0 ? "bad" : "good");
  }
  /* B. a public network fails (Now): the view darkens, the jewel cracks, the bunker feed goes to static (house-view.js) */
  var NET_WORD = { water: "Water", power: "Power", air: "Air", food: "Food" };
  function feltNet(id, cause) {
    var d = feltDesk(); if (!d) return;
    d.classList.remove("felt-dark"); void d.offsetWidth; d.classList.add("felt-dark");
    setTimeout(function () { d.classList.remove("felt-dark"); }, reduced() ? 900 : 2200);
    var j = d.querySelector('.sd-hud .sd-net[data-net="' + id + '"]');
    if (j && !j.classList.contains("is-crack")) { j.classList.add("is-crack"); j.insertAdjacentHTML("beforeend", '<svg class="sd-crack" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 1l-2 6 3 3-4 5 2 3-3 5M11 7l-4 1M14 10l4-1M10 15l-4 2"/></svg>'); }
    feltToken(NET_WORD[id] + " \u25bc", feltPt(630, 200), '.sd-net[data-net="' + id + '"]', "bad");
    feltCap(cause, "public " + NET_WORD[id].toLowerCase() + " fails", "bad");
  }
  function feltNetsWorse(prev, next) {
    var out = [];
    if (!prev || !next || !next.grids || !(LD.eraAct && LD.eraAct(next) === 3)) return out;
    ["water", "power", "air", "food"].forEach(function (id) { if ((next.grids[id] | 0) > ((prev.grids || {})[id] | 0)) out.push(id); });
    return out;
  }

  function endQuarter(opts) {
    opts = opts || {};
    if (closing) return;
    if (state.fy && state.fy.fight && !state.ended) { openFight(); return; }
    if (state.fy && state.fy.reward && !state.ended) { openReward(); return; }
    if (state.fy && state.fy.memo && !state.ended) { openMemo(); return; }
    if (state.phase !== "deal" && !opts.confirmed && LD.bossInfo && LD.bossInfo(state, state.turn) && !LD.bossInfo(state, state.turn).fight) { showBossConfirm(); return; }
    if (state.phase !== "deal") SFX.play("endq");
    if (state.phase === "deal") {
      var desk = document.querySelector(".desk");
      var btn = $("btn-endq");
      btn.classList.remove("shake");
      void btn.offsetWidth;
      btn.classList.add("shake");
      Array.prototype.forEach.call(desk.querySelectorAll(".pin"), function (p) { p.classList.add("coach"); });
      return;
    }
    var prev = state;
    var res = LD.closeQuarter(state, { bossChoice: opts.bossChoice });
    if (!res.ok) { flash(res.error); return; }
    var creditNotice = state && state.ladder && state.ladder.credit && state.ladder.credit.notice;
    /* closeQuarter returns a new state; read the notice from the result. */
    creditNotice = (res.state && res.state.ladder && res.state.ladder.credit && res.state.ladder.credit.notice) || creditNotice;
    if (creditNotice && creditNotice.length) {
      res.fired = (res.fired || []).concat(creditNotice.map(function (n) { return { text: n.text, credit: n.kind }; }));
    }
    closing = true;
    state = res.state;
    if (LD.eraAct && LD.eraAct(prev) === 2 && (res.fired || []).some(function (f) { return !f.world && !f.fy && !f.item; })) {
      var lastF = (res.fired || []).filter(function (f) { return !f.world && !f.fy && !f.item; }).pop();
      state.felt = state.felt || {};
      state.felt.paper = { q: prev.turn, src: lastF.source || "", until: 8 };
    }
    pennyEmit("endq");
    if (state.ended) recordEnding();
    else persistRun();
    var meta = loadMeta();
    if (!meta.coachDone) { meta.coachDone = true; saveMeta(meta); }
    var desk = document.querySelector(".desk");
    if (desk) desk.classList.add("closing");
    var fx = $("fx");
    if (!fx && desk) { fx = document.createElement("div"); fx.className = "fx"; fx.id = "fx"; desk.appendChild(fx); }
    var stamp = document.createElement("div");
    stamp.className = "stamp";
    stamp.innerHTML = "Q" + prev.turn + " <span>closed</span>";
    fx.appendChild(stamp);
    var step = reduced() ? 260 : 620;
    seq = { timers: [], done: false };
    function later(fn, ms) { seq.timers.push(setTimeout(fn, ms)); }
    function finish() {
      if (!seq || seq.done) return;
      seq.done = true;
      seq.timers.forEach(clearTimeout);
      var f = $("fx");
      if (f) f.innerHTML = "";
      feltClear();
      closing = false;
      showReport(prev, res);
    }
    later(function () {
      clearSel();
      hidePins = true;
      renderDesk(prev);
      if (LD.O4) LD.O4.on("endq", state);
      var skip = document.createElement("button");
      skip.className = "skip-btn";
      skip.id = "btn-skip-react";
      skip.textContent = "Skip ▸";
      skip.addEventListener("click", function () { tick(); finish(); });
      var board = document.querySelector(isPhone() ? ".desk .board-tilt" : ".desk .board") || document.querySelector(".desk .board") || document.querySelector("#screen-desk .desk.sd");
      if (board) board.appendChild(skip);
      var beats = [];
      var felt = !!feltDesk(), eraP = LD.eraAct ? LD.eraAct(prev) : 1;
      /* 1. Delayed effects land (from the rail). */
      (res.fired || []).forEach(function (f) {
        if (f.world) return;
        if (f.fy) {
          var ft = f.fy === "boss" ? (f.beaten ? "⚑ " + (LD.BOSSES[f.boss] || {}).name + " beaten!" : "⚑ " + (LD.BOSSES[f.boss] || {}).name + ": missed") : f.text.replace(/\.$/, "");
          if (felt && f.fy !== "boss") {
            beats.push(function () {
              var mc = /([+\u2212-])\s?\$?(\d+)M/.exec(f.text || ""), mu = /unrest\s?([+\u2212-]\d+)|([+\u2212-]\d+) unrest/i.exec(f.text || "");
              var parts = ft.split(/:\s*/), cause = parts[0], eff = parts.slice(1).join(": ") || "";
              if (mu) { var uv = parseInt((mu[1] || mu[2]).replace("\u2212", "-"), 10); feltToken("Unrest " + (uv > 0 ? "+" : "\u2212") + Math.abs(uv), feltPt(380, 680), ".m-unrest", uv > 0 ? "bad" : "good"); }
              else if (mc) feltToken((mc[1] === "+" ? "+" : "\u2212") + "$" + mc[2] + "M", feltPt(380, 680), ".sd-cash", mc[1] === "+" ? "cash" : "bad");
              feltCap(cause, eff || "on the books", f.fy === "liability" ? "bad" : (mc && mc[1] !== "+") ? "bad" : "cash");
            });
            return;
          }
          beats.push(function (dy) { floatCenter(ft, f.fy === "boss" ? (f.beaten ? "good big boss" : "bad big boss") : f.fy === "liability" ? "bad" : "cash", 0, dy); });
          return;
        }
        if (felt) { beats.push(function () { feltFired(f, eraP); }); return; }
        var short = (f.source || "Delayed effect") + (f.item ? " arrives" : " lands");
        var m = /\(([^)]*)\)/.exec(f.text || "");
        beats.push(function (dy) { floatCenter(short + (m ? " · " + m[1] : ""), f.item ? "good" : "bad", 0, dy); });
      });
      /* 2. Regions react, one at a time, never overlapping. */
      (res.world || []).forEach(function (ev) {
        var label = ev.kind === "income" ? "+" + LD.formatMoney(ev.cash) : ev.kind === "strike" ? "Strike!" : ev.kind === "riot" ? "Riots +" + ev.unrest :
          ev.kind === "protest" ? "Protest +" + ev.unrest : ev.kind === "revolt" ? "Nationalised! Unrest +" + ev.unrest : ev.kind === "spread" ? "Crisis spreads" : ev.text;
        var cls = ev.kind === "income" ? "cash" : "bad";
        if (felt) { beats.push(function () { feltWorld(ev); }); return; }
        if (ev.regionId) beats.push(function () { floatAt(ev.regionId, label, cls); popRegion(ev.regionId, "ev-" + ev.kind, 0); });
        else beats.push(function (dy) { floatCenter(label, "bad", 0, dy); });
      });
      /* 3. Collapse drifts: the world visibly worsens. */
      feltNetsWorse(prev, state).forEach(function (id) { if (felt) beats.push(function () { feltNet(id, "The networks strain"); }); });
      if (res.tick) beats.push(felt ? function () { feltToken("Collapse +" + res.tick, feltPt(380, 680), ".m-collapse", "bad"); feltCap("The world drifts", "collapse +" + res.tick, "bad"); } :
        function (dy) { floatCenter("Collapse +" + res.tick, "bad", 0, dy); var sl = document.querySelector(".desk .board-slab"); if (sl) sl.classList.add("worsen"); });
      var stepB = felt ? (reduced() ? 700 : 1250) : step;
      beats.forEach(function (b, i) { later(function () { b((i % 3) * 38); }, 150 + i * stepB); });
      later(finish, Math.max(1100, 150 + beats.length * stepB + (felt ? 500 : 700)));
    }, reduced() ? 300 : 850);
  }

  function dismissHouseNow() {
    if (!(HV.open || HV.facing || HV.turning)) return;
    stopHouseAnim();
    HV.facing = false; HV.open = false; HV.turning = false; HV.auto = false;
    HV.leaveId = null;
    var hr = $("house-root");
    if (hr) { hr.innerHTML = ""; hr.hidden = true; hr.classList.remove("is-open"); }
    attachHousePeek();
    if (seatedNow() && SD.t > 0) seatPull("in");
  }
  function popToast(msg, cls) {
    if (!msg) return;
    var host = document.querySelector("#overlay.on") || document.body;
    var t = document.createElement("div");
    t.className = "toast" + (cls ? " " + cls : "");
    t.setAttribute("role", "status");
    t.textContent = msg;
    host.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2400);
  }
  function showReport(prev, res) {
    dismissHouseNow();
    var skip = document.getElementById("btn-skip-react");
    if (skip && skip.parentNode) skip.parentNode.removeChild(skip);
    var body = LD.renderReport(prev, state, res.fired, res.tick);
    showOverlay("", body, "", function () {
      $("overlay").classList.add("paper-mode");
      if (document.querySelector("#screen-desk .desk.sd")) $("overlay").classList.add("sd-ov");
      var notes = (res && res.fired || []).filter(function (f) { return f.credit; });
      if (notes.length) popToast(notes[0].text, "toast-loan" + (notes[0].credit === "repossessed" ? " toast-bad" : ""));
      function finish() {
        hideOverlay();
        hidePins = false;
        if (state.ended) showEnd();
        else { renderDesk(); pennyEmit("report-closed"); fyAfterOpen(); }
      }
      $("ov-ok").addEventListener("click", function () {
        tick();
        if (reduced()) { finish(); return; }
        var memo = document.querySelector("#overlay .rep-memo");
        if (memo) memo.classList.add("tearing");
        $("ov-ok").classList.add("tearing");
        setTimeout(finish, 520);
      });
      $("ov-ok").focus();
    });
    $("overlay").classList.add("report-mode");
    armPhoneRing(false);
    var ph = document.getElementById("btn-phone");
    if (ph) {
      ph.classList.remove("ringing");
      ph.classList.add("quiet");
      var tag = ph.querySelector(".sd-incoming");
      if (tag) tag.parentNode.removeChild(tag);
    }
    pennyEmit("report");
  }


  /* ---------- Fiscal Year: draft, Portfolio, bosses ---------- */
  var dr = { sel: null, replacing: false };
  function showFy(body, actions, bind, narrow) {
    showOverlay("", body, actions || "", bind);
    var ov = $("overlay");
    ov.classList.add("fy-mode");
    if (narrow) ov.classList.add("fy-narrow");
  }
  function fyAfterOpen() {
    if (pkDefer(fyAfterOpen)) return;
    if (!state || state.ended || !state.fy) return;
    if (LD.upgradeFY) { LD.upgradeFY(state); persistRun(); }
    codexMark(state.fy.hand.map(function (h) { return h.id; }).concat((state.fy.drawer || []).map(function (d) { return d.id; })), true);
    if (state.fy.fight) { startFight(); return; }
    if (state.fy.reward) { openReward(); return; }
    if (state.fy.memo) { armPhoneRing(); return; }
    if (state.fy.actIntro) { showActIntro(); return; }
    if (LD.bossInfo(state, state.turn) && state.fy.bannerQ !== state.turn) { state.fy.bannerQ = state.turn; persistRun(); bossBanner(LD.bossInfo(state, state.turn)); }
    maybeAutoHouse();
  }
  function fyNext(ms) { setTimeout(function () { if (screen === "desk" && state && !state.ended && !$("overlay").classList.contains("on") && !doorOpen()) fyAfterOpen(); }, ms || 700); }
  function bossBanner(info) {
    var desk = document.querySelector(".desk");
    if (!desk) return;
    var b = document.createElement("div");
    b.className = "boss-banner b-" + info.id;
    b.setAttribute("role", "status");
    b.innerHTML = '<div class="bb-in"><span class="bb-ico" aria-hidden="true">' + LD.iconArt(info, "boss") + '</span><div><small>Boss quarter · Q' + info.q + (info.fight ? (info.afterJob ? " · after this quarter's job" : " · knocks when you sign") : "") + "</small><b>" + LD.escapeHtml(info.name) + "</b><em>" + LD.escapeHtml(info.demand) + "</em></div></div>";
    document.body.appendChild(b);
    SFX.play("boss");
    var sl = document.querySelector(".desk .board-slab"); if (sl) { sl.classList.remove("boss-shake"); void sl.offsetWidth; sl.classList.add("boss-shake"); }
    b.addEventListener("click", function () { if (b.parentNode) b.parentNode.removeChild(b); });
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, reduced() ? 2600 : 3200);
  }
  var pickup = { raf: 0, skip: null, papers: null, hold: false, stage: null, putting: false, watch: 0, under: null, fly: null };
  function clearPickupLayer() {
    if (pickup.raf) { cancelAnimationFrame(pickup.raf); pickup.raf = 0; }
    if (pickup.skip) { document.removeEventListener("pointerdown", pickup.skip, true); pickup.skip = null; }
    if (pickup.watch) { clearInterval(pickup.watch); pickup.watch = 0; }
    var st = pickup.stage; pickup.stage = null; pickup.putting = false;
    if (st) st.destroy();
    document.body.classList.remove("hand-away");
    if (pickup.fly && pickup.fly.parentNode) pickup.fly.parentNode.removeChild(pickup.fly);
    pickup.fly = null;
    if (pickup.under && pickup.under.parentNode) pickup.under.parentNode.removeChild(pickup.under);
    pickup.under = null;
    SD.picking = false;
  }
  function phoneFit(ph, nat) {
    var r = ph.getBoundingClientRect();
    var img = ph.querySelector(".sd-rot-on") || ph.querySelector("img");
    var nw = (img && img.naturalWidth) || (nat ? nat[0] : 449), nh = (img && img.naturalHeight) || (nat ? nat[1] : 419);
    var s = Math.min(r.width / nw, r.height / nh);
    var dw = nw * s, dh = nh * s;
    var ox = r.left + (r.width - dw) / 2, oy = r.top + (r.height - dh) / 2;
    return { r: r, s: s, ox: ox, oy: oy, dw: dw, dh: dh };
  }
  /* The pick-up is your own right hand: the desk's hands-rest sprite is cut in two at the gap between the hands (two clip-path
     copies of the same painting, nothing repainted). The right half lifts off the desk and slides up and right to the handset,
     the exec's phone-hand sprite (sd-phone-hand, gripping the handset) crossfades in on the cradle, the base swaps to the empty
     cradle and the handset lifts toward the ear. Putting it down plays the same timeline backwards. Transform and opacity only.
     A coiled link runs from the cradle's cord socket to the tip of the phone-hand sprite's own coil on every frame.
     Sprite geometry: sd-phone-hand 512x557, handset centre (0.40,0.455), coil tip (0.68,0.995). */
  var HAND = { cx: 0.40, cy: 0.455, tipx: 0.68, tipy: 0.995, tilt: -18 };
  var SOCKET = { x: 56, y: 352 };   /* in desk-phone-off.webp / desk-phone.webp pixels (449x419) */
  /* the right hand + cuff + sleeve down to the armrest, in hands-rest sprite px (614x372); everything outside stays on the desk */
  var RHAND = [[335, 0], [614, 0], [614, 236], [522, 240], [503, 252], [497, 290], [502, 302], [450, 298], [445, 262], [434, 236], [426, 214], [426, 178], [380, 140], [335, 92]];
  var RHAND_OWN = {   /* Reid's and Imani's own 1978 hands (670x377), cut the same way: hand, forearm, cuff and sleeve down to the armrest */
    reid: { w: 670, h: 377, pivot: [450, 70], pts: [[372, 0], [670, 0], [670, 250], [585, 252], [566, 264], [566, 290], [506, 290], [498, 240], [494, 195], [470, 160], [430, 125], [374, 95]] },
    julian: { w: 670, h: 377, pivot: [450, 70], pts: [[372, 0], [670, 0], [670, 250], [585, 252], [566, 264], [566, 290], [506, 290], [498, 240], [494, 195], [470, 160], [430, 125], [374, 95]] },
    soren: { w: 670, h: 377, pivot: [450, 70], pts: [[372, 0], [670, 0], [670, 250], [585, 252], [566, 264], [566, 290], [506, 290], [498, 240], [494, 195], [470, 160], [430, 125], [374, 95]] },
    cassius: { w: 670, h: 377, pivot: [450, 70], pts: [[372, 0], [670, 0], [670, 250], [585, 252], [566, 264], [566, 290], [506, 290], [498, 240], [494, 195], [470, 160], [430, 125], [374, 95]] },
    imani: { w: 670, h: 377, pivot: [455, 80], pts: [[385, 0], [670, 0], [670, 252], [575, 256], [558, 270], [556, 292], [497, 292], [489, 240], [480, 200], [440, 150], [384, 95]] }
  };
  /* 2008 / Now desks: Mara's, Reid's and Imani's own 650x366 hands-rest sprites, cut the same way (hand, forearm, cuff and sleeve down
     to the armrest; the left edge hugs the sleeve and stays clear of the jacket) */
  var RHAND_650 = { w: 650, h: 366, pivot: [465, 80], pts: [[335, 0], [650, 0], [650, 243], [562, 243], [548, 262], [542, 304], [497, 304], [470, 265], [462, 225], [455, 200], [440, 175], [410, 150], [335, 108]] };
  function handSplit(o, id) {
    var src = o.getAttribute("src") || "", m = src.match(/desk\/(reid|imani|julian|soren|cassius)\/1978-hands-rest/);
    if (/desk\/(?:(?:reid|imani|julian|soren|cassius)\/)?(?:2008|now)-hands-rest/.test(src)) return RHAND_650;
    if (m && RHAND_OWN[m[1]]) return RHAND_OWN[m[1]];
    if (/sd-hands-rest/.test(src)) return { w: 614, h: 372, pivot: [420, 82], pts: RHAND };   /* Mara and the exec/<id> sets share one layout */
    return null;                                                                              /* no known layout: no split, the hand just comes in */
  }
  function polyPct(pts, w, h) { return pts.map(function (p) { return (p[0] / w * 100).toFixed(2) + "% " + (p[1] / h * 100).toFixed(2) + "%"; }).join(", "); }
  /* soft masks for the two desk-hand clones: same cut as the polygon, but the shared sleeve seam is feathered
     (~6px inward) so it isn't a hard edge. A + B = 1, so at rest the pair still matches the original painting. */
  var SEAM_CACHE = {};
  function seamMasks(HS) {
    var key = HS.w + "x" + HS.h + ":" + HS.pts.map(function (p) { return p.join(","); }).join("|");
    if (SEAM_CACHE[key]) return SEAM_CACHE[key];
    var w = HS.w, h = HS.h;
    function canv() { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function drawPoly(g) {
      g.beginPath();
      HS.pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      g.closePath();
    }
    var hard = canv(), hg = hard.getContext("2d");
    hg.fillStyle = "#fff"; drawPoly(hg); hg.fill();
    var blur = canv(), bg = blur.getContext("2d");
    bg.filter = "blur(6px)"; bg.drawImage(hard, 0, 0);
    var Bc = canv(), Bq = Bc.getContext("2d");
    Bq.drawImage(blur, 0, 0);
    Bq.globalCompositeOperation = "destination-in";
    Bq.drawImage(hard, 0, 0);
    var Ac = canv(), Aq = Ac.getContext("2d");
    Aq.fillStyle = "#fff"; Aq.fillRect(0, 0, w, h);
    Aq.globalCompositeOperation = "destination-out";
    Aq.drawImage(Bc, 0, 0);
    var out = { A: Ac.toDataURL(), B: Bc.toDataURL() };
    SEAM_CACHE[key] = out;
    return out;
  }
  function applyMask(n, url) {
    n.style.webkitMaskImage = "url(" + url + ")";
    n.style.maskImage = "url(" + url + ")";
    n.style.webkitMaskSize = "100% 100%";
    n.style.maskSize = "100% 100%";
    n.style.webkitMaskRepeat = "no-repeat";
    n.style.maskRepeat = "no-repeat";
  }
  /* Coiled cord drawn as a trochoid along a slack cubic from the base's cord socket to the hand sprite's coil tip. Rebuilt every
     frame so the far end always sits on the sprite and the near end always sits in the socket. Loose, tall loops (like the sprite's). */
  function cordD(S, E, up, ct) {
    var dx = E.x - S.x, dy = E.y - S.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
    var k = L * 0.5, m = Math.max(ct * 3.5, L * 0.38);
    var pxn = dy / L, pyn = -dx / L, bow = L * 0.16;   /* bow to the left so the cord hangs with slack instead of running straight */
    var c1 = { x: S.x - k * 0.5 + pxn * bow, y: S.y + k * 0.5 + pyn * bow }, c2 = { x: E.x + up.x * m + pxn * bow * 0.6, y: E.y + up.y * m + pyn * bow * 0.6 };
    var P = ct * 0.56, A = ct * 0.3, n = Math.max(24, Math.min(640, Math.round(L * 1.5 / (P / 6)))), pts = [], prev = null, s = 0, i;
    for (i = 0; i <= n; i++) {
      var u = i / n, v = 1 - u;
      var x = v * v * v * S.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * E.x;
      var y = v * v * v * S.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * E.y;
      var tx = 3 * v * v * (c1.x - S.x) + 6 * v * u * (c2.x - c1.x) + 3 * u * u * (E.x - c2.x);
      var ty = 3 * v * v * (c1.y - S.y) + 6 * v * u * (c2.y - c1.y) + 3 * u * u * (E.y - c2.y);
      var tl = Math.sqrt(tx * tx + ty * ty) || 1; tx /= tl; ty /= tl;
      if (prev) s += Math.sqrt((x - prev.x) * (x - prev.x) + (y - prev.y) * (y - prev.y));
      prev = { x: x, y: y };
      var ph = 2 * Math.PI * s / P, w = Math.min(1, i / 3, (n - i) / 3);
      pts.push((x + (-ty * Math.sin(ph) + tx * Math.cos(ph) * 1.5) * A * w).toFixed(1) + " " + (y + (tx * Math.sin(ph) + ty * Math.cos(ph) * 1.5) * A * w).toFixed(1));
    }
    return "M" + pts.join(" L");
  }
  function cordSvg(cls, beige) {
    return '<svg class="sd-link ' + cls + '" width="1" height="1" aria-hidden="true"><path class="cd-a" fill="none" stroke="' + (beige ? "#7d705a" : "#17120e") + '" stroke-linecap="round" stroke-linejoin="round"></path>' +
      '<path class="cd-b" fill="none" stroke="' + (beige ? "#cbbfa6" : "#4d4136") + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (beige ? "1" : "0.7") + '"></path></svg>';
  }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function ease(x) { return 1 - Math.pow(1 - x, 3); }
  /* One stage drives both directions: apply(t) with t 0 = hand on the desk, 1 = handset up at the ear. */
  function makeStage(ph) {
    /* era desks (2008 office phone, Now smartphone) bring their own geometry; E null = the 1978 rotary, unchanged */
    var E = state && LD.seatPhoneEra ? LD.seatPhoneEra(state) : null, HD = E ? E.hand : HAND, hasCord = !E || E.hand.cord;
    var fit = phoneFit(ph, E && E.nat), vw = window.innerWidth, vh = window.innerHeight;
    var st = { split: false, swapped: false, props: false, A: null, B: null, bd: null };
    var hcx = fit.ox + (E ? E.handset[0] : 10 + 218) * fit.s, hcy = fit.oy + (E ? E.handset[1] : 3 + 84) * fit.s;
    var Wd = E ? Math.max(110, E.hand.wp * E.hand.land * fit.s) : Math.max(150, 540 * fit.s), Hd = E ? Wd / E.hand.ratio : Wd * 557 / 512;
    var sock = !hasCord ? null : E ? { x: fit.ox + E.socket[0] * fit.s, y: fit.oy + E.socket[1] * fit.s } : { x: fit.ox + SOCKET.x * fit.s, y: fit.oy + SOCKET.y * fit.s };
    var mouth = !hasCord ? null : E ? { x: fit.ox + E.mouth[0] * fit.s, y: fit.oy + E.mouth[1] * fit.s } : { x: fit.ox + 372 * fit.s, y: fit.oy + 96 * fit.s };   /* the on-cradle handset's mouthpiece */
    var ct = E ? Math.max(4.5, 0.046 * Wd * 1.15) : Math.max(6, 0.046 * Wd);   /* cord thickness on screen: the sprite coil's */
    var sc1 = E ? E.hand.sc1 : 1.22, dyEnd = -Math.min(vh * 0.30, 250), dxEnd = -Math.min(Wd * 0.12, 40);
    var rot0 = E ? E.hand.tilt : HAND.tilt, rot1 = E ? E.hand.rot1 : HAND.tilt + 24, bsc = E ? E.hand.bsc : 0.92;
    var leftEdge0 = hcx - HD.cx * Wd * sc1;
    if (leftEdge0 + dxEnd < 10) dxEnd = 10 - leftEdge0;
    var sx0 = Wd * 0.55, sy0 = Hd * 0.75;
    var ps = LD.seatPhoneHand ? LD.seatPhoneHand(state) : { src: "assets/house/1978/sd-phone-hand-mara.webp", fallback: "assets/house/1978/sd-phone-hand-mara.webp" };

    var fly = document.createElement("div");
    fly.id = "sd-pickup"; fly.className = "sd-pickup"; fly.setAttribute("aria-hidden", "true");
    fly.innerHTML = (hasCord ? cordSvg("cd-over", !!E) : "") + '<img class="sd-hand" alt="" draggable="false">';
    document.body.appendChild(fly);
    pickup.fly = fly;
    var hand = fly.querySelector(".sd-hand");
    hand.onerror = function () { hand.onerror = null; hand.src = ps.fallback; };
    hand.src = ps.src;
    var over = fly.querySelector(".cd-over"), under = null;
    function mkUnder() {
      if (!hasCord) return;
      if (under && under.parentNode) under.parentNode.removeChild(under);
      ph.insertAdjacentHTML("afterbegin", cordSvg("cd-under", !!E));
      under = ph.querySelector(".cd-under"); pickup.under = under;
      [over, under].forEach(function (sv) {
        [sv.querySelector(".cd-a"), sv.querySelector(".cd-b")].forEach(function (pa, j) { pa.setAttribute("stroke-width", (E ? (j ? ct * 0.3 : ct * 0.62) : (j ? ct * 0.12 : ct * 0.46)).toFixed(1)); });
      });
    }
    mkUnder();
    hand.style.width = Wd + "px"; hand.style.height = Hd + "px";
    hand.style.left = (hcx - HD.cx * Wd) + "px"; hand.style.top = (hcy - HD.cy * Hd) + "px";
    hand.style.transformOrigin = (HD.cx * 100) + "% " + (HD.cy * 100) + "%";

    /* the two clip-path copies of the desk's hands-rest sprite, placed in the desk rig so they stack exactly like the original */
    var bdx = 0, bdy = 0;
    function attach() {
      [st.A, st.B].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
      st.A = st.B = null; st.split = false;
      var desk = document.querySelector("#screen-desk .desk.sd"), o = desk && desk.querySelector(".sd-rig > .sd-hands-rest");
      var HS = o && handSplit(o);
      if (!o || !HS) { document.body.classList.remove("hand-away"); return; }
      st.props = desk.classList.contains("has-props") || desk.classList.contains("is-fan");
      var A = o.cloneNode(false), B = o.cloneNode(false), masks = seamMasks(HS);
      [A, B].forEach(function (n) { n.className = "sd-hpk"; n.removeAttribute("id"); n.style.transform = ""; });
      applyMask(A, masks.A); applyMask(B, masks.B);
      B.style.transformOrigin = (HS.pivot[0] / HS.w * 100) + "% " + (HS.pivot[1] / HS.h * 100) + "%";
      o.parentNode.insertBefore(A, o.nextSibling); o.parentNode.insertBefore(B, A.nextSibling);
      st.A = A; st.B = B; st.split = true;
      var rig = o.parentNode, rr = rig.getBoundingClientRect(), k = rr.width / 720;
      var bl = parseFloat(o.style.left) || 0, bt = parseFloat(o.style.top) || 0, bw = parseFloat(o.style.width) || HS.w;
      var px = rr.left + (bl + HS.pivot[0] * bw / HS.w) * k, py = rr.top + (bt + HS.pivot[1] * bw / HS.w) * k;
      bdx = (hcx - 0.02 * Wd - px) / k; bdy = (hcy - 0.04 * Hd - py) / k;
      st.k = k;
      document.body.classList.add("hand-away");
    }
    attach();
    st.attach = function () { ph = document.getElementById("btn-phone") || ph; mkUnder(); attach(); };

    st.apply = function (t) {
      t = clamp01(t);
      var en = ease(clamp01(t / 0.36)), lf = ease(clamp01((t - 0.36) / 0.64));
      var tx, ty, ho;
      /* the exec's hand goes fully opaque ON TOP of the desk copy first, then the desk copy fades out underneath it (no see-through ghost) */
      if (st.split) { tx = lf * dxEnd; ty = lf * dyEnd; ho = clamp01((t - 0.15) / 0.10); }
      else { tx = (1 - en) * sx0 + lf * dxEnd; ty = (1 - en) * sy0 + lf * dyEnd; ho = Math.min(1, en * 2); }
      var rot = rot0 + lf * (rot1 - rot0), sc = 1 + (sc1 - 1) * lf, a = rot * Math.PI / 180;
      hand.style.opacity = ho.toFixed(3);
      hand.style.transform = "translate(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px) rotate(" + rot.toFixed(2) + "deg) scale(" + sc.toFixed(3) + ")";
      var cl = st.props ? clamp01(t / 0.1) : 1, bt = ease(clamp01(t / 0.26)), bo = cl * (1 - clamp01((t - 0.24) / 0.12));
      if (st.split) {
        st.A.style.opacity = cl.toFixed(3);
        st.B.style.opacity = bo.toFixed(3);
        st.B.style.transform = "translate(" + (bt * bdx).toFixed(1) + "px," + (bt * bdy).toFixed(1) + "px) rotate(" + (bt * 6).toFixed(1) + "deg) scale(" + (1 - (1 - bsc) * bt).toFixed(3) + ")";
      }
      var sw = t >= 0.34;
      st.t = t;
      if (E) {   /* the desk object under the hand: its handset (or the whole phone) drops out once the hand holds it */
        var oi = ph.querySelector(".sd-rot-on"); if (oi) oi.style.opacity = (1 - clamp01((t - 0.25) / 0.08)).toFixed(3);
      }
      if (sw !== st.swapped) { st.swapped = sw; if (st.onSwap) st.onSwap(sw); }
      if (!hasCord) return;
      var rx = (HD.tipx - HD.cx) * Wd * sc, ry = (HD.tipy - HD.cy) * Hd * sc;
      var tip = { x: hcx + tx + rx * Math.cos(a) - ry * Math.sin(a), y: hcy + ty + rx * Math.sin(a) + ry * Math.cos(a) };
      var ux = 0.5, uy = -1, ul = Math.sqrt(ux * ux + uy * uy);
      var up = { x: (ux * Math.cos(a) - uy * Math.sin(a)) / ul, y: (ux * Math.sin(a) + uy * Math.cos(a)) / ul };
      var E2 = sw ? tip : { x: mouth.x + (tip.x - mouth.x) * en, y: mouth.y + (tip.y - mouth.y) * en };
      var d = cordD(sock, E2, up, ct);
      window.__pickupDbg = { sock: sock, E: E2, tip: tip, vis: sw ? "over" : "under", t: t };
      [over, under].forEach(function (sv) { sv.querySelector(".cd-a").setAttribute("d", d); sv.querySelector(".cd-b").setAttribute("d", d); if (E) sv.style.opacity = ho.toFixed(3); });
      over.style.display = sw ? "" : "none";
      under.style.display = sw ? "none" : "";
      var r = ph.getBoundingClientRect();
      under.style.left = "0px"; under.style.top = "0px";
      under.style.transform = "translate(" + (-r.left).toFixed(1) + "px," + (-r.top).toFixed(1) + "px)";
    };
    st.destroy = function () {
      [st.A, st.B].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
      st.A = st.B = null;
      if (fly.parentNode) fly.parentNode.removeChild(fly);
      if (under && under.parentNode) under.parentNode.removeChild(under);
      if (E) { var oi = document.getElementById("btn-phone"); oi = oi && oi.querySelector(".sd-rot-on"); if (oi) oi.style.opacity = ""; }
    };
    return st;
  }
  function playPhonePickup(done) {
    clearPickupLayer();
    armPhoneRing(false);
    SD.offhook = true;
    SD.picking = true;
    var ph = document.getElementById("btn-phone");
    if (ph) { ph.classList.remove("ringing"); ph.classList.add("picking-up"); }
    var skipAll = reduced() || !ph || !seatedNow();
    function hang(on) { SD.offhook = on; if (ph) ph.classList.toggle("offhook", on); }
    if (skipAll) { SD.picking = false; hang(true); if (done) done(true); return; }
    var st = makeStage(ph);
    st.onSwap = hang;
    pickup.stage = st;
    st.apply(0);
    var finished = false, called = false;
    function call(skipped) { if (called) return; called = true; if (done) done(!!skipped); }
    function finish(skipped) {
      if (finished) return;
      finished = true;
      st.apply(1);
      if (pickup.skip) { document.removeEventListener("pointerdown", pickup.skip, true); pickup.skip = null; }
      if (pickup.raf) { cancelAnimationFrame(pickup.raf); pickup.raf = 0; }
      SD.picking = false;
      call(!!skipped);
      /* the call paper is up: the hand and its cord fade away rather than hang behind the overlay (they come back for the put-down) */
      if (pickup.fly) pickup.fly.classList.add("is-away");
      /* the stage stays up for the whole call (the hand holds the handset at the ear); closing the call plays it backwards */
      if (!pickup.watch) pickup.watch = setInterval(function () {
        var ov = $("overlay");
        var cs = pickup.stage;
        /* the desk re-rendered under the call: re-cut its hands so the right one stays away and the left one stays put */
        if (cs && !pickup.putting && cs.split && !(cs.A && cs.A.isConnected)) { cs.attach(); cs.apply(cs.t); }
        if (pickup.stage && !pickup.putting && !(ov && ov.classList.contains("memo-mode") && !ov.hidden)) playPhonePutdown();
      }, 300);
    }
    pickup.skip = function (e) { if (finished) return; e.preventDefault(); e.stopPropagation(); finish(true); };
    document.addEventListener("pointerdown", pickup.skip, true);
    window.__pickupApply = st.apply;
    window.__pickupFinish = finish;
    if (window.__LD_PICKUP_HOLD) { pickup.hold = true; return; }
    pickup.hold = false;
    var t0 = performance.now(), dur = 600;
    function step(now) {
      var x = Math.min(1, (now - t0) / dur);
      st.apply(x);
      if (x >= 0.7) call(false);
      if (x >= 1) finish(false); else pickup.raf = requestAnimationFrame(step);
    }
    pickup.raf = requestAnimationFrame(step);
  }
  /* closing the call: the handset goes back down, the right hand returns to the desk (the same stage, backwards) */
  function playPhonePutdown() {
    var st = pickup.stage, ph = document.getElementById("btn-phone");
    if (!st || pickup.putting) return;
    pickup.putting = true; SD.picking = true;
    if (pickup.raf) { cancelAnimationFrame(pickup.raf); pickup.raf = 0; }
    if (pickup.skip) { document.removeEventListener("pointerdown", pickup.skip, true); pickup.skip = null; }
    function hang(on) { SD.offhook = on; var p = document.getElementById("btn-phone"); if (p) p.classList.toggle("offhook", on); }
    function end() {
      if (pickup.stage !== st) return;
      if (pickup.raf) { cancelAnimationFrame(pickup.raf); pickup.raf = 0; }
      if (pickup.skip) { document.removeEventListener("pointerdown", pickup.skip, true); pickup.skip = null; }
      hang(false);
      clearPickupLayer();
      var p = document.getElementById("btn-phone"); if (p) p.classList.remove("picking-up");
    }
    if (!ph || reduced() || !seatedNow()) { end(); return; }
    st.onSwap = hang;
    if (pickup.fly) pickup.fly.classList.remove("is-away");
    st.attach();           /* the desk was re-rendered after the choice: re-cut its hands */
    st.swapped = true;
    hang(true);
    st.apply(1);
    window.__pickupApply = st.apply; window.__pickupEnd = end;
    pickup.skip = function (e) { e.preventDefault(); e.stopPropagation(); end(); };
    document.addEventListener("pointerdown", pickup.skip, true);
    if (window.__LD_PICKUP_HOLD) return;
    var t0 = performance.now(), dur = 460;
    function step(now) {
      var x = Math.min(1, (now - t0) / dur);
      st.apply(1 - x);
      if (x >= 1) end(); else pickup.raf = requestAnimationFrame(step);
    }
    pickup.raf = requestAnimationFrame(step);
  }

  function bindMemoChoices() {
    ["a", "b", "c"].forEach(function (k) {
      var btn = $("fy-m-" + k);
      if (btn) btn.addEventListener("click", function () {
        tick();
        var prev = state;
        var res = LD.fyMemo(state, k);
        if (!res.ok) { flash(res.error); return; }
        state = res.state; persistRun(); hideOverlay(); renderDesk(prev);
        playPhonePutdown();
        floatCenter(res.memo.icon + " " + res.text, "good big");
        fyNext(900);
      });
    });
  }
  function openMemo() {
    if (SD.picking || pickup.stage) return;
    if ($("overlay") && $("overlay").classList.contains("on")) return;
    playPhonePickup(function (skipped) {
      showFy(LD.renderMemo(state), "", function () {
        var ov = $("overlay");
        ov.classList.add("paper-mode");
        var ph = document.getElementById("btn-phone"); if (ph) ph.classList.add("offhook");
        armPhoneRing(false);
        if (!reduced() && !skipped) {
          ov.classList.add("pickup-in");
          if (pickup.papers) document.removeEventListener("pointerdown", pickup.papers, true);
          pickup.papers = function (e) {
            if (!ov.classList.contains("pickup-in")) return;
            ov.classList.remove("pickup-in");
            ov.classList.add("pickup-done");
            e.preventDefault();
            e.stopPropagation();
            document.removeEventListener("pointerdown", pickup.papers, true);
            pickup.papers = null;
          };
          document.addEventListener("pointerdown", pickup.papers, true);
          setTimeout(function () {
            if (pickup.papers) { document.removeEventListener("pointerdown", pickup.papers, true); pickup.papers = null; }
            ov.classList.remove("pickup-in");
            ov.classList.add("pickup-done");
          }, 520);
        } else {
          ov.classList.add("pickup-done");
        }
        bindMemoChoices();
      }, true);
      $("overlay").classList.add("memo-mode");
      SFX.play("flip");
    });
  }
  function paintDraft() {
    showFy(LD.renderDraft(state, dr), "", function () {
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-asset]"), function (b) {
        b.addEventListener("click", function () { tick(); dr.sel = b.getAttribute("data-asset"); paintDraft(); var t = $("fy-take"); if (t) try { t.focus({ preventScroll: true }); } catch (e) {} });
      });
      bindExplain($("overlay"));
      var take = $("fy-take");
      if (take) take.addEventListener("click", function () {
        tick();
        if (!dr.sel) return;
        if (LD.fySlotsUsed(state) >= state.fy.cap) { dr.replacing = true; paintDraft(); return; }
        doPick(dr.sel, null);
      });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-replace]"), function (b) {
        b.addEventListener("click", function () { tick(); doPick(dr.sel, b.getAttribute("data-replace")); });
      });
      var back = $("fy-back");
      if (back) back.addEventListener("click", function () { tick(); dr.replacing = false; paintDraft(); });
      var skip = $("fy-skip");
      if (skip) skip.addEventListener("click", function () { tick(); doPick(null, null); });
      var rr = $("fy-reroll");
      if (rr) rr.addEventListener("click", function () {
        tick();
        var res = LD.fyReroll(state);
        if (!res.ok) { flash(res.error); return; }
        state = res.state; persistRun(); dr.sel = null; paintDraft();
      });
      var pf = $("fy-pf");
      if (pf) pf.addEventListener("click", function () { tick(); openPortfolio(true); });
    });
  }
  function doPick(id, replaceId) {
    var prev = state;
    var res = LD.fyPick(state, id, replaceId);
    if (!res.ok) { flash(res.error); return; }
    state = res.state;
    persistRun();
    hideOverlay();
    renderDesk(prev);
    if (res.skipped) floatCenter("Cash back +$" + state.fy.skipCash + "M", "cash");
    else {
      SFX.play("pick");
      codexMark([res.asset.id, res.rider && res.rider.id], true);
      floatCenter(res.asset.icon + " " + res.asset.name + " acquired", "good big");
      if (res.divested) floatCenter("Divested " + res.divested.name + " +$" + LD.FY.DIVEST_CASH + "M", "cash", 400, 40);
      if (res.rider) floatCenter("⚠ Rider: " + res.rider.name, "bad", 700, 80);
    }
    var chip = $("btn-portfolio");
    if (chip) { chip.classList.remove("pop"); void chip.offsetWidth; chip.classList.add("pop"); }
    fyNext(900);
  }
  var PF = { tab: "wall", mode: "", landed: false };
  function openPortfolio(fromDraft, sel, tab) {
    if (tab) PF.tab = tab;
    else if (PF.landed) { PF.tab = "deck"; PF.landed = false; }
    else if (sel) {
      if (LD.itemById && LD.itemById(sel) && !(LD.assetById && LD.assetById(sel))) PF.tab = "items";
      else if (LD.assetById && LD.assetById(sel)) PF.tab = "wall";
    }
    if (!PF.tab) PF.tab = "wall";
    if (PF.tab !== "deck") PF.mode = "";
    var acts = "", f = state.fy, inFight = !!(f && f.fight && !f.fight.done), atReward = !!(f && f.reward);
    if (PF.tab === "deck") {
      if (!inFight && !atReward && f.freeShreds > 0) acts += '<button class="btn" id="dk-shred">' + (PF.mode === "shred" ? "Stop shredding" : "Free shred (" + f.freeShreds + ")") + "</button>";
      if (!inFight && f.upTokens > 0) acts += '<button class="btn" id="dk-upg">' + (PF.mode === "upgrade" ? "Stop upgrading" : "Upgrade (" + f.upTokens + ")") + "</button>";
    }
    acts += '<button class="btn btn-coral" id="fy-pf-close">' + (fromDraft ? "Back to the draft" : "Close") + "</button>";
    showFy(LD.renderPortfolio(state, { sel: sel, tab: PF.tab, mode: PF.mode }), acts, function () {
      $("fy-pf-close").addEventListener("click", function () { tick(); if (fromDraft) paintDraft(); else hideOverlay(); });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-pftab]"), function (b) {
        b.addEventListener("click", function (e) { e.stopPropagation(); tick(); PF.mode = ""; openPortfolio(fromDraft, sel, b.getAttribute("data-pftab")); });
      });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-bsel]"), function (b) {
        b.addEventListener("click", function (e) { e.stopPropagation(); tick(); openPortfolio(fromDraft, b.getAttribute("data-bsel"), PF.tab); });
      });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-use]"), function (b) {
        b.addEventListener("click", function (e) { e.stopPropagation(); useItem(b.getAttribute("data-use"), fromDraft); });
      });
      if (PF.tab === "deck") {
        var s = $("dk-shred"); if (s) s.addEventListener("click", function () { tick(); PF.mode = PF.mode === "shred" ? "" : "shred"; openPortfolio(fromDraft, sel, "deck"); });
        var u = $("dk-upg"); if (u) u.addEventListener("click", function () { tick(); PF.mode = PF.mode === "upgrade" ? "" : "upgrade"; openPortfolio(fromDraft, sel, "deck"); });
        Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-fire]"), function (b) {
          b.addEventListener("click", function () {
            tick();
            if (inFight) { flash("Not in the middle of a fight."); return; }
            var x = LD.fixerById(b.getAttribute("data-fire"));
            if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Sure? Cards leave"; return; }
            var res = LD.fyFire(state, x.id); if (!res.ok) { flash(res.error); return; }
            state = res.state; persistRun(); SFX.play("bad"); openPortfolio(fromDraft, sel, "deck");
          });
        });
        Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-dk]"), function (b) {
          b.addEventListener("click", function () {
            tick();
            var uu = +b.getAttribute("data-dk");
            var res = PF.mode === "shred" ? LD.fyReward(state, { kind: "shred", u: uu }) : LD.fyReward(state, { kind: "upgrade", u: uu });
            if (!res.ok) { SFX.play("bad"); flash(res.error); return; }
            state = res.state; persistRun(); SFX.play(PF.mode === "shred" ? "bad" : "rare");
            var f2 = state.fy;
            PF.mode = (PF.mode === "shred" && f2.freeShreds > 0) || (PF.mode === "upgrade" && f2.upTokens > 0) ? PF.mode : "";
            openPortfolio(fromDraft, sel, "deck");
          });
        });
        $("overlay").classList.add("deck-mode");
      }
      if (!fromDraft) $("overlay").onclick = function (e) { if (e.target === $("overlay")) { tick(); hideOverlay(); } };
    }, PF.tab !== "deck");
  }
  function useItem(id, fromDraft) {
    var why = LD.itemBlock(state, id);
    if (why) { SFX.play("bad"); openPortfolio(fromDraft, id); var bd = document.querySelector("#overlay .bc-why"); if (bd) { bd.classList.remove("flash"); void bd.offsetWidth; bd.classList.add("flash"); } return; }
    var prev = state;
    var res = LD.fyUseItem(state, id);
    if (!res.ok) { flash(res.error); return; }
    state = res.state;
    persistRun();
    hideOverlay();
    if (id === "hotline") clearSel();
    renderDesk(prev);
    SFX.play("item");
    floatCenter(res.item.icon + " " + res.item.name, "good big");
    floatCenter(res.text, "cash", 350, 40);
    if (id === "doorman" || id === "security") officeReact("glee");
    if (fromDraft && state.fy.draft) setTimeout(paintDraft, 900);
  }
  /* ---------- Drop 1: the door, the reward, the deck ---------- */
  var DF = { logT: null, busy: false, start: null, arm: 0, say: null, cbHide: false };
  var RW = { sel: null, shredding: false, upgrading: false, replaceItem: false, replaceFor: null };
  function doorEl() { return $("door"); }
  function doorOpen() { var d = doorEl(); return !!(d && d.classList.contains("on")); }
  /* The door element now hosts two in-run layers, never a separate screen:
     df-mode = the fight bay, laid over the board / office area of the live desk (the header, side rail and dossier stay put);
     rw-mode = the Discover veil, a dim + blur over the whole run screen with three floating choices. */
  function showDoor(html, mode) {
    var d = doorEl(); d.hidden = false;
    var fb = mode === "df-mode", keep = d.classList.contains("lifting") && !fb ? " lifting" : "";
    var seat = fb && LD.seatedOn && LD.seatedOn(state);
    d.className = "door-screen on " + (mode || "") + (seat ? " sd-fight" : fb ? " fb-mode" : mode === "rw-mode" ? " disc-mode" + (LD.seatedOn && LD.seatedOn(state) ? " sd-rw" : "") : "") + keep;
    d.setAttribute("aria-label", fb ? "Fight" : mode === "rw-mode" ? "Pick a reward" : "At the door");
    d.setAttribute("aria-modal", fb ? "false" : "true");
    d.innerHTML = html;
    document.body.classList.toggle("in-fight", fb);
    if (seat) placeSeatFight(); else if (fb) placeBay();
  }
  function hideDoor() {
    var d = doorEl(); if (!d) return;
    var wasFight = d.classList.contains("fb-mode") || d.classList.contains("sd-fight");
    d.className = "door-screen"; d.hidden = true; d.innerHTML = ""; d.removeAttribute("style");
    document.body.classList.remove("in-fight");
    if (wasFight && LD.O4 && LD.O4.exitFight) LD.O4.exitFight();
  }
  /* The bay covers what the board, dash and End Quarter hold on the desk: below the header, left of the side rail, right of a
     side-by-side dossier (desktop). Measured from the live desk so every layout gets it right. */
  function placeBay() {
    var d = doorEl(); if (!d || !d.classList.contains("fb-mode")) return;
    var desk = document.querySelector("#screen-desk .desk"), vw = window.innerWidth, vh = window.innerHeight;
    var head = desk && desk.querySelector(".desk-head"), rail = desk && desk.querySelector(".side-rail"), dos = desk && desk.querySelector(".dossier"), board = desk && desk.querySelector(".board");
    var g = vw >= 700 ? 10 : 8, t = g, l = g, r = vw - g, b = vh - g;
    if (head) { var hb = head.getBoundingClientRect(); t = Math.max(t, hb.bottom + g); l = Math.max(g, hb.left); }
    if (rail) { var rb = rail.getBoundingClientRect(); if (rb.width && rb.left > vw / 2) r = Math.min(r, rb.left - (vw >= 700 ? 10 : 6)); }
    if (dos) { var db = dos.getBoundingClientRect(), bb = board ? board.getBoundingClientRect() : null; if (db.width && db.height > 120 && bb && db.right <= bb.left + 4) l = Math.max(l, db.right + g); }
    d.style.setProperty("--fb-l", Math.round(l) + "px"); d.style.setProperty("--fb-t", Math.round(t) + "px");
    d.style.setProperty("--fb-w", Math.max(200, Math.round(r - l)) + "px"); d.style.setProperty("--fb-h", Math.max(300, Math.round(b - t)) + "px");
  }
  window.addEventListener("resize", function () { placeBay(); setTimeout(placeBubble, 60); });
  /* the speech bubble hangs over the speaker's head, tail down at them; with no headroom it sits beside the head */
  function placeBubble() {
    var b = $("sc-bubble"), o = $("sc-opp"), st = document.querySelector("#door .fb-stage");
    if (!b || !o || !st) return;
    var sr = st.getBoundingClientRect(), r = o.getBoundingClientRect(); if (!r.width || !sr.width) return;
    var img = o.querySelector('img.p-' + (o.getAttribute("data-pose") || "idle")) || o.querySelector("img");
    var bw = b.offsetWidth, bh = b.offsetHeight, hx = r.left + r.width * 0.5 - sr.left, hy = r.top - sr.top + r.height * 0.03;
    var top = hy - bh - 14, side = top < 4;
    b.classList.toggle("side", side);
    if (!side) { var left = Math.max(6, Math.min(sr.width - bw - 6, hx - bw * 0.3)); b.style.left = left.toFixed(0) + "px"; b.style.top = top.toFixed(0) + "px"; b.style.setProperty("--tail", Math.max(12, Math.min(bw - 26, hx - left - 8)).toFixed(0) + "px"); }
    else { var lx = Math.min(sr.width - bw - 6, hx + r.width * 0.22); b.style.left = Math.max(6, lx).toFixed(0) + "px"; b.style.top = Math.max(6, hy + r.height * 0.02).toFixed(0) + "px"; b.style.setProperty("--tailY", "18px"); }
    void img;
  }
  /* visitor fights: hand the bay's room slot to office.js (the live office, its executive and the visitor in it) */
  function adoptScene(settle) {
    var slot = document.querySelector("#door .fb-room .o4-slot");
    if (!slot || !LD.O4 || !LD.O4.adopt) return false;
    var foe = $("sc-opp"), you = $("sc-you");
    return LD.O4.adopt(slot, state, { foe: foe, you: you, full: !!(foe && foe.classList.contains("full")), settle: !!settle });
  }
  function dfLog(t) {
    var root = document.querySelector(".door-in");
    if (root && root.classList.contains("is-done")) return;
    var el = $("df-log"); if (!el || !t) return;
    el.textContent = t; el.classList.add("on");
    clearTimeout(DF.logT); DF.logT = setTimeout(function () { var e2 = $("df-log"); if (e2) e2.classList.remove("on"); }, 2400);
  }
  function dfFloat(text, cls, sel, delay) {
    var fx = $("df-fx"), a = document.querySelector(sel || ".df-scrut"), root = document.querySelector(".door-in");
    if (!a && doorEl().classList.contains("sd-fight")) a = document.querySelector({ ".df-scrut": "#door .m-scrutiny", ".df-meters": "#door .sd-cash" }[sel || ".df-scrut"] || "#none");
    if (!fx || !a || !root) return;
    var r = a.getBoundingClientRect(), b = root.getBoundingClientRect();
    var sdf = doorEl().classList.contains("sd-fight");
    if (sdf) {
      /* seated fight: every pop-up rises in its own lane on the table, three slots wide, never over the bubble or the folder */
      var dd = doorEl(), laneY = parseFloat(dd.style.getPropertyValue("--lane")) || (b.bottom - 160), laneC = parseFloat(dd.style.getPropertyValue("--lane-c")) || b.width / 2;
      var span = Math.min(b.width * 0.8, 520), slot = (DF.laneN = ((DF.laneN | 0) + 1) % 3) - 1;
      placeFloat(fx, laneC - b.left + slot * span * 0.32, laneY - b.top - 8, text, (cls || "") + " lane", delay); if (!sel || sel === ".df-scrut") scrutTick(); return;
    }
    /* Scrutiny deltas float out below the panel's bar, never over its label or number. */
    if (!sel || sel === ".df-scrut") { placeFloat(fx, r.left - b.left + Math.min(r.width - 70, r.width * 0.72), r.bottom - b.top + 16, text, (cls || "") + " below", delay); scrutTick(); return; }
    placeFloat(fx, r.left - b.left + r.width / 2, r.top - b.top + r.height / 2, text, cls, delay);
  }
  function scrutTick() {
    var n = $("df-scrut-n"); if (!n) return;
    n.classList.remove("tick"); void n.offsetWidth; n.classList.add("tick");
  }
  /* ---------- Resource tooltips: tap any [data-tip] (meters, pills) to read it. Touch-first, no hover. ---------- */
  var TIP = { el: null, t: null, src: null };
  function hideTip() { clearTimeout(TIP.t); if (TIP.el && TIP.el.parentNode) TIP.el.parentNode.removeChild(TIP.el); TIP.el = null; TIP.src = null; }
  function showTip(src) {
    var text = src.getAttribute("data-tip"); if (!text) return;
    if (TIP.src === src) { hideTip(); return; }
    hideTip();
    var el = document.createElement("div");
    el.className = "rs-tip lvl-" + ((src.className.match(/lvl-(\w+)/) || [])[1] || "ok");
    el.setAttribute("role", "tooltip");
    el.textContent = text;
    document.body.appendChild(el);
    var r = src.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    var x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    var below = r.top < h + 24;
    var y = below ? r.bottom + 10 : r.top - h - 10;
    el.style.left = x + "px"; el.style.top = y + "px";
    el.style.setProperty("--ax", Math.max(14, Math.min(w - 14, r.left + r.width / 2 - x)) + "px");
    el.classList.add(below ? "below" : "above");
    TIP.el = el; TIP.src = src;
    TIP.t = setTimeout(hideTip, 4200);
  }
  document.addEventListener("click", function (e) {
    var src = e.target && e.target.closest && e.target.closest("[data-tip]");
    if (src && !(src.closest && src.closest("button:not([data-tip]), a"))) { e.preventDefault(); e.stopPropagation(); tick(); showTip(src); return; }
    if (TIP.el) hideTip();
  }, true);
  document.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target && e.target.getAttribute && e.target.getAttribute("data-tip")) { e.preventDefault(); showTip(e.target); } });
  window.addEventListener("resize", hideTip);

  /* ---------- Fight scene animation: card flies, opponent reacts; their intent lunges back ---------- */
  var SC = { t: null };
  function scPose(pose, ms, extra) {
    var o = $("sc-opp"); if (!o) return;
    clearTimeout(SC.t);
    o.setAttribute("data-pose", pose);
    o.classList.remove("shake", "lunge", "brace"); void o.offsetWidth;
    if (extra) o.classList.add(extra);
    SC.t = setTimeout(function () { var o2 = $("sc-opp"); if (!o2) return; o2.setAttribute("data-pose", o2.getAttribute("data-base") || "idle"); o2.classList.remove("shake", "lunge", "brace"); }, ms || 420);
  }
  function scLayer() {
    var l = document.getElementById("sc-fxlayer");
    if (!l) { l = document.createElement("div"); l.id = "sc-fxlayer"; l.setAttribute("aria-hidden", "true"); document.body.appendChild(l); }
    return l;
  }
  function scBurst(text, cls, target, delay) {
    var t = typeof target === "string" ? document.querySelector(target) : target;
    if (!t || !doorOpen()) return;
    var r = t.getBoundingClientRect();
    var el = document.createElement("div");
    el.className = "sc-burst " + (cls || "");
    el.innerHTML = "<span>" + text + "</span>";
    el.style.left = (r.left + r.width * 0.5) + "px";
    el.style.top = (r.top + r.height * 0.3) + "px";
    if (delay) el.style.animationDelay = delay + "ms";
    scLayer().appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 650 + (delay || 0));
  }
  function scPlayAnim(cardHtml, rect, dS, dB) {
    var opp = $("sc-opp"), you = $("sc-you"), root = document.querySelector(".door-in"), fx = scLayer();
    var hitPose = dS > 0 ? "hit" : dB > 0 ? "block" : null;
    var react = function () {
      if (hitPose === "hit") { scPose("hit", 440, "shake"); scBurst("−" + dS + " Scrutiny!", "pow", opp); }
      else if (hitPose === "block") { scPose("block", 440, "brace"); scBurst(LD.TERM.block + " +" + dB, "shield", you || opp); }
    };
    if (LD.O4 && LD.O4.fightPose) LD.O4.fightPose(hitPose === "block" ? "watch" : "snap", 650);
    if (you) { you.classList.remove("flick"); void you.offsetWidth; you.classList.add("flick"); }
    var tc = $("sd-tcard");
    if (tc) {
      var land = function () { DF.landing = false; var t2 = $("sd-tcard"); if (t2) { t2.classList.remove("is-landing"); t2.classList.add("landed"); } };
      if (reduced() || !rect || !cardHtml || !fx) { land(); react(); return; }
      var tb = tc.getBoundingClientRect(), fl = document.createElement("div");
      fl.className = "sc-fly sd-fly"; fl.innerHTML = cardHtml.replace(/^<button/, "<div").replace(/<\/button>$/, "</div>");
      fl.style.left = rect.left + "px"; fl.style.top = rect.top + "px"; fl.style.width = rect.width + "px"; fl.style.height = rect.height + "px";
      fx.appendChild(fl);
      var ddx = (tb.left + tb.width / 2) - (rect.left + rect.width / 2), ddy = (tb.top + tb.height / 2) - (rect.top + rect.height / 2), k2 = tb.width / Math.max(1, rect.width);
      requestAnimationFrame(function () { requestAnimationFrame(function () { fl.classList.add("go"); fl.style.transform = "translate(" + ddx.toFixed(1) + "px," + ddy.toFixed(1) + "px) rotate(-5deg) scale(" + k2.toFixed(3) + ")"; }); });
      setTimeout(function () { if (fl.parentNode) fl.parentNode.removeChild(fl); land(); react(); }, 300);
      return;
    }
    if (reduced() || !rect || !cardHtml || !opp || !root || !fx) { react(); return; }
    var b = { left: 0, top: 0 }, tr = (hitPose === "block" && you ? you : opp).getBoundingClientRect();
    var fly = document.createElement("div");
    fly.className = "sc-fly";
    fly.innerHTML = cardHtml.replace(/^<button/, "<div").replace(/<\/button>$/, "</div>");
    fly.style.left = (rect.left - b.left) + "px"; fly.style.top = (rect.top - b.top) + "px";
    fly.style.width = rect.width + "px"; fly.style.height = rect.height + "px";
    fx.appendChild(fly);
    var dx = (tr.left + tr.width * 0.5) - (rect.left + rect.width * 0.5), dy = (tr.top + tr.height * (hitPose === "block" ? 0.4 : 0.38)) - (rect.top + rect.height * 0.5);
    var ang = Math.atan2(dy, dx) * 180 / Math.PI;
    fly.style.setProperty("--ang", ang + "deg");
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      fly.classList.add("go");
      fly.style.transform = "translate(" + dx + "px," + dy + "px) rotate(" + (dx > 0 ? 14 : -14) + "deg) scale(0.42)";
    }); });
    setTimeout(function () { if (fly.parentNode) fly.parentNode.removeChild(fly); react(); }, 290);
  }
  function scAttackAnim(n) {
    var you = $("sc-you");
    scPose("attack", 460, "lunge");
    if (LD.O4 && LD.O4.fightPose) setTimeout(function () { LD.O4.fightPose(n ? "panic" : "nervous", 800); }, reduced() ? 0 : 200);
    setTimeout(function () {
      if (you) { you.classList.remove("recoil"); void you.offsetWidth; if (n) you.classList.add("recoil"); }
      scBurst(n ? "Hit " + n : "Guarded!", n ? "ouch" : "shield", you || "#sc-opp");
    }, reduced() ? 0 : 200);
  }
  /* ---------- Travel plate: the trip to an away fight. A painted plate per era (cab / launch / lift) fades in and
     pushes in slowly, then the fight opens underneath and the plate fades off it. About 0.9 s before the fight is
     playable, ~1.3 s on screen. The caption follows the plate's era, not the fight's place name. Tap (or Escape /
     Space / Enter) skips at any point. Transform and opacity only; reduced motion cuts. ---------- */
  var TRAVEL_SEATED = true; /* false = only the classic office walk gets the trip */
  var TV = { files: { 1: "assets/travel/travel-1978-cab.webp", 2: "assets/travel/travel-2008-ferry.webp", 3: "assets/travel/travel-now-lift.webp" },
    x: { 1: "30%", 2: "60%", 3: "50%" }, imgs: {}, on: false };
  var TV_IN = 180, TV_DONE = 900, TV_OUT = 380;
  /* Persist that this fight already had its trip, so a reload at round 1 does not play it again. */
  function markTripPlayed() {
    var fg = state && state.fy && state.fy.fight;
    if (fg && !fg.trip) { fg.trip = 1; persistRun(); }
  }
  /* fetch and decode the current era plate ahead of time so the first frame never waits on a decode */
  function travelPrime() {
    if (!state || !LD.travelEra) return;
    var k = LD.travelEra(state);
    if (TV.imgs[k] || !TV.files[k]) return;
    var im = new Image(); im.decoding = "async"; im.src = TV.files[k]; TV.imgs[k] = im;
    if (im.decode) im.decode().catch(function () {});
  }
  function travelPrimeIdle() { try { if (window.requestIdleCallback) window.requestIdleCallback(travelPrime, { timeout: 1500 }); else setTimeout(travelPrime, 400); } catch (e) {} }
  function playTravel(E, done) {
    var era = LD.travelEra ? LD.travelEra(state) : 1;
    if (reduced() || TV.on || !TV.files[era]) { done(false, false); return; }
    TV.on = true;
    markTripPlayed(); /* stamp it now, so a reload mid-plate does not replay the trip */
    var cap = LD.travelCaption ? LD.travelCaption(state) : "";
    var el = document.createElement("div"); el.id = "travel"; el.className = "tv e" + era; el.setAttribute("role", "button"); el.setAttribute("aria-label", "Skip the trip");
    el.innerHTML = '<img class="tv-a" alt="" draggable="false" decoding="async" src="' + TV.files[era] + '" style="--tvx:' + TV.x[era] + '">' +
      (cap ? '<b class="tv-who">' + LD.escapeHtml(cap) + "</b>" : "") + '<span class="tv-skip">Tap to skip</span>';
    var timers = [], ended = false, opened = false, a = el.querySelector(".tv-a");
    function after(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function open() { if (opened) return; opened = true; done(true, false); }
    function finish(skipped) {
      if (ended) return; ended = true; timers.forEach(clearTimeout);
      document.removeEventListener("keydown", onKey, true); el.removeEventListener("pointerdown", onSkip);
      open();
      el.classList.add("out"); if (skipped) el.classList.add("fast");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); TV.on = false; }, skipped ? 180 : TV_OUT + 40);
    }
    function onSkip(e) { if (e) { e.preventDefault(); e.stopPropagation(); } finish(true); }
    function onKey(e) { if (e.key === "Escape" || e.key === " " || e.key === "Enter") onSkip(e); }
    function start() {
      if (ended) return;
      document.body.appendChild(el); void el.offsetWidth; el.classList.add("go");
      SFX.play("pick");
      after(TV_DONE, function () { finish(false); }); /* opens the fight, then the plate fades off it */
      after(4000, function () { finish(false); });
    }
    el.addEventListener("pointerdown", onSkip); document.addEventListener("keydown", onKey, true);
    /* make sure the plate is decoded before the first frame (capped, so a slow device still moves on) */
    var dec = a && a.decode ? a.decode().catch(function () {}) : Promise.resolve();
    var go = false; function once() { if (go) return; go = true; start(); }
    Promise.resolve(dec).then(once); setTimeout(once, 260);
  }

  /* Fight start: on the hub the office strip plays the arrival (visitor walks in / you leave by the back door),
     then the fight opens directly. Tap skips the strip. FI.key makes it once per fight (a resume doesn't replay it). */
  var FI = { on: false, key: null };
  function rememberIntro() {
    markTripPlayed();
    FI.key = LD.fightIntroKey(state);
  }
  function fightIntroWanted() {
    var fg = state && state.fy && state.fy.fight;
    return !!(fg && !fg.done && !fg.played && (fg.round | 0) <= 1 && !fg.trip && FI.key !== LD.fightIntroKey(state));
  }
  /* MG-36: decode the fight's plates (room, foreground, wide, hands, visitor poses) before the door opens, so none of them pops in. The decoded
     images stay referenced here (oldest dropped past 48). A failed decode, or a slow device, falls through silently after the cap. */
  var PLATE_PRE = { map: {}, order: [] };
  function decodePlates(urls, cap) {
    var ps = [];
    (urls || []).forEach(function (u) {
      var im = PLATE_PRE.map[u];
      if (!im) {
        im = new Image(); im.decoding = "async"; im.src = u;
        im.ldDone = false;
        im.ldP = (im.decode ? im.decode() : Promise.resolve()).then(function () { im.ldDone = true; }, function () { im.ldDone = true; });
        PLATE_PRE.map[u] = im; PLATE_PRE.order.push(u);
        if (PLATE_PRE.order.length > 48) delete PLATE_PRE.map[PLATE_PRE.order.shift()];
      }
      if (!im.ldDone) ps.push(im.ldP);
    });
    if (!ps.length) return null;
    return Promise.race([Promise.all(ps), new Promise(function (r) { setTimeout(r, cap || 450); })]);
  }
  function fightPlatesPre(cap) {
    try { return LD.fightPlateUrls ? decodePlates(LD.fightPlateUrls(state), cap) : null; } catch (e) { return null; }
  }
  LD.decodePlates = decodePlates;
  function startFight() {
    if (FI.on) return;
    var pre = fightPlatesPre(450);
    var want = false; try { want = fightIntroWanted(); } catch (e) { want = false; }
    if (want && !reduced() && screen === "desk" && LD.seatedOn && LD.seatedOn(state) && TRAVEL_SEATED) {
      /* seated desk: the visitor always sits across your table, but an away fight still starts with the trip */
      var Es = LD.officeEntrance ? LD.officeEntrance(state) : null;
      if (Es && Es.away) {
        FI.on = true;
        playTravel(Es, function () { FI.on = false; rememberIntro(); openFight(); });
        return;
      }
    }
    if (!want || reduced() || screen !== "desk" || (LD.seatedOn && LD.seatedOn(state))) {
      if (want) rememberIntro();
      if (pre) { FI.on = true; pre.then(function () { FI.on = false; if (state && state.fy && state.fy.fight) openFight(); }); return; }
      openFight(); return;
    }
    try {
      FI.on = true;
      var go = function () { FI.on = false; rememberIntro(); DF.settle = true; openFight(); };
      /* an away fight: after the door walk, the trip plate, then the fight opens (a skipped walk skips the trip too) */
      var enter = function (ok, skipped) {
        var E = ok && !skipped && LD.officeEntrance ? LD.officeEntrance(state) : null;
        if (E && E.away) playTravel(E, go); else go();
      };
      if (LD.O4 && LD.O4.adopt && LD.O4_ATLAS) bayEntrance(enter); else playOfficeEntrance(enter);
    } catch (e) {
      if (window.console) console.error(e);
      FI.on = false; openFight();
    }
  }
  /* In-scene arrival: the bay opens on your own office (the room zooms up from the desk panel), you walk to the door,
     and the visitor steps in, or you walk out and the bay cuts to their room. Tap skips. */
  function bayEntrance(done) {
    var E = LD.officeEntrance ? LD.officeEntrance(state) : null;
    if (!E || screen !== "desk") { done(false); return; }
    var from = document.querySelector(".desk .office .of-room"), fr = from ? from.getBoundingClientRect() : null;
    if (!DF.start) DF.start = state;
    showDoor(LD.renderFight(state, { entering: true }), "df-mode");
    if (!adoptScene(false)) { done(false); return; }
    var bay = doorEl(), room = document.querySelector("#door .fb-room");
    if (fr && fr.width && bay.animate) {
      var br = bay.getBoundingClientRect();
      try { bay.animate([{ clipPath: "inset(" + Math.max(0, fr.top - br.top) + "px " + Math.max(0, br.right - fr.right) + "px " + Math.max(0, br.bottom - fr.bottom) + "px " + Math.max(0, fr.left - br.left) + "px round 14px)", opacity: 0.6 },
        { clipPath: "inset(0px 0px 0px 0px round 14px)", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.3,.7,.2,1)" }); } catch (e) {}
    }
    setTimeout(function () { o4Entrance(room, E, function (ok, sk) { done(true, !!sk); }); }, reduced() ? 0 : 380);
  }
  /* Hub office strip: the actual opponent walks in through the strip door to your desk, or you leave by the back
     door and a car / plane pulls away in the window. ~2 s, tap anywhere to skip; then straight into the fight. */
  function playOfficeEntrance(done) {
    var room = document.querySelector(".desk .office .of-room");
    var E = LD.officeEntrance ? LD.officeEntrance(state) : null;
    if (!room || !E || screen !== "desk") { done(false); return; }
    if (LD.O4 && LD.O4.active() && room.classList.contains("o4")) { o4Entrance(room, E, done); return; }
    var office = room.closest(".office"), rb = room.getBoundingClientRect();
    if (rb.width < 120 || rb.height < 40) { done(false); return; }
    try { room.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
    rb = room.getBoundingClientRect();
    var ex = room.querySelector(".of-exec .of-portrait") || room.querySelector(".of-exec"), dr = room.querySelector(".of-door .of-doorsvg") || room.querySelector(".of-door");
    var eb = ex.getBoundingClientRect(), db = dr.getBoundingClientRect();
    var added = [], ended = false, timers = [];
    function add(parent, html) { var t = document.createElement("div"); t.innerHTML = html; var n = t.firstChild; parent.appendChild(n); added.push(n); return n; }
    var shield = add(document.body, '<div id="ofx-shield" role="button" aria-label="Skip"><span class="ofx-skip">Tap to skip</span></div>');
    var cls = E.away ? "ofx-away" : "ofx-visit";
    if (office) { var ob = office.getBoundingClientRect(), vw0 = window.innerWidth, vh0 = window.innerHeight;
      var sc = rb.height >= 110 ? 1 : Math.max(1, Math.min(1.45, (vw0 - 12) / ob.width, (vh0 - 12) / ob.height));
      /* keep the scaled strip on screen: shift the origin toward the nearest edge */
      office.style.setProperty("--ofx-s", sc.toFixed(3));
      var ox = Math.max(0, Math.min(100, ((ob.left + ob.width / 2) - vw0 / 2) / Math.max(1, vw0 - ob.width) * 100 + 50));
      var oy = ob.top + ob.height * sc > vh0 - 6 ? 100 : ob.top - ob.height * (sc - 1) / 2 < 6 ? 0 : 50;
      office.style.transformOrigin = ox.toFixed(0) + "% " + oy + "%"; }
    room.classList.add("ofx", cls, "ofx-e" + E.era); if (office) office.classList.add("ofx-focus");
    var h = rb.height;
    if (!E.away) {
      /* visitor sprite: their own fight art, scaled to the strip, walking from the door to the desk */
      var vh = Math.round(h * 0.8), vw = Math.round(vh * E.ar);
      var x0 = Math.round(db.left + db.width / 2 - rb.left - vw / 2), x1 = Math.round(eb.right - rb.left + 4);
      if (x1 > x0) x1 = x0;
      add(room, '<span class="ofx-visitor" style="--x0:' + x0 + "px;--x1:" + x1 + "px;height:" + vh + "px;width:" + vw + 'px"><img src="' + E.opp + '" alt="" draggable="false"><b class="ofx-tag">' + LD.escapeHtml(E.who) + "</b></span>");
    } else {
      /* back door at the left of the exec's wall; the exec walks to it; a vehicle leaves in the window */
      var bw = Math.max(18, Math.round(h * 0.34)), bx = Math.round(eb.left - rb.left - bw - 10);
      var win = room.querySelector(".of-window .of-glass") || room.querySelector(".of-window");
      var wb = win.getBoundingClientRect(); win.style.setProperty("--ww", Math.round(wb.width) + "px");
      /* only dodge the window when it shares the exec's row (phone strip); on the tablet stack the window sits above */
      var sameRow = wb.bottom > eb.top + 4;
      if (sameRow && bx < wb.right - rb.left + 2) bx = Math.round(wb.right - rb.left + 4);
      if (bx < 2) bx = 2;
      var btop = sameRow ? "" : "top:" + Math.max(0, Math.round(eb.top - rb.top - 14)) + "px;";
      add(room, '<span class="ofx-back" style="' + btop + "left:" + bx + "px;width:" + bw + 'px"><i class="ofx-bleaf"></i><b>EXIT</b></span>');
      /* the executive turns their back (their own back-<id> art) on the way out */
      if (ex && ex.tagName === "IMG" && E.back) { ex.dataset.front = ex.getAttribute("src"); ex.setAttribute("src", E.back); }
      var dx = Math.round(bx + bw / 2 - (eb.left + eb.width / 2 - rb.left));
      room.style.setProperty("--ofx-dx", dx + "px");
      add(win, '<span class="ofx-veh ' + (E.air ? "ofx-air" : "ofx-car") + '">' + E.veh + "</span>");
      add(win, '<b class="ofx-dest">→ ' + LD.escapeHtml(E.place) + "</b>");
    }
    function finish(skipped) {
      if (ended) return; ended = true; timers.forEach(clearTimeout);
      shield.removeEventListener("pointerdown", onSkip); document.removeEventListener("keydown", onKey, true);
      added.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      if (ex && ex.dataset && ex.dataset.front) { ex.setAttribute("src", ex.dataset.front); delete ex.dataset.front; }
      room.classList.remove("ofx", "ofx-go", cls, "ofx-e" + E.era); room.style.removeProperty("--ofx-dx"); if (office) { office.classList.remove("ofx-focus"); office.style.removeProperty("--ofx-s"); office.style.transformOrigin = ""; }
      done(true, skipped);
    }
    function onSkip(e) { if (e) { e.preventDefault(); e.stopPropagation(); } finish(true); }
    function onKey(e) { if (e.key === "Escape" || e.key === " " || e.key === "Enter") onSkip(e); }
    shield.addEventListener("pointerdown", onSkip); document.addEventListener("keydown", onKey, true);
    void room.offsetWidth; room.classList.add("ofx-go");
    if (!E.away) { knockNow(); timers.push(setTimeout(function () { SFX.play("flip"); officeReact("shock"); }, 450)); }
    else timers.push(setTimeout(function () { SFX.play("pick"); }, 900));
    timers.push(setTimeout(function () { finish(false); }, E.away ? 2300 : 2150));
    timers.push(setTimeout(function () { finish(false); }, 5000));
  }
  /* 40s office: the executive walks to the door and the visitor steps in (or the executive heads out). Tap to skip. */
  function o4Entrance(room, E, done) {
    var rb = room.getBoundingClientRect();
    if (rb.width < 120 || rb.height < 60) { done(false); return; }
    try { room.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
    var t = document.createElement("div"); t.innerHTML = '<div id="ofx-shield" role="button" aria-label="Skip"><span class="ofx-skip">Tap to skip</span></div>';
    var shield = t.firstChild; document.body.appendChild(shield);
    var tag = document.createElement("b"); tag.className = "o4-who" + (E.away ? " away" : ""); tag.textContent = E.away ? "→ " + (E.place || E.who) : E.who; room.appendChild(tag);
    var ended = false, guard = null, ctl = null;
    function finish(skipped) {
      if (ended) return; ended = true; clearTimeout(guard);
      shield.removeEventListener("pointerdown", onSkip); document.removeEventListener("keydown", onKey, true);
      if (shield.parentNode) shield.parentNode.removeChild(shield); if (tag.parentNode) tag.parentNode.removeChild(tag);
      done(true, skipped);
    }
    function onSkip(e) { if (e) { e.preventDefault(); e.stopPropagation(); } if (ctl) ctl.skip(); finish(true); }
    function onKey(e) { if (e.key === "Escape" || e.key === " " || e.key === "Enter") onSkip(e); }
    shield.addEventListener("pointerdown", onSkip); document.addEventListener("keydown", onKey, true);
    SFX.play("knock", Math.max(1, LD.doorLevel(state)));
    if (!E.away) setTimeout(function () { if (!ended) SFX.play("flip"); }, 900);
    ctl = LD.O4.entrance(E, function (ok, sk) { finish(!!sk); });
    guard = setTimeout(function () { if (ctl) ctl.skip(); finish(false); }, 5000);
  }
  function openFight() {
    if (!state || !state.fy || !state.fy.fight || FI.on) return;
    hideOverlay();
    if (!DF.start) DF.start = state;
    DF.busy = false; DF.arm = 0; DF.say = null; DF.cbHide = false; DF.cap = null; DF.reacted = {}; DF.rz = null;
    DF.endArm = 0; DF.slipOpen = false; DF.rzAll = false; DF.talkOpen = false;
    /* MG-23 learn mode: the first two fights this profile sees with Composure (a profile count, not state.turn, so every rung's Q1 doesn't re-teach) */
    var fgS = state.fy.fight;
    if (fgS && fgS.comp && !fgS.done && fgS.round === 1 && !fgS.played) pennySave(function (p) { p.v3fights = (p.v3fights | 0) + 1; });
    DF.learn = !!(fgS && fgS.comp && (pennyMeta().penny.v3fights | 0) <= 2);
    DF.deal = true;
    paintFight(null, true);
    SFX.play("knock", Math.max(1, LD.doorLevel(state)));
    if (!state.fy.fight.done) setTimeout(function () { if (doorOpen() && PN.mode !== "tour") { var pm = pennyMeta().penny; if (!pm.tips.fight) pennyTip("fight"); else compTipTry(3); } }, 700);
  }
  /* MG-36: the Composure tip shows once, when the bar is on screen and nothing else is asking for attention: not during the door entrance, not over
     another Penny prompt, the round resolving, the threat slip, the talk sheet or an open deck / inspect / reward overlay. It waits for the "fight" tip
     (that one goes first and hands over when it closes) and retries a few times while the room is busy. */
  function compTipTry(tries) {
    var fg = state && state.fy && state.fy.fight;
    if (!fg || fg.done || !fg.comp || !doorOpen()) return;
    var pm = pennyMeta().penny; if (pm.tipsOff || pm.tips.comp || !pm.tips.fight) return;
    var busy = FI.on || PN.on || PN.mode || DF.busy || DF.landing || (DF.rz != null) || DF.rzAll || DF.slipOpen || DF.talkOpen || DF.cap || (state.fy.fight.rp | 0) > 0 ||
      !!document.querySelector("#overlay.on, #door .sd-slip-scrim, .pn-box:not([hidden])");
    if (busy || !$("door").querySelector(".cm-a")) { if (tries > 0) setTimeout(function () { compTipTry(tries - 1); }, 900); return; }
    pennyTip("comp");
  }
  function paintFight(flashU, enter) {
    if (state && state.fy && state.fy.fight && state.fy.fight.done && PN.mode === "tip") pennyCloseTip();
    var seat = LD.seatedOn && LD.seatedOn(state), fgp = state.fy && state.fy.fight;
    if (seat && fgp && !(fgp.rp > 0)) DF.lastCard = null;
    var fui = { flashU: flashU, enter: !!enter && !reduced(), say: DF.say, cbHide: DF.cbHide, cap: DF.cap, lastCard: DF.lastCard, landing: !!DF.landing, rz: DF.rz, slipOpen: !!DF.slipOpen, learn: !!DF.learn, rzAll: !!DF.rzAll, talkOpen: !!DF.talkOpen, endArmed: !!(DF.endArm && Date.now() - DF.endArm <= 3000) };
    showDoor(seat ? LD.renderSeatedFight(state, fui) : LD.renderFight(state, fui), "df-mode");
    var root = doorEl();
    if (!seat) { adoptScene(DF.settle); placeBubble(); }
    DF.settle = false;
    /* deal the hand out of the pile (fight start and each new round) */
    if (DF.deal && !reduced()) { var hand = root.querySelector(".df-hand"); if (hand) hand.classList.add("dealing"); }
    DF.deal = false;
    var cbo = $("sc-cb-ok"); if (cbo) cbo.addEventListener("click", function () { tick(); DF.cbHide = true; var cb = $("sc-cb"), stg = cb && cb.parentNode; if (stg) stg.removeChild(cb);
      /* the familiar-face card held the stage; now show the opener caption it was covering */
      var fg1 = state.fy && state.fy.fight, op = fg1 && !fg1.played && !$("sc-cap") && !$("sc-why") && LD.fightOpener ? LD.fightOpener(state, fg1) : "";
      if (seat) { stg = document.querySelector("#door .sd-caps"); op = fg1 && !fg1.played && !$("sc-cap") && !$("sc-why") ? LD.fightOpener(state, fg1, "home") : ""; }
      if (stg && op) { var w = document.createElement("div"); w.className = seat ? "sd-cap" : "sc-cap sc-why e" + Math.max(1, Math.min(3, LD.eraOf ? LD.eraOf(state) : 3)); w.id = "sc-why"; w.setAttribute("role", "note"); w.innerHTML = "<span>" + LD.escapeHtml(op) + "</span>"; stg.appendChild(w); } });
    Array.prototype.forEach.call(root.querySelectorAll(".df-hand [data-u]"), function (b) {
      b.addEventListener("click", function () { playCard(+b.getAttribute("data-u")); });
    });
    var e = $("df-end"); if (e) e.addEventListener("click", function () { tick(); endRound(); });
    var s = $("df-settle"); if (s) s.addEventListener("click", function () { tick(); settleFight(); });
    var c = $("df-close"); if (c) { c.addEventListener("click", function () { tick(); closeFight(); }); try { c.focus({ preventScroll: true }); } catch (x) {} }
    var hp = $("df-help"); if (hp) hp.addEventListener("click", function () { tick(); showFy(LD.fightHelpHtml(state), '<button class="btn btn-coral" id="fy-ex-back">Back to the door</button>', function () { $("fy-ex-back").addEventListener("click", function () { tick(); hideOverlay(); }); }, true); });
    var dk = $("df-deck"); if (dk) dk.addEventListener("click", function () { tick(); openDeck(); });
    /* MG-14 P4: rule-tag badges open a one-line sheet; Got it / the scrim closes it. */
    Array.prototype.forEach.call(root.querySelectorAll("[data-rz]"), function (b) { b.addEventListener("click", function () { tick(); var i = +b.getAttribute("data-rz"); DF.rz = DF.rz === i ? null : i; paintFight(); }); });
    Array.prototype.forEach.call(root.querySelectorAll("[data-rz-x]"), function (b) { b.addEventListener("click", function () { tick(); DF.rz = null; paintFight(); }); });
    var caps = root.querySelector(".sd-caps"); if (caps) caps.addEventListener("click", function (e) { var c = e.target.closest && e.target.closest(".sd-cap"); if (c) { tick(); c.classList.toggle("open"); } });
    /* MG-23 Step 1 (v3 seated fight): the slip's + opens the full folder (Got it / the scrim / Esc close it, focus returns to +),
       Rules ▾ opens the rule chips, a tap on the line shows all of it. */
    var sx = $("sd-slip-x"); if (sx) sx.addEventListener("click", function (ev) { ev.stopPropagation(); tick(); DF.slipOpen = !DF.slipOpen; paintFight(); var b = $(DF.slipOpen ? "sd-slip-ok" : "sd-slip-x"); if (b) try { b.focus({ preventScroll: true }); } catch (x) {} });
    ["sd-slip-ok", "sd-slip-scrim"].forEach(function (id) { var b = $(id); if (b) b.addEventListener("click", function () { tick(); closeSlip(); }); });
    var rh = $("sd-rules"); if (rh) rh.addEventListener("click", function () { tick(); DF.rzAll = !DF.rzAll; DF.rz = null; paintFight(); });
    var rx = $("sd-rules-x"); if (rx) rx.addEventListener("click", function () { tick(); DF.rzAll = false; paintFight(); });
    var bb = root.querySelector(".sd-v3 #sc-bubble"); if (bb) bb.addEventListener("click", function () { DF.talkOpen = !DF.talkOpen; bb.classList.toggle("open", DF.talkOpen); placeSeatFight(); });
    if (!DF.escOn) { DF.escOn = true; document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && doorOpen() && (DF.slipOpen || DF.rzAll)) { DF.rzAll = false; closeSlip(); } }); }
  }
  function closeSlip() { var was = DF.slipOpen; DF.slipOpen = false; paintFight(); var b = $("sd-slip-x"); if (was && b) try { b.focus({ preventScroll: true }); } catch (x) {} }
  function playCard(u) {
    if (DF.busy || !state.fy.fight || state.fy.fight.done) return;
    var ci = LD.fightCardInfo(state, u); if (!ci) return;
    if (ci.why) {
      SFX.play("bad"); dfLog(ci.o.name + ": " + ci.why);
      var bn = document.querySelector('.df-hand [data-u="' + u + '"]'); if (bn) { bn.classList.remove("shake"); void bn.offsetWidth; bn.classList.add("shake"); }
      return;
    }
    DF.rz = null; DF.slipOpen = false; DF.rzAll = false; DF.talkOpen = false; DF.endArm = 0;
    var prev = state, fg0 = state.fy.fight, s0 = fg0.scrut, b0 = fg0.block;
    var cardEl = document.querySelector('.df-hand [data-u="' + u + '"]');
    var cardRect = cardEl ? cardEl.getBoundingClientRect() : null, cardHtml = cardEl ? cardEl.outerHTML : "";
    var res = LD.fightPlay(state, u);
    if (!res.ok) { SFX.play("bad"); dfLog(res.error); return; }
    state = res.state; persistRun();
    if (LD.seatedOn && LD.seatedOn(state)) { DF.lastCard = { id: ci.id, up: ci.up, gr: ci.gr }; DF.landing = !reduced() && !!cardRect; }
    SFX.play("flip");
    var fg = state.fy.fight;
    var dS = s0 - Math.max(0, fg.scrut), dB = fg.block - b0;
    DF.cbHide = true;
    /* Silent cards: no speech, a narrator caption and a small reaction from the face. Others: a line that answers the kind of pressure. */
    DF.cap = res.silent && LD.silentFor ? LD.silentFor(state, res.silent) : null;
    var fam = res.pres && LD.PRESSURE_FAMILY ? LD.PRESSURE_FAMILY[res.pres] : null, react = !DF.cap && fam && !(DF.reacted || {})[fam] && LD.oppReact ? LD.oppReact(fg, res.pres) : null;
    if (react) (DF.reacted = DF.reacted || {})[fam] = 1;
    DF.say = fg.done || !LD.oppLine || DF.cap ? null : react && (dS > 0 || dB > 0) ? { t: react, k: "hit" } : dS > 0 ? { t: LD.oppLine(fg, "hit", fg.played), k: "hit" } : dB > 0 ? { t: LD.oppLine(fg, "block", fg.played), k: "block" } : DF.say;
    paintFight();
    if (DF.cap && !reduced()) { var so = $("sc-opp"); if (so) { so.classList.remove("sfx-" + DF.cap.fx); void so.offsetWidth; so.classList.add("sfx-" + DF.cap.fx); } var st = document.querySelector(".df-stage"); if (st) st.classList.add("sfx-st-" + DF.cap.fx); }
    if (res.gal) dfFloat("Gallery " + (res.gal > 0 ? "+" : "−") + Math.abs(res.gal), res.gal > 0 ? "good" : "bad", ".df-gal", 200);
    scPlayAnim(cardHtml, cardRect, dS, dB);
    if (dS > 0) dfFloat("−" + dS + " Scrutiny", "good big", ".df-scrut");
    if (dB > 0) dfFloat(LD.TERM.block + " +" + dB, "good", "#df-intent");
    if (state.cash !== prev.cash) dfFloat((state.cash > prev.cash ? "+$" : "−$") + Math.abs(state.cash - prev.cash) + "M", state.cash > prev.cash ? "cash" : "cost", ".df-meters", 120);
    var msgs = (res.fx || []).map(function (x) { return x.text; }).filter(Boolean);
    dfLog(ci.o.name + (dS > 0 ? " · Scrutiny −" + dS : "") + (dB > 0 ? " · " + LD.TERM.block.toLowerCase() + " +" + dB : "") + (msgs.length ? " · " + msgs.join(" ") : ""));
    pennyEmit("fight-card");
    if (fg.done) fightOver();
  }
  function endRound() {
    if (DF.busy || !state.fy.fight || state.fy.fight.done) return;
    /* MG-23: an End round that would knock you out takes a second tap (3 s, the same pattern as Settle) */
    var KC = LD.fightComposure ? LD.fightComposure(state) : null;
    if (KC && KC.lethal && Date.now() - (DF.endArm || 0) > 3000) {
      DF.endArm = Date.now(); SFX.play("bad"); paintFight();
      var arm0 = DF.endArm; setTimeout(function () { if (DF.endArm === arm0 && doorOpen() && state.fy.fight && !state.fy.fight.done) { DF.endArm = 0; paintFight(); } }, 3050);
      return;
    }
    DF.endArm = 0; DF.slipOpen = false; DF.rzAll = false; DF.talkOpen = false;
    var prev = state;
    var res = LD.fightEndRound(state);
    if (!res.ok) { dfLog(res.error); return; }
    DF.busy = true; DF.cbHide = true;
    var ie = $("df-intent"); if (ie) ie.classList.add("firing");
    var bub = $("sc-bubble"), I0 = res.intent && LD.INTENTS[res.intent.k];
    if (bub && I0) { bub.className = (doorEl().classList.contains("sd-fight") ? "sd-bubble" : "sc-bubble") + " k-attack"; bub.innerHTML = "<b>" + LD.escapeHtml(res.intent.label) + "!</b>" + LD.escapeHtml(LD.moveSay ? LD.moveSay(state.fy.fight || {}, res.intent.k) : I0.say || ""); placeBubble(); }
    DF.say = null; DF.cap = null;
    var cp = $("sc-cap"); if (cp && cp.parentNode) cp.parentNode.removeChild(cp);
    scAttackAnim(res.hit && res.hit.n);
    SFX.play(res.hit.n ? "bad" : "tick");
    setTimeout(function () {
      DF.busy = false;
      state = res.state; persistRun();
      DF.deal = !!(state.fy.fight && !state.fy.fight.done);
      paintFight();
      dfLog(res.hit.text + (res.hit.riders.length ? " " + res.hit.riders.join(" ") : ""));
      var d = [];
      if (state.cash !== prev.cash) d.push((state.cash > prev.cash ? "+$" : "−$") + Math.abs(state.cash - prev.cash) + "M");
      if (state.unrest !== prev.unrest) d.push("Unrest " + signed(state.unrest - prev.unrest));
      if (state.collapse !== prev.collapse) d.push("Collapse " + signed(state.collapse - prev.collapse));
      d.forEach(function (t, i) { dfFloat(t, "bad", ".df-meters", i * 160); });
      if (!d.length && !res.hit.n) dfFloat("Guarded!", "good big", ".df-stage");
      if (res.rumour) dfFloat("The rumour lands: Scrutiny −" + res.rumour, "good big", ".df-scrut", 300);
      if (state.fy.fight.done) fightOver();
    }, reduced() ? 60 : 420);
  }
  function signed(n) { return (n > 0 ? "+" : "−") + Math.abs(n); }
  function settleFight() {
    var cost = LD.fightSettleCost(state);
    if (Date.now() - DF.arm > 3000) {
      DF.arm = Date.now();
      var b = $("df-settle"); if (b) { b.classList.add("armed"); var bd = b.querySelector(".cs-band");
        if (bd) { bd.textContent = "Pay?"; var sm = b.querySelector("small"); if (sm) sm.textContent = "Tap again"; b.setAttribute("aria-label", "Pay $" + cost + "M? Tap again to settle"); } else b.innerHTML = "<b>Pay $" + cost + "M?</b><small>Tap again to settle</small>"; }
      return;
    }
    DF.arm = 0;
    var res = LD.fightSettle(state);
    if (!res.ok) { SFX.play("bad"); dfLog(res.error); return; }
    state = res.state; persistRun();
    SFX.play("coin");
    paintFight();
    fightOver();
  }
  function fightOver() {
    var d = state.fy.fight && state.fy.fight.done; if (!d) return;
    SFX.play(d.win ? "win" : d.settled ? "coin" : "bad");
    /* the hand and the discard go back onto the pile */
    var pl = $("df-deck"); if (pl) { pl.classList.remove("landed"); void pl.offsetWidth; pl.classList.add("landed"); }
    pennyEmit("fight-done");
  }
  function closeFight() {
    var res = LD.fightClose(state);
    if (!res.ok) { flash(res.error); return; }
    state = res.state; persistRun();
    if (state.fy.reward) {
      /* the bay folds away and the reward is picked over the live run screen (no reward room) */
      var from = DF.start; hideDoor(); renderDesk(from); DF.start = state;
      openReward();
    }
    else finishDoor();
    pennyEmit("reward-open");
  }
  function finishDoor() {
    var from = DF.start; DF.start = null;
    /* a fight that ends the run (the rung-10 meeting won from a resumed save, or a boss that decides the year) goes straight to the end screen, never an ended desk with no way on */
    if (state && state.ended) { hideDoor(); if (!endInfo()) recordEnding(); showEnd(); return; }
    hideDoor(); renderDesk(from);
    if (state && state.fy && state.fy.lastFight && state.fy.lastFight.q === state.turn) officeReact(state.fy.lastFight.win ? "glee" : "shock");
    fyNext(700);
  }
  function openReward() {
    if (PN.mode === "tip") pennyCloseTip();
    if (!state.fy.reward) { finishDoor(); return; }
    if (!DF.start) DF.start = state;
    RW = { sel: null, shredding: false, upgrading: false, replaceItem: false, replaceFor: null };
    var r = state.fy.reward;
    if (r.item) codexMark([r.item], false);
    if (r.asset) codexMark(r.asset, false);
    paintReward();
    SFX.play(r.rare ? "rare" : "loot");
    setTimeout(function () { if (doorOpen() && PN.mode !== "tour") pennyTip("reward"); }, 600);
  }
  function rwAct(a, onNeed) {
    var res = LD.fyReward(state, a);
    if (!res.ok) { if (res.needReplace && onNeed) { onNeed(); return null; } SFX.play("bad"); flash(res.error); return null; }
    state = res.state; persistRun();
    RW = { sel: null, shredding: false, upgrading: false, replaceItem: false, replaceFor: null };
    return res;
  }
  /* Discover pick: the chosen card flies to the deck pile, an asset to its frame on the office wall, an item to the
     briefcase. When it was the last pick the veil lifts while it flies. */
  var rwBusy = false; /* a pick is flying or the veil is lifting: further taps on the old choices are ignored */
  function rwLand(target) {
    var land = typeof target === "string" ? document.querySelector(target) : target;
    if (!land) return;
    land.classList.remove("landed"); void land.offsetWidth; land.classList.add("landed");
  }
  function rwFly(src, target, done) {
    rwBusy = true;
    var tgt = typeof target === "string" ? document.querySelector(target) : target, last = !state.fy.reward, d = doorEl();
    if (last && d) d.classList.add("lifting");
    if (!src || !tgt || reduced()) { done(); rwLand(target); return; }
    var a = src.getBoundingClientRect(), b = tgt.getBoundingClientRect();
    if (!a.width || !b.width) { done(); rwLand(target); return; }
    var c = src.cloneNode(true); c.removeAttribute("id"); c.classList.remove("sel"); c.classList.add("disc-fly");
    c.style.left = a.left + "px"; c.style.top = a.top + "px"; c.style.width = a.width + "px"; c.style.height = a.height + "px";
    document.body.appendChild(c);
    src.style.visibility = "hidden";
    if (d) d.classList.add("picking");
    var sc = Math.max(0.12, Math.min(b.width / a.width, b.height / a.height));
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      c.classList.add("go");
      c.style.transform = "translate(" + (b.left + b.width / 2 - a.left - a.width / 2).toFixed(1) + "px," + (b.top + b.height / 2 - a.top - a.height / 2).toFixed(1) + "px) scale(" + sc.toFixed(3) + ") rotate(-6deg)";
    }); });
    setTimeout(function () {
      if (c.parentNode) c.parentNode.removeChild(c); if (d) d.classList.remove("picking");
      done();
      rwLand(target);
    }, 620);
  }
  function wallSlot() { return document.querySelector(".desk .office .of-wallart i.empty") || document.querySelector(".desk .office .of-wallart") || "#btn-portfolio"; }
  function paintReward() {
    rwBusy = false;
    if (!state.fy.reward) { pennyEmit("reward-done"); finishDoor(); return; }
    showDoor(LD.renderReward(state, RW), "rw-mode");
    var root = doorEl();
    function on(id, fn) { var n = $(id); if (n) n.addEventListener("click", function () { if (rwBusy) return; tick(); fn(); }); }
    function each(sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), function (n) { n.addEventListener("click", function () { if (rwBusy) return; tick(); fn(n); }); }); }
    on("rw-keep", function () { var src = root.querySelector(".rw-item"); var r = rwAct({ kind: "item", keep: true }, function () { RW.replaceItem = true; paintReward(); }); if (r) { SFX.play("item"); codexMark([r.item.id], true); rwFly(src, "#btn-portfolio", paintReward); } });
    on("rw-sell", function () { if (rwAct({ kind: "item", keep: false })) { SFX.play("coin"); paintReward(); } });
    each("[data-isell]", function (n) { var r = rwAct({ kind: "item", keep: true, replace: n.getAttribute("data-isell") }); if (r) { SFX.play("item"); paintReward(); } });
    each("[data-asset]", function (n) {
      var id = n.getAttribute("data-asset");
      if (LD.fySlotsUsed(state) >= state.fy.cap) { RW.replaceFor = id; paintReward(); return; }
      var slot = wallSlot();
      var r = rwAct({ kind: "asset", id: id }); if (r) { SFX.play("rare"); codexMark([id], true); rwFly(n, slot, paintReward); }
    });
    each("[data-areplace]", function (n) { var id = RW.replaceFor; var r = rwAct({ kind: "asset", id: id, replace: n.getAttribute("data-areplace") }); if (r) { codexMark([id], true); SFX.play("rare"); paintReward(); } });
    on("rw-apass", function () { if (rwAct({ kind: "assetPass" })) paintReward(); });
    each("[data-card]", function (n) { RW.sel = n.getAttribute("data-card"); paintReward(); var t = $("rw-take"); if (t) try { t.focus({ preventScroll: true }); } catch (x) {} });
    on("rw-take", function () { if (!RW.sel) return; var src = root.querySelector('[data-card="' + RW.sel + '"]'); var r = rwAct({ kind: "card", id: RW.sel }); if (r) { SFX.play("item"); var toCase = !!(LD.seatedOn && LD.seatedOn(state)); if (toCase) PF.landed = true; rwFly(src, toCase ? "#btn-portfolio" : "#run-deck", paintReward); } });
    on("rw-skip", function () { if (rwAct({ kind: "skip" })) { rwBusy = true; SFX.play("coin"); if (!state.fy.reward) doorEl().classList.add("lifting"); setTimeout(paintReward, reduced() ? 0 : 260); } });
    on("rw-shred", function () { RW.shredding = true; paintReward(); });
    on("rw-upg", function () { RW.upgrading = true; paintReward(); });
    on("rw-reroll", function () { if (rwAct({ kind: "reroll" })) paintReward(); });
    on("rw-back", function () { RW = { sel: null, shredding: false, upgrading: false, replaceItem: false, replaceFor: null }; paintReward(); });
    each("[data-shred]", function (n) { var u = +n.getAttribute("data-shred"); var why = LD.shredBlock(state, u); if (why) { SFX.play("bad"); flash(why); return; } if (rwAct({ kind: "shred", u: u })) { SFX.play("bad"); paintReward(); } });
    each("[data-upg]", function (n) { var u = +n.getAttribute("data-upg"); var why = LD.upgradeBlock(state, u); if (why) { SFX.play("bad"); flash(why); return; } if (rwAct({ kind: "upgrade", u: u })) { SFX.play("rare"); paintReward(); } });
  }
  /* Deck view: a collection, so it may scroll. Fire fixers, spend free shreds and upgrade tokens. */
  var DK = { mode: "" };
  function openDeck(mode) {
    DK.mode = typeof mode === "string" ? mode : "";
    var f = state.fy, inFight = !!(f.fight && !f.fight.done), atReward = !!f.reward;
    var acts = "";
    if (!inFight && !atReward && f.freeShreds > 0) acts += '<button class="btn" id="dk-shred">' + (DK.mode === "shred" ? "Stop shredding" : "Free shred (" + f.freeShreds + ")") + "</button>";
    if (!inFight && f.upTokens > 0) acts += '<button class="btn" id="dk-upg">' + (DK.mode === "upgrade" ? "Stop upgrading" : "Upgrade (" + f.upTokens + ")") + "</button>";
    acts += '<button class="btn btn-coral" id="dk-close">Close</button>';
    showFy(LD.renderDeck(state, { mode: DK.mode }), acts, function () {
      $("dk-close").addEventListener("click", function () { tick(); hideOverlay(); if (!doorOpen()) renderDesk(); });
      var s = $("dk-shred"); if (s) s.addEventListener("click", function () { tick(); openDeck(DK.mode === "shred" ? "" : "shred"); });
      var u = $("dk-upg"); if (u) u.addEventListener("click", function () { tick(); openDeck(DK.mode === "upgrade" ? "" : "upgrade"); });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-fire]"), function (b) {
        b.addEventListener("click", function () {
          tick();
          if (inFight) { flash("Not in the middle of a fight."); return; }
          var x = LD.fixerById(b.getAttribute("data-fire"));
          if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Sure? Cards leave"; return; }
          var res = LD.fyFire(state, x.id); if (!res.ok) { flash(res.error); return; }
          state = res.state; persistRun(); SFX.play("bad"); openDeck(DK.mode);
        });
      });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-dk]"), function (b) {
        b.addEventListener("click", function () {
          tick();
          var uu = +b.getAttribute("data-dk");
          var res = DK.mode === "shred" ? LD.fyReward(state, { kind: "shred", u: uu }) : LD.fyReward(state, { kind: "upgrade", u: uu });
          if (!res.ok) { SFX.play("bad"); flash(res.error); return; }
          state = res.state; persistRun(); SFX.play(DK.mode === "shred" ? "bad" : "rare");
          var f2 = state.fy; openDeck((DK.mode === "shred" && f2.freeShreds > 0) || (DK.mode === "upgrade" && f2.upTokens > 0) ? DK.mode : "");
        });
      });
    });
    $("overlay").classList.add("deck-mode");
  }

  function openOfficeExplain() {
    showFy(LD.officeExplain(state), '<button class="btn btn-coral" id="of-ex-close">Close</button>', function () {
      $("of-ex-close").addEventListener("click", function () { tick(); hideOverlay(); });
      $("overlay").onclick = function (e) { if (e.target === $("overlay")) { tick(); hideOverlay(); } };
    }, true);
  }
  function openProspectus(tab, sel) {
    var guide = screen !== "desk";
    showFy((guide ? '<div class="gb-spine" aria-hidden="true"><span>Guidebook</span></div>' : "") + LD.renderProspectus(loadMeta(), { tab: tab, sel: sel }), '<button class="btn btn-coral" id="pr-close">' + (guide ? "Close the guidebook" : "Close") + "</button>", function () {
      if (guide) $("overlay").classList.add("guide-mode");
      $("pr-close").addEventListener("click", function () { tick(); hideOverlay(); });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-ptab]"), function (b) { b.addEventListener("click", function () { tick(); openProspectus(b.getAttribute("data-ptab")); }); });
      Array.prototype.forEach.call(document.querySelectorAll("#overlay [data-psel]"), function (b) { b.addEventListener("click", function () { tick(); openProspectus(tab, b.getAttribute("data-psel")); }); });
    }, true);
  }
  /* Office: executive reactions and the door */
  function officeReact(kind) {
    var room = document.querySelector(".desk .office .of-room"); if (!room) return;
    room.classList.remove("react-glee", "react-shock"); void room.offsetWidth; room.classList.add("react-" + kind);
    setTimeout(function () { room.classList.remove("react-" + kind); }, 1800);
    if (LD.O4) LD.O4.react(kind);
  }
  var KN = { last: 0, q: null };
  function knockNow() {
    if (!state || !state.fy || state.ended) return;
    var door = document.querySelector(".desk .office .of-door"), sd = !door && document.querySelector("#screen-desk .desk.sd");
    if (!door && !sd) return;
    var lv = LD.doorLevel(state);
    if (door) {
      door.classList.remove("knocking"); void door.offsetWidth; door.classList.add("knocking");
      setTimeout(function () { door.classList.remove("knocking"); }, 700);
    } else seatKnock(sd, lv);
    if (LD.O4) LD.O4.knock(lv);
    /* the island (Now): nobody knocks, the radio crackles */
    SFX.play(sd && LD.seatIslandEra && LD.seatIslandEra(state) ? "radio" : "knock", lv);
    KN.last = Date.now();
  }
  /* the seated desk has no office door element: the knock lands on the painted door behind the visitor's chair */
  function seatKnock(sd, lv) {
    var k = sd.querySelector(".sd-knock");
    if (!k) { k = document.createElement("span"); k.className = "sd-knock"; k.setAttribute("aria-hidden", "true"); sd.appendChild(k); k.addEventListener("animationend", function () { k.classList.remove("show"); }); }
    var isl = LD.seatIslandEra && LD.seatIslandEra(state);
    k.textContent = isl ? LD.SEAT_RADIO[lv] : lv >= 3 ? "BANG BANG!" : lv >= 2 ? "KNOCK KNOCK" : "tap tap";
    k.setAttribute("data-lv", String(lv)); k.classList.toggle("is-radio", !!isl);
    /* a set with its own painted door (Imani's rooms): the knock lands on that glass, the figure behind it flinches.
       The island (Now): no door to knock on; the radio crackle sits on the window the threat shows through */
    var S = LD.seatEraSet ? LD.seatEraSet(state) : null, dr = isl ? null : S && S.door, iw = isl ? LD.seatIslandWin(state) : null;
    var dp = iw ? [iw[0] + iw[2] * 0.5, iw[1] + iw[3] * 0.33] : dr ? [dr[0] + dr[2] / 2, dr[1] + dr[3] * 0.32] : [362, 300];
    if (iw) dr = iw;
    var q = LD.seatToScreen(LD.seatFrame(window.innerWidth, window.innerHeight), dp[0], dp[1]), r = sd.getBoundingClientRect(), top = 64;
    var dn = dr && sd.querySelector(".sd-door");
    if (dn) { dn.classList.remove("is-knock"); void dn.offsetWidth; dn.classList.add("is-knock"); }
    /* on the door, but always clear of the HUD and the quarter ribbon */
    Array.prototype.forEach.call(sd.querySelectorAll(".sd-hud, .sd-ribbon"), function (e) { var b = e.getBoundingClientRect(); if (b.height && b.top < r.top + r.height * 0.4) top = Math.max(top, b.bottom - r.top + 26); });
    /* a door painted near the plate's edge can sit off a phone's crop: keep the word on screen, on the door's side */
    var kx = q[0] - r.left;
    if (dr) { var c0 = 0, c1 = r.width; if (LD.seatLandscape(window.innerWidth, window.innerHeight)) { var cl = LD.seatColumn(window.innerWidth, window.innerHeight); c0 = cl[0] - r.left; c1 = cl[1] - r.left; } var hw = Math.max(60, (k.offsetWidth || 160) * 0.55 + 10); kx = Math.max(c0 + hw, Math.min(c1 - hw, kx)); }
    k.style.left = Math.round(kx) + "px"; k.style.top = Math.round(Math.max(top, q[1] - r.top)) + "px";
    k.classList.remove("show"); void k.offsetWidth; k.classList.add("show");
    clearTimeout(KN.st); KN.st = setTimeout(function () { k.classList.remove("show"); }, 1100);
  }
  setInterval(function () {
    if (screen !== "desk" || !state || state.ended || !state.fy || document.hidden) return;
    if ($("overlay").classList.contains("on") || closing || doorOpen() || FI.on) return;
    if (LD.doorQuiet(state)) return;
    var lv = LD.doorLevel(state), every = [0, 18000, 10000, 6000][lv];
    if (KN.q !== state.turn) { KN.q = state.turn; if (Date.now() - KN.last > 2500) setTimeout(knockNow, 1200); return; }
    if (every && Date.now() - KN.last > every) knockNow();
  }, 1000);
  LD.knockNow = knockNow;
  LD.SEAT_RADIO = ["kssh\u2026", "kssh\u2026 kssh\u2026", "\u2026mainland\u2026 KSSH", "MAYDAY \u2014 KSSHH!"];
  function showBossCard(q, after) {
    showFy(LD.renderBossCard(state, q, "intro"), '<button class="btn btn-coral" id="fy-boss-ok">Understood</button>', function () {
      $("fy-boss-ok").addEventListener("click", function () { tick(); hideOverlay(); if (after) after(); });
      bindExplain($("overlay"), function () { showBossCard(q, after); });
      $("fy-boss-ok").focus();
    }, true);
  }
  function showActIntro() {
    var f = state.fy;
    var act = f.actIntro;
    f.actIntro = 0;
    persistRun();
    var q = [4, 8, f.rules.finalQ][act - 1];
    showBossCard(q, function () {
      if (PN.pendingOffer) { PN.pendingOffer = false; pennyStart({ offer: true }); }
      else if (act === 1) pennyTip("boss");
      fyNext(500);
    });
  }
  function showBossConfirm() {
    var info = LD.bossInfo(state, state.turn);
    var acts;
    if (info.choice) {
      var can = state.cash >= info.ask;
      acts = '<button class="btn btn-coral" id="fy-b-pay"' + (can ? "" : " disabled") + ">" + (can ? LD.escapeHtml(info.beat) + " · end quarter" : "Need $" + info.ask + "M to pay") + "</button>" +
        '<button class="btn btn-danger" id="fy-b-refuse">Refuse · ' + LD.escapeHtml(info.miss) + "</button>";
    } else {
      acts = '<button class="btn btn-coral" id="fy-b-go">' + (info.final ? "Face the Reckoning · end the year" : info.id === "crash" ? "Ride out the crash · end quarter" : "Face the strike · end quarter") + "</button>";
    }
    acts += '<button class="btn btn-ghost" id="fy-b-wait">Not yet</button>';
    showFy(LD.renderBossCard(state, state.turn, "confirm"), acts, function () {
      function go(choice) { tick(); hideOverlay(); endQuarter({ confirmed: true, bossChoice: choice }); }
      var p = $("fy-b-pay"); if (p) p.addEventListener("click", function () { go("pay"); });
      var r = $("fy-b-refuse"); if (r) r.addEventListener("click", function () { go("refuse"); });
      var g = $("fy-b-go"); if (g) g.addEventListener("click", function () { go(null); });
      $("fy-b-wait").addEventListener("click", function () { tick(); hideOverlay(); });
      bindExplain($("overlay"), showBossConfirm);
    }, true);
    SFX.play("boss");
  }
  /* Tap-to-explain: [data-explain] opens a sheet; Back returns to where you were. */
  function bindExplain(root, back, ctx) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll("[data-explain]"), function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation(); tick();
        var kind = b.getAttribute("data-explain");
        var ret = back || (kind === "liabilities" ? paintDraft : null);
        showFy(LD.explainHtml(kind, ctx || state || { rating: currentRating(loadMeta()) }), '<button class="btn btn-coral" id="fy-ex-back">' + (ret ? "Back" : "Close") + "</button>", function () {
          $("fy-ex-back").addEventListener("click", function () { tick(); if (ret) ret(); else hideOverlay(); });
        }, true);
      });
    });
  }
  function bindBossLinks(root) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll("[data-boss-q]"), function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); tick(); showBossCard(+b.getAttribute("data-boss-q")); });
    });
  }
  var phoneRingT = 0;
  function armPhoneRing(on) {
    if (phoneRingT) { clearInterval(phoneRingT); phoneRingT = 0; }
    if (on === false) return;
    if (!(state && state.fy && state.fy.memo)) return;
    if ($("overlay") && $("overlay").classList.contains("on")) return;
    if (doorOpen && doorOpen()) return;
    function burst() {
      if (reduced()) return;
      try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch (e) {}
    }
    burst();
    phoneRingT = setInterval(function () {
      if (!(state && state.fy && state.fy.memo) || ($("overlay") && $("overlay").classList.contains("on")) || (doorOpen && doorOpen())) {
        if (phoneRingT) { clearInterval(phoneRingT); phoneRingT = 0; }
        return;
      }
      burst();
    }, 3000);
  }
  function bindFyDesk() {
    var pf = $("btn-portfolio");
    if (pf) pf.addEventListener("click", function (e) { e.stopPropagation(); tick(); if (doorOpen()) return; openPortfolio(false); });
    var bd = $("btn-deck"); if (bd) bd.addEventListener("click", function (e) { e.stopPropagation(); tick(); openDeck(); });
    var rdk = $("run-deck"); if (rdk) rdk.addEventListener("click", function (e) { e.stopPropagation(); tick(); openDeck(); });
    var ph = $("btn-phone"); if (ph) ph.addEventListener("click", function (e) { e.stopPropagation(); tick(); if (doorOpen()) return; if (state.fy.memo) openMemo(); else railTip(ph, "No calls right now. When it rings, the call waits here."); });
    if (state && state.fy && state.fy.memo && !($("overlay") && $("overlay").classList.contains("on"))) armPhoneRing(); else armPhoneRing(false);
    var room = document.querySelector(".desk .office .of-room");
    if (room) { room.setAttribute("role", "button"); room.setAttribute("tabindex", "0"); room.setAttribute("aria-label", "Your office: tap to read the room");
      room.addEventListener("click", function (e) { e.stopPropagation(); tick(); openOfficeExplain(); });
      room.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tick(); openOfficeExplain(); } }); }
    var cg = document.querySelector(".desk .office > .m-cash");
    if (cg) cg.addEventListener("click", function (e) { e.stopPropagation(); tick(); openOfficeExplain(); });
    bindBossLinks($("rail-wrap"));
  }

  function openMenu() {
    showOverlay("Menu", "<p class='muted'>Seed " + LD.escapeHtml(String(state.seedLabel)) + " · Q" + state.turn + "</p>",
      '<button class="btn btn-coral" id="mn-resume">Resume</button>' +
      '<button class="btn" id="mn-penny">Replay Penny\'s tour</button>' +
      '<button class="btn" id="mn-how">How to play</button>' +
      '<button class="btn" id="mn-sound">' + SFX.label() + "</button>" +
      '<button class="btn" id="mn-title">Save &amp; exit to title</button>' +
      '<button class="btn btn-danger" id="mn-abandon">Abandon run</button>',
      function () {
        $("mn-resume").addEventListener("click", function () { tick(); hideOverlay(); });
        $("mn-how").addEventListener("click", function () { tick(); hideOverlay(); openHowTo(true); });
        $("mn-penny").addEventListener("click", function () { tick(); hideOverlay(); pennyStart(); });
        $("mn-sound").addEventListener("click", function () { SFX.toggle(); tick(); this.textContent = SFX.label(); });
        $("mn-title").addEventListener("click", function () { tick(); persistRun(); show("title"); renderTitle(); });
        $("mn-abandon").addEventListener("click", function () {
          tick();
          state = null;
          clearMidRun();
          hideOverlay();
          show("title");
          renderTitle();
        });
      });
  }

  function showEvacConfirm() {
    showOverlay(
      "Seal the bunker now?",
      LD.evacConfirmBody(state),
      '<button class="btn btn-danger" id="ov-seal">Seal now</button><button class="btn btn-ghost" id="ov-wait">Keep working</button>',
      function () {
        $("overlay").classList.add("evac-mode");
        var why = $("evac-why");
        if (why) why.addEventListener("click", function () { tick(); var ov = $("overlay"); ov.classList.toggle("evac-why-on"); why.textContent = ov.classList.contains("evac-why-on") ? "◂ Back to the rooms" : "ⓘ Why rooms fail"; });
        $("ov-seal").addEventListener("click", function () {
          tick();
          var res = LD.attemptEvacuation(state);
          if (!res.ok) { hideOverlay(); flash(res.error); return; }
          state = res.state;
          recordEnding();
          showSealed();
        });
        $("ov-wait").addEventListener("click", function () { tick(); hideOverlay(); });
      }
    );
  }

  /* ---------- Phase 4: the ending (five beats on six plates, after the rung-10 win; once per executive, replayable) ---------- */
  function endingSeen(ex) { try { return !!(loadMeta().endingSeen || {})[ex] || localStorage.getItem("lastDividend.endingSeen." + ex) === "1"; } catch (e) { return false; } }
  function markEndingSeen(ex) {
    try { localStorage.setItem("lastDividend.endingSeen." + ex, "1"); } catch (e) {}
    try { var m = loadMeta(); m.endingSeen = m.endingSeen || {}; m.endingSeen[ex] = true; if (typeof saveMeta === "function") saveMeta(m); } catch (e) {}
  }
  function addEndingLink() {
    if (!(LD.endingDue && LD.endingDue(state, true))) return;
    var host = $("screen-end"); if (!host || host.querySelector("#ld-end-watch")) return;
    var acts = host.querySelector(".ld-acts"), b = document.createElement("button"); b.type = "button"; b.id = "ld-end-watch"; b.textContent = "Watch the ending";
    b.className = acts ? "ld-btn ghost ld-end-watch" : "btn ld-end-watch";
    b.addEventListener("click", function () { tick(); playEnding(state, function () {}); });
    if (acts) acts.insertBefore(b, acts.firstChild.nextSibling); else host.appendChild(b);
  }
  function playEnding(st, done, from) {
    var beats = LD.endingBeats(st), i = Math.max(0, Math.min(beats.length - 1, from | 0)), old = document.getElementById("ld-ending"); if (old) old.remove();
    var el = document.createElement("div"); el.id = "ld-ending"; el.className = "ld-ending"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "The ending");
    document.body.appendChild(el);
    beats.forEach(function (b) { var im = new Image(); im.src = b.plate; });
    function finish() { markEndingSeen(st.executiveId); el.classList.remove("on"); setTimeout(function () { el.remove(); done && done(); }, 450); }
    function paint() {
      var b = beats[i];
      el.innerHTML = '<img class="ld-end-plate" alt="" src="' + b.plate + '"><div class="ld-end-shade"></div>' +
        '<button type="button" class="ld-end-skip">Skip</button>' +
        '<div class="ld-end-text"><p>' + b.text.map(function (t) { return LD.escapeHtml(t); }).join("</p><p>") + "</p>" +
        (b.button ? '<button type="button" class="btn primary ld-end-go">' + LD.escapeHtml(b.button) + "</button>" : '<span class="ld-end-tap">Tap to continue ›</span>') + "</div>" +
        '<div class="ld-end-dots">' + beats.map(function (_, k) { return "<i" + (k === i ? ' class="on"' : "") + "></i>"; }).join("") + "</div>";
      el.classList.remove("in"); void el.offsetWidth; el.classList.add("on", "in");
      el.querySelector(".ld-end-skip").addEventListener("click", function (e) { e.stopPropagation(); tick(); finish(); });
      var go = el.querySelector(".ld-end-go"); if (go) go.addEventListener("click", function (e) { e.stopPropagation(); tick(); next(); });
    }
    function next() { if (i >= beats.length - 1) { finish(); return; } i++; paint(); }
    el.addEventListener("click", function () { if (!beats[i].button) next(); });
    paint();
  }
  LD.qaEnding = function (st) { playEnding(st || state, function () {}); };
  function showEnd() {
    show("end");
    endLetter = false;
    paintEnd();
  }
  /* ---------- End of run: the animated recap (first view), then its final page ---------- */
  var RECAP_KEY = "lastDividend.recapSeen", recapMode = null, recapPlayer = null;
  function recapKey() { return [state.executiveId, state.seed, state.turn, state.ending && state.ending.reason].join(":"); }
  function recapSeen() { try { return localStorage.getItem(RECAP_KEY) === recapKey(); } catch (e) { return false; } }
  function markRecapSeen() { try { localStorage.setItem(RECAP_KEY, recapKey()); } catch (e) {} }
  function reducedMotion() { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function endInfo() { return lastEnd && lastEnd.seed === state.seed && lastEnd.turn === state.turn ? lastEnd : null; }
  function paintEnd() {
    hideLevelUpToast();
    if (recapPlayer) { recapPlayer.end = function () {}; recapPlayer = null; }
    var meta = loadMeta();
    var info = endInfo();
    if (state && state.ladder && LD.renderLadderEnd) {
      if (LD.endingDue && LD.endingDue(state) && !endingSeen(state.executiveId)) { playEnding(state, function () { paintLadderEnd(info); addEndingLink(); }); return; }
      paintLadderEnd(info); addEndingLink(); return;
    }
    if (endLetter) {
      $("screen-end").innerHTML = LD.renderEnd(state, { payout: info ? info.payout : null, newRating: info ? info.newRating : null, meta: meta, letter: true, xp: info ? info.xp : null });
      $("screen-end").classList.remove("rc-host");
      var brs = $("btn-end-result");
      if (brs) brs.addEventListener("click", function () { tick(); endLetter = false; recapMode = "final"; paintEnd(); });
      bindEndButtons();
      setTimeout(function () { if (screen === "end") pennyTip("dividends"); }, 200);
      return;
    }
    var d = LD.recapData(state, info || {}, meta);
    var tpl = LD.recapTemplate(state.executiveId, d.era);
    var mode = recapMode || (DEBUG_RECAP && DEBUG_RECAP.final ? "final" : DEBUG_RECAP ? "play" : recapSeen() || reducedMotion() ? "final" : "play");
    recapMode = null;
    var host = $("screen-end");
    host.classList.add("rc-host");
    host.innerHTML = LD.renderRecap(d, tpl, { final: mode === "final" });
    if (LD.recapScrollCue) LD.recapScrollCue(host);
    if (info && !info.soundDone && mode === "final") { info.soundDone = true; SFX.play(d.win ? "win" : "lose"); }
    var fontsReady = LD.recapLoadFonts(tpl);
    bindEndButtons();
    var rp = $("btn-replay");
    if (rp) rp.addEventListener("click", function () { tick(); recapMode = "play"; paintEnd(); });
    if (mode === "play") {
      if (info) info.soundDone = true;
      markRecapSeen();
      var go = function () {
        if (screen !== "end" || !host.querySelector("#rc")) return;
        recapPlayer = LD.playRecap(host, d, { clack: tpl.skin === "wire", sfx: function (n) { SFX.play(n); }, onEnd: function () { recapPlayer = null; } });
        LD._recap = recapPlayer;
      };
      var started = false, once = function () { if (!started) { started = true; go(); } };
      fontsReady.then(once); setTimeout(once, 450);
    }
  }
  function bindEndButtons() {
    var bl = $("btn-letter");
    if (bl) bl.addEventListener("click", function () { tick(); endLetter = true; paintEnd(); });
    $("btn-end-board").addEventListener("click", function () { tick(); openBoardroom("end"); });
    $("btn-again").addEventListener("click", function () {
      tick();
      if (DEBUG_RECAP) { DEBUG_RECAP = null; try { history.replaceState(null, "", location.pathname); } catch (e) {} }
      selectedExec = state.executiveId;
      selectedRating = state.rating | 0;
      seedDraft = "";
      startRun();
    });
    $("btn-title").addEventListener("click", function () {
      tick();
      if (DEBUG_RECAP) { DEBUG_RECAP = null; try { history.replaceState(null, "", location.pathname); } catch (e) {} }
      show("title");
      renderTitle();
    });
  }

  /* Debug/test: ?recap=reid&end=lose|win&era=1|2|3[&reason=unfinished|failed-systems][&final=1][&lvup=1][&lv3=0-4] opens a sample recap. Never saves. */
  var DEBUG_RECAP = null;
  function demoRecap() {
    var q = null;
    try { q = new URLSearchParams(location.search); } catch (e) { return false; }
    var ex = q.get("recap"); if (!ex || !LD.execById(ex) || LD.execById(ex).id !== ex) return false;
    var win = q.get("end") === "win", era = Math.max(1, Math.min(3, +q.get("era") || (win ? 3 : 2)));
    if (win) era = 3;
    var reason = win ? "evacuated" : q.get("reason") || "unrest";
    var turn = era === 1 ? 3 : era === 2 ? 6 : win ? 11 : 10;
    var st = LD.createRun({ seed: "recap-demo-" + era, executiveId: ex, rating: 0, perks: [], packs: [], level: 1 });
    st.turn = turn;
    st.track = { v: 1, q: [], eraQ: { 1: 1 }, deals: [] };
    if (turn >= 5) st.track.eraQ[2] = 5;
    if (turn >= 9) st.track.eraQ[3] = 9;
    for (var t = 1; t <= turn; t++) st.track.q.push({ t: t, cash: 30 + t * 4, unrest: Math.min(100, 14 + t * (win ? 6 : 14)), collapse: 20 + t * 7 });
    st.track.deals = [{ q: 1, id: "demo1", title: "Blackout Insurance", cash: 18 }, { q: 2, id: "demo2", title: "Divert the Filters", cash: 26 }, { q: Math.min(turn, 4), id: "demo3", title: "Sell the Reserves", cash: 12 }];
    var F = st.fy || (st.fy = {});
    F.fates = { dunn: { how: "paid", out: "bought", q: 1, act: 1 }, mickey: { how: "crushed", out: "exposed", q: 2, act: 1 }, june: { how: "walked", out: "walked", q: 3, act: 1 } };
    if (era === 2) { F.fates.dunn.q = 2; F.fates.mickey.q = 3; F.fates.june.q = 4; }
    if (era === 3) { F.fates.dunn.q = 2; F.fates.mickey.q = 3; F.fates.june.q = 4; F.fates.delacroix = { how: "paid", out: "reconciled", q: 7, act: 2 }; }
    F.bosses = era >= 2 ? 1 : 0;
    LD.SYSTEMS.forEach(function (s, i) { st.bunker[s.id].level = win ? 2 : i < 2 ? 2 : i === 2 ? 1 : 0; st.bunker[s.id].quality = "sound"; });
    if (!win && reason === "failed-systems") LD.SYSTEMS.forEach(function (s) { st.bunker[s.id].level = 2; st.bunker[s.id].quality = "cheap"; });
    var END = {
      unrest: { kind: "lose", reason: "unrest", title: "The street is in the lobby", body: "The board is still in session. You do not reach the car." },
      unfinished: { kind: "lose", reason: "unfinished", title: "The countdown expired in an unfinished room", body: "Collapse reached 100 before the bunker was ready." },
      "failed-systems": { kind: "lose", reason: "failed-systems", title: "The cheapest filters failed first", body: "You sealed on time. The bargain work did not hold." },
      evacuated: { kind: "win", reason: "evacuated", title: "The doors close on time", body: "Air, water, power, and food all hold. The last dividend is silence." }
    };
    var lv3 = Math.max(0, Math.min(4, +q.get("lv3") || 0)); /* &lv3=N: N rooms overbuilt to Lv 3 (seal bonus) */
    if (win && lv3) LD.SYSTEMS.forEach(function (s, i) { if (i < lv3) st.bunker[s.id].level = 3; });
    st.ending = win && lv3 ? LD.evacuationResult(st) : END[reason] || END.unrest;
    st.unrest = reason === "unrest" ? 100 : 46; st.collapse = reason === "unfinished" ? 100 : win ? 72 : 58; st.cash = 24;
    st.ended = true; st.phase = "ended";
    var meta = loadMeta();
    var applied = LD.applyRunEnd(meta, st);
    var after = applied.meta; after.finished += 1; if (win) after.wins += 1;
    lastEnd = { payout: applied.payout, newRating: applied.newRating, seed: st.seed, turn: st.turn, xp: applied.xp, toastShown: true, soundDone: false };
    if (q.get("lvup") === "1" && lastEnd.xp) { lastEnd.xp = JSON.parse(JSON.stringify(lastEnd.xp)); lastEnd.xp.levelUp = true; lastEnd.xp.before = { level: lastEnd.xp.after.level, into: Math.round((lastEnd.xp.after.need || 100) * 0.7), need: lastEnd.xp.after.need || 100 }; lastEnd.xp.after = { level: lastEnd.xp.after.level + 1, into: 12, need: (lastEnd.xp.after.need || 100) + 20 }; lastEnd.xp.newPerks = [LD.LEVEL_PERKS[1]]; }
    var un = unlockDiff(meta, after, applied, st);
    if (!un.length) un = win ? [{ kind: "seat", name: "Dr. Imani Okoye", text: "Yield & Residue PLC" }, { kind: "rating", name: "AA+", text: "Harder rules" }] : [{ kind: "afford", name: "Media Buy", text: "\u25c8 60 in the Lounge" }];
    lastEnd.unlocks = un;
    state = st;
    DEBUG_RECAP = { final: q.get("final") === "1" };
    show("end");
    endLetter = false;
    paintEnd();
    return true;
  }
  LD.demoRecap = demoRecap;

  function renderHistory() {
    $("screen-history").innerHTML = LD.renderHistory({ meta: loadMeta() });
    $("btn-h-back").addEventListener("click", function () { tick(); show("title"); renderTitle(); });
  }

  function showOverlay(title, body, actions, bind) {
    hideLevelUpToast();
    var ov = $("overlay");
    ov.hidden = false;
    ov.className = "overlay on";
    ov.onclick = null;
    ov.innerHTML = '<div class="panel">' + (title ? "<h2>" + LD.escapeHtml(title) + "</h2>" : "") + body + '<div class="btn-row">' + actions + "</div></div>";
    if (bind) bind();
  }

  function hideOverlay() {
    var ov = $("overlay");
    var wasMemo = ov.classList.contains("memo-mode");
    ov.className = "overlay";
    ov.onclick = null;
    ov.hidden = true;
    ov.innerHTML = "";
    if (wasMemo && !pickup.stage) {
      SD.offhook = false;
      var ph = $("btn-phone"); if (ph) ph.classList.remove("offhook");
    }
  }

  /* Small note beside a side-rail button (no overlay): quiet phone, etc. */
  function railTip(btn, msg) {
    var old = document.getElementById("sr-tip"); if (old) old.remove();
    if (!btn) return;
    var t = document.createElement("div");
    t.id = "sr-tip"; t.className = "sr-tip"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t);
    var r = btn.getBoundingClientRect(), tw = t.getBoundingClientRect();
    t.style.top = Math.max(6, Math.min(window.innerHeight - tw.height - 6, r.top + r.height / 2 - tw.height / 2)) + "px";
    t.style.left = Math.max(6, r.left - tw.width - 10) + "px";
    setTimeout(function () { t.classList.add("out"); }, 1800);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 2300);
  }
  function flash(msg) {
    showOverlay("Cannot do that", "<p>" + LD.escapeHtml(msg || "That action is not available.") + "</p>",
      '<button class="btn btn-coral" id="ov-ok">OK</button>',
      function () { $("ov-ok").addEventListener("click", function () { tick(); hideOverlay(); }); }
    );
  }

  /* ---------- Penny · Onboarding: guided first quarter + one-time contextual tips ---------- */
  var PN = { on: false, mode: null, idx: -1, cur: null, loop: null, typer: null, typed: true, el: null, shownFor: null, scrolled: false, waitSince: 0 };
  var PENNY_FACES = { wink: "penny-wink", excited: "penny-excited", worried: "penny-worried", smug: "penny-smug" };
  function pq(s) { return document.querySelector(s); }
  function pvis(n) { if (!n) return false; var r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function pennyMeta() { var m = loadMeta(); if (!m.penny || typeof m.penny !== "object") m.penny = {}; if (!m.penny.tips || typeof m.penny.tips !== "object") m.penny.tips = {}; return m; }
  function pennySave(fn) { var m = pennyMeta(); fn(m.penny); saveMeta(m); }
  function bunkerOpen() { return !!pq("#overlay.bunker-mode .bk-view"); }
  function reportOpen() { return !!pq("#overlay.report-mode #ov-ok"); }
  function pennyPin() {
    var best = null;
    Array.prototype.forEach.call(document.querySelectorAll(".desk .pin"), function (p) {
      var d = LD.dealById(p.getAttribute("data-deal"));
      if (!best) best = p;
      if (LD.dealKind(d) === "claim" && LD.dealKind(LD.dealById(best.getAttribute("data-deal"))) !== "claim") best = p;
    });
    return best;
  }
  function pennyRoom() {
    var best = null, bestScore = 1e9;
    LD.availableUpgrades(state).forEach(function (u) {
      var n = pq('#overlay .bk-view [data-room="' + u.systemId + '"]');
      if (!n || u.inbound || !(u.canSound || u.canCheap)) return;
      var score = state.bunker[u.systemId].level * 10 + (u.canSound ? 0 : 5);
      if (score < bestScore) { best = n; bestScore = score; }
    });
    return best || pq('#overlay .bk-view [data-room]');
  }
  function isRoom(k) { return !!(k && LD.BUNKER_ROOMS && LD.BUNKER_ROOMS[k]); }
  function clickEl(n) { if (n) n.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
  function pennyCard(kind) {
    if (!state || !state.fy || !state.fy.fight) return null;
    var cs = Array.prototype.slice.call(document.querySelectorAll("#door .df-hand .dc:not(.no), #door .sd-fhand .dc:not(.no)"));
    if (kind === "p") cs = cs.filter(function (c) { return c.querySelector(".dc-p"); });
    return cs[0] || null;
  }

  /* Penny's guided first quarter (rewritten 2026-11-19 for the eras / office hub / door fight / side rail build).
     n = group shown as "n / TOUR_TOTAL". on = event that advances. act = what "Do it for me" does. Targets are the real controls. */
  function pennyExec() { return (state && LD.execById(state.executiveId)) || {}; }
  function pennyEra() { return (LD.ERAS && LD.eraOf && state) ? LD.ERAS[LD.eraOf(state)] : null; }
  /* A target made of several controls: one box around all of them (Penny cuts one hole). */
  function pennyUnion(sel) {
    var ns = Array.prototype.filter.call(document.querySelectorAll(sel), pvis);
    if (!ns.length) return null;
    return { getBoundingClientRect: function () { var L = 1e9, T = 1e9, R = -1e9, B = -1e9; ns.forEach(function (n) { var r = n.getBoundingClientRect(); L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom); }); return { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T }; },
      scrollIntoView: function () {} };
  }
  function fightLive() { return !!(state && state.fy && state.fy.fight && !state.fy.fight.done); }
  var TOUR = [
    { id: "era", n: 1, face: "wink", next: true,
      text: function () { var E = pennyEra(); return "Welcome to Port Calder, <b>" + (E ? E.year + ", " + E.name : "1978") + "</b> ✦ Your climb runs 12 quarters through three eras: <b>1978</b>, <b>2008</b> and <b>today</b>. Each quarter you sign <b>one deal</b> and place <b>one bunker order</b>."; },
      skip: function () { return state.phase !== "deal"; },
      target: function () { return pq("#rail-wrap"); } },
    { id: "pin", n: 2, face: "excited", on: "pin", label: "Pick one for me ▸",
      text: "These glowing pins are this quarter's <b>deals</b>. Tap one to see what it pays… and who pays for it!",
      skip: function () { return state.phase !== "deal"; },
      target: function () { return pennyPin(); },
      act: function () { var t = pennyPin(); if (t) selectDealPin(t.getAttribute("data-deal")); } },
    { id: "preview", n: 2, face: "smug", next: true, back: "pin",
      text: "<b>Now</b> is what lands in your account. <b>Later</b> is the bill, parked on the timeline. And every deal sends someone to your <b>door</b>: the sheet says who.",
      skip: function () { return state.phase !== "deal"; },
      lost: function () { return !sel.deal; },
      target: function () { return pq("#dossier .deal-dz") || pq("#dossier"); }, glow: ".desk .pv-plate, .desk .pv-outline" },
    { id: "sign", n: 2, face: "excited", on: "signed", back: "pin", label: "Sign it for me ▸",
      text: "Love it. Pure synergy! <b>Sign the deal</b>. One signature per quarter, so make it count ♡",
      skip: function () { return state.phase !== "deal"; },
      lost: function () { return !sel.deal; },
      target: function () { return pq("#btn-sign:not([disabled])") || pq("#dossier .dz-choice:not([disabled])"); },
      act: function () { clickEl(pq("#btn-sign:not([disabled])") || pq("#dossier .dz-choice:not([disabled])")); } },
    { id: "door", n: 3, face: "worried", on: "fight-card", label: "Play one for me ▸",
      text: "Knock knock! They're here. Cards cost <b>◆ Influence</b> (3 a round). <b>Pressure</b> knocks down their <b>Scrutiny</b>: hit 0 and you win the room. Tap a <b>Talking Points</b>.",
      skip: function () { return !fightLive(); },
      wait: function () { return !doorOpen(); },
      target: function () { return pennyCard("p") || pq("#door .df-hand"); },
      act: function () { var c = pennyCard("p") || pennyCard(); if (c) clickEl(c); } },
    { id: "intent", n: 3, face: "smug", next: true, back: "door",
      text: function () { return pq("#door .cm-a") ? "The red slip is their <b>intent</b>: what hits your cash, unrest or collapse when the round ends, and what gets through hits your <b>Composure</b> (the bar under your hand). <b>Deniability</b> (No Comment) adds <b>Guard</b>, which cancels it point for point. Tap <b>+</b> for the details." : "The red badge is their <b>intent</b>: what hits your cash, unrest or collapse when the round ends. <b>Deniability</b> (No Comment) adds <b>Guard</b>, which cancels it point for point. The <b>Gallery</b> shows who the room is with."; },
      skip: function () { return !fightLive(); },
      target: function () { return pq("#df-intent"); } },
    { id: "win", n: 3, face: "excited", on: "fight-done", label: "Play for me ▸",
      text: function () { return pq("#df-settle") ? "Finish them! Play more <b>Pressure</b>, <b>Settle</b> (pay cash to make it go away), or <b>End round</b>. Win or lose, the deal still signs. Losing just lets their intent land." : "Finish them! Play more <b>Pressure</b> or <b>End round</b>. There's no settling here. Win or lose, the deal still signs. Losing just lets their intent land."; },
      skip: function () { return !fightLive(); },
      target: function () { return pennyCard("p") || pq("#df-end"); },
      act: function () { var c = pennyCard("p") || pennyCard(); if (c) clickEl(c); else clickEl(pq("#df-end")); } },
    { id: "close", n: 3, face: "wink", on: "reward-open", label: "Close it ▸",
      text: "Done! How you won stamps their portrait, and they remember it later. <b>Close the door</b> for your reward ✧",
      skip: function () { return !(state.fy && state.fy.fight); },
      target: function () { return pq("#df-close"); },
      act: function () { clickEl(pq("#df-close")); } },
    { id: "reward", n: 4, face: "excited", on: "reward-done", label: "Pick for me ▸",
      text: function () { if (pq("#door .rw-item")) return "Loot! An <b>item</b> for your briefcase: keep it for a rainy quarter (the Case button), or sell it for cash. Assets and cards come next."; return pq("#door .rw-assets") ? "Loot! Frame one <b>Asset</b> on your office wall: it pays every quarter (read the small print). Next comes a card: add one, <b>shred</b> one, or skip for cash." : "Your <b>reward</b>: add a card to your deck, <b>shred</b> a weak one, or skip for cash. A lean deck draws its best cards more often!"; },
      skip: function () { return !(state.fy && state.fy.reward); },
      target: function () { return (pq("#door .rw-item") ? pennyUnion("#door .rw-item, #door .rw-foot .btn") : null) || pennyUnion("#door .rw-assets [data-asset]") || pennyUnion("#door .rw-cards [data-card]") || pq("#door .rw-in"); },
      act: function () { var a = pq("#door [data-asset]"); if (a) { clickEl(a); return; } var k = pq("#rw-keep"); if (k) { clickEl(k); return; } var c = pq("#door [data-card]"); if (c) { clickEl(c); setTimeout(function () { clickEl(pq("#rw-take")); }, 80); } } },
    { id: "bunker", n: 5, face: "wink", on: "bunker-open", label: "Open it ▸",
      text: function () { var x = pennyExec(); return "Back at the desk. That hatch on the side is your way down to <b>" + LD.escapeHtml(x.compound || "your bunker") + "</b>. One bunker order per quarter: open it up!"; },
      skip: function () { return (LD.isHouse && LD.isHouse(state)) || state.phase !== "bunker" || state.bunkerActedThisTurn; },
      wait: function () { return bunkerOpen() || !!pq("#overlay.on") || doorOpen(); },
      target: function () { return pq("#bunker-card"); },
      act: function () { clickEl(pq("#bunker-card")); } },
    { id: "room", n: 5, face: "excited", on: "room", back: "bunker", label: "Pick for me ▸",
      text: "Four rooms: <b>Air, Water, Power, Food</b>. The doors only close for you once all four work. Tap a room ✧",
      skip: function () { return state.bunkerActedThisTurn || (bk.focus && isRoom(bk.focus) && bunkerOpen()); },
      lost: function () { return !bunkerOpen(); },
      target: function () { return pennyRoom(); },
      act: function () { clickEl(pennyRoom()); } },
    { id: "order", n: 5, face: "worried", on: "built", back: "room", label: "Order it for me ▸",
      text: "<b>Sound</b> work costs more and <i>holds</i>. <b>Discount</b> is cheaper… but at Lv 2 it cracks at sealing unless you hire an engineer or reach Lv 3. Ehehe… choose wisely!",
      skip: function () { return state.bunkerActedThisTurn; },
      lost: function () { return !bunkerOpen() || !bk.focus || !isRoom(bk.focus); },
      target: function () { return pq("#bk-panel .bp-buy") || pq("#bk-panel"); },
      act: function () { clickEl(pq('#bk-panel [data-up][data-q="sound"]:not([disabled])') || pq("#bk-panel [data-up]:not([disabled])")); } },
    { id: "office", n: 6, face: "smug", next: true,
      text: "Your office holds your three numbers. <b>Cash</b> sits on the desk. <b>Unrest</b> is the door: the angrier the street, the harder they knock. <b>Collapse</b> is the city out the window. Either one at 100 ends you.",
      wait: function () { return bunkerOpen() || !!pq("#overlay.on"); },
      target: function () { return pq(".desk .dash-meters"); } },
    { id: "rail", n: 6, face: "wink", next: true,
      text: "Your desk drawer, on the side: your <b>Deck</b>, your <b>Case</b> (Assets on the wall, items in the drawer) and the <b>Phone</b>. When it rings, take the call: headhunters hire fixers, old friends offer a <b>Favour</b>.",
      wait: function () { return !!pq("#overlay.on"); },
      target: function () { return pq("#side-rail .sr-top"); } },
    { id: "endq", n: 7, face: "excited", on: "endq", label: "End Quarter ▸",
      text: "Ready? Press <b>End Quarter</b> and watch the world react to your genius.",
      skip: function () { return state.phase === "deal" || state.turn > PN.startTurn; },
      wait: function () { return !!pq("#overlay.on"); },
      target: function () { return pq("#btn-endq"); },
      act: function () { clickEl(pq("#btn-endq")); } },
    { id: "react", n: 7, face: "wink", passive: true, on: "report",
      text: "Here it comes… income, protests, Collapse ticking up. Busy being visionary? <b>Skip</b> any time.",
      skip: function () { return reportOpen(); },
      target: function () { return null; } },
    { id: "report", n: 7, face: "smug", on: "report-closed", label: "Next quarter ▸",
      text: "Your <b>quarterly report</b>. Numbers went up! Some of them were the bad ones.",
      skip: function () { return !reportOpen() && state.phase === "deal" && state.turn > PN.startTurn; },
      target: function () { return pq("#overlay.report-mode #ov-ok"); },
      act: function () { clickEl(pq("#ov-ok")); } },
    { id: "goal", n: 8, face: "excited", next: true, last: true,
      text: function () { return "The goal: all <b>4 rooms at Lv 2+</b>, then <b>seal the bunker from Q" + LD.MIN_EVAC_TURN + "</b>, before Collapse or Unrest hit 100. Bosses knock at Q4 and Q8. Between climbs, spend your Dividends ◈ in the <b>Summit Lounge</b>. Go get 'em, Executive! ✦"; },
      wait: function () { return !!pq("#overlay.on") || doorOpen(); },
      target: function () { return pq("#bunker-card"); } }
  ];
  var TOUR_TOTAL = 8;
  /* The same guided first quarter on the seated house desk (the default game since the flip): deal props instead of map
     pins + dossier, the Bunker behind the chair instead of the rail hatch. The fight, reward and report steps are the
     shop's own (the fight is the same game). */
  function tourStep(id) { for (var i = 0; i < TOUR.length; i++) if (TOUR[i].id === id) return TOUR[i]; return null; }
  function pennyProp() {
    var best = null;
    Array.prototype.forEach.call(document.querySelectorAll(".desk.sd .sd-prop[data-deal]"), function (p) {
      if (!pvis(p)) return;
      var d = LD.dealById(p.getAttribute("data-deal"));
      if (!best) best = p;
      if (LD.dealKind(d) === "claim" && LD.dealKind(LD.dealById(best.getAttribute("data-deal"))) !== "claim") best = p;
    });
    return best;
  }
  var TOUR_HOUSE = [
    { id: "era", n: 1, face: "wink", next: true,
      text: function () { var E = pennyEra(); return "Welcome to Port Calder, <b>" + (E ? E.year + ", " + E.name : "1978") + "</b> ✦ Your climb runs 12 quarters through three eras, each with its own goal: build the <b>company</b> in 1978, buy the <b>island</b> in 2008, then seal the <b>bunker</b> today. Each quarter you sign <b>one deal</b> from the props on your desk."; },
      skip: function () { return state.phase !== "deal"; },
      target: function () { return pq(".desk.sd .sd-hud"); } },
    { id: "pin", n: 2, face: "excited", on: "pin", label: "Pick one for me ▸",
      text: "These are this quarter's <b>deals</b>, one on each prop. Tap one to open it and see what it pays… and who pays for it!",
      skip: function () { return state.phase !== "deal" || !!pq("#sd-peek #btn-sign"); },
      target: function () { return pennyProp(); },
      act: function () { var t = pennyProp(); if (t) selectDealPin(t.getAttribute("data-deal")); } },
    { id: "sign", n: 2, face: "excited", on: "signed", back: "pin", label: "Sign it for me ▸",
      text: "The slip says what lands <b>now</b>, what it costs <b>later</b>, and who comes to your <b>door</b>. Love it. Pure synergy! <b>Sign</b> it ♡",
      skip: function () { return state.phase !== "deal"; },
      lost: function () { return !pq("#sd-peek #btn-sign"); },
      target: function () { return pq("#sd-peek #btn-sign"); },
      act: function () { clickEl(pq("#sd-peek #btn-sign")); } },
    tourStep("door"), tourStep("intent"), tourStep("win"), tourStep("close"), tourStep("reward"),
    { id: "bunker", n: 5, face: "wink", next: true,
      text: function () { var x = pennyExec(); var era = LD.eraAct ? LD.eraAct(state) : 3; return era === 1 ? "Back at the desk. Behind your chair is your <b>holdings board</b>: tap <b>Bunker</b> to turn round. One <b>order</b> a quarter builds the four facilities, and the people at the door still pick their rooms for later." : era === 2 ? "Behind your chair is <b>the island</b>: tap <b>Bunker</b> to turn round. One order a quarter builds its four sites, paid from Offshore first." : "Back at the desk. Behind your chair is <b>" + LD.escapeHtml(x.compound || "your bunker") + "</b>: tap <b>Bunker</b> any time to turn round and run the house: rooms, stores and who comes with you."; },
      wait: function () { return !!pq("#overlay.on") || doorOpen(); },
      target: function () { return pq("#house-peek"); } },
    { id: "office", n: 6, face: "smug", next: true,
      text: "Your three numbers sit up top. <b>Cash</b> pays for everything. <b>Unrest</b> is the street: the angrier it gets, the harder they knock. <b>Collapse</b> is the city out the window. Either one at 100 ends you.",
      wait: function () { return !!pq("#overlay.on") || doorOpen(); },
      target: function () { return pq(".desk.sd .sd-hud"); } },
    { id: "rail", n: 6, face: "wink", next: true,
      text: "Your <b>Deck</b> lives in the <b>Case</b>, with your Assets and items. When the <b>Phone</b> rings, take the call: headhunters hire fixers, old friends offer a <b>Favour</b>.",
      wait: function () { return !!pq("#overlay.on") || doorOpen(); },
      target: function () { return pennyUnion("#btn-portfolio, #btn-phone"); } },
    tourStep("endq"), tourStep("react"),
    /* the house report closes into the chair turn (the TV), not straight back to the deal phase */
    (function () { var r = tourStep("report"); if (!r) return null; var c = {}; for (var k in r) c[k] = r[k];
      c.skip = function () { return !reportOpen() && state.turn > PN.startTurn; }; return c; })(),
    { id: "goal", n: 8, face: "excited", next: true, last: true,
      text: function () { return "The goals: all four <b>facilities</b> running by Q4, the <b>island</b> built by Q8, and both feed the bunker. In the end, get all four rooms <b>on</b> and holding, then <b>seal the doors from Q" + LD.MIN_EVAC_TURN + "</b>, before Collapse or Unrest hit 100. Bosses knock at Q4 and Q8. Between climbs, spend your Dividends ◈ in the <b>Summit Lounge</b>. Go get 'em, Executive! ✦"; },
      wait: function () { return !!pq("#overlay.on") || doorOpen(); },
      target: function () { return pq("#house-peek"); } }
  ].filter(Boolean);
  /* Ladder runs (every new run): one year of four quarters at one rung, the home hub instead of the holdings board,
     its End Q button, and the rung's goal and boss. */
  var LADDER_TOUR = {
    era: { text: function () { var d = LD.rungDef(LD.rungOf(state)); return "Welcome to Port Calder, <b>1978</b> \u2726 You're on rung <b>" + LD.rungOf(state) + "</b>: " + LD.escapeHtml(d.who.toLowerCase()) + ". A rung is one year, <b>" + LD.LADDER_QUARTERS + " quarters</b>. Each quarter you sign <b>one deal</b> from the props on your desk and do <b>one job</b> at home. In Q" + LD.LADDER_QUARTERS + " the job finishes before the meeting."; } },
    bunker: { text: "Back at the desk. Tap <b>Home</b> to see where you live. One <b>room job</b> a quarter: every room helps you at the door, and this year's rooms are your goal.",
      target: function () { return pq("#house-root .ld-tabs") || pq("#house-peek"); } },
    office: { target: function () { return pq("#house-root .ld-meters") || pq(".desk.sd .sd-hud"); } },
    rail: { text: "Your <b>Deck</b> lives in the <b>Case</b> on the desk, with your Assets and items. When the <b>Phone</b> rings, take the call: old friends offer a <b>Favour</b>.",
      target: function () { return pq("#house-root #ld-desk") || pennyUnion("#btn-portfolio, #btn-phone"); } },
    endq: { text: "Ready? Press <b>End Q</b> and watch the street react to your genius.",
      target: function () { return pq("#house-root #ld-endq") || pq("#btn-endq"); }, act: function () { clickEl(pq("#house-root #ld-endq") || pq("#btn-endq")); } },
    goal: { text: function () { var d = LD.rungDef(LD.rungOf(state)); return "This year: <b>" + LD.escapeHtml(d.goal) + "</b>. " + (d.boss ? "Finish the rooms and <b>" + LD.escapeHtml(d.bossName) + "</b> asks for a meeting: take it, or keep building — you still get the Q" + LD.LADDER_QUARTERS + " job, then the meeting. Win it to move up a rung." : "Do it and you move up a rung: a new home, new work.") + " Between climbs, spend your Dividends \u25c8 in the <b>Summit Lounge</b>. Go get 'em! \u2726"; },
      target: function () { return pq("#house-root .ld-next") || pq("#house-peek"); } }
  };
  var TOUR_LADDER = TOUR_HOUSE.map(function (st) { var o = LADDER_TOUR[st.id]; if (!o) return st; var c = {}; for (var k in st) c[k] = st[k]; for (var k2 in o) c[k2] = o[k2]; return c; });
  function curTour() { return (state && LD.isHouse && LD.isHouse(state)) ? (state.ladder ? TOUR_LADDER : TOUR_HOUSE) : TOUR; }

  var PENNY_TIPS = {
    crisis: { face: "worried", text: function () { return "Uh-oh, a <b>crisis</b>! You pick a response instead of a plain signature. Paying it off works… until Unrest hits " + LD.mods(state).crisisNoPayAt + ". Then the street stops cashing cheques."; },
      target: function () { return pq("#dossier .deal-dz") || pq("#dossier"); } },
    "private": { face: "smug", text: function () { return "<b>Go private</b>: run your own supply! Installs ignore public network damage and never arrive late… but every deal pays only " + Math.round(LD.conversionRate(state) * 100) + "% from then on. Once per run!"; },
      target: function () { return pq("#bk-panel") || pq('#overlay [data-spot="private"]'); } },
    region: { face: "wink", text: function () { return "A <b>region dossier</b>! Regions you own take one regional order per quarter: plants and soothing. The <b>Mood / Networks / Holdings</b> lenses up top read the whole map at a glance."; },
      target: function () { return pq("#dossier .dz") || pq("#dossier"); } },
    dividends: { face: "excited", text: function () { return "Payday! Every run pays <b>Dividends ◈</b>, itemised in your Shareholder Letter. Spend them in the <b>Summit Lounge</b>: new executives, perks, deal packs and very tasteful cosmetics."; },
      target: function () { return pq("#screen-end .letter") || pq("#screen-boardroom .lg-bal"); } },
    fight: { face: "worried", text: function () { return "Someone's at the <b>door</b>! Every deal brings one. <b>Pressure</b> cards lower their Scrutiny (0 = you win), <b>Deniability</b> adds <b>Guard</b> against the red intent. 3 ◆ a round. Losing still signs the deal, just with damage."; },
      target: function () { return pq("#door .df-stage"); } },
    /* MG-23: shown once, on the first fight after the door tip; the bar is explained before it can matter */
    comp: { face: "smug", text: function () { return "<b>Composure</b>: how much of their anger you can take. Hits land at the end of a round. At 0 you're knocked out and the fight is lost, so watch the red ghost on the bar."; },
      target: function () { return pq("#door .cm-a"); } },
    reward: { face: "excited", text: function () { return "Your <b>reward</b>! Add a card, <b>shred</b> one (it gets pricier each time), or skip for cash. Bosses and the Hearing also frame an <b>Asset</b> on your wall."; },
      target: function () { return pq("#door .rw-in"); } },
    boss: { face: "worried", text: function () { return "Every act ends in a <b>boss quarter</b>. " + (state && LD.isHouse(state) ? "" : "Tap the red marker on the timeline any time to see what it wants. ") + "Q4 and Q8 are card fights at the door: beat them for a rare card, an Asset and loot. Miss and… well, the board remembers."; },
      target: function () { return pq(".desk #rail-wrap .rm.boss") || pq("#rail-wrap") || pq(".desk.sd .sd-hud"); } },
    era1: { face: "excited", text: function () { return "Your <b>holdings board</b>! One <b>order</b> a quarter, cash only, on top of the house. Get all four facilities running by <b>Q4</b>. Lv 2 facilities open island sites in 2008; <b>Offshore</b> banks money for it."; },
      target: function () { return pq("#house-root .hv-ecard") || pq("#house-root .hv-screen"); } },
    era2: { face: "wink", text: function () { return "Welcome to <b>2008</b>: the island! Build all four sites by <b>Q8</b>, paid from Offshore first. Each site's level decides how its bunker room starts: Lv 2 switches it on, Lv 3 makes it sound."; },
      target: function () { return pq("#house-root .hv-ecard") || pq("#house-root .hv-screen"); } },
    era3: { face: "smug", text: function () { return "Now it's the <b>bunker</b>. Your island set the rooms' start, and Offshore's leftovers are in the stores. Get all four rooms on and holding, then seal from <b>Q" + LD.MIN_EVAC_TURN + "</b>."; },
      target: function () { return pq("#house-root .hv-ebar") || pq("#house-root .hv-band") || pq("#house-root .hv-screen"); } },
    ratings: { face: "smug", text: function () { return "<b>Credit ratings</b>: win at a rating to unlock the next one, from AAA all the way down to D. Every tier adds a new rule, and exits there pay a lot more. No pressure ♡"; },
      target: function () { return pq("#screen-exec .rating-row"); } }
  };

  function pennyBuild() {
    if (PN.el) return PN.el;
    var el = document.createElement("div");
    el.id = "penny";
    el.className = "penny";
    el.hidden = true;
    el.innerHTML = '<div class="pn-blk" data-b="t"></div><div class="pn-blk" data-b="l"></div><div class="pn-blk" data-b="r"></div><div class="pn-blk" data-b="b"></div>' +
      '<div class="pn-hole" aria-hidden="true"></div>' +
      '<div class="pn-arrow" aria-hidden="true"><svg viewBox="0 0 60 70"><path d="M30 68 L4 36 H19 V2 H41 V36 H56 Z"/></svg></div>' +
      '<div class="pn-box" role="dialog" aria-modal="false" aria-label="Penny, onboarding">' +
      '<img class="pn-face" alt="" src="">' +
      '<div class="pn-card"><div class="pn-head"><div class="pn-name">PENNY <span>· Onboarding</span></div><div class="pn-count"></div></div>' +
      '<p class="pn-text" aria-hidden="true"></p><p class="sr-only pn-sr" aria-live="polite"></p>' +
      '<div class="pn-actions"><button class="pn-alt" type="button" hidden></button><button class="pn-next" type="button">Next ▸</button></div></div>' +
      '<button class="pn-skip" type="button">Skip tutorial</button></div>';
    document.body.appendChild(el);
    el.querySelector(".pn-next").addEventListener("click", function (e) { e.stopPropagation(); tick(); pennyNext(); });
    el.querySelector(".pn-skip").addEventListener("click", function (e) { e.stopPropagation(); tick(); if (PN.mode === "tip") pennyMuteTips(); else pennySkip(); });
    el.querySelector(".pn-alt").addEventListener("click", function (e) { e.stopPropagation(); tick(); pennySkip(); });
    el.querySelector(".pn-text").addEventListener("click", function () { pennyFinishType(); });
    Array.prototype.forEach.call(el.querySelectorAll(".pn-blk"), function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (PN.mode === "tip") { pennyCloseTip(); return; }
        var a = el.querySelector(".pn-arrow");
        a.classList.remove("nudge"); void a.offsetWidth; a.classList.add("nudge");
      });
    });
    PN.el = el;
    return el;
  }

  function pennyType(html) {
    var el = PN.el.querySelector(".pn-text");
    if (state && state.ladder && LD.ladderText) html = LD.ladderText(html, LD.rungOf(state));   /* typed one span per letter: the page rewriter can't see words */
    var out = "", inTag = false;
    for (var i = 0; i < html.length; i++) {
      var c = html[i];
      if (c === "<") inTag = true;
      if (inTag) { out += c; if (c === ">") inTag = false; continue; }
      if (c === "&") { var j = html.indexOf(";", i); out += '<span class="ch">' + html.slice(i, j + 1) + "</span>"; i = j; continue; }
      out += '<span class="ch">' + c + "</span>";
    }
    el.innerHTML = out;
    PN.el.querySelector(".pn-sr").textContent = el.textContent;
    var chars = el.querySelectorAll(".ch");
    clearInterval(PN.typer);
    if (reduced()) { el.classList.add("done"); PN.typed = true; return; }
    el.classList.remove("done");
    PN.typed = false;
    var k = 0;
    PN.typer = setInterval(function () {
      for (var s = 0; s < 2 && k < chars.length; s++) chars[k++].classList.add("on");
      if (k >= chars.length) pennyFinishType();
    }, 22);
  }
  function pennyFinishType() {
    clearInterval(PN.typer);
    if (!PN.el) return;
    PN.el.querySelector(".pn-text").classList.add("done");
    PN.typed = true;
  }

  function pennyShowStep(step) {
    var el = pennyBuild();
    PN.cur = step;
    PN.scrolled = false;
    PN.shownFor = null;
    el.querySelector(".pn-face").src = assetUrlP(PENNY_FACES[step.face] || "penny-wink");
    var count = el.querySelector(".pn-count");
    count.textContent = step.n ? step.n + " / " + TOUR_TOTAL : "";
    var next = el.querySelector(".pn-next");
    var alt = el.querySelector(".pn-alt");
    var skip = el.querySelector(".pn-skip");
    alt.hidden = true;
    if (PN.mode === "tip") { next.textContent = "Got it ✓"; skip.textContent = "Mute tips"; }
    else if (step.offer) { next.textContent = "Yes, show me ▸"; skip.textContent = "Skip tutorial"; }
    else if (step.last) { next.textContent = "Let's go! ✦"; skip.textContent = "Skip tutorial"; }
    else { next.textContent = step.label || (step.act ? "Do it for me ▸" : "Next ▸"); skip.textContent = "Skip tutorial"; }
    if (step.scrollTo && isPhone()) { var st = pq(step.scrollTo); if (st) try { st.scrollIntoView({ block: "start" }); } catch (e) {} }
    next.hidden = !!step.passive;
    el.classList.toggle("is-tip", PN.mode === "tip");
    el.classList.toggle("is-passive", !!step.passive);
    el.classList.toggle("is-action", !!step.act);
    pennyType(typeof step.text === "function" ? step.text() : step.text);
    el.hidden = false;
    pennyPlace();
    var box = el.querySelector(".pn-box");
    box.classList.remove("pop"); void box.offsetWidth; box.classList.add("pop");
    try { next.focus({ preventScroll: true }); } catch (e) {}
  }
  function assetUrlP(name) { return LD.assetUrl ? LD.assetUrl(name) : "assets/" + name + ".webp"; }

  function pennyPlace() {
    var el = PN.el, step = PN.cur;
    if (!el || !step || el.hidden && !PN.on) return;
    var t = step.target ? step.target() : null;
    var vw = window.innerWidth, vh = window.innerHeight;
    var box = el.querySelector(".pn-box");
    var hole = el.querySelector(".pn-hole"), arrow = el.querySelector(".pn-arrow");
    var blks = el.querySelectorAll(".pn-blk");
    Array.prototype.forEach.call(document.querySelectorAll(".pn-glow"), function (g) { g.classList.remove("pn-glow"); });
    if (step.glow) Array.prototype.forEach.call(document.querySelectorAll(step.glow), function (g) { g.classList.add("pn-glow"); });
    if (!t || !pvis(t)) {
      hole.style.display = "none";
      arrow.style.display = "none";
      var full = !step.passive;
      blks[0].style.cssText = full ? "left:0;top:0;width:100vw;height:" + ((window.visualViewport && visualViewport.height) || window.innerHeight) + "px;" : "display:none";
      for (var i = 1; i < 4; i++) blks[i].style.cssText = "display:none";
      el.classList.add("box-top");
      pennyAvoidControls(box);
      return;
    }
    if (!PN.scrolled) {
      PN.scrolled = true;
      var r0 = t.getBoundingClientRect();
      var boxH0 = box.getBoundingClientRect().height || 200;
      if (r0.top < 8 || r0.bottom > vh - boxH0 - 12) {
        try { t.scrollIntoView({ block: r0.height > vh * 0.45 ? "start" : "center", behavior: "auto" }); } catch (e) {}
      }
    }
    var r = t.getBoundingClientRect();
    var pad = 8;
    var L = Math.max(0, r.left - pad), T = Math.max(0, r.top - pad), R = Math.min(vw, r.right + pad), B = Math.min(vh, r.bottom + pad);
    hole.style.display = "block";
    hole.style.cssText = "display:block;left:" + L + "px;top:" + T + "px;width:" + (R - L) + "px;height:" + (B - T) + "px;";
    blks[0].style.cssText = "left:0;top:0;width:100vw;height:" + T + "px;";
    blks[1].style.cssText = "left:0;top:" + T + "px;width:" + L + "px;height:" + (B - T) + "px;";
    blks[2].style.cssText = "left:" + R + "px;top:" + T + "px;width:" + Math.max(0, vw - R) + "px;height:" + (B - T) + "px;";
    blks[3].style.cssText = "left:0;top:" + B + "px;width:100vw;height:" + Math.max(0, vh - B) + "px;";
    /* Measure the card at its default top layout, then pick a slot that stays off the hole
       (flip to the bottom, slide just past the hole, or a side column). Reserved controls are
       a soft preference only: they must not pull the card back over the thing it points at. */
    box.style.left = ""; box.style.right = ""; box.style.top = ""; box.style.bottom = ""; box.style.width = ""; box.style.transform = "";
    box.classList.remove("pn-narrow");
    el.classList.add("box-top");
    var brTop = box.getBoundingClientRect();
    el.classList.remove("box-top");
    var brBot = box.getBoundingClientRect();
    var reserved = [];
    Array.prototype.forEach.call(document.querySelectorAll("#btn-endq, #door .df-hand, #door .sd-hand, #door .df-actions, #df-end, #df-settle, #df-close, #door .rw-foot, #overlay .btn-row, #rail-wrap, .desk .ticker"), function (n) {
      if (!pvis(n)) return;
      var q = n.getBoundingClientRect();
      reserved.push({ l: q.left, t: q.top, r: q.right, b: q.bottom });
    });
    var slot = (LD.pennyBoxSlot || function () { return null; })(vw, vh, { l: L, t: T, r: R, b: B }, {
      w: brTop.width || 400, h: brTop.height || 200,
      wBottom: brBot.width || brTop.width || 400, hBottom: brBot.height || brTop.height || 200
    }, reserved);
    if (slot) {
      el.classList.toggle("box-top", slot.atTop);
      box.style.transform = "none";
      box.style.left = Math.round(slot.l) + "px";
      box.style.right = "auto";
      box.style.width = Math.round(slot.w) + "px";
      box.style.top = Math.round(slot.t) + "px";
      box.style.bottom = "auto";
      box.classList.toggle("pn-narrow", slot.w < 240);
    } else {
      pennyAvoidControls(box);
      pennyFitAway(box, { left: L, top: T, right: R, bottom: B });
    }
    var bb = box.getBoundingClientRect();
    var cx = (L + R) / 2, midBox = (bb.top + bb.bottom) / 2, midHole = (T + B) / 2;
    var up = midBox > midHole;
    var ay = up ? B + 6 : T - 74;
    if (ay < bb.bottom && ay + 70 > bb.top) ay = up ? Math.min(vh - 74, bb.bottom + 4) : Math.max(4, bb.top - 74);
    arrow.style.display = "block";
    arrow.style.left = Math.max(4, Math.min(vw - 60, cx - 30)) + "px";
    arrow.style.top = Math.max(4, Math.min(vh - 74, ay)) + "px";
    arrow.classList.toggle("up", up);
  }
  /* Last resort: if the dialogue still sits on the thing it points at, slide it into the free band
     just below (or above) the target, between the target and the nearest control. */
  function pennyFitAway(box, hr) {
    var b = box.getBoundingClientRect(), vh = window.innerHeight;
    var ix = Math.min(b.right, hr.right) - Math.max(b.left, hr.left), iy = Math.min(b.bottom, hr.bottom) - Math.max(b.top, hr.top);
    if (ix <= 4 || iy <= 4) return false;
    var stops = document.querySelectorAll("#btn-endq, #door .df-hand, #door .df-actions, #df-end, #df-settle, #df-close, #door .rw-foot, #overlay .btn-row");
    var floor = vh - 6, ceil = 6;
    Array.prototype.forEach.call(stops, function (n) { if (!pvis(n)) return; var r = n.getBoundingClientRect(); if (r.top >= hr.bottom - 2 && r.top < floor) floor = r.top - 4; if (r.bottom <= hr.top + 2 && r.bottom > ceil) ceil = r.bottom + 4; });
    var h = b.height, el = PN.el, vw = window.innerWidth;
    /* Wide screens: move beside the target first. */
    if (vw > 720) {
      var room = Math.max(hr.left - 24, vw - hr.right - 24);
      if (room >= 340) {
        var w = Math.min(620, room), left = hr.left - 24 >= vw - hr.right - 24 ? 12 : hr.right + 12;
        box.style.transform = "none"; box.style.left = Math.round(left) + "px"; box.style.right = "auto"; box.style.width = Math.round(w) + "px";
        var nb = box.getBoundingClientRect();
        if (Math.min(nb.right, hr.right) - Math.max(nb.left, hr.left) <= 4) return true;
      }
    }
    var place = function (top) { el.classList.add("box-top"); box.style.bottom = "auto"; box.style.top = Math.round(Math.max(vw <= 720 ? 24 : 22, top)) + "px"; }; /* room for the name pill above the card */
    if (hr.bottom + 10 + h <= floor) { place(hr.bottom + 10); return true; }
    if (hr.top - 10 - h >= ceil) { place(hr.top - 10 - h); return true; }
    /* No clean band: pick the bigger side and keep the box off the target's centre line at least. */
    if (floor - hr.bottom > hr.top - ceil) place(Math.min(vh - h - 6, hr.bottom + 6)); else place(Math.max(6, hr.top - 6 - h));
    return true;
  }
  function pennyHits(box, nodes) {
    var b = box.getBoundingClientRect();
    var skip = box.querySelector(".pn-skip");
    var sr = skip ? skip.getBoundingClientRect() : null;
    for (var i = 0; i < nodes.length; i++) {
      if (!pvis(nodes[i])) continue;
      var d = nodes[i].getBoundingClientRect();
      var ix = Math.min(b.right, d.right) - Math.max(b.left, d.left);
      var iy = Math.min(b.bottom, d.bottom) - Math.max(b.top, d.top);
      if (ix > 6 && iy > 6) return true;
      if (sr) {
        var sx = Math.min(sr.right, d.right) - Math.max(sr.left, d.left);
        var sy = Math.min(sr.bottom, d.bottom) - Math.max(sr.top, d.top);
        if (sx > 4 && sy > 4) return true;
      }
    }
    return false;
  }
  /* Keep Penny off the deal card, End Quarter, the forecast rail, the ticker and the fight hand. */
  function pennyAvoidControls(box) {
    box.style.left = ""; box.style.width = ""; box.style.top = ""; box.style.bottom = ""; box.style.transform = ""; box.style.right = "";
    var vw = window.innerWidth, vh = window.innerHeight;
    var el = PN.el;
    /* Phones: keep the dialogue clear of the side rail so every rail button stays visible and tappable. */
    var rail = document.querySelector(".desk #side-rail");
    if (vw <= 720 && rail && pvis(rail) && !bunkerOpen() && !doorOpen() && !pq("#overlay.on")) box.style.right = Math.max(8, Math.round(vw - rail.getBoundingClientRect().left + 6)) + "px";
    var dz = document.querySelector(".desk.has-sel .deal-dz, .desk.has-sel #dossier");
    if (vw > 720 && dz && pvis(dz)) {
      var d = dz.getBoundingClientRect(), b = box.getBoundingClientRect();
      var ix = Math.min(b.right, d.right) - Math.max(b.left, d.left), iy = Math.min(b.bottom, d.bottom) - Math.max(b.top, d.top);
      if (ix > 0 && iy > 0) {
        if (d.right < vw * 0.5) {
          var left = d.right + 10;
          box.style.transform = "none"; box.style.left = left + "px"; box.style.width = Math.max(320, Math.min(860, vw - left - 12)) + "px";
        } else if (d.left > vw * 0.5) {
          box.style.transform = "none"; box.style.left = "12px"; box.style.width = Math.max(320, Math.min(860, d.left - 22)) + "px";
        }
      }
    }
    var avoid = document.querySelectorAll("#btn-endq, #rail-wrap, .desk .ticker, .office .ticker, #door .df-hand, #door .df-actions, #df-end, #df-settle, #df-close, #df-shred");
    if (!pennyHits(box, avoid)) return;
    el.classList.add("box-top");
    box.style.left = ""; box.style.top = ""; box.style.bottom = ""; box.style.transform = "";
    if (!pennyHits(box, avoid)) return;
    var w = Math.max(280, Math.min(520, Math.floor(vw * 0.44)));
    var tries = [
      { left: 12, top: 64, width: w },
      { left: Math.max(12, vw - 12 - w), top: 64, width: w },
      { left: 12, top: Math.max(56, Math.floor(vh * 0.22)), width: Math.min(w, 420) },
      { left: Math.max(12, vw - 12 - Math.min(w, 420)), top: Math.max(56, Math.floor(vh * 0.22)), width: Math.min(w, 420) }
    ];
    for (var i = 0; i < tries.length; i++) {
      var p = tries[i];
      el.classList.add("box-top");
      box.style.transform = "none";
      box.style.left = p.left + "px";
      box.style.top = p.top + "px";
      box.style.bottom = "auto";
      box.style.width = p.width + "px";
      if (!pennyHits(box, avoid)) return;
    }
  }

  LD.pennyState = function () { return { on: !!PN.on, mode: PN.mode, step: PN.cur ? PN.cur.id : null, hidden: !!(PN.el && PN.el.hidden) }; };   /* tests */
  function pennyTickLoop() {
    if (!PN.on || !PN.cur) return;
    if (!state && PN.mode === "tour") { pennyStop(); return; }
    var step = PN.cur;
    if (PN.mode === "tour" && !step.offer) {
      if (step.skip && step.skip()) { pennyAdvance(); return; }
      if (step.lost && step.lost() && step.back) { pennyGoto(step.back); return; }
    }
    var waiting = step.wait && step.wait();
    var t = step.target ? step.target() : null;
    var hide = waiting || (step.target && !step.passive && !(t && pvis(t)) && !step.offer);
    if (hide) {
      if (!PN.el.hidden) { PN.el.hidden = true; }
      return;
    }
    if (PN.el.hidden) { PN.el.hidden = false; PN.scrolled = false; }
    pennyPlace();
  }

  function pennyStart(opts) {
    opts = opts || {};
    if (!state || screen !== "desk") return;
    pennyCloseTip(true);
    if (!opts.offer) pennySave(function (p) { p.tipsOff = false; });
    PN.on = true;
    PN.mode = "tour";
    PN.startTurn = state.turn;
    clearInterval(PN.loop);
    PN.loop = setInterval(pennyTickLoop, 180);
    document.body.classList.add("penny-on");
    renderDesk();
    if (opts.offer) {
      PN.idx = -1;
      pennyShowStep({ offer: true, face: "wink", n: 0, text: "Hi! I'm <b>Penny</b>, from Onboarding ✦ Want a quick guided first quarter? Eight short steps, zero liability! Skip it and I'll stay quiet ♡", target: null });
      return;
    }
    PN.idx = -1;
    pennyAdvance();
  }
  function pennyGoto(id) {
    var T = curTour();
    for (var i = 0; i < T.length; i++) if (T[i].id === id) { PN.idx = i; pennyShowStep(T[i]); return; }
  }
  function pennyAdvance() {
    PN.idx += 1;
    var T = curTour();
    while (PN.idx < T.length && T[PN.idx].skip && T[PN.idx].skip()) PN.idx += 1;
    if (PN.idx >= T.length) { pennyDone(); return; }
    pennyShowStep(T[PN.idx]);
  }
  function pennyNext() {
    if (!PN.on || !PN.cur) return;
    if (!PN.typed) { pennyFinishType(); return; }
    var step = PN.cur;
    if (PN.mode === "tip") { pennyCloseTip(); return; }
    if (step.offer) { pennyAdvance(); return; }
    if (step.last) { pennyDone(); return; }
    if (step.act) { step.act(); return; }
    if (step.passive) return;
    pennyAdvance();
  }
  function pennyEmit(ev) {
    if (PN.mode === "tour" && PN.cur && PN.cur.on === ev) {
      var at = PN.cur;
      setTimeout(function () { if (PN.cur === at && PN.on) pennyAdvance(); }, 60);
    }
  }
  function pennyStop() {
    var tipWas = PN.mode === "tip" ? PN.tipKey : null;
    PN.tipKey = null;
    if (tipWas === "fight") setTimeout(function () { compTipTry(3); }, 500);   /* the Composure tip follows the fight tip, never on top of it */
    PN.on = false;
    PN.mode = null;
    PN.cur = null;
    clearInterval(PN.loop);
    clearInterval(PN.typer);
    document.body.classList.remove("penny-on");
    Array.prototype.forEach.call(document.querySelectorAll(".pn-glow"), function (g) { g.classList.remove("pn-glow"); });
    if (PN.el) PN.el.hidden = true;
  }
  function pennyDone(skipped) {
    /* Skipping the tour also mutes the one-time tips (they used to pop over fight intros right after a skip).
       Finishing it marks the tips the tour already covered as seen. Tips can be turned back on by replaying the tour. */
    pennySave(function (p) { p.done = true; p.offered = true; if (skipped) p.tipsOff = true; else { p.tips = p.tips || {}; p.tips.fight = p.tips.reward = p.tips.boss = true; } });
    var wasDesk = screen === "desk" && state && !state.ended;
    pennyStop();
    if (wasDesk) renderDesk();
  }
  function pennySkip() { pennyDone(true); }

  /* One-time tips: same dialogue, "Got it" to close. Never during the tour. */
  function pennyTip(key, force) {
    if (PN.mode === "tour") return;
    var m = pennyMeta();
    if (!force && (m.penny.tipsOff || m.penny.tips[key])) return;
    var tip = PENNY_TIPS[key];
    if (!tip) return;
    var t = tip.target();
    if (!t || !pvis(t)) return;
    pennySave(function (p) { p.tips[key] = true; });
    PN.on = true;
    PN.mode = "tip"; PN.tipKey = key;
    clearInterval(PN.loop);
    PN.loop = setInterval(pennyTickLoop, 180);
    pennyShowStep({ id: "tip-" + key, face: tip.face, text: tip.text, target: tip.target, n: 0 });
  }
  function pennyCloseTip(silent) {
    if (PN.mode !== "tip") return;
    pennyStop();
  }
  function pennyMuteTips() { pennySave(function (p) { p.tipsOff = true; }); pennyCloseTip(); }
  function pennyShouldOffer() {
    var m = pennyMeta();
    if (m.penny.offered || m.penny.done) return false;
    return (m.finished | 0) === 0 && (!m.history || !m.history.length);
  }

  document.addEventListener("pointerdown", function (e) {
    if (PN.mode !== "tip" || !PN.on) return;
    if (e.target && e.target.closest && e.target.closest(".pn-box")) return;
    pennyCloseTip();
  }, true);
  document.addEventListener("keydown", function (e) {
    if (!PN.on || !PN.el || PN.el.hidden) return;
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault(); e.stopPropagation();
      if (PN.mode === "tip") pennyCloseTip(); else pennySkip();
      return;
    }
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      var a = document.activeElement;
      if (a && a.closest && (a.closest(".pn-skip") || a.closest(".pn-alt"))) return;
      var neutral = !a || a === document.body || a === document.documentElement || (a.closest && a.closest("#penny"));
      if (!neutral) return;
      e.preventDefault(); e.stopPropagation();
      pennyNext();
    }
  }, true);
  window.addEventListener("resize", function () { if (PN.on) pennyPlace(); });
  window.addEventListener("scroll", function () { if (PN.on) pennyPlace(); }, { passive: true });

  function openHowTo(inRun) {
    var m = loadMeta();
    var warn = !inRun && m.midRun ? "<p class='muted bro-warn'>The guided tour starts a fresh AAA practice climb with Mara Voss and replaces your saved run.</p>" : "";
    var body = inRun
      ? "<div class='howto-pick'><img src='" + assetUrlP("penny-wink") + "' alt=''><p><b>Penny · Onboarding</b> walks you through a real first quarter, step by step. She'll pick up from wherever you are.</p></div>"
      : "<div class='bro'><div class='bro-head'><div class='kicker'>Port Calder Tourist Board</div><h2>See the climb</h2><p>A pocket guide to profiting from the end of the world.</p></div>" +
        "<div class='bro-folds'>" +
        "<section class='bro-p'><img src='" + assetUrlP("penny-wink") + "' alt=''><h3>Guided tour</h3><p>Penny walks you through a real first quarter in 1978, one tap at a time.</p></section>" +
        "<section class='bro-p'><div class='bro-ico'>" + "<svg viewBox='0 0 32 32' aria-hidden='true'><path d='M4 7l8-2 8 2 8-2v20l-8 2-8-2-8 2z' class='i-fill'/><path d='M4 7l8-2 8 2 8-2v20l-8 2-8-2-8 2zM12 5v20M20 7v20' class='i-line'/></svg>" + "</div><h3>The rulebook</h3><p>Deals, door fights, the bunker and the board, page by page.</p></section>" +
        "<section class='bro-p bro-pack'><h3>What to pack</h3><ul><li><b>One deal a quarter</b> " + (LD.HOUSE_RULES ? "on your desk" : "on the map") + ".</li><li><b>Fights at the door:</b> Pressure to 0.</li><li><b>Climb the eras:</b> 1978, 2008, Today.</li><li><b>Seal the bunker</b> before the doors close.</li></ul></section>" +
        "</div>" + warn + "</div>";
    showOverlay(inRun ? "How to play" : "", body,
      '<button class="btn btn-coral" id="ht-penny">' + (inRun ? "Replay Penny's tour" : "Take the guided tour") + '</button><button class="btn" id="ht-rules">Read the rulebook</button><button class="btn btn-ghost" id="ht-close">' + (inRun ? "Back" : "Fold it up") + "</button>",
      function () {
        if (!inRun) $("overlay").classList.add("brochure-mode");
        $("ht-penny").addEventListener("click", function () {
          tick();
          hideOverlay();
          if (inRun) { pennyStart(); return; }
          selectedExec = "mara"; selectedRating = 0; seedDraft = "";
          PN.forceStart = true;
          startRun();
        });
        $("ht-rules").addEventListener("click", function () { tick(); screenIntent = inRun ? "play" : "title"; tutorialPage = 0; show("tutorial"); renderTutorial(); });
        $("ht-close").addEventListener("click", function () { tick(); hideOverlay(); });
        if (!inRun) $("overlay").onclick = function (e) { if (e.target === $("overlay")) { tick(); hideOverlay(); } };
      });
  }

  /* ---------- "What can I do now" highlights (matte ink outline, one pointing hand) ----------
     Logic lives in LD.actionable(state); this only maps ids to elements. Re-applied after any DOM change. */
  var HL = { raf: 0, seen: {}, seenSeed: null, target: null, since: 0, arrow: null };
  var HL_SEL = {
    deal: function (x) { return '.desk .map .pin[data-deal="' + x + '"]'; },
    bunker: function () { return "#bunker-card"; },
    order: function (x) { var p = x.split(":"); return '#bk-panel [data-up="' + p[0] + '"][data-q="' + p[1] + '"]:not([disabled])'; },
    room: function (x) { return '.bk-view [data-room="' + x + '"]'; },
    endq: function () { return "#btn-endq"; },
    card: function (x) { return '#door .df-hand [data-u="' + x + '"]'; },
    endround: function () { return "#df-end"; },
    depart: function () { return "#screen-exec #btn-start:not([disabled])"; },
    buyseat: function () { return "#screen-exec #btn-boardroom2[data-can-buy]"; },
    lounge: function () { return "#screen-boardroom .lt.lt-afford"; },
    loungesign: function () { return "#screen-boardroom #lg-sign:not([disabled])"; },
    fightclose: function () { return "#df-close"; },
    door: function () { return doorOpen() ? null : ".desk .office .of-door"; },
    reward: function () { return '#door.rw-mode [data-card]:not(.no), #door.rw-mode [data-asset], #rw-keep, #rw-take:not([disabled]), #door.rw-mode [data-isell], #door.rw-mode [data-areplace], #door.rw-mode [data-shred]:not(.no), #door.rw-mode [data-upg]:not(.no)'; },
    phone: function () { return "#btn-phone"; },
    memo: function (x) { return "#fy-m-" + x + ":not([disabled])"; },
    briefcase: function () { return "#btn-portfolio"; },
    item: function (x) { return '#overlay [data-use="' + x + '"]:not([aria-disabled])'; }
  };
  var HL_PRIO = {
    "order-sound": '#bk-panel [data-up][data-q="sound"]:not([disabled]).ld-act, #bk-panel [data-up]:not([disabled]).ld-act',
    room: ".bk-view [data-room].ld-act",
    "reward-take": "#rw-take:not([disabled])",
    reward: "#rw-keep"
  };
  /* Ochre/gold surfaces swallow an ochre outline: those get an ink/terracotta one instead. */
  function hlOchre(n) {
    if (n instanceof SVGElement) return false;
    var cs = getComputedStyle(n), m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(cs.backgroundColor);
    if (!m || (m[4] != null && +m[4] < 0.3)) m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(cs.backgroundImage || "");
    if (!m) return false;
    var R = +m[1] / 255, G = +m[2] / 255, B = +m[3] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
    if (d < 0.12) return false;
    var sat = d / (1 - Math.abs(2 * l - 1)), h = mx === R ? 60 * (((G - B) / d) % 6) : mx === G ? 60 * ((B - R) / d + 2) : 60 * ((R - G) / d + 4);
    if (h < 0) h += 360;
    return h >= 22 && h <= 58 && sat > 0.35 && l > 0.3 && l < 0.82;
  }
  function hlSel(id) { var i = id.indexOf(":"), k = i < 0 ? id : id.slice(0, i), f = HL_SEL[k]; return f ? f(i < 0 ? "" : id.slice(i + 1)) : null; }
  function hlLensSeen() {
    if (!state) return null;
    var key = state.seed + "|" + (state.startedAt || "");
    if (HL.seenSeed !== key) { HL.seenSeed = key; HL.seen = {}; }
    LD.LENSES.forEach(function (l) { if (HL.seen[l] == null) HL.seen[l] = LD.lensSig(state, l); });
    return HL.seen;
  }
  function hlCovered(n) {
    var r = n.getBoundingClientRect(); if (!r.width || !r.height) return true;
    var x = Math.min(window.innerWidth - 2, Math.max(1, r.left + r.width / 2)), y = Math.min(window.innerHeight - 2, Math.max(1, r.top + r.height / 2));
    if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return true;
    var top = document.elementFromPoint(x, y);
    return !(top && (top === n || n.contains(top) || (top.closest && top.closest(".ld-act") === n)));
  }
  function hlArrowEl() {
    if (HL.arrow) return HL.arrow;
    var a = document.createElement("div");
    a.id = "ld-arrow"; a.className = "ld-arrow"; a.setAttribute("aria-hidden", "true"); a.hidden = true;
    a.innerHTML = '<svg viewBox="0 0 64 80"><g class="ld-hand"><path class="ld-hand-fill" d="M27 6c4-1 7 2 7 6v22l2-9c1-4 7-4 8 0v8c1-4 7-4 8 1v6c1-3 6-3 7 1v15c0 10-7 19-19 19h-3c-8 0-13-4-17-10L9 46c-2-4 2-8 6-5l6 6V12c0-3 2-6 6-6z"/><path class="ld-hand-line" d="M27 6c4-1 7 2 7 6v22l2-9c1-4 7-4 8 0v8c1-4 7-4 8 1v6c1-3 6-3 7 1v15c0 10-7 19-19 19h-3c-8 0-13-4-17-10L9 46c-2-4 2-8 6-5l6 6V12c0-3 2-6 6-6zM36 34v8M44 33v9M52 40v4"/></g></svg>';
    document.body.appendChild(a); HL.arrow = a; return a;
  }
  /* How much a hand box at (x, y) would cover things other than its target: other controls count 3, readable text 2. */
  function hlCost(n, x, y, W, H) {
    var cost = 0, seen = [];
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
      var px = x + W * (0.18 + 0.32 * i), py = y + H * (0.18 + 0.32 * j);
      if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) { cost += 4; continue; }
      var e = document.elementFromPoint(px, py);
      if (!e || e === n || n.contains(e) || seen.indexOf(e) !== -1) continue;
      seen.push(e);
      if (e.closest && e.closest("button, a, input, select, .dc, .pin, [role=button], [data-up], [data-room], .rs")) cost += 3;
      else {
        var txt = false;
        for (var k = 0; k < e.childNodes.length; k++) { var c = e.childNodes[k]; if (c.nodeType === 3 && /\S/.test(c.nodeValue)) { txt = true; break; } }
        if (txt) cost += 2;
      }
    }
    return cost;
  }
  function hlPlaceArrow() {
    var a = HL.arrow; if (!a) return;
    var n = HL.target;
    var pennyOn = (function () { var p = document.getElementById("penny"); return !!(p && !p.hidden && pvis(p)); })();
    if (!n || !document.body.contains(n) || pennyOn || hlCovered(n) || Date.now() - HL.since < 1200) { a.hidden = true; return; }
    var r = n.getBoundingClientRect(), W = 44, H = 55, G = 6;
    /* Candidates: above (points down), below (points up), left/right (points sideways), then tucked inside the target's edge. */
    var cx = r.left + r.width / 2 - W / 2, cy = r.top + r.height / 2 - H / 2;
    var cands = [
      { d: "down", x: cx, y: r.top - H - G },
      { d: "up", x: cx, y: r.bottom + G },
      { d: "right", x: r.left - W - G - 4, y: cy },
      { d: "left", x: r.right + G + 4, y: cy }
    ];
    if (r.width > W * 3) cands.push({ d: "left", x: r.right - W - 8, y: cy, inside: true });
    if (r.height > H * 1.6) cands.push({ d: "down", x: cx, y: r.top + 4, inside: true });
    var best = null;
    cands.forEach(function (c, i) {
      c.x = Math.round(Math.min(window.innerWidth - W - 4, Math.max(4, c.x)));
      c.y = Math.round(Math.min(window.innerHeight - H - 4, Math.max(4, c.y)));
      var ov = !(c.x + W <= r.left || c.x >= r.right || c.y + H <= r.top || c.y >= r.bottom);
      c.cost = hlCost(n, c.x, c.y, W, H) + i * 0.1 + (c.inside ? 2.5 : ov ? 6 : 0);
      if (!best || c.cost < best.cost) best = c;
    });
    a.style.left = best.x + "px"; a.style.top = best.y + "px";
    a.classList.toggle("up", best.d === "up");
    a.classList.toggle("left", best.d === "left");
    a.classList.toggle("right", best.d === "right");
    a.hidden = false;
  }
  function applyHighlights() {
    HL.raf = 0;
    var on = screen === "desk" && state && !state.ended && !closing;
    var res = on ? LD.actionable(state, { lensSeen: hlLensSeen() }) : { ids: [], prio: [], dim: [], badges: [] };
    if (screen === "exec" && document.querySelector("#screen-exec #btn-start:not([disabled])")) { res.ids = ["depart"]; res.prio = ["depart"]; }
    else if (screen === "exec" && document.querySelector("#screen-exec #btn-boardroom2[data-can-buy]")) { res.ids = ["buyseat"]; res.prio = ["buyseat"]; }
    else if (screen === "boardroom") { res.ids = ["lounge", "loungesign"]; res.prio = ["loungesign"]; }
    var want = new Set();
    res.ids.forEach(function (id) { var s = hlSel(id); if (!s) return; Array.prototype.forEach.call(document.querySelectorAll(s), function (n) { want.add(n); }); });
    Array.prototype.forEach.call(document.querySelectorAll(".ld-act"), function (n) { if (!want.has(n)) n.classList.remove("ld-act", "ld-primary", "ld-on-ochre"); });
    want.forEach(function (n) { if (!n.classList.contains("ld-act")) { n.classList.add("ld-act"); n.classList.toggle("ld-on-ochre", hlOchre(n)); } });
    var dim = new Set();
    var soft = new Set();
    res.dim.forEach(function (id) { var sf = /-soft$/.test(id), s = hlSel(id.replace(/-soft$/, "")); if (s) Array.prototype.forEach.call(document.querySelectorAll(s), function (n) { if (!want.has(n)) (sf ? soft : dim).add(n); }); });
    Array.prototype.forEach.call(document.querySelectorAll(".ld-dim"), function (n) { if (!dim.has(n)) n.classList.remove("ld-dim"); });
    Array.prototype.forEach.call(document.querySelectorAll(".ld-soft"), function (n) { if (!soft.has(n)) n.classList.remove("ld-soft"); });
    dim.forEach(function (n) { n.classList.add("ld-dim"); });
    soft.forEach(function (n) { n.classList.add("ld-soft"); });
    var badge = new Set(res.badges.map(function (b) { return b.slice(4); }));
    Array.prototype.forEach.call(document.querySelectorAll(".desk .lens-btn[data-lens]"), function (b) {
      var l = b.getAttribute("data-lens"), nw = badge.has(l) && !b.classList.contains("on");
      b.classList.toggle("ld-new", nw);
      if (b.classList.contains("on") && HL.seen && LD.LENSES.indexOf(l) >= 0) HL.seen[l] = LD.lensSig(state, l);
    });
    /* The one pointing hand */
    var target = null;
    for (var i = 0; i < res.prio.length && !target; i++) {
      var p = res.prio[i], sel = HL_PRIO[p] || hlSel(p);
      if (!sel) continue;
      var c = Array.prototype.filter.call(document.querySelectorAll(sel), function (n) { return n.classList.contains("ld-act") && !hlCovered(n); });
      if (c.length) target = c[0];
    }
    Array.prototype.forEach.call(document.querySelectorAll(".ld-primary"), function (n) { if (n !== target) n.classList.remove("ld-primary"); });
    if (target) target.classList.add("ld-primary");
    if (target !== HL.target) { HL.target = target; HL.since = Date.now(); }
    hlArrowEl(); hlPlaceArrow();
  }
  function scheduleHighlights() { if (!HL.raf) HL.raf = requestAnimationFrame(applyHighlights); }
  LD.applyHighlights = applyHighlights;
  LD.highlightDebug = function () { return HL; };
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest(".lens-btn[data-lens]");
    if (b && HL.seen) { var l = b.getAttribute("data-lens"); if (LD.LENSES.indexOf(l) >= 0 && state) HL.seen[l] = LD.lensSig(state, l); }
    HL.since = Date.now(); scheduleHighlights();
  }, true);
  if (typeof MutationObserver !== "undefined") {
    var hlObs = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) { if (list[i].target !== HL.arrow && !(HL.arrow && HL.arrow.contains(list[i].target))) { scheduleHighlights(); return; } }
    });
    document.addEventListener("DOMContentLoaded", function () { hlObs.observe(document.body, { childList: true, subtree: true }); scheduleHighlights(); });
  }
  setInterval(function () { if (document.hidden) return; if (HL.target || (HL.arrow && !HL.arrow.hidden)) applyHighlights(); else if (screen === "desk" || screen === "exec") scheduleHighlights(); }, 500);
  window.addEventListener("resize", scheduleHighlights);

  /* ---------- Dev menu hooks (dev-boot.js, assets/dev/devmenu.js). Nothing here runs unless the dev menu calls it. ---------- */
  LD.devApi = {
    state: function () { return state; },
    screen: function () { return screen; },
    exec: function () { return selectedExec; },
    setExec: function (id) { selectedExec = id; },
    meta: loadMeta,
    saveMeta: saveMeta,
    doorOpen: function () { return doorOpen(); },
    fightOpen: function () { return !!(state && state.fy && state.fy.fight && doorOpen()); },
    /* Adopt a state the way Continue does, then open it on its real screen: the hub, or whatever the run is waiting on (fight, reward, memo, deal). */
    resume: function (st, o) {
      o = o || {};
      try { if (PN.on) pennyStop(); } catch (e) {}
      hideOverlay(); hideDoor();
      if (LH.map) closePortCalder();
      if (LH.open) closeLadderHub(true);
      ["ld-ending", "ld-move"].forEach(function (id) { var n = document.getElementById(id); if (n && n.parentNode) n.parentNode.removeChild(n); });
      FI.on = false; DF.start = null;
      state = st;
      if (state && LD.adoptRun) LD.adoptRun(state);
      if (state && LD.ensureSupply) LD.ensureSupply(state);
      if (state && LD.ensureWorld) LD.ensureWorld(state);
      if (state && LD.ensureFY) LD.ensureFY(state);
      if (state && LD.ladderMigrateRun) LD.ladderMigrateRun(state);
      if (o.noIntro && state && state.fy && state.fy.fight && LD.fightIntroKey) FI.key = LD.fightIntroKey(state); else if (!o.keepIntro) FI.key = null;
      crisisOpen = null; lastEnd = null; lastFired = []; LH.sel = null; LH.lastStage = 0; LH.devCollapse = null; clearSel(); hidePins = false;
      persistRun();
      enterPlay();
      if (state && !state.ended) { if (o.hub) openLadderHub(); else fyAfterOpen(); }
    },
    /* The fight (or its reward) changed under the open door: store it and repaint. */
    fightUpdate: function (st) {
      state = st; persistRun();
      var fg = state.fy && state.fy.fight;
      if (fg) { paintFight(); if (fg.done) fightOver(); }
      else if (state.fy && state.fy.reward) openReward();
    },
    /* Show a finished run on the real end screen (records it in the open save slot, like a real end). */
    endScreen: function (st) {
      hideOverlay(); hideDoor(); if (LH.map) closePortCalder(); if (LH.open) closeLadderHub(true);
      ["ld-ending", "ld-move"].forEach(function (id) { var n = document.getElementById(id); if (n && n.parentNode) n.parentNode.removeChild(n); });
      state = st; lastEnd = null; recordEnding(); showEnd();
    },
    ending: function (st, from) { hideOverlay(); hideDoor(); playEnding(st, function () {}, from); },
    /* Home before a run (the rung picker) at a chosen collapse value, which sets the window stage (null = the usual stage 1). */
    homePre: function (rung, collapse) {
      hideOverlay(); hideDoor(); if (LH.map) closePortCalder();
      goLadderHome(selectedExec); LH.rung = rung; LH.devCollapse = collapse == null ? null : collapse; LH.lastStage = 0; paintLadderHome();
    },
    map: function (rung) { LH.rung = rung || LH.rung || 1; openPortCalder(); },
    bossCard: function (q) { showBossCard(q, null); },
    bossConfirm: function () { showBossConfirm(); },
    bossBanner: function () { var i = LD.bossInfo(state, state.turn); if (i) bossBanner(i); },
    go: {
      title: function () { hideOverlay(); hideDoor(); show("title"); renderTitle(); },
      seats: function () { hideOverlay(); hideDoor(); goExec(); },
      cardfile: function () { hideOverlay(); hideDoor(); goCardFile("title", selectedExec || "mara"); },
      lounge: function () { hideOverlay(); hideDoor(); openBoardroom("title"); },
      history: function () { hideOverlay(); hideDoor(); show("history"); renderHistory(); },
      howto: function () { hideOverlay(); hideDoor(); openHowTo(false); },
      penny: function () { hideOverlay(); pennyStart(); }
    }
  };

  function boot() {
    seedDraft = "";
    applyCosmetics();
    if (demoRecap()) return;
    show("title");
    renderTitle();
  }

  document.addEventListener("DOMContentLoaded", boot);
})();

  