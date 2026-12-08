# SPEC 11 — Juego Ranaria en la plataforma

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 09, SPEC 10
> **Date:** 2026-12-08
> **Objective:** Crear Ranaria (cruzar carretera y río saltando celda a celda) como motor TS en `lib/games/ranaria/`, montarlo en el reproductor de la entrada `ranaria` mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy `ranaria` (RANARIA, ARCADE, `cover-rana`, green, `sort_order` 7, «Cruza la autopista de pixeles») usa el reproductor mock de `GamePlayer` y no tiene puntuaciones. El registro genérico (SPEC 07) y la API táctil `press`/`release` (SPEC 10) ya existen, así que un juego nuevo solo añade motor, componente canvas y una entrada en `GAME_REGISTRY`.

No hay juego de referencia en `references/started-games/` ni assets: las mecánicas son diseño propio del género "cruzar carriles", cerrado en esta spec, y todo se dibuja con primitivas de canvas. Sustituye a `specs/game-jam/frogger/01-frogger-core.md`, que no seguía la arquitectura de la plataforma (página propia `/games/...`, componente monolítico, columnas de `scores` inexistentes). Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07/09 (registro, canvas 4:3 en el CRT).

---

## Scope

**In:**

- Motor en `lib/games/ranaria/`: tablero de 16x12 celdas de 40 px (canvas lógico 640x480, 4:3).
- Zonas por fila (0 = arriba): fila 0 metas, filas 1–5 río, fila 6 mediana segura, filas 7–10 carretera, fila 11 inicio seguro.
- Metas: 5 bocas de 2 columnas cada una en las columnas 1–2, 4–5, 7–8, 10–11 y 13–14. El resto de la fila 0 es muro.
- Carretera: 4 carriles con coches (1 celda) y camiones (2–3 celdas), sentido alterno, velocidad fija por carril y huecos atravesables. Tocar un vehículo mata.
- Río: 5 carriles con troncos (2–4 celdas) y grupos de tortugas (2–3 celdas), huecos de al menos 1 celda. La rana solo sobrevive en el río sobre un tronco o una tortuga visible. Sobre un apoyo, la rana se desplaza con él.
- Tortugas: en cada carril de tortugas, el primer grupo se sumerge en ciclo 3 s visible / 1,5 s sumergido; los demás grupos siempre están visibles. Sumergida no sirve de apoyo.
- Entidades en bucle: al salir por un borde reaparecen por el opuesto.
- Rana: salto discreto de 1 celda en 4 direcciones con animación de 120 ms. Durante el salto se guarda como máximo 1 dirección pendiente. Los saltos que saldrían del tablero (laterales, abajo desde la fila 11) se ignoran.
- Muerte por: (a) vehículo, (b) agua sin apoyo, (c) tortuga que se sumerge bajo la rana, (d) arrastre fuera del borde lateral en el río, (e) tiempo agotado, (f) saltar a un muro de la fila 0 o a una boca ocupada.
- Al morir: se resta una vida, la rana reaparece en la fila 11, columna 7, y el temporizador se reinicia. Sin animación de muerte.
- 3 vidas, sin vidas extra. Con 0 vidas termina la partida.
- Temporizador por intento: se reinicia al llegar a una boca y al morir. Duración `max(15, 30 − 2 × (nivel − 1))` s.
- Ronda: al llenar las 5 bocas se vacían, sube el nivel, se reconstruyen los carriles y la rana vuelve al inicio.
- Velocidad: todos los carriles se multiplican por `1,15^(nivel − 1)`, con tope `× 2,5`.
- Puntuación (todo × nivel): +10 por cada fila más alta alcanzada por primera vez en el intento, +50 por boca, +10 × segundos enteros restantes al ocupar una boca, +200 por ronda completa. El motor limita la puntuación a `10000000`.
- Controles: `←` `↑` `→` `↓` y `W` `A` `S` `D` saltan; `P` pausa.
- Táctil (SPEC 10): `press(dir)` equivale a la tecla de esa dirección (un salto por pulsación, sin repetición); `release` no hace nada. Entrada `touch` con cruceta de 4 direcciones y sin botones.
- Dibujo con primitivas: fondo por zonas, coches, camiones, troncos, tortugas (sumergidas en contorno semitransparente), rana con patas extendidas durante el salto, bocas con borde y silueta de rana si están ocupadas. Paleta neón propia de la plataforma, en constantes.
- HUD: React muestra puntuación, vidas y nivel (`initialStats: { score: 0, lives: 3, level: 1 }`). El canvas solo dibuja la barra de tiempo (6 px en el borde inferior, verde → amarillo por debajo del 50 % → rojo por debajo del 25 %). Sin texto de HUD en el canvas.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`, `press`, `release`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza.
- Canvas escalado por CSS para llenar el `.crt-screen` (4:3).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("ranaria", ...)` por estar registrado; aparece en `/juegos/ranaria` y en el Salón.
- Catálogo: se reusa la entrada `ranaria` sin migración. `title`, `short`, `long`, `cat`, `cover`, `color` y `sort_order` quedan intactos.
- Fila nueva en `references/implemented-games/juegos-implementados.md`.

