#!/usr/bin/env python3
"""The chair-turn whip pan (MG-11): a deterministic camera whip between two 720x1280 plates. No generated video, no in-betweens.

Every frame is the exact start plate, the exact end plate, or real art slid sideways and motion-blurred: the strip
[end plate | middle column | start plate] panned left (what is left of the exec comes in) and averaged over each frame's shutter.
The pose change happens inside the blur. The middle column keeps the two poses off screen together: it is a column of the
room's pano (--pano, real art of the same room) or, with no pano, a smear of the two plates' own edge colours (each row runs
from the end plate's right edge to the start plate's left edge; it only crosses the screen at the blur peak). Its width is worked out from where the exec sits
(--exec-left: leftmost x of the exec in the start plate; --exec-right: rightmost x in the end plate) plus the peak smear,
so no frame ever shows both poses.

One clip:
  whip_turn.py START END OUT_BASE [--pano PANO] [--strip STRIP.jpg] [--frames 42] ...   -> OUT_BASE.mp4 + OUT_BASE.webm
Every clip the game ships (from the plates in the game's assets/):
  whip_turn.py --game /workspace/last-dividend-v3/assets [--strips DIR] [--frames-dir DIR]
  (Reid's 1978 pano defaults to art-src/whip/reid-1978-pano.jpg; the others have no pano and use the plate-edge smear)

Timing (60 fps): --frames 42 (0.70 s), --hold 6 / --land 6 sharp frames, --ease 2.2 (symmetric power ease), --shutter 2.0
(blur = 2x the per-frame travel), --fade 4 (the shutter opens / closes over 4 frames: sharp <-> smear at the true camera
position, never a crossfade of a moved frame, which would double the image), --punch 0.015 zoom and --bob 6 px dip at the peak.
mp4 = H.264 High yuv420p bt709 faststart (Safari / iOS / Android / Chrome); webm = VP9 yuv420p (the fallback type)."""
import argparse, os, sys, subprocess, tempfile, shutil, math, json
import numpy as np, cv2

W, H = 720, 1280

def load(p):
    im = cv2.imread(p, cv2.IMREAD_COLOR)
    if im is None: raise SystemExit("cannot read " + p)
    if im.shape[:2] != (H, W): raise SystemExit(p + " is not 720x1280")
    return im

def pano_fit(plate, pano, mask_x):
    """how well the plate's room (exec masked out right of mask_x) fits the pano: (matches, inliers)"""
    m = np.full(plate.shape[:2], 255, np.uint8); m[:, mask_x:] = 0
    s = cv2.SIFT_create(6000)
    ka, da = s.detectAndCompute(cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY), m); kb, db = s.detectAndCompute(cv2.cvtColor(pano, cv2.COLOR_BGR2GRAY), None)
    if da is None or db is None: return 0, 0
    g = [x for x, y in cv2.BFMatcher().knnMatch(da, db, k=2) if x.distance < 0.75 * y.distance]
    if len(g) < 8: return len(g), 0
    pa = np.float32([ka[x.queryIdx].pt for x in g]); pb = np.float32([kb[x.trainIdx].pt for x in g])
    _, inl = cv2.estimateAffinePartial2D(pa, pb, ransacReprojThreshold=4, maxIters=20000)
    return len(g), int(inl.sum()) if inl is not None else 0

def ease(t, k):
    t = min(1.0, max(0.0, t))
    return 0.5 * (2 * t) ** k if t < 0.5 else 1 - 0.5 * (2 * (1 - t)) ** k

