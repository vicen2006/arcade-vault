# SPEC 06 — Leaderboard y tabla de juegos en Supabase

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 05
> **Date:** 2026-11-29
> **Objective:** Crear en Supabase las tablas `games` y `scores`, migrar el catálogo a `games` y hacer que el leaderboard (modal de Asteroids, detalle, Salón y tarjetas) guarde y lea puntuaciones reales de forma anónima con iniciales.

---

## Por qué existe esta spec

La SPEC 04 dejó la app conectada a Supabase sin esquema, y la SPEC 05 dejó `rocas` jugable con un modal que aún guarda en un mock. Hoy el catálogo vive en `lib/data.ts` (`GAMES`) y todas las puntuaciones (`seededScores`, `best`, `plays`) son datos falsos. Esta spec crea el esquema mínimo y conecta ambas piezas.

---

## Scope

**In:**

- Migración con tablas `games` y `scores`, vista `game_stats`, índices y RLS (aplicada con `apply_migration` del MCP; el SQL se guarda también en `supabase/migrations/`).
- Seed de `games` con las 8 entradas actuales de `GAMES` (mismos `id`, título, textos, categoría, `cover` y `color`).
- La app lee el catálogo de `games` (Home, Biblioteca, detalle, reproductor, Salón) en vez de `lib/data.ts`.
- Capa de acceso en `lib/games-repo.ts` (servidor): `getGames`, `getGame`, `getTopScores(gameId, limit)`, `getGameStats`.
- Guardado anónimo: GUARDAR PUNTUACIÓN del modal FIN DEL JUEGO inserta en `scores` (iniciales + puntuación) para `rocas`. Estados de guardando, éxito y error en el modal.
- Detalle `/juegos/[id]`: top 10 real. Salón de la Fama: top por juego real (pestañas actuales). Tarjetas y detalle: `best` y `plays` calculados desde `scores`.
- Estado vacío «Aún sin puntuaciones» en detalle y Salón cuando un juego no tiene filas.
- Tipos generados (`lib/database.types.ts`) con `generate_typescript_types`, ahora que hay esquema.

**Out of scope (para futuras specs):**

- Supabase Auth en la UI y vincular puntuaciones a usuarios (`lib/session.tsx` y `components/auth-form.tsx` siguen con el mock de `localStorage`).
- Antitrampas (validación de partida en servidor, firmas, rate limit). El insert anónimo es falsificable y se asume.
- Guardar puntuaciones de los demás juegos: siguen con el reproductor mock y su GUARDAR PUNTUACIÓN mock; sus leaderboards quedan vacíos.
- Sembrar puntuaciones falsas o mezclar `seededScores` de relleno.
- Realtime, paginación, filtros por fecha, perfil de jugador, moderación o borrado de puntuaciones.
- Panel de administración del catálogo.
- Tests (el proyecto no tiene test runner).

---

## Data model

```sql
create table public.games (
  id         text primary key,                 -- 'rocas', 'tetris', ...
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,                    -- clase CSS, p. ej. 'cover-bricks'
  color      text not null check (color in ('cyan','magenta','yellow','green')),
  sort_order int  not null default 0
);

create table public.scores (
  id         uuid primary key default gen_random_uuid(),
  game_id    text not null references public.games(id) on delete cascade,
  initials   text not null check (char_length(initials) between 1 and 12),
  score      integer not null check (score >= 0 and score <= 10000000),
  created_at timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc);

create view public.game_stats with (security_invoker = true) as
  select g.id as game_id,
         coalesce(max(s.score), 0) as best,
         count(s.id)::int          as plays
  from public.games g
  left join public.scores s on s.game_id = g.id
  group by g.id;
```

RLS (activada en ambas tablas):

| Tabla    | Política                                                                 |
| -------- | ------------------------------------------------------------------------ |
| `games`  | `select` para `anon` y `authenticated`. Sin `insert`/`update`/`delete`.  |
| `scores` | `select` público; `insert` para `anon` y `authenticated` (con los `check` de la tabla). Sin `update`/`delete`. |

Tipos de la app (`lib/data.ts`, se conservan `Game`, `GameCategory`, `GameColor`, `CATS`):

