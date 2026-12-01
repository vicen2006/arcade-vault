# SPEC 09 — Juego Snake en la plataforma

> **Status:** Aprobado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-01
> **Objective:** Crear Snake como motor TS en `lib/games/snake/` usando las frutas de `references/source-assets/snake-assets/`, montarlo en el reproductor de la entrada `snake` (renombrada desde `serpentina`) mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy `serpentina` (ARCADE, `cover-snake`, green, `sort_order` 3) usa el reproductor mock de `GamePlayer` y no tiene puntuaciones. El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas y una entrada en `GAME_REGISTRY`.

No hay juego de referencia en `references/started-games/`: las mecánicas son diseño nuevo, cerrado en esta spec. Solo se reutilizan los assets de `references/source-assets/snake-assets/` (`fruits.png` y el atlas `sprites.js`). Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07/08 (registro, renombrado de entrada, canvas pixelado).

---

## Scope

**In:**

- Motor en `lib/games/snake/`: tablero de 20x15 celdas de 32 px, serpiente de longitud inicial 3 en el centro mirando a la derecha, una fruta en una celda libre aleatoria.
- Movimiento por ticks: la serpiente avanza una celda por tick. La serpiente arranca quieta hasta la primera tecla de dirección.
- Muerte: chocar con el borde del tablero o con el propio cuerpo termina la partida. Una sola vida.
- Comer una fruta: la serpiente crece 1 segmento, suma `10 × nivel` puntos y aparece otra fruta en una celda libre.
- Niveles: el nivel sube cada 5 frutas comidas (`nivel = 1 + floor(frutas / 5)`); el tick es `max(60, 150 − 10 × (nivel − 1))` ms.
- Tablero lleno (no quedan celdas libres para la fruta): fin de partida con la puntuación actual.
- Controles: `←` `↑` `→` `↓` y `W` `A` `S` `D` cambian la dirección; `P` pausa. Cola de hasta 2 giros pendientes, consumida uno por tick; se descarta un giro de 180° o igual a la dirección vigente.
- Frutas: cada fruta nueva usa un sprite aleatorio de los 22 rectángulos de `sprites.js` (fila pixel-art). Todas valen lo mismo. `fruits.png` se copia a `public/games/snake/fruits.png` y se carga con `Image`.
- Serpiente y cuadrícula dibujadas con primitivas de canvas (sin sprites): cabeza y cuerpo en tonos verdes, fondo oscuro.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- HUD React con puntuación y nivel (`initialStats: { score: 0, level: 1 }`). Sin vidas ni longitud. El canvas no dibuja texto de HUD.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza.
- Canvas lógico 640x480 (4:3) escalado por CSS para llenar el `.crt-screen` (4:3), con `image-rendering: pixelated` e `imageSmoothingEnabled = false`.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("snake", ...)` por estar registrado; aparece en `/juegos/snake` y en el Salón.
- Catálogo: migración `20261201020000_rename_serpentina_to_snake.sql` que renombra `serpentina` a `snake` (`id` y `title` = `SNAKE`); `short`, `long`, `cat`, `cover`, `color` y `sort_order` quedan intactos.
- El motor limita la puntuación a `10000000` (el máximo real ronda unos pocos miles).

**Out of scope (para futuras specs):**

- Sonido y botón de silencio (no hay archivos de audio en los assets).
- Frutas con valores distintos, frutas temporales, power-ups u obstáculos.
- Atravesar bordes (wrap) y modos de juego alternativos.
- Vidas múltiples.
- Longitud de la serpiente en el HUD de React (no se amplía `GameStats`).
- Sprites para la serpiente.
- Controles táctiles.
- Reescribir `short`/`long` de la entrada del catálogo.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
snake: {
  Canvas: SnakeCanvas,
  initialStats: { score: 0, level: 1 },
  label: "SNAKE",
},
```

Contrato del motor (mismo patrón que `lib/games/arkanoid/engine.ts`):

```ts
// lib/games/snake/engine.ts
export interface SnakeStats { score: number; level: number }

export interface SnakeCallbacks {
  onStats(stats: SnakeStats): void; // solo al cambiar score o nivel
  onGameOver(finalScore: number): void; // choque o tablero lleno
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface SnakeEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeEngine;
```

Estado interno del motor: `mode: 'ready' | 'playing' | 'ended'`, `snake` (`Cell[]`, cabeza en el índice 0), `dir`, `turnQueue` (máx. 2), `fruit` (`{ cell: Cell; sprite: number }`), `eaten`, `score`, `level`, `tickAccum`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`, `sheet`.

```ts
type Cell = { x: number; y: number }; // columnas 0–19, filas 0–14, origen arriba a la izquierda
type Dir = 'up' | 'down' | 'left' | 'right';
```

Constantes (`constants.ts`): `COLS = 20`, `ROWS = 15`, `CELL = 32`, `W = 640`, `H = 480`, `START_LENGTH = 3`, `FRUIT_POINTS = 10`, `FRUITS_PER_LEVEL = 5`, `BASE_TICK_MS = 150`, `TICK_STEP_MS = 10`, `MIN_TICK_MS = 60`, `MAX_TURN_QUEUE = 2`, `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores (`BG`, `GRID`, `HEAD`, `BODY`).

