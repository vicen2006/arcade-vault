# SPEC 11 — Juego Trazado en la plataforma

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear Trazado (colocar tramos de autopista en una cuadrícula antes de que el coche los recorra) como motor TS en `lib/games/trazado/`, añadirlo al catálogo con una fila nueva `trazado`, montarlo mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy el catálogo tiene 8 entradas (`arkanoid`, `tetris`, `snake`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel`) y 4 juegos con motor real (`rocas`, `tetris`, `arkanoid`, `snake`). PUZZLE solo tiene `tetris`. El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas, una entrada en `GAME_REGISTRY` y una fila en `games`.

Trazado es diseño nuevo de la game jam con tema "Autopista": en vez de conducir, el jugador construye la autopista por delante de un coche que no se detiene. Es un puzzle de conexión de tramos bajo presión de tiempo, mecánica que no existe en el catálogo ni en los demás juegos de la jam. No hay juego de referencia ni assets: todas las mecánicas, constantes y fórmulas se cierran en esta spec y el arte se dibuja con primitivas de canvas. Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07/09 (registro, canvas 4:3 en el CRT, HUD React).

---

## Scope

**In:**

- Motor en `lib/games/trazado/`: cuadrícula de 9x7 casillas de 56 px, panel izquierdo con la cola de los 5 próximos tramos y barra superior con la cuenta atrás y el progreso del nivel.
- Tramos colocables (7 tipos) con sus aberturas: recta horizontal `H` (O, E), recta vertical `V` (N, S), curvas `NE` (N, E), `NW` (N, O), `SE` (S, E), `SW` (S, O) y cruce `X` (N, S, E, O; se atraviesa siempre en línea recta).
- Probabilidad de cada tramo nuevo en la cola: `H` 15 %, `V` 15 %, cada curva 14 %, `X` 14 %.
- Casillas fijas: **rampa de entrada** en la columna 0, fila aleatoria 1–5, con abertura solo al E; **obras** en `min(10, 2 + nivel)` casillas aleatorias distintas, nunca en la rampa ni en la casilla al E de la rampa.
- Cursor: empieza en la casilla al E de la rampa; `←` `↑` `→` `↓` y `W` `A` `S` `D` lo mueven una casilla (limitado a la cuadrícula, sin wrap).
- Colocar: `Espacio` o `Enter` pone el primer tramo de la cola en la casilla del cursor si está vacía o tiene un tramo no recorrido. La cola avanza y entra un tramo aleatorio al final. Reemplazar un tramo no recorrido resta 10 puntos (sin bajar de 0). No se puede colocar sobre la rampa, sobre obras, sobre un tramo ya recorrido ni sobre la casilla en la que está el coche.
- Cuenta atrás por nivel: `max(6, 16 − 2 × (nivel − 1))` s; al llegar a 0 el coche sale de la rampa hacia el E.
- Coche: recorre cada casilla en `max(0,5, 1,6 − 0,1 × (nivel − 1))` s, siguiendo una recta o un cuarto de circunferencia según el tramo. Al terminar una casilla pasa a la vecina en su dirección de salida.
- Parada: el coche se detiene si la vecina está fuera de la cuadrícula, vacía, es obra o rampa, no tiene abertura en el lado de entrada, es un tramo no cruce ya recorrido, o es un cruce ya recorrido en ese mismo eje.
- Turbo: `F` durante la cuenta atrás hace salir el coche al instante; `F` con el coche en marcha activa el turbo hasta el fin del nivel (0,12 s por casilla y puntos de tramo ×2).
- Puntuación: `20 × nivel` por cada casilla en la que entra el coche (×2 en turbo); `200 × nivel` al recorrer un cruce por su segundo eje; `500 × nivel` al completar el nivel.
- Meta por nivel: `8 + 2 × (nivel − 1)` tramos recorridos. Si el coche se detiene con al menos la meta, el nivel se completa: overlay TRAMO COMPLETADO en el canvas durante 1,5 s y carga del nivel siguiente (cuadrícula nueva, rampa y obras nuevas, cola conservada, turbo desactivado). Si se detiene sin llegar a la meta, fin de partida.
- Barra superior del canvas: `ARRANCA EN N` durante la cuenta atrás (N entero, redondeo hacia arriba), `TRAMOS n/m` y `TURBO` cuando está activo. Barra inferior con la ayuda de teclas.
- Arte con primitivas de canvas: casillas oscuras con rejilla, tramos de asfalto gris con bordes amarillos y línea central discontinua, tramos recorridos con bordes en amarillo brillante, obras como barreras a rayas naranjas y blancas, rampa verde, cursor amarillo con pulso de 600 ms, fantasma del tramo siguiente bajo el cursor con alpha 0,4, coche magenta con faros.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- HUD React con puntuación y nivel (`initialStats: { score: 0, level: 1 }`). Sin vidas. El canvas no dibuja texto de puntuación ni nivel.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza.
- Canvas lógico 640x480 (4:3) escalado por CSS para llenar el `.crt-screen` (4:3), como Snake.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("trazado", ...)` por estar registrado; aparece en `/juegos/trazado` y en el Salón.
- Catálogo: migración `20261203010000_game_trazado.sql` que inserta la fila `trazado` (`sort_order` 10).
- Portada: clase nueva `.cover-trazado` en `app/globals.css` (CSS puro).
- El motor limita la puntuación a `10000000`.

**Out of scope (para futuras specs):**

- Sonido y botón de silencio.
- Niveles diseñados a mano, salidas obligatorias o casillas de bonus.
- Rotar tramos, deshacer o descartar tramos de la cola.
- Ratón o clic para colocar.
- Varios coches o tráfico en la cuadrícula.
- Controles táctiles.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
trazado: {
  Canvas: TrazadoCanvas,
  initialStats: { score: 0, level: 1 },
  label: "TRAZADO",
},
```

Contrato del motor (mismo patrón que `lib/games/snake/engine.ts`):

```ts
// lib/games/trazado/engine.ts
export interface TrazadoStats { score: number; level: number }

export interface TrazadoCallbacks {
  onStats(stats: TrazadoStats): void; // solo al cambiar score o nivel
  onGameOver(finalScore: number): void; // el coche se detiene sin llegar a la meta
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface TrazadoEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function createTrazadoEngine(
  canvas: HTMLCanvasElement,
  callbacks: TrazadoCallbacks,
): TrazadoEngine;
```

Estado interno del motor: `mode: 'countdown' | 'driving' | 'levelcomplete' | 'ended'`, `board` (`Cell[][]`, 7 filas x 9 columnas), `ramp` (`{ col: 0; row }`), `queue` (`TileKind[]`, 5), `cursor` (`{ col, row }`), `car` (`{ col, row, from: Side, to: Side, progress }`), `countdown`, `levelTimer`, `turbo`, `traversed`, `score`, `level`, `cursorPulse`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`.

```ts
type Side = 'N' | 'S' | 'E' | 'W';
type TileKind = 'H' | 'V' | 'NE' | 'NW' | 'SE' | 'SW' | 'X';

type Cell =
  | { type: 'empty' }
  | { type: 'ramp' }
  | { type: 'works' }
  | { type: 'tile'; kind: TileKind; used: boolean; usedH: boolean; usedV: boolean };
// usedH/usedV solo se usan en el cruce X; used en el resto
```

Convenciones: columnas 0–8, filas 0–6, origen arriba a la izquierda; la casilla `(col, row)` se dibuja en `x = BOARD_X + col × CELL`, `y = BOARD_Y + row × CELL`.

Constantes (`constants.ts`): `W = 640`, `H = 480`, `COLS = 9`, `ROWS = 7`, `CELL = 56`, `BOARD_X = 120`, `BOARD_Y = 44`, `QUEUE_X = 32`, `QUEUE_Y = 44`, `QUEUE_SIZE = 5`, `QUEUE_STEP = 64`, `OPENINGS: Record<TileKind, Side[]>`, `TILE_WEIGHTS = { H: 15, V: 15, NE: 14, NW: 14, SE: 14, SW: 14, X: 14 }`, `RAMP_ROW_MIN = 1`, `RAMP_ROW_MAX = 5`, `BASE_OBSTACLES = 2`, `MAX_OBSTACLES = 10`, `BASE_GOAL = 8`, `GOAL_STEP = 2`, `BASE_COUNTDOWN_S = 16`, `COUNTDOWN_STEP_S = 2`, `MIN_COUNTDOWN_S = 6`, `BASE_TILE_S = 1.6`, `TILE_STEP_S = 0.1`, `MIN_TILE_S = 0.5`, `TURBO_TILE_S = 0.12`, `TILE_POINTS = 20`, `TURBO_MULT = 2`, `CROSS_BONUS = 200`, `LEVEL_BONUS = 500`, `REPLACE_PENALTY = 10`, `LEVEL_COMPLETE_S = 1.5`, `GHOST_ALPHA = 0.4`, `CURSOR_PULSE_MS = 600`, `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores (`BG = '#0b0b1a'`, `GRID = '#1c1c30'`, `ASPHALT = '#2a2a3a'`, `ROAD_EDGE = '#f5ff00'`, `RAMP = '#00ff88'`, `WORKS = '#ff7700'`, `CAR = '#ff006e'`, `CURSOR = '#f5ff00'`).

Fórmulas por nivel `n`: meta `8 + 2 × (n − 1)`; cuenta atrás `max(6, 16 − 2 × (n − 1))` s; tiempo por casilla `max(0,5, 1,6 − 0,1 × (n − 1))` s; obras `min(10, 2 + n)`.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/trazado/constants.ts` | tamaños, `OPENINGS`, pesos, fórmulas por nivel, puntuación, colores, `MAX_SCORE` |
| `lib/games/trazado/entities.ts` | tipos `Side`, `TileKind`, `Cell`; `buildBoard(level)`, `randomTile`, `canPlace`, `exitSide(kind, from)`, `nextCell`, `canEnter`, `drawCell`, `drawTile`, `drawCar` |
| `lib/games/trazado/engine.ts` | `createTrazadoEngine`, input, cursor, colocación, cuenta atrás, avance del coche, puntuación, niveles, overlay TRAMO COMPLETADO, draw de cola y barras |
| `components/games/trazado-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` (modifica) | entrada `trazado` |
| `app/globals.css` (modifica) | `.trazado-wrap`, `.trazado-canvas` (4:3) y `.cover-trazado` |
| `supabase/migrations/20261203010000_game_trazado.sql` | inserta la fila `trazado` |

Migración (solo `insert`, sin cambios de esquema; no se aplica al escribir esta spec):

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('trazado', 'TRAZADO', 'Construye la autopista antes de que llegue el coche.', 'Un coche espera en la rampa de entrada con el motor en marcha. Coloca rectas, curvas y cruces sobre la cuadrícula para abrirle camino entre las obras. Si la carretera se acaba antes de la meta, se acabó el viaje.', 'PUZZLE', 'cover-trazado', 'yellow', 10);
```

Portada `.cover-trazado`: fondo `radial-gradient(circle at 50% 50%, #1f1a00, #0a0a18)`; en `::after`, rejilla tenue (`repeating-linear-gradient` en ambos ejes cada 28 px) y un camino amarillo en forma de L con una curva (dos `linear-gradient` de 10 px de grosor), con `drop-shadow` amarillo y un punto magenta (coche) al inicio del camino.

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (tramos, cola, barras del canvas, canvas 4:3 en el CRT y portada).

1. **Catálogo.** Crear `supabase/migrations/20261203010000_game_trazado.sql` y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, short, cat, cover, color, sort_order from games order by sort_order`) muestra `trazado` / `TRAZADO` / PUZZLE / `cover-trazado` / yellow en `sort_order` 10; `/juegos/trazado` carga con el mock (portada aún sin estilo).
2. **Constantes.** Crear `constants.ts` con todos los valores y fórmulas del Data model. Verificación: `npx tsc --noEmit`.
3. **Entidades.** Crear `entities.ts`: generación del tablero (rampa y obras), tramo aleatorio por pesos, reglas de colocación, salida de cada tramo según el lado de entrada, vecina, regla de entrada y dibujo de casillas, tramos y coche. Verificación: `npx tsc --noEmit`.
4. **Motor.** Crear `engine.ts`: input por `keydown` (`preventDefault` en flechas, `Space` y `Enter` solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`), estados `countdown`/`driving`/`levelcomplete`/`ended`, loop con `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar, cuenta atrás, avance del coche por `progress`, parada, turbo, puntuación, cambio de nivel, overlay TRAMO COMPLETADO, `onStats` solo al cambiar, `onGameOver` una sola vez, `P`, `visibilitychange`. Verificación: `npx tsc --noEmit`.
5. **Componente canvas y registro.** Crear `trazado-canvas.tsx` siguiendo `snake-canvas.tsx` (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`). Añadir `trazado` a `GAME_REGISTRY`. Verificación: en `/juegos/trazado/jugar` se juega con teclado y el HUD muestra puntuación y nivel.
6. **Estilos y portada.** Canvas 4:3 que llena el `.crt-screen` y `.cover-trazado`. Verificación: a 375px, 768px y 1440px no hay desborde ni deformación; la portada se ve en `/biblioteca` y `/juegos/trazado`.
7. **Leaderboard y pulido.** Jugar, completar un nivel, perder, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/trazado` y en el Salón. `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Existen `lib/games/trazado/constants.ts`, `entities.ts`, `engine.ts` y `components/games/trazado-canvas.tsx`.
- [ ] `rocas`, `tetris`, `arkanoid`, `snake` y `trazado` están en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [ ] `games` tiene la fila `trazado` con `title = 'TRAZADO'`, `cat = 'PUZZLE'`, `cover = 'cover-trazado'`, `color = 'yellow'`, `sort_order = 10` y los `short`/`long` de la migración.
- [ ] `/juegos/trazado` muestra la portada `.cover-trazado` y los textos del catálogo; la tarjeta aparece en `/biblioteca` bajo PUZZLE.
- [ ] La cuadrícula es de 9x7, la rampa está en la columna 0 en una fila entre 1 y 5 y en el nivel 1 hay 3 obras que no ocupan la rampa ni la casilla al E de ella.
- [ ] El panel izquierdo muestra 5 tramos en cola y solo aparecen los 7 tipos `H`, `V`, `NE`, `NW`, `SE`, `SW` y `X`.
- [ ] Flechas y `W` `A` `S` `D` mueven el cursor sin salir de la cuadrícula; `Espacio` y `Enter` colocan el primer tramo de la cola; `F` activa salida inmediata o turbo; `P` pausa.
- [ ] Reemplazar un tramo no recorrido resta 10 puntos sin bajar de 0; colocar sobre obras, rampa, un tramo recorrido o la casilla del coche no hace nada.
- [ ] En el nivel 1 la cuenta atrás muestra `ARRANCA EN 16` y el coche tarda 1,6 s por casilla; en el nivel N tarda `max(0,5, 1,6 − 0,1 × (N − 1))` s.
- [ ] Cada casilla en la que entra el coche suma `20 × nivel` (×2 con turbo) y `TRAMOS n/m` se actualiza.
- [ ] El coche cruza un `X` en línea recta; recorrerlo por su segundo eje suma `200 × nivel`; entrar por un eje ya recorrido lo detiene.
- [ ] El coche se detiene al llegar al borde, a una casilla vacía, a obras, a la rampa, a un tramo sin abertura en el lado de entrada o a un tramo ya recorrido.
- [ ] Si se detiene con `TRAMOS` ≥ meta (`8 + 2 × (nivel − 1)`), suma `500 × nivel`, muestra TRAMO COMPLETADO 1,5 s y carga un tablero nuevo con nivel + 1 y la cola conservada.
- [ ] Si se detiene por debajo de la meta, se abre el modal FIN DEL JUEGO con la puntuación real.
- [ ] El HUD de React muestra puntuación y nivel reales y no muestra vidas; el canvas no dibuja texto de puntuación ni nivel.
- [ ] La puntuación emitida nunca supera `10000000`.
- [ ] JUGAR DE NUEVO reinicia la partida (score 0, nivel 1, tablero y cola nuevos, cuenta atrás de 16 s) y cierra el modal; FIN abre el modal y detiene el juego.
- [ ] PAUSA, `P` y ocultar la pestaña congelan cuenta atrás, coche y pulso del cursor, sin salto de `dt` al reanudar; en pausa no se mueve el cursor ni se colocan tramos.
- [ ] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven el cursor.
- [ ] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [ ] Tras SALIR y volver varias veces no hay loops duplicados (la cuenta atrás baja 1 por segundo) ni errores en consola.
- [ ] A 375px, 768px y 1440px el canvas mantiene 4:3 y no hay scroll horizontal.
- [ ] En emulación táctil se ve "REQUIERE TECLADO".
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'trazado'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [ ] La fila aparece en el top 10 de `/juegos/trazado` y en la pestaña `trazado` del Salón; `best` y `plays` son correctos.
- [ ] `rocas`, `tetris`, `arkanoid` y `snake` siguen funcionando igual (partida, guardado, leaderboard).
- [ ] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [ ] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** fila nueva `trazado` (PUZZLE, yellow, `sort_order` 10). PUZZLE solo tiene `tetris` (magenta); yellow no tiene PUZZLE.
- **Sí:** diseño nuevo cerrado en esta spec, sin assets. Tema de la game jam; no hay referencia en `references/started-games/`.
- **Sí:** construir la carretera en vez de conducirla. Comparte el tema con Autopista y Arrancada con una mecánica de puzzle distinta.
- **Sí:** cuadrícula 9x7 de 56 px y cola de 5. Cabe con panel y barras en 640x480; ver 5 tramos permite planificar.
- **Sí:** cola sin rotación ni descarte, con reemplazo penalizado (−10). La gestión de la cola es el puzzle; el reemplazo evita bloqueos sin anular la presión.
- **Sí:** cruce que se atraviesa recto y bonus al usarlo en sus dos ejes. Recompensa trazados en bucle.
- **Sí:** niveles por meta de tramos con tablero nuevo. Partidas cortas y dificultad creciente con 4 fórmulas.
- **Sí:** turbo con `F` (salida inmediata o ×2 puntos). Evita esperas cuando el trazado ya está hecho y premia el riesgo.
- **Sí:** obras aleatorias con la casilla al E de la rampa siempre libre. Evita niveles imposibles en la primera casilla.
- **No:** comprobar que cada tablero aleatorio admite la meta. Con 63 casillas y como máximo 10 obras siempre hay espacio; validar caminos es complejidad sin ganancia.
- **No:** ratón. Coherente con el resto de la plataforma (teclado); se puede añadir en otra spec.
- **Sí:** HUD React con puntuación y nivel; meta y cuenta atrás en el canvas. Son específicos del juego, como COMBO en Tetris.
- **Sí:** canvas 640x480 (4:3) como Snake. Llena el `.crt-screen` sin barras.
- **No:** sonido. Sin assets de audio; sintetizarlo es diseño extra para otra spec.
- **No:** controles táctiles. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **No:** recrear un juego comercial concreto. Género clásico de conectar tramos bajo presión, con nombre, reglas y arte propios.
- **No:** iframe con un juego estático. Comunicación torpe con HUD y modal.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| Colocar sobre la casilla a la que el coche entra en ese mismo frame | El coche decide la vecina al llegar a `progress = 1`; `canPlace` rechaza la casilla actual del coche y la colocación se procesa antes del avance en cada frame. |
| Bucles infinitos por cruces | Un tramo no cruce recorrido y un eje de cruce recorrido detienen el coche: el recorrido es finito (como máximo 63 casillas + 10 segundos ejes). |
| Turbo salta casillas con `dt` grande | `dt` limitado a `1/30` s, menor que `TURBO_TILE_S = 0.12`, y como máximo un cambio de casilla por paso. |
| Teclas de cursor con repetición del sistema | Se acepta `event.repeat` para mover el cursor (navegación fluida); colocar ignora `event.repeat` para no vaciar la cola. |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| `Enter` con el foco en un botón del HUD (PAUSA, FIN) | `preventDefault` en `Enter` durante la partida evita activar el botón enfocado; en pausa o fin el motor no intercepta y el botón funciona. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score o nivel. |
| Salto de `dt` al reanudar | Reiniciar `lastTime` al reanudar y limitar `dt`. |
| Datos cacheados del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Sonido y botón de silencio.
- Niveles diseñados a mano, salidas obligatorias y casillas de bonus.
- Rotar, deshacer o descartar tramos.
- Ratón o clic para colocar.
- Varios coches o tráfico en la cuadrícula.
- Controles táctiles.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