```ts
export interface Game {            // best y plays ahora vienen de game_stats
  id: string; title: string; short: string; long: string;
  cat: GameCategory; cover: string; color: GameColor;
  best: number;                    // max(score), 0 si no hay
  plays: number;                   // count(scores)
}

export interface ScoreRow { rank: number; name: string; score: number; date: string }
```

`ScoreRow.name` = `initials`; `date` = `created_at` formateada `dd/mm/aaaa`. `GAMES` y `seededScores` se eliminan de `lib/data.ts`.

Archivos:

| Archivo                                  | Contenido                                                            |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `supabase/migrations/<ts>_games_scores.sql` | Esquema, RLS, vista y seed                                        |
| `lib/database.types.ts`                  | Tipos generados                                                      |
| `lib/games-repo.ts`                      | Lecturas de servidor con `lib/supabase/server.ts`                    |
| `lib/scores.ts`                          | `saveScore(gameId, initials, score)` con el cliente de navegador     |
| `lib/data.ts` (modifica)                 | Quita `GAMES` y `seededScores`; mantiene tipos y `CATS`              |
| `app/page.tsx`, `app/biblioteca/page.tsx`, `app/salon/page.tsx`, `app/juegos/[id]/page.tsx`, `app/juegos/[id]/jugar/page.tsx` (modifican) | Leen de `games-repo`; pasan datos a los componentes cliente |
| `components/library.tsx`, `components/hall-of-fame.tsx`, `components/game-card.tsx`, `components/game-player.tsx` (modifican) | Reciben datos por props; el modal guarda con `saveScore` |

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` las guías de Server Components con datos, `generateStaticParams`/revalidación y caché, y `search_docs` del MCP sobre RLS. Usar `/frontend-design` para el estado vacío y los estados del modal.

1. **Migración.** Inspeccionar `list_tables` (debe estar vacío), escribir el SQL y aplicarlo con `apply_migration` (tablas, índice, vista, RLS, seed de 8 juegos con `sort_order` = orden actual de `GAMES`). Guardar el SQL en `supabase/migrations/`. Verificación: `list_tables` muestra `games` (8 filas) y `scores` (0 filas), con RLS activo; `get_advisors` (security) sin avisos críticos nuevos.
2. **Tipos y capa de lectura.** `generate_typescript_types` → `lib/database.types.ts`; crear `lib/games-repo.ts`. Verificación: `npx tsc --noEmit` pasa.
3. **Catálogo desde la BD.** Migrar Home, Biblioteca, detalle, reproductor y Salón a `games-repo` (páginas servidor pasan `games` por props a `Library`, `HallOfFame`, `GamePlayer`, `GameCard`). `generateStaticParams` usa `getGames`. Quitar `GAMES` y `seededScores` de `lib/data.ts` una vez sin usos. Verificación: `npm run dev`, todas las pantallas cargan con los mismos 8 juegos.
4. **Leaderboard de lectura.** Detalle con top 10 real y Salón con top por pestaña; `best`/`plays` en tarjetas y detalle desde `game_stats`; estado vacío. Revalidación acordada tras leer la guía de caché (los datos deben reflejar un guardado nuevo sin rebuild). Verificación: con `scores` vacío todo muestra 0 y «Aún sin puntuaciones» sin errores.
5. **Guardado.** `lib/scores.ts` + `GamePlayer`: para `rocas`, GUARDAR PUNTUACIÓN llama `saveScore` (iniciales en mayúsculas, recortadas, 1–12 caracteres; botón deshabilitado si vacío; estados guardando/éxito/error). Otros juegos mantienen el mock. Verificación: jugar `rocas`, guardar, ver la fila en `execute_sql` (solo `select`) y en detalle y Salón.
6. **Pulido.** Limpiar las filas de prueba creadas en la verificación, `npm run lint`, `npm run build`, consola sin errores.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [X] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [X] `list_tables` del MCP muestra `games` y `scores` con RLS activo, y la vista `game_stats` existe.
- [X] `games` tiene exactamente las 8 filas del catálogo anterior con los mismos `id`, `cat`, `cover` y `color`.
- [X] `GAMES` y `seededScores` ya no existen en el repo (`grep` sin resultados).
- [X] Home, Biblioteca (filtros por categoría y búsqueda), detalle y reproductor muestran los mismos juegos y textos que antes.
- [X] Con `scores` vacío, el detalle y el Salón de cada juego muestran «Aún sin puntuaciones» y `best` = 0, `plays` = 0.
- [X] En `/juegos/rocas/jugar`, tras FIN DEL JUEGO, GUARDAR PUNTUACIÓN inserta una fila con las iniciales (mayúsculas) y la puntuación real de la partida.
- [X] Mientras guarda el botón queda deshabilitado; si el insert falla (p. ej. sin red) se muestra un error y se puede reintentar sin perder la puntuación.
- [X] Una iniciales vacías o de más de 12 caracteres no se envían (UI) y la BD las rechaza (`check`).
- [X] La fila guardada aparece en el top 10 de `/juegos/rocas` y en la pestaña `rocas` del Salón, ordenadas por puntuación descendente.
- [X] La tarjeta y el detalle de `rocas` muestran `best` = mayor puntuación guardada y `plays` = número de filas.
- [X] El rol `anon` no puede `update` ni `delete` en `scores`, ni escribir en `games` (comprobado con `execute_sql` bajo `set role anon` o intento por API).
- [X] Los demás juegos conservan el reproductor mock y su leaderboard queda vacío tras guardar en el mock.
- [X] No hay filas de prueba en `scores` al terminar la spec.
- [X] La clave `service_role` no aparece en el repo ni en `.next/static`.
- [X] Auth mock (`/auth`, nav) sigue funcionando sin cambios.

---

## Decisions

- **Sí:** catálogo en tabla `games` y la app lee de ahí. El leaderboard necesita FK a juegos y deja una única fuente de verdad.
- **Sí:** guardado anónimo con iniciales, sin Auth. Cabe en esta spec; Auth y vínculo usuario→puntuación van aparte.
- **Sí:** RLS con `insert` abierto y `check` en columnas. Es lo mínimo seguro sin Auth; el abuso (puntuaciones falsas) se acepta explícitamente.
- **No:** Server Action con validación del servidor. Se descartó por simplicidad; sin partida firmada no impide falsificar, solo añade código.
- **Sí:** `best` y `plays` se calculan desde `scores` (`game_stats`) en vez de columnas fijas. Los valores falsos actuales (`12.4K`, `28450`) dejan de ser mentira; `plays` pasa de string a número y `best` de rocas empieza en 0.
- **No:** sembrar puntuaciones falsas ni mezclar con `seededScores`. Los juegos sin motor real muestran estado vacío.
- **Sí:** solo `rocas` guarda. Es el único con motor real (SPEC 05).
- **Sí:** SQL versionado en `supabase/migrations/` además de `apply_migration`. Deja la migración revisable en git.
- **Sí:** tipos generados ahora. Antes (SPEC 04) no había esquema.
- **No:** cambiar el motor de Asteroids ni su contrato de callbacks; el modal ya recibe `finalScore`.

---

## Risks

| Riesgo                                                                 | Mitigación                                                                                          |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `generateStaticParams` y páginas estáticas muestran puntuaciones viejas | Definir revalidación o render dinámico tras leer la guía de caché de Next 16; criterio de aparición tras guardar. |
| Cualquiera puede insertar puntuaciones falsas o spam                   | Aceptado y documentado; `check` de rango y longitud; antitrampas en spec futura.                    |
| Cambiar `plays` a número rompe el formato en tarjetas (`12.4K`)        | Formatear con `toLocaleString("es-ES")` en `game-card.tsx` y detalle.                               |
| La migración falla a medias o el seed no coincide con `GAMES`          | Migración transaccional; criterio de 8 filas con mismos `id`; leer `GAMES` antes de borrarlo.       |
| Insert desde navegador sin red o RLS mal configurada                   | Estado de error con reintento; verificación de RLS con rol `anon` en el paso 1 y 5.                 |
| API de Next 16 / `@supabase/ssr` distinta al conocimiento previo        | Leer `node_modules/next/dist/docs/` y `search_docs` del MCP antes de escribir código.               |

---

## What is **not** in this spec

- Supabase Auth en la UI ni puntuaciones ligadas a usuarios.
- Antitrampas, rate limit o moderación.
- Persistencia de puntuaciones de los demás juegos.
- Puntuaciones sembradas o falsas.
- Realtime, paginación, perfiles y panel de administración.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
