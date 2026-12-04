I'm building **Loot Drop**, a daily video game trivia web game deployed to Vercel. The full design is in `LOOT_DROP_SPEC.md`. Read it completely before doing anything else.

Use this project as the reference for directory structure, frameworks, tooling and database access: C:\Users\esteb\personal\game-grid. It is a GameGrid-style game connected to a database of IGDB data, and Loot Drop must use that same data. You can use C:\Users\esteb\personal\game-grid\.env to access the database to check what data is in there and if it's possible to use the same database.

## Phase 1: investigate (no code yet)
1. Read `LOOT_DROP_SPEC.md`.
2. Explore the reference project and report back:
   - framework, language, styling, state management, testing tools, package manager, and how it deploys
   - its directory structure and conventions (naming, where API routes, database access and components live)
   - how it connects to the database: client or ORM, environment variables, migrations
   - the IGDB tables and columns that exist, in particular: games, alternative names, platforms, companies (developer or publisher), franchises, collections, genres, themes, engines, game modes, player perspectives, characters, release dates, covers, game type or category, rating counts, and any popularity data
3. List every place where the spec and the reference project or its database don't match (for example, a facet or popularity field that doesn't exist), with your proposed resolution. Ask me any clarifying questions here, before writing the plan.

## Phase 2: write the plan
Create `PLAN.md`: a step-by-step plan that you, Claude Code, can carry out one step at a time. Requirements:
- Steps are small. Every step ends with the app running locally, plus something new I can see or test.
- Each step has: goal, files or areas touched, exact commands to run it locally, what I should see or do to test it, automated tests added, and acceptance criteria.
- Early steps: project skeleton matching the reference project, database connection, Loot Drop migrations, a seed script with a playable sample puzzle, and a first Vercel preview deployment, so deployment problems show up early.
- Build the rarity and scoring logic with unit tests before the full UI depends on it.
- **Design steps:** any step involving visual design (see spec §10.2) is split in two. First, build a dev-only design lab (e.g. `/design-lab/<topic>`) showing 3–4 genuinely different, interactive options side by side. Then stop so I can choose. Only after I choose, build the chosen option. Record each choice in `DECISIONS.md`. Design-lab routes must not be reachable in production.
- End with production deployment to Vercel, setting up the cron job and environment variables, and a launch checklist.
Show me the plan and wait for my approval before writing any code.

## Phase 3: carry out the plan
- Do one step at a time. When a step is done: run lint, typecheck and tests, then tell me what changed and give the exact local test instructions. Then stop and wait for my go-ahead.
- Commit after each approved step with a clear message.
- Keep `PLAN.md` up to date: tick off finished steps and note any changes to the plan.
- Don't modify the reference project, and never change or delete existing IGDB data. Add Loot Drop's own tables through migrations only.
- Never commit secrets. Document every environment variable in `.env.example`.
- Keep tunable numbers (timers, tier thresholds, GS points, boss requirements) in one config file.
- If something in the spec turns out to be impractical, propose an alternative and ask; don't silently change the design.
