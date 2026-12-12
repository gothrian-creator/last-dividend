/* Life ladder, first slice (2026-12-06): the 1978 era, rungs 1-3 (plan rev 4.3, /workspace/lw/era-runs/plan.md).
   A ladder run is a four-quarter house run at one rung of one executive's life. Underneath it is the same game:
   the same meters, ticks, fights and deal shapes. What changes is what the player reads (meter names and the money
   unit per rung), the 1978 deal band, the rooms of the home, a Q4 goal and the Collapse-100 rule.
   Loaded after every engine file and before ui.js; it wraps engine hooks through LD.* only. */
(function (root) {
  "use strict";
  var LD = root.LD = root.LD || {};
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function log(state, text) { if (state && state.log) state.log.unshift({ turn: state.turn, text: text }); }

  LD.LADDER_BUILT = 10;          /* rungs above this show as "coming" */
  /* New runs are ladder runs. ?fullyear=1 is a QA hatch for the retired twelve-quarter run (not in any menu). */
  LD.LADDER_ON = true;
  try { if (typeof location !== "undefined" && /[?&]fullyear=1(?:&|$)/.test(location.search || "")) LD.LADDER_ON = false; } catch (e) {}
  LD.ladderOn = function () { return !!(LD.LADDER_ON && LD.HOUSE_RULES); };
  LD.LADDER_QUARTERS = 4;       /* a 1978 ladder run is one year */

  /* ---------- Meters per rung (§6b). Same variables underneath. ---------- */
  var ICON = {
    key: '<path d="M8 14a4 4 0 1 1 3.5-6H21v3h-2v3h-3v-3h-4.5A4 4 0 0 1 8 14z"/>',
    board: '<path d="M6 3h12v18H6z"/><path d="M4 8l16 3M4 15l16-3"/>',
    peep: '<path d="M6 3h12v18H6z"/><circle cx="12" cy="9" r="1.6"/><path d="M15 13v2"/>',
    block: '<path d="M5 21V5h9v16M14 21V10h5v11"/><path d="M8 8h3M8 12h3M8 16h3"/>',
    band: '<path d="M4 9h16v6H4z"/><path d="M8 9v6M16 9v6"/>',
    chimney: '<path d="M3 21h18M5 21v-8l5 3v-3l5 3V6h3v15"/>'
  };
  function svg(k) { return '<svg class="ld-ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[k] || ICON.key) + "</svg>"; }
  var METERS = {
    1: { unrest: ["Landlord", "key", "The landlord's patience with you", "The locks are changed. Your things are on the stair.", "Locked out"],
         collapse: ["Street", "board", "Your street going under", "The street is gone. You carry what you can.", "The street went under"] },
    2: { unrest: ["Neighbours", "peep", "The stair and the walls listening", "The whole stair is at your door. Nobody lets you back in.", "Shut out"],
         collapse: ["Block", "block", "The block being condemned", "The block is condemned. Everyone is on the pavement.", "Condemned"] },
    3: { unrest: ["Union", "band", "The workforce at your gate", "The line holds the gate. You are the one outside.", "Outside the gate"],
         collapse: ["Ward", "chimney", "Your ward's industry closing", "The ward is shut. You are on the last bus out.", "Last bus out"] },
    4: { unrest: ["Lender", "key", "How close the bank is to calling the condo loan", "The bank calls the loan. Your boxes are in the lobby by lunch.", "Foreclosed"],
         collapse: ["The Flats", "block", "The Flats going under", "The Flats are boarded up. The tower stands half empty.", "The Flats went under"] },
    5: { unrest: ["Claimants", "key", "The homeowners with a claim against you", "The claimants win in open court. The hills house goes to the trustee.", "Taken by the trustee"],
         collapse: ["The Hills", "block", "The subdivision burning and foreclosing", "The hills burn down to the old Calder Steel land. The street is ash and padlocks.", "The Hills burned"] },
    6: { unrest: ["Outrage", "band", "The harbour's anger at the island", "The protest boats block the jetty. Your own board stops taking your calls.", "Voted out"],
         collapse: ["Harbour", "chimney", "The harbour and the island coming apart", "The harbour shuts. The island sites go dark one by one.", "The harbour went under"] },
    7: { unrest: ["Scandal", "band", "The story the city tells about you", "The newsreel runs the index at nine. The penthouse board asks you to leave by noon.", "Run out of the tower"],
         collapse: ["The Wall", "block", "The sea wall and the city behind it", "The sea comes over the wall at Pier 9. The tower's lifts stop at the waterline.", "Over the wall"] },
    8: { unrest: ["Residents", "key", "The people you promised a room", "The residents take the register to the Trust. The estate gates open from the inside.", "The gates opened"],
         collapse: ["Coast", "chimney", "The coast and the estate's wall", "The estate wall gives at high tide. The trading room is under a foot of grey water.", "The coast went under"] }, 9: { unrest: ["Fury", "band", "The county's anger at the bunker on the point", "The ration line marches on the lodge. The guards open the gate from the inside.", "The gate gave"],
         collapse: ["The Grid", "chimney", "The grid and the region behind your fence", "The grid goes dark from the Flats to the point. The lighthouse is the last light, and then it is not.", "The map went dark"] },
    10: { unrest: ["Public Fury", "band", "The people left above the hatch", "The crowd at the hatch finds the wheel. The seal holds for no one.", "The hatch opened", "Fury"],
         collapse: ["Horizon", "chimney", "What is left of the city above", "The city above goes quiet. The air filters run on and on.", "The horizon went"] }
  };
  /* Window and threat stages for the 1978 homes: 0-24, 25-49, 50-74, 75-100. */
  var STAGES = {
    1: { collapse: [["The mill shut", "Quiet. Rent is due."], ["Men at the gate", "Drums burning, glass going."], ["The street turns", "Fence down, police on the corner."], ["Millside burns", "At 100: boss fight if your goal is met, else lost."]],
         unrest: [["Paid up", "He nods on the stair."], ["A note", "A note under the door, his car below."], ["Banging", "Him on the landing, the stair listening."], ["At the door", "A locksmith's van outside."]] },
    2: { collapse: [["Quiet on the stair", "The bins still get emptied."], ["Queues for gas", "Shops boarding up below."], ["Shutters down", "Notices on every door."], ["The block burns", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Polite", "Nods on the stair."], ["A note", "Something pushed under the door."], ["Banging", "The walls are listening."], ["At the door", "The whole stair outside."]] },
    3: { collapse: [["The ward ticks over", "Two shifts, smoke in the stacks."], ["Chimneys cold", "Queues at the labour office."], ["Gates chained", "No buses past the yard."], ["The ward burns", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Quiet yard", "The men clock in."], ["A note", "A list of demands on the board."], ["Banging", "Pickets at the gate at dawn."], ["At the door", "The line is at your office."]] },
    4: { collapse: [["Cranes still turning", "Show flats lit, a queue for the open house."], ["For sale signs", "Every third balcony has a board."], ["Foreclosure notices", "Padlocks on the porches, tape on the doors."], ["The Flats go dark", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Paid up", "The statement is boring. Good."], ["A letter", "A form letter about your rate."], ["Calls", "The bank's number, twice a day."], ["At the door", "A man with a clipboard in the lobby."]] },
    5: { collapse: [["Sprinklers on", "Lawns green, the show home open."], ["Smoke on the ridge", "Ash on the cars in the morning."], ["The subdivision burns", "Black roofs, notes still due."], ["The Hills go dark", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Quiet street", "Nobody has read the fine print."], ["A letter", "A lawyer's letter about the policy."], ["A meeting", "The claimants book the church hall."], ["At the door", "A process server at your gate."]] },
    6: { collapse: [["Ferries running", "The island lit, the bridge busy."], ["Boats in the harbour", "Banners on the protest boats."], ["Sites dark", "The desal plant stops at night."], ["The harbour goes dark", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Good press", "Your face on the business page."], ["Letters", "Letters to the editor, then to your board."], ["Boats", "Protest boats at the jetty every morning."], ["At the door", "Your board at your door, with a lawyer."]] },
    /* MG-34 (rungs 7-8, the Now era; retro-future words: newsreel, wireless, airship, valve, no phones or apps) */
    7: { collapse: [["Golden haze", "Airships over the spires, the sky garden in bloom."], ["A crack at Pier 9", "Sandbags on the promenade, a hairline in the wall."], ["Spray over the wall", "Salt on the terrace, the trams stop at the front."], ["The wall gives", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["The good story", "Your profile in the Sunday rotogravure."], ["A newsreel", "Your name in the nine o'clock newsreel."], ["The lobby", "A crowd at the penthouse lobby glass."], ["At the door", "Ninety pages, bound, on the concierge desk."]] },
    8: { collapse: [["Grey water", "The estate dry, the sea up to the wall."], ["Pumps running", "The pump house hums all night."], ["Water on the walk", "The inner walk is wet at high tide."], ["The coast goes under", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Grateful", "The residents wave from the gatehouse."], ["A list", "A list of who was promised what."], ["The gatehouse", "Residents at the gatehouse every morning."], ["At the door", "Elise Ward at the gate with the register."]] },
    9: { collapse: [["The lamp turns", "The lighthouse sweeps, the grid holds."], ["Brownouts", "The county lights flicker at nine."], ["Red on the map", "Whole districts dark on the night log."], ["The grid goes", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Quiet road", "Nobody walks out to the point."], ["A ration line", "A line at the lodge window by dawn."], ["Sandbags", "Sandbags and placards at the guard lodge."], ["At the door", "The Duty Commander at your desk with the night log."]] },
    10: { collapse: [["Filters humming", "Grey light down the shaft."], ["Ash on the hatch", "The viewport goes grey by noon."], ["Silence above", "No traffic, no bells, no gulls."], ["The horizon goes", "At 100: the boss fight if your goal is met, else lost."]],
         unrest: [["Nobody knows", "The hatch is just a hatch in a field."], ["Knocking", "Somebody knocks twice a night."], ["A crowd", "Faces at the viewport, all day."], ["At the door", "Director Vale at the hatch with the filings."]] }
  };
  LD.ladderStage = function (v) { v = v | 0; return v >= 75 ? 4 : v >= 50 ? 3 : v >= 25 ? 2 : 1; };
  LD.ladderWindowStage = function (collapse) { return LD.ladderStage(collapse); };
  LD.meterView = function (kind, rung) {
    var r = clamp(rung | 0 || 1, 1, 10), m = METERS[r] && METERS[r][kind];
    if (!m) return { name: kind === "unrest" ? "Unrest" : "Collapse", short: kind === "unrest" ? "Unrest" : "Collapse", icon: "", stages: [], lose: "" };
    var st = STAGES[r] && STAGES[r][kind] || [];
    return { name: m[0], short: m[5] || m[0], icon: m[1] ? svg(m[1]) : "", what: m[2] || "", lose: m[3] || "", loseTitle: m[4] || "", stages: st };
  };

  /* ---------- Money (§6c): points everywhere, a display unit per rung ---------- */
  LD.LADDER_UNIT = [1, 10, 40, 130, 400, 2900, 20000, 150000, 1e6, 6e6, 4e7];
  function short(d) {
    var a = Math.abs(d), u = "", v = a;
    if (a >= 1e9) { v = a / 1e9; u = "B"; } else if (a >= 1e6) { v = a / 1e6; u = "M"; } else if (a >= 1000) { v = a / 1000; u = "K"; }
    if (!u) return String(Math.round(a));
    var t = v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
    if (t >= 1000 && u !== "B") { return short(Math.sign(d) * t * (u === "K" ? 1000 : 1e6)); }
    return String(t).replace(/\.0$/, "") + u;
  }
  LD.fmtMoney = function (points, rung) {
    var n = +points || 0, r = clamp(rung | 0 || 1, 1, 10);
    var d = n * LD.LADDER_UNIT[r];
    return (d < 0 ? "\u2212$" : "$") + short(d).replace(/^-/, "");
  };
  LD.MONEY_RUNG = 0;
  LD.$m = function (n) { return LD.MONEY_RUNG ? LD.fmtMoney(n, LD.MONEY_RUNG) : (n < 0 ? "\u2212$" : "$") + Math.abs(n) + "M"; };

  /* ---------- The rungs ---------- */
  LD.LADDER = [null,
    { n: 1, era: 1, year: "1978", who: "Single, unemployed", home: "Bedsit over the laundromat", homeShort: "bedsit", district: "Millside", job: "Payphone and the classifieds",
      rooms: ["water", "air"], maxLv: 1, power: 0, boss: null, goal: "Set up the Kitchen table and the Bed by Q4",
      next: "Shared flat \u00b7 Clerk in the typing pool", nextNeed: "the bedsit goal" },
    { n: 2, era: 1, year: "1978", who: "Clerk in the typing pool", home: "Shared flat", homeShort: "shared flat", district: "Market & flats", job: "A desk in the typing pool",
      rooms: ["water", "air", "power"], maxLv: 1, power: 0, boss: "loomis", bossName: "Ned Loomis", goal: "Table, Bed and Typewriter, then the comptroller",
      next: "Row house \u00b7 your own small firm", nextNeed: "Ned Loomis" },
    { n: 3, era: 1, year: "1978", who: "Married, your own small firm", home: "Row house", homeShort: "row house", district: "Harbour Row", job: "Your name on the glass door",
      rooms: ["water", "air", "power", "food"], maxLv: 2, power: 1, start: { power: 1, water: 1 }, boss: "rourke", bossName: "Ike Rourke", goal: "All four rooms, then the strike at the gate",
      next: "Condo \u00b7 2008", nextNeed: "Ike Rourke" },
    { n: 4, era: 2, year: "2008", who: "Manager at Calder Mutual", home: "Condo in the Flats", homeShort: "condo", district: "The Flats", job: "A corner office at Calder Mutual",
      rooms: ["water", "air", "power", "food"], maxLv: 3, power: 1, start: { power: 1, water: 1 }, boss: "crash", bossName: "The Ticker", goal: "All four rooms, then the trading floor",
      next: "Hills house \u00b7 Partner (2008)", nextNeed: "The Ticker" },
    { n: 5, era: 2, year: "2008", who: "Partner at Calder Mutual", home: "Hills house", homeShort: "hills house", district: "The Heights", job: "A partner's floor at Calder Mutual",
      rooms: ["water", "air", "power", "food"], maxLv: 3, power: 1, start: { power: 1, water: 1 }, boss: "keene", bossName: "Cora Keene", goal: "All four rooms, then the note on them",
      next: "Island villa \u00b7 Founder (2008)", nextNeed: "Cora Keene" },
    { n: 6, era: 2, year: "2008", who: "Founder, your own HQ", home: "Island villa", homeShort: "villa", district: "Calder Island", job: "Your own HQ by the harbour",
      rooms: ["water", "air", "power", "food"], maxLv: 3, power: 1, start: { power: 1, water: 1 }, boss: "lang", bossName: "Rex Lang", goal: "All four rooms, then the bid for the island",
      next: "Penthouse \u00b7 Mogul (Now)", nextNeed: "Rex Lang" },
    { n: 7, era: 3, year: "Now", who: "Mogul, the city's money", home: "Penthouse with a sky garden", homeShort: "penthouse", district: "The Spires", job: "A console on the sky-garden terrace",
      rooms: ["water", "air", "power", "food"], maxLv: 3, power: 1, start: { power: 1, water: 1 }, boss: "sorel", bossName: "Lena Sorel", goal: "All four rooms, then the report at nine",
      next: "Resilience estate \u00b7 Billionaire (Now)", nextNeed: "Lena Sorel" },
    { n: 8, era: 3, year: "Now", who: "Billionaire, the nation's money", home: "Resilience estate by the sea wall", homeShort: "estate", district: "The Sea Wall", job: "The estate trading room",
      rooms: ["water", "air", "power", "food"], maxLv: 3, power: 1, start: { power: 1, water: 1 }, boss: "ward", bossName: "Elise Ward", goal: "All four rooms, then the register at the wall",
      next: "Bunker estate \u00b7 Prepper (Now)", nextNeed: "Elise Ward" },
    { n: 9, era: 3, year: "Now", who: "Prepper, the region's grid", home: "Bunker estate, Lighthouse Point", homeShort: "bunker estate", district: "Lighthouse Point", job: "The command room under the lodge",
      rooms: ["water", "air", "power", "food"], maxLv: 3, power: 1, start: { power: 1, water: 1 }, boss: "nightdesk", bossName: "The Duty Commander", goal: "All four rooms, then the night log",
      next: "The bunker \u00b7 Sealed (Now)", nextNeed: "The Duty Commander" },
    { n: 10, era: 3, year: "Now", who: "Sealed, the last dividend", home: "The bunker", homeShort: "bunker", district: "Under Lighthouse Point", job: "The hatch room",
      rooms: ["water", "air", "power", "food"], maxLv: 3, power: 1, start: { power: 1, water: 1 }, boss: "vale", bossName: "Director Vale", goal: "All four rooms, then the inspection at the hatch",
      next: "Top of the ladder", nextNeed: "Director Vale" }
  ];
  function rungDef(n) { return LD.LADDER[clamp(n | 0 || 1, 1, 10)]; }
  /* A rung above LD.LADDER_BUILT is "coming" whatever its text says (rung 4's text is written before it opens). */
  LD.rungComing = function (n) { var d = LD.LADDER[n]; return !!(d && (d.coming || n > LD.LADDER_BUILT)); };
  LD.rungDef = rungDef;
  function rungOf(state) { return state && state.ladder ? clamp(state.ladder.rung | 0 || 1, 1, LD.LADDER_BUILT) : 0; }
  LD.rungOf = rungOf;

  /* ---------- Rooms of the home, on the era-1 company slots ---------- */
  LD.LADDER_ROOMS = {
    water: { name: "Kitchen table", short: "Table", tag: "Cash", from: 1, cost: [8, 14], fx: function (lv) { return "+" + LD.$m(3 * lv) + " a quarter"; } },
    air: { name: "Bed", short: "Bed", tag: "Stamina", from: 1, cost: [12, 20], fx: function (lv, r) { return LD.meterView("unrest", r).name + " \u2212" + lv + " a quarter"; } },
    power: { name: "Typewriter", short: "Desk", tag: "Deals", from: 2, cost: [10, 18], fx: function (lv) { return "+" + LD.$m(2 * lv) + " on every deal"; } },
    food: { name: "Pantry", short: "Pantry", tag: "Stores", from: 3, cost: [10, 16], fx: function (lv, r) { return LD.meterView("collapse", r).name + " \u2212" + lv + " a quarter"; } }
  };
  LD.LADDER_ROOM_ORDER = ["water", "air", "power", "food"];
  /* The same four rooms, named for the era's home (2008: the condo). */
  LD.LADDER_ROOM_NAMES = { 2: { water: ["Kitchen", "Kitchen"], air: ["Bedroom", "Bed"], power: ["Home office", "Desk"], food: ["Pantry", "Pantry"] },
    3: { water: ["Water room", "Water"], air: ["Sky garden", "Garden"], power: ["Power room", "Power"], food: ["Stores", "Stores"] } };
  LD.ladderRoomName = function (k, rung, short) {
    var e = rungDef(rung || 1).era, N = LD.LADDER_ROOM_NAMES[e] && LD.LADDER_ROOM_NAMES[e][k], R = LD.LADDER_ROOMS[k];
    return N ? N[short ? 1 : 0] : R ? (short ? R.short : R.name) : k;
  };
  function company(state) { return state && state.house && state.house.era ? state.house.era.company : null; }
  LD.ladderRooms = function (state) {
    var r = rungOf(state) || 1, d = rungDef(r), co = company(state) || {};
    return LD.LADDER_ROOM_ORDER.map(function (k) {
      var R = LD.LADDER_ROOMS[k], s = co[k] || { lv: 0, build: 0 }, open = R.from <= r;
      return { id: k, name: LD.ladderRoomName(k, r), short: LD.ladderRoomName(k, r, true), tag: R.tag, open: open, from: R.from, lv: s.lv | 0, build: s.build | 0, max: open ? d.maxLv : 0, need: d.rooms.indexOf(k) !== -1 };
    });
  };
  LD.ladderGoalMet = function (state) {
    var co = company(state); if (!co) return false;
    return rungDef(rungOf(state)).rooms.every(function (k) { return (co[k].lv | 0) >= 1; });
  };
  LD.ladderMissing = function (state) {
    var co = company(state) || {};
    return rungDef(rungOf(state)).rooms.filter(function (k) { return !(co[k] && co[k].lv >= 1); }).map(function (k) { return LD.ladderRoomName(k, rungOf(state)); });
  };

  /* ---------- The 1978 deals (§6d): existing LD.DEALS shapes, new words ---------- */
  var B = 1978;
  LD.LADDER_DEAL_IDS = ["night-shift", "the-numbers-book", "skim-the-sublets", "the-neighbours-furniture", "stand-a-round", "the-stair-light", "a-soft-word",
    "the-overflow-contract", "quiet-the-rent-man", "rush-the-sign-off"];
  LD.LADDER_CRISIS_IDS = ["crisis-rent", "crisis-stair", "crisis-gas"];
  var DEALS_1978 = [
    { id: "night-shift", band: B, title: "Night Shift", kicker: "Operations", body: "Twelve hours on a cold floor. Cash in the morning.",
      hint: "+$18M. In 2Q: Unrest +12.", immediate: { cash: 18 }, delay: { turns: 2, unrest: 12, log: "The foreman wants your bed for his cousin. Word gets to the landlord." }, tags: ["extractive"], weight: 11 },
    { id: "the-numbers-book", band: B, claims: true, title: "The Numbers Book", kicker: "Finance", body: "You carry the slips and keep a cut.",
      hint: "+$20M. In 2Q: Unrest +8.", immediate: { cash: 20 }, delay: { turns: 2, unrest: 8, log: "A runner gets lifted on the corner. Your name is in his pocket." }, tags: ["extractive"], weight: 10 },
    { id: "skim-the-sublets", band: B, title: "Skim the Sublets", kicker: "Off-books", body: "Three names on one book. You keep the difference.",
      hint: "+$24M, Unrest +6 now. In 2Q: Collapse +8.", immediate: { cash: 24, unrest: 6 }, delay: { turns: 2, collapse: 8, log: "Two of the three names move out. The roof leak does not." }, tags: ["extractive"], weight: 9 },
    { id: "the-neighbours-furniture", band: B, claims: true, title: "The Neighbour's Furniture", kicker: "Acquisition", body: "She died Tuesday. The van is Saturday.",
      hint: "+$18M. In 2Q: Collapse +7.", immediate: { cash: 18 }, delay: { turns: 2, collapse: 7, log: "Her flat stands empty. Then it stands open. Then it burns." }, tags: ["extractive"], weight: 10 },
    { id: "stand-a-round", band: B, title: "Stand a Round", kicker: "Communications", body: "A tab at the Harbour pub buys a week of quiet.",
      hint: "Costs $8M. Unrest \u221210.", cost: 8, immediate: { cash: -8, unrest: -10 }, tags: ["restraint"], weight: 10 },
    { id: "the-stair-light", band: B, title: "The Stair Light", kicker: "Concession", body: "Everyone chips in, or the stair stays dark.",
      hint: "Costs $10M. Unrest \u22128. In 1Q: Collapse \u22124.", cost: 10, immediate: { cash: -10, unrest: -8, flags: ["stairLight"] },
      delay: { turns: 1, collapse: -4, log: "The stair light comes on. Somebody sweeps the landing." }, tags: ["restraint"], weight: 10 },
    { id: "a-soft-word", band: B, title: "A Soft Word", kicker: "Legal", body: "A short letter to the landlord. Stamped and gone.",
      hint: "Costs $6M. Unrest \u22125. Next Collapse tick is \u22122.", cost: 6, immediate: { cash: -6, unrest: -5, flags: ["softQuarter"] }, tags: ["restraint"], weight: 11 },
    { id: "the-overflow-contract", band: B, minRung: 3, title: "The Overflow Contract", kicker: "Procurement", body: "The firm down the road has more crates than hands.",
      hint: "+$26M. In 2Q: Unrest +10, Collapse +5.", immediate: { cash: 26 }, delay: { turns: 2, unrest: 10, collapse: 5, log: "The crates go out short. The firm down the road notices." }, tags: ["extractive"], weight: 10 },
    { id: "quiet-the-rent-man", band: B, minRung: 3, unique: true, title: "Quiet the Rent Man", kicker: "Compliance", body: "A revised finding. A quieter desk.",
      hint: "+$16M. In 3Q: Collapse +8 unless the stair light is paid for.", immediate: { cash: 16 },
      delay: { turns: 3, log: "The rent office's report, never filed, shows in the damp.", effectsIf: { unlessFlag: "stairLight", collapse: 8 } }, tags: ["extractive"], weight: 10 },
    { id: "rush-the-sign-off", band: B, minRung: 3, claims: true, title: "Rush the Sign-Off", kicker: "Lobby", body: "The sign goes up Monday. The neighbours find out Tuesday.",
      hint: "+$22M, Collapse +4 now. In 2Q: Collapse +6.", immediate: { cash: 22, collapse: 4 }, delay: { turns: 2, collapse: 6, log: "The yard goes up where the allotments were." }, tags: ["extractive"], weight: 11 },
    { id: "crisis-rent", band: B, title: "The Rent Is Due", kicker: "Crisis", body: "A brown envelope, a red stamp, a date that was yesterday.", isCrisis: true, unique: true, minUnrest: 30,
      hint: "Pay up ($12M, Unrest \u22128), lose the book (in 2Q: Unrest +16), or blame the flatmate (+$8M, Unrest +8).",
      choices: [
        { id: "pay", label: "Pay up", hint: "Costs $12M. Unrest \u22128.", cost: 12, immediate: { cash: -12, unrest: -8 } },
        { id: "lose", label: "Lose the rent book", hint: "In 2Q: Unrest +16.", delay: { turns: 2, unrest: 16, log: "The rent book turns up. So does the landlord." } },
        { id: "blame", label: "Blame the flatmate", hint: "+$8M, Unrest +8.", immediate: { cash: 8, unrest: 8 } }
      ], weight: 18 },
    { id: "crisis-stair", band: B, title: "The Stair Walks Out", kicker: "Crisis", body: "Every door on the stair is shut, and every tenant is on the step.", isCrisis: true, unique: true, minUnrest: 40,
      hint: "Pay them ($15M, Unrest \u221212), break the line (+$20M, in 1Q: Unrest +18), or promise a meeting (Unrest +6 now, +14 in 2Q).",
      choices: [
        { id: "pay", label: "Pay them", hint: "Costs $15M. Unrest \u221212.", cost: 15, immediate: { cash: -15, unrest: -12 } },
        { id: "break", label: "Break the line", hint: "+$20M. In 1Q: Unrest +18.", immediate: { cash: 20 }, delay: { turns: 1, unrest: 18, log: "The stair goes back in. Nobody says hello any more." } },
        { id: "promise", label: "Promise a meeting", hint: "Unrest +6 now. In 2Q: Unrest +14.", immediate: { unrest: 6 }, delay: { turns: 2, unrest: 14, log: "The meeting never happens. The stair remembers." } }
      ], weight: 20 },
    { id: "crisis-gas", band: B, title: "The Gas Line Gives Out", kicker: "Crisis", body: "The rings go blue, then out. The whole street is cooking on the one stove.", isCrisis: true, unique: true, minCollapse: 40,
      hint: "Pay the fitter ($12M, Collapse \u22123, Unrest \u22125), sell the last canisters (+$24M, Unrest +12), or blame the weather (Unrest +8).",
      choices: [
        { id: "fix", label: "Pay the fitter", hint: "Costs $12M. Collapse \u22123, Unrest \u22125.", cost: 12, immediate: { cash: -12, collapse: -3, unrest: -5 } },
        { id: "sell", label: "Sell the last canisters", hint: "+$24M, Unrest +12.", immediate: { cash: 24, unrest: 12 } },
        { id: "wait", label: "Blame the weather", hint: "Unrest +8.", immediate: { unrest: 8 } }
      ], weight: 16 }
  ];
  if (LD.DEALS && !LD.DEALS.some(function (d) { return d.band === B; })) DEALS_1978.forEach(function (d) { LD.DEALS.push(d); });
  /* What each 1978 job is, for the fight lines ({doing}, {it}, {stake}); themes match the shapes they mirror. */
  var MISSIONS_1978 = {
    "night-shift": { d: "working a double night shift off the books", it: "the night shift", st: "the man whose shift you took", th: ["labour", "health"] },
    "the-numbers-book": { d: "running numbers slips on the corner", it: "the numbers book", st: "the corner's wages", th: ["finance", "power"] },
    "skim-the-sublets": { d: "skimming three sublets on one rent book", it: "the rent book", st: "the tenants on the top floor", th: ["politics", "relief", "land"] },
    "the-neighbours-furniture": { d: "selling a dead neighbour's furniture", it: "her furniture", st: "her family", th: ["food", "land"] },
    "stand-a-round": { d: "buying the whole pub a round", it: "the bar tab", st: "what the street says about you", th: ["media", "politics"] },
    "the-stair-light": { d: "paying for the stair light", it: "the stair light", st: "the dark landing", th: ["water", "land"] },
    "a-soft-word": { d: "writing the landlord a soft letter", it: "the letter", st: "the arrears", th: ["finance", "media"] },
    "the-overflow-contract": { d: "taking the overflow contract from the firm down the road", it: "the overflow crates", st: "the firm's own men", th: ["relief", "politics"] },
    "quiet-the-rent-man": { d: "leaning on the rent office", it: "the rent officer's report", st: "the damp in every flat", th: ["politics", "water"] },
    "rush-the-sign-off": { d: "rushing the yard's planning sign-off", it: "the sign-off", st: "the allotments", th: ["politics", "land"] },
    "crisis-rent": { d: "dodging the rent man", it: "the rent", st: "your room", th: ["politics", "media", "law"] },
    "crisis-stair": { d: "facing down the whole stair", it: "the stair meeting", st: "the building", th: ["labour"] },
    "crisis-gas": { d: "working the gas outage", it: "the gas", st: "the stoves on the street", th: ["power", "relief"] }
  };
  if (LD.MISSIONS) Object.keys(MISSIONS_1978).forEach(function (k) { if (!LD.MISSIONS[k]) LD.MISSIONS[k] = MISSIONS_1978[k]; });
  LD.ladderDealOk = function (state, d) {
    var r = rungOf(state) || 1, band = rungDef(r).era === 1 ? B : rungDef(r).era === 2 ? 2008 : rungDef(r).era === 3 ? "now" : 0;
    if (!d || !band || d.band !== band) return false;
    return (d.minRung || 1) <= r;
  };
  LD.ladderDealPool = function (rung) { return LD.DEALS.filter(function (d) { return LD.ladderDealOk({ ladder: { rung: rung } }, d); }).map(function (d) { return d.id; }); };
  LD.DEAL_ART_1978 = LD.DEAL_ART_1978 || [];
  LD.DEAL_ART_2008 = LD.DEAL_ART_2008 || [];
  LD.DEAL_ART_NOW = LD.DEAL_ART_NOW || [];
  LD.ladderDealArt = function (id) {
    if ((LD.DEAL_ART_1978 || []).indexOf(id) !== -1) return "assets/deals/1978/" + id + ".webp";
    if ((LD.DEAL_ART_2008 || []).indexOf(id) !== -1) return "assets/deals/2008/" + id + ".webp";
    if ((LD.DEAL_ART_NOW || []).indexOf(id) !== -1) return "assets/deals/now/" + id + ".webp";
    return null;
  };

  /* ---------- The 2008 deals (rungs 4-6), MG-32 2026-12-11. The shapes copy the generic deals the rung 4-6 sim drew from
     (water-rights, dump-grain, cut-safety, media-buy, offshore-pensions, well-repairs, calm-quarterly, crisis-kits), with
     2008 words; the crises copy the 1978 ones. Four have paintings (assets/deals/2008). ---------- */
  var B8 = 2008;
  var DEALS_2008 = [
    { id: "roll-the-condo-loans", band: B8, title: "Roll the Condo Loans", kicker: "Finance", body: "Teaser rates for the whole tower. The paperwork can wait.",
      hint: "+$28M. In 2Q: Unrest +14, Collapse +7.", immediate: { cash: 28 }, delay: { turns: 2, unrest: 14, collapse: 7, log: "The rates reset. Half the tower stops answering the door." }, tags: ["extractive"], weight: 12 },
    { id: "foreclosure-lot-sale", band: B8, claims: true, title: "The Foreclosure Lot Sale", kicker: "Acquisition", body: "Twelve houses on the courthouse steps. Keys on one ring.",
      hint: "+$24M. In 2Q: Collapse +6.", immediate: { cash: 24 }, delay: { turns: 2, collapse: 6, log: "The twelve houses stand empty all winter. Then the copper goes." }, tags: ["extractive"], weight: 10 },
    { id: "cut-the-branch-hours", band: B8, title: "Cut the Branch Hours", kicker: "Operations", body: "Close at four. Half the lights. One teller.",
      hint: "+$18M. In 2Q: Unrest +12.", immediate: { cash: 18 }, delay: { turns: 2, unrest: 12, log: "The queue goes round the block. The paper photographs it." }, tags: ["extractive"], weight: 11 },
    { id: "free-coffee-at-the-branch", band: B8, title: "Free Coffee at the Branch", kicker: "Communications", body: "An urn, paper cups and somebody who listens.",
      hint: "Costs $8M. Unrest \u221210.", cost: 8, immediate: { cash: -8, unrest: -10 }, tags: ["restraint"], weight: 10 },
    { id: "teaser-rates", band: B8, title: "Teaser Rates", kicker: "Sales", body: "Two years at nothing. Then the real number.",
      hint: "+$30M. In 3Q: Unrest +16.", immediate: { cash: 30 }, delay: { turns: 3, unrest: 16, log: "The two years are up. The letters go out the same week." }, tags: ["extractive"], weight: 9 },
    { id: "fund-the-food-bank", band: B8, title: "Fund the Food Bank", kicker: "Concession", body: "The church hall on Flats Road needs a fridge and a van.",
      hint: "Costs $10M. Unrest \u22128. In 1Q: Collapse \u22124.", cost: 10, immediate: { cash: -10, unrest: -8 },
      delay: { turns: 1, collapse: -4, log: "The van runs twice a week. The queue is shorter." }, tags: ["restraint"], weight: 10 },
    { id: "a-quiet-settlement", band: B8, title: "A Quiet Settlement", kicker: "Legal", body: "A cheque and a signature. Nobody admits anything.",
      hint: "Costs $6M. Unrest \u22125. Next Collapse tick is \u22122.", cost: 6, immediate: { cash: -6, unrest: -5, flags: ["softQuarter"] }, tags: ["restraint"], weight: 11 },
    { id: "bonus-season", band: B8, title: "Bonus Season", kicker: "Payroll", body: "The desk made its number. The desk gets paid.",
      hint: "+$26M. In 2Q: Unrest +10, Collapse +5.", immediate: { cash: 26 }, delay: { turns: 2, unrest: 10, collapse: 5, log: "The bonus list leaks the week the branch closes." }, tags: ["extractive"], weight: 10 },
    { id: "crisis-rate-reset", band: B8, title: "The Rate Resets", kicker: "Crisis", body: "Your own condo loan, the same letter as everyone else's.", isCrisis: true, unique: true, minUnrest: 30,
      hint: "Pay it down ($12M, Unrest \u22128), let it slide (in 2Q: Unrest +16), or blame the broker (+$8M, Unrest +8).",
      choices: [
        { id: "pay", label: "Pay it down", hint: "Costs $12M. Unrest \u22128.", cost: 12, immediate: { cash: -12, unrest: -8 } },
        { id: "lose", label: "Let it slide", hint: "In 2Q: Unrest +16.", delay: { turns: 2, unrest: 16, log: "The second letter is not a form letter." } },
        { id: "blame", label: "Blame the broker", hint: "+$8M, Unrest +8.", immediate: { cash: 8, unrest: 8 } }
      ], weight: 18 },
    { id: "crisis-tenants", band: B8, title: "The Tenants' Association", kicker: "Crisis", body: "Every unit in the tower signed the letter, and they are all in the lobby.", isCrisis: true, unique: true, minUnrest: 40,
      hint: "Pay them ($15M, Unrest \u221212), break the association (+$20M, in 1Q: Unrest +18), or promise a meeting (Unrest +6 now, +14 in 2Q).",
      choices: [
        { id: "pay", label: "Pay them", hint: "Costs $15M. Unrest \u221212.", cost: 15, immediate: { cash: -15, unrest: -12 } },
        { id: "break", label: "Break the association", hint: "+$20M. In 1Q: Unrest +18.", immediate: { cash: 20 }, delay: { turns: 1, unrest: 18, log: "The association folds. Nobody holds the lift door any more." } },
        { id: "promise", label: "Promise a meeting", hint: "Unrest +6 now. In 2Q: Unrest +14.", immediate: { unrest: 6 }, delay: { turns: 2, unrest: 14, log: "The meeting never happens. The lobby remembers." } }
      ], weight: 20 },
    { id: "crisis-power-cut", band: B8, title: "The Grid Goes Down", kicker: "Crisis", body: "The whole of the Flats is dark, and the tower's generator is yours.", isCrisis: true, unique: true, minCollapse: 40,
      hint: "Share the generator ($12M, Collapse \u22123, Unrest \u22125), sell the diesel (+$24M, Unrest +12), or blame the utility (Unrest +8).",
      choices: [
        { id: "fix", label: "Share the generator", hint: "Costs $12M. Collapse \u22123, Unrest \u22125.", cost: 12, immediate: { cash: -12, collapse: -3, unrest: -5 } },
        { id: "sell", label: "Sell the diesel", hint: "+$24M, Unrest +12.", immediate: { cash: 24, unrest: 12 } },
        { id: "wait", label: "Blame the utility", hint: "Unrest +8.", immediate: { unrest: 8 } }
      ], weight: 16 },
    /* MG-33, rungs 5-6 (phase 2): added to the 2008 band from the rung they open on (minRung); the rung-4 deals stay in the pool */
    { id: "repackage-the-hills-mortgages", band: B8, minRung: 5, title: "Repackage the Hills Mortgages", kicker: "Finance", body: "Bundle the hills notes, slice them, sell the slices on.",
      hint: "+$32M. In 2Q: Unrest +12, Collapse +6.", immediate: { cash: 32 }, delay: { turns: 2, unrest: 12, collapse: 6, log: "The slices come back marked down. The notes on the hill still come due." }, tags: ["extractive"], weight: 11 },
    { id: "buy-the-bankrupt-builder", band: B8, minRung: 5, claims: true, title: "Buy the Bankrupt Builder", kicker: "Acquisition", body: "Half a subdivision, the plans and the diggers, for the price of the diggers.",
      hint: "+$24M. In 2Q: Collapse +6.", immediate: { cash: 24 }, delay: { turns: 2, collapse: 6, log: "Half-built streets stand open to the weather all winter." }, tags: ["extractive"], weight: 10 },
    { id: "rush-the-rezoning", band: B8, minRung: 5, title: "Rush the Rezoning", kicker: "Politics", body: "The fire break becomes forty lots. The council votes after lunch.",
      hint: "+$28M. In 3Q: Collapse +8.", immediate: { cash: 28 }, delay: { turns: 3, collapse: 8, log: "The fire break is a street now. The next dry week finds it." }, tags: ["extractive"], weight: 9 },
    { id: "island-site-option", band: B8, minRung: 6, title: "The Island Site Option", kicker: "Acquisition", body: "An option on the last free site on Calder Island, signed on the ferry.",
      hint: "+$30M. In 2Q: Unrest +14.", immediate: { cash: 30 }, delay: { turns: 2, unrest: 14, log: "The harbour finds out who owns the island now. The boats come out." }, tags: ["extractive"], weight: 10 },
    { id: "quiet-the-auditor", band: B8, minRung: 6, title: "Quiet the Auditor", kicker: "Legal", body: "A consultancy for the auditor's brother. The report goes out a week late, and clean.",
      hint: "Costs $10M. Unrest \u22128.", cost: 10, immediate: { cash: -10, unrest: -8 }, tags: ["restraint"], weight: 10 },
    { id: "sponsor-the-harbour-regatta", band: B8, minRung: 6, title: "Sponsor the Harbour Regatta", kicker: "Communications", body: "Your name on the sails, free beer on the quay, the mayor on your boat.",
      hint: "Costs $8M. Unrest \u221210.", cost: 8, immediate: { cash: -8, unrest: -10 }, tags: ["restraint"], weight: 10 }
  ];
  if (LD.DEALS && !LD.DEALS.some(function (d) { return d.band === B8; })) DEALS_2008.forEach(function (d) { LD.DEALS.push(d); });
  var MISSIONS_2008 = {
    "roll-the-condo-loans": { d: "rolling a tower of teaser-rate condo loans", it: "the condo loans", st: "the families in the tower", th: ["finance", "land"] },
    "foreclosure-lot-sale": { d: "buying twelve foreclosed houses on the courthouse steps", it: "the foreclosure lot", st: "the families who lost them", th: ["land", "finance"] },
    "cut-the-branch-hours": { d: "cutting the branch's hours to one teller", it: "the branch hours", st: "the people in the queue", th: ["labour", "finance"] },
    "free-coffee-at-the-branch": { d: "pouring free coffee at the branch", it: "the coffee urn", st: "what the Flats say about the bank", th: ["media", "politics"] },
    "teaser-rates": { d: "selling two-year teaser rates", it: "the teaser rates", st: "the borrowers after year two", th: ["finance", "media"] },
    "fund-the-food-bank": { d: "funding the food bank on Flats Road", it: "the food bank", st: "the queue at the church hall", th: ["food", "relief"] },
    "a-quiet-settlement": { d: "settling a claim without admitting anything", it: "the settlement", st: "the claimants", th: ["law", "finance"] },
    "bonus-season": { d: "paying the desk its bonuses", it: "the bonus pool", st: "the branch that closed", th: ["finance", "labour"] },
    "crisis-rate-reset": { d: "dodging your own rate reset", it: "the rate reset", st: "your condo", th: ["finance", "law"] },
    "crisis-tenants": { d: "facing down the tenants' association", it: "the association", st: "the tower", th: ["labour", "politics"] },
    "crisis-power-cut": { d: "working the blackout in the Flats", it: "the generator", st: "the dark streets", th: ["power", "relief"] },
    "repackage-the-hills-mortgages": { d: "slicing the hills mortgages and selling them on", it: "the hills notes", st: "the families on the hill", th: ["finance", "land"] },
    "buy-the-bankrupt-builder": { d: "buying a bankrupt builder for the price of his diggers", it: "the half-built subdivision", st: "the streets left open", th: ["land", "finance"] },
    "rush-the-rezoning": { d: "rezoning the fire break into forty lots", it: "the rezoning", st: "the hills in a dry week", th: ["land", "politics"] },
    "island-site-option": { d: "taking an option on the last free island site", it: "the island site", st: "the harbour", th: ["land", "finance"] },
    "quiet-the-auditor": { d: "keeping the auditor's report quiet", it: "the auditor", st: "your own books", th: ["law", "finance"] },
    "sponsor-the-harbour-regatta": { d: "sponsoring the harbour regatta", it: "the regatta", st: "what the harbour says about you", th: ["media", "politics"] }
  };
  if (LD.MISSIONS) Object.keys(MISSIONS_2008).forEach(function (k) { if (!LD.MISSIONS[k]) LD.MISSIONS[k] = MISSIONS_2008[k]; });

  /* ---------- The Now deals (rungs 7-8), MG-34. Plan rev 6 §5 / decisions #7: the Now deals pay in story (Unrest, Collapse), not only
     cash, so a sensible player does not walk the era. Same shapes as the 2008 set; crises copy the 2008 ones in Now words. ---------- */
  var BN = "now";
  var DEALS_NOW = [
    { id: "airship-freight-charter", band: BN, title: "The Airship Freight Charter", kicker: "Logistics", body: "Every crate into the Spires comes under your mooring mast. The freight exchange takes a cut, and so do you.",
      hint: "+$26M. In 2Q: Unrest +14, Collapse +6.", immediate: { cash: 26 }, delay: { turns: 2, unrest: 14, collapse: 6, log: "The charter doubles the freight rate. The Flats pay it in bread." }, tags: ["extractive"], weight: 11 },
    { id: "short-the-sea-wall-bonds", band: BN, claims: true, title: "Short the Sea-Wall Bonds", kicker: "Finance", body: "You know which section of the wall is cracked. The bond market does not, yet.",
      hint: "+$28M, Unrest +4 now. In 2Q: Collapse +10.", immediate: { cash: 28, unrest: 4 }, delay: { turns: 2, collapse: 10, log: "The bond fails by four hundred votes. The crack at Pier 9 is not repaired." }, tags: ["extractive"], weight: 10 },
    { id: "quiet-the-newsreel", band: BN, title: "Quiet the Newsreel", kicker: "Communications", body: "A word with the reel's owner over lunch. Tonight's nine o'clock runs a regatta instead.",
      hint: "Costs $10M. Unrest \u221210. In 2Q: Unrest +4.", cost: 10, immediate: { cash: -10, unrest: -10 }, delay: { turns: 2, unrest: 4, log: "The cut reel turns up in a cinema in the Flats." }, tags: ["restraint"], weight: 10 },
    { id: "sponsor-the-evening-bulletin", band: BN, title: "Sponsor the Evening Bulletin", kicker: "Concession", body: "Your name before the weather on every wireless in the city, and a fund for the Pier 9 families.",
      hint: "Costs $12M. Unrest \u22128. In 1Q: Collapse \u22124.", cost: 12, immediate: { cash: -12, unrest: -8 }, delay: { turns: 1, collapse: -4, log: "The fund pays for sandbags. The bulletin says so, twice." }, tags: ["restraint"], weight: 10 },
    { id: "tower-air-rights", band: BN, title: "Sell the Tower's Air Rights", kicker: "Acquisition", body: "The sky over the Flats is yours to sell. A new spire goes up where their sunlight was.",
      hint: "+$22M. In 2Q: Unrest +12.", immediate: { cash: 22 }, delay: { turns: 2, unrest: 12, log: "The new spire's shadow reaches the Flats school by two." }, tags: ["extractive"], weight: 10 },
    { id: "a-quiet-retainer", band: BN, title: "A Quiet Retainer", kicker: "Legal", body: "A retainer for the Trust's counsel. The next hearing is adjourned, politely.",
      hint: "Costs $8M. Unrest \u22125. Next Collapse tick is \u22122.", cost: 8, immediate: { cash: -8, unrest: -5, flags: ["softQuarter"] }, tags: ["restraint"], weight: 11 },
    { id: "buy-the-estuary-rights", band: BN, minRung: 8, claims: true, title: "Buy the Estuary Rights", kicker: "Acquisition", body: "The tidal flats, the fishing licences and the outfall, all on one deed.",
      hint: "+$30M. In 2Q: Unrest +12, Collapse +8.", immediate: { cash: 30 }, delay: { turns: 2, unrest: 12, collapse: 8, log: "The outfall is yours. So is the smell, and the fishermen at the gate." }, tags: ["extractive"], weight: 10 },
    { id: "clause-nine", band: BN, minRung: 8, title: "Clause Nine", kicker: "Residents", body: "Clause nine of the residents' contract: a room above the waterline, subject to availability.",
      hint: "+$24M. In 3Q: Unrest +18.", immediate: { cash: 24 }, delay: { turns: 3, unrest: 18, log: "Availability ran out the week the water came. The residents read clause nine aloud." }, tags: ["extractive"], weight: 10 },
    { id: "fund-the-pump-house", band: BN, minRung: 8, title: "Fund the Pump House", kicker: "Concession", body: "Diesel, valves and a night crew for the old pump house below the estate.",
      hint: "Costs $14M. Collapse \u22126, Unrest \u22124.", cost: 14, immediate: { cash: -14, collapse: -6, unrest: -4 }, tags: ["restraint"], weight: 10 },
    /* Phase 4 (rungs 9-10): three extractive, two restraint, so the night log and the filings have something to read */
    { id: "requisition-the-grain-silos", band: BN, minRung: 9, title: "Requisition the Grain Silos", kicker: "Requisition", body: "The Authority's list says the silos are strategic. Your name is on the list, so the grain is yours to ration.",
      hint: "+$30M. In 2Q: Unrest +16, Collapse +6.", immediate: { cash: 30 }, delay: { turns: 2, unrest: 16, collapse: 6, log: "The ration line starts at the silos and ends at your gate." }, tags: ["extractive"], weight: 10 },
    { id: "sell-the-last-generators", band: BN, minRung: 9, claims: true, title: "Sell the Last Generators", kicker: "Logistics", body: "Every diesel set in the Flats is on one invoice. The buyer collects after dark.",
      hint: "+$32M, Unrest +4 now. In 2Q: Collapse +12.", immediate: { cash: 32, unrest: 4 }, delay: { turns: 2, collapse: 12, log: "The Flats go dark at nine. The sets are already on the barge." }, tags: ["extractive"], weight: 10 },
    { id: "open-the-lodge-gate-for-a-night", band: BN, minRung: 9, title: "Open the Lodge Gate for a Night", kicker: "Concession", body: "Soup in the guard lodge, sandbags for the road, and the siren off. Just for tonight.",
      hint: "Costs $14M. Unrest \u221212, Collapse \u22122.", cost: 14, immediate: { cash: -14, unrest: -12, collapse: -2 }, tags: ["restraint"], weight: 10 },
    { id: "stock-the-hatch-pantry", band: BN, minRung: 10, title: "Stock the Hatch Pantry", kicker: "Concession", body: "Tins, lamp oil and blankets for forty, down the hatch before it closes.",
      hint: "Costs $16M. Collapse \u22128, Unrest \u22124.", cost: 16, immediate: { cash: -16, collapse: -8, unrest: -4 }, tags: ["restraint"], weight: 10 },
    { id: "seal-the-annex", band: BN, minRung: 10, title: "Seal the Annex", kicker: "Operations", body: "A whole wing of the bunker, closed and welded to save the air in the rest.",
      hint: "+$34M. In 2Q: Unrest +18, Collapse +4.", immediate: { cash: 34 }, delay: { turns: 2, unrest: 18, collapse: 4, log: "The annex wall is warm. Someone has been knocking since Tuesday." }, tags: ["extractive"], weight: 10 },
    { id: "crisis-newsreel", band: BN, title: "The Newsreel at Nine", kicker: "Crisis", body: "Iris Bellamy has the reel. It runs at nine unless somebody stops it.", isCrisis: true, unique: true, minUnrest: 30,
      hint: "Buy the reel ($12M, Unrest \u22128), let it run (in 2Q: Unrest +16), or blame the board (+$8M, Unrest +8).",
      choices: [
        { id: "pay", label: "Buy the reel", hint: "Costs $12M. Unrest \u22128.", cost: 12, immediate: { cash: -12, unrest: -8 } },
        { id: "lose", label: "Let it run", hint: "In 2Q: Unrest +16.", delay: { turns: 2, unrest: 16, log: "It runs at nine. And at ten, and in every cinema in the Flats." } },
        { id: "blame", label: "Blame the board", hint: "+$12M, Unrest +8.", immediate: { cash: 12, unrest: 8 } }
      ], weight: 18 },
    { id: "crisis-lobby", band: BN, title: "The Lobby Fills", kicker: "Crisis", body: "Tents in the penthouse lobby, a thermos on the concierge desk, and nobody leaving.", isCrisis: true, unique: true, minUnrest: 40,
      hint: "Pay them ($15M, Unrest \u221212), clear the lobby (+$20M, in 1Q: Unrest +18), or promise a hearing (Unrest +6 now, +14 in 2Q).",
      choices: [
        { id: "pay", label: "Pay them", hint: "Costs $15M. Unrest \u221212.", cost: 15, immediate: { cash: -15, unrest: -12 } },
        { id: "break", label: "Clear the lobby", hint: "+$16M. In 1Q: Unrest +18.", immediate: { cash: 16 }, delay: { turns: 1, unrest: 18, log: "The lobby is clear. The newsreel was there." } },
        { id: "promise", label: "Promise a hearing", hint: "Unrest +6 now. In 2Q: Unrest +14.", immediate: { unrest: 6 }, delay: { turns: 2, unrest: 14, log: "The hearing never happens. The lobby remembers." } }
      ], weight: 20 },
    { id: "crisis-high-tide", band: BN, title: "The King Tide", kicker: "Crisis", body: "The highest tide in fifty years, the wall cracked at Pier 9, and your pumps are the only ones running.", isCrisis: true, unique: true, minCollapse: 40,
      hint: "Lend the pumps ($12M, Collapse \u22123, Unrest \u22125), sell pump time (+$24M, Unrest +12), or blame the Board (Unrest +8).",
      choices: [
        { id: "fix", label: "Lend the pumps", hint: "Costs $12M. Collapse \u22123, Unrest \u22125.", cost: 12, immediate: { cash: -12, collapse: -3, unrest: -5 } },
        { id: "sell", label: "Sell pump time", hint: "+$20M, Unrest +12.", immediate: { cash: 20, unrest: 12 } },
        { id: "wait", label: "Blame the Sea Wall Board", hint: "Unrest +8.", immediate: { unrest: 8 } }
      ], weight: 16 }
  ];
  if (LD.DEALS && !LD.DEALS.some(function (d) { return d.band === BN; })) DEALS_NOW.forEach(function (d) { LD.DEALS.push(d); });
  var MISSIONS_NOW = {
    "airship-freight-charter": { d: "chartering every freight airship into the Spires", it: "the freight charter", st: "the Flats' bread", th: ["finance", "food"] },
    "short-the-sea-wall-bonds": { d: "shorting the sea-wall bonds", it: "the bond short", st: "Pier 9", th: ["finance", "climate"] },
    "quiet-the-newsreel": { d: "buying the nine o'clock newsreel's silence", it: "the cut reel", st: "what the city hears", th: ["media", "politics"] },
    "sponsor-the-evening-bulletin": { d: "sponsoring the evening bulletin", it: "the bulletin", st: "the Pier 9 families", th: ["media", "relief"] },
    "tower-air-rights": { d: "selling the sky over the Flats", it: "the air rights", st: "the Flats school's sunlight", th: ["land", "finance"] },
    "a-quiet-retainer": { d: "putting the Trust's counsel on retainer", it: "the retainer", st: "the hearing", th: ["law", "finance"] },
    "buy-the-estuary-rights": { d: "buying the estuary on one deed", it: "the estuary deed", st: "the fishermen", th: ["water", "land"] },
    "clause-nine": { d: "writing clause nine into the residents' contract", it: "clause nine", st: "the residents", th: ["law", "relief"] },
    "fund-the-pump-house": { d: "funding the old pump house", it: "the pump house", st: "the estate's low streets", th: ["water", "relief"] },
    "requisition-the-grain-silos": { d: "requisitioning the county's grain silos", it: "the silos", st: "the ration line", th: ["food", "power"] },
    "sell-the-last-generators": { d: "selling the Flats' last generators", it: "the generators", st: "the Flats after dark", th: ["power", "finance"] },
    "open-the-lodge-gate-for-a-night": { d: "opening the lodge gate for a night", it: "the lodge gate", st: "the road outside", th: ["relief", "food"] },
    "stock-the-hatch-pantry": { d: "stocking the hatch pantry for forty", it: "the pantry", st: "the forty", th: ["relief", "food"] },
    "seal-the-annex": { d: "sealing the bunker's annex", it: "the annex", st: "whoever is behind the wall", th: ["health", "relief"] },
    "crisis-newsreel": { d: "stopping the nine o'clock newsreel", it: "the reel", st: "your name", th: ["media", "law"] },
    "crisis-lobby": { d: "facing a lobby full of tents", it: "the lobby", st: "the tower", th: ["labour", "politics"] },
    "crisis-high-tide": { d: "running the only pumps on the coast", it: "the pumps", st: "the low streets", th: ["water", "climate"] }
  };
  if (LD.MISSIONS) Object.keys(MISSIONS_NOW).forEach(function (k) { if (!LD.MISSIONS[k]) LD.MISSIONS[k] = MISSIONS_NOW[k]; });

  /* ---------- Run setup (createRun hooks in game.js) ---------- */
  LD.ladderSetup = function (state, opts) {
    var n = clamp((opts && opts.rung) | 0 || 1, 1, LD.LADDER_BUILT);
    state.ladder = { v: 1, rung: n, era: rungDef(n).era, replay: !!(opts && opts.replay), forced: null };
    state.ruleset = "house";
    /* Start kits: everyone starts poor (Julian's and Cassius's floats arrive later on the ladder) and with no rooms. */
    state.cash = Math.min(state.cash, 30);
    state.unrest = Math.min(state.unrest, 14);
    Object.keys(state.bunker || {}).forEach(function (k) { if (state.bunker[k] && state.bunker[k].level) { state.bunker[k].level = 0; } });
    return state;
  };
  LD.ladderAfterInit = function (state) {
    var f = state.fy; if (f) { f.rules.finalQ = LD.LADDER_QUARTERS; f.memoQs = []; }
    var co = company(state), d = rungDef(rungOf(state));
    if (co) LD.LADDER_ROOM_ORDER.forEach(function (k) { co[k].lv = 0; co[k].build = 0; });
    if (co && d.power) co.power.lv = d.power;
    if (co && d.start) Object.keys(d.start).forEach(function (k) { co[k].lv = d.start[k]; });   /* the row house comes with a kitchen, and the firm has its typewriter */
    return state;
  };
  LD.ladderMigrateRun = function (state) {
    if (!state || !state.ladder) return state;
    var L = state.ladder;
    if (!L.v) L.v = 1;
    if (L.forced === undefined) L.forced = null;
    if (!L.rung) L.rung = 1;
    if (L.gateQ === undefined && state.house && state.house.era && rungDef(L.rung).boss && LD.ladderGoalMet(state)) L.gateQ = state.turn;
    if (state.fy && state.fy.rules) state.fy.rules.finalQ = LD.LADDER_QUARTERS;
    return state;
  };

  /* ---------- Bosses ---------- */
  function bossLogFor(state) { return (state.fy && state.fy.bossLog) || []; }
  function bossBeaten(state) { return bossLogFor(state).some(function (b) { return b.beaten; }); }
  /* The door opens once the goal is met (L.gateQ, the quarter after the last room finished). Then it is opt-in:
     take the meeting in any quarter (L.gate), or keep building and it comes at Q4. One retry after a loss. */
  function triesOf(state) { return bossLogFor(state).filter(function (b) { return !b.beaten; }).length; }
  LD.ladderBossAt = function (state, q) {
    var L = state.ladder, d = rungDef(rungOf(state));
    if (!d.boss) return null;
    if (L.forced) return q === L.forced.q ? d.boss : null;
    var done = bossLogFor(state).filter(function (b) { return b.q === q; })[0];
    if (done) return d.boss;   /* a fight already held this quarter keeps its name */
    if (bossBeaten(state) || triesOf(state) >= 2) return null;
    if (L.gate && L.gate.q === q) return d.boss;
    if (q === LD.LADDER_QUARTERS && L.gateQ && L.gateQ <= q) return d.boss;
    return null;
  };
  LD.ladderBossQuarters = function (state) {
    var L = state.ladder, d = rungDef(rungOf(state));
    if (!d.boss) return [];
    if (L.forced) return [L.forced.q];
    if (L.gate && L.gate.q >= state.turn && !bossBeaten(state)) return [L.gate.q];
    return [LD.LADDER_QUARTERS];
  };

  /* ---------- Endings ---------- */
  function end(state, kind, reason, title, body, extra) {
    state.ended = true; state.phase = "ended";
    state.ending = { kind: kind, reason: reason, title: title, body: body,
      ladder: Object.assign({ rung: rungOf(state), goal: LD.ladderGoalMet(state), beaten: bossBeaten(state), forced: !!state.ladder.forced }, extra || {}) };
    log(state, "Run ends: " + title);
    return true;
  }
  var WIN = {
    1: ["Out of the bedsit", "The table is set and the bed is made. Someone on the stair says the typing pool wants a clerk, and there is a room going in a shared flat."],
    2: ["Your own key", "The call went your way. The flat is in your name now, and a row house on Harbour Row has a card in the window."],
    3: ["A firm with your name on it", "The line broke before you did. The row house is paid for and the plate is on the door. 2008 is coming."],
    4: ["The bid came back", "The floor gave way under everyone else. You were still standing on it when the bid came back, and Calder Mutual wants you as a partner. There is a house in the hills."],
    5: ["The note is yours", "Keene signed the release herself, which she has never done before. The hills house is paid for, and somebody is selling an island."],
    6: ["The island is yours", "Lang tore up the bid in front of you. The villa, the plant, the dock and the desal are yours, and the city is asking who you are."],
    7: ["The report never ran", "Sorel covered her position at a loss and left the ninety pages on the concierge desk. The nation's money wants a word, and there is an estate on the sea wall."],
    8: ["The register is closed", "Ward read every name, and every name had a room. The wall held this year. Somebody at Lighthouse Point is building a bunker, and it has your name on the plans."],
    9: ["The grid held", "The Duty Commander put the pencil down and read the log aloud. Your name is in it once."],
    10: ["The seal held", "Vale signed in pencil. The inspection passed, her model stayed dry, and the Authority went back up the ladder."]
  };
  var LOSS_TITLE = { 2: "The books stayed open", 3: "The line held", 4: "The floor gave way", 5: "The note came due", 6: "Sold by the site", 7: "Page forty-seven", 8: "The names came due", 9: "The map went red", 10: "The seal failed" };
  function forcedWin(state) {
    var r = rungOf(state), c = LD.meterView("collapse", r).name;
    return end(state, "win", "ladder-forced-win", "The " + c.toLowerCase() + " gave out. You still closed the door.",
      c + " hit 100 with the home ready. " + (rungDef(r).boss ? "You took the fight it forced, and you won it." : "You had the table set and the bed made. That was enough."), { forcedWin: true });
  }
  function forcedLoss(state) {
    var r = rungOf(state), c = LD.meterView("collapse", r).name;
    return end(state, "lose", "ladder-forced-loss", "The " + c.toLowerCase() + " gave out, and so did you",
      c + " hit 100 with the home ready. " + (rungDef(r).bossName || "The boss") + " had the last word. There is no second try at 100.", { forcedLoss: true });
  }
  LD.ladderMaybeEnd = function (state) {
    if (!state.ladder || state.ended) return false;
    var L = state.ladder, r = rungOf(state), d = rungDef(r);
    if (L.forced) {
      var entry = bossLogFor(state).filter(function (b) { return b.q === L.forced.q; })[0];
      if (entry) return entry.beaten ? forcedWin(state) : forcedLoss(state);
      if (state.turn >= L.forced.q) return forcedLoss(state);
      state.collapse = Math.min(state.collapse, LD.MAX_COLLAPSE - 1);
      if (state.unrest >= LD.MAX_UNREST) state.unrest = LD.MAX_UNREST - 1;
      return true;
    }
    if (state.unrest >= LD.MAX_UNREST) {
      var u = LD.meterView("unrest", r);
      return end(state, "lose", "unrest", u.loseTitle || "Locked out", u.lose);
    }
    if (state.collapse >= LD.MAX_COLLAPSE) {
      var c = LD.meterView("collapse", r);
      if (!LD.ladderGoalMet(state)) {
        var miss = LD.ladderMissing(state);
        return end(state, "lose", "collapse", c.loseTitle || "The street went under", c.lose + (miss.length ? " (Not ready: " + miss.join(", ") + ".)" : ""));
      }
      if (!d.boss || bossBeaten(state)) return forcedWin(state);
      /* Q4 already has its job this close: the meeting comes after the room finishes, not in January. */
      L.forced = { q: state.turn >= LD.LADDER_QUARTERS ? state.turn : state.turn + 1, at: state.turn };
      state.collapse = LD.MAX_COLLAPSE - 1;
      log(state, c.name + " hit 100. The home is ready, so " + d.bossName + (L.forced.q === state.turn ? " comes after this quarter's job." : " comes next quarter.") + " Win it or the run is lost.");
      return true;
    }
    return false;
  };
  /* Q4 close (after the rooms finish): the year is judged. */
  LD.ladderYearEnd = function (state) {
    if (!state.ladder || state.ended) return false;
    var L = state.ladder, r = rungOf(state), d = rungDef(r);
    if (L.forced) return false;
    var goal = LD.ladderGoalMet(state), beaten = bossBeaten(state);
    if (d.boss && goal && beaten) return end(state, "win", "ladder-win", WIN[r][0], WIN[r][1]);
    if (d.boss && !beaten && triesOf(state) >= 2)
      return end(state, "lose", "ladder-boss", (LOSS_TITLE[r] || "The books stayed open"), "Two meetings, two losses. " + d.bossName + " has heard enough this year. Same " + d.homeShort + ", another year.");
    if (state.turn < LD.LADDER_QUARTERS) return false;
    if (goal && (!d.boss || beaten)) return end(state, "win", "ladder-win", WIN[r][0], WIN[r][1]);
    if (!goal) {
      var miss = LD.ladderMissing(state);
      return end(state, "lose", "ladder-goal", "The year ran out first", "Q4 closed with " + miss.join(" and ") + " still not done. Nobody counts the effort, only the rooms. Same " + d.homeShort + ", another year.");
    }
    /* A last goal room that finishes in Q4 still opens the door this year. If we reach year-end
       with the rooms ready and the meeting not yet fought, leave the year open for that fight. */
    if (d.boss && !beaten && triesOf(state) < 2) return false;
    return end(state, "lose", "ladder-boss", (LOSS_TITLE[r] || "The books stayed open"),
      "The rooms were ready. You were not, in front of " + d.bossName + ". Same " + d.homeShort + ", another year.");
  };

  /* After the Q4 (or forced) door fight and its reward: judge the year. */
  LD.ladderAfterDoor = function (state) {
    if (!state || !state.ladder || state.ended) return false;
    if (state.ladder.forced) return LD.ladderMaybeEnd(state);
    return LD.ladderYearEnd(state);
  };

  /* The Q4 deal is a normal fight. The meeting starts after the job, except an early "Take the meeting"
     (or a forced fight before Q4) which still uses that quarter's deal. */
  LD.ladderDealIsBoss = function (state) {
    var L = state && state.ladder, d, q;
    if (!L) return false;
    d = rungDef(rungOf(state));
    if (!d.boss) return false;
    q = state.turn;
    if (L.door && L.door.q === q) return false;
    if (bossBeaten(state) || triesOf(state) >= 2) return false;
    if (L.gate && L.gate.q === q && q < LD.LADDER_QUARTERS) return true;
    if (L.forced && L.forced.q === q && q < LD.LADDER_QUARTERS) return true;
    return false;
  };

  /* Open the post-job meeting. Collects a due installment first (doorDue is on): same-quarter Q4 loans
     included. A miss repossesses, closes the line, and adds Unrest. */
  LD.ladderOpenDoor = function (state) {
    var d = rungDef(rungOf(state)), enc;
    if (!state || !state.ladder || state.ended || !d.boss) return false;
    if (state.fy && (state.fy.fight || state.fy.reward)) return false;
    if (bossBeaten(state) || triesOf(state) >= 2) return false;
    if (!LD.ladderGoalMet(state) && !state.ladder.forced) return false;
    state.ladder.door = { q: state.turn };
    if (LD.ladderCreditCollect) LD.ladderCreditCollect(state, { atDoor: true });
    if (state.ended) return true;
    enc = d.boss;
    if (LD.fyStartEncounter) LD.fyStartEncounter(state, enc, { meeting: true });
    log(state, "The meeting: " + d.bossName + ".");
    return !!(state.fy && state.fy.fight);
  };


  /* ---------- 2008 credit (rungs 4–6). Due at the door is on: ladderOpenDoor calls
     ladderCreditCollect(state, { atDoor: true }) and a same-quarter loan is collected. */
  LD.LADDER_CREDIT = { line: { 4: 20, 5: 40, 6: 60 }, rate: 0.1, parts: 3, missUnrest: 8, collapse: 2, minShare: 0.5, doorDue: true };
  LD.LADDER_CREDIT_DOOR_WARN = "Loan payment due when you open the boss door";
  LD.LADDER_CREDIT_NO_POWER3 = "The Home office tops out at Lv 2 in 2008. No loan for it.";
  LD.LADDER_CREDIT_L3 = "Lv 3 is built on credit: borrow at least half of it.";
  function creditRung(state) { return state && state.ladder ? (state.ladder.rung | 0) : 0; }
  LD.ladderCreditOn = function (state) { var r = creditRung(state); return r >= 4 && r <= 6; };
  function creditState(state) {
    if (!state || !state.ladder) return null;
    if (!state.ladder.credit) state.ladder.credit = { line: LD.LADDER_CREDIT.line[creditRung(state)] || 0, loans: [], missed: 0 };
    return state.ladder.credit;
  }
  function openLoan(cr) { return (cr.loans || []).filter(function (l) { return (l.left | 0) > 0; })[0] || null; }
  LD.ladderCredit = function (state) { return state && state.ladder ? state.ladder.credit || null : null; };
  LD.ladderCanBorrow = function (state, slot, amount) {
    if (!LD.ladderCreditOn(state)) return "Credit is a 2008 line.";
    if (state.ended) return "Run already ended.";
    if (state.turn > LD.LADDER_QUARTERS) return "The year is over.";
    var cr = creditState(state), need = Math.max(0, amount | 0), out = 0;
    if (cr.closed) return "The line is closed.";
    if (openLoan(cr)) return "One open loan per rung.";
    if (need <= 0) return null;
    (cr.loans || []).forEach(function (l) { out += l.principal | 0; });
    if (need > (cr.line | 0) - out) return "The line is only " + (cr.line | 0) + ".";
    return null;
  };
  /* Borrow `amount` (cash now). Q4 is allowed: the fourth job can finance a Lv 3. */
  LD.ladderBorrow = function (state, amount, room) {
    state = JSON.parse(JSON.stringify(state));
    var need = Math.max(0, Math.ceil(amount)), why = LD.ladderCanBorrow(state, room, need), cr, C, I, tot, loan;
    if (why) return { ok: false, error: why, state: state };
    if (!need) return { ok: true, state: state, borrowed: 0 };
    cr = creditState(state); C = LD.LADDER_CREDIT;
    I = Math.max(1, Math.ceil(C.rate * need)); tot = need + I;
    loan = { principal: need, interest: I, owed: tot, part: Math.ceil(tot / C.parts), left: C.parts, paid: 0, turn: state.turn, room: room || null };
    cr.loans.push(loan);
    state.cash += need;
    /* Approved curse is c_rate (Adjustable Rate). Until that card is painted, stamp a Subpoena as the rate curse; it stays on a miss. */
    if (LD.fyAddCurse && !(state.fy && state.fy.deck && state.fy.deck.some(function (c) { return c.rate; }))) {
      var cz = LD.fyAddCurse(state, LD.cardDef && LD.cardDef("c_rate") ? "c_rate" : "c_subpoena", "the loan"); if (cz) cz.rate = 1;
    }
    log(state, "A loan of " + need + " (interest " + I + ", " + C.parts + " parts of " + loan.part + ").");
    return { ok: true, state: state, borrowed: need, loan: loan };
  };
  /* Borrow enough to build `slot` this quarter (Power Lv 3 must have at least half its cost borrowed), then start the job. */
  /* Rungs 4-6 (2008): rooms go to Lv 2 on cash; a Lv 3 is a financed build (at least half borrowed). The Home office (Power)
     never goes to Lv 3 here: 2026-12-11 overnight decision (decisions.md #3), financing it lifted the boss wins +13-18 out of band;
     without it the sim gives 52.1 / 54.5 / 51.6 (rungs 4-6) with credit on. */
  LD.ladderBorrowNeed = function (state, slot) {
    if (!LD.ladderCreditOn(state) || !state || state.ended) return null;
    var co = company(state), cost, lv, need;
    if (!co || !co[slot] || co[slot].build) return null;
    lv = Math.max(co[slot].lv | 0, co[slot].build | 0);
    if (slot === "power" && lv + 1 >= 3) return null;
    state.ladder._fin = true; cost = LD.eraUpgradeCost(state, slot); delete state.ladder._fin;
    if (cost == null) return null;
    need = Math.max(0, cost - (state.cash | 0));
    if (lv + 1 >= 3) need = Math.max(need, Math.ceil(cost * LD.LADDER_CREDIT.minShare));
    if (!need) return null;
    return LD.ladderCanBorrow(state, slot, need) ? null : { need: need, cost: cost, lv: lv + 1 };
  };
  LD.ladderBorrowToBuild = function (state, slot) {
    state = JSON.parse(JSON.stringify(state));
    var co = company(state), lv = co && co[slot] ? Math.max(co[slot].lv | 0, co[slot].build | 0) : 0, cost, need, br, up;
    if (slot === "power" && lv + 1 >= 3 && LD.ladderCreditOn(state)) return { ok: false, error: LD.LADDER_CREDIT_NO_POWER3, state: state };
    state.ladder._fin = true; cost = LD.eraUpgradeCost(state, slot);
    if (cost == null) { delete state.ladder._fin; return { ok: false, error: "Nothing to build.", state: state }; }
    need = Math.max(0, cost - (state.cash | 0));
    if (lv + 1 >= 3) need = Math.max(need, Math.ceil(cost * LD.LADDER_CREDIT.minShare));
    if (need) {
      br = LD.ladderBorrow(state, need, slot);
      if (!br.ok) { delete br.state.ladder._fin; return br; }
      state = br.state;
    }
    up = LD.eraUpgrade(state, slot);
    delete state.ladder._fin; if (up.state && up.state.ladder) delete up.state.ladder._fin;
    if (!up.ok) return up;
    return { ok: true, state: up.state, borrowed: need, cost: cost };
  };
  function repossess(state, loan) {
    var co = company(state), k = loan.room, s, pick, n;
    if (co) {
      if (!(k && co[k] && ((co[k].lv | 0) + (co[k].build | 0)) > 0)) {
        pick = null; n = 99;
        LD.LADDER_ROOM_ORDER.forEach(function (id) {
          var lv = (co[id].lv | 0) + (co[id].build | 0);
          if (lv > 0 && lv < n) { n = lv; pick = id; }
        });
        k = pick;
      }
      if (k && co[k]) {
        s = co[k];
        if (s.build) s.build = 0;
        else if (s.lv) s.lv = Math.max(0, s.lv - 1);
        log(state, "Repossessed: " + LD.ladderRoomName(k, rungOf(state)) + " loses a level.");
      }
    }
    loan.left = 0; loan.missed = true;
    state.ladder.credit.missed = (state.ladder.credit.missed | 0) + 1;
    state.ladder.credit.closed = true;
    state.ladder.credit.line = 0;
    state.unrest = clamp(state.unrest + LD.LADDER_CREDIT.missUnrest, 0, LD.MAX_UNREST);
    log(state, "Missed a payment. The line closes. Unrest +" + LD.LADDER_CREDIT.missUnrest + ".");
    return k || null;
  }
  function payOne(state, loan, evs) {
    var part = loan.part | 0, text, room;
    if ((state.cash | 0) >= part) {
      state.cash -= part; loan.paid = (loan.paid | 0) + part; loan.left = Math.max(0, (loan.left | 0) - 1);
      text = "Loan payment collected (\u2212" + part + ").";
      log(state, text);
      if (evs) evs.push({ kind: "paid", text: text, part: part });
      return true;
    }
    room = repossess(state, loan);
    text = (room ? "Repossessed: " + LD.ladderRoomName(room, rungOf(state)) + " loses a level. " : "") +
      "The line closes. Unrest +" + LD.LADDER_CREDIT.missUnrest + ".";
    if (evs) evs.push({ kind: "repossessed", text: text, room: room || null });
    return false;
  }
  /* Start-of-quarter dues: installments for loans taken in an earlier quarter. Not the Q4 door-same-quarter loan. */
  LD.ladderCreditTick = function (state) {
    if (!LD.ladderCreditOn(state) || !state.ladder.credit) return;
    (state.ladder.credit.loans || []).forEach(function (l) {
      if ((l.left | 0) > 0 && (l.turn | 0) < state.turn) payOne(state, l);
    });
  };
  /* +2 Collapse per open loan, once a quarter at close. */
  LD.ladderCreditCon = function (state) {
    if (!LD.ladderCreditOn(state) || !state.ladder.credit) return;
    var n = (state.ladder.credit.loans || []).filter(function (l) { return (l.left | 0) > 0; }).length;
    if (!n) return;
    state.collapse = clamp(state.collapse + LD.LADDER_CREDIT.collapse * n, 0, LD.MAX_COLLAPSE);
    log(state, "The loan weighs on the street: Collapse +" + (LD.LADDER_CREDIT.collapse * n) + ".");
  };
  /* Called when the door opens. With doorDue on, a same-quarter loan is collected too. */
  LD.ladderCreditCollect = function (state, opts) {
    opts = opts || {};
    if (!LD.ladderCreditOn(state) || !state.ladder.credit) return [];
    var dueNow = !!(LD.LADDER_CREDIT.doorDue || opts.dueNow), evs = [];
    if (!(opts.atDoor || dueNow)) return evs;
    (state.ladder.credit.loans || []).forEach(function (l) {
      if ((l.left | 0) <= 0) return;
      if ((l.turn | 0) < state.turn) { payOne(state, l, evs); return; }
      if (dueNow && (l.turn | 0) === state.turn) payOne(state, l, evs);
    });
    if (opts.atDoor) state.ladder.credit.notice = evs;
    return evs;
  };
  /* A payment that will be taken when the boss door opens this quarter, or null. */
  LD.ladderCreditDoorDue = function (state) {
    if (!state || !state.ladder || state.ended || !LD.LADDER_CREDIT.doorDue || !LD.ladderCreditOn(state) || !state.ladder.credit) return null;
    if (state.ladder.credit.closed) return null;
    var doorNow = state.turn >= LD.LADDER_QUARTERS ||
      !!(state.ladder.forced && state.ladder.forced.q === state.turn) ||
      !!(state.ladder.door && state.ladder.door.q === state.turn) ||
      !!(state.ladder.gate && state.ladder.gate.q === state.turn);
    if (!doorNow) return null;
    var due = (state.ladder.credit.loans || []).filter(function (l) { return (l.left | 0) > 0 && (l.turn | 0) <= state.turn; });
    if (!due.length) return null;
    var part = 0;
    due.forEach(function (l) { part += l.part | 0; });
    return { part: part, cash: state.cash | 0, short: (state.cash | 0) < part, n: due.length, warn: LD.LADDER_CREDIT_DOOR_WARN };
  };

  function wrapRewardEnd(name) {
    var orig = LD[name];
    if (typeof orig !== "function") return;
    LD[name] = function () {
      var res = orig.apply(this, arguments), st = res && res.state ? res.state : null;
      if (st && st.ladder && st.ladder.door && st.ladder.door.q === st.turn && !(st.fy && (st.fy.fight || st.fy.reward)) && !st.ended) {
        LD.ladderAfterDoor(st);
        if (res.state) res.state = st;
      }
      return res;
    };
  }
  wrapRewardEnd("fightClose");
  wrapRewardEnd("fyReward");

  /* ---------- Engine wraps ---------- */
  function wrap(name, fn) { var orig = LD[name]; if (typeof orig !== "function") return; LD[name] = function () { return fn.apply(null, [orig].concat([].slice.call(arguments))); }; }
  wrap("eraAct", function (o, state) { return state && state.ladder ? 1 : o(state); });
  wrap("eraOf", function (o, state) { return state && state.ladder ? rungDef(rungOf(state)).era : o(state); });
  wrap("eraSlotName", function (o, state, era, slot) { return state && state.ladder && LD.LADDER_ROOMS[slot] ? LD.ladderRoomName(slot, rungOf(state)) : o(state, era, slot); });
  wrap("eraGoalMet", function (o, state, era) { return state && state.ladder ? LD.ladderGoalMet(state) : o(state, era); });
  wrap("eraUpgradeCost", function (o, state, slot, era) {
    if (!(state && state.ladder)) return o(state, slot, era);
    var R = LD.LADDER_ROOMS[slot], co = company(state), d = rungDef(rungOf(state));
    if (!R || !co || R.from > rungOf(state)) return null;
    var s = co[slot], lv = Math.max(s.lv, s.build);
    if (lv >= d.maxLv) return null;
    if (creditRung(state) >= 4 && creditRung(state) <= 6 && slot === "power" && lv >= 2) return null;   /* the Home office tops out at Lv 2 in 2008 */
    if (creditRung(state) >= 4) return [15, 24, 30][lv];   /* 2008 and Now rooms (MG-34: rungs 7-8 the same 15 / 24 / 30, cash only) */
    return R.cost[lv];
  });
  wrap("eraCanUpgrade", function (o, state, slot) {
    if (!(state && state.ladder)) return o(state, slot);
    var R = LD.LADDER_ROOMS[slot], co = company(state), r = rungOf(state);
    if (state.ended) return "Run already ended.";
    if (!R || !co) return "Not in this home.";
    if (R.from > r) return R.name + " opens at rung " + R.from + ".";
    if (state.phase !== "bunker") return "Sign a deal first.";
    if (state.house.era.actQ === state.turn) return "One job on the home a quarter.";
    if (co[slot].build) return "Already being done. Ready next quarter.";
    var c = LD.eraUpgradeCost(state, slot);
    if (c == null) return LD.ladderRoomName(slot, r) + " is done for this home.";
    if (LD.ladderCreditOn(state) && Math.max(co[slot].lv, co[slot].build) >= 2 && !state.ladder._fin) return LD.LADDER_CREDIT_L3;
    if ((state.cash | 0) < c) return "Not enough cash (" + LD.fmtMoney(c, r) + " needed).";
    return null;
  });
  wrap("houseBeforeClose", function (o, state) {
    if (!(state && state.ladder)) return o(state);
    var co = company(state), r = rungOf(state); if (!co) return;
    LD.LADDER_ROOM_ORDER.forEach(function (k) { var s = co[k]; if (s.build) { s.lv = s.build; s.build = 0; log(state, LD.ladderRoomName(k, r) + " is ready (Lv " + s.lv + ")."); } });
    var dd = rungDef(r);
    if (dd.boss && !state.ladder.gateQ && LD.ladderGoalMet(state)) {
      /* A last room that finishes in Q4 still opens the door this year (not "in January"). */
      state.ladder.gateQ = state.turn < LD.LADDER_QUARTERS ? state.turn + 1 : state.turn;
      if (state.ladder.gateQ < LD.LADDER_QUARTERS) log(state, "The home is ready. " + dd.bossName + " will see you: take the meeting, or finish the year first.");
      else if (state.ladder.gateQ === LD.LADDER_QUARTERS) log(state, "The home is ready. " + dd.bossName + " will see you after this quarter's job.");
    }
    if (r >= 7) { var up = 0; LD.LADDER_ROOM_ORDER.forEach(function (k) { if ((co[k].lv | 0) >= 2) up++; }); if (up) { state.cash = Math.max(0, state.cash - up); log(state, "Upkeep on " + up + " room" + (up === 1 ? "" : "s") + " at Lv 2+: \u2212" + LD.fmtMoney(up, r) + "."); } }   /* MG-34: Now upkeep, 1 a quarter per room at Lv 2+ (the plan sim's rule) */
    if (co.water.lv) { state.cash += 3 * co.water.lv; log(state, "Kitchen table: +$" + 3 * co.water.lv + "M."); }
    if (co.air.lv) { state.unrest = clamp(state.unrest - co.air.lv, 0, LD.MAX_UNREST); log(state, "A night's sleep: Unrest \u2212" + co.air.lv + "."); }
    if (co.food.lv && r >= 3) { state.collapse = clamp(state.collapse - co.food.lv, 0, LD.MAX_COLLAPSE); log(state, "The pantry feeds the street: Collapse \u2212" + co.food.lv + "."); }
    if (LD.ladderCreditCon) LD.ladderCreditCon(state);
    var due = dd.boss && !state.ended && LD.ladderGoalMet(state) && !bossBeaten(state) && triesOf(state) < 2;
    var forcedNow = !!(state.ladder.forced && state.ladder.forced.q === state.turn && !bossLogFor(state).filter(function (b) { return b.q === state.turn; })[0]);
    if ((due && state.turn >= LD.LADDER_QUARTERS) || forcedNow) {
      if (LD.ladderOpenDoor(state)) return;
    }
    if (state.ladder.door && state.ladder.door.q === state.turn && !(state.fy && (state.fy.fight || state.fy.reward))) {
      LD.ladderAfterDoor(state);
      return;
    }
    LD.ladderYearEnd(state);
  });
  wrap("houseAfterClose", function (o, state) {
    if (state && state.ladder) { if (LD.ladderCreditTick) LD.ladderCreditTick(state); return; }
    return o(state);
  });
  wrap("fyYearEnd", function (o, state) { if (state && state.ladder) return false; return o(state); });
  wrap("attemptEvacuation", function (o, state) {
    if (state && state.ladder) return { ok: false, error: "Nothing to seal in 1978. Build the home and get through Q4.", state: state };
    return o(state);
  });
  wrap("runXp", function (o, state) {
    if (!(state && state.ladder)) return o(state);
    var win = !!(state.ending && state.ending.kind === "win");
    var q = Math.min(state.turn, LD.LADDER_QUARTERS), b = state.fy ? state.fy.bosses | 0 : 0;
    var xp = (25 * q + 25 * b + (win ? 60 : 0)) * (1 + 0.15 * (state.rating | 0));
    return Math.round(xp * (state.ladder.replay ? 0.5 : 1));
  });

  /* ---------- Phase 4: the ending (phase4-plan §4) ----------
     After the rung-10 boss win (non-replay), five beats on six plates. "full" (the room is crowded) when the rung-10 run signed 2+ restraint
     deals, or 1 and took under $40M extractive; otherwise alone. Uses the run's own ledger counters, no new state. */
  LD.endingDue = function (state, anyWin) {
    var e = state && state.ending, L = state && state.ladder;
    return !!(e && L && e.kind === "win" && rungOf(state) === 10 && LD.LADDER_BUILT >= 10 && (e.ladder && e.ladder.beaten) && (anyWin || !L.replay));
  };
  LD.endingFull = function (state) { var P = (state && state.ladder && state.ladder.pages) || {}, res = P.res | 0, ec = P.ec | 0; return res >= 2 || (res >= 1 && ec < 40); };
  LD.endingBeats = function (state) {
    var full = LD.endingFull(state), E = "assets/ending/ending-";
    return [
      { plate: E + "wheel.webp", text: ["Director Vale signs your seal in pencil. The inspection passes. Her own model stays on your table, dry, and the offer with it.", "The wheel is yours to turn."], button: "Turn the wheel" },
      { plate: E + (full ? "silence-full" : "silence-alone") + ".webp", text: [full ? "Forty cots, one lamp. Somebody has found the soup. Nobody asks what the gate cost; they know what it opened." : "One lamp. Rooms for forty, a table for one. The ventilation sounds like the sea."] },
      { plate: E + "door.webp", text: ["Morning comes down the shaft in a grey column. Somebody above knocks twice: all clear."] },
      { plate: E + "morning.webp", text: ["The city is still there, which is more than the model said. Smoke thinning, masts standing, the sea wall wet to the lamps.", full ? "They climb out behind you with their blankets. You hold the hatch." : "You climb out first. There is nobody to hold the hatch."] },
      { plate: E + "coin.webp", text: ["Last dividend: paid.", full ? "It was never in the ledger. They carry it up the ladder." : "It is quiet, and it is yours."], button: "Close the book" }
    ];
  };

  /* ---------- Meta: promotions, ladder payout, migration ---------- */
  LD.LADDER_META_V = 1;
  function ladderMeta(meta) {
    if (!meta.promotions || typeof meta.promotions !== "object" || Array.isArray(meta.promotions)) meta.promotions = {};
    if (!meta.ladderSeen || typeof meta.ladderSeen !== "object" || Array.isArray(meta.ladderSeen)) meta.ladderSeen = {};
    if (!meta.ladderV) meta.ladderV = LD.LADDER_META_V;
    return meta;
  }
  wrap("migrateMeta", function (o, meta) { return ladderMeta(o(meta)); });
  LD.ladderPromo = function (meta, ex) { return Math.max(1, ((meta && meta.promotions) || {})[ex] | 0 || 1); };
  /* The rung you live at: your level, capped by your promotions and by what is built. */
  LD.ladderRung = function (meta, ex) {
    var lv = LD.execLevel ? LD.execLevel(meta, ex) : 1;
    return clamp(Math.min(lv, LD.ladderPromo(meta, ex)), 1, LD.LADDER_BUILT);
  };
  /* What stands between you and the next rung. */
  LD.ladderNext = function (meta, ex) {
    if (LD.ladderPromo(meta, ex) > 10 && LD.LADDER_BUILT >= 10) return { rung: 10, to: null, top: true, home: "", title: "Top of the ladder", coming: false, needLv: false, needWin: false, level: LD.execLevel ? LD.execLevel(meta, ex) : 1, need: "The top of the ladder. Climb again any year you like." };
    if (LD.ladderRung(meta, ex) >= 10 && LD.LADDER_BUILT >= 10) return { rung: 10, to: null, home: "", title: "Top of the ladder", coming: false, needLv: false, needWin: true, level: LD.execLevel ? LD.execLevel(meta, ex) : 1, need: "Beat Director Vale. Nothing is above the bunker." };
    var cur = LD.ladderRung(meta, ex), lv = LD.execLevel ? LD.execLevel(meta, ex) : 1, promo = LD.ladderPromo(meta, ex), d = rungDef(cur), nx = rungDef(cur + 1);
    var out = { rung: cur, to: cur + 1, home: nx ? nx.home : "", title: d.next, coming: !!(nx && LD.rungComing(cur + 1)), needLv: lv < cur + 1, needWin: promo < cur + 1, level: lv };
    var parts = [];
    if (out.needLv) parts.push("Reach Lv " + (cur + 1));
    if (out.needWin) parts.push(cur === 1 ? "meet the bedsit goal" : "beat " + d.bossName);
    out.need = parts.length ? parts.join(" + ") : (out.coming ? "Earned. " + nx.year + " is coming in the next update." : "Ready to move.");
    if (!out.needLv && out.needWin) out.need = "You have the level. " + (cur === 1 ? "Meet the bedsit goal to move." : "Beat " + d.bossName + " to move.");
    return out;
  };
  wrap("applyRunEnd", function (o, meta, state) {
    var res = o(meta, state);
    if (!(state && state.ladder)) return res;
    var m = ladderMeta(res.meta), ex = state.executiveId, L = state.ladder, r = rungOf(state);
    var win = !!(state.ending && state.ending.kind === "win"), before = LD.ladderPromo(m, ex);
    if (win && !L.replay) m.promotions[ex] = Math.max(before, r + 1);
    var after = LD.ladderPromo(m, ex);
    /* Payout in the run's own terms; the old evacuation lines do not apply to a year in a bedsit. */
    var co = company(state) || {}, rooms = 0;
    LD.LADDER_ROOM_ORDER.forEach(function (k) { rooms += co[k] ? co[k].lv | 0 : 0; });
    var lines = [{ label: "Quarters worked", amount: 4 * Math.min(state.turn, LD.LADDER_QUARTERS), note: "Q" + state.turn + " of " + LD.LADDER_QUARTERS, kind: "base" },
      { label: "Rooms set up", amount: 6 * rooms, note: rooms + " level" + (rooms === 1 ? "" : "s"), kind: "base" }];
    var bosses = state.fy ? state.fy.bosses | 0 : 0;
    if (bosses) lines.push({ label: "Boss beaten", amount: 15 * bosses, note: rungDef(r).bossName || "", kind: "win" });
    if (win) lines.push({ label: "The year closed", amount: 20, note: "Rung " + r + " cleared", kind: "win" });
    var sub = 0; lines.forEach(function (l) { sub += l.amount; });
    var wb = win && LD.ladderWaitBonus ? LD.ladderWaitBonus(state) : 1;
    if (wb > 1) { var wx = Math.round(sub * (wb - 1)); lines.push({ label: "Kept building", amount: wx, note: "+" + Math.round(100 * (wb - 1)) + "% for the quarters the meeting waited", kind: "win" }); sub += wx; }
    if (L.replay) sub = Math.round(sub / 2);
    var total = sub + (res.payout.firstClear ? res.payout.firstClear.div : 0), delta = total - res.payout.total;
    m.dividends += delta; m.lifetime.dividends += delta;
    res.payout = Object.assign({}, res.payout, { lines: lines, subtotal: sub, baseSubtotal: sub, winSubtotal: 0, baseMult: 1, winMult: 1, total: total, ladder: true });
    res.ladder = { rung: r, win: win, replay: !!L.replay, promoBefore: before, promoAfter: after, promoted: after > before, newRung: LD.ladderRung(m, ex) };
    res.meta = m;
    return res;
  });

  /* ---------- Port Calder, 1978 (map model) ---------- */
  LD.PORT_CALDER = {
    w: 720, h: 1280,
    districts: [
      { id: "millside", name: "Millside", rung: 1, label: [30, 960], pins: [[120, 880], [330, 1010], [560, 1070], [230, 1120]] },
      { id: "harbour", name: "Harbour Row", rung: 1, label: [400, 700], pins: [[600, 520], [520, 640], [470, 800]] },
      { id: "market", name: "Market & flats", rung: 2, req: "Rung 2 \u00b7 shared flat", label: [40, 470], lock: [40, 470],
        pins: [[150, 580], [300, 520], [110, 680]], veil: [[0, 330], [400, 330], [400, 450], [470, 540], [470, 735], [0, 755]] },
      { id: "heights", name: "The Heights", rung: 5, req: "Rung 5 \u00b7 hills house", lock: [60, 230], veil: [[0, 0], [720, 0], [720, 300], [400, 300], [400, 330], [0, 330]] },
      { id: "lighthouse", name: "Lighthouse Point", rung: 9, req: "Rung 9", lock: [420, 360], veil: [[400, 300], [720, 300], [720, 450], [400, 450]] }
    ],
    home: { 1: [76, 1066], 2: [200, 600], 3: [560, 600], 4: [230, 560], 5: [210, 190], 6: [560, 380] }
  };
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  LD.ladderMap = function (state, rung) {
    var r = rung || rungOf(state) || 1, P = LD.PORT_CALDER, d = rungDef(r);
    var districts = P.districts.map(function (x) { return Object.assign({}, x, { open: x.rung <= r }); });
    var open = districts.filter(function (x) { return x.open && x.pins; });
    var used = {}, pins = [];
    var ids = state && !state.ended && state.phase === "deal" ? (state.offered || []) : [];
    ids.forEach(function (id, i) {
      var deal = LD.dealById ? LD.dealById(id) : null; if (!deal) return;
      var dist = deal.isCrisis ? open[0] : open[(hash(id + ":" + (state.turn | 0)) + i) % open.length];
      var k = used[dist.id] | 0; used[dist.id] = k + 1;
      var at = dist.pins[k % dist.pins.length];
      pins.push({ id: id, title: deal.title, crisis: !!deal.isCrisis, district: dist.id, x: at[0], y: at[1] });
    });
    var openNames = districts.filter(function (x) { return x.open; }).map(function (x) { return x.name; });
    return { rung: r, year: d.year || "1978", districts: districts, pins: pins, home: { x: (P.home[r] || P.home[6])[0], y: (P.home[r] || P.home[6])[1], label: "Home \u00b7 " + (d.homeShort || "bedsit") },
      work: openNames, count: pins.length };
  };

  /* ---------- Display rewrite: rung money and meter names in the shared screens ----------
     Every number stays in points; while a ladder run is on screen, text that says "$12M" or "Unrest" is shown in the
     rung's terms ("$120", "Landlord"). Our own ladder screens print their own terms and are marked .ld-raw. */
  var MONEY_RE = /([\u2212-]?)\$(\d+(?:\.\d+)?)M\b/g;
  LD.ladderText = function (text, rung) {
    if (!rung || !text) return text;
    var u = LD.meterView("unrest", rung), c = LD.meterView("collapse", rung);
    var out = text.replace(MONEY_RE, function (m, sign, num) { var s = LD.fmtMoney(+num, rung); return (sign ? "\u2212" : "") + s; });
    out = out.replace(/\bUNREST\b/g, u.name.toUpperCase()).replace(/\bUnrest\b/g, u.name).replace(/\bunrest\b/g, u.name.toLowerCase())
      .replace(/\bCOLLAPSE\b/g, c.name.toUpperCase()).replace(/\bCollapse\b/g, c.name).replace(/\bcollapse\b/g, c.name.toLowerCase());
    return out;
  };
  var MO = null;
  function skip(node) {
    for (var n = node.parentNode; n && n.nodeType === 1; n = n.parentNode) {
      var t = n.tagName; if (t === "SCRIPT" || t === "STYLE" || t === "TEXTAREA" || t === "INPUT") return true;
      if (n.classList && n.classList.contains("ld-raw")) return true;
    }
    return false;
  }
  function fixText(node) {
    if (!LD.MONEY_RUNG || node.nodeType !== 3 || !node.nodeValue || skip(node)) return;
    var v = node.nodeValue; if (!/[$]|nrest|ollapse|NREST|OLLAPSE/.test(v)) return;
    var nv = LD.ladderText(v, LD.MONEY_RUNG); if (nv !== v) node.nodeValue = nv;
  }
  /* Tooltips and screen-reader labels carry the same words as the text. */
  var ATTRS = ["aria-label", "title", "data-tip", "data-why", "data-explain-t"];
  var ATTR_SEL = ATTRS.map(function (a) { return "[" + a + "]"; }).join(",");
  function fixAttr(el, a) {
    if (!LD.MONEY_RUNG || !el.getAttribute) return;
    var v = el.getAttribute(a); if (!v || !/[$]|nrest|ollapse|NREST|OLLAPSE/.test(v)) return;
    if ((el.classList && el.classList.contains("ld-raw")) || skip(el)) return;
    var nv = LD.ladderText(v, LD.MONEY_RUNG); if (nv !== v) el.setAttribute(a, nv);
  }
  function fixAttrs(el) { for (var i = 0; i < ATTRS.length; i++) if (el.hasAttribute && el.hasAttribute(ATTRS[i])) fixAttr(el, ATTRS[i]); }
  function fixTree(el) {
    if (!el) return;
    if (el.nodeType === 3) { fixText(el); return; }
    if (el.nodeType !== 1 || !document.createTreeWalker) return;
    if (el.classList && el.classList.contains("ld-raw")) return;
    var w = document.createTreeWalker(el, 4, null, false), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(fixText);
    fixAttrs(el);
    if (el.querySelectorAll) Array.prototype.forEach.call(el.querySelectorAll(ATTR_SEL), fixAttrs);
  }
  LD.ladderFixTree = fixTree;
  LD.setMoneyCtx = function (state) {
    var r = state && state.ladder ? rungOf(state) : 0;
    if (r === LD.MONEY_RUNG) return r;
    LD.MONEY_RUNG = r;
    if (typeof document === "undefined" || !document.body) return r;
    document.body.classList.toggle("ld-run", !!r);
    if (r && typeof MutationObserver !== "undefined") {
      if (!MO) MO = new MutationObserver(function (recs) {
        if (!LD.MONEY_RUNG) return;
        recs.forEach(function (rec) {
          if (rec.type === "characterData") fixText(rec.target);
          else if (rec.type === "attributes") fixAttr(rec.target, rec.attributeName);
          else for (var i = 0; i < rec.addedNodes.length; i++) fixTree(rec.addedNodes[i]);
        });
      });
      MO.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      fixTree(document.body);
    } else if (MO) { MO.disconnect(); MO = null; }
    return r;
  };

  /* ---------- MG-23 Step 1 (2026-12-10): rung-keyed fights for rungs 1-3 ----------
     Approved plan: /workspace/lw/mg23/step1-build-plan.md (v4 tuning from /workspace/lw/mg23/sim, report.md).
     fightCtx: {rung, era, band} is stored on fg.ctx when the door opens; the fight numbers read it, never state.turn alone.
     RUNG_TUNE (regular fights): Scrutiny by quarter (BASE 7/9/11/13 x g(r)), the round-1 intent target (r+3), the Composure
     bar round(2.3 x intent). Bosses: their packet (ladder-boss.js) and a bar of their own. Regular intent is the engine's
     number scaled by target / 4 (what the sim did); Q1 on rungs 2-3 is a normal two-round fight at target + (round - 1);
     the rung-1 Q1 tutorial knock stays plain (1 round, Scrutiny 7, intent 3, the bar can't drop below 1).
     The rigged opening hand and the plain no-Board-Scrutiny knock (fy.js) stay on every Q1, as the sim had them. */
  LD.COMP_ON = true;            /* Composure: engine + bar + KO warning ship together (never the engine alone) */
  LD.PLACES_V5 = true;          /* regular away fights in their own painted place: all seven plates shipped (LD.awayMissingPlates) */
  LD.AWAY_BOSS_PLATES = true;   /* the two 1978 bosses' rooms (bg + fg cut-out): painted, so live */
  LD.TERM = { block: "Guard" }; /* the combat stat's name (internal ids stay "block"); the rung-2 collapse meter keeps "Block" (decisions #18) */
  LD.RUNG_INTENT_BASE = 4;      /* today's regular intent base for the 1978 rungs */
  LD.RUNG_TUNE = {
    1: { g: 1.00, scrut: [7, 9, 11, 13], intent: 4, bar: 9 },
    2: { g: 1.30, scrut: [9, 12, 14, 17], intent: 5, bar: 12 },
    3: { g: 1.45, scrut: [10, 13, 16, 19], intent: 6, bar: 14 },
    /* Rungs 4-10 (plan mg28 rev 6 §3, re-simmed 2026-12-11; rungs 9-10 regular Scrutiny Q2-Q4 one lower, decisions.md #4).
       Inert until LD.LADDER_BUILT reaches the rung (rungOf clamps to it). */
    4: { g: 1.65, scrut: [12, 15, 18, 21], intent: 7, bar: 16 },
    5: { g: 1.90, scrut: [13, 17, 21, 25], intent: 8, bar: 18 },
    6: { g: 2.00, scrut: [14, 18, 22, 26], intent: 9, bar: 21 },
    7: { g: 2.10, scrut: [15, 19, 23, 27], intent: 10, bar: 23 },
    8: { g: 2.10, scrut: [19, 25, 31, 36], intent: 11, bar: 25 },   /* MG-34: x1.3 (decisions.md MG-34 C): rung 8 regulars were 97% at the plan table */
    9: { g: 2.10, scrut: [19, 25, 31, 36], intent: 12, bar: 28 },    /* Phase 4 (P4-04): equal to rung 8, never below it */
    10: { g: 2.10, scrut: [19, 25, 31, 37], intent: 13, bar: 30 }
  };
  /* Boss bars climb 12, 18, 21, 22, 24, 27, 29, 30, 32. The Ticker's 21 has a pre-approved fallback of 22 (decisions.md #6). */
  LD.BOSS_BAR = { loomis: 12, rourke: 18, crash: 22, keene: 22, lang: 24, sorel: 27, ward: 29, nightdesk: 30, vale: 32 };   /* rungs 5-6: plan rev 6 §3 (MG-33) */   /* crash 21 -> 22 (MG-32 warnings fix, /workspace/lw/r4build/warnings-plan.md) */
  /* Who can be at the door on which rung (plan §C / era-match audit). travel: visits (comes to you, or you go to them), stays (always their place). */
  LD.FACE_RUNGS = { benny: [1, 2], grace: [1, 3], odell: [1, 3], dunn: [1, 3], moretti: [1, 3], mickey: [2, 3], june: [2, 3], pops: [2, 3],
    /* rung 4 pool (mg28 plan §2): Dana's porch in the Flats, Delacroix's city hall, Okafor's newsroom, Pip's Calder Mutual boardroom, Harrow's club */
    dana: [4, 4], delacroix: [4, 5], okafor: [4, 6], pip: [4, 6], harrow: [4, 6],
    /* rungs 5-6 (plan §2): Gil's cul-de-sac in the Heights (5 only), Hale's oversight office and Gray's police HQ (5-6) */
    gil: [5, 5], hale: [5, 6], gray: [5, 6],
    /* rungs 7-8 (MG-34, plan §2 / §C): Crowe and Rosa 7-10, Ashby and Honoria 7-8, Theo 7, the new Iris and Rao 7-10, Solis 8-10; Mina and Sorel leave the regular pool */
    crowe: [7, 10], rosa: [7, 10], ashby: [7, 8], honoria: [7, 8], theo: [7, 7], iris: [7, 10], rao: [7, 10], solis: [8, 10], mina: [0, 0], sorel: [0, 0], brennan: [0, 0] };
  function tagFaces() {
    var O = LD.OPPONENTS || {};
    Object.keys(LD.FACE_RUNGS).forEach(function (id) {
      var o = O[id]; if (!o) return;
      o.era = o.act; o.rungs = LD.FACE_RUNGS[id].slice(); o.travel = o.venue === "away" ? "stays" : "visits";
    });
  }
  tagFaces();
  LD.ladderTagFaces = tagFaces;
  function band(state) { return clamp((state && state.turn) | 0 || 1, 1, 4); }
  LD.fightCtx = function (state) {
    if (!state || !state.ladder) return null;
    var r = rungOf(state); return { rung: r, era: rungDef(r).era, band: band(state) };
  };
  function ctxOf(state, fg) { return (fg && fg.ctx) || LD.fightCtx(state); }
  function isTut(c, fg) { return !!c && c.rung === 1 && c.band === 1 && !(fg && (fg.boss || fg.elite)); }
  /* The face holding this rung's boss chair (June when she leads Ike's strike) is not in the regular pool. */
  LD.rungChair = function (state) {
    var d = rungDef(rungOf(state)); if (!d || !d.boss || !LD.bossOpp) return null;
    var id = LD.bossOpp(state, d.boss), O = id && LD.OPPONENTS && LD.OPPONENTS[id];
    return O ? { id: id, face: O.art } : null;
  };
  LD.oppEligible = function (state, id) {
    if (!state || !state.ladder) return true;
    var o = LD.OPPONENTS && LD.OPPONENTS[id]; if (!o) return false;
    if (o.boss || o.base === "hearing") return true;
    var c = LD.fightCtx(state);
    if (o.act !== c.era) return false;
    if (o.rungs && (c.rung < o.rungs[0] || c.rung > o.rungs[1])) return false;
    var ch = LD.rungChair(state); if (ch && (ch.id === id || ch.face === id)) return false;
    return true;
  };
  /* Door assertion, fail closed: a regular face out of era, out of its rung range or in the boss chair is re-picked from the eligible pool. */
  function assertFace(state, fg) {
    if (!fg.opp || fg.boss || fg.elite || LD.oppEligible(state, fg.opp)) return;
    var bad = fg.opp, rng = LD.createRng ? LD.createRng(LD.hashString ? LD.hashString("repick:" + state.turn + ":" + bad) : 7) : null;
    var id = LD.pickOpponent(state, fg.enc, fg.kind, rng ? rng.next || rng : null), O = id && LD.oppById(id);
    fg.ctx.assertFail = bad;
    if (!O || !LD.oppEligible(state, id)) { fg.ctx.noFace = true; return; }
    var E = LD.ENCOUNTERS[fg.enc];
    fg.opp = id; fg.name = O.who; fg.sub = O.role + " \u00b7 " + E.name; fg.pattern = O.pattern.slice(); fg.cb = null;
    fg.venue = O.venue || null; fg.venue = LD.fightVenue(fg); fg.gal = Math.max(-3, Math.min(3, O.gal || 0));
  }
  LD.fightTune = function (state, fg) {
    if (!state || !state.ladder || !fg) return;
    var c = LD.fightCtx(state), T = LD.RUNG_TUNE[c.rung]; fg.ctx = c;
    if (!T) return;
    assertFace(state, fg);
    var tut = isTut(c, fg);
    if (!fg.boss && !fg.elite && !tut) {
      fg.scrut = fg.max = T.scrut[c.band - 1];
      if (c.band === 1) fg.rounds = LD.DOOR.ROUNDS;   /* Q1 on rungs 2-3 is not a tutorial any more */
    }
    if (LD.COMP_ON) {
      var mx = fg.boss ? LD.BOSS_BAR[fg.boss] : T.bar;
      if (mx) fg.comp = { max: mx, cur: mx, tut: tut, last: 0 };
    }
  };
  /* MG-32: a ladder boss from 2008 on hits from its era's base (2008: 7, Now: 10) instead of the Q1-4 act base (4), the
     "scale has changed" step the rung 4-10 sim was tuned with (mg23-sim-core setRung: DOOR.INTENT = era base). Regular fights scale through LD.rungIntent. */
  LD.LADDER_ERA_INTENT = { 2: 7, 3: 10 };
  LD.ladderIntentBase = function (state, fg, base) {
    if (!state || !state.ladder || !fg || !fg.boss) return base;
    var d = LD.rungDef ? LD.rungDef(LD.rungOf ? LD.rungOf(state) : state.ladder.rung) : null, e = d && d.era;
    if (e === 2) { var T = LD.RUNG_TUNE[rungOf(state)]; if (T && T.intent) return T.intent; }   /* 2008: the rung's own round-1 intent (7 / 8 / 9) */
    return e >= 2 && LD.LADDER_ERA_INTENT[e] ? LD.LADDER_ERA_INTENT[e] : base;
  };
  /* MG-28 Ticker trim (approved): on a ladder run, Margin Call and Liquidity Drain base hits x0.75 (rounded); the ramp and the 15% rider stay */
  /* ---------- Rungs 4-6 house signatures and the boss card attacks (MG-33, plan rev 6 §4) ---------- */
  /* Offshore Counsel (is_sig, from rung 4, passive): a cash levy (cashTax) and a bribe-up cost you nothing. */
  LD.ladderCounsel = function (state) { return !!(state && state.ladder && rungOf(state) >= 4); };
  /* Panic Room (vt_sig, from rung 5, passive): the first Lock, Junk or Downgrade each fight is cancelled. */
  LD.ladderPanic = function (state) { return !!(state && state.ladder && rungOf(state) >= 5); };
  LD.ladderSigLines = function (state) {
    var out = [];
    if (LD.ladderCounsel(state)) out.push("Offshore Counsel: cash levies and bribe-ups skip you");
    if (LD.ladderPanic(state)) out.push("Panic Room: the first card attack each fight is cancelled");
    return out;
  };
  /* A room loses a level to a strip. Never below Lv 1 (the goal stands). Keene ("repo") takes a financed room first; Lang ("sitestrip") the
     highest site. A Room card played this round is the strip guard. */
  LD.ladderStrip = function (state, fg, out, kind) {
    var co = company(state); if (!co || !state.ladder) return;
    if (fg.guard === fg.round) { out.riders.push("Your Room card holds the rooms: nothing is stripped."); return; }
    var rooms = rungDef(rungOf(state)).rooms, fin = {};
    ((state.ladder.credit && state.ladder.credit.loans) || []).forEach(function (l) { if ((l.left | 0) > 0 && l.room) fin[l.room] = 1; });
    var cand = rooms.filter(function (k) { return co[k] && (co[k].lv | 0) >= 2; });
    if (kind === "water") cand = co.water && (co.water.lv | 0) >= 2 ? ["water"] : cand;
    if (kind === "power") cand = co.power && (co.power.lv | 0) >= 2 ? ["power"] : [];   /* the Duty Commander: Power only, never below Lv 1 */   /* Ward: Water first; if it is down to Lv 1, the highest other room */
    if (!cand.length) { out.riders.push("Nothing left to strip: every room is at Lv 1."); return; }
    cand.sort(function (a, b) {
      if (kind === "repo" && !!fin[a] !== !!fin[b]) return fin[a] ? -1 : 1;
      return ((co[b].lv | 0) - (co[a].lv | 0)) || (LD.LADDER_ROOM_ORDER.indexOf(a) - LD.LADDER_ROOM_ORDER.indexOf(b));
    });
    var k = cand[0]; co[k].lv -= 1;
    var nm = LD.ladderRoomName(k, rungOf(state));
    out.riders.push((kind === "repo" ? "Repossessed" : kind === "power" ? "Requisitioned" : kind === "water" && rungOf(state) === 10 ? "Non-compliant" : kind === "water" ? "Overtopped" : "Sold off") + ": " + nm + " drops to Lv " + co[k].lv + ".");
    if (state.log) state.log.unshift({ turn: state.turn, text: (kind === "repo" ? "Keene repossesses " : kind === "water" ? "The sea takes " : "Lang strips ") + nm + " to Lv " + co[k].lv + "." });
  };
  /* MG-36: the rider line tells the truth about THIS hand. A Room lock with no unlocked Room card in hand is a no-op, so it is not announced; a Junk
     that already fired this fight (capped at one) is not announced again; a strip names its guard (a Room card played this round) while one is playable. */
  LD.ladderRiderText = function (state, fg, I, rt) {
    if (!rt || !fg || !state || !state.ladder) return rt;
    var hasT = function (t) { return fg.hand.some(function (u) { var d = LD.deckCard(state, u), cd = d && LD.cardDef(d.id); return cd && cd.t === t && !(fg.locked && fg.locked[u]); }); };
    var parts = String(rt).split(" · ").filter(function (x) {
      if (I.lockRoom && /^locks a Room card/i.test(x)) return hasT("Room");
      if (I.junk && /^adds /i.test(x)) return !fg.junked;
      return true;
    });
    if ((I.rider === "repo" || I.rider === "sitestrip" || I.rider === "power" || (I.rider === "water" && I.at)) && fg.guard !== fg.round && hasT("Room")) parts.push("play a Room card to hold the rooms");
    return parts.join(" · ");
  };
  /* Card attacks fire every time the move lands; the Panic Room eats the first one in a fight. Junk: capped at one per fight. */
  LD.ladderCardAttack = function (state, fg, I, hit) {
    hit.riders = hit.riders || [];
    function panic() {
      if (LD.ladderPanic(state) && !fg.panicUsed) { fg.panicUsed = 1; hit.riders.push("Panic Room: that card attack is cancelled."); return true; }
      return false;
    }
    if (I.junk && !fg.junked && LD.fyAddCurse && LD.cardDef(I.junk)) {
      fg.junked = 1;
      if (!panic()) {
        var c = LD.fyAddCurse(state, I.junk, "repossession"), ix = fg.disc.indexOf(c.u);
        if (ix >= 0) fg.disc.splice(ix, 1);
        fg.hand.push(c.u); hit.riders.push(LD.cardDef(I.junk).name + " joins your hand.");
      }
    }
    if (I.lockPrivate) {
      var pv = fg.hand.filter(function (u) { var d = LD.deckCard(state, u), cd = d && LD.cardDef(d.id); return cd && cd.t === "Private" && !(fg.locked && fg.locked[u]); });
      if (pv.length && !panic()) {
        fg.locked = fg.locked || {}; fg.locked[pv[0]] = 1;
        hit.riders.push(LD.cardDef(LD.deckCard(state, pv[0]).id).name + " is locked for this fight (footnote 47).");
      }
    }
    if (I.lockRoom) {
      var rooms = fg.hand.filter(function (u) { var d = LD.deckCard(state, u), cd = d && LD.cardDef(d.id); return cd && cd.t === "Room" && !(fg.locked && fg.locked[u]); });
      if (rooms.length && !panic()) {
        fg.locked = fg.locked || {}; fg.locked[rooms[0]] = 1;
        hit.riders.push(LD.cardDef(LD.deckCard(state, rooms[0]).id).name + " is locked for this fight.");
      }
    }
  };
  LD.LADDER_BOSS_TRIM = { tic_margin: 0.75, tic_drain: 0.75, sr_report: 0.95, sr_expose: 0.95, sr_shares: 0.95, wd_reg: 0.75, wd_over: 0.75, wd_names: 0.75, nd_map: 1.45, nd_heat: 1.0, nd_all: 0.65 };   /* Phase 4: the Duty Commander front-loads the Map (dc3 kit) */   /* MG-34: Sorel hits x0.95, Ward x0.75 (plan rev 6 §3) */
  LD.rungIntent = function (state, fg, round, n, key) {
    if (state && state.ladder && fg && fg.boss && key && LD.LADDER_BOSS_TRIM[key]) { var rp = fg.ramp || 0; return Math.max(1, Math.round((n - rp) * LD.LADDER_BOSS_TRIM[key]) + rp); }
    if (!state || !state.ladder || !fg || fg.boss || fg.elite) return n;
    var c = ctxOf(state, fg), T = c && LD.RUNG_TUNE[c.rung]; if (!T || isTut(c, fg)) return n;
    if (c.band === 1) return Math.max(1, T.intent + ((round | 0) - 1));
    return Math.max(1, Math.round(n * T.intent / LD.RUNG_INTENT_BASE));
  };
  /* Settle: $ per point of Scrutiny left, 0.5 / g(r) on a ladder rung (so a harder rung's bigger Scrutiny costs about the same). */
  LD.settleRate = function (state) {
    var T = state && state.ladder ? LD.RUNG_TUNE[rungOf(state)] : null;
    return T ? 0.5 / T.g : LD.DOOR.SETTLE;
  };
  /* Composure, as the UI reads it: the live hit (the slip's "through") and whether it would knock you out.
     live: at least one card was played this round (the red warning only shows then; at round start it is a quiet hint). */
  LD.fightComposure = function (state) {
    var fg = state && state.fy && state.fy.fight; if (!fg || !fg.comp) return null;
    var it = !fg.done && LD.fightIntent ? LD.fightIntent(state) : null, hit = it ? Math.max(0, it.through | 0) : 0, C = fg.comp;
    var lethal = !fg.done && !C.tut && hit > 0 && hit >= C.cur;
    return { max: C.max, cur: C.cur, hit: hit, lethal: lethal, live: (fg.rp | 0) > 0, warn: lethal && (fg.rp | 0) > 0, tut: !!C.tut, ko: !!(fg.done && fg.done.ko) };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = LD;
})(typeof globalThis !== "undefined" ? globalThis : this);