**Out of scope (para futuras specs):**

- Skins `clasico`/`retro`/`neon` (las aplica `@skin-designer` tras esta spec).
- Auditoría móvil completa a 375px (la hace `@mobile-porter` tras esta spec).
- Sonido y botón de silencio.
- Animaciones de muerte, partículas.
- Bonus en bocas, enemigos en el río u otros eventos especiales.
- Vidas extra.
- Gestos (swipe) para saltar.
- Reescribir los textos de la entrada del catálogo.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `lives?` y `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
ranaria: {
  Canvas: RanariaCanvas,
  initialStats: { score: 0, lives: 3, level: 1 },
  label: "RANARIA",
  touch: { dpad: ["up", "down", "left", "right"], buttons: [] },
},
```

Contrato del motor (mismo patrón que `lib/games/snake/engine.ts`):

```ts
// lib/games/ranaria/engine.ts
export interface RanariaStats { score: number; lives: number; level: number }

export interface RanariaCallbacks {
  onStats(stats: RanariaStats): void; // solo al cambiar score, vidas o nivel
  onGameOver(finalScore: number): void; // una sola vez, al llegar a 0 vidas
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface RanariaEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
  press(input: GameInput): void; release(input: GameInput): void;
}

export function createRanariaEngine(
  canvas: HTMLCanvasElement,
  callbacks: RanariaCallbacks,
): RanariaEngine;
```

Entidades (`entities.ts`):

```ts
type Dir = 'up' | 'down' | 'left' | 'right';
type EntityKind = 'car' | 'truck' | 'log' | 'turtle';

interface Entity { x: number; width: number; kind: EntityKind; dives: boolean } // x en px, width en celdas

interface Lane {
  row: number;
  kind: 'road' | 'river';
  speed: number; // px/s, ya multiplicada por el factor de nivel
  dir: 1 | -1;
  entities: Entity[];
}

interface Frog {
  x: number; // px del borde izquierdo; fraccionaria en el río por el arrastre
  row: number;
  jumping: boolean;
  jumpT: number; // ms transcurridos del salto (0–120)
  fromX: number; fromRow: number; toX: number; toRow: number;
}
```

Estado interno del motor: `mode: 'playing' | 'ended'`, `lanes`, `frog`, `pendingDir`, `goals: boolean[5]`, `bestRow` (fila más alta del intento), `timeLeft`, `diveClock`, `score`, `lives`, `level`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`.

Colisiones:

- Carretera: choque si el rectángulo de la rana (celda con margen de 6 px) se solapa con el de un vehículo de su fila.
- Río: apoyo si el centro de la rana cae dentro de una entidad de su fila que no esté sumergida.
- Bocas: la boca se elige por la columna del centro de la rana al aterrizar en la fila 0.
- Las colisiones se evalúan al terminar el salto y en cada frame con la rana quieta.

Constantes (`constants.ts`): `COLS = 16`, `ROWS = 12`, `CELL = 40`, `W = 640`, `H = 480`, filas de zona (`ROW_GOALS = 0`, `ROW_RIVER_TOP = 1`, `ROW_RIVER_BOT = 5`, `ROW_MEDIAN = 6`, `ROW_ROAD_TOP = 7`, `ROW_ROAD_BOT = 10`, `ROW_START = 11`), `START_COL = 7`, `GOAL_COLS = [1, 4, 7, 10, 13]`, `JUMP_MS = 120`, `START_LIVES = 3`, `BASE_TIME = 30`, `TIME_STEP = 2`, `MIN_TIME = 15`, `SPEED_STEP = 1.15`, `MAX_SPEED_FACTOR = 2.5`, `DIVE_VISIBLE = 3`, `DIVE_UNDER = 1.5`, `HIT_MARGIN = 6`, puntos (`ROW_POINTS = 10`, `GOAL_POINTS = 50`, `TIME_POINTS = 10`, `ROUND_POINTS = 200`), `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores (`COLORS`).

Carriles base (nivel 1; velocidades en px/s):

