
/* Last Dividend — meta layer: Credit Ratings, Perquisites, Board Mandates, Dividends, Boardroom shop.
   Pure (no DOM). Browser + Node. Reads and writes only plain objects. */
(function (root) {
  var LD = root.LD || (root.LD = {});
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- Credit Ratings (ascension ladder) ---------- */
  /* Each tier adds one modifier on top of every tier before it. */
  /* Fiscal Year ladder: every tier adds a rule (cumulative). Engine-side rules live in LD.fyRules. */
  LD.RATINGS = [
    { id: "AAA", text: "The Fiscal Year: 3 acts, 3 boss quarters, seal from Q9", apply: function () {} },
    { id: "AA+", text: "Guidance raised: bosses hit 6% harder (15% at D)", apply: function () {} },
    { id: "AA", text: "Activist money: 1 in 4 card rewards carries a curse rider", apply: function () {} },
    { id: "A", text: "Tight credit: bunker works +8%", apply: function (m) { m.upgradeMult *= 1.08; } },
    { id: "BBB", text: "Talent war: chief engineer +$6M", apply: function (m) { m.engineerCost += 6; } },
    { id: "BB", text: "Crisis season: every crisis +3 unrest, and Protests start louder (+2)", apply: function () {} },
    { id: "B", text: "Inherited lawsuit: start with a Class Action curse in your deck", apply: function () {} },
    { id: "CCC", text: "Paper trail: delayed fallout ×1.2, and curses can't be shredded in Act III", apply: function (m) { m.delayMult = 1.2; } },
    { id: "CC", text: "Building codes: Discount Lv 2 never holds (Sound or Lv 3 only); Cut Corners cracks half the time", apply: function () {} },
    { id: "C", text: "Credit crunch: start cash −$4M", apply: function (m) { m.startDelta.cash -= 4; } },
    { id: "D", text: "The Reckoning comes early: the final boss lands at Q11, collapse starts 5 higher, and boss fights get a 4th round", apply: function () {} }
  ];
  LD.PERK_CAP_RATING = 5; /* at BB and below only one Perquisite slot works */

  function ratingName(i) { var r = LD.RATINGS[i | 0]; return r ? r.id : "AAA"; }
  /* Base lines pay ×(1 + 0.1·tier); exit lines ×(1 + 0.3·tier). The chip shows the exit multiplier. */
  function ratingBaseMult(i) { return Math.round((1 + 0.1 * (i | 0)) * 10) / 10; }
  function ratingMultiplier(i) { return Math.round((1 + 0.3 * (i | 0)) * 10) / 10; }

  /* ---------- Perquisites (equippable, each with a drawback) ---------- */
  LD.PERKS = [
    { id: "golden", name: "Golden Handshake", price: 80, up: "Start cash +$10M", down: "Start unrest +5",
      apply: function (m) { m.startDelta.cash += 10; m.startDelta.unrest += 5; } },
    { id: "media", name: "Media Darling", price: 100, up: "Soothe deals: unrest −2 more", down: "Squeeze deals pay 10% less",
      apply: function (m) { m.calmBonus += 2; m.squeezeMult *= 0.9; } },
    { id: "regulator", name: "Friendly Regulator", price: 120, up: "First paid crisis response −$5M", down: "Start collapse +3",
      apply: function (m) { m.crisisDiscount = 5; m.startDelta.collapse += 3; } },
    { id: "permits", name: "Pre-Approved Permits", price: 120, up: "First bunker order ignores public-network surcharges and delays", down: "Discount rooms cost +$2M",
      apply: function (m) { m.permitWaivers += 1; m.cheapExtra += 2; } },
    { id: "offshore", name: "Offshore Account", price: 140, up: "House pay-offs 20% cheaper; going private keeps 70% of deal cash", down: "Going private costs $10M paperwork",
      apply: function (m) { m.conversionRate = Math.max(m.conversionRate, 0.7); m.conversionFee += 10; } },
    { id: "retainer", name: "Retainer Engineer", price: 150, up: "Engineer costs $14M", down: "Cannot be hired before Q3",
      apply: function (m) { m.engineerCost = 14; m.engineerMinTurn = 3; } },
    { id: "legacy", name: "Legacy Holdings", price: 160, up: "Start owning one extra region", down: "That region starts at stress 2",
      apply: function (m) { m.extraRegion += 1; } }
  ];
  function perkById(id) { for (var i = 0; i < LD.PERKS.length; i++) if (LD.PERKS[i].id === id) return LD.PERKS[i]; return null; }

  /* Build the per-run modifier object. Deterministic per (exec, rating, perks). */
  function buildMods(exec, rating, perks) {
    var m = clone(LD.DEFAULT_MODS);
    m.startDelta = { cash: 0, unrest: 0, collapse: 0 };
    for (var i = 1; i <= rating && i < LD.RATINGS.length; i++) LD.RATINGS[i].apply(m);
    var slots = rating >= LD.PERK_CAP_RATING ? 1 : 2;
    (perks || []).slice(0, slots).forEach(function (id) { var p = perkById(id); if (p) p.apply(m); });
    m.upgradeMult = Math.round(m.upgradeMult * 1000) / 1000;
    return m;
  }

  /* Legacy Holdings: claim an extra, non-crisis region at stress 2. */
  function applyStartWorldMods(state) {
    var n = (state.mods && state.mods.extraRegion) || 0;
    if (!n || !state.world) return;
    var ids = LD.REGION_IDS.slice();
    var start = ids.indexOf(state.world.home);
    for (var k = 1; k < ids.length && n > 0; k++) {
      var id = ids[(start + k) % ids.length];
      var r = state.world.regions[id];
      if (r.owned || r.trait === "crisis") continue;
      r.owned = true;
      r.stress = Math.max(r.stress, 2);
      n -= 1;
      state.log.unshift({ turn: state.turn, text: "Legacy holdings: " + LD.REGION_NAMES[id] + " is already yours. The locals remember." });
    }
    if (LD.placePins) LD.placePins(state);
  }

  /* ---------- Board Mandates (one optional objective per run, +15 ◈) ---------- */
  LD.MANDATE_BONUS = 15;
  LD.MANDATES = [
    { id: "early", text: "Seal before Q7", check: function (s) { return s.turn <= 6; } },
    { id: "public", text: "Never Go private", check: function (s) { return !s.converting; } },
    { id: "empire", text: "Seal while owning 4+ regions", check: function (s) { return LD.ownedCount(s) >= 4; } },
    { id: "calm", text: "Finish with unrest under 30", check: function (s) { return s.unrest < 30; } },
    { id: "sound", text: "Win with every room Sound", check: function (s) { return LD.SYSTEMS.every(function (x) { return s.bunker[x.id].quality === "sound"; }); } },
    { id: "lean", text: "Win with no engineer", check: function (s) { return !s.engineer; } }
  ];
  function mandateById(id) { for (var i = 0; i < LD.MANDATES.length; i++) if (LD.MANDATES[i].id === id) return LD.MANDATES[i]; return null; }
  function pickMandate(seed, execId) {
    var h = LD.hashString("mandate:" + seed + ":" + execId);
    return LD.MANDATES[h % LD.MANDATES.length].id;
  }
  /* Mandates only pay on a successful exit. */
  function mandateMet(state) {
    var m = mandateById(state.mandate);
    if (!m || !state.ending || state.ending.kind !== "win") return false;
    return !!m.check(state);
  }

  /* ---------- Seal bonus: rooms overbuilt to Lv 3 pay out when the doors close with you inside ---------- */
  LD.SEAL_BONUS = {
    room: { div: 6, xp: 10 }, full: { div: 20, xp: 30, cosmetic: "cos:rooms:gilded" },
    rooms: {
      air: { title: "Clean-room air", line: "The scrubbers are rated for a city. They clean the air for twelve." },
      water: { title: "Deep cistern", line: "The cistern holds ten years of water. The town's well held ten days." },
      power: { title: "Triple redundancy", line: "Three generators, two spares. The lights will outlive the shareholders." },
      food: { title: "Full larder", line: "The larder is stocked to the ceiling. Nobody will ask who the peaches were for." }
    },
    fullTitle: "The doors close on a fortress",
    fullLine: "Every room overbuilt. The brochure calls it generational resilience."
  };
  /* What sealing now would pay for Lv 3 rooms (win = only counted on a successful seal). */
  function sealBonus(state) {
    var B = LD.SEAL_BONUS, rooms = [];
    LD.SYSTEMS.forEach(function (s) {
      var b = state.bunker && state.bunker[s.id];
      if (b && b.level >= 3) rooms.push({ id: s.id, name: s.name, title: B.rooms[s.id] ? B.rooms[s.id].title : s.name, line: B.rooms[s.id] ? B.rooms[s.id].line : "" });
    });
    var full = rooms.length === LD.SYSTEMS.length;
    var div = rooms.length * B.room.div + (full ? B.full.div : 0), xp = rooms.length * B.room.xp + (full ? B.full.xp : 0);
    return { rooms: rooms, n: rooms.length, full: full, div: div, xp: xp, perRoom: B.room.div, fullDiv: B.full.div };
  }
  LD.sealBonus = sealBonus;

  /* ---------- Dividends (◈): the Shareholder Letter ---------- */
  function computeDividends(state) {
    var win = !!(state.ending && state.ending.kind === "win");
    var lines = [];
    function add(label, amount, note, kind) { lines.push({ label: label, amount: amount, note: note || "", kind: kind || "base" }); }
    add("Filing fee", 10, "Paid on every run");
    var q = Math.min(state.turn, 12);
    add("Tenure", (win ? 3 : 2) * q, q + " quarters × " + (win ? 3 : 2));
    var fac = 0;
    LD.SYSTEMS.forEach(function (s) {
      var b = state.bunker[s.id];
      if (b.level >= 2) fac += 5;
      if (b.level >= 3) fac += 3;
      if (b.level >= 2 && LD.systemReliable(state, s.id)) fac += 2;
    });
    add("Facilities", fac, "Rooms at Lv2+, Lv3, reliable");
    add("Retained earnings", Math.min(15, Math.floor(Math.max(0, state.cash) / 4)), "Cash ÷ 4, max 15");
    var bosses = state.fy ? state.fy.bosses : 0;
    add("Bosses beaten", 10 * bosses, bosses + " × 10");
    if (win && LD.fyHas && LD.fyHas(state, "penthouse")) {
      if (LD.isHouse && LD.isHouse(state)) {
        var held = LD.SYSTEMS.filter(function (s) { return LD.systemReliable(state, s.id); }).length;
        if (held) add("Penthouse Suite", 3 * held, held + " reliable room" + (held === 1 ? "" : "s") + " × 3", "win");
      } else {
        var l3 = LD.SYSTEMS.filter(function (s) { return state.bunker[s.id].level >= 3; }).length;
        if (l3) add("Penthouse Suite", 3 * l3, l3 + " Lv 3 room" + (l3 === 1 ? "" : "s") + " × 3", "win");
      }
    }
    if (win) {
      var sb = LD.sealBonus ? LD.sealBonus(state) : sealBonus(state);
      if (LD.isHouse && LD.isHouse(state)) {
        if (sb.full) add("Well-stocked house", sb.fullDiv, "Four rooms on, Nia in, stores at 5+", "win");
      } else {
        if (sb.n) add("Overbuilt rooms", sb.n * sb.perRoom, sb.rooms.map(function (r) { return r.name; }).join(", ") + " at Lv 3 × " + sb.perRoom, "win");
        if (sb.full) add("Fortress seal", sb.fullDiv, "All 4 rooms at Lv 3", "win");
      }
      add("Successful exit", 25, "The doors closed with you inside", "win");
      add("Headroom", Math.max(0, Math.floor((90 - state.collapse) / 2)), "Sealed at collapse " + state.collapse, "win");
    }
    var md = mandateById(state.mandate);
    var met = mandateMet(state);
    if (md) {
      var mdText = md.text;
      if (LD.isHouse && LD.isHouse(state) && state.mandate === "public") mdText = "Never use the late contractor";
      add("Board mandate", met ? LD.MANDATE_BONUS : 0, mdText + (met ? " · met" : win ? " · missed" : " · needs a win"), "win");
    }
    var baseSub = 0, winSub = 0;
    lines.forEach(function (l) { if (l.kind === "win") winSub += l.amount; else baseSub += l.amount; });
    var rating = state.rating | 0;
    var bm = ratingBaseMult(rating), wm = ratingMultiplier(rating);
    var total = Math.round(baseSub * bm + winSub * wm);
    var out = { lines: lines, subtotal: baseSub + winSub, baseSubtotal: baseSub, winSubtotal: winSub, baseMult: bm, winMult: wm,
      rating: rating, multiplier: wm, total: total, win: win, mandateMet: met };
    /* Board Scrutiny pays: +6% per tier on the whole payout (MG-14 P5). Absent at BS 0. */
    var bs = state.fy && state.fy.bs | 0;
    if (bs > 0 && LD.BS) { var bsb = Math.round(total * LD.BS.PAY * bs); lines.push({ label: "Board Scrutiny ▲" + bs, amount: bsb, note: "+" + Math.round(LD.BS.PAY * bs * 100) + "% for the deck you brought in", kind: "bs" }); out.bs = bs; out.bsBonus = bsb; out.total = total + bsb; }
    return out;
  }

  /* ---------- Save data ---------- */
  function migrateMeta(meta) {
    meta = meta || {};
    if (typeof meta.dividends !== "number" || !isFinite(meta.dividends)) meta.dividends = 0;
    if (typeof meta.spent !== "number") meta.spent = 0;
    if (!Array.isArray(meta.owned)) meta.owned = [];
    if (!meta.ratingByExec || typeof meta.ratingByExec !== "object") meta.ratingByExec = {};
    if (!Array.isArray(meta.mandatesDone)) meta.mandatesDone = [];
    if (!Array.isArray(meta.equipped)) meta.equipped = [];
    if (!Array.isArray(meta.packsOff)) meta.packsOff = [];
    if (!meta.cosmetics || typeof meta.cosmetics !== "object") meta.cosmetics = {};
    if (!meta.lifetime || typeof meta.lifetime !== "object") meta.lifetime = {};
    ["dividends", "runs", "wins", "quarters"].forEach(function (k) { if (typeof meta.lifetime[k] !== "number") meta.lifetime[k] = 0; });
    if (typeof meta.finished !== "number") meta.finished = 0;
    if (typeof meta.wins !== "number") meta.wins = 0;
    /* Fiscal Year: XP per executive and one-time first clears per executive × rating. Ratings carry over. */
    if (!meta.xp || typeof meta.xp !== "object") meta.xp = {};
    if (!Array.isArray(meta.fyClears)) meta.fyClears = [];
    /* Asset Prospectus: what you have seen and found, across runs. */
    if (!meta.codex || typeof meta.codex !== "object") meta.codex = {};
    if (!meta.codex.seen || typeof meta.codex.seen !== "object") meta.codex.seen = {};
    if (!meta.codex.found || typeof meta.codex.found !== "object") meta.codex.found = {};
    /* Executive seats earned under the old gates stay yours. */
    LD.EXECUTIVES.forEach(function (ex) {
      if (!ex.unlocked && ex.unlock !== "buy" && LD.isExecutiveUnlocked(ex.id, { finished: meta.finished, wins: meta.wins, owned: [] })) {
        if (meta.owned.indexOf("exec:" + ex.id) === -1) meta.owned.push("exec:" + ex.id);
      }
    });
    meta.equipped = meta.equipped.filter(function (id) { return meta.owned.indexOf("perk:" + id) !== -1; }).slice(0, perkSlots(meta));
    migrateCards(meta);
    return meta;
  }

  function ratingUnlocked(meta, execId) { return Math.min(LD.RATINGS.length - 1, (meta.ratingByExec && meta.ratingByExec[execId]) | 0); }
  function perkSlots(meta, rating) {
    var s = meta && meta.owned && meta.owned.indexOf("slot:2") !== -1 ? 2 : 1;
    if (rating != null && rating >= LD.PERK_CAP_RATING) s = 1;
    return s;
  }

  /* Apply a finished run to the save. Returns { meta, payout, newRating }. Pure. */
  function applyRunEnd(meta, state) {
    meta = migrateMeta(clone(meta));
    var payout = computeDividends(state);
    meta.dividends += payout.total;
    meta.lifetime.dividends += payout.total;
    meta.lifetime.runs += 1;
    meta.lifetime.quarters += state.turn;
    var newRating = null;
    if (payout.win) {
      meta.lifetime.wins += 1;
      var r = state.rating | 0;
      var cur = ratingUnlocked(meta, state.executiveId);
      if (r >= cur && r < LD.RATINGS.length - 1) { meta.ratingByExec[state.executiveId] = r + 1; newRating = r + 1; }
      if (!meta.bestRating) meta.bestRating = {};
      meta.bestRating[state.executiveId] = Math.max(meta.bestRating[state.executiveId] == null ? -1 : meta.bestRating[state.executiveId], r);
    }
    var mandateFirst = !!(payout.mandateMet && meta.mandatesDone.indexOf(state.mandate) === -1);
    if (payout.mandateMet && meta.mandatesDone.indexOf(state.mandate) === -1) meta.mandatesDone.push(state.mandate);
    /* The Card File: offered cards are seen, picks are filed, a first mandate files its Rare. */
    var cardsFiled = fileRun(meta, state, payout);
    if (mandateFirst && CF.MANDATE_CARD[state.mandate]) {
      var mr = fileCard(meta, CF.MANDATE_CARD[state.mandate]);
      if (mr === "filed") cardsFiled.filed.push(CF.MANDATE_CARD[state.mandate]); else if (mr === "dup") cardsFiled.dups.push(CF.MANDATE_CARD[state.mandate]);
      cardsFiled.mandate = CF.MANDATE_CARD[state.mandate];
    }
    /* First clear (one-time per executive × rating) and executive XP. */
    var tier = state.rating | 0, ex = state.executiveId;
    var xpGain = LD.runXp ? LD.runXp(state) : 0;
    payout.firstClear = null;
    if (payout.win) {
      var key = ex + ":" + tier;
      if (meta.fyClears.indexOf(key) === -1) {
        var fc = LD.FIRST_CLEAR(tier);
        meta.fyClears.push(key);
        payout.firstClear = fc;
        meta.dividends += fc.div;
        meta.lifetime.dividends += fc.div;
        payout.total += fc.div;
        xpGain += fc.xp;
      }
    }
    /* Fortress seal: the first one unlocks the Gilded Vault fit-out (an existing Portfolio cosmetic). */
    payout.sealUnlock = null;
    if (payout.win) {
      var fsb = LD.sealBonus ? LD.sealBonus(state) : sealBonus(state), ck = LD.SEAL_BONUS.full.cosmetic;
      if (fsb.full && meta.owned.indexOf(ck) === -1) { meta.owned.push(ck); payout.sealUnlock = ck; }
    }
    var before = LD.levelFromXp((meta.xp[ex] | 0));
    meta.xp[ex] = (meta.xp[ex] | 0) + xpGain;
    var after = LD.levelFromXp(meta.xp[ex]);
    var newPerks = LD.LEVEL_PERKS.filter(function (p) { return p.lv > before.level && p.lv <= after.level; });
    var xpInfo = { exec: ex, gain: xpGain, before: before, after: after, total: meta.xp[ex], newPerks: newPerks, levelUp: after.level > before.level };
    return { meta: meta, payout: payout, newRating: newRating, xp: xpInfo, cards: cardsFiled };
  }

  /* ---------- The Card File (MG-14 phase 1, 2026-12-01) ----------
     A collection that lasts between runs, plus a fixed 10-card starting deck per executive:
     the signature fixer's 2 cards (locked) + 8 slots from the shared pool.
     meta.cards {id: copies} · meta.cardSeen {id: 1} · meta.decks {execId: [8 ids]} · meta.cardDups {id: n} (phase 3 upgrade fuel).
     Hooks for later phases: CF.GRADE (upgrades), CF.EXEC_ONLY (exec cards), CF.power (Board Scrutiny). */
  var CF = LD.CF = {
    v: 1,
    SLOTS: 8,
    PRICE: { C: 40, U: 90, R: 180 },
    COPY_CAP: { S: 4, C: 2, U: 1, R: 1 },
    RARITY_CAP: { U: 3, R: 1 },
    TYPES: ["Shared", "Silent", "Lobbyist", "Lawyer", "PR", "Fellow"],
    DEFAULT: ["talking", "talking", "talking", "talking", "nocomment", "nocomment", "nocomment", "nocomment"],
    MANDATE_CARD: { early: "revolving", "public": "crisiscomms", empire: "boardseat", calm: "longterm", sound: "played", lean: "margincall" },
    /* Phase 2: permanent Grades. ◈ + duplicates per step; a missing duplicate can be paid for at DUP_PRICE. */
    GRADE: { MAX: 3, DUP_PRICE: 40, COST: { S: { 2: [50, 1], 3: [120, 2] }, C: { 2: [50, 1], 3: [120, 2] }, U: { 2: [80, 1], 3: [180, 2] }, R: { 2: [150, 1], 3: [300, 2] } } },
    EXEC_ONLY: null
  };
  function cfDef(id) { return LD.cardDef ? LD.cardDef(id) : null; }
  /* Can this card ever sit in a pre-run deck? No curses, era cards, room or private cards. */
  function cfEligible(id) {
    var d = cfDef(id);
    return !!(d && CF.TYPES.indexOf(d.t) !== -1 && CF.COPY_CAP[d.r] != null && !d.era && !d.liability);
  }
  function cfPool() { return (LD.CARDS || []).filter(function (c) { return cfEligible(c.id); }).map(function (c) { return c.id; }); }
  function cfCap(id) { var d = cfDef(id); return d ? CF.COPY_CAP[d.r] | 0 : 0; }
  function cfDefaultOwned() {
    var o = { talking: 4, nocomment: 4 };
    cfPool().forEach(function (id) { var d = cfDef(id); if (d.r === "C" && (d.t === "Shared" || d.t === "Silent")) o[id] = 2; });
    return o;
  }
  /* Starters first, then by id: the same 8 cards always build the same deck (and today's default exactly). */
  function cfCanon(list) {
    var rank = { talking: 0, nocomment: 1 };
    return list.slice().sort(function (a, b) {
      var ra = rank[a] != null ? rank[a] : 2, rb = rank[b] != null ? rank[b] : 2;
      return ra - rb || (a < b ? -1 : a > b ? 1 : 0);
    });
  }
  function migrateCards(meta) {
    if (!LD.CARDS || !LD.cardDef) return meta;
    if (!meta.cards || typeof meta.cards !== "object" || Array.isArray(meta.cards)) {
      meta.cards = cfDefaultOwned();
      /* Players from before the Card File: the Commons of every signature-fixer type they have played, once they have a win. */
      if ((meta.lifetime && meta.lifetime.wins | 0) >= 1 && LD.FIXERS) {
        var types = {};
        Object.keys(meta.xp || {}).forEach(function (ex) {
          if (!(meta.xp[ex] > 0)) return;
          var fx = LD.FIXERS.filter(function (x) { return x.sig === ex; })[0]; if (fx) types[fx.t] = 1;
        });
        cfPool().forEach(function (id) { var d = cfDef(id); if (d.r === "C" && types[d.t] && !meta.cards[id]) meta.cards[id] = 1; });
      }
    }
    Object.keys(meta.cards).forEach(function (id) {
      var n = meta.cards[id] | 0;
      if (!cfEligible(id) || n <= 0) delete meta.cards[id]; else meta.cards[id] = Math.min(n, cfCap(id));
    });
    if (!meta.cardSeen || typeof meta.cardSeen !== "object") meta.cardSeen = {};
    if (!meta.cardDups || typeof meta.cardDups !== "object") meta.cardDups = {};
    if (!meta.decks || typeof meta.decks !== "object" || Array.isArray(meta.decks)) meta.decks = {};
    if (!meta.grades || typeof meta.grades !== "object" || Array.isArray(meta.grades)) meta.grades = {};
    Object.keys(meta.grades).forEach(function (id) { var g = meta.grades[id] | 0; if (!cfEligible(id) || g < 2) delete meta.grades[id]; else meta.grades[id] = Math.min(CF.GRADE.MAX, g); });
    meta.cardsV = CF.v;
    return meta;
  }
  function cfOwned(meta, id) { return (meta && meta.cards && meta.cards[id]) | 0; }
  function cfSeen(meta, id) { return !!(cfOwned(meta, id) || (meta && meta.cardSeen && meta.cardSeen[id])); }
  /* What is wrong with an 8-card slot list for this save? [] when legal. */
  function deckProblems(meta, list) {
    var out = [];
    if (!Array.isArray(list) || list.length !== CF.SLOTS) { out.push("The deck needs exactly " + CF.SLOTS + " cards besides the fixer's two."); return out; }
    var n = {}, rar = { U: 0, R: 0 };
    list.forEach(function (id) { n[id] = (n[id] | 0) + 1; var d = cfDef(id); if (d && rar[d.r] != null) rar[d.r]++; });
    Object.keys(n).forEach(function (id) {
      var d = cfDef(id);
      if (!cfEligible(id)) out.push((d ? d.name : id) + " can't start a run.");
      else if (n[id] > cfCap(id)) out.push("At most " + cfCap(id) + " " + d.name + ".");
      else if (n[id] > cfOwned(meta, id)) out.push("You own " + cfOwned(meta, id) + " " + d.name + ".");
    });
    if (rar.U > CF.RARITY_CAP.U) out.push("At most " + CF.RARITY_CAP.U + " Uncommons.");
    if (rar.R > CF.RARITY_CAP.R) out.push("At most " + CF.RARITY_CAP.R + " Rare.");
    return out;
  }
  /* The 8 slots a run starts with: the saved deck when it is legal, else today's starter. */
  function deckFor(meta, execId) {
    var s = meta && meta.decks && meta.decks[execId];
    if (Array.isArray(s) && !deckProblems(meta, s).length) return cfCanon(s);
    return CF.DEFAULT.slice();
  }
  function isDefaultDeck(list) { return cfCanon(list).join() === CF.DEFAULT.join(); }
  /* Which starter fills a freed slot: Talking Points for Pressure cards, No Comment otherwise, within the 4 owned. */
  function fillerFor(id, list) {
    var d = cfDef(id), pref = d && (d.p || 0) >= (d.d || 0) && d.p ? "talking" : "nocomment", alt = pref === "talking" ? "nocomment" : "talking";
    var cnt = function (x) { return list.filter(function (y) { return y === x; }).length; };
    return cnt(pref) < 4 ? pref : cnt(alt) < 4 ? alt : pref;
  }
  /* Edit an executive's deck. op: add (replaces a like starter, or slot ix when given), remove (slot ix or id), reset. Pure. */
  function editDeck(meta, execId, op) {
    meta = migrateMeta(clone(meta));
    var list = deckFor(meta, execId).slice();
    if (op.kind === "reset") { delete meta.decks[execId]; return { ok: true, meta: meta, deck: CF.DEFAULT.slice() }; }
    if (op.kind === "add") {
      var id = op.id, d = cfDef(id);
      if (!cfEligible(id)) return { ok: false, error: (d ? d.name : "That card") + " can't start a run.", meta: meta };
      var ix = op.slot != null ? op.slot | 0 : -1;
      if (ix < 0) {
        var want = d.p && (d.p || 0) >= (d.d || 0) ? "talking" : "nocomment", other = want === "talking" ? "nocomment" : "talking";
        ix = list.indexOf(want); if (ix < 0) ix = list.indexOf(other);
        if (ix < 0) return { ok: false, error: "No starter left to replace. Tap a deck card to swap.", meta: meta, needSlot: true };
      }
      if (ix >= list.length) return { ok: false, error: "No such slot.", meta: meta };
      var next = list.slice(); next[ix] = id;
      var bad = deckProblems(meta, next);
      if (bad.length) return { ok: false, error: bad[0], meta: meta };
      list = next;
    } else if (op.kind === "remove") {
      var ri = op.slot != null ? op.slot | 0 : list.lastIndexOf(op.id);
      if (ri < 0 || ri >= list.length) return { ok: false, error: "That card isn't in the deck.", meta: meta };
      var rid = list[ri];
      if (rid === "talking" || rid === "nocomment") {
        var swap = rid === "talking" ? "nocomment" : "talking";
        if (list.filter(function (x) { return x === swap; }).length >= 4) return { ok: false, error: "Starters fill empty slots. Add a card to replace it.", meta: meta };
        list[ri] = swap;
      } else list[ri] = fillerFor(rid, list.filter(function (_, k) { return k !== ri; }));
    } else return { ok: false, error: "Unknown edit.", meta: meta };
    list = cfCanon(list);
    if (isDefaultDeck(list)) delete meta.decks[execId]; else meta.decks[execId] = list;
    return { ok: true, meta: meta, deck: list };
  }
  function cardPrice(id) { var d = cfDef(id); return d ? CF.PRICE[d.r] || 0 : 0; }
  function buyCard(meta, id) {
    meta = migrateMeta(clone(meta));
    var d = cfDef(id), price = cardPrice(id);
    if (!cfEligible(id) || !price) return { ok: false, error: "Not for sale.", meta: meta };
    if (!cfSeen(meta, id)) return { ok: false, error: "Find it in a run first.", meta: meta };
    if (cfOwned(meta, id) >= cfCap(id)) return { ok: false, error: "You have all the copies a deck can hold.", meta: meta };
    if (meta.dividends < price) return { ok: false, error: "The board wants " + price + " ◈. You have " + meta.dividends + ".", meta: meta };
    meta.dividends -= price; meta.spent += price;
    meta.cards[id] = cfOwned(meta, id) + 1;
    return { ok: true, meta: meta, card: d, price: price };
  }
  /* File one copy (or a duplicate past the cap). Returns "filed" | "dup" | null. */
  function fileCard(meta, id) {
    if (!cfEligible(id)) return null;
    meta.cardSeen[id] = 1;
    if (cfOwned(meta, id) < cfCap(id)) { meta.cards[id] = cfOwned(meta, id) + 1; return "filed"; }
    meta.cardDups[id] = (meta.cardDups[id] | 0) + 1; return "dup";
  }
  /* Run end: offered cards become seen; picked cards are filed (Rares only from a boss pick or a win); a first mandate files its Rare. */
  function fileRun(meta, state, payout) {
    var f = state.fy || {}, res = { filed: [], dups: [] };
    (f.cardSeen || []).forEach(function (id) { if (cfEligible(id)) meta.cardSeen[id] = 1; });
    (f.filed || []).forEach(function (p) {
      var d = cfDef(p.id); if (!d || !cfEligible(p.id)) return;
      if (d.r === "R" && !p.rare && !payout.win) return;
      var r = fileCard(meta, p.id); if (r === "filed") res.filed.push(p.id); else if (r === "dup") res.dups.push(p.id);
    });
    return res;
  }
  /* ---------- Grades (MG-14 phase 2): ★1 base, ★2, ★3. All copies of a card share its Grade. ---------- */
  /* The signature fixers' 2 cards sit locked in an exec's deck, so they can be graded without owning a copy. */
  function cfSigCard(id) { return !!(LD.FIXERS && LD.FIXERS.some(function (x) { return x.sig && x.cards.slice(0, 2).indexOf(id) !== -1; })); }
  LD.cfSigCard = cfSigCard;
  function cardGrade(meta, id) { return Math.max(1, Math.min(CF.GRADE.MAX, (meta && meta.grades && meta.grades[id]) | 0 || 1)); }
  /* What the next Grade costs: ◈, duplicates used, and ◈ for any duplicate you don't have. */
  function upgradeQuote(meta, id) {
    var d = cfDef(id), g = cardGrade(meta, id), next = g + 1;
    var q = { id: id, grade: g, next: next, ok: false, error: "", div: 0, dups: 0, have: (meta && meta.cardDups && meta.cardDups[id]) | 0, useDups: 0, buyDups: 0, total: 0 };
    if (!d || !cfEligible(id)) { q.error = "This card can't be graded."; return q; }
    if (g >= CF.GRADE.MAX) { q.error = "Already ★" + CF.GRADE.MAX + "."; q.max = true; return q; }
    if (!cfOwned(meta, id) && !cfSigCard(id)) { q.error = "File or buy a copy first."; return q; }
    var c = CF.GRADE.COST[d.r][next];
    q.div = c[0]; q.dups = c[1]; q.useDups = Math.min(q.have, q.dups); q.buyDups = q.dups - q.useDups;
    q.total = q.div + q.buyDups * CF.GRADE.DUP_PRICE;
    if ((meta.dividends | 0) < q.total) { q.need = q.total - (meta.dividends | 0); q.error = "Need " + q.need + " ◈ more: the board wants " + q.total + " ◈, you have " + (meta.dividends | 0) + "."; return q; }
    q.ok = true; return q;
  }
  function upgradeCard(meta, id) {
    meta = migrateMeta(clone(meta));
    var q = upgradeQuote(meta, id);
    if (!q.ok) return { ok: false, error: q.error, meta: meta, quote: q };
    meta.dividends -= q.total; meta.spent += q.total;
    if (q.useDups) { meta.cardDups[id] -= q.useDups; if (!meta.cardDups[id]) delete meta.cardDups[id]; }
    meta.grades[id] = q.next;
    return { ok: true, meta: meta, quote: q, grade: q.next };
  }
  /* The run's grade map (only ★2+), handed to createRun. */
  function gradesFor(meta) { var o = {}; Object.keys((meta && meta.grades) || {}).forEach(function (id) { if (meta.grades[id] > 1 && cfEligible(id)) o[id] = meta.grades[id]; }); return o; }
  /* MG-14 P5: the Board Scrutiny a deck brings (same count the run makes: the 8 slots + the 2 signature-fixer cards, with Grades). */
  LD.deckBS = function (meta, execId) {
    if (!LD.deckPower) return { dp: 0, bs: 0, pay: 0 };
    var fx = LD.sigFixer ? LD.sigFixer(execId) : null, ids = deckFor(meta, execId).concat(fx ? fx.cards : []), dp = LD.deckPower(ids, gradesFor(meta)), bs = LD.bsOfDp(dp);
    return { dp: dp, bs: bs, pay: Math.round(LD.BS.PAY * bs * 100) };
  };
  LD.cardGrade = cardGrade; LD.upgradeQuote = upgradeQuote; LD.upgradeCard = upgradeCard; LD.gradesFor = gradesFor;
  /* Hook for phase 5 (Board Scrutiny): a deck's power, 0 for today's starter; Grades add ★2 +1, ★3 +2. */
  CF.power = function (list, grades) { var P = { S: 0, C: 1, U: 2, R: 4 }; return (list || []).reduce(function (s, id) { var d = cfDef(id), g = grades && grades[id] | 0; return s + (d ? P[d.r] | 0 : 0) + (g > 1 ? g - 1 : 0); }, 0); };
  LD.cfEligible = cfEligible; LD.cfPool = cfPool; LD.cfCap = cfCap; LD.cfOwned = cfOwned; LD.cfSeen = cfSeen; LD.cfCanon = cfCanon;
  LD.deckProblems = deckProblems; LD.deckFor = deckFor; LD.isDefaultDeck = isDefaultDeck; LD.editDeck = editDeck;
  LD.cardPrice = cardPrice; LD.buyCard = buyCard; LD.fileCard = fileCard; LD.fileRun = fileRun; LD.cfDefaultOwned = cfDefaultOwned;

  /* ---------- The Boardroom (shop) ---------- */
  function shopItems() {
    var items = [];
    LD.EXECUTIVES.forEach(function (ex) {
      if (ex.unlocked || !ex.price) return;
      items.push({ key: "exec:" + ex.id, wing: "seats", name: ex.name, firm: ex.firm, price: ex.price,
        text: ex.blurb, alt: ex.unlock === "win-run" ? "or evacuate once" : ex.unlock === "three-runs" ? "or finish three runs" : "" });
    });
    LD.PERKS.forEach(function (p) {
      items.push({ key: "perk:" + p.id, wing: "perks", name: p.name, price: p.price, up: p.up, down: p.down });
    });
    items.push({ key: "slot:2", wing: "perks", name: "Second Perquisite slot", price: 300, up: "Equip two Perquisites", down: "Only one works at BB and below" });
    (LD.PACKS || []).forEach(function (p) {
      items.push({ key: "pack:" + p.id, wing: "prospectus", name: p.name, price: p.price, text: p.text });
    });
    LD.COSMETICS.forEach(function (c) {
      if (c.free) return;
      items.push({ key: "cos:" + c.slot + ":" + c.id, wing: "portfolio", name: c.name, price: c.price, text: c.text, slot: c.slot, id: c.id });
    });
    items.push({ key: "annual:history", wing: "annual", name: "Expanded archive", price: 40, text: "Run history keeps 50 entries and shows your best rating per executive." });
    return items;
  }
  function itemOwned(meta, key) {
    if (key.indexOf("exec:") === 0) return LD.isExecutiveUnlocked(key.slice(5), meta);
    return meta.owned.indexOf(key) !== -1;
  }
  function buyItem(meta, key) {
    meta = migrateMeta(clone(meta));
    var item = null;
    shopItems().forEach(function (it) { if (it.key === key) item = it; });
    if (!item) return { ok: false, error: "Not for sale.", meta: meta };
    if (itemOwned(meta, key)) return { ok: false, error: "Already yours.", meta: meta };
    if (meta.dividends < item.price) return { ok: false, error: "The board wants " + item.price + " ◈. You have " + meta.dividends + ".", meta: meta };
    meta.dividends -= item.price;
    meta.spent += item.price;
    meta.owned.push(key);
    return { ok: true, meta: meta, item: item };
  }

  /* ---------- Property Portfolio (cosmetics, pure flavour) ---------- */
  LD.COSMETIC_SLOTS = [["light", "Island lighting"], ["rooms", "Room finish"], ["stamp", "Seal stamp"]];
  LD.COSMETICS = [
    { slot: "light", id: "sunrise", name: "Sunrise", free: true, text: "The default dawn." },
    { slot: "light", id: "golden", name: "Golden Hour", price: 50, text: "Everything looks like a prospectus." },
    { slot: "light", id: "neon", name: "Neon Night", price: 50, text: "Magenta skies, emerald glass." },
    { slot: "light", id: "storm", name: "Storm Season", price: 50, text: "Moody, honest, slightly flooded." },
    { slot: "rooms", id: "standard", name: "Standard fit-out", free: true, text: "Contractor beige." },
    { slot: "rooms", id: "gilded", name: "Gilded Vault", price: 60, text: "Gold leaf on the air scrubbers." },
    { slot: "rooms", id: "brutalist", name: "Brutalist Concrete", price: 60, text: "Raw, cold, award-winning." },
    { slot: "rooms", id: "yacht", name: "Yacht Lounge", price: 60, text: "Teak, brass and denial." },
    { slot: "rooms", id: "server", name: "Server Farm", price: 60, text: "Blue light, cool air, no windows." },
    { slot: "stamp", id: "gold", name: "Gold Leaf", free: true, text: "The classic SEALED stamp." },
    { slot: "stamp", id: "redink", name: "Red Ink", price: 40, text: "A notary's signature." },
    { slot: "stamp", id: "neonsign", name: "Neon Sign", price: 40, text: "SEALED, in lights." }
  ];
  function cosmeticOwned(meta, slot, id) {
    var c = LD.COSMETICS.filter(function (x) { return x.slot === slot && x.id === id; })[0];
    return !!c && (c.free || meta.owned.indexOf("cos:" + slot + ":" + id) !== -1);
  }
  function equippedCosmetics(meta) {
    var out = {};
    LD.COSMETIC_SLOTS.forEach(function (sl) {
      var want = meta.cosmetics && meta.cosmetics[sl[0]];
      var def = LD.COSMETICS.filter(function (c) { return c.slot === sl[0] && c.free; })[0].id;
      out[sl[0]] = want && cosmeticOwned(meta, sl[0], want) ? want : def;
    });
    return out;
  }
  function activePacks(meta) {
    return (LD.PACKS || []).filter(function (p) { return meta.owned.indexOf("pack:" + p.id) !== -1 && (meta.packsOff || []).indexOf(p.id) === -1; }).map(function (p) { return p.id; });
  }
  LD.cosmeticOwned = cosmeticOwned;
  LD.equippedCosmetics = equippedCosmetics;
  LD.activePacks = activePacks;

  /* Will this owned region revolt when the quarter closes (as things stand)? */
  function willRevolt(state, id) {
    var r = state.world && state.world.regions[id];
    if (!r || !r.owned) return false;
    var next = r.plant ? r.stress + LD.PLANT.stressPerQuarter : r.stress - 1;
    return next >= LD.STRESS_REVOLT;
  }

  LD.ratingName = ratingName;
  LD.ratingMultiplier = ratingMultiplier;
  LD.ratingBaseMult = ratingBaseMult;
  LD.perkById = perkById;
  LD.buildMods = buildMods;
  LD.applyStartWorldMods = applyStartWorldMods;
  LD.mandateById = mandateById;
  LD.pickMandate = pickMandate;
  LD.mandateMet = mandateMet;
  LD.computeDividends = computeDividends;
  LD.migrateMeta = migrateMeta;
  LD.ratingUnlocked = ratingUnlocked;
  LD.perkSlots = perkSlots;
  LD.applyRunEnd = applyRunEnd;
  LD.shopItems = shopItems;
  LD.itemOwned = itemOwned;
  LD.buyItem = buyItem;
  LD.willRevolt = willRevolt;

  if (typeof module !== "undefined" && module.exports) module.exports = LD;
})(typeof globalThis !== "undefined" ? globalThis : this);

  