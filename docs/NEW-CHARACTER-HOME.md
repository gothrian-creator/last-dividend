# New playable character: home, animations and street checklist

Use this for every new playable character, so each one gets the same full treatment as Mara.
The house screen is shared and data-driven: a new character needs new art and one config entry per home, not new layout code.

## 1. Era homes per rung
- [ ] Decide which rungs belong to which home (Mara: rungs 1-3 = 1978 Harbour Row, rungs 4-6 = 2008 The Pump House).
- [ ] The lead generates the art: one street plate per street stage (s1-s4) and one house layer per house stage (s0-s4), plus `-night` house layers if the home has a night stage.
- [ ] Style is locked: matte "Level 1", "80s larping as 20s". **No text in the art.**
- [ ] Size 720x1280, WebP, in `assets/house/erahome/`, named after the config prefixes (e.g. `plate-<key>-s1.webp`, `house-<key>-s0.webp`).
- [ ] Check every stage: rooms appear in the art at the stage the config says (`from`).

## 2. Home config (`LD.ERA_HOMES` in `index.html`, era-home module)
Add one entry per home:
- [ ] `id`, `exec` (the character's executive id), `rungs: [first, last]`, `year`, `name`.
- [ ] Art: `dir`, `plate`, `house`, `night` (true if night versions exist, shown at street stage 4).
- [ ] `streetX`: plate x where the street starts (the tap zone for the street caption).
- [ ] `beats`: street captions for stages 1-4 (`n` title, `t` text).
- [ ] `rooms`: for each room id (`water`, `air`, `power`, `food`): `from` (first house stage where the room is drawn) and `at` (chip centre in plate px per house stage). Include the **Not built** spot: a not-yet-drawn room uses its `at[from]` position, or give that earlier stage its own entry.
- [ ] Locked rooms (not open at this rung yet) use the same spots and show a dimmed lock chip "Opens at rung N".
- [ ] Room names: **one word each** (Mara: Table/Kitchen, Bed, Desk, Pantry). They come from the ladder room data (`short`/`name`).
- [ ] Level caps: `eraTop` (top level of each room in this home) and `roomCap` (rooms that top out lower, e.g. `power: 2`).
- [ ] Effects: the room effects and "at the door" lines come from the shared room rules; check they read right for the new rooms.
- [ ] Track names: the two era tracks in the top bar come from `LD.meterView(kind, rung)`; give the new character/era its own track names there.
- [ ] `leaveLabel` for the pre-run screen footer.

## 3. How the shared house screen picks it up
- The screen looks up the home with `LD.eraHomeConfig(exec, rung)`. If an entry matches, the cutaway home is used; otherwise the old hub.
- Top bar, chips, room bubble, icon buttons and layout are the same for every home. Do not hard-code a character or year in the layout code.
- The run screen shows all four room chips (drawn, "Not built" dashed, or locked). Tapping a chip opens the bubble next to it.
- The pre-run home (before "Find work") keeps its older layout and rung picker.

## 4. Ambient loops
- [ ] Home and street ambience (smoke, lights, fire, flicker) moves with **transform and opacity only**.
- [ ] Every loop is switched off under `prefers-reduced-motion: reduce`.
- [ ] Loops must not cover chips or make text hard to read.

## 5. Puppet animations (the character at the desk)
- [ ] Walk: the character's walk in/out and travel frames.
- [ ] Action hands: rest, dip/sign, pen hand for this character.
- [ ] Phone: the character's phone hand / phone on-off art and ring.
- [ ] Same matte Level 1 style, no text. Transform/opacity only, reduced motion respected.
- [ ] Check the art lines up on the Oppo and Samsung test phones and the tablet.

## 6. Street stage
- [ ] The street stage follows Collapse (stages 1-4) and the house stage follows landed upgrades.
- [ ] Tapping the street shows the stage caption from `beats`.
- [ ] Night (if `night: true`) appears at street stage 4.

## 7. Test matrix
- [ ] Sizes: 360x800, 412x915, 640x1000, 800x1150, 800x1280, 800x1130, 1280x800.
- [ ] `matrix.js`: both eras, all rungs, day and night, no bubble and every chip's bubble; pre-run screen unchanged.
- [ ] `popall.js`: every size x rung x cash low/high x day/night x every chip.
- [ ] `smoke3.js`: pre-run home, Find work, deal, card play.
- [ ] `buy3.js`: buy a room from the bubble, end the quarter, check the chips after.
- [ ] Pass means: no overlaps, bubble inside the screen and clear of its own chip, targets 44px or larger, buying works, no console errors.
- [ ] Look at screenshots critically before shipping, then check the live GitHub Pages build.
