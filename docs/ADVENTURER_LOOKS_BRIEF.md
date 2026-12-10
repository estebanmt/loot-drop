# New adventurer looks: art brief

This brief is for drawing **new looks for the adventurer**: new characters that replace the current one in every
pose, so players can choose who goes into the dungeon. The game code for choosing a look is **not built yet**. This
brief covers only the art and its data files. The art has to drop into the game later with **no layout or animation
changes**, so every rule under "Hard rules" is strict.

Read alongside:

- `docs/ADVENTURER_GRAPHICS.md`: how the adventurer is drawn, posed and dressed in loot (§2, §5, §6 above all).
- `docs/adventurer-sprites.json`: the current adventurer, the format and the reference for every rule below.
- `docs/adventurer-sprites-preview.png`: the current adventurer rendered. Columns: idle, walk, reach, strike, crouch,
  victory, kneel, fallen. Rows: plain (rooms), full Common loadout, full Legendary loadout, mixed tiers.
- `src/components/scene/adventurer-frames.ts` and `src/components/scene/colors.ts` (`TIER_COLORS`): the same data
  as the game uses it. Import from these (read-only) instead of copying numbers by hand.

---

## Looks to draw

<!-- Fill in before handing this over. One line per look: id, Spanish display name, short description. -->

| id | Name (es-CL, shown in the picker) | Description |
| --- | --- | --- |
| rogue | Pícara | Hooded rogue, hood up over short dark hair, a short cape and soft leather boots; the hood takes the helm letters and the cape the chest-armour letters |
| dwarf | Enano | Stocky bearded fighter, braided beard over the chest, bald head with a leather cap (the cap takes the helm letters) |
| adventuress | Aventurera | Female adventurer with a ponytail |
| automaton | Automata | A steampunk humanoid made of brass |
| monk | Monje | Bald and wearing a robe. Add the helm letters to the scalp. |
| knight | Escudera | Young squire in a padded tabard over a simple shirt, short bob haircut; the hair takes the helm letters, the tabard the chest-armour letters |
| ranger | Explorador | Wilderness scout with a wide-brimmed hat, a fur-collared jacket and tall laced boots; the hat brim takes the helm letters |
| lizard | Lagartija | Small lizardfolk adventurer with green-gold scales, a frilled crest and a tail poking out behind; the crest takes the helm letters, a sleeveless vest the chest armour |
| pirate | Corsaria | Swashbuckler with a bandana over curly hair, a loose striped shirt and turned-down boots; the bandana takes the helm letters |
| bard | Juglar | Traveling minstrel with a feathered beret, a puffed-sleeve doublet and pointed shoes; the beret takes the helm letters, the doublet the chest armour |

Suggestions, if the table is left empty (propose 4 and wait for approval before drawing): a ponytailed heroine, a
bearded dwarf-like fighter, a hooded rogue, a green-skinned orc brawler, a robed apprentice mage. Each must be an
**original character**: not a recreation, lookalike or parody of a character from an existing game, film or series
(DECISIONS L1). Don't name an existing franchise or character in image-generation prompts.

---

## Hard rules (the game depends on these)

### 1. Same poses, same frame sizes, same offsets

Every look has exactly these 8 frames, each with **the same `dx`, `dy`, width and height as the current
adventurer**. Positions are relative to the 13 × 21 box's top-left. The character faces right, and `.` is
transparent.

| Frame | Size (w × h) | dx, dy | Rightmost opaque box x | Top opaque box y |
| --- | --- | --- | --- | --- |
| `idle` | 13 × 21 | 0, 0 | 12 | 0 |
| `walk` | 16 × 21 | −1, 0 | ≤ 14 | ≥ 0 |
| `reach` | 18 × 19 | −1, 2 | **exactly 16** | ≥ 2 |
| `strike` | 21 × 21 | −3, 0 | ≤ 17 | ≥ 0 |
| `crouch` | 14 × 18 | −1, 3 | ≤ 12 | ≥ 3 |
| `victory` | 16 × 21 | 0, 0 | ≤ 15 | ≥ 0 |
| `kneel` | 13 × 17 | 0, 4 | ≤ 12 | ≥ 4 |
| `fallen` | 18 × 9 | −3, 12 | ≤ 14 | ≥ 12 |

- Every row of a frame has the frame's width; `dy + height = 21` for every frame, so the feet (the body, for
  `fallen`) touch the floor. Each frame's **bottom row must have opaque pixels**: no floating.
- `walk` alternates with `idle` for the walk cycle, so the two must line up (same head height and torso position).
  `walk` must fit the door's 16-wide opening, which its size already guarantees.
- `fallen` lies with the head on the **left**, as in the current art.

### 2. Reach just as far

