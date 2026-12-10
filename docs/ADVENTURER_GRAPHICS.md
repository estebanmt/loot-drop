# The adventurer and the loot he wears: technical reference

How the adventurer is drawn and animated, how the seven loot items sit on him, and how big every piece is, so the
graphics can be redrawn without breaking the game. Updated on 2026-12-09 for the 13 × 21 redesign
(`docs/adventurer-sprites.json`, previewed in `docs/adventurer-sprites-preview.png`).

All the art is **pixel art drawn in code** (DECISIONS L1): there are no image files. Every sprite is an array of
strings, one character per pixel, and a palette maps characters to colours.

**Source of truth.** The adventurer's pixels, palette, slot letters, gear sprites and gear anchors are drawn in
`docs/adventurer-sprites.json` and copied exactly into `src/components/scene/adventurer-frames.ts`. Redraw in the
JSON, then copy the strings across; don't hand-edit one without the other.

---

## 1. Sizes at a glance

All sizes are in **sprite pixels** (one character in a sprite string). The screen multiplies them by a whole-number
scale (see §3).

| Piece | Size (w × h) | Where it is defined | Constant |
| --- | --- | --- | --- |
| Room / scene | 112 × 70 | `src/components/scene/room-background.tsx` | `SCENE`, floor at `FLOOR_Y = 56` |
| Adventurer box (the idle frame) | 13 × 21 | `src/components/scene/adventurer-frames.ts` | `ADVENTURER_SIZE` |
| Adventurer frames | 13–21 × 9–21, each with its own `dx`, `dy` (table in §5.3) | `adventurer-frames.ts` | `ADVENTURER_FRAMES` |
| Sword, held upright | 7 × 12 | `adventurer-frames.ts` | `GEAR.swordUp` |
| Sword, held forward | 12 × 7 | `adventurer-frames.ts` | `GEAR.swordRight` |
| Shield, worn | 8 × 9 | `adventurer-frames.ts` | `GEAR.shield` |
| Item icon (all 7 slots) | 10 × 10 | `src/components/scene/item-icon.tsx` | `ITEM_SIZE = 10` |
| Item icon with glow | 14 × 14 (2 px padding each side) | `item-icon.tsx` (`ItemIcon glow`) | `pad = 2` |
| Chest | 16 × 10 | `src/components/scene/chest.tsx` | `CHEST_SIZE` |
| Door | 20 × 26 (a 16 × 24 opening) | `src/components/scene/door.tsx` | `DOOR_SIZE`, at `DOOR` in `room-layout.ts` (x 88, 4 px from the right edge) |

The seven slots, in room order (`src/lib/items/names.ts`, `SLOTS`):
`weapon`, `offHand`, `helm`, `chestArmour`, `gloves`, `boots`, `trinket`.

---

## 2. How a sprite is drawn

`src/components/scene/sprite.tsx` holds the whole rendering model.

```ts
export type Palette = Readonly<Record<string, string>>;

// A sprite is rows of palette letters. Any letter that is missing from the palette, or mapped to "", is
// transparent. "." is used for transparent by convention.
const TORCH_FLAME = [".f.", "fFf", "FyF", ".F."];
<Sprite rows={TORCH_FLAME} palette={{ f: "#ffb347", F: "#ff7b25", y: "#fff1a8" }} x={10} y={20} />
```

`Sprite` walks each row and emits **one `<rect>` per horizontal run of the same letter**, inside a
`<g shapeRendering="crispEdges">`. `x`/`y` are the top-left corner in the parent SVG's units, which are sprite
pixels inside a scene. `px` (default 1) only matters when you draw outside a pixel-unit SVG.

```tsx
// Simplified from sprite.tsx
rows.forEach((row, ry) => {
  let start = 0;
  for (let rx = 1; rx <= row.length; rx++) {
    if (rx === row.length || row[rx] !== row[start]) {
      const color = palette[row[start]];
      if (color) rects.push(<rect x={x + start * px} y={y + ry * px} width={(rx - start) * px} height={px} fill={color} />);
      start = rx;
    }
  }
});
```

What this means for the art:

- **The letter carries meaning, not only colour.** Swapping a palette entry recolours every pixel that uses that
  letter. This is how loot is "worn" (§6.1). Two regions that share a colour today but must recolour independently
  need different letters (the helm's `H I J` against the hair's `h i j`, for example).
- Sprites have no alpha and no anti-aliasing: each pixel is one solid colour or transparent. Soft effects (tier
  halos) come from SVG filters (`GlowFilter`), not from the pixels.
- To show a sprite on its own (HUD, labs), wrap it in `PixelSvg`, whose `viewBox` is in sprite pixels and whose
  `pixel` prop sets the CSS pixels per sprite pixel. `Adventurer` (in `adventurer.tsx`) does this for him, sized to
  the frames the pose shows (`frameBounds`), since frames reach outside the 13 × 21 box:

```tsx
// adventurer.tsx, simplified
const b = frameBounds(POSE_FRAMES[pose]);           // e.g. reach: x −1…17, y 0…21
<PixelSvg width={b.x1 - b.x0} height={b.y1 - b.y0 + 1} pixel={pixel} label={label}>
  <AdventurerSprite pose={pose} x={-b.x0} y={1 - b.y0} />   {/* 1 px headroom for the idle bob */}
</PixelSvg>
```

