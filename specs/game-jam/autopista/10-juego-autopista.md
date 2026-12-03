# SPEC 10 — Juego Autopista en la plataforma

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear Autopista (esquivar tráfico en vista cenital a velocidad creciente) como motor TS en `lib/games/autopista/`, añadirlo al catálogo con una fila nueva `autopista`, montarlo mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy el catálogo tiene 8 entradas (`arkanoid`, `tetris`, `snake`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel`) y 4 juegos con motor real (`rocas`, `tetris`, `arkanoid`, `snake`). Ninguno es un juego de conducción: `ranaria` cruza una carretera a pie, pero no se conduce. El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas, una entrada en `GAME_REGISTRY` y una fila en `games`.

Autopista es diseño nuevo de la game jam con tema "Autopista" y sale de la sugerencia `autopista` del `@game-planner` (lote 1 ARCADE). No hay juego de referencia en `references/started-games/` ni assets: todas las mecánicas, constantes y fórmulas se cierran en esta spec y el arte se dibuja con primitivas de canvas. Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07/08/09 (registro, canvas 3:4 centrado, HUD React).

---

## Scope

**In:**

- Motor en `lib/games/autopista/`: vista cenital de una autopista de 4 carriles de 80 px que se desplaza hacia abajo; el coche del jugador va fijo en vertical cerca del borde inferior y solo cambia de carril.
- Arranque: la partida empieza en `ready` con el coche parado en el carril 1 (índice 1 de 0–3); la primera pulsación de `←`, `→`, `A`, `D` o `Espacio` la pone en `playing`.
- Velocidad: `v = min(900, 300 + 12 × t)` px/s, con `t` en segundos de juego (sin contar pausas). Llega al máximo a los 50 s.
- Cambio de carril: cada pulsación de `←`/`A` o `→`/`D` mueve el carril objetivo una posición (limitado a 0–3); el coche se desplaza en horizontal hacia el centro del carril objetivo a 640 px/s (un carril en 0,125 s). Se puede pulsar de nuevo durante el desplazamiento. Las repeticiones de tecla del sistema (`event.repeat`) se ignoran.
- Entidades de la vía, con su fracción de velocidad propia `frac` (velocidad en el mundo = `frac × v`; velocidad en pantalla = `v × (1 − frac)`):
  - **Coche:** 36x64 px, `frac` aleatoria uniforme en [0,35, 0,55], color aleatorio entre magenta, amarillo y verde.
  - **Camión:** 40x120 px, `frac = 0,30`.
  - **Obra:** barrera de 64x28 px, `frac = 0` (está quieta en la vía).
- Aparición: cada `max(0,45, 1,0 − 0,05 × (nivel − 1))` s nace una fila de 1 entidad, o de 2 con probabilidad `min(0,5, 0,1 × nivel)`. Tipo por entidad: coche 60 %, camión 20 %, obra 20 %. Nacen con su borde inferior en `y = 0` (justo encima de la pantalla).
- Reglas de aparición: un carril no es elegible si alguna entidad tiene su borde superior en `y < 140`. Tras elegir, al menos 1 de los 4 carriles debe quedar sin entidades con borde superior en `y < 220`; si no, se descarta la segunda entidad de la fila (o la fila entera).
- Cola por carril: si una entidad queda a menos de 16 px por debajo de la entidad de delante (la de arriba en pantalla) en su mismo carril, adopta la velocidad en pantalla de esa entidad si es mayor que la suya ("frena detrás"). Las entidades nunca se solapan entre sí.
- Choque: colisión AABB entre el coche del jugador y cualquier entidad, con cajas reducidas 4 px por lado. Un choque termina la partida al instante (una sola vida).
- Puntuación: 1 punto por metro recorrido (10 px = 1 m) más bonus por adelantamientos al límite.
- Adelantamiento al límite: un coche o camión cuyo borde superior pasa por debajo del borde inferior del jugador, que ha solapado en `y` con el jugador y cuya distancia horizontal mínima entre cajas (sin reducir) durante el solape fue ≤ 14 px, sin choque. Suma `100 × racha`, con `racha` de 1 a 5: sube 1 con cada adelantamiento al límite que ocurre a menos de 4 s del anterior y vuelve a 1 si pasan 4 s o más. Las obras no cuentan.
- Nivel: `nivel = 1 + floor(metros / 1000)`. Solo afecta al ritmo de aparición y a la probabilidad de fila doble.
- Texto flotante `AL LÍMITE xN` en el canvas durante 800 ms junto al coche del jugador.
- Velocímetro en el arcén derecho del canvas en km/h: `round(v / 10 × 3,6)` (108 a 324 km/h).
- Arte con primitivas de canvas: asfalto oscuro, líneas discontinuas cian entre carriles que se desplazan a `v`, bordes magenta en los arcenes, postes en los arcenes, coche del jugador cian con `shadowBlur`, faros y pilotos dibujados con rectángulos.
- Controles: `←`/`→` y `A`/`D` cambian de carril; `Espacio` solo arranca desde `ready`; `P` pausa.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- HUD React con puntuación y nivel (`initialStats: { score: 0, level: 1 }`). Sin vidas. El canvas no dibuja texto de puntuación ni nivel.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza.
- Canvas lógico 480x640 escalado por CSS con relación 3:4, centrado con barras negras dentro del `.crt-screen` (4:3), como Arkanoid.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("autopista", ...)` por estar registrado; aparece en `/juegos/autopista` y en el Salón.
- Catálogo: migración `20261203000000_game_autopista.sql` que inserta la fila `autopista` (`sort_order` 9).
- Portada: clase nueva `.cover-autopista` en `app/globals.css` (CSS puro).
- El motor limita la puntuación a `10000000`.

**Out of scope (para futuras specs):**

- Sonido y botón de silencio.
- Tráfico en sentido contrario, motos, power-ups, combustible o nitro.
- Acelerar o frenar a voluntad (la velocidad la marca el tiempo).
- Vidas múltiples o escudo.
- Número de carriles variable durante la partida.
- Controles táctiles.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
autopista: {
  Canvas: AutopistaCanvas,
  initialStats: { score: 0, level: 1 },
  label: "AUTOPISTA",
},
```

Contrato del motor (mismo patrón que `lib/games/snake/engine.ts`):

```ts
// lib/games/autopista/engine.ts
export interface AutopistaStats { score: number; level: number }

export interface AutopistaCallbacks {
  onStats(stats: AutopistaStats): void; // como máximo cada 100 ms, e inmediato al cambiar nivel o al adelantar al límite
  onGameOver(finalScore: number): void; // al chocar
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface AutopistaEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function createAutopistaEngine(
  canvas: HTMLCanvasElement,
  callbacks: AutopistaCallbacks,
): AutopistaEngine;
```

Estado interno del motor: `mode: 'ready' | 'playing' | 'ended'`, `time` (s de juego), `speed`, `distancePx`, `player` (`{ x, lane, targetLane }`), `entities` (`Entity[]`), `spawnAccum`, `streak`, `streakTimer`, `nearBonus` (puntos acumulados por adelantamientos), `floats` (textos `AL LÍMITE xN` con `age`), `dashOffset`, `score`, `level`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `statsAccum`, `gameOverSent`.

```ts
type EntityKind = 'car' | 'truck' | 'works';

interface Entity {
  kind: EntityKind;
  lane: number;       // 0–3
  y: number;          // borde superior en px, crece hacia abajo
  w: number; h: number;
  frac: number;       // fracción de la velocidad del jugador en el mundo
  screenSpeed: number; // px/s en pantalla tras aplicar la cola por carril
  color: string;
  overlapped: boolean; // ha solapado en y con el jugador
  minGapX: number;     // distancia horizontal mínima durante el solape
  scored: boolean;     // adelantamiento ya evaluado
}
```

Convenciones: origen arriba a la izquierda; velocidades en px/s; `score = min(MAX_SCORE, floor(distancePx / PX_PER_M) + nearBonus)`.

Constantes (`constants.ts`): `W = 480`, `H = 640`, `LANES = 4`, `LANE_W = 80`, `ROAD_X = 80`, `ROAD_W = 320`, `PLAYER_W = 36`, `PLAYER_H = 64`, `PLAYER_Y = 530` (borde superior), `START_LANE = 1`, `LANE_CHANGE_SPEED = 640`, `START_SPEED = 300`, `SPEED_ACCEL = 12`, `MAX_SPEED = 900`, `PX_PER_M = 10`, `LEVEL_M = 1000`, `BASE_SPAWN_S = 1.0`, `SPAWN_STEP_S = 0.05`, `MIN_SPAWN_S = 0.45`, `DOUBLE_STEP = 0.1`, `MAX_DOUBLE = 0.5`, `KIND_WEIGHTS = { car: 0.6, truck: 0.2, works: 0.2 }`, `CAR_SIZE = { w: 36, h: 64 }`, `TRUCK_SIZE = { w: 40, h: 120 }`, `WORKS_SIZE = { w: 64, h: 28 }`, `CAR_FRAC_MIN = 0.35`, `CAR_FRAC_MAX = 0.55`, `TRUCK_FRAC = 0.3`, `LANE_BLOCK_Y = 140`, `FREE_BAND_Y = 220`, `QUEUE_GAP = 16`, `HITBOX_INSET = 4`, `NEAR_PX = 14`, `NEAR_POINTS = 100`, `MAX_STREAK = 5`, `STREAK_WINDOW_S = 4`, `FLOAT_MS = 800`, `STATS_INTERVAL_MS = 100`, `DASH_LEN = 32`, `DASH_GAP = 32`, `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores (`BG = '#0b0b1a'`, `ASPHALT = '#15151f'`, `LANE_LINE = '#00f5ff'`, `EDGE = '#ff006e'`, `PLAYER = '#00f5ff'`, `CAR_COLORS = ['#ff006e', '#f5ff00', '#00ff88']`, `TRUCK = '#f5ff00'`, `WORKS = '#ff7700'`).

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/autopista/constants.ts` | tamaños, velocidades, tiempos de aparición, puntuación, colores, `MAX_SCORE` |
| `lib/games/autopista/entities.ts` | tipos `EntityKind`, `Entity`; `laneCenterX`, `spawnRow`, `resolveLaneQueue`, `hitsPlayer`, `checkNearMiss`, `drawPlayer`, `drawEntity` |
| `lib/games/autopista/engine.ts` | `createAutopistaEngine`, input, loop, velocidad, aparición, colisiones, puntuación, draw de vía, velocímetro y flotantes |
| `components/games/autopista-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` (modifica) | entrada `autopista` |
| `app/globals.css` (modifica) | `.autopista-wrap`, `.autopista-canvas` (3:4 centrado) y `.cover-autopista` |
| `supabase/migrations/20261203000000_game_autopista.sql` | inserta la fila `autopista` |

Migración (solo `insert`, sin cambios de esquema; no se aplica al escribir esta spec):

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('autopista', 'AUTOPISTA', 'Esquiva el tráfico y devora kilómetros de neón.', 'Tu bólido de luz ruge por una autopista de cuatro carriles que nunca termina. Cambia de carril entre coches, camiones y obras mientras la velocidad no deja de subir. Roza el tráfico al límite para multiplicar tu puntuación.', 'ARCADE', 'cover-autopista', 'cyan', 9);
```

Portada `.cover-autopista`: fondo `linear-gradient(180deg, #001a2a, #0a0a18)`; en `::after`, tres líneas discontinuas verticales cian (`repeating-linear-gradient` a 25 %, 50 % y 75 % del ancho), un rectángulo cian con `drop-shadow` en la parte inferior (jugador) y dos rectángulos magenta y amarillo más arriba (tráfico).

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (vía, coches, velocímetro, canvas 3:4 en el CRT y portada).

1. **Catálogo.** Crear `supabase/migrations/20261203000000_game_autopista.sql` y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, short, cat, cover, color, sort_order from games order by sort_order`) muestra `autopista` / `AUTOPISTA` / ARCADE / `cover-autopista` / cyan en `sort_order` 9; `/juegos/autopista` carga con el mock (portada aún sin estilo).
2. **Constantes.** Crear `constants.ts` con todos los valores del Data model. Verificación: `npx tsc --noEmit`.
3. **Entidades.** Crear `entities.ts`: centro de carril, aparición de filas con las reglas de carril elegible y banda libre, cola por carril, colisión AABB reducida, evaluación de adelantamiento al límite y dibujo del jugador y de cada tipo. Verificación: `npx tsc --noEmit`.
4. **Motor.** Crear `engine.ts`: input por `keydown` (`preventDefault` en `ArrowLeft`, `ArrowRight` y `Space` solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`; `event.repeat` ignorado), estados `ready`/`playing`/`ended`, loop con `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar, velocidad por tiempo, desplazamiento lateral, aparición, cola por carril, choque, puntuación, racha, nivel, flotantes, velocímetro, `onStats` limitado a cada 100 ms, `onGameOver` una sola vez, `P`, `visibilitychange`. Verificación: `npx tsc --noEmit`.
5. **Componente canvas y registro.** Crear `autopista-canvas.tsx` siguiendo `snake-canvas.tsx` (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`). Añadir `autopista` a `GAME_REGISTRY`. Verificación: en `/juegos/autopista/jugar` se juega con teclado y el HUD muestra puntuación y nivel.
6. **Estilos y portada.** Canvas 3:4 centrado con barras negras en el `.crt-screen` y `.cover-autopista`. Verificación: a 375px, 768px y 1440px no hay desborde ni deformación; la portada se ve en `/biblioteca` y `/juegos/autopista`.
7. **Leaderboard y pulido.** Jugar, chocar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/autopista` y en el Salón. `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Existen `lib/games/autopista/constants.ts`, `entities.ts`, `engine.ts` y `components/games/autopista-canvas.tsx`.
- [ ] `rocas`, `tetris`, `arkanoid`, `snake` y `autopista` están en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [ ] `games` tiene la fila `autopista` con `title = 'AUTOPISTA'`, `cat = 'ARCADE'`, `cover = 'cover-autopista'`, `color = 'cyan'`, `sort_order = 9` y los `short`/`long` de la migración.
- [ ] `/juegos/autopista` muestra la portada `.cover-autopista` y los textos del catálogo; la tarjeta aparece en `/biblioteca` bajo ARCADE.
- [ ] La vía tiene 4 carriles de 80 px y el coche empieza parado en el carril 1 hasta pulsar `←`, `→`, `A`, `D` o `Espacio`.
- [ ] `←`/`A` y `→`/`D` cambian un carril por pulsación, sin salir de los carriles 0–3; mantener la tecla pulsada no cambia más de un carril; `P` pausa.
- [ ] El cambio de un carril dura 0,125 s (640 px/s) y se puede encadenar otro antes de terminar.
- [ ] La velocidad empieza en 300 px/s (108 km/h en el velocímetro) y llega a 900 px/s (324 km/h) a los 50 s de juego.
- [ ] Aparecen coches, camiones y obras; nunca aparecen dos entidades solapadas ni una fila que bloquee los 4 carriles.
- [ ] Un coche que alcanza a otro más lento o a una obra en su carril frena detrás sin solaparse.
- [ ] Cada metro recorrido (10 px) suma 1 punto.
- [ ] Adelantar un coche o camión pasando a ≤ 14 px en horizontal suma `100 × racha`, muestra `AL LÍMITE xN` y la racha sube hasta 5 si el siguiente ocurre en menos de 4 s; pasar en el carril contiguo sin cambiar de carril no suma bonus.
- [ ] El nivel del HUD pasa a 2 a los 1000 m y el intervalo de aparición sigue `max(0,45, 1,0 − 0,05 × (nivel − 1))` s.
- [ ] Chocar con un coche, un camión o una obra abre el modal FIN DEL JUEGO con la puntuación real.
- [ ] El HUD de React muestra puntuación y nivel reales y no muestra vidas; el canvas no dibuja texto de puntuación ni nivel.
- [ ] La puntuación emitida nunca supera `10000000`.
- [ ] JUGAR DE NUEVO reinicia la partida (score 0, nivel 1, 300 px/s, carril 1, vía vacía) y cierra el modal; FIN abre el modal y detiene el juego.
- [ ] PAUSA, `P` y ocultar la pestaña congelan vía, tráfico, velocidad y flotantes, sin salto de `dt` al reanudar.
- [ ] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven el coche.
- [ ] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [ ] Tras SALIR y volver varias veces no hay loops duplicados (la velocidad inicial es 108 km/h) ni errores en consola.
- [ ] A 375px, 768px y 1440px el canvas mantiene 3:4 y no hay scroll horizontal.
- [ ] En emulación táctil se ve "REQUIERE TECLADO".
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'autopista'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [ ] La fila aparece en el top 10 de `/juegos/autopista` y en la pestaña `autopista` del Salón; `best` y `plays` son correctos.
- [ ] `rocas`, `tetris`, `arkanoid` y `snake` siguen funcionando igual (partida, guardado, leaderboard).
- [ ] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [ ] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** fila nueva `autopista` (ARCADE, cyan, `sort_order` 9). No hay entrada que encaje; `ranaria` es cruzar la carretera, no conducir.
- **Sí:** diseño nuevo cerrado en esta spec, sin assets. Tema de la game jam; no hay referencia en `references/started-games/`.
- **Sí:** 4 carriles. Dentro del rango 3–5 de la sugerencia; 4 × 80 px deja arcenes de 80 px para velocímetro y postes en un canvas de 480 px.
- **Sí:** cambio de carril discreto con desplazamiento suave. Teclado digital; el desplazamiento de 0,125 s es lo que permite rozar el tráfico al límite.
- **No:** dirección analógica o frenar/acelerar. Añade física y balance sin ganar claridad.
- **Sí:** velocidad por tiempo de juego (300 → 900 px/s en 50 s). Curva simple y verificable.
- **Sí:** velocidad propia por tipo (`frac`) y cola por carril. Da tráfico creíble sin solapes con una sola regla.
- **Sí:** reglas de aparición con carril libre garantizado. Evita muertes inevitables.
- **Sí:** puntuación = metros + bonus de adelantamiento al límite con racha ×1–5. Premia el riesgo, como pide la sugerencia, y el rango típico (unos miles a decenas de miles) queda lejos de `10000000`.
- **Sí:** umbral de 14 px. Con carriles de 80 px y coches de 36 px la separación normal es 44 px; solo se roza cambiando de carril en el último momento.
- **Sí:** una vida, choque = fin. Partidas cortas y ranking comparable.
- **Sí:** nivel derivado de la distancia y mostrado en el HUD. Reutiliza `GameStats.level` sin tocar `GamePlayer`.
- **Sí:** `onStats` limitado a cada 100 ms. La puntuación cambia casi cada frame; emitir en cada cambio provocaría hasta 60 renders/s.
- **Sí:** canvas 480x640 (3:4) centrado como Arkanoid. Una autopista vertical pide un lienzo alto.
- **No:** sonido. Sin assets de audio; sintetizarlo es diseño extra para otra spec.
- **No:** controles táctiles. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **No:** recrear un juego comercial concreto. Género clásico de esquivar tráfico con nombre y arte propios.
- **No:** iframe con un juego estático. Comunicación torpe con HUD y modal.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| Filas de tráfico que forman un muro imposible | Regla de banda libre (`FREE_BAND_Y = 220`) con al menos 1 carril sin entidades al aparecer; revisar a 900 px/s. |
| Entidades que se solapan por velocidades distintas | `resolveLaneQueue` cada frame, ordenando por `y` dentro de cada carril. |
| Choques injustos por cajas exactas | Cajas reducidas `HITBOX_INSET = 4` por lado. |
| Adelantamiento al límite contado varias veces | Flag `scored` por entidad; se evalúa una sola vez al pasar por debajo del jugador. |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| `onStats` cada frame provoca renders excesivos | Acumulador `statsAccum` de 100 ms; emisión inmediata solo al cambiar nivel, al adelantar al límite y al fin. |
| Salto de `dt` al reanudar | Reiniciar `lastTime` al reanudar y limitar `dt` a `1/30`. |
| `shadowBlur` del coche pesa en equipos lentos | Solo en el coche del jugador; revisar fluidez al verificar. |
| Escalado CSS deforma el canvas | `aspect-ratio: 3 / 4`, `height: 100%` y centrado; revisar a tres anchos. |
| Datos cacheados del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Sonido y botón de silencio.
- Tráfico en sentido contrario, motos, power-ups, combustible y nitro.
- Acelerar o frenar a voluntad.
- Vidas múltiples o escudo.
- Carriles variables.
- Controles táctiles.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
