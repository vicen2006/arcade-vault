# Referencia del patrón de juegos de Arcade Vault

Resumen de lo ya resuelto en SPEC 05 y SPEC 06. La spec generada debe reutilizarlo, no reinventarlo.

## Motor (SPEC 05)

- Ubicación: `lib/games/<id>/{constants,entities,engine}.ts`. Canvas lógico fijo; el CSS escala la presentación.
- `create<Nombre>Engine(canvas, callbacks)` devuelve `{ start, pause, resume, restart, destroy }`.
- Callbacks: `onStats`, `onGameOver(finalScore)`, `onPauseChange`.
- Sin globals de módulo ni `document.getElementById`. Las entidades reciben `ctx` en `draw(ctx)`.
- Loop con `requestAnimationFrame`, `dt` limitado (0.05 en Asteroids), `lastTime` reiniciado al reanudar.
- Input: `keys`/`justPressed`; `preventDefault` solo en teclas de juego, solo con el motor vivo, no en pausa/game over y no si el foco está en `input`/`textarea`/`contentEditable` (ver `isEditable` en `engine.ts`).
- `visibilitychange` pausa y emite `onPauseChange(true)`; la tecla `P` alterna pausa.
- `destroy()` quita todos los listeners y cancela el rAF (Strict Mode monta dos veces).
- `onStats` solo cuando cambia un valor.
- El overlay de game over del original se elimina: manda el modal de React.
- El HUD de score/vidas/nivel vive en React; el canvas conserva lo específico (timers de power-ups, etc.).

## Componente canvas

`components/games/asteroids-canvas.tsx` es el modelo: `"use client"`, `ref` por prop (React 19) con `useImperativeHandle` exponiendo `pause/resume/restart`, motor creado una vez en `useEffect` con cleanup `destroy()`, callbacks leídos de un `ref` para no recrear el motor.

## Reproductor

`components/game-player.tsx` hoy tiene `isRocas = game.id === "rocas"`, usa `AsteroidsCanvas`, `AsteroidsStats`, `saveScore` y deja el resto de juegos con un mock (`setInterval` + `.game-arena`). Gestiona: HUD, pausa, FIN, modal FIN DEL JUEGO, iniciales, estados guardando/éxito/error, JUGAR DE NUEVO.

## Leaderboard (SPEC 06)

- Tablas `games` y `scores`, vista `game_stats` (`best`, `plays`). RLS: `select` público; `insert` anónimo en `scores` con `check` (iniciales 1–12, `score` 0–10000000). Sin `update`/`delete`.
- `lib/scores.ts`: `saveScore(gameId, initials, score)` y `MAX_INITIALS`. Genérico: sirve para cualquier `game_id` existente en `games`.
- `lib/games-repo.ts` (servidor, `"use cache"` + `cacheTag("scores")`): `getGames`, `getGame`, `getTopScores`, `getGameStats`.
- Detalle `/juegos/[id]` y Salón ya leen `getTopScores`; estado vacío «Aún sin puntuaciones».
- Anotación: tras guardar, los datos cacheados se refrescan por `cacheLife("minutes")`.
- Un juego nuevo **no** necesita cambios de esquema. Solo una fila en `games` si no se reusa entrada.

## Catálogo

Entradas actuales y su posible origen: `bloque-buster` (ARCADE, arkanoid), `caida` (PUZZLE, tetris), `serpentina`, `gloton`, `invasores`, `rocas` (SHOOTER, asteroids), `ranaria`, `duelo-pixel`. Comprobar siempre el estado real con `execute_sql` antes de decidir.

Fila nueva: `insert into public.games (id, title, short, long, cat, cover, color, sort_order)` con `cat` ∈ ARCADE/PUZZLE/SHOOTER/VERSUS, `color` ∈ cyan/magenta/yellow/green y `cover` = clase CSS existente (o una nueva en `app/globals.css`, que entonces entra en el scope).

## Bloque de refactor: registro genérico

Incluir como paso 1 de la spec si `lib/games/registry.ts` no existe.

- `lib/games/types.ts`:
  ```ts
  export interface GameStats { score: number; lives?: number; level?: number }
  export interface GameCallbacks {
    onStats(stats: GameStats): void;
    onGameOver(finalScore: number): void;
    onPauseChange(paused: boolean): void;
  }
  export interface GameHandle { pause(): void; resume(): void; restart(): void }
  export interface GameCanvasProps extends GameCallbacks { ref?: Ref<GameHandle> }
  ```
- `lib/games/registry.ts`: `GAME_REGISTRY: Record<string, { Canvas: ComponentType<GameCanvasProps>; initialStats: GameStats; label: string }>` con `rocas` como primera entrada. Cada Canvas adapta su motor a estos tipos.
- `GamePlayer`: `const entry = GAME_REGISTRY[game.id]`; `isRocas` pasa a `!!entry`; `<entry.Canvas ... />` en el CRT; `saveScore` para todo juego registrado; juegos sin entrada conservan el mock; vidas/nivel del HUD se muestran solo si el juego los define.
- Criterio: `rocas` se comporta igual que antes (partida, pausa, modal, guardado).

## Referencias disponibles (`references/started-games/`)

- `02-asteroids`: ya portado (SPEC 05).
- `03-tetris`: `index.html`, `style.css`, `game.js`, `README.md`, `CLAUDE.md`.
- `04-arkanoid`: igual más `assets/` (spritesheet y sonidos mp3) y `specs/`; los assets irían a `public/games/<id>/`.

Estas carpetas son solo lectura: nunca se modifican.

## Trampas conocidas

- Audio con autoplay bloqueado: reproducir tras un gesto del usuario.
- Spritesheets: cargar con `Image` y arrancar el loop al `onload`.
- Juegos con UI en HTML/CSS (p. ej. Tetris con DOM) se re-dibujan en canvas o se montan como componente React; decidirlo en la Fase 3 y registrarlo en Decisions.
- Páginas estáticas: el leaderboard refleja guardados tras la caducidad de caché, no instantáneamente.
