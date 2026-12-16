# Loot Drop — Game Design Spec

Daily video game trivia. An adventurer walks through 7 dungeon rooms. In each room the player names a video game that fits a category. A correct answer opens the room's chest, and the rarer the answer, the rarer the loot. The loot adds up to Aura. After room 7 the adventurer faces the dungeon boss: reach the boss's Aura requirement to win.

Inspired by Formullion (formudle.com/formullion): a daily run of 7 timed categories, where rarer answers score more, with a spoiler-free coloured share row.

---

## 1. Scope

### In v1
- One new puzzle per day, in two modes: **Normal** and **Hardcore**. Each mode has its own puzzle and its own stats.
- 7 rooms per run, each with one category and a timer.
- Answers come from autocomplete over the IGDB games in the existing database.
- Rarity tiers, Aura, a boss check at the end.
- A result screen with a character sheet, a share text and an answer reveal.
- Local stats: streak, win rate, tier distribution.
- Answers are checked on the server; the valid answers never reach the browser.
- Deployed to Vercel.

### Not in v1 (do not build)
- No ladder, ranks or simulated rival players.
- No set bonus.
- No accounts or logins (an anonymous player ID is fine).
- No global leaderboards.
- No archive of past days (a dev-only date override is required, see §11).

---

## 2. Core loop

1. Home screen: pick Normal or Hardcore. It shows today's puzzle number and the countdown to the next puzzle. If today's run is finished, it shows that result instead.
2. Room 1 starts. The adventurer walks in; the room's category is shown on a banner above the chest.
3. The timer starts. The player types and picks a game from autocomplete.
4. The server checks the answer and returns: valid or not, and if valid, the tier and its Aura.
5. **Correct:** the adventurer walks to the chest and opens it. The item pops out glowing in its tier colour, with a label such as "Rare Helm of Fatal Frame II", and fills that slot in the inventory bar.
6. **Wrong or timeout:** the chest stays locked, or opens to dust. The slot is shown as empty.
7. The game waits until the player goes on (a button, the door, or Enter; D88), then the adventurer walks through the door to the next room, whose timer starts then. Repeat until 7 rooms are done; after room 7 the boss fight follows on its own.
8. Boss room: the adventurer, wearing all the gear found, fights the boss. Aura at or above the requirement means the boss is defeated (win). Below means the adventurer is defeated (loss).
9. Result screen (§8).

### Rooms and slots
The 7 rooms, in order, fill these slots. Each slot is just flavour and a label; it has no effect on scoring.

| Room | Slot |
|---|---|
| 1 | Weapon |
| 2 | Off-hand |
| 3 | Helm |
| 4 | Chest armour |
| 5 | Gloves |
| 6 | Boots |
| 7 | Trinket |

The item name is "{Tier} {Slot} of {Game name}", for example "Legendary Boots of Okami".

---

## 3. Modes

| Setting | Normal | Hardcore |
|---|---|---|
| Timer per room | 30 s | 15 s |
| Categories | One facet, broad ("Nintendo 64 games") | Two facets combined, narrow ("JRPGs released on the Sega Saturn") |
| Eligible answer pool | Well-known games only (see §5.4) | Any game with basic data |
| Autocomplete | Starts after 2 characters, shows cover art and year | Starts after 4 characters, text and year only |
| Wrong guess | The first wrong guess in a room shakes the input and allows one retry. A second wrong guess or a timeout means an empty slot | The first wrong guess means an empty slot |
| Rarity thresholds | Generous (§4) | Strict (§4) |
| Boss Aura requirement | 150 | 250 |

All numbers here and in §4 are starting values. Keep them in one config file, not scattered through the code.

---

## 4. Rarity tiers and Aura

Aura was called Gear Score (GS) until step 30 (DECISIONS D89); only the name changed, and the code still calls it `gs`.

| Tier | Colour | Share emoji | Normal: share of category popularity | Hardcore: share of category popularity | Aura |
|---|---|---|---|---|---|
| Common | Grey | ⬜ | First 20% | First 40% | 10 |
| Uncommon | Green | 🟩 | Next 10% | Next 30% | 25 |
| Rare | Blue | 🟦 | Next 10% | Next 20% | 45 |
| Epic | Purple | 🟪 | Next 30% | Next 8% | 70 |
| Legendary | Orange | 🟧 | Last 30% | Last 2% | 100 |

Normal's split was changed from 50/30/15/4/1 to 20/10/10/30/30 (DECISIONS D38).
| Empty (wrong or timeout) | Black | ⬛ | — | — | 0 |

- Max Aura is 700. Seven Commons give 70, seven Uncommons 175, seven Rares 315.
- Tune the boss requirements so roughly 30–40% of runs win.