---

## 3. Coordinates, scale and where the adventurer stands

The room is a 112 × 70 SVG `viewBox`. `RoomScene` (`src/components/scene/room-scene.tsx`) scales it by a **whole
number** so every sprite pixel is the same number of screen pixels (`pixelScale` in
`src/lib/viewport/geometry.ts`):

```ts
// fit = "contain": the biggest integer scale that fits the box
const raw = Math.floor(Math.min(box.width / 112, box.height / 70));
```

On a 390 px wide phone that gives 3× (one sprite pixel = 3 × 3 CSS pixels, the adventurer's box is 39 × 63 CSS
pixels); large desktop boxes reach 6–8×. Detail finer than one sprite pixel can't be shown, so design at 1× and
check at 2–4×.

**Every position is the box's top-left**, not a frame's. A frame is drawn at (box x + `dx`, box y + `dy`), and gear
at (box x + anchor x, box y + anchor y).

Positions in the room (`src/components/scene/room-layout.ts`), all scene pixels, x = the box's left edge. They are
computed from the frame data, so they follow a redraw:

| Name | x | Rule |
| --- | --- | --- |
| `SCENE_X.entry` | −20 | `-FRAMES_RIGHT - 2`: the furthest any frame reaches right of the box is 18 (the strike), so every frame, and the fighter's upright sword in the boss room (x 10–16), starts at least 2 px off screen |
| `SCENE_X.idle` | 22 | waiting beside the chest: his front (box x 12) at x 34, 13 px short of the chest, as before the redesign |
| `SCENE_X.chest` | 30 | `CHEST.x - 1 - reach.x1`: the reach frame's hands (rightmost pixel at box x 16) end at x 46, 1 px short of the chest's left edge (x 48) |
| `SCENE_X.door` | 91 | centred on the 20-wide door at x 88 (`DOOR.x + floor((20 − 13) / 2)`); even the walk frame (box x −1 to 14) fits in the 16-wide opening |

The adventurer's feet stand on the floor: **y = `FLOOR_Y − ADVENTURER_SIZE.height` = 35** (the box's top). In the
boss room this is `FIGHTER_Y`. The fight stands him at `STAND_X = 22` and steps him up to `strikeX(box.x)` (§7.2).

---

## 4. Two adventurers: plain in rooms, dressed in the boss room

Both draw the same frames from `adventurer-frames.ts`:

| Component | File | Used in | Wears loot? | Poses |
| --- | --- | --- | --- | --- |
| `AdventurerSprite` / `Adventurer` | `adventurer.tsx` | rooms 1–7, art-style kit, chest lab | **No**: `PLAIN_PALETTE`, every slot letter at its default | `idle`, `walk`, `reach` |
| `Fighter` | `fighter.tsx` | boss room, boss lab | **Yes**, from a `Loadout` (`wornPalette`, gear sprites) | all eight: `idle`, `walk`, `reach`, `strike`, `crouch`, `victory`, `kneel`, `fallen` |

```ts
// src/components/scene/boss-fight.ts
export type Loadout = Readonly<Record<Slot, Tier | null>>;   // null = slot left empty (wrong answer / timeout)
```

In rooms 1–7 the items found so far are shown only in the HUD inventory, not on him. Since `Fighter` now has the
`reach` pose, dressing him room by room only needs `room-scene.tsx` to draw a `Fighter` with the run's loadout so
far (§9.4).

