/* Life ladder, 1978 bosses and the home's fight powers (2026-12-06).
   Ned Loomis (rung 2) and Ike Rourke (rung 3), per /workspace/lw/mg23/bosses.md §2-3, built only from existing fight
   mechanics (Thick Skin, Resist / Weak / Immune, bribeUp, ramp, protest, ×1.5). The home's rooms are the
   house powers of house-powers.md, layer E (the same layer as Assets and traits):
     Typewriter (power) Pressure +1 / +2 on each Pressure card · Bed (air) Deniability +1 / +2 on each Deniability card
     Kitchen table (water) cash cards cost 1 / 2 less · Pantry (food) round 1: Lv 1 draw +1, Lv 2 also +1◆
     Hardened Door (sh_sig, rung 2 and up, once the home is complete): the first hit that gets through each fight is halved.
   Not built (flagged F in the dossier, not approved): Foreman's Pass (wk_sig vs Thick Skin), the noheal card,
   and the PR type tax on the General Strike (new attack code).
   Ike's round-3 heal and the Bond Pile-On's ramp (a round-3 move) were dropped: in a 3-round fight they never
   land a second time, so they cannot change the door. Loaded after ladder.js. */
(function (root) {
  "use strict";
  var LD = root.LD = root.LD || {};
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function art(name) { return (LD.LADDER_ART_FILES || []).indexOf(name) !== -1; }
  LD.ladderHasArt = art;

  /* ---------- Packets (S / Thick Skin / required R = S + 3×TS) ----------
     The dossier's 47 / 51 were written for a twelve-quarter deck (a perfect all-in run reaching 54). A ladder year is
     four quarters, four home jobs: the Q4 job finishes before the door. Retuned in tests/ladder-boss-sim.js (greedy
     fight bot, best-of-three reward picker, typ grades, N=200, four jobs): Loomis 30 → 54% with the rooms, 24% without (see the 2026-12-09 note below for the live S);
     Ike 35 → 49% with, 7% without. Thick Skin, tags and (non-round-3) moves stay as written. Externalize and Layoff
     cost 1◆. 2026-12-09, the Loomis cheese: he was weak to Law, so a File stacked with Law and Precarity (Externalize, Layoff,
     Handoff) beat him 100% on and off. He is now immune to Law (Legal and Precarity do nothing), still resists Money, and is
     weak to Shame; S 30 → 23 so a typical File still sits near 50% (48% with the rooms, 11% without, N=500). The old Law
     stack drops to 24%, and the 4 Talking Point + 2 Externalize + 2 Layoff File to 59% (bosses.md rev 6, balance-sim.md).
     Same day, Warm Handoff, Golden Handshake and Campaign Contribution cost +1 and Checking Your Watch costs 2 (the cheap-pressure
     fix), which pulled the typical File down by about 5 points, so Loomis went 23 → 22 (balance-sim.md §8).
     2026-12-09, the Ike cheese: he was weak to Solidarity, and Astroturf Rally (doubled against a Protest) made a Crowd stack
     beat him 100%; Law and Precarity stacks beat him 95-97%. He is now immune to Law (Legal and Precarity do nothing), resists
     Lobbyists and Solidarity, and is weak to Shame (a key with only two pressure cards, so no new stack); S 35 → 34. The engine
     reads one Immune per boss, so Lobbyists went from immune to half; a common-Lobbyist File is the one stack that now beats him
     (balance-sim.md §9). */
  /* 2026-12-10, MG-23 Step 1 (v4 tuning, approved): the Composure bar makes the boss doors a two-axis fight, so the packets go back
     to the sim's v4 numbers, Loomis 22 -> 23 and Ike 34 -> 35 (bar 12 / 18 in ladder.js LD.RUNG_TUNE; tests/rung-tune-sim.js). */
  LD.LADDER_PACKETS = { loomis: { s: 23, tsk: 3, dossier: 47 }, rourke: { s: 35, tsk: 3, dossier: 51 },
    crash: { s: 40, tsk: 4, dossier: 52 },
    /* rungs 5-6 (MG-33, plan rev 6 §3): Keene 42 / Thick Skin 5, Lang 44 / 3 */
    keene: { s: 42, tsk: 5, dossier: 51 }, lang: { s: 44, tsk: 2, dossier: 51 } };   /* MG-33 gate: Keene keeps the plan packet 42/5; Lang 44/3 played 43.7 live, so Thick Skin 3 -> 2 (r5build/balance-plan.md) */   /* the Ticker, rung 4 (mg28 rev 6 §3); only read on a ladder run at a built rung */
  LD.LADDER_TROPHIES = { loomis: ["cleanbooks", "bondpile"], rourke: ["picketline", "walkout"], crash: ["shortfloor", "circuitbreaker"], keene: ["pastdue", "deedoftrust"], lang: ["rexgreenmail", "poisonpill"] };
  LD.LADDER_WAIT = { boss: 0.04, div: 0.1, divCap: 0.3 };   /* Keep building: per quarter you leave the meeting waiting */

  /* ---------- Encounters, moves, faces ---------- */
  if (LD.ENCOUNTERS) {
    LD.ENCOUNTERS.loomis = { name: "The Comptroller's Office", sub: "Rung 2 boss \u00b7 the city's books", icon: "\ud83e\uddee", boss: true, pattern: ["lm_walk", "lm_miss", "lm_bond", "lm_miss"], win: "Your own key, and two trophy cards" };
    LD.ENCOUNTERS.rourke = { name: "The General Strike", sub: "Rung 3 boss \u00b7 the Calder Steel gate", icon: "\u270a", boss: true, pattern: ["ik_down", "ik_picket", "ik_general", "ik_picket"], win: "A firm with your name on it, and two trophy cards" };
  }
  if (LD.ENCOUNTERS) {
    LD.ENCOUNTERS.keene = { name: "The Glass Floor", sub: "Rung 5 boss \u00b7 the note on your rooms", icon: "\ud83d\udd11", boss: true, pattern: ["kn_note", "kn_repo", "kn_adj", "kn_repo"], win: "A partner's chair, and two trophy cards" };
    LD.ENCOUNTERS.lang = { name: "The Rented War Room", sub: "Rung 6 boss \u00b7 the island, priced by the site", icon: "\ud83c\udff7\ufe0f", boss: true, pattern: ["rx_green", "rx_strip", "rx_board", "rx_strip"], win: "Your own island, and two trophy cards" };
  }
  if (LD.BOSSES) {
    LD.BOSSES.keene = { name: "Cora Keene", icon: "\ud83d\udd11", kicker: "Rung 5 boss", act: 2 };
    LD.BOSSES.lang = { name: "Rex Lang", icon: "\ud83c\udff7\ufe0f", kicker: "Rung 6 boss", act: 2 };
    LD.BOSSES.loomis = { name: "Ned Loomis", icon: "\ud83e\uddee", kicker: "Rung 2 boss", act: 1 };
    LD.BOSSES.rourke = { name: "Ike Rourke", icon: "\u270a", kicker: "Rung 3 boss", act: 1 };
  }
  /* Loomis's hits keep their meter (rung 2 reads it as Neighbours): the story is the stair hearing the audit through
     the walls, so the folders say so (plan §6c, Loomis folder rewrite). Moving them to Cash would change the fight. */
  var MOVES = {
    lm_walk: { label: "Walk the Books", meter: "unrest", bribeUp: 2, rtext: "the stair hears every word \u00b7 +2 for every paid card you've played", say: "Walk us through the miss. Slowly." },
    lm_miss: { label: "You Missed the Number", meter: "collapse", rtext: "the adding machine prints it", say: "The adding machine does not lie." },
    lm_bond: { label: "The Bond Pile-On", meter: "unrest", bribeUp: 2, rtext: "the whole stair hears the bond desk \u00b7 +2 per paid card", say: "The bond desk has a question. And another." },
    ik_down: { label: "Down Tools", meter: "unrest", protest: true, rtext: "the mills walk out", say: "Twenty-two years at that furnace. Nobody crosses." },
    ik_june: { label: "Down Tools", meter: "unrest", protest: true, ramp: 2, rtext: "grows +2 each time it lands", say: "You took the job. You don't get the city." },
    ik_picket: { label: "Picket Line", meter: "unrest", protest: true, mult: 1.5, rtext: "\u00d71.5", say: "The gate holds." },
    ik_general: { label: "General Strike", meter: "unrest", protest: true, mult: 1.5, rtext: "\u00d71.5", say: "Week twelve. Still here." },
    /* rungs 5-6 (MG-33). rider "repo" / "sitestrip": a room loses a level (never below Lv 1, so the goal stands); junk / lockRoom are card attacks that fire every time the move lands (Panic Room cancels the first per fight) */
    kn_note: { label: "The Note Comes Due", meter: "cash", cashTax: 2, rtext: "your cash cards cost +$2M this round", say: "Payment is due. The policy is not the note." },
    kn_repo: { label: "Repossession", meter: "cash", rider: "repo", at: 6, junk: "c_rate", rtext: "6+ through: a room loses a level (a financed one first) \u00b7 adds Adjustable Rate", say: "That's what the subdivision looks like, after." },
    kn_adj: { label: "The Adjustment", meter: "collapse", ramp: 2, rtext: "grows +2 each time it lands", say: "The fire was an exclusion. The note was not." },
    rx_green: { label: "Greenmail", meter: "cash", say: "Buy my stake back. At my price." },
    rx_strip: { label: "Asset Strip", meter: "cash", rider: "sitestrip", at: 6, lockRoom: true, rtext: "6+ through: a site loses a level \u00b7 locks a Room card", say: "I'll sell the Villa first." },
    rx_board: { label: "The Board's Number", meter: "cash", ramp: 2, rtext: "grows +2 each time it lands", say: "Your board has my number. Shall we call them?" }
  };
  Object.keys(MOVES).forEach(function (k) { if (LD.INTENTS) LD.INTENTS[k] = MOVES[k]; if (LD.oppMoves) LD.oppMoves[k] = MOVES[k]; });
  var FACES = {
    loomis_b: { act: 1, boss: "loomis", who: "Ned Loomis", short: "Loomis", role: "City Comptroller", art: "loomis", stand: "brennan", standAr: 0.69, room: "books", standRoom: "earnings", place: "The ledger office, City Hall", ar: 0.854,
      pattern: ["lm_walk", "lm_miss", "lm_bond", "lm_miss"], debate: "Who certifies the numbers",
      why: "The comptroller will see you. Bring the books you filed.",
      open: "Sit. The lamp stays on. We'll go line by line.", hit: ["Hm. Carry the one.", "That column adds up. Annoyingly.", "I'll note that."], block: ["The machine disagrees.", "Line nine. Again."],
      react: { money: "An envelope. In this office. I'll enter it as income.", public: "The papers don't audit. I do.", law: "Statute and page. Finally, someone who reads." },
      end: { bought: "Certified. Don't make me regret the stamp.", converted: "The bond desk could use a clerk who adds. Monday, eight sharp.",
        broken: "Clean books. This time.", exposed: "You found the surplus sale. Close the ledger. Quietly.", ignored: "I'll sign. Nobody reads the comptroller's report anyway.",
        martyred: "Go on, then. The whole stair heard you shout at an old man.", pyrrhic: "Certified. Look at what it cost you to add it up.", deal: "Restate line nine and I'll initial the rest.",
        reconciled: "You brought the receipts in a shoebox, in order. Sit. I'll show you how it's done.", walked: "The numbers stand. So do I." } },
    ike_b: { act: 1, boss: "rourke", who: "Ike Rourke", short: "Ike", role: "Millwright, chair of the General Strike", art: "ike", stand: "varga", standAr: 0.854, room: "steelgate", place: "The Calder Steel gate", ar: 0.854,
      pattern: ["ik_down", "ik_picket", "ik_general", "ik_picket"], debate: "The general strike, at your gate",
      why: "The mills have walked out. Ike Rourke is at the Calder Steel gate.",
      open: "Coffee's cold. We're not.", hit: ["Hm.", "We've had worse winters.", "That one landed."], block: ["The gate holds.", "Nobody crosses."],
      react: { money: "Strike pay's thin. It's still not for sale.", public: "Bring your cameras. The line likes an audience.", law: "Injunction? We've papered the gate with them." },
      end: { bought: "Contract signed. Don't think we're friends.", converted: "Your firm's hiring? Then it hires from the line. All of them.",
        broken: "You opened the gate. You didn't empty the street.", exposed: "So the company was selling the water too. The men will want to hear that from you.",
        ignored: "Nobody looked at you. Nobody had to. We're going home anyway.", martyred: "Walk through, then. The whole city watched you do it.",
        pyrrhic: "Gate's open. Half your street is on the line. Count that.", deal: "Ten percent and the pensions. Then we talk about the gate.",
        reconciled: "You brought coffee in week twelve. Hot. Sit by the brazier.", walked: "Week thirteen, then." } },
    keene_b: { act: 2, boss: "keene", who: "Cora Keene", short: "Keene", role: "Partner, Special Assets, Hills Mortgage & Fire", art: "keene", room: "keene", place: "Her glass floor, Hills Mortgage & Fire", ar: 0.606,
      pattern: ["kn_note", "kn_repo", "kn_adj", "kn_repo"], debate: "The note, the fire policy, and who pays for the smoke",
      why: "Cora Keene has the note on your rooms. She can see the subdivision from her floor.",
      open: "Sit if you like. This will be tidy.", hit: ["Noted.", "That's a fair point. It isn't a payment.", "I'll add it to your file."], block: ["The policy is not the note.", "Exclusion four."],
      react: { money: "Cash is a good start. It is not the schedule.", public: "The paper already ran the fire. It didn't run the note.", law: "Now you're reading the contract. Slowly. Good." },
      end: { bought: "The note is restructured. Don't make me regret the signature.", converted: "A partner who reads the schedule. We have a desk for that.",
        broken: "You held the rooms. The subdivision is still black.", exposed: "You found the exclusion. I will have to tell the board I let you.",
        ignored: "Nobody looked up from the smoke. Payment is still due.", martyred: "Walk out, then. The whole floor is watching you do it.",
        pyrrhic: "The rooms are yours. Look at what the note took to keep them.", deal: "Three payments, then we talk about the key.",
        reconciled: "You came up in the lift on your own. Sit. The view is worse than the file.", walked: "The key is tagged. Your door is next." } },
    lang_b: { act: 2, boss: "lang", who: "Rex Lang", short: "Rex", role: "Principal, Lang & Site", art: "rex", room: "lang", place: "A rented war room, Calder Island", ar: 0.606,
      pattern: ["rx_green", "rx_strip", "rx_board", "rx_strip"], debate: "Who owns the island once it's priced",
      why: "Rex Lang has a bid in. He has priced the island by the site.",
      open: "I'd already sold you in my head. Sorry. Sit.", hit: ["Hm. A rounding error.", "Fair. Not fair enough.", "I'll mark that down."], block: ["Priced in.", "I sold that last year."],
      react: { money: "Money's the one thing I can't be sold. Try another.", public: "Bring a camera. I price those too.", law: "Now there's a clause I'd have to read." },
      end: { bought: "Greenmail accepted. You paid more than the Villa's worth. Pleasure.", converted: "I could use someone who can't be sold. Monday.",
        broken: "You kept the sites. I'll find another island.", exposed: "You showed them the red sticker. The board won't forgive either of us.",
        ignored: "Nobody looked. I'll sell it quietly, then.", martyred: "Go on. Stand on the dock and tell them. I'll wait.",
        pyrrhic: "The island's yours. Look at what's left of it.", deal: "The Plant, the Desal, and the Dock. Not the Villa.",
        reconciled: "You came by boat. Alone. Sit. I'll show you the board.", walked: "The Villa goes first. Always the Villa." } },
    june_r3: { act: 1, boss: "rourke", who: "June Park", short: "June", role: "Chair of the General Strike", art: "june", room: "steelgate", place: "The Calder Steel gate", ar: 0.575, paid: true,
      pattern: ["ik_june", "ik_picket", "ik_general", "ik_picket"], debate: "The general strike, at your gate",
      why: "June Park has the hall. The city is out.",
      open: "Remember me? Now the whole city walks out.", hit: ["You did that last year too.", "Still hits."], block: ["The line holds.", "Solidarity, pal."],
      react: { money: "You tried that on Local 9. Try harder.", public: "The paper's on our side this time.", law: "Read us the clause. We wrote it." },
      end: { bought: "The city gets the contract. You don't get forgiven.", converted: "Your firm hires union or it doesn't hire. Shake on it.",
        broken: "Twice. Never again.", exposed: "You showed them the sale papers. They'll remember who did.", ignored: "Fine. Walk past. We'll still be here.",
        martyred: "Go on. Push through me in front of everyone.", pyrrhic: "You won the gate and lost the street.", deal: "Pensions first. Then the gate.",
        reconciled: "You came to the hall on your own. Sit down. Coffee's on.", walked: "Told you we'd be back." } }
  };
  function settleFaces() {
    Object.keys(FACES).forEach(function (id) {
      var F = FACES[id], O = Object.assign({}, F, { id: id });
      if (F.stand && !art("opp-" + F.art + "-idle")) { O.art = F.stand; O.ar = F.standAr; O.standIn = true; }
      if (F.standRoom && !art("room-" + F.room)) O.room = F.standRoom;
      if (LD.OPPONENTS) LD.OPPONENTS[id] = O;
    });
  }
  settleFaces();
  LD.ladderSettleFaces = settleFaces;
  if (LD.RES_BOSS) {
    LD.RES_BOSS.loomis = { r: ["f:money"], im: "f:law", w: "p:shame", tsk: 3 };
    LD.RES_BOSS.rourke = { r: ["t:Lobbyist", "p:solidarity"], im: "f:law", w: "p:shame", tsk: 3 };
    LD.RES_BOSS.keene = { im: "t:PR", r: [], w: "t:Lawyer", tsk: 5 };
    LD.RES_BOSS.lang = { im: "f:money", r: [], w: "t:Lawyer", tsk: 3 };
  }
  function wrap(name, fn) { var orig = LD[name]; if (typeof orig !== "function") return; LD[name] = function () { return fn.apply(null, [orig].concat([].slice.call(arguments))); }; }
  wrap("bossOpp", function (o, state, id) {
    if (id === "loomis") return "loomis_b";
    if (id === "keene") return "keene_b";
    if (id === "lang") return "lang_b";
    if (id === "rourke") { var fj = LD.oppFate && LD.oppFate(state, "june"); return fj && fj.how === "crushed" ? "june_r3" : "ike_b"; }
    return o(state, id);
  });
  LD.ladderPreFight = function (state, id) {
    var O = LD.oppById && LD.oppById(LD.bossOpp(state, id)); return O ? O.why : "";
  };

  /* ---------- The home's rooms in a fight ---------- */
  LD.LADDER_POWERS_OFF = false;   /* the balance sim turns the rooms off to check the doors still need them */
  function co(state) { return state && state.ladder && state.house && state.house.era ? state.house.era.company : null; }
  function lv(state, k) { var c = co(state); return c && c[k] ? c[k].lv | 0 : 0; }
  function on(state) { return !!(state && state.ladder && !LD.LADDER_POWERS_OFF); }
  LD.ladderPowers = function (state) {
    if (!state || !state.ladder) return null;
    var r = LD.rungOf(state), p = lv(state, "power"), a = lv(state, "air"), w = lv(state, "water"), f = r >= 3 ? lv(state, "food") : 0;
    return { pres: Math.min(p, 3), deny: a, cash: w, draw: f >= 1 ? 1 : 0, inf: f >= 2 ? 1 : 0, door: r >= 2 && LD.ladderGoalMet(state) };
  };
  LD.ladderCardBonus = function (state, fg, pp, dd) {
    if (!on(state)) return null;
    var P = LD.ladderPowers(state), out = { p: 0, d: 0 };
    if (pp > 0 && P.pres) out.p = P.pres;
    if (dd > 0 && P.deny) out.d = P.deny;
    return out.p || out.d ? out : null;
  };
  LD.ladderCashCut = function (state) { return on(state) ? LD.ladderPowers(state).cash : 0; };
  LD.ladderDoor = function (state) { return on(state) && LD.ladderPowers(state).door; };
  LD.ladderRoundBonus = function (state, fg) {
    if (!on(state) || (fg.round | 0) !== 1) return null;
    var P = LD.ladderPowers(state); return P.draw || P.inf ? { draw: P.draw, inf: P.inf } : null;
  };
  /* What the rooms do at the door, in words (hub and fight). */
  LD.ladderPowerLines = function (state) {
    var P = LD.ladderPowers(state); if (!P) return [];
    var out = [];
    if (P.pres) out.push({ room: "power", text: "Typewriter: Pressure +" + P.pres + " on each Pressure card" });
    if (P.deny) out.push({ room: "air", text: "Bed: Deniability +" + P.deny + " on each Deniability card" });
    if (P.cash) out.push({ room: "water", text: "Kitchen table: cash cards cost " + P.cash + " less" });
    if (P.draw) out.push({ room: "food", text: "Pantry: round 1, draw +1" + (P.inf ? " and +1\u25c6" : "") });
    if (P.door) out.push({ room: "door", text: "Hardened Door: the first hit that gets through is halved" });
    return out;
  };

  /* ---------- Boss fight set-up: the packet and the tags, at round 1 ---------- */
  wrap("houseFightStart", function (o, state, fg) {
    o(state, fg);
    if (!state || !state.ladder || !fg || !fg.boss || fg.lb || !LD.LADDER_PACKETS[fg.boss]) return;
    var P = LD.LADDER_PACKETS[fg.boss], L = state.ladder, w = LD.ladderWaited(state);
    fg.lb = { s: P.s, waited: w };
    fg.scrut = fg.max = Math.round(P.s * (1 + LD.LADDER_WAIT.boss * w));
    var R = JSON.parse(JSON.stringify(LD.RES_BOSS[fg.boss])); R.kind = "boss"; R.r = R.r || [];
    if (P.tsk != null) R.tsk = P.tsk;   /* MG-33: the packet's Thick Skin is the one that counts (the Ticker's 4 lived only here, so he fought with 0 before) */
    fg.res = R; fg.tskLeft = R.tsk | 0;
    if (L) { L.met = (L.met | 0) + 1; L.waitedAtFight = w; }
  });
  LD.ladderNoSettle = function (state) { var fg = state && state.fy && state.fy.fight; return !!(state && state.ladder && fg && fg.boss && LD.LADDER_PACKETS[fg.boss]); };
  /* Settle is off against the boss (plan §7). */
  wrap("fightSettle", function (o, state) {
    var fg = state && state.fy && state.fy.fight;
    if (state && state.ladder && fg && fg.boss && LD.LADDER_PACKETS[fg.boss]) return { ok: false, error: "There is no settling with " + fg.name + ".", state: state };
    return o(state);
  });
  wrap("bossInfo", function (o, state, q) {
    var info = o(state, q);
    if (!info || !state || !state.ladder || !LD.LADDER_PACKETS[info.id]) return info;
    var P = LD.LADDER_PACKETS[info.id], O = LD.oppById(LD.bossOpp(state, info.id)), w = LD.ladderWaited(state, info.q);
    var s = Math.round(P.s * (1 + LD.LADDER_WAIT.boss * w));
    info.scrutiny = s; info.tsk = P.tsk; info.rounds = LD.DOOR.BOSS_ROUNDS;
    info.pre = O ? O.why : "";
    info.who = O ? O.who : info.name;
    info.afterJob = !!(q == null ? state.turn : q) >= LD.LADDER_QUARTERS && !(state.ladder.gate && state.ladder.gate.q === (q == null ? state.turn : q) && (q == null ? state.turn : q) < LD.LADDER_QUARTERS);
    info.demand = (info.afterJob ? "After this quarter's job, a card fight in " : "A card fight in ") + (O ? O.place.toLowerCase().replace(/^the /, "the ") : "their room") + ": Scrutiny " + s + ", Thick Skin " + P.tsk + " a round, 3 rounds. " +
      O.pattern.slice(0, 3).map(function (k) { return LD.INTENTS[k].label; }).join(", then ") + ".";
    if (LD.ladderSigLines) { var sg = LD.ladderSigLines(state); if (sg.length) info.demand += " Your house: " + sg.join("; ") + "."; }
    info.beat = "Win: the promotion, and " + LD.LADDER_TROPHIES[info.id].map(function (id) { var c = LD.cardDef(id); return c ? c.name : id; }).join(" and ") + " for the Card File";
    info.miss = "Lose: what got through lands on your meters" + (LD.ladderTries(state) < 1 ? "; one more try this year" : "");
    return info;
  });

  /* ---------- The gate (plan §7): opt-in once the goal is met ---------- */
  function bossLog(state) { return (state.fy && state.fy.bossLog) || []; }
  LD.ladderTries = function (state) { return bossLog(state).filter(function (b) { return !b.beaten; }).length; };
  LD.ladderBeaten = function (state) { return bossLog(state).some(function (b) { return b.beaten; }); };
  /* Quarters the meeting was left waiting (Keep building). */
  LD.ladderWaited = function (state, q) {
    var L = state && state.ladder; if (!L || !L.gateQ || L.forced) return 0;
    q = q == null ? state.turn : q;
    return Math.max(0, Math.min(LD.LADDER_QUARTERS, q) - L.gateQ);
  };
  LD.ladderGate = function (state) {
    var L = state && state.ladder; if (!L) return null;
    var r = LD.rungOf(state), d = LD.rungDef(r);
    if (!d.boss) return null;
    var tries = LD.ladderTries(state), beaten = LD.ladderBeaten(state), goal = LD.ladderGoalMet(state), w = LD.ladderWaited(state);
    var g = { boss: d.boss, name: d.bossName, who: (LD.oppById(LD.bossOpp(state, d.boss)) || {}).who || d.bossName, goal: goal, beaten: beaten, tries: tries,
      retry: tries === 1, forced: !!L.forced, taken: !!(L.gate && L.gate.q === state.turn), q: state.turn, last: state.turn >= LD.LADDER_QUARTERS,
      waited: w, bossUp: Math.round(100 * LD.LADDER_WAIT.boss * w), divUp: Math.round(100 * Math.min(LD.LADDER_WAIT.divCap, LD.LADDER_WAIT.div * w)),
      pre: LD.ladderPreFight(state, d.boss) };
    g.open = !state.ended && !beaten && !L.forced && tries < 2 && !!L.gateQ && L.gateQ <= state.turn && state.phase === "deal" && !(state.fy && (state.fy.fight || state.fy.reward));
    g.declined = (L.declined | 0) === state.turn;
    g.choice = g.open && !g.taken && !g.last && !g.declined;
    return g;
  };
  /* "Finish the year": leave the meeting waiting this quarter (the hub stops asking until next quarter). */
  LD.ladderKeepBuilding = function (state) {
    state = JSON.parse(JSON.stringify(state));
    var g = LD.ladderGate(state);
    if (!g || !g.choice) return { ok: false, error: "Nothing to decline.", state: state };
    state.ladder.declined = state.turn;
    return { ok: true, state: state };
  };
  LD.ladderTakeMeeting = function (state) {
    state = JSON.parse(JSON.stringify(state));
    var g = LD.ladderGate(state);
    if (!g || !g.open) return { ok: false, error: g && g.beaten ? "Already won." : "The door isn't open yet.", state: state };
    if (g.last) return { ok: false, error: "The meeting is this quarter anyway.", state: state };
    state.ladder.gate = { q: state.turn };
    if (state.log) state.log.unshift({ turn: state.turn, text: "You take the meeting: " + g.who + " this quarter." });
    return { ok: true, state: state };
  };
  LD.ladderWaitBonus = function (state) {
    var L = state && state.ladder; if (!L) return 1;
    var w = L.waitedAtFight != null ? L.waitedAtFight : LD.ladderWaited(state);
    return 1 + Math.min(LD.LADDER_WAIT.divCap, LD.LADDER_WAIT.div * w);
  };

  /* ---------- Trophies into the Card File on a win ---------- */
  wrap("applyRunEnd", function (o, meta, state) {
    var res = o(meta, state);
    if (!(state && state.ladder)) return res;
    var r = LD.rungOf(state), d = LD.rungDef(r), out = [];
    if (d.boss && LD.ladderBeaten(state) && LD.fileCard) {
      (LD.LADDER_TROPHIES[d.boss] || []).forEach(function (id) { var k = LD.fileCard(res.meta, id); if (k) out.push({ id: id, how: k }); });
      if (res.cards) { out.forEach(function (x) { (x.how === "filed" ? res.cards.filed : res.cards.dups).push(x.id); }); }
    }
    res.ladder = Object.assign({}, res.ladder || {}, { trophies: out, boss: d.boss || null });
    return res;
  });

  if (typeof module !== "undefined" && module.exports) module.exports = LD;
})(typeof globalThis !== "undefined" ? globalThis : this);