Sprites (`sprites.ts`): `FRUIT_RECTS: { x; y; w; h }[]` con los 22 rectángulos de `sprites.js` (los nombres del atlas no se usan), `FRUITS_SRC = '/games/snake/fruits.png'`, `loadFruits(): Promise<HTMLImageElement>`, `drawFruit(ctx, sheet, rectIndex, cell)` que ajusta el sprite a la celda conservando su proporción.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/snake/constants.ts` | tamaños, tiempos, puntuación, colores, `MAX_SCORE` |
| `lib/games/snake/sprites.ts` | `FRUIT_RECTS`, `FRUITS_SRC`, `loadFruits`, `drawFruit` |
| `lib/games/snake/entities.ts` | tipos `Cell`, `Dir`; `createSnake()`, `nextHead`, `isOpposite`, `hitsWall`, `hitsSelf`, `randomFreeCell` |
| `lib/games/snake/engine.ts` | `createSnakeEngine`, input, cola de giros, loop por ticks, update, draw |
| `components/games/snake-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` (modifica) | entrada `snake` |
| `app/globals.css` (modifica) | `.snake-wrap`, `.snake-canvas` (4:3, `pixelated`) |
| `public/games/snake/fruits.png` | copia de `references/source-assets/snake-assets/fruits.png` |
| `supabase/migrations/20261201020000_rename_serpentina_to_snake.sql` | renombra la entrada |

Migración: inserta `snake` con `title = 'SNAKE'` y el resto de columnas copiadas de `serpentina`, mueve sus `scores` (`scores_game_id_fkey` no tiene `ON UPDATE CASCADE`) y borra `serpentina`. Mismo patrón que `20261201010000_rename_bloque_buster_to_arkanoid.sql`.

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components, refs/efectos en React 19 y archivos estáticos de `public/`. Usar `/frontend-design` para los ajustes visuales (colores de la serpiente y cuadrícula, canvas 4:3 en el CRT).

1. **Catálogo.** Crear la migración y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, short, cat, cover, color, sort_order from games order by sort_order`) muestra `snake` / `SNAKE` en `sort_order` 3 y no `serpentina`; `/juegos/snake` carga con el mock y `/juegos/serpentina` da 404.
2. **Assets.** Copiar `fruits.png` a `public/games/snake/` (sin modificar `references/`). Verificación: `/games/snake/fruits.png` responde 200 con `npm run dev`.
3. **Constantes y sprites.** Crear `constants.ts` y `sprites.ts` con los 22 rectángulos de `sprites.js`. Verificación: `npx tsc --noEmit`.
4. **Entidades.** Crear `entities.ts` con la serpiente inicial, cálculo de la siguiente cabeza, choques y celda libre aleatoria. Verificación: `npx tsc --noEmit`.
5. **Motor.** Crear `engine.ts`: carga de `fruits.png` antes del primer frame (con guarda `destroyed`), input por `keydown` (`preventDefault` en flechas solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`), cola de giros, loop con `dt` limitado a `MAX_DT`, acumulador de tick y `lastTime` reiniciado al reanudar, crecimiento, puntuación, niveles, fin por choque o tablero lleno, `onStats` solo al cambiar, `onGameOver` una sola vez, `P`, `visibilitychange`. Verificación: `npx tsc --noEmit`.
6. **Componente canvas y registro.** Crear `snake-canvas.tsx` siguiendo `arkanoid-canvas.tsx` sin el botón de silencio (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`). Añadir `snake` a `GAME_REGISTRY`. Verificación: en `/juegos/snake/jugar` se juega con teclado.
7. **Estilos.** Canvas 4:3 que llena el `.crt-screen`, `pixelated`, compatible con el aviso de teclado. Verificación: a 375px, 768px y 1440px no hay desborde ni deformación.
8. **Leaderboard y pulido.** Jugar, terminar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/snake` y en el Salón. `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [X] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [X] Existen `lib/games/snake/constants.ts`, `sprites.ts`, `entities.ts`, `engine.ts` y `components/games/snake-canvas.tsx`.
- [X] `rocas`, `tetris`, `arkanoid` y `snake` están en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [X] `games` tiene la fila `snake` con `title = 'SNAKE'`, `cat = 'ARCADE'`, `cover = 'cover-snake'`, `color = 'green'`, `sort_order = 3` y los mismos `short` y `long` que tenía `serpentina`; `serpentina` ya no existe.
- [X] `/juegos/snake` muestra la portada y textos del catálogo; `/juegos/serpentina` devuelve 404.
- [X] El tablero es de 20x15 celdas y la serpiente empieza con 3 segmentos en el centro, quieta hasta la primera tecla de dirección.
- [X] Flechas y `W` `A` `S` `D` cambian la dirección; `P` pausa.
- [X] Pulsar la dirección opuesta a la actual no hace nada.
- [X] Dos giros pulsados dentro del mismo tick se aplican en ticks consecutivos (p. ej. `↑` y `←` rápido desde la derecha produce una U sin morir).
- [X] Comer una fruta alarga la serpiente 1 segmento y suma `10 × nivel` puntos.
- [X] La fruta nueva nunca aparece sobre la serpiente y usa un sprite de `fruits.png` elegido al azar.
- [X] Tras 5 frutas el nivel pasa a 2; en el nivel N el tick dura `max(60, 150 − 10 × (N − 1))` ms.
- [X] Chocar con un borde o con el propio cuerpo abre el modal FIN DEL JUEGO con la puntuación real.
- [x] El HUD de React muestra puntuación y nivel reales y no muestra vidas; el canvas no dibuja texto de HUD.
- [x] La puntuación emitida nunca supera `10000000`.
- [x] JUGAR DE NUEVO reinicia la partida (score 0, nivel 1, longitud 3) y cierra el modal; FIN abre el modal y detiene el juego.
- [x] PAUSA, `P` y ocultar la pestaña congelan la serpiente, sin avance múltiple de ticks al reanudar.
- [x] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven la serpiente.
- [x] Las flechas no hacen scroll de la página durante la partida.
- [x] Tras SALIR y volver varias veces no hay loops duplicados (la serpiente va a velocidad normal) ni errores en consola.
- [x] A 375px, 768px y 1440px el canvas mantiene 4:3, se ve pixelado sin desenfoque y no hay scroll horizontal.
- [x] En emulación táctil se ve "REQUIERE TECLADO".
- [x] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'snake'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [x] La fila aparece en el top 10 de `/juegos/snake` y en la pestaña `snake` del Salón; `best` y `plays` son correctos.
- [x] `rocas`, `tetris` y `arkanoid` siguen funcionando igual (partida, guardado, leaderboard).
- [x] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [x] `references/source-assets/snake-assets/` queda sin modificar.
- [x] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** renombrar `serpentina` a `snake` (`title` `SNAKE`) con textos, portada, color y orden intactos. Id, URL y título coinciden con el juego, como en `caida → tetris` y `bloque-buster → arkanoid`.
- **No:** fila nueva. Dejaría `serpentina` duplicada como mock.
- **Sí:** diseño nuevo de mecánicas cerrado en esta spec. No hay juego de referencia, solo assets.
- **Sí:** bordes como muro mortal. Es el Snake clásico.
- **No:** wrap en los bordes. Cambia la dificultad y se puede hacer como modo en otra spec.
- **Sí:** niveles cada 5 frutas con tick decreciente (150 → 60 ms) y `10 × nivel` por fruta. Da progresión y ranking con poco estado.
- **Sí:** fruta aleatoria de los 22 sprites, todas con el mismo valor. Aprovecha el atlas sin añadir reglas.
- **Sí:** usar los rectángulos de `sprites.js` por índice e ignorar sus nombres. Los nombres no coinciden con los dibujos (p. ej. `banana` es una naranja), pero con elección aleatoria no importa.
- **No:** sonido. No hay archivos de audio en los assets; sintetizarlo es diseño extra.
- **Sí:** serpiente dibujada con primitivas de canvas. Los assets solo traen frutas.
- **Sí:** canvas 640x480 (4:3). Llena el `.crt-screen` 4:3 sin barras negras.
- **Sí:** HUD React con puntuación y nivel; sin vidas ni longitud. No obliga a tocar `GameStats` ni `GamePlayer`.
- **Sí:** una vida y longitud inicial 3. Snake clásico; morir abre el modal.
- **Sí:** cola de hasta 2 giros y arranque quieto. Evita perder giros rápidos y muertes al cargar.
- **Sí:** el motor limita la puntuación a `10000000`. Coherente con Tetris y Arkanoid.
- **No:** controles táctiles. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **No:** iframe con un juego estático. Comunicación torpe con HUD y modal.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops o dos cargas de `fruits.png` | `destroy()` cancela rAF y listeners; el callback de carga no arranca nada si `destroyed`. |
| El loop arranca antes de cargar `fruits.png` | El primer frame se pide tras resolver `loadFruits`; antes se pinta solo `BG`. |
| Los nombres de `sprites.js` no coinciden con los dibujos | Se usan los rectángulos por índice; los nombres se descartan. |
| `fruits.png` (3790x442) desenfocado al reducir a 32 px | `imageSmoothingEnabled = false` y sprite pixel-art; revisión visual a tres anchos. |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| Varios ticks de golpe al reanudar o con `dt` grande | `dt` limitado a `MAX_DT`, `lastTime` reiniciado al reanudar y como máximo un tick por frame. |
| Giro de 180° colado por la cola de giros | Cada giro se valida contra el último de la cola (o la dirección vigente), no solo contra `dir`. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score o nivel. |
| Enlaces antiguos a `/juegos/serpentina` | Aceptado: 404, como pasó con `caida` y `bloque-buster`. |
| Datos cacheados del leaderboard tardan en reflejar el guardado o el renombrado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Sonido y botón de silencio.
- Frutas especiales, power-ups y obstáculos.
- Wrap en los bordes y otros modos.
- Vidas múltiples y longitud en el HUD.
- Sprites de la serpiente.
- Controles táctiles.
- Nuevos textos del catálogo.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