| Fila | Zona | Sentido | Velocidad | Entidades |
| --- | --- | --- | --- | --- |
| 1 | río | → | 80 | 3 troncos de 2 |
| 2 | río | ← | 60 | 3 grupos de 2 tortugas |
| 3 | río | → | 100 | 2 troncos de 4 |
| 4 | río | → | 70 | 3 troncos de 3 |
| 5 | río | ← | 50 | 3 grupos de 3 tortugas |
| 7 | carretera | → | 120 | 2 coches |
| 8 | carretera | ← | 70 | 2 camiones de 2 y 3 |
| 9 | carretera | → | 90 | 3 coches |
| 10 | carretera | ← | 60 | 3 coches |

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/ranaria/constants.ts` | tamaños, zonas, tiempos, puntuación, colores, `MAX_SCORE` |
| `lib/games/ranaria/entities.ts` | tipos; `buildLanes(level)`, `moveLanes`, `isDiving`, `hitsVehicle`, `getSupport`, `goalIndexAt` |
| `lib/games/ranaria/engine.ts` | `createRanariaEngine`, input, salto, loop, update, draw |
| `components/games/ranaria-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor, expone `press`/`release` |
| `lib/games/registry.ts` (modifica) | entrada `ranaria` |
| `app/globals.css` (modifica) | `.ranaria-wrap`, `.ranaria-canvas` (4:3) |
| `references/implemented-games/juegos-implementados.md` (modifica) | fila `ranaria` |

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (paleta de zonas y entidades, canvas 4:3 en el CRT).

