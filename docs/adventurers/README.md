# Adventurer looks

New looks for the adventurer, for players to choose from (brief: `docs/ADVENTURER_LOOKS_BRIEF.md`). Each one replaces
the current adventurer in every pose with the same frame sizes, offsets, hand pixels and slot letters, so the shared
sword and shield fit and loot recolours it the same way. **Not wired into the game yet.**

| id | Name | File | Notes |
| --- | --- | --- | --- |
| `rogue` | Pícara | `rogue.json` | Hood = helm, cape = `t`, jerkin and sleeves = `T` |
| `dwarf` | Enano | `dwarf.json` | Leather cap = helm, navy tunic (palette of `source/dwarf-poses-2.jpeg`), beard and gold bead (trinket) over the chest |
| `adventuress` | Aventurera | `adventuress.json` | Top of the hair = helm (the ponytail and the rest of the hair stay red), red vest = `t`, cream sleeves = `T` |
| `automaton` | Autómata | `automaton.json` | The whole head but the eyes = helm, copper chest plate = `t`, dark-brass arm plates = `T`, cyan core (trinket) |
| `monk` | Monje | `monk.json` | Bald scalp = helm (empty = skin), robe = `t`/`T`, bare feet in sandals = boots (empty = skin) |
| `knight` | Escudera | `knight.json` | Top of the bob = helm (the rest of the hair stays blonde), golden tabard = `t`, brown sleeves = `T` |
| `ranger` | Explorador | `ranger.json` | Hat = helm (the hair under it stays brown), jacket = `t`/`T`, cream fur collar |
| `pirate` | Corsaria | `pirate.json` | Bandana = helm, red and navy stripes = `t`/`T`, gold earring (trinket) |
| `bard` | Juglar | `bard.json` | Beret = helm (the feather stays cream), mustard doublet = `t`, plum sleeves = `T` |

- `<id>.json`: the look's data (palette, slot letters with their empty-slot defaults, the 8 frames).
- `<id>-preview.png`: the same layout as `docs/adventurer-sprites-preview.png` (columns idle, walk, reach, strike,
  crouch, victory, kneel, fallen; rows plain, full Common, full Legendary, mixed). Two differences from that older
  preview, both on purpose: the shield is drawn **in front** of the body, as the game draws it, and the Common row
  is a full Common loadout (every slot grey, not only the sword and shield).
- `lineup.png`: every look's plain idle side by side at 6× (the current adventurer first), with the 1× silhouettes
  underneath.
- `source/`: the image-generation concepts (`<concept>-idle.jpeg`, `<concept>-poses.jpeg`; `explorer` = `ranger`,
  `squire` = `knight`), the pose references they were made from (`ref-adventurer-*.png`) and the snapped cells
  (`source/cells/`). `PROMPTS.md` has the prompts.
- Design lab: `npm run dev`, then `/design-lab/adventurers`. Every look in any loadout, every pose, in a room and
  in the boss room, and all looks side by side. It reads these JSON files, so edit and reload.

## How they were made

1. `render.ts --ref` drew the current adventurer's 8 poses (no gear) as a flat reference sheet, and the idle on its
   own. Nanobanana redrew each as the new look (`PROMPTS.md`).
2. `snap.ts` mapped each concept back onto the frame grids. The model returns the reference stretched to its own
   size, so every frame cell maps to a rectangle of the concept. The script finds the offset that makes the cells
   flattest, picks the whole-cell shift whose silhouette best matches the current frame, and takes each cell's
   median colour (`source/cells/<concept>.json`).
3. `quantize.ts` turned the cells into a first draft with the look's spec (`scripts/adventurer-art/specs/<id>.json`).
   Each concept colour maps to a letter, optionally only on one body part. The body part comes from the current
   adventurer's frame at the same spot, which is how the same red becomes the hood (helm) on the head and the cape
   (chest armour) on the body. Then it puts the hand letters exactly on the hand pixels and keeps one trinket pixel.
4. Hand cleaning with `paint.ts` and `show.ts`, checked with `validate.ts` and `render.ts` after each change. The
   heads of `walk`, `reach` and `strike` (and `victory`, left of the raised arm) are copied from `idle`, shifted as in
   the current adventurer (1, 1, 3 and 0 columns), so the walk cycle doesn't jump.
   `quantize.ts` won't overwrite a look without `--force`, so hand edits are safe.

## Re-running

```sh
npx tsx scripts/adventurer-art/validate.ts            # every look + the current adventurer; exit 1 on any failure
npx tsx scripts/adventurer-art/render.ts              # every <id>-preview.png + lineup.png
npx tsx scripts/adventurer-art/show.ts docs/adventurers/rogue.json idle walk   # frames as text, with columns
npx tsx scripts/adventurer-art/paint.ts docs/adventurers/rogue.json idle 3,4=H row19=..okko.okko.. "swap:u:t@3,14-8,14"
npx tsx scripts/adventurer-art/render.ts --ref        # the pose references for image generation
npx tsx scripts/adventurer-art/snap.ts docs/adventurers/source/rogue-poses.jpeg docs/adventurers/source/cells/rogue-poses.json
npx tsx scripts/adventurer-art/quantize.ts scripts/adventurer-art/specs/rogue.json --force   # redo a draft from scratch
```

`snap.ts` decodes images with Playwright's Chromium (already a dev dependency). Nothing else is needed beyond `tsx`.