---

## 5. Rarity algorithm

### 5.1 The idea
Rarity is relative to the category. A game's tier depends on how popular it is compared with the other valid answers for that category. The same mid-popularity game can be Common in a niche category and Rare in a crowded one full of big hits.

### 5.2 Popularity score (before any player data)
Each eligible game gets a `popularity` value from the IGDB data in the database. Use whatever the reference database provides, in this order of preference:
1. PopScore "Played" counts (IGDB popularity primitives).
2. Rating counts (e.g. `total_rating_count`, `rating_count`).
3. PopScore page visits (least preferred: they spike for upcoming releases).

Combine what's available as a weighted sum of `log(1 + value)`. Document the formula you choose in the code. Using the log stops a few mega-hits from flattening everything else.

### 5.3 Tier by popularity share, not by count
For each category in a puzzle:
1. Take the valid answer set V (eligible games matching the category).
2. Sort V by popularity, highest first.
3. Walk down the list adding up popularity. A game's tier comes from where its running total falls as a share of V's total popularity, using the thresholds in §4.

Why: valid sets have long tails of obscure titles. Tiering by count would label most answers Legendary.

Make sure the first game always gets Common, and that a category with very few games still produces sensible tiers. Write unit tests for both cases.

### 5.4 Eligible pool
- **Normal:** games with a cover, a release date, and a popularity value above a configurable floor. Start with the floor at the 70th percentile of popularity across all games, then tune.
- **Hardcore:** games with a cover and a release date.
- Keep main games, remakes, remasters and expansions. Exclude DLC, bundles, mods and episodes. Merge ports and editions into their parent game where the data allows.
- Autocomplete searches the whole eligible pool of the mode, never only the current room's valid answers. Filtering to valid answers would give them away.

### 5.5 Blending in player data (after launch)
- Log every valid answer: game, category, mode, date.
- For each game keep a global answer count `n` across all days and categories, and an observed frequency share.
- Effective popularity = `w * observed + (1 - w) * prior`, with `w = n / (n + 200)`. Normalise both to the same scale before blending.
- The tier is fixed the moment the player answers, from the data as it stood at the start of that day. Early and late players on the same day are scored identically.
- Recompute the blended values in a nightly job.

---

## 6. Categories and daily puzzles

### 6.1 Category templates
Templates are built over IGDB facets available in the reference database (inspect the schema to confirm what exists):
- Platform, developer, publisher, franchise, collection/series, genre, theme, release year or decade, game engine, game mode (co-op, split screen), player perspective, character.
- **Normal:** one facet. Examples: "Nintendo 64 games", "Games developed by FromSoftware", "Horror games released in the 2000s" (decade counts as part of the template), "Games made with Unreal Engine 3".
- **Hardcore:** two facets. Examples: "JRPGs released on the Sega Saturn", "Games developed by Treasure", "Co-op shooters released 2005–2009", "Castlevania games released on handhelds".
- Category names are generated from templates and must read naturally.

### 6.2 Pool-size rules
- Normal: 40–400 eligible valid games, at least 10 of which are in the top popularity quartile.
- Hardcore: 15–150 eligible valid games.
- Prefer well-covered facets (platform, year, developer, publisher, franchise). Use keyword and theme categories sparingly, especially in Normal, because the community-edited data is less complete there.

### 6.3 Difficulty arc
Within a run, rooms get harder from 1 to 7. Measure difficulty by the size of the valid pool and its total popularity.

### 6.4 Puzzle generation and approval
- A script generates candidate puzzles for upcoming days (both modes).
- I review them on a simple password-protected admin page before they go live: approve, reroll a single room, or edit a category name. Default to 7 days ahead.
- On approval, the puzzle is **frozen**: the valid set, popularity values and tier cutoffs for each room are stored. Later database updates don't change a live puzzle.
- If a day has no approved puzzle, auto-approve the top generated candidate so the game never breaks.

### 6.5 Daily reset
New puzzle at 00:00 UTC (configurable). Puzzle #1 is launch day.

---

## 7. Answer checking

- Endpoint example: `POST /api/answer` with `{ date, mode, room, gameId, attempt, elapsedMs }`. It returns `{ valid, tier, gs, itemName }`, or `{ valid: false, retryAllowed }`.
- The server enforces: room order, no reusing a game within a run, attempt limits per mode, and that the timer hasn't run out (allow a small grace for latency).
- Autocomplete endpoint example: `GET /api/search?q=&mode=` returns up to 8 matches `{ id, name, year, coverUrl? }`. It searches game names and IGDB alternative names (so "FF7" and "BotW" work). Results are debounced on the client, games already used in this run are greyed out, and requests are rate-limited.
- A player is identified by an anonymous ID stored in the browser. One run per mode per day is enforced in the browser and checked on the server.
- **Report answer:** after a wrong answer, the reveal offers "I think this was correct". Reports go to an admin list. Approving one adds the game to that day's valid set for later players.

