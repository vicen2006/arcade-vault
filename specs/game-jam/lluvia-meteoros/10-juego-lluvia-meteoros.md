# SPEC 10 — Juego Lluvia de Meteoros en la plataforma

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear Lluvia de Meteoros como motor TS en `lib/games/lluvia-meteoros/`, montarlo en el reproductor de una entrada nueva `lluvia-meteoros` del catálogo mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Tema de la game jam: **Espacio**. El catálogo (`arkanoid`, `tetris`, `snake`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel`) no tiene un juego de supervivencia de esquiva continua: `rocas` es un shooter con inercia y `invasores` sigue en mock. Esta spec añade un ARCADE de esquiva puro, de una sola vida y partidas de 1–3 minutos, ideal para competir por tiempo y cristales.

El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas, entrada en `GAME_REGISTRY` y una fila en `games`. No hay juego de referencia en `references/`: las mecánicas son diseño nuevo, cerrado en esta spec. Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07 (registro, canvas pixelado, aviso de teclado).

---

## Scope

**In:**

- Motor en `lib/games/lluvia-meteoros/`: canvas lógico 640x480, nave en la base que se mueve solo en horizontal, meteoros que caen y cristales que se recogen.
- Nave: rectángulo de colisión 28x20 px, `y` fija a `H - 40`, velocidad horizontal 320 px/s, limitada al ancho del canvas. Arranca centrada y quieta.
- Meteoros: círculos de radio aleatorio 10–24 px que aparecen justo encima del borde superior en una `x` aleatoria y caen en vertical con rotación visual. Chocar con la nave termina la partida (una sola vida).
- Cristales: rombo de 12 px que cae a velocidad constante; recogerlo suma `50 × nivel`. Aparece uno cada 5 s (con la partida en marcha), nunca superpuesto a un meteoro.
- Puntuación por supervivencia: `10 × nivel` puntos por segundo de partida, acumulados por fracciones y emitidos como entero.
- Niveles: `nivel = min(20, 1 + floor(t / 15))` con `t` en segundos de partida. Intervalo de aparición de meteoros `max(250, 900 − 60 × (nivel − 1))` ms y velocidad de caída `120 + 18 × (nivel − 1) + azar(0–60)` px/s.
- Controles: `←` `→` y `A` `D` mueven la nave; `P` pausa. Sin disparo.
- Fondo con 3 capas de estrellas (parallax simple) dibujado con primitivas; nave, meteoros y cristales con primitivas de canvas (sin sprites ni assets).
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- HUD React con puntuación y nivel (`initialStats: { score: 0, level: 1 }`). Sin vidas. El canvas no dibuja texto de HUD.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza.
- Canvas 640x480 (4:3) escalado por CSS para llenar el `.crt-screen` (4:3), con `image-rendering: pixelated` e `imageSmoothingEnabled = false`.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("lluvia-meteoros", ...)` por estar registrado; aparece en `/juegos/lluvia-meteoros` y en el Salón.
- Catálogo: fila nueva `lluvia-meteoros` (ARCADE, `cover-meteoros`, cyan, `sort_order` 9) con la migración `20261203000000_game_lluvia_meteoros.sql`; la portada `.cover-meteoros` se añade a `app/globals.css`.
- El motor limita la puntuación a `10000000` (el máximo real ronda unos pocos miles).

**Out of scope (para futuras specs):**

- Sonido y botón de silencio.
- Power-ups (escudo, imán de cristales), vidas múltiples y jefes.
- Movimiento vertical, disparo y obstáculos distintos de meteoros.
- Controles táctiles.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
"lluvia-meteoros": {
  Canvas: LluviaMeteorosCanvas,
  initialStats: { score: 0, level: 1 },
  label: "LLUVIA DE METEOROS",
},
```

Contrato del motor (mismo patrón que `lib/games/snake/engine.ts`):

```ts
// lib/games/lluvia-meteoros/engine.ts
export interface LluviaMeteorosStats { score: number; level: number }

export interface LluviaMeteorosCallbacks {
  onStats(stats: LluviaMeteorosStats): void; // solo al cambiar score o nivel
  onGameOver(finalScore: number): void; // choque con un meteoro
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface LluviaMeteorosEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function createLluviaMeteorosEngine(
  canvas: HTMLCanvasElement,
  callbacks: LluviaMeteorosCallbacks,
): LluviaMeteorosEngine;
```

Estado interno del motor: `mode: 'ready' | 'playing' | 'ended'`, `ship` (`{ x, vx }`), `meteors` (`Meteor[]`), `crystals` (`Crystal[]`), `stars` (3 capas), `elapsed` (s de partida), `scoreFloat`, `score`, `level`, `meteorTimer`, `crystalTimer`, `keys`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`.

```ts
type Meteor = { x: number; y: number; r: number; vy: number; rot: number; spin: number };
type Crystal = { x: number; y: number; vy: number };
```

`mode` pasa de `ready` a `playing` con la primera pulsación de dirección; el reloj de partida y los temporizadores no avanzan en `ready`.

Constantes (`constants.ts`): `W = 640`, `H = 480`, `SHIP_W = 28`, `SHIP_H = 20`, `SHIP_Y = H - 40`, `SHIP_SPEED = 320`, `METEOR_R_MIN = 10`, `METEOR_R_MAX = 24`, `BASE_SPAWN_MS = 900`, `SPAWN_STEP_MS = 60`, `MIN_SPAWN_MS = 250`, `BASE_FALL = 120`, `FALL_STEP = 18`, `FALL_JITTER = 60`, `CRYSTAL_SIZE = 12`, `CRYSTAL_FALL = 140`, `CRYSTAL_EVERY_MS = 5000`, `CRYSTAL_POINTS = 50`, `SURVIVAL_POINTS = 10`, `LEVEL_SECONDS = 15`, `MAX_LEVEL = 20`, `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores (`BG`, `SHIP`, `METEOR`, `CRYSTAL`, `STAR`).

Colisión: círculo contra rectángulo (`circleHitsRect(cx, cy, r, rx, ry, rw, rh)`); el cristal se recoge cuando su caja de 12 px solapa la de la nave.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/lluvia-meteoros/constants.ts` | tamaños, tiempos, puntuación, colores, `MAX_SCORE` |
| `lib/games/lluvia-meteoros/entities.ts` | tipos `Meteor`, `Crystal`; `spawnMeteor`, `spawnCrystal`, `circleHitsRect`, `levelAt`, `spawnIntervalFor`, `fallSpeedFor`, `drawShip`, `drawMeteor`, `drawCrystal`, `createStars`, `drawStars` |
| `lib/games/lluvia-meteoros/engine.ts` | `createLluviaMeteorosEngine`, input, loop, update, draw |
| `components/games/lluvia-meteoros-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` (modifica) | entrada `lluvia-meteoros` |
| `app/globals.css` (modifica) | `.lluvia-wrap`, `.lluvia-canvas` (4:3, `pixelated`) y `.cover-meteoros` |
| `supabase/migrations/20261203000000_game_lluvia_meteoros.sql` | fila nueva en `games` |

Migración (solo `insert`, sin cambios de esquema):

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'lluvia-meteoros',
  'LLUVIA DE METEOROS',
  'Esquiva la tormenta de rocas y recoge cristales.',
  'Una nave solitaria cruza un campo de meteoros. Muévete a izquierda y derecha, esquiva las rocas que caen cada vez más rápido y recoge cristales para disparar tu puntuación. Una sola vida: aguanta todo lo que puedas.',
  'ARCADE', 'cover-meteoros', 'cyan', 9
);
```

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (portada `cover-meteoros`, paleta de nave/meteoros/cristales, canvas 4:3 en el CRT).

1. **Catálogo.** Crear la migración y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, cat, cover, color, sort_order from games order by sort_order`) muestra `lluvia-meteoros` en `sort_order` 9; `/juegos/lluvia-meteoros` carga con el mock.
2. **Constantes y entidades.** Crear `constants.ts` y `entities.ts` (generadores, colisión, curvas de nivel, dibujo con primitivas, estrellas). Verificación: `npx tsc --noEmit`.
3. **Motor.** Crear `engine.ts`: input por `keydown`/`keyup` (`preventDefault` en flechas solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`), loop con `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar, estado `ready` hasta la primera tecla, temporizadores de meteoros y cristales, puntuación por supervivencia y cristales, niveles, fin por choque, `onStats` solo al cambiar, `onGameOver` una sola vez, `P`, `visibilitychange`. Verificación: `npx tsc --noEmit`.
4. **Componente canvas y registro.** Crear `lluvia-meteoros-canvas.tsx` siguiendo `snake-canvas.tsx` (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`). Añadir `lluvia-meteoros` a `GAME_REGISTRY`. Verificación: en `/juegos/lluvia-meteoros/jugar` se juega con teclado.
5. **Estilos y portada.** `.lluvia-wrap`/`.lluvia-canvas` 4:3 que llena el `.crt-screen`, `pixelated`, compatible con el aviso de teclado; `.cover-meteoros` (degradado espacial, meteoros y nave con gradientes). Verificación: a 375px, 768px y 1440px no hay desborde ni deformación; la portada se ve en biblioteca, detalle y home.
6. **Leaderboard.** Jugar, terminar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/lluvia-meteoros` y en el Salón. Verificación: `best` y `plays` correctos.
7. **Pulido.** `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Existen `lib/games/lluvia-meteoros/constants.ts`, `entities.ts`, `engine.ts` y `components/games/lluvia-meteoros-canvas.tsx`.
- [ ] `lluvia-meteoros` está en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [ ] `games` tiene la fila `lluvia-meteoros` con `title = 'LLUVIA DE METEOROS'`, `cat = 'ARCADE'`, `cover = 'cover-meteoros'`, `color = 'cyan'` y `sort_order = 9`.
- [ ] `/juegos/lluvia-meteoros` muestra la portada y los textos del catálogo.
- [ ] La nave empieza centrada y quieta; nada cae ni suma puntos hasta la primera pulsación de dirección.
- [ ] `←` `→` y `A` `D` mueven la nave a 320 px/s sin salir del canvas; `P` pausa.
- [ ] Un meteoro que toca la nave abre el modal FIN DEL JUEGO con la puntuación real; un meteoro que apenas la roza sin solapar el rectángulo de 28x20 no la mata.
- [ ] Recoger un cristal suma `50 × nivel` y lo hace desaparecer; no aparece un cristal sobre un meteoro.
- [ ] La puntuación sube `10 × nivel` por segundo de partida y el HUD muestra el valor real.
- [ ] A los 15 s el nivel pasa a 2; en el nivel N los meteoros aparecen cada `max(250, 900 − 60 × (N − 1))` ms y el nivel no supera 20.
- [ ] El HUD de React muestra puntuación y nivel reales y no muestra vidas; el canvas no dibuja texto de HUD.
- [ ] La puntuación emitida nunca supera `10000000`.
- [ ] JUGAR DE NUEVO reinicia la partida (score 0, nivel 1, nave centrada, sin meteoros) y cierra el modal; FIN abre el modal y detiene el juego.
- [ ] PAUSA, `P` y ocultar la pestaña congelan meteoros, cristales y el reloj de partida, sin salto de `dt` ni puntos extra al reanudar.
- [ ] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven la nave.
- [ ] Las flechas no hacen scroll de la página durante la partida.
- [ ] Tras SALIR y volver varias veces no hay loops duplicados (los meteoros caen a velocidad normal) ni errores en consola.
- [ ] A 375px, 768px y 1440px el canvas mantiene 4:3, se ve pixelado sin desenfoque y no hay scroll horizontal.
- [ ] En emulación táctil se ve "REQUIERE TECLADO".
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'lluvia-meteoros'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [ ] La fila aparece en el top 10 de `/juegos/lluvia-meteoros` y en la pestaña `lluvia-meteoros` del Salón; `best` y `plays` son correctos.
- [ ] `rocas`, `tetris`, `arkanoid` y `snake` siguen funcionando igual (partida, guardado, leaderboard).
- [ ] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [ ] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** fila nueva en `games` (ARCADE, cyan, `sort_order` 9). No hay entrada del catálogo que encaje con una esquiva espacial; reusar una dejaría a otro juego sin su id.
- **Sí:** diseño nuevo de mecánicas cerrado en esta spec. No hay referencia en `references/`.
- **Sí:** una sola vida y puntuación por supervivencia más cristales. Da partidas cortas y un ranking claro con poco estado.
- **Sí:** movimiento solo horizontal. Hace el juego legible con dos teclas y evita solapar con `rocas`.
- **Sí:** niveles cada 15 s con tope 20. Mantiene la dificultad acotada y la puntuación muy por debajo de `10000000`.
- **Sí:** nave, meteoros y cristales con primitivas de canvas. No hacen falta assets y la portada se hace en CSS.
- **Sí:** arranque quieto hasta la primera tecla. Evita morir antes de poder reaccionar.
- **No:** sonido. Sintetizarlo es diseño extra; puede ir en otra spec.
- **No:** power-ups ni disparo. Cada uno añade estado y reglas.
- **No:** controles táctiles. Se avisa con "REQUIERE TECLADO".
- **No:** iframe con un juego estático. Comunicación torpe con HUD y modal.
- **Sí:** el motor limita la puntuación a `10000000`. Coherente con Tetris, Arkanoid y Snake.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score o nivel (el score se redondea a entero antes de comparar). |
| Salto de `dt` al reanudar da puntos o meteoros de golpe | `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar. |
| Meteoros imposibles de esquivar (muro de rocas) | Intervalo mínimo 250 ms y `x` elegida evitando solapar el último meteoro aparecido en menos de 600 ms. |
| Cristal que aparece bajo un meteoro | Reintentar la `x` hasta 5 veces; si falla, se salta ese cristal. |
| Colisión injusta por cajas demasiado grandes | Círculo del meteoro contra rectángulo de 28x20 con la punta de la nave excluida del hitbox (la caja es más pequeña que el dibujo). |
| Escalado CSS deforma o desenfoca el canvas | `aspect-ratio: 4 / 3`, `image-rendering: pixelated`; revisión a tres anchos. |
| Enlaces o caché del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Sonido y botón de silencio.
- Power-ups, vidas múltiples, jefes y disparo.
- Movimiento vertical y obstáculos nuevos.
- Controles táctiles.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
