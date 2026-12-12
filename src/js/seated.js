/* Last Dividend — house rules seated desk (B: first person at the 1978 desk). Render + framing maths only; ui.js drives it.
   House runs, every exec (Mara has the original 1978 set; the others have person-only repaints of it). Shop runs never call this. */
(function (root) {
  var LD = root.LD || (root.LD = {});
  var BASE = "assets/house/1978/";
  function esc(s) { return LD.escapeHtml ? LD.escapeHtml(s) : String(s == null ? "" : s); }

  /* Layers live in v6 plate space (720x1280): room-clean + mara-ots == turn frame 1. Boxes are [x, y, w, h]. */
  var SEAT = LD.SEAT = {
    W: 720, H: 1280, FP: [100, 40, 720, 1142],
    room: BASE + "sd-room.webp",
    /* the same room painted wider (outpainted from sd-room, lined up by feature match); plate x 0 sits at x0 */
    roomWide: { src: BASE + "sd-room-wide.webp", x0: 640, w: 2000 },
    table: { src: BASE + "sd-table-clean.webp", box: [0, 545, 720, 597] },
    /* sd-table.webp (painted brass pins) is kept in art-src/house-originals, not shipped; the house desk draws glass pins over sd-table-clean.webp */
    hands: { rest: { src: BASE + "sd-hands-rest-mara.webp", box: [100, 770, 614, 372] }, dip: { src: BASE + "sd-hands-dip-mara.webp", box: [100, 879, 620, 263] } },
    mara: { src: BASE + "sd-mara-ots.webp", box: [181, 389, 539, 891] },
    /* map pins on the painted table map. p: 1 = a painted brass pin sits there; 0 = we add one. */
    pins: { na: [257, 645, 1], sam: [294, 702, 1], eu: [380, 634, 1], me: [437, 651, 1], ea: [457, 651, 1], af: [381, 699, 0], sa: [452, 681, 0], oc: [507, 729, 0] },
    /* region hit areas on the painted map (ellipses cx, cy, rx, ry) */
    regions: { na: [252, 650, 40, 28], sam: [296, 716, 22, 34], eu: [378, 640, 24, 18], af: [384, 704, 24, 32], me: [424, 666, 14, 14], sa: [452, 684, 14, 16], ea: [470, 650, 34, 22], oc: [508, 732, 24, 16] },
    /* seated visitor: each opponent's idle sprite scaled so the waist lands under the table rim (scripts/seated_assets.py). [x, y, w, h] */
    opp: {"vale":[176.0,284.0,345.6,643.0],"nightdesk":[209.3,284.0,273.3,644.2],"solis":[190.1,284.0,311.8,646.4],"rao":[196.7,284.0,310.0,643.0],"iris":[207.6,284.0,273.3,646.5],"ward":[196.7,281.7,285.9,647.6],"keene":[209.6,279.1,283.7,467.9],"rex":[187.0,279.1,283.7,467.9],"ashby":[205.3,254.1,283.4,492.9],"benny":[203.4,284.0,293.3,649.1],"brennan":[202.1,284.0,319.7,463.3],"crowe":[213.7,284.0,263.4,460.9],"dana":[191.0,284.0,303.5,671.9],"delacroix":[229.3,284.0,240.4,461.0],"dunn":[222.5,284.0,242.5,461.0],"gil":[220.2,280.5,270.0,648.8],"grace":[195.0,284.0,311.1,645.3],"gray":[228.4,284.0,240.5,462.7],"hale":[197.7,284.0,307.3,460.9],"harrow":[217.8,284.0,242.4,465.7],"honoria":[235.5,284.0,209.3,647.6],"june":[210.1,271.8,272.2,473.1],"mickey":[220.2,281.0,247.6,464.0],"mina":[190.2,284.0,311.4,483.6],"moretti":[214.6,278.1,244.3,467.9],"odell":[217.8,284.0,269.5,462.0],"okafor":[233.6,284.0,225.4,464.6],"pip":[202.5,284.0,297.4,643.0],"pops":[222.6,284.0,330.4,650.1],"rosa":[227.3,265.9,301.7,479.1],"sorel":[185.2,284.0,327.5,461.0],"theo":[203.5,284.0,284.9,651.2],"ticker":[201.5,284.0,279.5,461.0],"varga":[151.9,265.9,409.4,479.3],"loomis":[102.5,284.0,555.1,650.0],"ike":[102.5,284.0,555.1,650.0],"mina-seat":[203.1,282.6,294.4,407.9],"pops-seat":[213.1,282.6,276.7,433.4]},
    table_card: [345, 772],
    bunkerAt: [632, 1000]
  };
  /* Every exec sits at the same 1978 desk. Mara's layers are the originals; the other five have their own set under exec/<id>/
     (their turn plates are Mara's plates with only the person repainted, so the room never moves between execs). */
  var EXEC_OTS = { reid: [180, 390, 540, 890], imani: [161, 301, 559, 979], julian: [170, 389, 550, 891], soren: [177, 386, 543, 894], cassius: [174, 387, 546, 893] };
  var MARA_PHONE_HAND = BASE + "sd-phone-hand-mara.webp";
  SEAT.phoneHand = { src: MARA_PHONE_HAND };   /* the exec's own hand on the handset (pick-up); Mara's is the fallback */
  var MARA_SET = { mara: SEAT.mara, rest: SEAT.hands.rest.src, dip: SEAT.hands.dip.src }, curExec = "mara", plateSrc = null;
  LD.SEAT_EXECS = ["mara"].concat(Object.keys(EXEC_OTS));
  LD.seatUseExec = function (id) {
    if (!EXEC_OTS[id]) id = "mara";
    if (!plateSrc && LD.HOUSE_FRAMES) plateSrc = LD.HOUSE_FRAMES.map(function (f) { return f.src; });
    if (id === curExec && (plateSrc || !LD.HOUSE_FRAMES)) return id;
    curExec = id;
    var d = BASE + "exec/" + id + "/";
    SEAT.mara = id === "mara" ? MARA_SET.mara : { src: d + "sd-ots.webp", box: EXEC_OTS[id] };
    SEAT.hands.rest.src = id === "mara" ? MARA_SET.rest : d + "sd-hands-rest.webp";
    SEAT.hands.dip.src = id === "mara" ? MARA_SET.dip : d + "sd-hands-dip.webp";
    SEAT.phoneHand.src = id === "mara" ? MARA_PHONE_HAND : d + "sd-phone-hand.webp";
    if (LD.HOUSE_FRAMES && plateSrc) LD.HOUSE_FRAMES.forEach(function (f, i) { f.src = id === "mara" ? plateSrc[i] : d + "turn-" + (i + 1) + (i === 0 ? "-clean" : "") + ".webp"; });
    return id;
  };
  /* Era phones (2008 beige office phone, Now face-down smartphone): the desk object, its pick-up sprites and the anchors the pick-up
     stage reads. Pixels are in each sprite's own file. Era 1 keeps the rotary (null here). The exec's own hand on the phone lives at
     assets/house/<2008|now>/exec/<id>/sd-phone-hand.webp (hands cut from the painted sheets, same pipeline as the 1978 ones).
     plate = the phone's centre and pw its box in plate px; hand.tilt is the landing turn that lays the held phone onto the desk object. */
  var PH_ERA = "assets/house/";
  var NOW_HANDS = { mara: [485, 397, 0.3128, 0.5747, -130.2, 338.6], reid: [487, 398, 0.3127, 0.5756, -130.2, 339.3], imani: [485, 397, 0.3121, 0.5746, -130.2, 337.8],
    julian: [493, 391, 0.3048, 0.5866, -133.5, 308.5], soren: [463, 313, 0.2888, 0.4819, -118.9, 341.2], cassius: [449, 347, 0.2804, 0.4868, -114.9, 384.5] };
  /* the era a desk is dressed in: a rung table's ladder era, else the act */
  LD.seatDeskEra = function (state) { return LD.seatRung && LD.seatRung(state) ? rungEra(state.ladder.rung | 0) : LD.eraAct ? LD.eraAct(state) : 1; };
  LD.seatPhoneEra = function (state) {
    var e = LD.seatDeskEra(state), id = state && state.executiveId;
    if (e !== 2 && e !== 3) return null;
    if (id !== "mara" && !EXEC_OTS[id]) id = "mara";
    var k = e === 2 ? "2008" : "now", d = PH_ERA + k + "/", norm = function (a) { while (a > 180) a -= 360; while (a <= -180) a += 360; return a; };
    var src = d + "exec/" + id + "/sd-phone-hand.webp", fb = d + "exec/mara/sd-phone-hand.webp";
    if (e === 2) {
      var hw = 512 * 307.9 / 312;
      return { era: 2, cls: "sd-ph sd-ph-2008", plate: [596, 819], pw: [124, 112], on: d + "phone-on.webp", off: d + "phone-off.webp", nat: [523, 419],
        handset: [171, 166], mouth: [107, 306], socket: [130, 364],
        hand: { src: src, fallback: fb, cord: true, cx: 0.385, cy: 0.465, tipx: 0.668, tipy: 0.992, tilt: norm(114.6 - 22), rot1: -5, wp: hw, land: 1.3, sc1: 1.45, bsc: 0.5, ratio: 512 / 562 } };
    }
    var n = NOW_HANDS[id] || NOW_HANDS.mara;
    return { era: 3, cls: "sd-ph sd-ph-now", plate: [606, 818], pw: [108, 83], on: d + "phone-now.webp", off: null, nat: [476, 366],
      handset: [238, 179], mouth: null, socket: null,
      hand: { src: src, fallback: fb, cord: false, cx: n[2], cy: n[3], tipx: 0, tipy: 0, tilt: norm(-35.6 - n[4]), rot1: -4, wp: n[0] * 492.8 / n[5], land: 1.3, sc1: 1.45, bsc: 0.5, ratio: n[0] / n[1] } };
  };
  LD.seatPhoneHand = function (state) {
    var E = state && LD.seatPhoneEra ? LD.seatPhoneEra(state) : null;
    if (E) return { src: E.hand.src, fallback: E.hand.fallback };
    return { src: SEAT.phoneHand.src, fallback: MARA_PHONE_HAND };
  };
  LD.seatedOn = function (state) {
    var on = !!(state && LD.isHouse && LD.isHouse(state) && LD.SEAT_EXECS.indexOf(state.executiveId) >= 0);
    if (on) LD.seatUseExec(state.executiveId);
    return on;
  };
  /* how many card kinds the fan shows before a +N: phones keep it to a hand you can read */
  LD.seatFanCap = function (W, H) { return W >= H * 1.2 ? 9 : W > 500 ? 10 : 6; };
  LD.seatLandscape = function (W, H) { return W >= H * 1.2; };
  /* First-person framing: the desk view. Portrait keeps both hands and the map near the centre; landscape stands the plate in the
     same 528px-tall column the live turn rig uses, so the pull-back lands on it exactly. */
  LD.seatFrame = function (W, H) {
    var x0 = SEAT.FP[0], y1 = SEAT.FP[3], s, tx, ty;
    if (LD.seatLandscape(W, H)) { s = H / (y1 - 203); tx = W / 2 - ((x0 + 720) / 2) * s; ty = H - y1 * s;
      /* keep a seated visitor's head (plate y ~260) clear of the 100px HUD */
      ty = Math.min(0, Math.max(ty, 124 - 260 * s)); return { s: s, tx: tx, ty: ty, land: true }; }
    s = Math.max(W / (720 - x0), H / (y1 - SEAT.FP[1]));
    tx = W / 2 - 410 * s; tx = Math.min(-x0 * s, Math.max(W - 720 * s, tx)); ty = H - y1 * s;
    /* keep a seated visitor's head (plate y ~260) clear of the HUD: same rule as landscape.
       Short portrait tablets (a browser bar eats height off an 800x1280 tab) bottom-anchor
       the plate and lose the top; slide down into the spare bottom rather than covering the face. */
    var hud = W > 500 ? 100 : 112;
    ty = Math.min(0, Math.max(ty, hud + 24 - 260 * s));
    return { s: s, tx: tx, ty: ty, land: false };
  };
  /* Each visitor's head across their box: [left, right, top] as fractions of the box (measured off the idle art's alpha),
     so the Next-move column can stand clear of hair, hats and headscarves, not just the face. */
  /* chin line per visitor as a fraction of their box height (measured once off the idle art: narrowest row below the head), so props can stay clear of faces */
  SEAT.chin = {"nightdesk":0.116,"vale":0.122,"solis":0.138,"rao":0.138,"iris":0.14,"ward":0.124,"keene":0.133,"rex":0.116,"ashby":0.354,"benny":0.156,"brennan":0.202,"crowe":0.221,"dana":0.15,"delacroix":0.187,"dunn":0.246,"gil":0.146,"grace":0.2,"gray":0.185,"hale":0.238,"harrow":0.209,"honoria":0.182,"june":0.264,"mickey":0.215,"mina":0.167,"moretti":0.187,"odell":0.213,"okafor":0.183,"pip":0.148,"pops":0.205,"rosa":0.319,"sorel":0.219,"theo":0.129,"ticker":0.307,"varga":0.249,"mina-seat":0.232,"pops-seat":0.232};
  SEAT.head = {"nightdesk":[0.391,0.643,0.0],"vale":[0.402,0.608,0.0],"solis":[0.39,0.64,0.0],"rao":[0.352,0.641,0.0],"iris":[0.324,0.718,0.0],"ward":[0.394,0.683,0.004],"keene":[0.385,0.604,0.011],"rex":[0.49,0.66,0.011],"ashby":[0.241,0.773,0.061],"benny":[0.345,0.668,0.0],"brennan":[0.315,0.627,0.0],"crowe":[0.353,0.703,0.0],"dana":[0.364,0.684,0.0],"delacroix":[0.346,0.658,0.0],"dunn":[0.314,0.734,0.0],"gil":[0.323,0.634,0.005],"grace":[0.312,0.684,0.0],"gray":[0.352,0.663,0.0],"hale":[0.321,0.665,0.0],"harrow":[0.33,0.764,0.0],"honoria":[0.285,0.787,0.0],"june":[0.279,0.745,0.026],"mickey":[0.458,0.831,0.007],"mina":[0.291,0.615,0.003],"moretti":[0.414,0.775,0.013],"odell":[0.314,0.675,0.0],"okafor":[0.361,0.68,0.0],"pip":[0.352,0.648,0.0],"pops":[0.322,0.663,0.003],"rosa":[0.348,0.74,0.038],"sorel":[0.317,0.705,0.0],"theo":[0.345,0.716,0.0],"ticker":[0.261,0.798,0.0],"varga":[0.356,0.6,0.038],"mina-seat":[0.291,0.615,0.003],"pops-seat":[0.322,0.663,0.003]};
  /* The fight framing: the desk frame, nudged so a seated visitor's whole head (box top, plate px) stands below the name bar
     (screen y `top`). Bottom-anchored portrait plates lose their top on short tablets (a browser bar eats ~130px of an
     800x1280 tab): slide the plate down into its spare bottom first, then pull the camera back (never narrower than the plate). */
  LD.seatFightFrame = function (W, H, box, top) {
    var f = LD.seatFrame(W, H);
    if (f.land || !box || !(top > 0)) return f;
    var want = top + 10, need = want - (box[1] * f.s + f.ty);
    if (need <= 0) return f;
    var room = 1280 * f.s + f.ty - H;
    if (need <= room) return { s: f.s, tx: f.tx, ty: f.ty + need, land: false };
    var s = Math.max(W / 720, (H - want) / (1280 - box[1]));
    var tx = Math.min(0, Math.max(W - 720 * s, W / 2 - 410 * s));
    var ty = Math.max(H - 1280 * s, want - box[1] * s);
    return { s: s, tx: tx, ty: Math.min(0, ty), land: false };
  };
  /* The live turn rig (ui.js sizeHouseRig) for the same viewport: the end of the pull-back. */
  LD.seatRigFrame = function (W, H) {
    var s, tx, ty;
    if (LD.seatLandscape(W, H)) { s = H / 1090; return { s: s, tx: (W - 720 * s) / 2, ty: -190 * s, land: true }; }
    s = Math.min(W / 658, Math.max(W / 720, H / 1280));
    tx = Math.max(W - 720 * s, Math.min(0, W - 713 * s)); ty = H - 1280 * s;
    return { s: s, tx: tx, ty: ty, land: false };
  };
  LD.seatLerpFrame = function (a, b, t) {
    return { s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * t), tx: a.tx + (b.tx - a.tx) * t, ty: a.ty + (b.ty - a.ty) * t, land: a.land };
  };
  LD.seatToScreen = function (f, x, y) { return [x * f.s + f.tx, y * f.s + f.ty]; };
  /* The column a landscape stage is clipped to (same as the rig's plate width). */
  LD.seatColumn = function (W, H) { var r = LD.seatRigFrame(W, H); return [r.tx, r.tx + 720 * r.s]; };
  /* Pull-back curves (t 0 = desk, 1 = turn frame 1). Mara rises in from below as a near object; the hands drop out. */
  LD.seatPullAt = function (t) {
    var e = t * t * (3 - 2 * t), ma = Math.max(0, Math.min(1, (t - 0.18) / 0.14)); ma = ma * ma * (3 - 2 * ma);
    /* the hands never go see-through: they drop away opaque and are gone (below the frame) by t 0.42 */
    var hu = Math.max(0, Math.min(1, t / 0.42)); hu = hu * hu * (3 - 2 * hu);
    return { e: e, mara: { a: ma, k: 1 + 0.55 * Math.pow(1 - t, 2), dy: 760 * Math.pow(1 - t, 2.2), blur: 5 * Math.pow(1 - t, 2) },
      hands: { a: t < 0.42 ? 1 : 0, dy: 580 * hu, blur: 2.5 * Math.sin(Math.PI * hu) } };
  };
  /* Pin tags: where each tag sits relative to its pin, in screen px at scale 1 (tag centre). */


  /* ---------- Deal props (house desk): the deal lies on the table as a prop; tap to open it, drag it to your hands to sign ----------
     Closed props sit on the near rim (plate px). Each opens into a painted interior (no text in the art); the typed slip on it is
     live game text. Every move is one object tweened; the open is a video slot (CLIPS) with a hard-cut fallback. */
  var PROP_DIR = "assets/house/props/";
  var PSIZE = {"briefcase": [640, 341], "briefcase-oxblood": [640, 341], "briefcase-black": [640, 341], "policy": [542, 640], "deed": [640, 537], "dossier": [614, 640], "dossier-red": [614, 640], "ledger": [633, 640], "cheque": [640, 443], "cheque-blue": [640, 443], "telegram": [640, 467], "stamp": [543, 640], "pen": [364, 279], "briefcase-open": [851, 751], "briefcase-oxblood-open": [851, 751], "briefcase-black-open": [851, 751], "policy-open": [686, 817], "deed-open": [721, 616], "dossier-open": [898, 676], "dossier-red-open": [898, 676], "ledger-open": [878, 742], "cheque-open": [900, 663], "cheque-blue-open": [900, 663], "telegram-open": [754, 633]};
  var PROP_TYPES = {
    briefcase: ["Treasury", "Export", "Procurement", "Operations", "Disaster", "Diversion", "Talent", "Commodities"],
    policy: ["Products", "Services", "ESG"], deed: ["Acquisition", "Land", "Takeover", "Off-books"],
    dossier: ["Lobby", "Government", "Compliance", "Legal", "Communications"], ledger: ["Finance", "IR", "Tax", "Disclosure"],
    cheque: ["Concession", "Philanthropy", "People", "Logistics"]
  };
  /* Era re-skins (stage 4): same deal types, the era's object. Cut from the approved 2008 / Now desk paintings (closed only:
     they lift and the slip slides out on top; painted open interiors can replace "skin" geometry later). */
  var ERA_SKIN = { 2: { deed: "bb-folder", briefcase: "laptop", dossier: "report" }, 3: { deed: "folio", briefcase: "tablet", dossier: "phone-env" } };
  var SKIN_SIZE = { "bb-folder": [426, 376], laptop: [468, 204], report: [348, 372], folio: [396, 432], tablet: [466, 244], "phone-env": [354, 374] };
  var PROP_VAR = { briefcase: ["briefcase", "briefcase-oxblood", "briefcase-black"], dossier: ["dossier", "dossier-red"], cheque: ["cheque", "cheque-blue"] };
  /* rim width in plate px */
  var PROP_W = { briefcase: 200, policy: 128, deed: 168, dossier: 138, ledger: 150, cheque: 176, telegram: 166 };
  var RIM = [[262, 828, -6], [430, 850, 4], [592, 822, 7]];
  /* painted open states (laptop lid up, tablet lit); the folder, report, folio and phone keep the lift + slip slide-out */
  var SKIN_OPEN = { laptop: [772, 808], tablet: [822, 528] };
  Object.keys(SKIN_SIZE).forEach(function (k) { PSIZE[k] = SKIN_SIZE[k]; });
  Object.keys(SKIN_OPEN).forEach(function (k) { PSIZE[k + "-open"] = SKIN_OPEN[k]; });
  /* where the closed prop sits inside its open box ([x, y, w] as fractions of the open box): the clip's first frame */
  var CLOSED_IN = { briefcase: [0.01, 0.41, 0.98], policy: [0.02, 0.02, 0.96], deed: [0.06, 0.06, 0.88], dossier: [0.34, 0.05, 0.64],
    ledger: [0.36, 0.18, 0.62], cheque: [0.12, 0.2, 0.68], telegram: [0.03, 0.12, 0.94], skin: [0, 0, 1],
    "laptop-open": [0.02, 0.53, 0.96], "tablet-open": [0, 0.09, 1] };
  /* the typed slip on each open interior: x, y, w (fractions of the open box), rotate, skewX (deg), how it is held */
  var SLIP = { briefcase: { x: 0.15, y: 0.035, w: 0.68, r: -1.5, sk: -3, hold: "lid" }, dossier: { x: 0.03, y: 0.46, w: 0.46, r: -2, sk: 0, hold: "clip", min: 178 },
    deed: { x: 0.05, y: 0.05, w: 0.6, r: -4, sk: 2, hold: "pin" }, cheque: { x: 0.01, y: 0.56, w: 0.56, r: -3, sk: 0, hold: "pocket", min: 186 },
    policy: { x: 0.15, y: 0.15, w: 0.66, r: 1.2, sk: 0, hold: "rider" }, ledger: { x: 0.1, y: 0.52, w: 0.7, r: -3, sk: 0, hold: "page", wide: true },
    telegram: { x: 0.12, y: 0.27, w: 0.76, r: -1.5, sk: 0, hold: "strips" }, skin: { x: 0.1, y: 0.16, w: 0.8, r: -1.5, sk: 0, hold: "rider", min: 190 },
    "laptop-open": { x: 0.1, y: 0.07, w: 0.8, r: -1, sk: 0, hold: "rider", min: 190 }, "tablet-open": { x: 0.1, y: 0.14, w: 0.8, r: -1, sk: 0, hold: "rider", min: 190 } };
  /* finished reveal clips: set an art name true once assets/house/props/clips/<art>-open.webm is in (see the video-stills README) */
  /* shipped: briefcase (+oxblood, black), dossier (+red), cheque, ledger (green retake; cash kept solid + recoloured to the still). Hard cut by choice: policy (retake: the sheet flies off-frame, a see-through strip at the top), deed (retake: the seal goes dark and the map dissolves in through the paper), telegram (retake: the seal splits into two/three and a faded wax disc ghosts), cheque-blue (pages tint blue mid-clip), stamp (tween) */
  LD.PROP_CLIPS = { stamp: false, briefcase: true, "briefcase-oxblood": true, "briefcase-black": true, dossier: true, "dossier-red": true, cheque: true, ledger: true };
  LD.PROP_CLIP_DIR = PROP_DIR + "clips/";
  LD.SEAT_PROPS = { dir: PROP_DIR, size: PSIZE, w: PROP_W, rim: RIM, closedIn: CLOSED_IN, slip: SLIP };
  LD.propTypeOf = function (d) {
    if (!d) return "dossier";
    if (LD.dealKind(d) === "crisis") return "telegram";
    for (var t in PROP_TYPES) if (PROP_TYPES[t].indexOf(d.kicker) >= 0) return t;
    return "dossier";
  };
  LD.propSrc = function (art) { return art.indexOf("desk/") === 0 ? "assets/house/" + art + ".webp" : PROP_DIR + art + ".webp"; };
  /* the props on the table this quarter, left to right in pin order (repeats of a kind get the next colourway) */
  LD.seatPropsFor = function (state) {
    if (!state || state.phase !== "deal" || state.ended || !state.offered) return [];
    var ids = state.offered.filter(function (id) { return LD.dealById(id); });
    ids.sort(function (a, b) { var pa = SEAT.pins[state.world.pins[a]] || SEAT.pins.eu, pb = SEAT.pins[state.world.pins[b]] || SEAT.pins.eu; return pa[0] - pb[0]; });
    var seen = {}, skin = ERA_SKIN[LD.seatDeskEra(state)] || {}, RS = LD.seatRungDef(state);
    return ids.slice(0, 3).map(function (id, i) {
      var d = LD.dealById(id), t = LD.propTypeOf(d), n = seen[t] = (seen[t] || 0) + 1, v = PROP_VAR[t] || [t], art = skin[t] || v[(n - 1) % v.length];
      if (RS && RS.era > 1) {
        /* a later act's rung table: the ordinary props of the era (its skins), narrower, on that table's own slots */
        var sj = ids.length === 2 ? (i === 0 ? 0 : 2) : ids.length === 1 ? 1 : i, sk = RS.slots[sj], rw2 = PROP_W[t] * RS.ps, nt = PSIZE[art];
        return { id: id, type: t, art: art, open: skin[t] ? (SKIN_OPEN[art] ? art + "-open" : art) : art + "-open", geo: skin[t] ? (SKIN_OPEN[art] ? art + "-open" : "skin") : t, x: sk[0], y: sk[1], rot: sk[2], w: rw2, h: rw2 * nt[1] / nt[0], rung: RS.n, spot: RS.spots[sj] };
      }
      if (RS) {
        /* a rung's own desk: its three props by slot (the deal's kind only sets the slip's wording), on that table's own slots */
        var si = ids.length === 2 ? (i === 0 ? 0 : 2) : ids.length === 1 ? 1 : i, rp = RS.props[si], rn = PSIZE[rp.art], rw = rp.w, sl = RS.slots[si];
        return { id: id, type: t, art: rp.art, open: rp.art + "-open", geo: rp.art + "-open", x: sl[0], y: sl[1], rot: sl[2], w: rw, h: rw * rn[1] / rn[0], rung: RS.n, spot: RS.spots[si] };
      }
      var nat = PSIZE[art], w = PROP_W[t], h = w * nat[1] / nat[0], slot = ids.length === 2 ? RIM[i === 0 ? 0 : 2] : ids.length === 1 ? RIM[1] : RIM[i];
      return { id: id, type: t, art: art, open: skin[t] ? (SKIN_OPEN[art] ? art + "-open" : art) : art + "-open", geo: skin[t] ? (SKIN_OPEN[art] ? art + "-open" : "skin") : t, x: slot[0], y: slot[1], rot: slot[2], w: w, h: h };
    });
  };
  /* Where the open prop stands: the biggest box (aspect r = h/w) in the free band that keeps the chosen deal's pin in sight.
     o: { r, pin: [x, y], top, bottom, left, right, maxW } in screen px. */
  LD.seatPeekBox = function (o) {
    var gap = o.gap || 24, best = null;
    function cand(x0, x1, y0, y1, side) {
      var aw = x1 - x0, ah = y1 - y0; if (aw < 60 || ah < 60) return;
      var w = Math.min(aw, o.maxW, ah / o.r), h = w * o.r;
      if (!best || w > best.w + 0.5) best = { w: w, h: h, x0: x0, x1: x1, y0: y0, y1: y1, side: side };
    }
    var px = o.pin ? o.pin[0] : -1e4, py = o.pin ? o.pin[1] : 1e4;
    cand(o.left, o.right, o.top, Math.min(o.bottom, py - gap), "above");
    if (o.pin) { cand(o.left, px - gap, o.top, o.bottom, "left"); cand(px + gap, o.right, o.top, o.bottom, "right"); }
    if (!best) return null;
    var cx = best.side === "above" ? (o.left + o.right) / 2 : (best.x0 + best.x1) / 2;
    cx = Math.max(best.x0 + best.w / 2, Math.min(best.x1 - best.w / 2, cx));
    var y = best.y0 + Math.max(0, best.y1 - best.y0 - best.h) * 0.25;
    return { x: cx - best.w / 2, y: y, w: best.w, h: best.h, side: best.side };
  };
  function slipRows(rows, cls) {
    return (rows || []).map(function (x) { return '<span class="' + (/good|own/.test(x.c) ? "ps-g" : /bad|cost/.test(x.c) ? "ps-x" : "ps-m") + (cls || "") + '">' + x.t + "</span>"; }).join(" · ");
  }
  /* the typed slip for one deal (live text). Crisis telegrams list every response with its cost. */
  LD.seatSlipHtml = function (state, id, type, key) {
    var o = LD.dealSlip(state, id); if (!o) return "";
    var g = SLIP[key || type] || SLIP.dossier;
    var h = '<div class="pk-slip t-' + type + " h-" + g.hold + (g.wide ? " is-wide" : "") + (o.choices ? " is-crisis" : "") + '" data-deal="' + esc(id) + '">';
    h += '<div class="ps-k">' + esc(o.kicker) + (o.region ? " · " + esc(o.region) : "") + "</div>";
    h += '<div class="ps-t">' + esc(o.title) + "</div>";
    var enc = o.enc ? '<div class="ps-r ps-enc"><i>Knocking</i><span><span class="ps-ic" aria-hidden="true">' + o.enc.art + "</span>" + esc(o.enc.name) + "</span></div>" : "";
    if (o.choices) {
      h += enc + '<div class="ps-chs">';
      o.choices.forEach(function (c, i) {
        var dis = c.blocked || c.poor;
        h += '<button type="button" class="dz-choice ps-ch" data-deal="' + esc(id) + '" data-choice="' + esc(c.id) + '"' + (dis ? " disabled" : "") + ">" +
          '<b><em>' + (i + 1) + ".</em> " + esc(c.label) + (c.blocked ? " · " + esc(c.blocked) : c.poor ? " · need " + c.poor : "") + "</b>" +
          '<span class="ps-cr">' + (c.rebate ? '<span class="ps-g">Rebate +' + c.rebate + "</span> · " : "") + (slipRows(c.now) || "Free") +
          (c.later.length ? " · <i>" + esc(c.when || "Later") + "</i> " + slipRows(c.later) : "") + (c.map.length ? " · " + slipRows(c.map) : "") + "</span></button>";
      });
      h += "</div>";
      h += '<div class="ps-more"><p class="ps-fine">Ignore it and it spreads to a neighbouring region at quarter close.</p></div>';
    } else {
      var now = o.now || [], money0 = now.length && /\$/.test(now[0].t) ? now[0] : null, rest = money0 ? now.slice(1) : now;
      h += '<div class="ps-r ps-pay"><i>Pays now</i><span><b class="' + (money0 && /^−|^-/.test(money0.t) ? "ps-x" : "") + '">' + esc(money0 ? money0.t : o.tag) + "</b>" + (rest.length ? " " + slipRows(rest) : "") + "</span></div>";
      h += enc;
      if (o.later.length) h += '<div class="ps-r"><i>Later ' + esc(o.when) + "</i><span>" + slipRows(o.later) + "</span></div>";
      h += '<div class="ps-more">' + (o.map.length ? '<div class="ps-r"><i>Map</i><span>' + slipRows(o.map) + "</span></div>" : "") +
        (o.enc ? '<p class="ps-fine">Win the meeting: ' + esc(o.enc.win) + "</p>" : "") + '<p class="ps-fine">Fine print: ' + esc(o.fine) + "</p></div>";
      h += '<button type="button" class="ps-sign" id="btn-sign" data-deal="' + esc(id) + '"' + (o.poor ? " disabled" : "") + "><i>" + (o.poor ? "Need " + o.poor : "Sign") + '</i><span class="ps-line"><svg viewBox="0 0 120 22" preserveAspectRatio="none" aria-hidden="true"><path d="M3,16 c8,-14 12,-4 9,4 s9,-16 16,-9 s3,12 11,-2 s9,-8 12,2 s7,3 14,-6 s5,8 12,1 s9,-5 20,-3 s10,2 16,-1" pathLength="100"/></svg></span></button>';
    }
    h += '<span class="ps-ink" aria-hidden="true">Approved</span>';
    return h + "</div>";
  };
  /* ---------- MG-1 HUD (locked): cream stepped bar, cash, vials, network jewels, quarter ---------- */
  var ICON = {
    unrest: '<path d="M5 15v-4a2 2 0 0 1 4 0v4M11 15v-5a2 2 0 0 1 4 0v5M17 15v-4a2 2 0 0 1 4 0v4" /><circle cx="7" cy="6.5" r="1.7"/><circle cx="13" cy="5" r="1.7"/><circle cx="19" cy="6.5" r="1.7"/>',
    collapse: '<path d="M4 18h18M7 18V9l4-3v12M13 18V4l5 4v10" />',
    scrutiny: '<circle cx="11" cy="10" r="5.5"/><path d="M15 14l5 5"/>',
    air: '<path d="M4 9h11a3 3 0 1 0-3-3M4 13h15a3 3 0 1 1-3 3M4 17h7"/>',
    water: '<path d="M12 3c3 5 6 8 6 11a6 6 0 0 1-12 0c0-3 3-6 6-11z"/>',
    power: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    food: '<path d="M12 21V9M12 9c0-4 3-6 6-6 0 4-3 6-6 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5z"/>'
  };
  function ico(k, cls) { return '<svg class="' + (cls || "sd-ic") + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + "</svg>"; }
  function sunburst() {
    var h = '<svg class="sd-sun" viewBox="0 0 24 24" aria-hidden="true">';
    for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; h += '<line x1="' + (12 + Math.cos(a) * 3.6).toFixed(2) + '" y1="' + (12 + Math.sin(a) * 3.6).toFixed(2) + '" x2="' + (12 + Math.cos(a) * 9.5).toFixed(2) + '" y2="' + (12 + Math.sin(a) * 9.5).toFixed(2) + '"/>'; }
    return h + '<circle cx="12" cy="12" r="2.8"/></svg>';
  }
  function vial(k, label, v, frac, tip) {
    return '<span class="sd-meter m-' + k + '" data-tip="' + esc(tip) + '" tabindex="0"><span class="sd-vial" style="--f:' + Math.max(0.06, Math.min(1, frac)).toFixed(3) + '"><i></i>' + ico(k) + "</span>" +
      '<span class="sd-mv"><b>' + v + "</b><small>" + label + "</small></span></span>";
  }
  var CRACK = '<svg class="sd-crack" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 1l-2 6 3 3-4 5 2 3-3 5M11 7l-4 1M14 10l4-1M10 15l-4 2"/></svg>';
  var NET_NAME = { air: "Air", water: "Water", power: "Power", food: "Food" };
  LD.seatHud = function (state, o) {
    o = o || {};
    var fg = o.fight || null, era = LD.eraOf ? LD.eraOf(state) : 1, year = LD.ERAS && LD.ERAS[era] ? LD.ERAS[era].year : "";
    var fq = state.fy && state.fy.rules ? state.fy.rules.finalQ : 12;
    var h = '<header class="sd-hud' + (fg ? " is-fight" : "") + '" aria-label="Run meters">';
    h += '<button type="button" class="sd-menu"' + (o.menu === false ? "" : ' id="btn-menu"') + ' aria-label="Menu">' + sunburst() + "</button>";
    h += '<span class="sd-cash" data-tip="Cash on hand." tabindex="0"><small>Cash</small><b>' + (LD.formatMoney ? LD.formatMoney(state.cash) : "$" + state.cash + "M") + "</b></span>";
    h += '<span class="sd-meters">' + vial("unrest", "Unrest", state.unrest | 0, (state.unrest | 0) / 100, "Unrest " + (state.unrest | 0) + "/100. At 100 the street comes in.") +
      vial("collapse", "Collapse", state.collapse | 0, (state.collapse | 0) / 100, "Collapse " + (state.collapse | 0) + "/100. The world's clock.");
    if (fg) { var sc = Math.max(0, fg.scrut); h += vial("scrutiny", "Scrutiny", '<i id="df-scrut-n">' + sc + "</i>", fg.max ? sc / fg.max : 0, "Scrutiny " + sc + "/" + fg.max + ". Bring it to 0 to win."); }
    h += "</span>";
    h += '<span class="sd-nets">';
    ["air", "water", "power", "food"].forEach(function (id) {
      var lvl = LD.gridLevel ? LD.gridLevel(state, id) : 0, lab = LD.gridLabel ? LD.gridLabel(lvl) : "";
      var crack = !fg && lvl >= 1 && LD.eraAct && LD.eraAct(state) === 3;
      h += '<button type="button" class="sd-net g' + lvl + (crack ? " is-crack" : "") + '"' + (o.nets === false ? " disabled" : ' data-net="' + id + '"') + ' aria-label="Public ' + NET_NAME[id] + ": " + esc(lab) + '">' + ico(id) + (crack ? CRACK : "") + "</button>";
    });
    h += "</span>";
    h += '<span class="sd-q" aria-label="Quarter ' + state.turn + " of " + fq + '"><b>Q' + state.turn + "<i>/" + fq + "</i></b><small>" + esc(year) + "</small></span>";
    return h + "</header>";
  };

  /* ---------- the stage: the room plate and its layers inside a 720x1280 rig ---------- */
  function img(cls, L, extra) {
    var b = L.box;
    return '<img class="' + cls + '" src="' + L.src + '" alt="" draggable="false" style="left:' + b[0] + "px;top:" + b[1] + "px;width:" + b[2] + "px;height:" + b[3] + 'px"' + (extra || "") + ">";
  }
  function oppHtml(art, base, poses, cls) {
    /* a few standing cut-outs read badly behind the table; those have seated repaints (opp-<art>-seat-*), used here only */
    if (SEAT.opp[art + "-seat"]) art = art + "-seat";
    var p = SEAT.opp[art] || SEAT.opp.pip;
    var h = '<div class="sd-opp ' + (cls || "") + '" id="sc-opp" data-art="' + esc(art) + '" data-base="' + base + '" data-pose="' + base + '" style="left:' + p[0] + "px;top:" + p[1] + "px;width:" + p[2] + "px;height:" + p[3] + 'px" aria-hidden="true">';
    poses.forEach(function (q) { h += '<img class="p-' + q + '" src="assets/fight/opp-' + art + "-" + q + '.webp" alt="" draggable="false">'; });
    return h + "</div>";
  }
  LD.seatOppHtml = oppHtml;
  /* o: { opp: html, hands: "rest"|"dip", card: html, mara: bool } */
  /* Era desks (stage 4): per-era layer sets for the seated desk only (fights keep the 1978 room). null = not painted yet,
     so the 1978 set stands in. Shape: { room: src, roomWide: { src, x0, w }, table: { src, box } | null, hands: { rest: { src, box }, dip: { src, box } } } */
  var DESK = "assets/house/desk/";
  function eraSet(k, win, rest, dip) {
    return { room: DESK + k + "-room-map.webp", roomWide: { src: DESK + k + "-wide-map.webp", x0: 640, w: 2000 }, table: null, win: win,
      hands: { rest: { src: DESK + k + "-hands-rest.webp", box: [85, rest, 650, 366] }, dip: { src: DESK + k + "-hands-dip.webp", box: [85, dip, 650, 366] } } };
  }
  /* 2008: steel table, front edge ~y996; Now: stone table, ~y1004 (1978: ~880). Hands keep the 1978 Mara hands' size and sit the
     same distance from each era's table edge (rest fingertips ~106px onto the top, dip knuckles just below the edge). */
  LD.SEAT_ERA = { 2: eraSet("2008", [556, 0, 164, 482], 879, 958), 3: eraSet("now", [506, 0, 214, 470], 884, 961) };
  /* Mara's Now window (2026-12-01): the island through her glass, the same three stages as Imani's (stage 1 is the room plate itself;
     2 and 3 are window-only layers on the glass, their skyline squeezed to stage 1's size and spot so the far city never grows).
     The ball bobs on her sea; the dolphin hops through the fire's reflection. Mara-only: the shared Now set is hers alone. */
  LD.SEAT_ERA[3].island = { win: [506, 0, 214, 470], plates: { 2: DESK + "mara/now-island-2.webp", 3: DESK + "mara/now-island-3.webp" },
    ball: { src: DESK + "imani/now-ball.webp", box: [606, 366, 18, 18] }, reflect: [596, 382, 40, 34] };
  LD.SEAT_ERA[3].roomWide.stages = { 2: DESK + "mara/now-wide-map-2.webp", 3: DESK + "mara/now-wide-map-3.webp" };
  /* Per-exec desks: an exec with his own painted rooms gets a set for every era, keyed here (the next execs just add a row).
     Each row: era -> { room, wide, win, hands: [x, restTop, dipTop, w, h], ots: { src, box } }; a missing exec or era falls back
     to the shared sets above (Mara's 2008/Now; the 1978 desk without a set). Fights never read this: they keep the 1978 room. */
  function execSet(id, k, win, hb, ots, fit, door, island) {
    var d = DESK + id + "/";
    return { room: d + k + "-room-map.webp", roomWide: { src: d + k + "-wide-map.webp", x0: 640, w: 2000 }, table: null, win: win, ots: ots || null, fit: fit || null, door: door || null, island: island || null,
      hands: { rest: { src: d + k + "-hands-rest.webp", box: [hb[0], hb[1], hb[3], hb[4]] }, dip: { src: d + k + "-hands-dip.webp", box: [hb[0], hb[2], hb[3], hb[4]] } } };
  }
  /* Reid Holtz (2026-11-29): table front edge 1978 ~y880, 2008 ~y974, Now ~y978; hands sit off it the way the era hands do.
     ots: Reid cut out of his own turn start plate (frame 1), placed in desk px; fit: [s, tx, ty] desk px = s * turn px + t (his desk
     plates were fitted to the shared map oval, ~0.93x his turn plates), so the pull-back lands exactly on the turn's first frame. */
  /* Imani's Now window (2026-12-01): her island seen through the glass. Stage 1 is the room plate itself (calm sea, the volleyball
     cut out so it can bob); stages 2 (thin smoke from the distant city) and 3 (the city burning) are window-only layers registered
     onto it and masked to the glass, the grow tower in front kept. ball: plate box; reflect: the fire reflection the dolphin
     hops through, [x0, waterline y, run, size] in plate px. */
  var IMANI_ISLAND = { win: [485, 0, 235, 454], plates: { 2: DESK + "imani/now-island-2.webp", 3: DESK + "imani/now-island-3.webp" },
    ball: { src: DESK + "imani/now-ball.webp", box: [623, 376, 18, 18] }, reflect: [601, 360, 40, 34], cue: [600, 150] };
  /* Imani's own turn plates (2026-12-01): painted from a camera ~1.155x further back than her desk rooms, so fit maps them onto the desk by
     the map oval; tplate = that era's start plate (the pull-back fades to it); the Now wide carries the island stages past the plate. */
  function imaniSet(era, S, k) {
    S.tplate = ERA_ART_DESK + "imani/" + k + "-start.webp";
    if (era === 3) { S.roomWide.stages = { 2: DESK + "imani/now-wide-map-2.webp", 3: DESK + "imani/now-wide-map-3.webp" }; S.tplateStages = { 2: ERA_ART_DESK + "imani/now-start-2.webp", 3: ERA_ART_DESK + "imani/now-start-3.webp" }; }
    return S;
  }
  var ERA_ART_DESK = "assets/house/era/";
  /* Reid's Now window (2026-12-01): his island the same way (the glass filled edge to edge, the swimmer cleaned out of stage 1,
     the stage 3 city moved back onto stage 1's spot); his wide carries the stages past the plate. */
  var REID_ISLAND = { win: [470, 0, 250, 470], plates: { 2: DESK + "reid/now-island-2.webp", 3: DESK + "reid/now-island-3.webp" },
    ball: { src: DESK + "imani/now-ball.webp", box: [606, 362, 18, 18] }, reflect: [600, 384, 40, 34] };
  /* Julian, Soren and Cassius (2026-12-01): their own Now island rooms (navy-and-brass port room, white-and-ice room, black-and-gold
     vault room), fitted to the map oval like the others (one uniform scale, the oval's width onto the game's, the painted continents
     warped onto the pins). Island stages on their own glass the same way (2/3 registered to 1, the far city pulled onto stage 1's box).
     Until their own turn plates and hands are painted the 1978 stand-ins stay: the shared hands (placed off this table's front edge
     the way they sit on the 1978 desk). Their own Now turn plates (2026-12-01, painted from another camera): ots = him and his chair cut
     out of the turn's start plate, fit = [s, tx, ty] from the map ovals, tplate = that start plate with the island stage in its window.
     1978 / 2008: ownEra below. */
  function ownNow(id, win, edge, ball, reflect, ots, fit) {
    var e = BASE + "exec/" + id + "/", S = execSet(id, "now", win, [100, edge - 110, edge - 1, 614, 372], { src: DESK + id + "/now-ots.webp", box: ots }, fit, null,
      { win: win, plates: { 2: DESK + id + "/now-island-2.webp", 3: DESK + id + "/now-island-3.webp" }, ball: { src: DESK + "imani/now-ball.webp", box: ball }, reflect: reflect });
    S.hands = { rest: { src: e + "sd-hands-rest.webp", box: [100, edge - 110, 614, 372] }, dip: { src: e + "sd-hands-dip.webp", box: [100, edge - 1, 620, 263] } };
    S.roomWide.stages = { 2: DESK + id + "/now-wide-map-2.webp", 3: DESK + id + "/now-wide-map-3.webp" };
    S.tplate = ERA_ART_DESK + id + "/now-start.webp"; S.tplateStages = { 2: ERA_ART_DESK + id + "/now-start-2.webp", 3: ERA_ART_DESK + id + "/now-start-3.webp" };
    return S;
  }
  /* Julian, Soren and Cassius 1978 / 2008 (2026-12-01): their own painted rooms and turn plates, built the way Reid's and Imani's are:
     the room fitted to the map oval (one uniform scale, the painted continents warped onto the pins), win / door = the window and
     the door glass the knock shows through (1978: the panelled door's glass; 2008: the glass partition at left), the shared hands
     set off this table's front edge (edge = plate y), ots = him and his chair cut out of that era's start plate (painted from the
     room's own camera), fit = [s, tx, ty] desk = s * turn + t, tplate = the start plate the pull-back fades to. */
  function ownEra(id, k, win, edge, ots, fit, door) {
    /* own painted hands per era (2026-12-03), boxed like Reid's and Imani's: 1978 670x377 (rest edge-115, dip edge-17), 2008 650x366 (edge-117, edge-36) */
    var hb = k === "1978" ? [75, edge - 115, edge - 17, 670, 377] : [85, edge - 117, edge - 36, 650, 366];
    var S = execSet(id, k, win, hb, { src: DESK + id + "/" + k + "-ots.webp", box: ots }, fit, door);
    S.tplate = ERA_ART_DESK + id + "/" + k + "-start.webp";
    return S;
  }
  function reidNow(S) { S.roomWide.stages = { 2: DESK + "reid/now-wide-map-2.webp", 3: DESK + "reid/now-wide-map-3.webp" }; return S; }
  LD.SEAT_EXEC_ERA = {
    reid: {
      1: execSet("reid", "1978", [520, 0, 200, 486], [75, 765, 863, 670, 377], { src: DESK + "reid/1978-ots.webp", box: [254, 326, 439, 863] }, [0.9308, 20.758, -3.372]),
      2: execSet("reid", "2008", [522, 0, 198, 490], [85, 857, 938, 650, 366], { src: DESK + "reid/2008-ots.webp", box: [277, 380, 420, 804] }, [0.9319, 25.113, 28.845]),
      3: reidNow(execSet("reid", "now", [470, 0, 250, 470], [85, 858, 941, 650, 366], { src: DESK + "reid/now-ots.webp", box: [296, 376, 403, 785] }, [0.9347, 23.730, 17.343], null, REID_ISLAND))
    },
    /* Imani Okoye (2026-11-30): her own painted rooms, fitted to the map oval the same way (1978 x1.005, 2008 x0.969, Now x0.834 with
       the edges stretched out). Table front edge 1978 ~y888, 2008 ~y925, Now ~y920. Hands: her camel-suit hands per era (2026-12-01),
       keyed and boxed like Reid's, rest / dip set off her table edge the way his are. ots: her figure cut out of each era's own turn start plate (2026-12-01), placed by fit
       (desk = s * turn + t, from the map ovals), so the pull-back lands on her turn's first frame. door: the door glass rect (plate px) the knocking visitor shows through. */
    imani: {
      1: imaniSet(1, execSet("imani", "1978", [534, 0, 186, 453], [75, 773, 871, 670, 377], { src: DESK + "imani/1978-ots.webp", box: [253, 276, 467, 1004] }, [1.158, -2.2, -179.0], [315, 46, 94, 294]), "1978"),
      2: imaniSet(2, execSet("imani", "2008", [504, 0, 216, 443], [85, 808, 889, 650, 366], { src: DESK + "imani/2008-ots.webp", box: [152, 282, 568, 942] }, [1.157, -17.4, -259.7], [235, 28, 153, 360]), "2008"),
      3: imaniSet(3, execSet("imani", "now", [485, 0, 235, 454], [85, 800, 883, 650, 366], { src: DESK + "imani/now-ots.webp", box: [199, 326, 521, 954] }, [1.146, 15.0, -146.1], null, IMANI_ISLAND), "now")
    },
    julian: { 1: ownEra("julian", "1978", [532, 0, 188, 464], 893, [209, 366, 503, 824], [0.976, 6.878, -61.661], [318, 77, 91, 223]),
      2: ownEra("julian", "2008", [522, 0, 198, 478], 1000, [180, 402, 527, 828], [0.956, 15.571, 3.262], [40, 60, 150, 380]),
      3: ownNow("julian", [493, 0, 227, 466], 930, [606, 330, 18, 18], [595, 328, 40, 34], [267, 334, 453, 886], [1.062, -2.2, -142.4]) },
    soren: { 1: ownEra("soren", "1978", [532, 0, 188, 450], 889, [90, 315, 621, 873], [0.975, 6.608, -62.979], [318, 80, 96, 229]),
      2: ownEra("soren", "2008", [522, 0, 198, 455], 995, [148, 388, 557, 824], [0.957, 15.476, -14.554], [44, 60, 150, 380]),
      3: ownNow("soren", [481, 0, 239, 453], 945, [606, 290, 18, 18], [605, 299, 40, 34], [0, 360, 488, 888], [1.207, -113.6, -299.7]) },
    cassius: { 1: ownEra("cassius", "1978", [555, 0, 165, 450], 885, [120, 369, 600, 871], [1.038, 5.952, -91.873], [325, 71, 96, 232]),
      2: ownEra("cassius", "2008", [533, 0, 187, 490], 960, [200, 401, 503, 763], [0.943, 21.67, -14.11], [30, 345, 165, 200]),
      3: ownNow("cassius", [488, 0, 232, 423], 940, [606, 310, 18, 18], [600, 316, 40, 34], [0, 368, 570, 813], [1.034, -55.3, -145.0]) }
  };
  /* Whoever is knocking, seen through the set's door glass: a soft dark head and shoulders, clipped to the glass, darker as the
     door level climbs (tap tap .25, KNOCK KNOCK .55, BANG BANG .9; nobody at level 0). Only sets with a painted door rect. */
  LD.SEAT_DOOR_OP = [0, 0.25, 0.55, 0.9];
  LD.seatDoorHtml = function (state) {
    var S = LD.seatEraSet(state), d = S && S.door;
    if (!d || LD.seatIslandEra(state)) return "";
    var lv = LD.doorLevel ? LD.doorLevel(state) : 0;
    return '<div class="sd-door lv-' + lv + '" style="left:' + d[0] + "px;top:" + d[1] + "px;width:" + d[2] + "px;height:" + d[3] + "px;--op:" + LD.SEAT_DOOR_OP[lv] + '" aria-hidden="true">' +
      '<svg class="sd-door-who" viewBox="0 0 100 160" preserveAspectRatio="xMidYMax meet"><path d="M50 18c-11 0-19 9-19 21 0 9 4 16 10 20-3 3-5 4-9 5-14 4-25 10-29 24v72h94V88c-4-14-15-20-29-24-4-1-6-2-9-5 6-4 10-11 10-20 0-12-8-21-19-21z"/></svg></div>';
  };
  /* ---------- Now: the private island (2026-12-01, every exec) ----------
     Nobody comes to the door on the island. The threat shows through the window instead and climbs with the same door level the
     knock used: 0-1 calm sea (a volleyball bobbing), 2 thin smoke from the far mainland city, 3 the city burning, its fire on the
     water and a dolphin hopping through that reflection. A set with painted island stages (`island.plates`) crossfades them;
     any other Now room gets the same stages as soft overlays on its own window rect (smoke columns, fire glow on the horizon)
     until its island view is painted. No boats, no figures. */
  LD.seatIslandEra = function (state) { return (LD.eraAct ? LD.eraAct(state) : 1) === 3; };
  LD.seatIslandStage = function (state) { var lv = LD.doorLevel ? LD.doorLevel(state) : 0; return lv >= 3 ? 3 : lv >= 2 ? 2 : 1; };
  LD.seatIslandWin = function (state) {
    var S = LD.seatEraSet(state), I = S && S.island;
    return (I && I.win) || (S && S.win) || LD.FELT.win;
  };
  LD.SEAT_ISL_SHOWN = 0;
  var DOLPHIN = '<svg class="sd-isl-dol" viewBox="0 0 120 50" aria-hidden="true"><defs><linearGradient id="sdDolRim" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" style="stop-color:#f08a45"/><stop offset=".2" style="stop-color:#6a3a30"/><stop offset=".55" style="stop-color:#2b2128"/><stop offset="1" style="stop-color:#1d171c"/></linearGradient></defs>' +
    '<path fill="url(#sdDolRim)" d="M118 27C114 25 110 24 106 24C104 18 98 14 88 13C76 12 66 13 58 15C56 10 52 5 45 2C47 7 48 12 46 17C36 20 26 24 18 28C14 30 10 30 8 29C5 24 2 21 0 20C2 26 4 30 7 33C3 37 1 41 0 44C5 42 9 38 12 35C22 36 34 35 46 34C50 38 52 42 50 46C56 43 60 38 62 34C76 33 92 32 102 30C108 29 114 29 118 27Z"/></svg>';
  LD.seatIslandHtml = function (state) {
    if (!LD.seatIslandEra(state)) { LD.SEAT_ISL_SHOWN = 0; return ""; }
    var S = LD.seatEraSet(state), I = (S && S.island) || null, w = LD.seatIslandWin(state), st = LD.seatIslandStage(state);
    if (S && S.nowin) return "";
    var from = LD.SEAT_ISL_SHOWN || st, h = '<div class="sd-isl st-' + from + (I && I.plates ? " has-art" : " is-generic") + '" data-st="' + st + '" style="left:' + w[0] + "px;top:" + w[1] + "px;width:" + w[2] + "px;height:" + w[3] + 'px" aria-hidden="true">';
    function rel(b) { return "left:" + (b[0] - w[0]) + "px;top:" + (b[1] - w[1]) + "px;width:" + b[2] + "px;height:" + b[3] + "px"; }
    if (I && I.plates) {
      [2, 3].forEach(function (k) { if (I.plates[k]) h += '<img class="sd-isl-p sd-isl-p' + k + '" src="' + I.plates[k] + '" alt="" draggable="false" style="left:0;top:0;width:' + w[2] + "px;height:" + w[3] + 'px">'; });
      if (I.ball) h += '<img class="sd-isl-ball" src="' + I.ball.src + '" alt="" draggable="false" style="' + rel(I.ball.box) + '">';
    } else {
      /* no island painted yet: smoke columns rising off the horizon and the fire glow, drawn over the room's own glass */
      h += '<i class="sd-isl-glow"></i><i class="sd-isl-smoke"><b class="s1"></b><b class="s2"></b><b class="s3"></b></i>';
    }
    var R = I && I.reflect;
    if (R) {
      /* the hop: a fixed silhouette carried along a smooth arc (x, y and a tangent-following tilt), clipped at the waterline so
         it rises out of the water and dives back in; a ring spreads where it leaves and where it re-enters */
      var dw = R[3], x0 = R[0] - w[0], wl = R[1] - w[1];
      h += '<div class="sd-isl-hop" style="left:' + (x0 - dw) + "px;top:" + (wl - R[3] * 2.2) + "px;width:" + (R[2] + dw * 2) + "px;height:" + (R[3] * 2.2) + "px;--run:" + R[2] + "px;--dw:" + dw + "px;--rise:" + (R[3] * 1.4).toFixed(1) + 'px">' +
        '<div class="sd-isl-dx"><div class="sd-isl-dy">' + DOLPHIN.replace('class="sd-isl-dol"', 'class="sd-isl-dol" style="width:' + dw + "px;height:" + (dw * 50 / 120).toFixed(1) + 'px"') + "</div></div></div>" +
        '<i class="sd-isl-ring a" style="left:' + (x0 - 9) + "px;top:" + (wl - 3) + 'px"></i><i class="sd-isl-ring b" style="left:' + (x0 + R[2] - 9) + "px;top:" + (wl - 3) + 'px"></i>';
    }
    return h + "</div>";
  };
  /* after a desk render: let the window settle from the stage it last showed to the current one (a slow crossfade) */
  LD.seatIslandSync = function (root) {
    var n = root && root.querySelector(".sd-isl"); if (!n) return;
    var st = +n.getAttribute("data-st");
    if (+LD.SEAT_ISL_SHOWN === st) return;
    requestAnimationFrame(function () { requestAnimationFrame(function () { n.classList.remove("st-1", "st-2", "st-3"); n.classList.add("st-" + st); LD.SEAT_ISL_SHOWN = st; }); });
  };
  /* the turn rig frame b re-expressed for a desk plate at desk = s * turn + t */
  LD.seatFitFrame = function (b, f) { return { s: b.s / f[0], tx: b.tx - b.s * f[1] / f[0], ty: b.ty - b.s * f[2] / f[0], land: b.land }; };

  /* ---------- 1978 rung desks (2026-12-06, approved "Like it"): ladder rungs 1-3 sit at their own room, not the late-run office ----------
     Rung 1 the bedsit table, 2 the shared flat's kitchen table, 3 the small firm's desk: each its own plate (720x1280, the table edge
     lifted to the 1978 desk's ~y880 so the hands sit as they always did), its own wide for landscape (2000x1280, registered to the plate by
     feature match, x0 640), three painted props (closed + open, cut out) and, for Mara, hands in the rung's clothes (1 worn cardigan,
     2 work shirt, 3 her suit: the existing 1978 layers). Other execs keep their own hands. 2026-12-08 ("Make for entire game"): each table
     carries its own local map, painted into the plate (1 a torn street map with four biro circles, 2 a city atlas with red-pen rings,
     3 a county road map with three coloured pins joined by string). The deal pins sit on those painted marks (RUNG_DEF spots, plate px,
     one per prop slot: the prop in slot i hangs its thread and glow from spot i), visible and tappable like the world-map pins.
     No region taps (the map is the whole local patch, not a world), no reflections (paper on a matte table). The 1978 rotary sits at
     plate (630,668) on every table; on the flat's atlas it would cover a red ring, so rung 2 sets `phone` to stand it at the back of the table. */
  var RUNG_DIR = DESK + "1978-rungs/", RK = "desk/1978-rungs/";
  var RUNG_SIZES = {"r1-wage-packet": [380, 363], "r1-wage-packet-open": [760, 751], "r1-numbers-notebook": [380, 412], "r1-numbers-notebook-open": [760, 553], "r1-rent-book": [380, 388], "r1-rent-book-open": [760, 557], "r2-cash-tin": [380, 299], "r2-cash-tin-open": [760, 836], "r2-dockets-clipboard": [380, 515], "r2-dockets-clipboard-open": [760, 823], "r2-envelope-stamp": [380, 300], "r2-envelope-stamp-open": [760, 674], "r3-attache-brown": [380, 208], "r3-attache-brown-open": [760, 782], "r3-cash-envelope": [380, 289], "r3-cash-envelope-open": [760, 492], "r3-manila-folder": [380, 507], "r3-manila-folder-open": [760, 452]};
  Object.keys(RUNG_SIZES).forEach(function (k) { PSIZE[RK + k] = RUNG_SIZES[k]; });
  /* [art, closed width in plate px, closedIn of the open box [x, y, w], slip on the open art [x, y, w, rot]] */
  var RUNG_DEF = {
    1: { key: "r1", win: [556, 0, 164, 345], hands: "t1", slots: [[262, 800, -5], [420, 806, 3], [616, 818, 6]], spots: [[184, 583], [449, 578], [561, 804]],
      props: [["r1-wage-packet", 152, [0.05, 0.07, 0.9], [0.1, 0.34, 0.78, -2]], ["r1-numbers-notebook", 140, [0.41, 0.03, 0.55], [0.38, 0.1, 0.58, -2]], ["r1-rent-book", 104, [0.46, 0.11, 0.5], [0.3, 0.16, 0.66, 1]]] },
    2: { key: "r2", win: [519, 0, 190, 314], hands: "t2", slots: [[262, 800, -5], [430, 796, 3], [592, 812, 6]], spots: [[265, 660], [238, 567], [542, 660]], phone: [548, 548],
      props: [["r2-cash-tin", 168, [0.08, 0.36, 0.9], [0.1, 0.4, 0.8, -2]], ["r2-dockets-clipboard", 128, [0.11, 0, 0.75], [0.1, 0.2, 0.76, -1]], ["r2-envelope-stamp", 172, [0.02, 0.15, 0.9], [0.1, 0.3, 0.76, -3]]] },
    3: { key: "r3", win: [500, 0, 220, 347], hands: null, slots: [[256, 800, -6], [430, 806, 3], [606, 820, 6]], spots: [[232, 672], [253, 594], [505, 710]],
      props: [["r3-attache-brown", 192, [0.02, 0.5, 0.95], [0.1, 0.44, 0.8, -1]], ["r3-cash-envelope", 152, [0.1, 0.05, 0.75], [0.14, 0.1, 0.7, -2]], ["r3-manila-folder", 112, [0, 0.03, 0.42], [0.46, 0.06, 0.5, -1]]] }
  };
  Object.keys(RUNG_DEF).forEach(function (n) {
    RUNG_DEF[n].props = RUNG_DEF[n].props.map(function (p) {
      var open = RK + p[0] + "-open";
      CLOSED_IN[open] = p[2]; SLIP[open] = { x: p[3][0], y: p[3][1], w: p[3][2], r: p[3][3], sk: 0, hold: "rider", min: 190 };
      return { art: RK + p[0], w: p[1] };
    });
  });
  /* 2008 and Now rung desks (2026-12-09, "Make for entire game"): the same local-map table for rungs 1-3 of the later acts. Each is a
     painted plate + wide in assets/house/desk/2008-rungs/ and now-rungs/ (the plate's table front edge set to the era hands' ~y996 / ~y1004),
     the deal pins on its painted marks (spots, plate px, one per prop slot), three props of the ordinary kinds (the era's own skins:
     laptop, report, tablet...) at slots on the table, the exec's own era hands set off the same edge, and the era's phone moved clear of
     the marks. ps scales the usual prop widths so three fit the 496px a phone shows; win is the window rect for the felt effects.
     (In the ladder, rungs 4-6 are 2008 and 7-9 are Now: they take these three tables as their 1st, 2nd and 3rd.) */
  var RUNG_ERA = {
    2: {
      1: { key: "r1", win: [556, 0, 164, 330], slots: [[246, 846, -5], [366, 854, 3], [486, 858, 6]], spots: [[210, 705], [450, 700], [470, 800]], phone: [631, 655], ps: 0.74 },   /* rung 4 corner office (2026-12-11): the map is higher and wider than the old flat table, and the plate has no painted phone (the #btn-phone sprite stands on the empty glass) */
      /* rung 5 Hills study and rung 6 island HQ (MG-33, 2026-12-11): the new paintings shifted up 44 / 76 px so the table's front lip sits at
         the era hands' ~y996 (bottom mirror-padded, hidden under the hand); maps at x73-620 y673-927 / x20-627 y653-947; mugs top-right, so the
         phone sits on the table's right margin */
      2: { key: "r2", win: [520, 0, 200, 500], slots: [[262, 900, -5], [430, 908, 3], [592, 912, 6]], spots: [[230, 760], [420, 720], [470, 850]], phone: [645, 800], ps: 0.74 },
      3: { key: "r3", win: [300, 0, 420, 560], slots: [[262, 912, -5], [430, 916, 3], [592, 912, 6]], spots: [[250, 760], [330, 830], [480, 760]], phone: [650, 800], ps: 0.74 }
    },
    3: {
      /* MG-34 (2026-12-12): the ladder's rung 7 penthouse and rung 8 estate desks replace Now tables 1-2 (r7/r8-home-room gens shifted +24 so
         the lip sits at the Now hands' ~y1004); maps at x60-540 y754-994 / x110-600 y774-1014, so the deal pins sit on the map and the phone right of it */
      1: { key: "r1", win: [240, 0, 480, 620], slots: [[262, 918, -5], [430, 926, 3], [606, 922, 6]], spots: [[180, 798], [400, 813], [300, 768]], phone: [630, 888], ps: 0.74 },
      2: { key: "r2", win: [510, 60, 210, 420], slots: [[262, 920, -5], [430, 926, 3], [592, 922, 6]], spots: [[230, 838], [420, 828], [350, 938]], phone: [650, 913], ps: 0.74 },
      3: { key: "r3", win: [500, 0, 220, 340], nowin: true, slots: [[250, 940, -5], [400, 960, 3], [592, 948, 6]], spots: [[240, 830], [400, 820], [330, 930]], phone: [640, 905], ps: 0.74 },   /* rung 9's command room has no window (the wall is corrugated iron): nowin keeps the smoke and glow overlay off it */
      /* Phase 4: rung 10's hatch room (new table key r4); the glass measured on the plate (inside the brass frame, running off the right edge), the pins moved down onto the map (its back edge is ~y857) */
      4: { key: "r4", win: [356, 62, 364, 318], slots: [[250, 940, -5], [400, 960, 3], [592, 948, 6]], spots: [[240, 895], [420, 888], [330, 955]], phone: [640, 905], ps: 0.74 }
    }
  };
  var RUNG_ERA_DIR = { 2: DESK + "2008-rungs/", 3: DESK + "now-rungs/" };
  /* which rung desk this run sits at: the rung 1-3 table (0 = none). Rungs 1-3 of the ladder in any act; the ladder's rungs 4-6 (2008) and
     7-9 (Now) take the later acts' tables 1-3. The late-run office and the world-map era desks stay as they were for everything else. */
  /* the era a ladder rung belongs to (rungs 1-3 are 1978, 4-6 are 2008, 7-10 are Now): read off the rung itself, since eraAct stays 1 on any ladder run */
  function rungEra(r) { var d = LD.rungDef && r >= 1 && r <= 10 ? LD.rungDef(r) : null; return d ? d.era : 1; }
  LD.seatRung = function (state) {
    var r = state && state.ladder ? state.ladder.rung | 0 : 0, e = rungEra(r);
    return r >= 1 && r <= 3 ? r : e === 2 && r >= 4 && r <= 6 ? r - 3 : e === 3 && r >= 7 && r <= 10 ? r - 6 : 0;
  };
  function rungOf(state) {
    var n = LD.seatRung(state), e = n ? rungEra(state.ladder.rung | 0) : 1;
    return n ? { n: n, era: e, d: e === 1 ? RUNG_DEF[n] : RUNG_ERA[e][n] } : null;
  }
  LD.seatRungDef = function (state) {
    var o = rungOf(state); if (!o || !o.d) return null;
    var d = o.d; return { n: o.n, era: o.era, key: d.key, props: d.props, slots: d.slots, spots: d.spots, phone: d.phone, ps: d.ps };
  };
  /* the exec's hands for an era rung desk, set off the table edge the way the era hands are (rest top = the era's own ~edge-117) */
  function rungEraHands(state, e) {
    var id = state.executiveId, base = LD.SEAT_ERA[e], ex = LD.SEAT_EXEC_ERA[id], M = base.hands.rest.box[1], src = ex && ex[e] ? ex[e].hands : id === "mara" ? base.hands : null;
    if (!src) { var dy0 = (e === 2 ? 996 : 1004) - 880; return { rest: { src: SEAT.hands.rest.src, box: [SEAT.hands.rest.box[0], SEAT.hands.rest.box[1] + dy0, SEAT.hands.rest.box[2], SEAT.hands.rest.box[3]] }, dip: { src: SEAT.hands.dip.src, box: [SEAT.hands.dip.box[0], SEAT.hands.dip.box[1] + dy0, SEAT.hands.dip.box[2], SEAT.hands.dip.box[3]] } }; }
    var dy = M - src.rest.box[1];
    return { rest: { src: src.rest.src, box: [src.rest.box[0], src.rest.box[1] + dy, src.rest.box[2], src.rest.box[3]] }, dip: { src: src.dip.src, box: [src.dip.box[0], src.dip.box[1] + dy, src.dip.box[2], src.dip.box[3]] } };
  }
  LD.seatRungSet = function (state) {
    var o = rungOf(state); if (!o || !o.d) return null;
    var n = o.n, d = o.d, id = state.executiveId, H = SEAT.hands;
    if (o.era > 1) return { rung: n, era: o.era, room: RUNG_ERA_DIR[o.era] + d.key + "-room.webp", roomWide: { src: RUNG_ERA_DIR[o.era] + d.key + "-wide.webp", x0: 640, w: 2000 }, table: null, win: d.win, nowin: !!d.nowin, ots: null, fit: null, door: null, island: null, hands: rungEraHands(state, o.era) };
    var own = id === "mara" && d.hands;
    return { rung: n, era: 1, room: RUNG_DIR + d.key + "-room.webp", roomWide: { src: RUNG_DIR + d.key + "-wide.webp", x0: 640, w: 2000 }, table: null, win: d.win, ots: null, fit: null, door: null, island: null,
      hands: own ? { rest: { src: RUNG_DIR + "sd-hands-rest-mara-" + d.hands + ".webp", box: [100, 770, 614, 372] }, dip: { src: RUNG_DIR + "sd-hands-dip-mara-" + d.hands + ".webp", box: [100, 879, 620, 263] } }
        : { rest: { src: H.rest.src, box: H.rest.box.slice() }, dip: { src: H.dip.src, box: H.dip.box.slice() } } };
  };
  /* Where a deal happens on a rung table's own map: a street or neighbourhood at the 1st table, a city district at the 2nd, a town or
     region at the 3rd (never "Europe": the map is the local patch). Deterministic per deal; deals offered together never share a name. */
  var RUNG_PLACES = {
    1: { 1: ["Tanner's Lane", "Laundry Row", "Canal Street", "Dock Road corner", "Millside Steps", "Bakery Alley"],
         2: ["Market & flats", "Harbour Row", "Millside", "The Exchange", "Old Town", "Customs Quarter"],
         3: ["Calder Valley", "Eastmarch", "Saltfield", "North Shore", "Ferry Coast", "Marlow County"] },
    2: { 1: ["Quay Street", "Wharf Lane", "Flats Road", "Signal Row", "Foundry Mews", "Gasworks Close"],
         2: ["Glass Quarter", "Harbourside", "The Flats", "Midtown", "Rail Yards", "Dockland"],
         3: ["Calder County", "The Hills", "Northern Coast", "The Estuary", "Tri-Counties", "Ridge Country"] },
    3: { 1: ["Pier Street", "Dock Market", "Canal Lane", "Tram Yard Road", "Chapel Walk", "Wharf Steps"],
         2: ["Fintech Row", "The Wharves", "Old Docks", "Tower District", "Eastside", "Harbour Heights"],
         3: ["Calder Metro", "The Corridor", "North Coast", "Ridge Counties", "Salt Flats", "The Peninsula"] }
  };
  function placeHash(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  LD.seatRungPlace = function (state, dealId) {
    var n = LD.seatRung(state); if (!n || !dealId) return "";
    var e = rungEra(state.ladder.rung | 0), list = RUNG_PLACES[e] && RUNG_PLACES[e][n]; if (!list) return "";
    var ids = state.offered && state.offered.indexOf(dealId) >= 0 ? state.offered : [dealId], used = {}, pick = "";
    for (var i = 0; i < ids.length; i++) {
      var k = placeHash(ids[i]) % list.length; while (used[k]) k = (k + 1) % list.length;
      used[k] = 1; if (ids[i] === dealId) pick = list[k];
    }
    return pick;
  };
  LD.seatEraSet = function (state) {
    var RS = LD.seatRungSet(state); if (RS) return RS;
    var e = LD.eraAct ? LD.eraAct(state) : 1, id = state && state.executiveId, x = LD.SEAT_EXEC_ERA[id];
    if (x) {
      var r = x[e] || null, st = r && r.tplateStages && LD.seatIslandStage ? LD.seatIslandStage(state) : 1;
      return r && st > 1 && r.tplateStages[st] ? Object.assign({}, r, { tplate: r.tplateStages[st] }) : r;
    }
    var s = LD.SEAT_ERA[e];
    return s && id === "mara" ? s : null;
  };
  LD.seatStage = function (o) {
    o = o || {};
    var S = o.set || null;
    if (S) {
      var hh = '<div class="sd-clip"><div class="sd-rig" aria-hidden="true"><img class="sd-room" src="' + S.room + '" alt="" draggable="false">' + (o.door || "") + (o.room || "");
      if (S.table) hh += img("sd-table", S.table);
      hh += (o.under || "") + (o.card || "");
      /* the over-the-shoulder figure the desk pulls back to, when the set has one painted for its room */
      if (S.ots) hh += img("sd-mara", S.ots);
      var you2 = o.youId ? ' id="' + o.youId + '"' : "";
      hh += img("sd-hands sd-hands-rest", S.hands.rest) + img("sd-hands sd-hands-dip", S.hands.dip).replace("<img ", "<img" + you2 + " ");
      hh += "</div>";
      /* an exec whose turn plates were painted from another camera: the turn's start plate itself, fitted onto the desk (fit), fades
         in over the last half of the pull-back so the cut to the turn is seamless (seatApplyPose); its own layer over the rig (same transform, no edge mask): the plate reaches past the desk plate's top and sides */
      if (S.tplate && S.fit) hh += '<div class="sd-trig" aria-hidden="true">' + img("sd-tplate", { src: S.tplate, box: [S.fit[1], S.fit[2], +(720 * S.fit[0]).toFixed(2), +(1280 * S.fit[0]).toFixed(2)] }) + "</div>";
      return hh + "</div>";
    }
    var h = '<div class="sd-clip"><div class="sd-rig" aria-hidden="true">';
    h += '<img class="sd-room" src="' + SEAT.room + '" alt="" draggable="false">';
    h += (o.door || "") + (o.room || "");
    if (o.opp) h += o.opp;
    h += img("sd-table", SEAT.table);
    h += o.under || "";
    if (o.card) h += o.card;
    h += img("sd-mara", SEAT.mara);
    var you = o.youId ? ' id="' + o.youId + '"' : "";
    if (o.hands !== "dip") h += img("sd-hands sd-hands-rest", SEAT.hands.rest);
    if (o.hands !== "rest") h += img("sd-hands sd-hands-dip", SEAT.hands.dip).replace("<img ", "<img" + you + " ");
    return h + "</div></div>";
  };

  /* ---------- the desk ---------- */
  function pinHtml(state, info, i, sel, at) {
    var p = at || SEAT.pins[info.region] || SEAT.pins.eu;
    return '<button type="button" class="sd-pin k-' + info.kind + " add" + (sel === info.id ? " sel" : "") + '" data-deal="' + info.id + '" data-plate="' + p[0] + "," + p[1] + '" style="--i:' + i + '" aria-label="' + esc(info.aria) + '"><i></i></button>';
  }
  function deckCards(state) {
    var f = state.fy; if (!f || !f.deck) return "";
    var h = "";
    f.deck.forEach(function (c, i) { h += LD.cardFace(c.id, c.up, { gr: c.gr, attrs: ' data-deck="' + i + '"', cls: "sd-fc" }); });
    return h;
  }
  function loanDueLine(state) {
    var due = LD.ladderCreditDoorDue && LD.ladderCreditDoorDue(state);
    return due ? due.warn : "";
  }
  function quarterList(state, infos, sel) {
    var deal = state.phase === "deal";
    var loan = loanDueLine(state);
    var h = '<section class="sd-panel sd-quarter" aria-label="This quarter"><h4>' + (deal ? "This quarter · pick 1 of " + infos.length : "This quarter · deal signed") + "</h4>";
    if (loan) h += '<p class="sd-loan-line" role="status">' + esc(loan) + "</p>";
    if (deal) {
      h += '<ul class="sd-qlist">';
      infos.forEach(function (x) {
        h += '<li><button type="button" class="sd-qrow k-' + x.kind + (sel === x.id ? " sel" : "") + '" data-deal="' + x.id + '"><i class="sd-qpin"></i><span><b>' + esc(x.label) + "</b><small>" + esc(x.regionName ? x.regionName + " · " + x.title : x.title) + "</small></span><em>" + esc(x.tag) + "</em></button></li>";
      });
      h += "</ul>";
    } else if (state.lastDealId && LD.dealById(state.lastDealId)) {
      h += '<p class="sd-signed">Signed: <b>' + esc(LD.dealById(state.lastDealId).title) + "</b></p>";
    }
    var canEnd = state.phase === "bunker" && !(LD.fyBusy && LD.fyBusy(state));
    h += '<button type="button" class="sd-endq" id="btn-endq"' + (canEnd ? "" : " disabled") + "><b>End quarter</b><small>" + (canEnd ? "Close Q" + state.turn + " and read the report" : "Sign a deal on your desk first") + "</small></button>";
    /* landscape has the room for words: the four public networks, by name and state (the HUD only has room for jewels) */
    h += '<div class="sd-nlist"><h5>Public networks</h5>';
    ["air", "water", "power", "food"].forEach(function (id) {
      var lvl = LD.gridLevel ? LD.gridLevel(state, id) : 0, lab = LD.gridLabel ? LD.gridLabel(lvl) : "";
      h += '<button type="button" class="sd-nrow g' + lvl + '" data-net="' + id + '"><i class="sd-net g' + lvl + '" aria-hidden="true">' + ico(id) + "</i><b>" + NET_NAME[id] + "</b><em>" + esc(lab) + "</em></button>";
    });
    h += "</div>";
    return h + "</section>";
  }
  /* The living map (plate space, inside the rig, under the props): each offered deal's region glows softly on the painted map,
     its pin pulses, and a thread runs from the pin and tucks under its prop. 1978 a red string with a cast shadow; 2008 a teal
     fibre-light line; Now a soft white projected line. Static geometry; only the glow and pulse breathe (CSS, off under reduced motion). */
  /* ---------- felt events (2026-11-27, sheet 3): marks that stay on the scene until their cause is gone ---------- */
  LD.FELT = { win: [500, 0, 220, 470], paper: [500, 548, 132, 124, 9], riotUnrest: 60 };
  LD.feltRiots = function (state) {
    var out = [];
    if (!state || !state.world || !state.world.regions) return out;
    Object.keys(SEAT.regions).forEach(function (id) {
      var r = state.world.regions[id];
      if (r && r.owned && r.stress >= LD.STRESS_TENSE) out.push({ id: id, lvl: r.stress >= LD.STRESS_STRIKE ? "riot" : "protest" });
    });
    return out;
  };
  LD.feltWindow = function (state) {
    return LD.feltRiots(state).some(function (x) { return x.lvl === "riot"; }) || (state.unrest | 0) >= LD.FELT.riotUnrest;
  };
  LD.feltPaper = function (state) {
    var p = state && state.felt && state.felt.paper;
    return p && state.turn <= p.until ? p : null;
  };
  /* the street outside the window: the riot painting for the 1978 room, plus a haze for the wider landscape glass */
  LD.feltRoom = function (state) {
    /* Now: the island window (seatIslandHtml) carries the street's unrest instead; no riot haze over it */
    if (LD.seatIslandEra && LD.seatIslandEra(state)) return "";
    var S = LD.seatEraSet(state), w = (S && S.win) || LD.FELT.win, on = LD.feltWindow(state);
    /* era rooms have no riot painting: the street's smoke and fire glow tint their own glass instead */
    var pane = S && S.win ? '<i class="sd-fwin-glass" style="left:' + w[0] + "px;top:" + w[1] + "px;width:" + w[2] + "px;height:" + w[3] + 'px"></i>'
      : '<img src="' + BASE + 'sd-window-riot.webp" alt="" draggable="false" style="left:' + w[0] + "px;top:" + w[1] + "px;width:" + w[2] + "px;height:" + w[3] + 'px">';
    return '<div class="sd-fwin' + (on ? " on" : "") + '" aria-hidden="true">' +
      '<i class="sd-fwin-haze" style="left:' + (w[0] + w[2] - 12) + "px;top:0;width:200px;height:" + (w[3] - 70) + 'px"></i>' + pane +
      '<i class="sd-fwin-dark" style="left:' + (w[0] + 30) + "px;top:0;width:" + (w[2] + 180) + "px;height:" + (w[3] - 18) + 'px"></i></div>';
  };
  /* burning regions on the map, and the paper that landed on the table */
  LD.feltUnder = function (state) {
    var riots = {}, h = "";
    LD.feltRiots(state).forEach(function (x) { riots[x.id] = x.lvl; });
    h += '<svg class="sd-fburn" viewBox="0 0 720 1280" aria-hidden="true"><defs><radialGradient id="sdEmber"><stop offset="0" style="stop-color:#ffcf6a;stop-opacity:.95"/><stop offset=".45" style="stop-color:#e2501f;stop-opacity:.7"/><stop offset="1" style="stop-color:#5a0e06;stop-opacity:0"/></radialGradient></defs>';
    if (!LD.seatRung(state)) Object.keys(SEAT.regions).forEach(function (id) {
      var r = SEAT.regions[id], lv = riots[id] || "";
      h += '<g class="sd-burn' + (lv ? " on is-" + lv : "") + '" data-region="' + id + '">' +
        '<ellipse class="sd-burn-glow" cx="' + r[0] + '" cy="' + r[1] + '" rx="' + (r[2] * 0.9).toFixed(1) + '" ry="' + (r[3] * 0.9).toFixed(1) + '" fill="url(#sdEmber)"/>' +
        '<g class="sd-burn-smoke" transform="translate(' + r[0] + "," + (r[1] - 4) + ')"><circle class="s1" r="9" cx="-4"/><circle class="s2" r="11" cx="4"/><circle class="s3" r="8" cx="-1"/></g>' +
        '<g transform="translate(' + r[0] + "," + (r[1] + 2) + ') scale(1.5)"><path class="sd-burn-fl" d="M0 -16c4 6 7 9 6 14-1 4-4 6-6 6s-6-2-6-6c0-3 2-5 3-8 1 3 2 4 3 4-1-4 0-7 0-10z"/></g></g>';
    });
    h += "</svg>";
    var p = LD.feltPaper(state), b = LD.FELT.paper;
    h += '<div class="sd-paper' + (p ? " on" : "") + '" style="left:' + b[0] + "px;top:" + b[1] + "px;width:" + b[2] + "px;height:" + b[3] + "px;--rot:" + b[4] + 'deg" aria-hidden="true"><img src="assets/house/props/newspaper-2008.webp" alt="" draggable="false"></div>';
    return h;
  };
  LD.seatThreadsSvg = function (state, props, selId) {
    var era = LD.seatDeskEra(state), h = '<svg class="sd-map-live e' + era + '" viewBox="0 0 720 1280" aria-hidden="true">';
    h += '<defs><radialGradient id="sdGlow' + era + '"><stop offset="0" style="stop-color:var(--glow);stop-opacity:0.95"/><stop offset="0.55" style="stop-color:var(--glow);stop-opacity:0.42"/><stop offset="1" style="stop-color:var(--glow);stop-opacity:0"/></radialGradient>' +
      '<filter id="sdSoft' + era + '" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>' +
      '<linearGradient id="sdLight' + era + '" x1="1" y1="0" x2="0" y2="0.4"><stop offset="0" style="stop-color:var(--light);stop-opacity:0.34"/><stop offset="0.55" style="stop-color:var(--light);stop-opacity:0.08"/><stop offset="1" style="stop-color:var(--light);stop-opacity:0"/></linearGradient></defs>';
    /* window-side light across the table top (the window is on the right in every era's room) */
    if (!LD.seatRungDef(state)) h += '<rect class="sd-tlight" x="0" y="560" width="720" height="420" fill="url(#sdLight' + era + ')"/>';
    props.forEach(function (pr, i) {
      var rid = state.world && state.world.pins ? state.world.pins[pr.id] : null, pin = pr.spot || SEAT.pins[rid] || SEAT.pins.eu, rg = pr.spot ? [pr.spot[0], pr.spot[1], 22, 18] : SEAT.regions[rid];   /* a rung's painted mark stands in for the region */
      if (rg) h += '<ellipse class="sd-rglow" data-deal="' + pr.id + '" cx="' + rg[0] + '" cy="' + rg[1] + '" rx="' + (rg[2] * 1.35).toFixed(1) + '" ry="' + (rg[3] * 1.35).toFixed(1) + '" fill="url(#sdGlow' + era + ')" style="--i:' + i + '"/>';
      /* the thread ends under the prop's far edge, a little toward the map */
      var a = pr.rot * Math.PI / 180, lx = (pin[0] - pr.x) * 0.18, ly = -pr.h * 0.3;
      var ex = pr.x + lx * Math.cos(a) - ly * Math.sin(a), ey = pr.y + lx * Math.sin(a) + ly * Math.cos(a);
      var mx = (pin[0] + ex) / 2, my = Math.max(pin[1], ey) + 18;
      var d = "M" + pin[0] + "," + pin[1] + " Q" + mx.toFixed(1) + "," + my.toFixed(1) + " " + ex.toFixed(1) + "," + ey.toFixed(1);
      h += '<g class="sd-th' + (selId === pr.id ? " is-on" : "") + '" data-deal="' + pr.id + '">';
      if (era === 1) h += '<path class="sd-th-sh" d="' + d + '" transform="translate(-3,5)" filter="url(#sdSoft1)"/>';
      if (era === 3) h += '<path class="sd-th-halo" d="' + d + '" filter="url(#sdSoft3)"/>';
      if (era === 2) h += '<path class="sd-th-halo" d="' + d + '" filter="url(#sdSoft2)"/>';
      h += '<path class="sd-th-line" d="' + d + '"/>';
      h += '<circle class="sd-th-pulse" cx="' + pin[0] + '" cy="' + pin[1] + '" r="7" style="--i:' + i + '"/>';
      h += "</g>";
    });
    return h + "</svg>";
  };
  /* ui: { sel: {deal, region, net}, fan: bool, land: bool, dossier: html, peek: bool, memo: bool } */
  LD.renderSeatedDesk = function (state, ui) {
    ui = ui || {};
    var sel = ui.sel || {}, deal = state.phase === "deal" && !state.ended;
    var infos = deal ? state.offered.map(function (id) { return LD.dealTagInfo(state, id); }).filter(Boolean) : [];
    var hasSel = !!(sel.deal || sel.region || sel.net), props = LD.seatPropsFor(state);
    var era = LD.seatDeskEra(state), RS = LD.seatRungDef(state);
    var h = '<div class="desk sd era-' + era + (RS ? " is-rung r-" + RS.n : "") + (hasSel ? " has-sel" : "") + (ui.land ? " is-land" : "") + (deal ? " is-deal" : " is-bunker") + (deal && props.length ? " has-props" : "") + (ui.closing ? " is-closing" : "") + '" data-phase="'  + state.phase + '">';
    h += '<div class="sd-bg" aria-hidden="true"></div>';
    var under = props.length ? LD.seatThreadsSvg(state, props, sel.deal) : "";
    props.forEach(function (pr) {
      /* a faint mirror of the prop in the polished walnut, squashed toward you and fading (static, never animated); a rung's own table has none */
      if (!RS) under += '<img class="sd-propref" data-deal="' + pr.id + '" src="' + LD.propSrc(pr.art) + '" alt="" draggable="false" style="left:' + (pr.x - pr.w / 2).toFixed(1) + "px;top:" + (pr.y - pr.h / 2).toFixed(1) + "px;width:" + pr.w.toFixed(1) + "px;height:" + pr.h.toFixed(1) + "px;transform:rotate(" + pr.rot + "deg) translateY(" + (pr.h * 0.64).toFixed(1) + 'px) scaleY(-0.34)">';
      under += '<img class="sd-propimg" data-deal="' + pr.id + '" src="' + LD.propSrc(pr.art) + '" alt="" draggable="false" style="left:' + (pr.x - pr.w / 2).toFixed(1) + "px;top:" + (pr.y - pr.h / 2).toFixed(1) + "px;width:" + pr.w.toFixed(1) + "px;height:" + pr.h.toFixed(1) + "px;transform:rotate(" + pr.rot + 'deg)">';
    });
    h += LD.seatStage({ under: LD.feltUnder(state) + under, room: LD.feltRoom(state), door: LD.seatDoorHtml(state) + LD.seatIslandHtml(state), set: LD.seatEraSet(state) });
    /* screen-space layer: pins, props, region taps */
    h += '<div class="sd-ui">';
    if (!RS) Object.keys(SEAT.regions).forEach(function (rid) {
      var r = SEAT.regions[rid], st = state.world && state.world.regions ? state.world.regions[rid] : null;
      var lvl = st && LD.stressLabel ? LD.stressLabel(st.stress) : "calm";
      h += '<button type="button" class="sd-region s-' + lvl + (st && st.owned ? " owned" : "") + (sel.region === rid ? " sel" : "") + '" data-region="' + rid + '" data-plate="' + r[0] + "," + r[1] + '" data-r="' + r[2] + "," + r[3] + '" aria-label="' + esc(LD.REGION_NAMES[rid] + (st && st.owned ? ", yours" : "") + ", " + lvl) + '">' + (st && st.owned ? '<i class="sd-flag"></i>' : "") + "</button>";
    });
    infos.forEach(function (x, i) {
      var at = null;
      if (RS) props.forEach(function (pr) { if (pr.id === x.id) at = pr.spot; });   /* the pin sits on its painted mark on the table's own map */
      h += pinHtml(state, x, i, sel.deal, at);
    });
    props.forEach(function (pr, i) {
      var x = infos.filter(function (n) { return n.id === pr.id; })[0], sd = LD.dealSlip(state, pr.id), neg = /^[−-]/.test(x.tag);
      h += '<button type="button" class="sd-prop k-' + x.kind + " t-" + pr.type + (sel.deal === pr.id ? " sel" : "") + '" data-deal="' + pr.id + '" data-plate="' + pr.x + "," + pr.y + '" data-pw="' + pr.w.toFixed(1) + "," + pr.h.toFixed(1) + '" style="--rot:' + pr.rot + "deg;--i:" + i + '" aria-label="' + esc(x.aria) + '">' +
        '<span class="sd-stk"><b>' + esc(sd.kicker) + "</b><em" + (neg ? ' class="neg"' : "") + ">" + esc(x.tag) + "</em></span></button>";
    });
    if (state.fy) {
      var ov = document.getElementById("overlay");
      var paperUp = ov && ov.classList.contains("on") && (ov.classList.contains("report-mode") || ov.classList.contains("memo-mode"));
      var ring = !!state.fy.memo && !paperUp, off = !!ui.offhook;
      var aria = ring ? (LD.ERAS && LD.eraOf && LD.ERAS[LD.eraOf(state)] ? LD.ERAS[LD.eraOf(state)].phone : "The phone is ringing") : "Phone: no calls right now";
      var PE = LD.seatPhoneEra(state);
      if (PE) {
        h += '<button type="button" class="sd-rotary ' + PE.cls + (ring ? " ringing" : " quiet") + (off ? " offhook" : "") + '" id="btn-phone" data-plate="' + (RS && RS.phone ? RS.phone : PE.plate).join(",") + '" data-pw="' + PE.pw.join(",") + '" aria-label="' + esc(aria) + '">' +
          (PE.era === 3 ? '<span class="sd-glow" aria-hidden="true"></span>' : "") +
          '<img class="sd-rot-on" src="' + PE.on + '" alt="" draggable="false">' +
          (PE.off ? '<img class="sd-rot-off" src="' + PE.off + '" alt="" draggable="false">' : "") +
          '<span class="sd-rings" aria-hidden="true"><i></i><i></i></span>' +
          (ring ? '<b class="sd-incoming">Incoming</b>' : "") +
          "</button>";
      } else {
        h += '<button type="button" class="sd-rotary' + (ring ? " ringing" : " quiet") + (off ? " offhook" : "") + '" id="btn-phone" data-plate="' + (RS && RS.phone ? RS.phone : [630, 668]).join(",") + '" data-pw="188,174" aria-label="' + esc(aria) + '">' +
          '<img class="sd-rot-on" src="assets/ui/desk-phone.webp" alt="" draggable="false">' +
          '<img class="sd-rot-off" src="assets/ui/desk-phone-off.webp" alt="" draggable="false">' +
          '<span class="sd-rings" aria-hidden="true"><i></i><i></i></span>' +
          (ring ? '<b class="sd-incoming">Incoming</b>' : "") +
          "</button>";
      }
    }
    h += "</div>";
    if (!ui.land) {
      var loan = loanDueLine(state);
      h += '<div class="sd-ribbon" role="status">' + (deal ? "Q" + state.turn + " · pick 1 of " + infos.length + " deals on your desk" : state.ended ? "The run is over" : "Q" + state.turn + " · deal signed") + "</div>";
      if (loan) h += '<div class="sd-loan" role="status">' + esc(loan) + "</div>";
    }
    h += LD.seatHud(state);
    /* landscape side panels: the dossier (left), this quarter (right) */
    if (ui.land) h += quarterList(state, infos, sel.deal);
    h += '<aside class="dossier sd-dossier' + (hasSel ? " on" : "") + '" id="dossier" aria-live="polite">' + (ui.dossier || "") + "</aside>";
    /* chair-arm buttons */
    var n = state.fy && state.fy.deck ? state.fy.deck.length : 0;
    var bonusOn = !!(state.fy && (state.fy.level | 0) >= 3);
    var deckL = bonusOn && n === 11 ? "Deck · 10/10 +1" : n === 10 ? "Deck · 10/10" : "Deck · " + n;
    var rd = state.fy ? (state.fy.drawer || []).filter(function (d) { return LD.itemReady && LD.itemReady(state, d); }).length : 0;
    h += '<div class="sd-left">';
    if (state.fy) h += '<button type="button" class="sd-brass sd-case" id="btn-portfolio" aria-label="Briefcase, ' + deckL + (rd ? ", " + rd + " item" + (rd > 1 ? "s" : "") + " ready" : "") + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="12" rx="1.5"/><path d="M9 7V5h6v2M3 12h18"/></svg><small>Case</small>' +
      '<em class="dk-pip" aria-hidden="true">' + n + "</em>" +
      (rd ? '<em class="sd-ready">' + rd + "</em>" : "") + "</button>";
    if (!ui.land && state.phase === "bunker" && !state.ended) h += '<button type="button" class="sd-endq sd-endq-p" id="btn-endq"' + (LD.fyBusy && LD.fyBusy(state) ? " disabled" : "") + "><b>End quarter</b></button>";
    h += "</div>";
    h += '<button type="button" class="sd-bunker" id="house-peek" aria-label="' + (state.ladder ? "Turn to your home" : "Turn to the bunker") + '"' + (ui.peek ? "" : " hidden") + '><span class="sd-swivel" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19.5 3.5v5h-5"/></svg></span><small>' + (state.ladder ? "Home" : "Bunker") + '</small>' + (ui.badge ? "<em>" + ui.badge + "</em>" : "") + "</button>";
    h += '<div class="fx sd-fx" id="fx" aria-hidden="true"></div>';
    return h + "</div>";
  };

})(typeof window !== "undefined" ? window : globalThis);