def render(S, E, o):
    """-> (frames as uint8 BGR, info dict)"""
    N, m0, m1 = o.frames, o.hold, o.frames - 1 - o.land
    span = float(m1 - m0)
    # travel D so the two poses (plus the peak smear) are never on screen together: D >= (W - exec_left) + exec_right + L_peak,
    # L_peak = shutter * k * D / span (the power ease's peak speed is k * D / span)
    blur_frac = o.shutter * o.ease / span
    D = max(W + 64, ((W - o.exec_left) + o.exec_right + o.margin) / max(0.2, 1 - blur_frac))
    gap = int(math.ceil(D - W)); D = W + gap
    ov = o.seam
    Sf, Ef = S.astype(np.float32), E.astype(np.float32)
    gw = gap + 2 * ov
    if o.pano:
        P = cv2.imread(o.pano).astype(np.float32); ps = H / P.shape[0]
        P = cv2.resize(P, (int(round(P.shape[1] * ps)), H), interpolation=cv2.INTER_CUBIC)
        if P.shape[1] < gw: P = cv2.resize(P, (gw, H), interpolation=cv2.INTER_CUBIC)
        c = int(o.pano_x * P.shape[1]); x0 = max(0, min(P.shape[1] - gw, c - gw // 2))
        mid = P[:, x0:x0 + gw]; src = "pano"
    else:
        # no pano: each row runs from the end plate's right-edge colours to the start plate's left-edge colours (both plates'
        # own pixels, smeared flat), so the column carries no figure, no furniture and no mirrored copy of anything
        eR = cv2.GaussianBlur(Ef[:, W - 24:].mean(1, keepdims=True), (1, 9), 0); sL = cv2.GaussianBlur(Sf[:, :24].mean(1, keepdims=True), (1, 9), 0)
        # the end plate's edge holds the exec (he sits at its right edge), so its colour hands over within the first quarter
        w = np.clip(np.linspace(0, 4, gw, dtype=np.float32), 0, 1)[None, :, None]; w = w * w * (3 - 2 * w)
        mid = eR * (1 - w) + sL * w; src = "plate edges"
    def join(A, B):
        w = np.linspace(0, 1, ov, dtype=np.float32)[None, :, None]; w = w * w * (3 - 2 * w)
        return np.concatenate([A[:, :-ov], A[:, -ov:] * (1 - w) + B[:, :ov] * w, B[:, ov:]], 1)
    strip = join(join(Ef, mid), Sf)
    assert strip.shape[1] == W + D, (strip.shape, D)
    x_start, x_end = D, 0
    pad = int(D * 0.25) + 64
    stripP = cv2.copyMakeBorder(strip, 0, 0, pad, pad, cv2.BORDER_REFLECT_101)
    u_of = lambda f: ease((f - m0) / span, o.ease)
    frames, log, Lpk = [], [], 0.0
    for f in range(N):
        if f <= m0: frames.append(S.copy()); log.append((f, 0.0, 0.0)); continue
        if f >= m1: frames.append(E.copy()); log.append((f, 1.0, 0.0)); continue
        u = u_of(f)
        ramp = min(1.0, (f - m0) / float(o.fade + 1), (m1 - f) / float(o.fade + 1)) if o.fade else 1.0
        half = 0.5 * o.shutter * ramp
        xa, xb = x_start + (x_end - x_start) * u_of(f - half), x_start + (x_end - x_start) * u_of(f + half)
        L = abs(xb - xa); Lpk = max(Lpk, L); K = int(min(128, max(1, math.ceil(L / 1.5))))
        acc = np.zeros((H, W, 3), np.float32)
        for j in range(K):
            x = xa + (xb - xa) * ((j + 0.5) / K) + pad
            xi = int(math.floor(x)); fr = x - xi
            acc += stripP[:, xi:xi + W] * (1 - fr) + stripP[:, xi + 1:xi + 1 + W] * fr
        img = acc / K
        pk = math.sin(math.pi * u); s = 1 + o.punch * pk; dy = o.bob * pk
        if s != 1 or dy:
            M = np.float32([[s, 0, (1 - s) * W / 2], [0, s, (1 - s) * H / 2 + dy]])
            img = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
        frames.append(np.clip(img + 0.5, 0, 255).astype(np.uint8)); log.append((f, round(u, 3), round(L, 1)))
    assert np.array_equal(frames[0], S) and np.array_equal(frames[-1], E)
    # where each pose is on screen, per frame (screen-x extents incl. half the smear); "both" must stay empty
    both = []
    for f, u, L in log:
        x = x_start + (x_end - x_start) * u                     # camera left edge on the strip
        s_vis = (W + D + o.exec_left - L / 2) - x < W and u < 1  # start exec's left edge (strip x D + exec_left) inside the window
        e_vis = o.exec_right + L / 2 - x > 0 and u > 0           # end exec's right edge (strip x exec_right) inside the window
        if s_vis and e_vis and 0 < u < 1: both.append(f)
    return frames, {"frames": N, "fps": o.fps, "seconds": round(N / o.fps, 3), "travel_px": D, "middle_px": gap, "middle": src,
                    "peak_blur_px": round(Lpk, 1), "both_poses_frames": both}

def encode(frames, base, fps, crf="18"):
    tmp = tempfile.mkdtemp()
    try:
        for i, im in enumerate(frames): cv2.imwrite(os.path.join(tmp, "%04d.png" % i), im)
        inp = ["-framerate", str(fps), "-i", os.path.join(tmp, "%04d.png")]
        vf = "scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p"
        tags = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
        subprocess.check_call(["ffmpeg", "-v", "error", "-y"] + inp + ["-vf", vf, "-c:v", "libx264", "-preset", "veryslow", "-crf", crf,
            "-profile:v", "high", "-level", "4.0", "-pix_fmt", "yuv420p"] + tags + ["-movflags", "+faststart", "-an", base + ".mp4"])
        subprocess.check_call(["ffmpeg", "-v", "error", "-y"] + inp + ["-vf", vf, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "24",
            "-row-mt", "1", "-deadline", "good", "-cpu-used", "1", "-pix_fmt", "yuv420p"] + tags + ["-an", base + ".webm"])
    finally:
        shutil.rmtree(tmp)

def decoded_check(base, S, E):
    """first / last decoded frame vs the plates (codec-level only: yuv420 can't be bit-exact)"""
    out = {}
    for ext in ("mp4", "webm"):
        c = cv2.VideoCapture(base + "." + ext); fs = []
        while True:
            r, f = c.read()
            if not r: break
            fs.append(f)
        psnr = lambda a, b: round(cv2.PSNR(a, b), 1)
        out[ext] = {"n": len(fs), "first_psnr": psnr(fs[0], S), "last_psnr": psnr(fs[-1], E)}
    return out

def strip_sheet(frames, path, every=3, label=None):
    sel = list(range(0, len(frames), every))
    if sel[-1] != len(frames) - 1: sel.append(len(frames) - 1)
    tw, th, top = 135, 240, 22
    sheet = np.full((th + top, len(sel) * (tw + 3), 3), 18, np.uint8)
    for k, i in enumerate(sel):
        sheet[top:, k * (tw + 3):k * (tw + 3) + tw] = cv2.resize(frames[i], (tw, th), interpolation=cv2.INTER_AREA)
        cv2.putText(sheet, str(i), (k * (tw + 3) + 3, 16), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (220, 220, 220), 1)
    if label: cv2.putText(sheet, label, (sheet.shape[1] - 9 * len(label) - 6, 16), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (120, 200, 255), 1)
    cv2.imwrite(path, sheet, [cv2.IMWRITE_JPEG_QUALITY, 90])
    return sheet

def game_jobs(assets, pano_1978_reid):
    """every chair turn the game plays: (label, start plate, end plate, out base, pano); plates = what the game shows"""
    h = os.path.join(assets, "house"); b = os.path.join(h, "1978"); e = os.path.join(h, "era")
    J = [("mara-shared", b + "/turn-1-before-clean.webp", b + "/turn-6-after.webp", b + "/whip", None),       # no era block (old saves)
         ("mara-1978", b + "/turn-1-before-clean.webp", e + "/mara/board-after.webp", e + "/mara/whip-1978", None),
         ("mara-2008", e + "/mara/2008-start.webp", e + "/mara/2008-end.webp", e + "/mara/whip-2008", None),
         ("mara-now", e + "/mara/now-start.webp", e + "/mara/now-end.webp", e + "/mara/whip-now", None),
         ("reid-1978", b + "/exec/reid/turn-1-clean.webp", b + "/exec/reid/turn-6.webp", e + "/reid/whip-1978", pano_1978_reid),
         ("reid-2008", e + "/reid/2008-start.webp", e + "/reid/2008-end.webp", e + "/reid/whip-2008", None),
         ("reid-now", e + "/reid/now-start.webp", e + "/reid/now-end.webp", e + "/reid/whip-now", None)]
    for x in ("mara", "reid"):  # the island stages in the Now start's window
        for k in ("2", "3"):
            J.append((x + "-now-" + k, e + "/" + x + "/now-start-" + k + ".webp", e + "/" + x + "/now-end.webp", e + "/" + x + "/whip-now-" + k, None))
    for k in ("1978", "2008", "now"):
        J.append(("imani-" + k, e + "/imani/" + k + "-start.webp", e + "/imani/" + k + "-end.webp", e + "/imani/whip-" + k, None))
    for k in ("2", "3"):  # Now with the island stage in the start plate's window
        J.append(("imani-now-" + k, e + "/imani/now-start-" + k + ".webp", e + "/imani/now-end.webp", e + "/imani/whip-now-" + k, None))
    for x in ("imani", "julian", "soren", "cassius"):
        J.append((x, b + "/exec/" + x + "/turn-1-clean.webp", b + "/exec/" + x + "/turn-6.webp", b + "/exec/" + x + "/whip", None))
    for x in ("julian", "soren", "cassius"):  # their own 1978 / 2008 turns (2026-12-01): start from behind, end at the TV / video wall
        for k in ("1978", "2008"):
            J.append((x + "-" + k, e + "/" + x + "/" + k + "-start.webp", e + "/" + x + "/" + k + "-end.webp", e + "/" + x + "/whip-" + k, None))
    for x in ("julian", "soren", "cassius"):  # their own Now turns (2026-12-01), the island stage in the start's window
        for k in ("", "-2", "-3"):
            J.append((x + "-now" + k, e + "/" + x + "/now-start" + k + ".webp", e + "/" + x + "/now-end.webp", e + "/" + x + "/whip-now" + k, None))
    return J

# per-clip options: Soren and Cassius sit at the far left of their start plates (their chairs run off its left edge)
JOB_EXEC_LEFT = {"julian-now": 255, "soren-now": 0, "cassius-now": 0,
                 "julian-1978": 200, "julian-2008": 186, "soren-1978": 77, "soren-2008": 131, "cassius-1978": 102, "cassius-2008": 181}

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("start", nargs="?"); ap.add_argument("end", nargs="?"); ap.add_argument("out", nargs="?", help="output base (writes .mp4 + .webm)")
    ap.add_argument("--game", help="assets dir: build every clip the game ships"); ap.add_argument("--pano-1978-reid")
    ap.add_argument("--strips", help="dir for one frame strip per clip"); ap.add_argument("--frames-dir", help="dir to dump every frame (PNG) per clip")
    ap.add_argument("--strip"); ap.add_argument("--pano"); ap.add_argument("--pano-x", type=float, default=0.5)
    ap.add_argument("--fps", type=int, default=60); ap.add_argument("--frames", type=int, default=42)
    ap.add_argument("--hold", type=int, default=6); ap.add_argument("--land", type=int, default=6)
    ap.add_argument("--shutter", type=float, default=2.0); ap.add_argument("--ease", type=float, default=2.2); ap.add_argument("--fade", type=int, default=4)
    ap.add_argument("--seam", type=int, default=64); ap.add_argument("--punch", type=float, default=0.015); ap.add_argument("--bob", type=float, default=6)
    ap.add_argument("--exec-left", type=int, default=120, help="leftmost x of the exec (and chair) in the start plate")
    ap.add_argument("--exec-right", type=int, default=720, help="rightmost x of the exec in the end plate")
    ap.add_argument("--margin", type=int, default=40)
    ap.add_argument("--json", help="write the per-clip report here")
    o = ap.parse_args()
    if o.game and not o.pano_1978_reid:  # Reid's 1978 room painted as one empty pano (the only exec room with one so far)
        o.pano_1978_reid = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "art-src", "whip", "reid-1978-pano.jpg")
    jobs = game_jobs(o.game, o.pano_1978_reid) if o.game else [(os.path.basename(o.out), o.start, o.end, o.out, o.pano)]
    if not o.game and not (o.start and o.end and o.out): ap.error("START END OUT_BASE, or --game ASSETS")
    rep = {}
    for label, sp, ep, base, pano in jobs:
        S, E = load(sp), load(ep)
        oo = argparse.Namespace(**vars(o)); oo.pano = pano
        el = JOB_EXEC_LEFT.get(label.rsplit("-", 1)[0] if label[-2:] in ("-2", "-3") else label)
        if el is not None and o.game: oo.exec_left = el
        info = {"start": sp, "end": ep, "out": base}
        if pano:
            P = cv2.imread(pano); ms, ins = pano_fit(S, P, o.exec_left); me, ine = pano_fit(E, P, o.exec_left)
            info["pano_fit"] = {"start": [ms, ins], "end": [me, ine]}
        frames, r = render(S, E, oo); info.update(r)
        if r["both_poses_frames"]: raise SystemExit(label + ": both poses on screen in frames " + str(r["both_poses_frames"]))
        os.makedirs(os.path.dirname(base) or ".", exist_ok=True)
        encode(frames, base, o.fps)
        info["decoded"] = decoded_check(base, S, E)
        info["bytes"] = {x: os.path.getsize(base + "." + x) for x in ("mp4", "webm")}
        if o.strips: os.makedirs(o.strips, exist_ok=True); strip_sheet(frames, os.path.join(o.strips, label + ".jpg"), label=label)
        if o.strip: strip_sheet(frames, o.strip, label=label)
        if o.frames_dir:
            d = os.path.join(o.frames_dir, label); os.makedirs(d, exist_ok=True)
            for i, im in enumerate(frames): cv2.imwrite(os.path.join(d, "%02d.png" % i), im)
        rep[label] = info
        print(label, json.dumps({k: info[k] for k in ("travel_px", "middle", "peak_blur_px", "decoded", "bytes")} | ({"pano_fit": info["pano_fit"]} if pano else {})), flush=True)
    if o.json: open(o.json, "w").write(json.dumps(rep, indent=1))

if __name__ == "__main__":
    main()