(`src/components/design-lab/art-style/pixel.tsx`, the step-10 style comparison, has its own frozen drawing of the
old 12 × 14 adventurer. It is a record of that comparison and doesn't use these frames.)

---

## 5. Anatomy of the adventurer (13 × 21, facing right)

### 5.1 Palette

`ADVENTURER_PALETTE` in `adventurer-frames.ts`. Each material has light / base / dark letters; `o` is the outline
around everything.

| Letter | Colour | Part |
| --- | --- | --- |
| `o` | `#14101f` | outline |
| `i` / `h` / `j` | `#96592a` / `#6b3f1d` / `#482612` | hair light / base / dark |
| `s` / `S` | `#f1c27d` / `#de9655` | skin / skin shade |
| `e` | `#1b1b2f` | eye |
| `C` / `c` / `d` | `#d64e62` / `#b23a48` / `#7e1e2e` | scarf light / base / dark |
| `t` / `T` | `#2f9e8f` / `#22756a` | tunic / tunic shade |
| `b` | `#7a4a1e` | belt |
| `y` | `#f6d04d` | buckle |
| `p` / `P` | `#3d3a5c` / `#25243c` | trousers / trousers shade |
| `q` / `k` / `K` | `#6b3f1d` / `#4a2c17` / `#30180c` | boots light / base / dark |

**Slot letters** (`SLOT_LETTERS`): the letters loot recolours. When the slot is empty each takes the colour of its
`default` palette letter; when filled, the `tier` colour of the item (`TIER_COLORS`, §6.1).

| Slot | Letter | Empty: colour of | Filled: tier colour | Part |
| --- | --- | --- | --- | --- |
| `helm` | `H` / `I` / `J` | `h` / `i` / `j` | `base` / `light` / `dark` | the top of the hair |
| `chestArmour` | `t` / `T` | `t` / `T` | `base` / `dark` | the tunic |
| `gloves` | `g` / `G` | `s` / `S` | `light` / `base` | the hands |
| `boots` | `k` / `K` / `q` | `k` / `K` / `q` | `base` / `dark` / `light` | the boots |
| `trinket` | `a` | `C` | `gem` | the amulet knot on the scarf |

### 5.2 The grid

The idle frame is the box itself (13 × 21, `dx = dy = 0`):

```
    x 0123456789012
y 0   .....ooooo...      HEAD   rows 0–8
  1   ...ooJHHIHo..        (H I J: helmet-able hair, rows 1–3)
  2   ..oJHHHHHIHHo
  3   ..oHHIHHIHIo.
  4   .ojjhhjjhjhjo        (h i j: hair that a helm leaves alone)
  5   .ojjhjssjsjjo
  6   ..osjsesseso.        (eyes e at x6 and x9: he looks right)
  7   ..ojSsssssso.
  8   ...ooSsssso..
  9   ..occCoooco..      BODY   rows 9–15
 10   ..oTccCaCdo..        (a = amulet knot at x7, y10)
 11   .oTttTdddcto.
 12   .ottTtttccto.
 13   oTtoTttttToto
 14   oggobbbbybogo        (g = hands: x1–2 back, x11 front, rows 14–15; belt b, buckle y)
 15   oggoTtttPtogo
 16   .oooPPPppPoo.      LEGS   rows 16–20
 17   ...oppPoPpo..
 18   ..oPppooPpo..
 19   ..oKkK.oKkK..        (k K: boots, rows 19–20)
 20   ..KkkK.oKkkK.
```

### 5.3 Frames

Every pose is a whole drawing (no bands or pixel patches any more), with its own size and offset from the box:

| Frame | Size | dx, dy | Notes |
| --- | --- | --- | --- |
| `idle` | 13 × 21 | 0, 0 | the box |
| `walk` | 16 × 21 | −1, 0 | stride; swapped with `idle` for the walk cycle |
| `reach` | 18 × 19 | −1, 2 | crouched, both arms out (hands at box x 10–16, y 10–13); no gear |
| `strike` | 21 × 21 | −3, 0 | front arm thrust forward to box x 17 |
| `crouch` | 14 × 18 | −1, 3 | |
| `victory` | 16 × 21 | 0, 0 | front arm raised to box y 0 |
| `kneel` | 13 × 17 | 0, 4 | |
| `fallen` | 18 × 9 | −3, 12 | lying down, head on the left |

`dy + height = 21` for every frame, so the feet (or the body, for `fallen`) rest on the floor. A unit test enforces
this and that every row in a frame has the frame's width.

```ts
// adventurer-frames.ts
export interface Frame { readonly rows: readonly string[]; readonly dx: number; readonly dy: number }

// adventurer.tsx: one frame drawn for a box at (x, y)
export function FrameSprite({ frame, palette, x, y, className }) {
  return <Sprite rows={frame.rows} palette={palette} x={x + frame.dx} y={y + frame.dy} className={className} />;
}
```

Keep the slot letters in place in every new frame (`H I J` on the helm area, `t`/`T` on the torso, `g`/`G` on every
visible hand, `k K q` on the feet, `a` on the scarf knot). A pose without a `g` pixel shows no gloves.

---

## 6. How the loot fits on him

Equipment works two ways: five slots **recolour** the body, two slots are **separate sprites** drawn with the body.

### 6.1 Recoloured slots (helm, chest armour, gloves, boots, trinket)

`wornPalette(loadout)` in `fighter.tsx` follows `SLOT_LETTERS`: it starts from the palette and gives every slot
letter its tier colour, or its default's colour when the slot is empty. `PLAIN_PALETTE` (the rooms' adventurer) is
the same with every slot empty.

```ts
export function wornPalette(loadout: Loadout): Palette {
  const p: Record<string, string> = { ...ADVENTURER_PALETTE };
  for (const [slot, letters] of Object.entries(SLOT_LETTERS)) {
    const tier = loadout[slot];
    for (const [letter, { default: from, tier: shade }] of Object.entries(letters))
      p[letter] = tier ? TIER_COLORS[tier][shade] : ADVENTURER_PALETTE[from];
  }
  return p;
}
```

| Slot | Letters | Pixels on the idle frame |
| --- | --- | --- |
| `helm` | `H I J` | rows 1–3 |
| `chestArmour` | `t T` | rows 10–15 (the tunic around the scarf, belt and arms) |
| `gloves` | `g` (and `G` in other poses) | (1–2, 14–15) and (11, 14–15) |
| `boots` | `k K` (and `q` in other poses) | rows 19–20 |
| `trinket` | `a` | (7, 10) |

Tier colours:

```ts
// colors.ts
export const TIER_COLORS = {
  common:    { base: "#a1a1aa", light: "#e4e4e7", dark: "#52525b", gem: "#d4d4d8" },
  uncommon:  { base: "#22c55e", light: "#86efac", dark: "#166534", gem: "#bbf7d0" },
  rare:      { base: "#3b82f6", light: "#93c5fd", dark: "#1e3a8a", gem: "#dbeafe" },
  epic:      { base: "#a855f7", light: "#d8b4fe", dark: "#581c87", gem: "#f5d0fe" },
  legendary: { base: "#f97316", light: "#fdba74", dark: "#9a3412", gem: "#fff7c2" },
};
```

A worn helm has **the same shape as the hair**: only the colour changes. Every helm, whatever its tier or name,
looks the same on him. The same goes for armour, gloves, boots and amulet. Giving gear its own shape needs overlay
sprites (§9.3).

### 6.2 Drawn slots (weapon and off-hand)

```ts
// adventurer-frames.ts. Letters: l light · m main · d dark · g gem · r grip (brown #6b3f1d) · o outline (ink #14101f)
GEAR.swordUp     // 7 × 12: tip at the top, blade, crossguard with gem (row 6), grip, pommel
GEAR.swordRight  // 12 × 7: pommel and grip on the left, crossguard with gem at x 5, tip on the right
GEAR.shield      // 8 × 9: heater shield, gem in the middle

// fighter.tsx
export const gearPalette = (tier: Tier): Palette => {
  const c = TIER_COLORS[tier];
  return { l: c.light, m: c.base, d: c.dark, g: c.gem, r: "#6b3f1d", o: ROOM_COLORS.ink };
};
```

An empty `weapon` or `offHand` slot draws nothing (bare hands, no shield).

**Anchors per pose.** `GEAR_AT` gives the top-left corner of each gear sprite **relative to the box's top-left (not
the frame's)**, and which sword sprite to use. `null` means nothing is drawn in that pose.

| Pose | Sword (x, y, sprite) | Shield (x, y) |
| --- | --- | --- |
| `idle` | (10, 6, up) | (−4, 9) |
| `walk` | (10, 6, up) | (−4, 9) |
| `reach` | none | none |
| `strike` | (13, 6, right) | (−5, 9) |
| `crouch` | (9, 10, right) | (−4, 11) |
| `victory` | (11, −10, up) | (−4, 9) |
| `kneel` | (10, 8, up) | (−4, 11) |
| `fallen` | (15, 14, right) | (−10, 12) |

Gear sticks out of the box (negative x/y, or past x 13): the box is the body's, not the drawing's. Leave room for
it near edges: the fighter's drawing spans x −5 to 24 in `strike`, −10 to 26 in `fallen`, and y −10 in `victory`.

**Layer order** (back to front): body → shield → sword. The shield is held in front of him and covers his back arm.
(`docs/adventurer-sprites.json` still says shield, body, sword in `layerOrder`; the code follows the later decision to
draw the shield in front.)

```tsx
// Fighter (fighter.tsx), simplified
<g transform={flip} opacity={opacity} filter={filter}>
  <FrameSprite frame={ADVENTURER_FRAMES[pose]} palette={wornPalette(loadout)} x={rx} y={ry} />
  {loadout.offHand && at.shield && <Sprite rows={GEAR.shield} palette={gear(loadout.offHand)} x={rx + at.shield[0]} y={ry + at.shield[1]} />}
  {loadout.weapon && at.sword && <Sprite rows={at.sword[2] === "up" ? GEAR.swordUp : GEAR.swordRight} palette={gear(loadout.weapon)} x={rx + at.sword[0]} y={ry + at.sword[1]} />}
</g>
```

Composites (body letters as in §5; shield pixels `%`, sword pixels `+`, drawn under the shield here only so the body
shows; in the game the shield covers the body; `.` is a transparent pixel inside the
box, a space one outside it; the header gives x mod 10, `-` for negative x):

```
idle with sword and shield (x from -4, y from 0)
      x ----01234567890123456
    0       .....ooooo...
    1       ...ooJHHIHo..
    2       ..oJHHHHHIHHo
    3       ..oHHIHHIHIo.
    4       .ojjhhjjhjhjo
    5       .ojjhjssjsjjo
    6       ..osjsesseso.+
    7       ..ojSsssssso+++
    8       ...ooSsssso+++++
    9   %%%%%%occCoooco+++++
   10   %%%%%%oTccCaCdo+++++
   11   %%%%%oTttTdddc+++++++
   12   %%%%%ottTtttcc+++++++
   13   %%%%oTtoTttttTo+++++
   14   %%%%oggobbbbybog+++
   15    %%%oggoTtttPtog+++
   16     %%%oooPPPppPoo+++
   17      %%..oppPoPpo..+
   18       ..oPppooPpo..
   19       ..oKkK.oKkK..
   20       ..KkkK.oKkkK.

strike with sword and shield (x from -5, y from 0)
      x -----0123456789012345678901234
    0        .....ooooo...
    1        ...ooJHHIHo..
    2        ..oJHHHHHIHHo
    3        ..oHHIHHIHIo.
    4        .ojjhhjjhjhjo
    5        .ojjhjssjsjjo
    6        ..osjsesseso.     ++
    7        ..ojSsssssso.    ++++++
    8        ...ooSssssoooo++++++++++
    9   %%%%%ooTccCooocTTt++++++++++++
   10   %%%%oTTtTccCaCdTTTT++++++++++
   11   %%%%ottootTdddTooooooo++++++
   12   %%%%otoggottccTo..     ++
   13   %%%%oTGggotttTo...
   14   %%%%%oooobbybbo...
   15    %%%%%oTTttttppo..
   16     %%%oPPppPPPpppo.
   17      %oPppppooPPPpo.
   18       oPPpoo...oPPo.
   19      okkko.....okko.
   20     okqqo......okqqo
```

