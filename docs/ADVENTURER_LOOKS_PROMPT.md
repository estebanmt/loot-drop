We're building Loot Drop, a daily video game trivia web game with a pixel-art adventurer who walks through dungeon rooms, opens chests, wears the loot found and fights a boss. I want **new looks for the adventurer** (new characters players will be able to choose). This session makes **only the art and its data files**. The game code for choosing a look comes later, so don't change anything under `src/`.

## Read first
- `docs/ADVENTURER_LOOKS_BRIEF.md`: the brief. Its "Hard rules" are strict: same frame sizes and offsets, the reach going exactly as far, hand pixels at fixed coordinates so the shared sword and shield fit, and the same slot letters so loot recolours the character. Follow its deliverables, its validator checklist and its "Done when".
- `docs/ADVENTURER_GRAPHICS.md` §2, §5 and §6: how the adventurer is drawn and dressed in loot.
- `docs/adventurer-sprites.json` and `docs/adventurer-sprites-preview.png`: the current adventurer, the format to follow and the reference for every rule.
- `src/components/scene/adventurer-frames.ts` and `src/components/scene/colors.ts`: import from these (read-only) in your scripts.

## How to work
- Use nanobanana for concepts and pose references, then turn its output into game-ready strings: snap to the grid, quantize to the look's palette, then clean by hand. The image model won't respect the exact grid or the hand pixels, so the final strings are yours. The brief has a suggested pipeline.
- Build `scripts/adventurer-art/validate.ts` and `render.ts` first, and prove the validator on the current adventurer (it must pass) before drawing anything.
- Do one look at a time, idle first. Show me the idle preview before drawing the other poses of the first look.
- Every look must be an original character. Don't name existing games, franchises or characters in image prompts.
- Ask before adding a dependency. Don't commit or push unless I ask.

## Looks
Use the "Looks to draw" table in the brief. If it's empty, propose 4 looks (Spanish display name and a one-line description each) and wait for my pick.

When done, run the validator on every look, show me the previews (plus one image with every look's idle side by side), list anything the validator warned about, and stop.