1. **Constantes.** Crear `constants.ts`. Verificación: `npx tsc --noEmit`.
2. **Entidades.** Crear `entities.ts` con los tipos, `buildLanes(level)` según la tabla de carriles y el factor de velocidad, movimiento en bucle, ciclo de inmersión y las funciones de colisión. Verificación: `npx tsc --noEmit`.
3. **Motor: loop, salto y dibujo.** Crear `engine.ts` con input por `keydown` (`preventDefault` en flechas solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`), salto de 120 ms con 1 dirección pendiente, arrastre en el río, loop con `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar, `draw` completo con barra de tiempo, `P`, `visibilitychange`, `press`/`release`. Verificación: `npx tsc --noEmit`.
4. **Motor: reglas.** Muertes (a–f), vidas, temporizador, bocas, ronda, niveles, puntuación, `onStats` solo al cambiar y `onGameOver` una sola vez. Verificación: `npx tsc --noEmit`.
5. **Componente canvas y registro.** Crear `ranaria-canvas.tsx` siguiendo `snake-canvas.tsx` (`ref` por prop, `useImperativeHandle` con `pause`/`resume`/`restart`/`press`/`release`, motor creado una vez, callbacks leídos de un `ref`). Añadir `ranaria` a `GAME_REGISTRY` y su fila a `juegos-implementados.md`. Verificación: en `/juegos/ranaria/jugar` se juega con teclado.
6. **Estilos.** Canvas 4:3 que llena el `.crt-screen`. Verificación: a 375px, 768px y 1440px no hay desborde ni deformación.
7. **Leaderboard y pulido.** Jugar, terminar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/ranaria` y en el Salón. `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [X] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [X] Existen `lib/games/ranaria/constants.ts`, `entities.ts`, `engine.ts` y `components/games/ranaria-canvas.tsx`.
- [X] `rocas`, `tetris`, `arkanoid`, `snake` y `ranaria` están en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [X] `juegos-implementados.md` tiene la fila `ranaria`.
- [X] La fila `ranaria` de `games` no cambia (mismos `title`, `short`, `long`, `cat`, `cover`, `color`, `sort_order`).
- [X] El tablero es de 16x12 celdas con metas (fila 0), río (1–5), mediana (6), carretera (7–10) e inicio (11) diferenciados visualmente.
- [X] La rana empieza en la fila 11, columna 7.
- [X] Cada flecha o `W` `A` `S` `D` mueve la rana exactamente 1 celda con una animación de 120 ms.
- [X] Los saltos hacia fuera del tablero se ignoran.
- [X] Vehículos, troncos y tortugas se mueven en bucle y reaparecen por el borde opuesto.
- [X] En cada carril de tortugas, un grupo alterna 3 s visible y 1,5 s sumergido.
- [X] La rana muere al tocar un vehículo, al caer al agua, al sumergirse su tortuga, al ser arrastrada fuera del borde, al agotar el tiempo y al saltar a un muro o a una boca ocupada.
- [X] Sobre un tronco o tortuga la rana se desplaza con él.
- [X] Al morir se resta 1 vida en el HUD de React y la rana vuelve al inicio con el tiempo completo.
- [X] Al llegar a una boca libre se ocupa, se dibuja la silueta y suman `(50 + 10 × segundos restantes) × nivel` puntos.
- [X] Cada fila nueva alcanzada en el intento suma `10 × nivel`; volver a una fila ya alcanzada no suma.
- [X] Al llenar las 5 bocas suman `200 × nivel`, el nivel sube en el HUD, las bocas se vacían y los carriles van un 15 % más rápido (tope × 2,5).
- [X] El tiempo por intento es `max(15, 30 − 2 × (nivel − 1))` s y la barra cambia de verde a amarillo y a rojo.
- [X] El HUD de React muestra puntuación, vidas y nivel reales; el canvas no dibuja texto de HUD.
- [X] La puntuación emitida nunca supera `10000000`.
- [X] Con 0 vidas se abre el modal FIN DEL JUEGO con la puntuación real.
- [X] JUGAR DE NUEVO reinicia la partida (score 0, 3 vidas, nivel 1) y cierra el modal; FIN abre el modal y detiene el juego.
- [X] PAUSA, `P` y ocultar la pestaña congelan entidades y temporizador, sin salto al reanudar.
- [X] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven la rana.
- [X] Las flechas no hacen scroll de la página durante la partida.
- [X] Tras SALIR y volver varias veces no hay loops duplicados ni errores en consola.
- [X] En emulación táctil la cruceta del gamepad hace saltar la rana una celda por toque.
- [X] A 375px, 768px y 1440px el canvas mantiene 4:3 y no hay scroll horizontal.
- [X] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'ranaria'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [X] La fila aparece en el top 10 de `/juegos/ranaria` y en la pestaña `ranaria` del Salón; `best` y `plays` son correctos.
- [X] `rocas`, `tetris`, `arkanoid` y `snake` siguen funcionando igual.
- [X] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [X] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** reusar la entrada `ranaria` sin migración. Ya describe el juego y evita un mock duplicado.
- **No:** fila nueva ni renombrado. No aporta nada y obliga a migrar.
- **Sí:** diseño propio del género "cruzar carriles", con nombre, mapa y estética de la plataforma. No se recrea ningún juego comercial concreto.
- **Sí:** canvas 640x480 (16x12 celdas de 40 px). Llena el `.crt-screen` 4:3 sin barras, como Snake.
- **No:** 640x560 de la spec de game jam. Deja barras en el CRT.
- **Sí:** HUD React con puntuación, vidas y nivel; el canvas solo dibuja la barra de tiempo. No toca `GameStats` ni `GamePlayer`.
- **No:** doble HUD. Duplica información en pantalla.
- **Sí:** temporizador por intento de 30 s que baja 2 s por nivel hasta 15 s. 12 filas caben con holgura en el nivel 1.
- **Sí:** puntuación multiplicada por nivel. Premia avanzar de ronda en el ranking.
- **Sí:** movimiento discreto con salto de 120 ms y la rana en px horizontales. El arrastre del río necesita posición fraccionaria; la fila sigue siendo entera.
- **Sí:** solo un grupo por carril de tortugas se sumerge. Mantiene el riesgo sin dejar carriles imposibles.
- **Sí:** `press`/`release` y `touch` mínimos en esta spec. `GAME_REGISTRY` y `GameHandle` los exigen desde SPEC 10; `@mobile-porter` audita después.
- **No:** sonido. No hay assets de audio.
- **No:** vidas extra ni animación de muerte. Menos estado; pueden ir en otra spec.
- **No:** página propia `app/games/frogger/play`. El reproductor genérico ya cubre HUD, pausa, modal y guardado.
- **Sí:** colores en `COLORS` de `constants.ts`. Facilita las skins de `@skin-designer`.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners. |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin. |
| Salto de `dt` al reanudar mueve entidades de golpe o consume tiempo | `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar. |
| Muerte injusta en el borde de un tronco | Apoyo por el centro de la rana, no por el borde. |
| Carriles imposibles en niveles altos | Tope de velocidad × 2,5 y huecos de al menos 1 celda. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score, vidas o nivel. |
| Datos cacheados del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Skins (las aplica `@skin-designer`).
- Auditoría móvil completa (la hace `@mobile-porter`).
- Sonido y botón de silencio.
- Animaciones de muerte y partículas.
- Bonus, enemigos especiales y vidas extra.
- Gestos táctiles.
- Nuevos textos del catálogo.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