The upright sword's grip sits at (13, 14–15), its outline over the front hand's outline at x 12. In `strike` the grip
(x 15–16, y 9) continues the thrust arm, and the shield covers the back hand (`g`/`G` at box x 1–3, y 12–13). **When you redraw the arms, move the `GEAR_AT` anchors with the hands.**

`swordTip(pose, x, y)` gives the blade's tip in scene pixels, where effects start (a beam, a glint, the charge's
impact star). It takes any pose but `reach`:

```ts
// up:    [x + sx + 3,  y + sy]       (top-centre of the 7-wide sprite)
// right: [x + sx + 11, y + sy + 3]   (right end of the middle row)
```

If the sword sprite changes size, update `swordTip` to match: the boss fight's step-up distance follows it.

---

## 7. Animation

There are two systems: CSS keyframes for the rooms, and frame-by-frame JavaScript for the boss fight.

### 7.1 Rooms: CSS-driven (`adventurer.tsx`, `room-scene.tsx`, `src/app/globals.css`)

| Pose | Frames | How it moves |
| --- | --- | --- |
| `idle` | `idle` | `.scene-bob`: up 0.5 sprite px and back, 1.6 s ease-in-out, looping |
| `walk` | `idle` + `walk` stacked | `.scene-frame-a` / `.scene-frame-b` swap opacity every 200 ms (0.4 s cycle, `steps(1)`) |
| `reach` | `reach` | still (crouched, arms out at the chest) |

```css
/* globals.css */
.scene-bob { animation: scene-bob 1.6s ease-in-out infinite; }
@keyframes scene-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-0.5px); } }
.scene-frame-a { animation: scene-frame-a 0.4s steps(1) infinite; }
.scene-frame-b { animation: scene-frame-b 0.4s steps(1) infinite; }
@keyframes scene-frame-a { 0% { opacity: 1; } 50% { opacity: 0; } }
@keyframes scene-frame-b { 0% { opacity: 0; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .scene-bob, .scene-frame-b /* … */ { animation: none; }
  .scene-frame-a { animation: none; opacity: 1; }   /* only the first frame shows */
  .scene-frame-b { opacity: 0; }
}
```

Inside the room SVG, CSS lengths are SVG user units, so `-0.5px` means half a sprite pixel. That's the only motion
that isn't on the pixel grid.

The walk is two frames, both rendered all the time, with one hidden. Each is drawn at its own offset from the box
(`walk` starts 1 px left of it):

```tsx
// adventurer.tsx
if (pose === "walk" && animated) {
  body = (
    <>
      <FrameSprite frame={ADVENTURER_FRAMES.idle} palette={PLAIN_PALETTE} x={x} y={y} className="scene-frame-a" />
      <FrameSprite frame={ADVENTURER_FRAMES.walk} palette={PLAIN_PALETTE} x={x} y={y} className="scene-frame-b" />
    </>
  );
}
```

A longer walk cycle (say 4 frames) needs a new set of classes (`scene-frame-4a`…`d` with `steps(1)` and 25 %
keyframes) and the same change in `Fighter`.

**Moving across the room** is a CSS transition on a wrapping group, not part of the sprite. The room screen
(`src/components/game/room-screen.tsx`) only sets the target x, the pose and the duration at each phase
(`GAME_CONFIG.transitions`: walk to chest 350 ms, walk out 450 ms, walk in 400 ms):

```tsx
// room-scene.tsx
<g style={{ transform: `translateX(${scene.adventurerX}px)`, transition: `transform ${scene.moveMs}ms linear` }}>
  <AdventurerSprite pose={scene.pose} y={FLOOR_Y - ADVENTURER_SIZE.height} />
</g>
```

A room goes like this: walk in from `entry` (x −20) → `idle` at x 22 (bobbing) → `walk` to x 30 → `reach` while
the chest opens and the item rises → `walk` to the door at x 91.

**Facing left** mirrors the group around the **box's** centre (not the frame's), so a frame's overhang swaps sides
and gear mirrors with it (the shield ends up in front):

```ts
// adventurer.tsx, used by Fighter too
export const mirrorBox = (x: number) => `translate(${x * 2 + ADVENTURER_SIZE.width} 0) scale(-1 1)`;
```

### 7.2 Boss room: frame-by-frame (`boss-fight-frame.tsx`)