In `reach` (kneeling at the chest, both arms out, no gear) the hands stop 1 px short of the chest. The game works
that position out from the frame, so the **rightmost opaque column must be box x 16** (the hands' outline) and the
hands must sit at the coordinates in rule 3.

### 3. Hands in the same spots (the sword and shield don't move)

The sword and shield are shared sprites drawn at fixed anchors (`GEAR_AT`). Every look uses the **same anchors and
the same gear sprites**: do not redraw or move the sword or shield. So every hand pixel (`g` or `G`) must be at
**exactly these box coordinates (x,y)**, no more and no fewer. The arms leading to them can be any shape.

| Frame | Hand pixels (`g`/`G`), box coordinates |
| --- | --- |
| `idle` | 1,14 2,14 11,14 1,15 2,15 11,15 |
| `walk` | 0,13 12,13 13,13 0,14 1,14 12,14 13,14 |
| `reach` | 11,11 14,11 15,11 10,12 11,12 12,12 14,12 15,12 10,13 11,13 12,13 |
| `strike` | 14,9 15,9 16,9 14,10 15,10 16,10 2,12 3,12 1,13 2,13 3,13 |
| `crouch` | 10,13 11,13 1,14 2,14 10,14 11,14 1,15 2,15 |
| `kneel` | 3,16 4,16 10,16 3,17 4,17 10,17 |
| `fallen` | 9,18 10,18 9,19 10,19 |
| `victory` | 13,1 14,1 13,2 14,2 1,14 2,14 1,15 2,15 |

Whether each one is `g` or `G` (light or shade) is free. Gear is drawn over the body in the order body → shield →
sword, so the shield hides part of the back arm: still draw the arm in full.

### 4. Slot letters (how loot shows on the character)

Loot recolours fixed letters (`SLOT_LETTERS`). Every look uses **the same letters with the same tier shades**:

| Slot | Letters (tier shade) | Where on the character |
| --- | --- | --- |
| `helm` | `H` (base), `I` (light), `J` (dark) | the top of the head: hair, hood, hat or cap (whatever a helm would cover) |
| `chestArmour` | `t` (base), `T` (dark) | the torso garment and sleeves |
| `gloves` | `g` (light), `G` (base) | every visible hand: only the pixels in rule 3 |
| `boots` | `k` (base), `K` (dark), `q` (light) | the feet / boots |
| `trinket` | `a` (gem) | **exactly one** pixel: an amulet, clasp or gem near the neck or chest |

- Each look sets its own **empty-slot colour** for every slot letter (the `default` field, pointing to a letter in
  its own palette), as the current adventurer does (empty helm = hair, empty gloves = skin).
- **Enough pixels to read:** in each frame every slot needs at least about 70 % of the current adventurer's count in
  that frame (current counts: helm 16–22, chest armour 15–47, boots 7–15, trinket exactly 1). A robe or a hood is
  fine as long as these letters cover it.
- **Empty-slot colours must not look like loot.** A full Common loadout turns every slot grey, and Uncommon turns it
  green. If a look's bare tunic is grey or green, finding armour won't show. Keep every empty-slot colour clearly
  apart from all 20 `TIER_COLORS` values (the validator flags any with an RGB distance under 60).

### 5. Palette and drawing style

- One palette per look: a letter → `#rrggbb` map. `o` is the outline and must be `#14101f` (the room's ink). Use
  any other single characters for the rest, light/base/dark per material as in the current art. Don't use `.`, and
  don't give the slot letters any other meaning. Keep it to about 24 letters at most.
- **Every letter used in a frame must be in the palette** (or be a slot letter whose default is), or it renders
  transparent with no error.
- Match the current art: a 1 px dark outline around the silhouette, flat colour with a light/base/dark ramp, no
  anti-aliasing, no dithering, no semi-transparent pixels, eyes on the right side of the face (facing right).
- It must read on the dark brick dungeon at 2× and 3× scale. Check it at 1× too: the silhouette alone should tell
  the looks apart.

### 6. Don't touch the game

No changes under `src/`, and none to `docs/adventurer-sprites.json`, its preview or `ADVENTURER_GRAPHICS.md`.
Wiring the looks into the game (a `Character` type, a picker, saving the choice) is a later step. Tools go under
`scripts/adventurer-art/`. Ask before adding a dependency; Playwright is already installed if you need to turn SVG
into PNG.

---

## Deliverables (per look)

```
docs/adventurers/
  <id>.json                 the look's data (format below)
  <id>-preview.png          same layout as docs/adventurer-sprites-preview.png
  source/<id>-*.png         the image-generation outputs used, kept for reference
scripts/adventurer-art/
  render.ts                 JSON → preview PNG (gear drawn at GEAR_AT with the shared GEAR sprites)
  validate.ts               every rule above; non-zero exit on failure
  (anything else you need: an image → grid converter, etc.)
docs/adventurers/README.md  the looks, how they were made, how to re-run render and validate
```

`<id>.json` follows `docs/adventurer-sprites.json`, but holds only what varies per look (gear, anchors and the
sword tip are shared and stay out):

```json
{
  "id": "rogue",
  "name": "Pícara",
  "description": "Hooded rogue with a short cape",
  "palette": { "o": "#14101f", "...": "#......" },
  "slotLetters": {
    "helm":        { "H": { "default": "h", "tier": "base" }, "I": { "default": "i", "tier": "light" }, "J": { "default": "j", "tier": "dark" } },
    "chestArmour": { "t": { "default": "t", "tier": "base" }, "T": { "default": "T", "tier": "dark" } },
    "gloves":      { "g": { "default": "s", "tier": "light" }, "G": { "default": "S", "tier": "base" } },
    "boots":       { "k": { "default": "k", "tier": "base" }, "K": { "default": "K", "tier": "dark" }, "q": { "default": "q", "tier": "light" } },
    "trinket":     { "a": { "default": "C", "tier": "gem" } }
  },
  "frames": {
    "idle":    { "dx": 0,  "dy": 0,  "rows": ["....13 wide...", "... 21 rows"] },
    "walk":    { "dx": -1, "dy": 0,  "rows": [] },
    "reach":   { "dx": -1, "dy": 2,  "rows": [] },
    "strike":  { "dx": -3, "dy": 0,  "rows": [] },
    "crouch":  { "dx": -1, "dy": 3,  "rows": [] },
    "victory": { "dx": 0,  "dy": 0,  "rows": [] },
    "kneel":   { "dx": 0,  "dy": 4,  "rows": [] },
    "fallen":  { "dx": -3, "dy": 12, "rows": [] }
  }
}
```

Only the tier shades in `slotLetters` must match; the `default` letters point into the look's own palette.

---

## Making the art with image generation (suggested pipeline)

An image model won't produce an exact 13 × 21 grid with exact hand pixels, so treat its output as **reference**.
The final art is the strings, cleaned by hand. A workable order:

1. **Reference sheet.** Render the current adventurer's 8 poses from `adventurer-frames.ts` at a large whole-number
   scale (e.g. 16× nearest-neighbour) on a flat background, with no gear. This is the pose and proportion
   reference to give the model.
2. **Concept.** Ask the model to redraw that sheet as the new look: same poses, same proportions, same facing,
   16-bit pixel-art style, 1-pixel dark outline, flat colours, no anti-aliasing, flat background. Iterate until the
   idle reads well. Save every image you use under `docs/adventurers/source/`.
3. **Palette.** Pick ~14–20 colours from the concept and arrange them into light/base/dark ramps per material. Pick
   the empty-slot colours here and check them against `TIER_COLORS` (rule 4).
4. **Idle first.** Snap the concept's idle onto the 13 × 21 grid (sample cell centres, map each to the nearest
   palette colour), then clean by hand: outline, eyes, slot letters, hands at rule 3's pixels. Get it approved by
   eye in a preview before moving on.
5. **The other 7 poses.** Use the model's poses as a guide, but starting from the **current adventurer's frame
   strings** and repainting them is often faster and keeps the hands, feet and extents right. Do `walk` right after
   `idle` and check they line up.
6. **Validate and render** after every change; compare `<id>-preview.png` beside
   `docs/adventurer-sprites-preview.png` (same layout, so differences in scale or position stand out).

---

## validate.ts must check

1. 8 frames, named as above, each with the dx, dy, width and height of rule 1; every row the frame's width.
2. Each frame's bottom row has an opaque pixel; rightmost opaque column and top row within rule 1's table
   (`reach` exactly 16).
3. Hand pixels (`g`/`G`) exactly at rule 3's coordinates in every frame, no more and no fewer.
4. Slot letters: same letters and tier shades as `SLOT_LETTERS`; each `default` exists in the palette; exactly one
   `a` per frame; per-frame slot pixel counts ≥ 70 % of the current adventurer's (print both).
5. `o` = `#14101f`; every character in every frame has a colour both with no loot and with a full loadout (the same
   check as `scene.test.tsx`).
6. Warnings (not failures): empty-slot colours within RGB distance 60 of a tier colour; palette over 24 letters;
   opaque pixels touching transparency with no `o` between (open outline), listed by frame and position.

Run it against `docs/adventurer-sprites.json` too: the current adventurer must pass, which proves the checks are
right.

---

## Done when

Each look in the table has its JSON, its preview and its sources; `validate.ts` passes for every look and for the
current adventurer. Then stop and show the previews for review (one image with every look's plain idle side by
side helps). Don't commit unless asked.