---

## 8. Result screen

- **Character sheet:** the adventurer wearing the 7 items, each labelled with its tier colour and item name, plus empty slots.
- **Aura total**, the boss requirement, and the outcome: "Boss defeated" or "Defeated by the boss".
- **Share button:** copies the share text below. Use the Web Share API on mobile, with clipboard as the fallback.
- **Reveal for each room:** the player's answer and tier, the 3 most common valid answers, and 3 of the rarest valid answers. Before launch these come from the frozen popularity order; once there is enough answer data, from real answers.
- Countdown to the next puzzle, and a link to play the other mode.

### Share text
```
Loot Drop #142 · Normal
⬜🟦🟦🟩⬜🟪⬛
Aura 205 · Boss defeated ⚔️
lootdrop.example
```
Hardcore uses the same format with "Hardcore". On a loss the second line ends "Defeated by the boss 💀".

---

## 9. Stats (stored in the browser)
Kept separately for each mode: runs played, wins, win %, current and best streak, best Aura, and a count of each tier earned. Shown in a stats modal.

---

## 10. Visual design

### 10.1 Direction
- An original, simple adventurer character (no existing IP or recognisable characters) moving through dungeon rooms, seen from the side. The camera is fixed for each room, and a short transition takes the adventurer to the next room.
- In each room: a chest in the centre, the category on a banner, sign or plaque, the door to the next room, the timer, and the answer input.
- The inventory bar shows the 7 slots, filling as the run goes.
- Animations: walk in, walk to the chest, chest opens, item rises with a glow in its tier colour (Legendary gets the biggest effect), item flies to its slot, walk out. On wrong: the chest rattles and stays locked, or opens to dust.
- The boss fight is short (2–4 s), and its outcome follows from Aura.
- Mobile first. The answer input must stay visible above the on-screen keyboard.
- Respect `prefers-reduced-motion` with simpler fades.
- The game must feel fast: from the answer to the way on showing takes at most 1.6 s (up to 2.1 s after an Epic or Legendary find, DECISIONS L3), and from the player's go-ahead to the next room at most 1.1 s (D88); the timer only runs while the input is active.

### 10.2 Design-lab requirement
Every step involving visual design starts with a design lab: a dev-only route showing 3–4 genuinely different options side by side, interactive where it matters. I pick one, the choice is recorded in `DECISIONS.md`, and only then is it built. Topics that need a lab:
- Art style (for example: pixel art drawn with code, flat vector SVG, CSS-only shapes, hand-drawn look). Use only assets drawn in code or under licences that allow commercial use, and credit them.
- Room layout and HUD on mobile and desktop.
- Chest-opening and item-reveal animations for each tier.
- Result screen and character sheet.
- Home screen and mode select.
- Boss encounter.

---

## 11. Development and testing requirements
- Every step leaves the app runnable locally, with clear test instructions.
- A dev-only date override (for example `?date=2026-12-24`) to play any day's puzzle, and a dev-only "reset today's run" control.
- A seed script that creates a sample frozen puzzle for today in both modes, so the game can be played locally without the admin flow.
- Unit tests for: tier calculation, Aura totals, the boss check, attempt and timer rules, and the share text.
- An end-to-end smoke test that plays one full run.
- Lint and typecheck pass on every step.

---

## 12. Data and infrastructure
- Follow the reference project's framework, directory structure and database client.
- Read the existing IGDB tables; don't change or delete their data. Add Loot Drop's own tables through migrations (prefix or separate schema, following the reference project). Tables needed at minimum: puzzles, puzzle rooms (with the frozen valid set and tiers), runs, answers, answer reports, game popularity (prior, observed, blended).
- Nightly job (Vercel Cron) to recompute blended popularity and auto-approve a puzzle if one is missing.
- Secrets live in environment variables: local `.env` and Vercel project settings. Document every variable in `.env.example`.
- The footer credits IGDB as the data source.
- IGDB's API is free for non-commercial use; commercial use (ads, paid features) needs a partnership with IGDB. Don't add ads or payments in v1.

---

## 13. Open decisions (use the default unless I say otherwise)
| Decision | Default |
|---|---|
| Win condition | Boss Aura requirement (Normal 150, Hardcore 250) |
| Daily reset | 00:00 UTC |
| Puzzle approval | Admin page, 7 days ahead, auto-approve fallback |
| Domain and name | "Loot Drop", Vercel default domain for now |