The fight is a **pure function of time**: `bossFightFrame({ plan, t, design, loadout, uid })` returns the SVG for
millisecond `t`, and `BossFightLayer` calls it on every `requestAnimationFrame`. Poses and positions are chosen in
code and rounded to whole pixels (`Fighter` rounds `x` and `y`).

Where he stands to strike follows the sword: `strikeX` puts the tip of the forward sword `TIP_GAP = 8` px before
the boss's box (5 px at the lunge's peak), so a longer sword or arm moves him back on its own.

```ts
// boss-fight-frame.tsx, simplified
export const STAND_X = 22;
export const TIP_GAP = 8;
export const strikeX = (bossX: number) => bossX - TIP_GAP - swordTip("strike", 0)[0];   // box.x − 32 today
const BOSS_LUNGE = 16;          // the boss's box reaches his upright sword's crossguard (box x 16)
export const KNOCKBACK = 16;

const near = strikeX(box.x);
if (t < B.approachMs) {                       // 300 ms: walk up to the strike position
  pose = "walk";
  advX = lerp(STAND_X, near, easeOut(prog(t, 0, B.approachMs)));
} else if (current && t - current.at < B.strikeLungeMs) {
  pose = "strike";                            // 140 ms lunge, 3 px forward and back, once per item
  advX = near + Math.round(3 * Math.sin((Math.PI * (t - current.at)) / B.strikeLungeMs));
}
if (plan.won && t >= plan.hitAt + 200) pose = "victory";      // sword raised
if (!plan.won && t >= plan.counterAt) bossX = box.x - Math.round(BOSS_LUNGE * lunge);
if (!plan.won && t >= plan.hitAt) {                           // knocked back 16 px, then lies down
  advX = near - Math.round(KNOCKBACK * easeOut(prog(t, plan.hitAt, plan.hitAt + 220)));
  pose = t - plan.hitAt > 200 ? "fallen" : "idle";
}
```

With the boss boxes of today (x 74 for the mimic to 83 for the skeleton) he strikes from x 42–51, and the fallen
pose's shield ends at x 16 or more. `scene.test.tsx` checks, for every boss, that `strikeX(box.x) > STAND_X` and
that the fallen shield stays at x ≥ 0 after the knockback.

Poses in the game: `walk`, `idle`, `strike`, `victory`, `fallen`. Only the boss lab
(`src/components/design-lab/boss/encounters.tsx`) uses `crouch` and `kneel`. The fighter has no idle bob. The walk
uses the same CSS two-frame swap (`animated` prop). With reduced motion the fight is a cross-fade from `idle` to
`victory`/`fallen` (fallen at `STAND_X − 4`).

Effects applied to the whole fighter, which a redesign gets for free:

