# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: online platform to play retro games and compete for high scores. Next.js App Router app backed by Supabase (catalog + leaderboard) and Resend (contact form). UI copy, specs, comments and commit messages are in Spanish.

The project follows Spec Driven Design. Write a spec before implementing features; specs live in `specs/NN-slug.md` (01–09 so far) and are implemented on a branch `spec-NN-slug`.

## Commands

```bash
npm run dev     # dev server (http://localhost:3000)
npm run build   # production build
npm start       # serve production build
npm run lint    # eslint (flat config, eslint.config.mjs)
```

No test runner is configured. Verify with `npx tsc --noEmit`, `npm run lint` and the running app (Playwright MCP; save screenshots in `.playwright-screenshots/`).

## Next.js version warning

Next.js 16.4.6 / React 19.3 — APIs and conventions differ from older training data. Before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (start at `index.md`; sections `01-app/`, `02-pages/`, `03-architecture/`). See `AGENTS.md`.

`next.config.ts` enables `cacheComponents` (use `"use cache"` + `cacheLife`/`cacheTag`), `partialPrefetching` and `experimental.agentFeedback`. Middleware is `proxy.ts` (Next 16 name), which refreshes the Supabase session via `lib/supabase/proxy.ts`.

## Skills

Usa siempre /frontend-design para diseñar interfaz de usuario.

Project skills in `.claude/skills/` (versions pinned in `skills-lock.json`):

- `/spec` and `/spec-impl` — from `Klerith/fernando-skills` (`npx skills@latest add Klerith/fernando-skills`). Config in `specs/.spec-config.yml`: `AutoCreateBranch: true`, `AutoCommitSteps: false`.
- `/spec-impl-game <NN-juego-slug>` — project skill: same flow as `/spec-impl` (reads its SKILL.md as source of truth) for a game spec, then runs `@skin-designer` and afterwards `@mobile-porter` on the new game id, sequentially (never in parallel).
- `/add-game <nombre> [carpeta de references/started-games]` — project skill that writes only the spec for a new playable game (engine + HUD + leaderboard). Never writes code; implementation goes through `/spec-impl`.
- `/frontend-design` — from `anthropics/skills`.

Subagents in `.claude/agents/`:

- `@game-planner` — decides which new game fits the platform (catalog gaps, feasibility, originality) and hands off to `/add-game`. Read-only except its persistent memory in `.claude/agent-memory/game-planner/` (`memory: project`), where it logs past suggestions and their status.
- `@game-jam <tema>` — given a theme, designs 3 distinct games and writes one full spec per game in `specs/game-jam/<tema>/NN-juego-<game-id>.md` (one folder per jam) (same format as specs 07–09). Writes only specs; to implement one, move it to `specs/` and run `/spec-impl`.
- `@skin-designer <id>` — applies `clasico` (default), `retro` and `neon` skins to ONE game named by the user (pattern: `lib/games/tetris/skins.ts`), verifies with tsc/lint and updates `references/game-with-themes.md` (registry of which games have skins). Without an id it changes nothing and asks for one.
- `@mobile-porter <id>` — ports ONE new game to mobile browsers following `specs/10-controles-tactiles.md`: real `press`/`release` in the engine, `touch` layout in `GAME_REGISTRY`, browser gestures blocked, layout usable at 375x667 portrait, desktop unchanged. Audits, fixes and verifies (tsc, lint, Playwright with touch emulation; screenshots `.playwright-screenshots/mobile-<id>-*.png`). No commits. Without an id it changes nothing and asks for one.

`.claude/hooks/format-lint.mjs` runs ESLint `--fix` + Prettier on an edited file and strips blank lines from code files (skips `node_modules`, `.next`, `references`). It is not currently registered in `.claude/settings.json`.

## Architecture

Routes (`app/`): `/` home landing, `/biblioteca` game library, `/juegos/[id]` detail + leaderboard, `/juegos/[id]/jugar` player, `/salon` hall of fame, `/acerca` about + contact form (`actions.ts` server action), `/auth` login.

- **Data**: `lib/games-repo.ts` reads `games`, `scores` and the `game_stats` view with `createPublicClient()` (no cookies) inside `"use cache"` functions tagged `games`/`scores`. `lib/data.ts` holds shared types (`Game`, `ScoreRow`, categories, colors). `lib/home-data.ts` is still static mock data for the home page.
- **Supabase clients** (`lib/supabase/`): `client.ts` (browser), `server.ts` (server, cookies), `public.ts` (cacheable public reads), `proxy.ts` (session refresh). Types in `lib/database.types.ts` (regenerate with the Supabase MCP `generate_typescript_types`). Migrations in `supabase/migrations/`. RLS: public select on `games`/`scores`, public insert on `scores` (initials 1–12 chars, score 0–10,000,000).
- **Scores**: `lib/scores.ts` `saveScore(gameId, initials, score)` inserts from the browser client after game over.
- **Session**: `lib/session.tsx` is a client-side mock (`localStorage` key `av_user`); there is no real Supabase Auth yet.
- **Contact**: `app/acerca/actions.ts` validates with `lib/contact.ts`, has a honeypot field, and sends via Resend.

### Games

Each playable game is a framework-free TS engine plus a React canvas wrapper:

- `lib/games/<id>/` — `engine.ts` (game loop, input, state), `entities.ts`, `constants.ts`, and optionally `sprites.ts`, `audio.ts`, etc. Assets go in `public/games/<id>/`.
- `components/games/<id>-canvas.tsx` — mounts the engine, implements `GameCanvasProps` from `lib/games/types.ts` (callbacks `onStats`, `onGameOver`, `onPauseChange`; `ref` exposes `pause`/`resume`/`restart`).
- `lib/games/registry.ts` — `GAME_REGISTRY` maps a `games.id` to `{ Canvas, initialStats, label }`. `components/game-player.tsx` uses it; ids not in the registry fall back to the mock player.

The list of implemented games (id, title, category, color, short description) lives in `references/implemented-games/juegos-implementados.md`. Read it when the task involves the implemented games, and add a row there when a new game is implemented. Catalog ids not in that file still use the mock player. Renaming a catalog id needs a migration (see `supabase/migrations/20261201000000_rename_caida_to_tetris.sql`).

`references/` holds the original vanilla-JS games (`started-games/`), source assets and UI templates. Read-only: never modify it, except `implemented-games/juegos-implementados.md` and `game-with-themes.md`.

## Setup notes

- Path alias `@/*` maps to the project root (not `src/`), e.g. `@/app/...`.
- Tailwind CSS v4 via `@import "tailwindcss"` in `app/globals.css`; theme tokens are defined with `@theme inline` there (no `tailwind.config`). Dark mode follows `prefers-color-scheme`.
- Env vars: copy `.env.template` to `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`). Never use the `service_role` key.
- `.mcp.json` configures the Supabase MCP server for this project.
- This directory is a subfolder of a larger course repo (`ClaudeCode-Curso`); the git root is the parent.
