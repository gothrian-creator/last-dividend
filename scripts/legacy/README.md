# Retired scripts

## process_turn_clip.py (retired 2026-11-30, MG-11)

Turned an AI-generated chair-turn video into the game's turn clips (Mara's `turn-1978`, `turn-2008`, `turn-now`).
Retired because generated turn video kept failing the morph check: the body melts into the chair, the map warps and
the room changes between the start and end plates. The game owner rejects morphing and flipbook looks.

The chair turn is now a deterministic whip pan built from the real plates by `scripts/whip_turn.py`. Every frame is a
real still or a real still slid sideways and motion-blurred, so nothing can morph.

The clips it made are archived, not deleted, in `art-src/house-originals/turn-clips-ai-2026-11/mara/`. They are no longer
shipped and the game no longer references them. The raw generated videos stay in the mockups folder
(`/workspace/last-dividend/mockups/exec-rooms-2026-11-28/clips-raw/`). Kept here for reference only; nothing in the build runs it.