```tsx
// Aura in the best worn tier's colour (grey #a1a1aa with no loot): an SVG halo filter
<GlowFilter id={`${uid}-aura`} color={auraColor} strength={0.8} />
<Fighter pose={pose} x={advX} loadout={loadout} filter={`url(#${uid}-aura)`} />

// A one-colour silhouette (afterimages, flashes in the lab): every letter, slot letters included, mapped to one colour
<Fighter pose="strike" x={advX} loadout={loadout} shadow="#ffffff" />
// flat(palette, color) = Object.fromEntries(Object.keys(palette).map((k) => [k, color]))
```

**Item rising over him on each strike.** The struck item's icon (10 × 10) appears above his head, rises 3 px in
150 ms and fades over the 230 ms strike:

```tsx
<ItemSprite slot={current.slot} tier={current.tier}
  x={Math.round(advX) + Math.round((ADVENTURER_SIZE.width - ITEM_SIZE) / 2)}   // + 2: icon x 2–11, centred on the head (x 2–12)
  y={FIGHTER_Y - ITEM_SIZE - 3 - Math.round(3 * easeOut(prog(t, current.at, current.at + 150)))}  // 3 px gap above the head
  animated={false} />
```

**The boss lab** (`encounters.tsx`) places its own effects from the same data: the clash's beam and the duel's
glint start at `swordTip`; the charge dashes to `box.x − swordTip("strike", 0)[0]` (tip at the boss's box) and its
impact star sits on the tip; the duel's slash runs at the strike tip's height, its speed lines at box y 3, 7 and
11, and its dash ends at `DUEL_END_X = 85` so the fallen pose's sword stays inside the room.

---

## 8. Item icons (10 × 10)

`ITEM_ROWS` in `item-icon.tsx`, one drawing per slot (not per item: every weapon is the same sword, coloured by
tier). Letters:

| Letter | Meaning | Colour |
| --- | --- | --- |
| `o` | outline | `#14101f` |
| `l` / `m` / `d` | metal light / main / dark | tier `light` / `base` / `dark` |
| `g` | gem | tier `light`, or tier `gem` (brighter) for Epic and Legendary |
| `r` | leather (grip, straps, soles) | `#7a4a1e` |
| `c` | chain (amulet) | `#cbd5e1` |
| `k` | helm visor slit | `#14101f` |

```ts
// The sword icon
weapon: [
  "....oo....",
  "...olmo...",
  "...olmo...",
  "...olmo...",
  "...olmo...",
  "...olmo...",
  ".oddggddo.",
  "...orro...",
  "...orro...",
  "...oddo...",
],
```

Other rules in `item-icon.tsx`:

- **Empty slot** (`tier = null`): faint silhouette, outline and chain `#7d7598`, everything else `#3b3452`.
- **Legendary**: three 1-px sparkles at (0, 1), (9, 8), (8, 0) twinkling (`.scene-twinkle`, 1.2 s). Keep those
  pixels transparent in your drawing, or move `SPARKLES`.
- **Glow**: `ItemIcon glow` adds 2 px of padding on every side (14 × 14 viewBox) for the `GlowFilter` halo
  (strength 1.5 on Legendary). `fly-to-slot.tsx` assumes this padding (`PAD = 2`).

Where icons appear and at what scale (CSS px = 10 × `pixel`, or 14 × `pixel` with glow):

| Place | File | `pixel` | On screen |
| --- | --- | --- | --- |
| Rising out of the chest | `reveal.tsx` (rests at `REVEAL_REST = (51, 32)` in the room) | room scale | 10 × scale |
| Over the adventurer per strike | `boss-fight-frame.tsx` | room scale | 10 × scale |
| HUD inventory, desktop list | `scene/hud.tsx` | 3 | 30 × 30 |
| HUD inventory, compact row | `scene/hud.tsx` | 2 | 20 × 20 |
| Inventory bar (glow on Epic+) | `game/inventory-bar.tsx` | 3, CSS-capped at 42 px wide | up to 42 × 42 |
| Plain result | `game/result-plain.tsx` | 2 | 20 × 20 |
| Flying from chest to HUD slot | `scene/fly-to-slot.tsx` | `round(from.width / 10)` | matches the room |
| Kit gallery / boss lab | `design-lab/…` | 4 / 2 | 40 / 20 |

`inventory-bar.tsx`'s `max-w-[42px]` is `(10 + 2 × 2) × 3`. Update it if `ITEM_SIZE` changes.

**The icon and the worn look are separate.** Redrawing `ITEM_ROWS` changes the icons only. The adventurer's look
comes from §6.

---

## 9. Recipes for the redesign

### 9.1 Redraw within the current frames (no layout code changes)

1. Redraw in `docs/adventurer-sprites.json`, then copy the strings into `adventurer-frames.ts` exactly. Both the
   plain adventurer and the fighter read them, so there is one copy in code.
2. Keep every row of a frame the frame's width, and `dy + rows.length = 21`.
3. Keep the slot letters on the parts they dress (§5.1), and update `GEAR_AT` if the hands move.
4. Change colours in `ADVENTURER_PALETTE`. Any new letter needs an entry (or a `SLOT_LETTERS` entry), or it renders
   transparent without an error; the unit test below catches it.
5. Redraw `ITEM_ROWS` within 10 × 10 using only the letters in §8, or add letters to `itemPalette` (both the tier
   branch and the empty-slot branch).

`scene.test.tsx` checks the frames' shape, that he fits in the doorway, and that every letter of every frame has a colour with no loot and with
a full loadout, and every gear letter in every tier:

```ts
for (const [name, loadout] of [["empty", loadoutFromRooms([])], ["full", full]]) {
  const body = wornPalette(loadout);
  for (const [pose, { rows }] of Object.entries(ADVENTURER_FRAMES))
    for (const ch of new Set(rows.join(""))) if (ch !== ".") assert.ok(body[ch], `${pose}: "${ch}" (${name})`);
}
```

### 9.2 Change the frame sizes or the box again

Most positions follow the data on their own: `FIGHTER_Y`, the room's y (`FLOOR_Y − ADVENTURER_SIZE.height`),
`SCENE_X.entry`, `SCENE_X.chest`, `SCENE_X.door`, the boss fight's strike position (`strikeX`), the item over his
head, the `Adventurer` wrapper's size, and the boss lab's beam, glint, charge and slash. These are still chosen by
hand, so check them after a resize:

| Where | Hand-picked value |
| --- | --- |
| `room-layout.ts` | `SCENE_X.idle = 22` (his front 13 px short of the chest) |
| `boss-fight-frame.tsx` | `STAND_X = 22`, `TIP_GAP = 8`, `BOSS_LUNGE = 16`, `KNOCKBACK = 16`, the 3 px lunge and 3 px item gap |
| `encounters.tsx` (boss lab) | its own `STAND_X = 22`, `DUEL_END_X = 85`, the speed lines at box y 3 / 7 / 11, the charge's bounce to `STAND_X + 4`, the `aftermath` knockback of 10 px |
| `scene.test.tsx` | the boss checks use `strikeX`, `KNOCKBACK` and the fallen shield anchor, so they follow |

The scene is only 70 px tall with the floor at 56. The door (20 × 26) was widened for the 13 × 21 adventurer: its
16 × 24 opening leaves him 3 px of headroom, and `scene.test.tsx` checks that the walk fits inside it. Growing him
again means growing the door (and probably the chest) with him.

### 9.3 Give each slot its own worn shape (overlay sprites)

Today worn gear is only a recolour. To draw a real helmet, pauldrons or a cape, add an overlay sprite per slot with
an anchor per pose, the same way `GEAR_AT` places the sword and shield. **This is a proposal, not existing code:**

```ts
// fighter.tsx (proposal)
type Anchor = readonly [x: number, y: number];

/** What each slot looks like when worn, coloured by gearPalette(tier). */
const WORN: Partial<Record<Slot, { rows: readonly string[]; behind?: boolean }>> = {
  helm: { rows: ["...oooo...", ".oollmmo..", "olmmmmmmdo", "odmmmmmmdo"] },   // 10 × 4, over the hair
  chestArmour: { rows: ["oo.......oo", "omo.....odo"] },                       // pauldrons, 11 × 2
};

/** Where each overlay's top-left goes, relative to the 13 × 21 box, for every pose. */
const WORN_AT: Record<FighterPose, Partial<Record<Slot, Anchor>>> = {
  idle:    { helm: [2, 0], chestArmour: [1, 10] },
  walk:    { helm: [2, 0], chestArmour: [1, 10] },
  reach:   { helm: [2, 2], chestArmour: [2, 11] },   // the reach frame is 2 rows lower (dy 2)
  strike:  { helm: [2, 0], chestArmour: [1, 10] },
  crouch:  { helm: [2, 3], chestArmour: [1, 12] },   // dy 3
  victory: { helm: [2, 0], chestArmour: [1, 10] },
  kneel:   { helm: [3, 4], chestArmour: [2, 12] },   // dy 4
  fallen:  {},                                       // lying down: fall back to the recolour only
};

function WornLayer({ loadout, pose, x, y, behind, gear }: {
  loadout: Loadout; pose: FighterPose; x: number; y: number; behind: boolean; gear: (t: Tier) => Palette;
}) {
  return (
    <>
      {SLOTS.map((slot) => {
        const tier = loadout[slot];
        const look = WORN[slot];
        const at = WORN_AT[pose][slot];
        if (!tier || !look || !at || !!look.behind !== behind) return null;
        return <Sprite key={slot} rows={look.rows} palette={gear(tier)} x={x + at[0]} y={y + at[1]} />;
      })}
    </>
  );
}

// In Fighter, keeping today's order: behind-overlays (cape), body, front overlays, shield, sword
<g transform={flip} opacity={opacity} filter={filter}>
  <WornLayer loadout={loadout} pose={pose} x={rx} y={ry} behind gear={gear} />
  {frames}
  <WornLayer loadout={loadout} pose={pose} x={rx} y={ry} behind={false} gear={gear} />
  {shield}
  {sword}
</g>
```

Things to watch:

- Pass the overlays through `gear()` (which applies `flat()` when `shadow` is set) so silhouettes stay one colour.
- The walk's two frames share one anchor set. If the head moves between frames, add a per-frame anchor or draw the
  overlay inside both frames.
- Keep the recolour (`wornPalette`) for whatever the overlay doesn't cover, so the tier still reads at 2× and 3×.

### 9.4 Show gear building up through rooms 1–7

`RoomScene` draws `AdventurerSprite` in rooms. To dress him as items are found, pass the run's loadout so far
(built with `loadoutFromRooms` in `boss-fight.ts`) and draw a `Fighter`, which has every room pose (`idle`, `walk`,
`reach`). The reach shows no sword or shield (`GEAR_AT.reach` is null), so his hands are free for the chest. Then
`AdventurerSprite` could be dropped in favour of `Fighter` with an empty loadout (keep the idle bob, which `Fighter`
doesn't have).

```tsx
// room-scene.tsx (proposal)
<g style={{ transform: `translateX(${scene.adventurerX}px)`, transition: `transform ${scene.moveMs}ms linear` }}>
  <Fighter pose={scene.pose} x={0} loadout={scene.loadout} animated={scene.pose === "walk"} />
</g>
```

---

## 10. Checking your work

- `npm test` runs the sprite checks (`scene.test.tsx`: items 10 × 10, adventurer frames rectangular with
  `dy + height = 21`, every adventurer and gear letter coloured, the room positions, every boss letter coloured and
  room to fight every boss) and the fight timing tests.
- `npm run dev`, then open:
  - `/design-lab/art-style?kit=1`: adventurer poses at 6×, all 7 items × 5 tiers + empty at 4×, scale check from
    1× to 8×. (`/design-lab/art-style` without `?kit=1` is the step-10 comparison of four styles, with its own old
    drawing.)
  - `/design-lab/boss`: the fighter in every encounter with editable loadouts (gear, aura, silhouettes, `swordTip`
    effects).
  - A real run: rooms (walk, bob, reach at the chest, item rising, flight to the HUD) and the boss room.
- Check with reduced motion on (OS setting): the walk must still read on its first frame alone (`idle`), and the
  boss fight shows only the `idle`, `victory` and `fallen` frames.
- `npm run test:e2e` covers the reveal and the boss flow (`e2e/reveal.spec.ts`, `e2e/boss.spec.ts`). They match on
  `data-testid`s, not on pixels, so redrawing doesn't break them. Set `E2E_SHOTS_DIR` to save screenshots.
