#!/usr/bin/env python3
"""Build the standalone Last Dividend index.html from split source files.

Usage (from the repo root or anywhere):
    python3 /workspace/last-dividend-v3/scripts/build.py
    python3 /workspace/last-dividend-v3/scripts/build.py --out /path/to/index.html

The default output is /workspace/last-dividend-v3/dist/index.html.
Pass --pages to also copy into /workspace/last-dividend-pages/index.html
(does not commit or push).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
DIST = ROOT / "dist"
JS_NAMES = [
    "viewport.js",
    "rng.js",
    "data.js",
    "game.js",
    "world.js",
    "meta.js",
    "rivals.js",
    "fy.js",
    "house.js",
    "dev-boot.js",
    "house-view.js",
    "eras.js",
    "lore.js",
    "missions.js",
    "worldmap-data.js",
    "assets.js",
    "render.js",
    "desk.js",
    "bunker.js",
    "fy-render.js",
    "seated.js",
    "office-data.js",
    "office.js",
    "recap.js",
    "ladder.js",
    "ladder-boss.js",
    "ladder-ui.js",
    "ui.js",
]
PAGES = Path("/workspace/last-dividend-pages/index.html")


def deal_art_manifest() -> str:
    """Card art present on disk for the 1978 ladder deals (assets/deals/1978/<id>.webp). Only listed ids are requested,
    so a missing painting falls back to the text card without a 404."""
    d = ROOT / "assets" / "deals" / "1978"
    ids = sorted(p.stem for p in d.glob("*.webp")) if d.exists() else []
    d8 = ROOT / "assets" / "deals" / "2008"
    ids8 = sorted(p.stem for p in d8.glob("*.webp")) if d8.exists() else []
    dn = ROOT / "assets" / "deals" / "now"
    idsn = sorted(p.stem for p in dn.glob("*.webp")) if dn.exists() else []
    return "LD.DEAL_ART_1978 = " + json.dumps(ids) + ";LD.DEAL_ART_2008 = " + json.dumps(ids8) + ";LD.DEAL_ART_NOW = " + json.dumps(idsn) + ";"


def ladder_art_manifest() -> str:
    """Ladder art present on disk: home plates and windows (assets/ladder), the rung 2-3 boss sprites and rooms
    (assets/fight). The game uses each one only when listed, with stand-ins otherwise, so art can land later."""
    names = []
    ld = ROOT / "assets" / "ladder"
    if ld.exists():
        names += [p.stem for p in ld.glob("*.webp")]
    fd = ROOT / "assets" / "fight"
    for pat in ("opp-loomis-*.webp", "opp-ike-*.webp", "room-books.webp", "opp-ward-*.webp", "opp-iris-*.webp", "opp-rao-*.webp", "opp-solis-*.webp", "opp-nightdesk-*.webp", "opp-vale-*.webp"):
        names += [p.stem for p in fd.glob(pat)]
    # MG-23 Step 1: two-layer place plates (assets/fight/away/<place>-bg.webp + -fg.webp), listed as away-<stem>
    ad = fd / "away"
    if ad.exists():
        names += ["away-" + p.stem for p in ad.glob("*.webp")]
    return "LD.LADDER_ART_FILES = " + json.dumps(sorted(set(names))) + ";"


DEV_SRC = ROOT / "src" / "dev" / "devmenu.js"


def build_dev_assets() -> str:
    """The lazy dev menu: src/dev/devmenu.js is copied to assets/dev/devmenu.js (loaded only when the dev menu is on), plus assets/dev/manifest.json,
    a list of every image under assets/ for the plate viewer. Returns a short content hash that dev-boot.js appends to the script URL."""
    out = ROOT / "assets" / "dev"
    out.mkdir(parents=True, exist_ok=True)
    code = DEV_SRC.read_bytes()
    ver = hashlib.md5(code).hexdigest()[:8]
    (out / "devmenu.js").write_bytes(code)
    root = ROOT / "assets"
    files = []
    for p in sorted(root.rglob("*")):
        if p.is_file() and p.suffix.lower() in (".webp", ".png", ".jpg", ".jpeg", ".gif", ".svg") and p.relative_to(root).parts[0] != "dev":
            files.append([str(p.relative_to(root)), p.stat().st_size])
    (out / "manifest.json").write_text(json.dumps({"v": ver, "files": files}, separators=(",", ":")), encoding="utf-8")
    return ver


def build(out: Path) -> Path:
    parts = json.loads((ROOT / "scripts" / "shell-parts.json").read_text(encoding="utf-8"))
    css = (SRC / "css" / "style.css").read_text(encoding="utf-8")
    dev_ver = build_dev_assets()
    chunks = [parts["before_style"], "<style>", css, "</style>"]
    chunks.append(parts["between_style_and_first_script"])
    betweens = parts["between_scripts"]
    for i, name in enumerate(JS_NAMES):
        js = (SRC / "js" / name).read_text(encoding="utf-8")
        if name == "ladder.js":
            js += "\n" + deal_art_manifest() + "\n" + ladder_art_manifest()
        if name == "dev-boot.js":
            js += "\nLD.DEV_VER = " + json.dumps(dev_ver) + ";"
        chunks.append("<script>")
        chunks.append(js)
        chunks.append("</script>")
        if i < len(betweens):
            chunks.append(betweens[i])
    chunks.append(parts["after_last_script"])
    html = "".join(chunks)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    # Keep assets next to the built file when writing to dist/
    assets_src = ROOT / "assets"
    assets_dst = out.parent / "assets"
    if assets_src.exists() and assets_dst.resolve() != assets_src.resolve():
        if assets_dst.is_symlink() or assets_dst.exists():
            pass
        else:
            try:
                assets_dst.symlink_to(assets_src)
            except OSError:
                shutil.copytree(assets_src, assets_dst)
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=DIST / "index.html")
    ap.add_argument("--pages", action="store_true", help="also write last-dividend-pages/index.html")
    args = ap.parse_args()
    path = build(args.out)
    print("wrote", path, "bytes", path.stat().st_size)
    if args.pages:
        shutil.copy2(path, PAGES)
        print("copied to", PAGES)
    return 0


if __name__ == "__main__":
    sys.exit(main())
