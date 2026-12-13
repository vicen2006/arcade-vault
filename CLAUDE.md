# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: online platform to play retro games and compete for high scores. Next.js App Router app backed by Supabase (catalog + leaderboard) and Resend (contact form). UI copy, specs, comments and commit messages are in Spanish.

The project follows Spec Driven Design. Write a spec before implementing features; specs live in `specs/NN-slug.md` (01–11 so far) and are implemented on a branch `spec-NN-slug`. Game-jam specs not yet implemented live in `specs/game-jam/<tema>/`.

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

Skills in `.claude/skills/`. External ones are pinned in `skills-lock.json`:

- `/spec` and `/spec-impl` — from `Klerith/fernando-skills` (`npx skills@latest add Klerith/fernando-skills`). Config in `specs/.spec-config.yml`: `AutoCreateBranch: true`, `AutoCommitSteps: false`.
- `/frontend-design` — from `anthropics/skills`.

Local project skills (not in `skills-lock.json`):

- `/add-game <nombre> [carpeta de references/started-games]` — writes only the spec for a new playable game (engine + HUD + leaderboard). Never writes code; implementation goes through `/spec-impl-game`.
- `/spec-impl-game <NN-juego-slug>` — same flow as `/spec-impl` (reads its SKILL.md as source of truth) for a game spec, then runs `@skin-designer` and afterwards `@mobile-porter` on the new game id, sequentially (never in parallel).

Subagents (definitions in `.claude/agents/<name>.md`; read the file for details):

- `@game-planner` — recommends the next game to add and hands off to `/add-game`. Persistent memory in `.claude/agent-memory/game-planner/`.
- `@game-jam <tema>` — designs 3 games for a theme and writes their specs in `specs/game-jam/<tema>/`.
- `@skin-designer <id>` — adds `clasico`/`retro`/`neon` skins to one game and updates `references/game-with-themes.md`.
- `@mobile-porter <id>` — ports one game to mobile browsers following `specs/10-controles-tactiles.md`.
- `@security-auditor [bd|app|todo|diff]` — read-only security audit of the Supabase DB (RLS, policies, `security definer` functions, grants, advisors, migration drift) and the Next.js app (auth, proxy, headers, secrets, deps). Reports findings with severity and proposed fix; writes only its memory (`.claude/agent-memory/security-auditor/`) and `references/security/security-checklist.md`.

`.claude/hooks/format-lint.mjs` runs ESLint `--fix` + Prettier on an edited file and strips blank lines from code files (skips `node_modules`, `.next`, `references`). It is not currently registered in `.claude/settings.json`.

## Architecture

Routes (`app/`): `/` home landing, `/biblioteca` game library, `/juegos/[id]` detail + leaderboard, `/juegos/[id]/jugar` player, `/salon` hall of fame, `/acerca` about + contact form (`actions.ts` server action), `/auth` login/sign-up (+ `/auth/confirm`, `/auth/recuperar`, `/auth/nueva-contrasena`).

- **Data**: `lib/games-repo.ts` reads `games`, `scores` and the `game_stats` view with `createPublicClient()` (no cookies) inside `"use cache"` functions tagged `games`/`scores`. `lib/data.ts` holds shared types (`Game`, `ScoreRow`, categories, colors). `lib/home-data.ts` is still static mock data for the home page.
- **Supabase clients** (`lib/supabase/`): `client.ts` (browser), `server.ts` (server, cookies), `public.ts` (cacheable public reads), `proxy.ts` (session refresh). Types in `lib/database.types.ts` (regenerate with the Supabase MCP `generate_typescript_types`). Migrations in `supabase/migrations/`. RLS: public select on `games`/`scores`, public insert on `scores` (initials 1–12 chars, score 0–10,000,000).
- **Scores**: `lib/scores.ts` `saveScore(gameId, initials, score)` inserts from the browser client after game over.
- **Session**: Supabase Auth (spec 12): email + password with email confirmation, Google and GitHub. `lib/session.tsx` `useSession()` reads `getUser()` + `profiles.username` in the browser (`user`, `loading`, `refresh`, `signOut`); call `refresh()` after a server action signs in. Server actions in `app/auth/actions.ts`, shared validation/messages in `lib/auth.ts`. `/auth/confirm` exchanges the PKCE `code` (email links and OAuth); default email templates, no custom SMTP, so links must open in the same browser. `profiles` rows are created by the `handle_new_user` trigger (OAuth usernames derived and de-duplicated there). All routes stay public.
- **Contact**: `app/acerca/actions.ts` validates with `lib/contact.ts`, has a honeypot field, and sends via Resend.

### Games

Each playable game is a framework-free TS engine plus a React canvas wrapper:

- `lib/games/<id>/` — `engine.ts` (game loop, input, state), `entities.ts`, `constants.ts`, `skins.ts` (`clasico` default, `retro`, `neon`; pattern `lib/games/tetris/skins.ts`, status per game in `references/game-with-themes.md`), and optionally `sprites.ts`, `audio.ts`, etc. Assets go in `public/games/<id>/`.
- `components/games/<id>-canvas.tsx` — mounts the engine, implements `GameCanvasProps` from `lib/games/types.ts` (callbacks `onStats`, `onGameOver`, `onPauseChange`; `ref` exposes `pause`/`resume`/`restart` and `press`/`release` for touch input).
- `lib/games/registry.ts` — `GAME_REGISTRY` maps a `games.id` to `{ Canvas, initialStats, label, touch }`. `components/game-player.tsx` uses it; ids not in the registry fall back to the mock player. `touch` (`TouchLayout`) defines the mobile gamepad rendered by `components/touch-gamepad.tsx` (spec 10).

The list of implemented games (id, title, category, color, short description) lives in `references/implemented-games/juegos-implementados.md`. Read it when the task involves the implemented games, and add a row there when a new game is implemented. Catalog ids not in that file still use the mock player. Renaming a catalog id needs a migration (see `supabase/migrations/20261201000000_rename_caida_to_tetris.sql`).

`references/` holds the original vanilla-JS games (`started-games/`), source assets and UI templates. Read-only: never modify it, except `implemented-games/juegos-implementados.md`, `game-with-themes.md` and `security/security-checklist.md` (mark security items as they get done).

## Setup notes

- Path alias `@/*` maps to the project root (not `src/`), e.g. `@/app/...`.
- Tailwind CSS v4 via `@import "tailwindcss"` in `app/globals.css`; theme tokens are defined with `@theme inline` there (no `tailwind.config`). Dark mode follows `prefers-color-scheme`.
- Env vars: copy `.env.template` to `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`). Never use the `service_role` key.
- `.mcp.json` configures the Supabase MCP server for this project.
- This directory is a subfolder of a larger course repo (`ClaudeCode-Curso`); the git root is the parent.
