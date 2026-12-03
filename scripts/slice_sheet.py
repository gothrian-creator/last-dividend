#!/usr/bin/env python3
"""Slice a 2x2 16:9 card-art contact sheet into 480x345 webp tiles.

Each sheet is 1280x720 (or similar) with a thin nearly-black gutter around and
between the four cells, in order TL, TR, BL, BR. ★2 cells also have a painted
ochre keyline just inside the gutter; that keyline is kept (it is part of the
art). ★3 cells are full-bleed: only the black gutter is trimmed.

The cell is then centre-cropped to 32:23 (the card-art window) and resized to
480x345.

Usage (from the repo root):
    python3 scripts/slice_sheet.py SHEET.jpg --ids talking,nocomment,objection,buryit \\
        --tier s2 --out assets/cardart
    python3 scripts/slice_sheet.py --from-log /workspace/lw/cardpool/art-log.txt \\
        --sheets /workspace/lw/cardpool/sheets --out assets/cardart
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from PIL import Image

TARGET = (480, 345)  # 32:23, 1.5x the 320x230 card-art window
S1_TARGET = (320, 230)
TIER_SIZE = {"s1": S1_TARGET, "s2": TARGET, "s3": TARGET}
# Outer gutters are a thin black frame, never more than this many pixels.
MAX_OUTER = 16
# True gutters are nearly black (luma 1–14). Dark painted backgrounds sit
# around 20–25 and must not be treated as gutter.


def _luma(p: tuple[int, ...]) -> float:
    return 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]


def _profile(im: Image.Image, axis: str) -> list[float]:
    w, h = im.size
    px = im.load()
    if axis == "row":
        return [sum(_luma(px[x, y]) for x in range(w)) / w for y in range(h)]
    return [sum(_luma(px[x, y]) for y in range(h)) / h for x in range(w)]


def _outer(arr: list[float], from_end: bool) -> int:
    """Walk in from the edge while we are still in the gutter.

    Sheets vary: some gutters are nearly black (luma 1–8), others are charcoal
    (luma 16–18). We stop at the first sharp rise (the ★2 keyline or the art).
    """
    n = len(arr)
    step = -1 if from_end else 1
    start = n - 1 if from_end else 0
    base = min(arr[start], arr[start + step], arr[start + 2 * step])
    if base > 24:
        return start + (1 if from_end else 0)
    i = start
    steps = 0
    while steps < MAX_OUTER:
        nxt = i + step
        if nxt < 0 or nxt >= n:
            break
        # A keyline or a bright art edge.
        if arr[nxt] > base + 25:
            break
        # We have left the gutter.
        if arr[nxt] > max(base + 8, 18):
            break
        i = nxt
        steps += 1
    return i + 1 if from_end else i


def _mid_band(arr: list[float], centre: int, window: int = 50) -> tuple[int, int]:
    """The charcoal band between the two cells.

    Find the darkest pixel near the centre, then expand while the luma stays
    close to that core. This ignores dark painted backgrounds (luma ~20+)
    that would swallow a simple threshold.
    """
    lo = max(0, centre - window)
    hi = min(len(arr) - 1, centre + window)
    core = min(range(lo, hi + 1), key=lambda i: arr[i])
    core_v = arr[core]
    limit = max(core_v + 8, 16)
    a = core
    while a > lo and arr[a - 1] <= limit:
        a -= 1
    b = core
    while b < hi and arr[b + 1] <= limit:
        b += 1
    if b - a + 1 < 3:
        return centre - 4, centre + 3
    return a, b


def cell_boxes(im: Image.Image) -> list[tuple[int, int, int, int]]:
    """Return TL, TR, BL, BR boxes as (x0, y0, x1, y1) exclusive on x1/y1."""
    row, col = _profile(im, "row"), _profile(im, "col")
    w, h = im.size
    top, bot = _outer(row, False), _outer(row, True)
    left, right = _outer(col, False), _outer(col, True)
    mx0, mx1 = _mid_band(col, w // 2)
    my0, my1 = _mid_band(row, h // 2)
    return [
        (left, top, mx0, my0),
        (mx1 + 1, top, right, my0),
        (left, my1 + 1, mx0, bot),
        (mx1 + 1, my1 + 1, right, bot),
    ]


def crop_window(im: Image.Image, box: tuple[int, int, int, int], size: tuple[int, int] | None = None, bias_x: float = 0.5, bias_y: float = 0.5) -> Image.Image:
    """Centre-crop a cell to 32:23 and resize. bias 0 = left/top, 1 = right/bottom."""
    if size is None:
        size = TARGET
    x0, y0, x1, y1 = box
    # Defensive: inset half a pixel of residual gutter by clamping
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    cw, ch = x1 - x0, y1 - y0
    if cw < 8 or ch < 8:
        raise ValueError(f"cell too small: {box}")
    target_aspect = size[0] / size[1]
    cell_aspect = cw / ch
    if cell_aspect > target_aspect:
        nw = ch * target_aspect
        x0 = x0 + (cw - nw) * bias_x
        x1 = x0 + nw
    else:
        nh = cw / target_aspect
        y0 = y0 + (ch - nh) * bias_y
        y1 = y0 + nh
    # Round inward so we don't pick up a leftover gutter pixel.
    ix0, iy0, ix1, iy1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
    tile = im.crop((ix0, iy0, ix1, iy1)).convert("RGB")
    return tile.resize(size, Image.Resampling.LANCZOS)


def save_webp(im: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=82, method=6)


def _dest_name(card_id: str, tier: str) -> str:
    return f"card-{card_id}.webp" if tier == "s1" else f"card-{card_id}-{tier}.webp"


def slice_sheet(sheet: Path, ids: list[str], tier: str, out: Path, dry: bool = False) -> list[Path]:
    if tier not in ("s1", "s2", "s3"):
        raise ValueError("tier must be s1, s2 or s3")
    if len(ids) != 4:
        raise ValueError("need exactly 4 ids, TL TR BL BR")
    im = Image.open(sheet).convert("RGB")
    boxes = cell_boxes(im)
    size = TIER_SIZE[tier]
    written = []
    for i, card_id in enumerate(ids):
        tile = crop_window(im, boxes[i], size=size)
        dest = out / _dest_name(card_id, tier)
        if not dry:
            save_webp(tile, dest)
        written.append(dest)
        print(f"  {card_id} {tier} {boxes[i]} {boxes[i][2]-boxes[i][0]}x{boxes[i][3]-boxes[i][1]} -> {dest.name} {tile.size}")
    return written


def content_box(im: Image.Image) -> tuple[int, int, int, int]:
    """The painted area of a full-frame single, trimming letterbox bars."""
    row, col = _profile(im, "row"), _profile(im, "col")
    top, bot = _outer(row, False), _outer(row, True)
    left, right = _outer(col, False), _outer(col, True)
    # If the "gutter" is huge we are looking at a letterbox; keep a wider box.
    w, h = im.size
    if bot - top < h * 0.5:
        top, bot = 0, h
    if right - left < w * 0.5:
        left, right = 0, w
    return left, top, right, bot


def slice_single(sheet: Path, card_id: str, tier: str, out: Path, dry: bool = False, bias_x: float = 0.5, bias_y: float = 0.5) -> Path:
    im = Image.open(sheet).convert("RGB")
    box = content_box(im)
    size = TIER_SIZE[tier]
    tile = crop_window(im, box, size=size, bias_x=bias_x, bias_y=bias_y)
    dest = out / _dest_name(card_id, tier)
    if not dry:
        save_webp(tile, dest)
    print(f"  {card_id} {tier} SINGLE {box} {box[2]-box[0]}x{box[3]-box[1]} -> {dest.name} {tile.size}")
    return dest


def parse_log(log_path: Path) -> list[tuple[str, str, str, list[str]]]:
    """Lines like: X-A1 s2 HASH.jpg talking nocomment objection buryit (notes)"""
    rows = []
    for line in log_path.read_text(encoding="utf-8").splitlines():
        m = re.match(
            r"^(X-A[1-6])\s+(s2|s3)\s+([0-9a-f]{64}\.jpg)\s+([a-z0-9]+)\s+([a-z0-9]+)\s+([a-z0-9]+)\s+([a-z0-9]+)\b",
            line,
        )
        if not m:
            continue
        batch, tier, fn, a, b, c, d = m.groups()
        rows.append((batch, tier, fn, [a, b, c, d]))
    return rows


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("sheet", nargs="?", type=Path)
    ap.add_argument("--ids", help="comma-separated TL,TR,BL,BR ids")
    ap.add_argument("--tier", choices=["s1", "s2", "s3"])
    ap.add_argument("--single", action="store_true", help="treat SHEET as one full-frame painting, not a 2x2")
    ap.add_argument("--bias-x", type=float, default=0.5)
    ap.add_argument("--bias-y", type=float, default=0.5)
    ap.add_argument("--out", type=Path, default=Path("assets/cardart"))
    ap.add_argument("--from-log", type=Path)
    ap.add_argument("--sheets", type=Path, default=Path("/workspace/lw/cardpool/sheets"))
    ap.add_argument("--dry", action="store_true")
    args = ap.parse_args()
    if args.from_log:
        rows = parse_log(args.from_log)
        if not rows:
            print("no X-A s2/s3 lines in", args.from_log, file=sys.stderr)
            return 1
        for batch, tier, fn, ids in rows:
            sheet = args.sheets / fn
            if not sheet.exists():
                print("missing sheet", sheet, file=sys.stderr)
                return 1
            print(f"{batch} {tier} {fn[:16]}… {ids}")
            slice_sheet(sheet, ids, tier, args.out, dry=args.dry)
        return 0
    if not (args.sheet and args.ids and args.tier):
        ap.error("pass SHEET --ids --tier, or --from-log")
    ids = [s.strip() for s in args.ids.split(",") if s.strip()]
    if args.single:
        if len(ids) != 1:
            ap.error("--single needs exactly one id")
        slice_single(args.sheet, ids[0], args.tier, args.out, dry=args.dry, bias_x=args.bias_x, bias_y=args.bias_y)
    else:
        slice_sheet(args.sheet, ids, args.tier, args.out, dry=args.dry)
    return 0


if __name__ == "__main__":
    sys.exit(main())
