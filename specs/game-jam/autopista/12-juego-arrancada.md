# SPEC 12 — Juego Arrancada en la plataforma

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear Arrancada (carreras de aceleración de 402 m contra la CPU decididas por la salida y el momento de cada cambio de marcha) como motor TS en `lib/games/arrancada/`, añadirlo al catálogo con una fila nueva `arrancada`, montarlo mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy el catálogo tiene 8 entradas (`arkanoid`, `tetris`, `snake`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel`) y 4 juegos con motor real (`rocas`, `tetris`, `arkanoid`, `snake`). VERSUS solo tiene `duelo-pixel` (cyan, sin motor). El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas, una entrada en `GAME_REGISTRY` y una fila en `games`.

Arrancada es diseño nuevo de la game jam con tema "Autopista": un duelo de aceleración en línea recta contra un rival de la CPU. No se esquiva nada ni se dirige el coche: se gana por reflejos en el semáforo y por cambiar de marcha en la zona justa del cuentarrevoluciones. Es una mecánica de timing que no existe en el catálogo ni en los demás juegos de la jam. No hay juego de referencia ni assets: todas las mecánicas, constantes y fórmulas se cierran en esta spec y el arte se dibuja con primitivas de canvas. Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07/08 (registro, HUD React con vidas y nivel, overlays de estado en el canvas).

---

## Scope

**In:**

- Motor en `lib/games/arrancada/`: una partida es una serie de carreras de 402 m contra un rival de la CPU. El jugador tiene 3 vidas; cada carrera perdida o salida nula cuesta una. Ganar avanza a la carrera siguiente (rival más rápido); perder repite la misma carrera.
- Estados: `ready` (antes de la primera carrera, hasta pulsar `Espacio`, `↑` o `W`), `lights` (semáforo), `racing`, `result` (2 s), `ended`.
- Semáforo: 3 luces rojas se encienden a los 0,5 s, 1,0 s y 1,5 s del inicio de `lights`; la verde se enciende a `1,5 + U(0,5, 1,5)` s (aleatorio uniforme). Pulsar antes de la verde es **salida nula**: carrera perdida, sin mover ningún coche.
- Salida: la primera pulsación tras la verde arranca el coche en 1.ª. Tiempo de reacción = tiempo desde la verde hasta la pulsación, medido con el reloj del juego (acumulando `dt`).
- Física (idéntica para jugador y rival), con `v` en m/s y marcha `g` de 1 a 5:
  - Velocidad máxima por marcha `GEAR_TOP = [20, 32, 44, 56, 68]` m/s; aceleración base `GEAR_ACCEL = [11, 8.5, 6.5, 5, 4]` m/s².
  - Revoluciones: `rpm = 1000 + 7000 × v / GEAR_TOP[g]`, limitadas a 8000.
  - Factor de par: en 1.ª siempre 1; en el resto, 0,45 si `rpm < 3500`, 0,75 si `rpm < 5000` y 1 en otro caso.
  - Aceleración = `GEAR_ACCEL[g] × factor × multiplicador`; a 8000 rpm (corte) es 0 y `v` no supera `GEAR_TOP[g]`.
  - Cambio: `Espacio`, `↑` o `W` con `g < 5` sube una marcha; durante 0,15 s la aceleración es 0 (embrague) y el coche conserva su velocidad.
- Calidad del cambio según las rpm al pulsar: **PERFECTO** entre 6800 y 7600 (aceleración ×1,15 durante 1 s y `+100 × carrera` puntos al momento), **BIEN** entre 7600 y 8000, **PRONTO** por debajo de 6800. La calificación se muestra 600 ms sobre el cuentarrevoluciones.
- Rival de la CPU en la carrera `n`: reacción `max(0,12, 0,40 − 0,02 × (n − 1)) + U(0, 0,05)` s; cambia de marcha al superar unas rpm objetivo `U(6500, 7500)` sorteadas por cambio; multiplicador de aceleración `min(1,12, 0,85 + 0,03 × (n − 1))`. Sin bonus de cambio perfecto.
- Fin de carrera: gana el primero que cruza los 402 m. El instante exacto de cruce se interpola dentro del frame para ambos coches; si cruzan en el mismo frame gana el de menor tiempo interpolado y, si empatan, el jugador.
- Puntuación al ganar la carrera `n`: `1000 × n + max(0, 500 − reacción_ms)` (reacción redondeada a ms). Los puntos de cambio perfecto se suman también en carreras perdidas.
- Overlay de resultado en el canvas durante 2 s: `GANAS +N` con el tiempo del jugador en segundos con 3 decimales, `PIERDES` o `SALIDA NULA`. Al terminar: si quedan vidas, nueva fase `lights`; si no, `ended` y `onGameOver`.
- Vista: carretera horizontal en vista cenital con dos carriles (rival arriba, jugador abajo), cámara que sigue al jugador (jugador fijo en `x = 180`), 12 px por metro, líneas de carril y postes cada 10 m que se desplazan, línea de salida y bandera a cuadros en los 402 m. El rival se dibuja en `180 + (posRival − posJugador) × 12`.
- Panel inferior del canvas: cuentarrevoluciones en arco de 240° (0–8000 rpm, zona verde 6800–7600 y roja desde 7600), marcha actual en grande, velocidad en km/h (`round(v × 3,6)`) y barra de progreso con los dos coches sobre 402 m. Semáforo en la parte superior.
- Arte con primitivas de canvas: coche del jugador magenta y rival cian con `shadowBlur`, luces del semáforo como círculos, asfalto oscuro.
- Controles: `Espacio`, `↑` y `W` arrancan y suben de marcha; `P` pausa. Las repeticiones de tecla del sistema (`event.repeat`) se ignoran: mantener pulsado no encadena cambios.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- HUD React con puntuación, vidas y nivel (= número de carrera) (`initialStats: { score: 0, lives: 3, level: 1 }`). El canvas no dibuja texto de puntuación, vidas ni carrera.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza. Semáforo, reloj de reacción y coches se congelan.
- Canvas lógico 640x480 (4:3) escalado por CSS para llenar el `.crt-screen` (4:3), como Snake.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("arrancada", ...)` por estar registrado; aparece en `/juegos/arrancada` y en el Salón.
- Catálogo: migración `20261203020000_game_arrancada.sql` que inserta la fila `arrancada` (`sort_order` 11).
- Portada: clase nueva `.cover-arrancada` en `app/globals.css` (CSS puro).
- El motor limita la puntuación a `10000000`.

**Out of scope (para futuras specs):**

- Sonido de motor y botón de silencio.
- Reducir marcha, cambio manual de embrague o control de revoluciones antes de la salida.
- Garaje, mejoras del coche o elección de coche.
- Partida a dos jugadores en el mismo teclado.
- Distancias distintas de 402 m.
- Controles táctiles.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `lives?` y `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
arrancada: {
  Canvas: ArrancadaCanvas,
  initialStats: { score: 0, lives: 3, level: 1 },
  label: "ARRANCADA",
},
```

Contrato del motor (mismo patrón que `lib/games/arkanoid/engine.ts`):

```ts
// lib/games/arrancada/engine.ts
export interface ArrancadaStats { score: number; lives: number; level: number }

export interface ArrancadaCallbacks {
  onStats(stats: ArrancadaStats): void; // solo al cambiar score, vidas o carrera
  onGameOver(finalScore: number): void; // al perder la tercera vida
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface ArrancadaEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function createArrancadaEngine(
  canvas: HTMLCanvasElement,
  callbacks: ArrancadaCallbacks,
): ArrancadaEngine;
```

Estado interno del motor: `mode: 'ready' | 'lights' | 'racing' | 'result' | 'ended'`, `race` (número de carrera, empieza en 1), `lives`, `score`, `lightsClock`, `greenAt`, `raceClock`, `player` (`Car`), `rival` (`Car`), `rivalReaction`, `rivalShiftRpm`, `shiftLabel` (`{ text: 'PERFECTO' | 'BIEN' | 'PRONTO'; age }` o `null`), `result` (`{ kind: 'win' | 'lose' | 'false-start'; points; time }` o `null`), `resultClock`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`.

```ts
interface Car {
  pos: number;        // metros desde la salida
  v: number;          // m/s
  gear: number;       // 1–5
  launched: boolean;
  shiftLeft: number;  // s restantes de embrague
  boostLeft: number;  // s restantes de cambio perfecto (solo jugador)
  accelMult: number;  // 1 para el jugador; fórmula de la CPU para el rival
  finishTime: number | null; // s desde la verde, interpolado
}
```

Convenciones: posiciones en metros y velocidades en m/s; el dibujo convierte con `PX_PER_M`. Origen del canvas arriba a la izquierda.

Constantes (`constants.ts`): `W = 640`, `H = 480`, `TRACK_M = 402`, `PX_PER_M = 12`, `PLAYER_SCREEN_X = 180`, `ROAD_Y = 100`, `ROAD_H = 190`, `RIVAL_LANE_Y = 150`, `PLAYER_LANE_Y = 240`, `CAR_W = 64`, `CAR_H = 32`, `PANEL_Y = 310`, `TACHO_X = 160`, `TACHO_Y = 410`, `TACHO_R = 70`, `TACHO_ARC_DEG = 240`, `PROGRESS_X = 300`, `PROGRESS_W = 320`, `PROGRESS_Y = 340`, `GEAR_TOP = [20, 32, 44, 56, 68]`, `GEAR_ACCEL = [11, 8.5, 6.5, 5, 4]`, `MAX_GEAR = 5`, `RPM_IDLE = 1000`, `RPM_MAX = 8000`, `LOW_RPM = 3500`, `LOW_FACTOR = 0.45`, `MID_RPM = 5000`, `MID_FACTOR = 0.75`, `SHIFT_S = 0.15`, `PERFECT_MIN = 6800`, `PERFECT_MAX = 7600`, `PERFECT_BOOST = 1.15`, `PERFECT_BOOST_S = 1`, `PERFECT_POINTS = 100`, `SHIFT_LABEL_MS = 600`, `LIGHT_STEP_S = 0.5`, `RED_LIGHTS = 3`, `GREEN_DELAY_MIN = 0.5`, `GREEN_DELAY_MAX = 1.5`, `RESULT_S = 2`, `START_LIVES = 3`, `WIN_POINTS = 1000`, `REACTION_BONUS_MS = 500`, `RIVAL_BASE_REACTION = 0.4`, `RIVAL_REACTION_STEP = 0.02`, `RIVAL_MIN_REACTION = 0.12`, `RIVAL_REACTION_JITTER = 0.05`, `RIVAL_SHIFT_MIN = 6500`, `RIVAL_SHIFT_MAX = 7500`, `RIVAL_BASE_ACCEL = 0.85`, `RIVAL_ACCEL_STEP = 0.03`, `RIVAL_MAX_ACCEL = 1.12`, `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores (`BG = '#0b0b1a'`, `ASPHALT = '#15151f'`, `PLAYER = '#ff006e'`, `RIVAL = '#00f5ff'`, `ZONE_OK = '#00ff88'`, `ZONE_RED = '#ff3355'`, `LIGHT_RED = '#ff3355'`, `LIGHT_GREEN = '#00ff88'`).

Referencia de balance (jugador con todos los cambios perfectos y reacción de 0,2 s): unos 10,5 s en 402 m; rival de la carrera 1 (×0,85) unos 0,8 s más lento; desde la carrera 8 (×1,06) el rival supera a un jugador sin cambios perfectos.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/arrancada/constants.ts` | tamaños, marchas, rpm, tiempos, puntuación, fórmulas del rival, colores, `MAX_SCORE` |
| `lib/games/arrancada/entities.ts` | tipo `Car`; `createCar(accelMult)`, `rpmOf`, `torqueFactor`, `stepCar(car, dt)` (devuelve el tiempo de cruce interpolado si cruza), `rateShift(rpm)`, `rivalParams(race)`, `drawCar`, `drawTacho`, `drawLights`, `drawProgress` |
| `lib/games/arrancada/engine.ts` | `createArrancadaEngine`, input, estados, semáforo, salida nula, física de ambos coches, IA del rival, resultado, vidas, puntuación, draw de carretera y overlays |
| `components/games/arrancada-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` (modifica) | entrada `arrancada` |
| `app/globals.css` (modifica) | `.arrancada-wrap`, `.arrancada-canvas` (4:3) y `.cover-arrancada` |
| `supabase/migrations/20261203020000_game_arrancada.sql` | inserta la fila `arrancada` |

Migración (solo `insert`, sin cambios de esquema; no se aplica al escribir esta spec):

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('arrancada', 'ARRANCADA', 'Cuarto de milla contra la CPU. Cambia en el momento justo.', 'Dos coches, un semáforo y 402 metros de asfalto. Sal con la verde, sube de marcha en la zona exacta del cuentarrevoluciones y deja atrás a rivales cada vez más rápidos. Tres derrotas y vuelves al garaje.', 'VERSUS', 'cover-arrancada', 'magenta', 11);
```

Portada `.cover-arrancada`: fondo `linear-gradient(90deg, #2a0018, #0a0a18)`; en `::after`, dos franjas horizontales de carril, un rectángulo magenta (jugador) adelantado y uno cian (rival) detrás con `drop-shadow`, una bandera a cuadros a la derecha (`repeating-conic-gradient` blanco y negro) y en `::before` tres círculos de semáforo (rojo, rojo, verde) arriba a la izquierda.

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (carretera, coches, semáforo, cuentarrevoluciones, overlays, canvas 4:3 en el CRT y portada).

1. **Catálogo.** Crear `supabase/migrations/20261203020000_game_arrancada.sql` y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, short, cat, cover, color, sort_order from games order by sort_order`) muestra `arrancada` / `ARRANCADA` / VERSUS / `cover-arrancada` / magenta en `sort_order` 11; `/juegos/arrancada` carga con el mock (portada aún sin estilo).
2. **Constantes.** Crear `constants.ts` con todos los valores del Data model. Verificación: `npx tsc --noEmit`.
3. **Entidades.** Crear `entities.ts`: coche, rpm, factor de par, paso de física con embrague, boost, corte y cruce interpolado, calificación del cambio, parámetros del rival por carrera y dibujo de coche, cuentarrevoluciones, semáforo y barra de progreso. Verificación: `npx tsc --noEmit`.
4. **Motor.** Crear `engine.ts`: input por `keydown` (`preventDefault` en `Space` y `ArrowUp` solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`; `event.repeat` ignorado), estados `ready`/`lights`/`racing`/`result`/`ended`, loop con `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar, semáforo con verde aleatoria, salida nula, reacción medida con el reloj del juego, física de jugador y rival, IA del rival, ganador por tiempo interpolado, puntuación, vidas, overlays, `onStats` solo al cambiar, `onGameOver` una sola vez, `P`, `visibilitychange`. Verificación: `npx tsc --noEmit`.
5. **Componente canvas y registro.** Crear `arrancada-canvas.tsx` siguiendo `snake-canvas.tsx` (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`). Añadir `arrancada` a `GAME_REGISTRY`. Verificación: en `/juegos/arrancada/jugar` se corre con teclado y el HUD muestra puntuación, vidas y carrera.
6. **Estilos y portada.** Canvas 4:3 que llena el `.crt-screen` y `.cover-arrancada`. Verificación: a 375px, 768px y 1440px no hay desborde ni deformación; la portada se ve en `/biblioteca` y `/juegos/arrancada`.
7. **Leaderboard y pulido.** Ganar al menos una carrera, perder las 3 vidas, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/arrancada` y en el Salón. `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Existen `lib/games/arrancada/constants.ts`, `entities.ts`, `engine.ts` y `components/games/arrancada-canvas.tsx`.
- [ ] `rocas`, `tetris`, `arkanoid`, `snake` y `arrancada` están en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [ ] `games` tiene la fila `arrancada` con `title = 'ARRANCADA'`, `cat = 'VERSUS'`, `cover = 'cover-arrancada'`, `color = 'magenta'`, `sort_order = 11` y los `short`/`long` de la migración.
- [ ] `/juegos/arrancada` muestra la portada `.cover-arrancada` y los textos del catálogo; la tarjeta aparece en `/biblioteca` bajo VERSUS.
- [ ] La partida espera en `ready` hasta pulsar `Espacio`, `↑` o `W`; después se encienden 3 luces rojas a intervalos de 0,5 s y la verde entre 0,5 y 1,5 s después de la tercera.
- [ ] Pulsar antes de la verde muestra SALIDA NULA, resta una vida y no suma puntos de victoria.
- [ ] `Espacio`, `↑` y `W` arrancan tras la verde y suben una marcha por pulsación hasta 5.ª; mantener la tecla no encadena cambios; `P` pausa.
- [ ] Las rpm del cuentarrevoluciones siguen `1000 + 7000 × v / GEAR_TOP[g]` y a 8000 rpm la velocidad no sube.
- [ ] Cambiar entre 6800 y 7600 rpm muestra PERFECTO y suma `100 × carrera` puntos al momento; entre 7600 y 8000 muestra BIEN; por debajo de 6800 muestra PRONTO y la marcha nueva acelera menos (factor 0,45 bajo 3500 rpm y 0,75 bajo 5000 rpm).
- [ ] El rival arranca con reacción `max(0,12, 0,40 − 0,02 × (n − 1))` + hasta 0,05 s y acelera con `min(1,12, 0,85 + 0,03 × (n − 1))`.
- [ ] Gana quien cruza antes los 402 m; ganar la carrera `n` suma `1000 × n + max(0, 500 − reacción_ms)`, muestra `GANAS +N` con el tiempo y el HUD pasa a la carrera `n + 1`.
- [ ] Perder una carrera muestra PIERDES, resta una vida y repite la misma carrera.
- [ ] Al perder la tercera vida se abre el modal FIN DEL JUEGO con la puntuación real.
- [ ] El HUD de React muestra puntuación, vidas y carrera (nivel) reales; el canvas no dibuja texto de puntuación, vidas ni carrera.
- [ ] La puntuación emitida nunca supera `10000000`.
- [ ] JUGAR DE NUEVO reinicia la partida (score 0, 3 vidas, carrera 1, estado `ready`) y cierra el modal; FIN abre el modal y detiene el juego.
- [ ] PAUSA, `P` y ocultar la pestaña congelan semáforo, coches y reloj de reacción, sin salto de `dt` al reanudar; pausar en el semáforo no provoca salida nula ni adelanta la verde.
- [ ] Con el modal abierto se puede escribir en el input de iniciales y las teclas no arrancan ni cambian de marcha.
- [ ] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [ ] Tras SALIR y volver varias veces no hay loops duplicados (las luces rojas se encienden cada 0,5 s) ni errores en consola.
- [ ] A 375px, 768px y 1440px el canvas mantiene 4:3 y no hay scroll horizontal.
- [ ] En emulación táctil se ve "REQUIERE TECLADO".
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'arrancada'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [ ] La fila aparece en el top 10 de `/juegos/arrancada` y en la pestaña `arrancada` del Salón; `best` y `plays` son correctos.
- [ ] `rocas`, `tetris`, `arkanoid` y `snake` siguen funcionando igual (partida, guardado, leaderboard).
- [ ] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [ ] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** fila nueva `arrancada` (VERSUS, magenta, `sort_order` 11). VERSUS solo tiene `duelo-pixel` (cyan) y magenta no tiene VERSUS.
- **Sí:** diseño nuevo cerrado en esta spec, sin assets. Tema de la game jam; no hay referencia en `references/started-games/`.
- **Sí:** duelo contra la CPU, no contra otro jugador. El VERSUS de la plataforma es individual (como `duelo-pixel` en solitario) y la puntuación debe ser de un solo jugador para el leaderboard.
- **Sí:** mecánica de timing (semáforo y cambios). Comparte el tema con Autopista y Trazado sin repetir esquivar ni construir.
- **Sí:** física simple por marcha con factor de par por tramos. Hace que cambiar pronto penalice y tarde se pierda tiempo en el corte, con 3 umbrales verificables.
- **Sí:** verde con retardo aleatorio y salida nula. Impide memorizar la salida.
- **Sí:** 3 vidas, perder repite carrera y ganar sube el rival. Partidas cortas, dificultad creciente y ranking comparable (la puntuación crece con `1000 × n`).
- **Sí:** puntos de cambio perfecto inmediatos, también en derrotas. Recompensa la técnica aunque el rival gane.
- **Sí:** empate exacto a favor del jugador. Regla simple y determinista.
- **Sí:** HUD React con puntuación, vidas y carrera como nivel. Reutiliza `GameStats.lives` y `level` sin tocar `GamePlayer`.
- **Sí:** overlays de semáforo, calificación y resultado en el canvas. Son estados intermedios de la partida, como NIVEL COMPLETADO en Arkanoid.
- **Sí:** canvas 640x480 (4:3) como Snake. Una carrera horizontal pide un lienzo ancho.
- **No:** reducir marcha ni revolucionar antes de la salida. Más teclas y reglas sin cambiar el núcleo.
- **No:** sonido de motor. Sería el complemento natural, pero sintetizarlo con Web Audio es diseño extra para otra spec.
- **No:** controles táctiles. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **No:** recrear un juego comercial concreto. Género clásico de carreras de aceleración con nombre y arte propios.
- **No:** iframe con un juego estático. Comunicación torpe con HUD y modal.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| Balance: el rival es imbatible pronto o nunca gana | Fórmulas cerradas con la referencia de balance del Data model; revisar a mano las carreras 1, 5 y 8 al verificar. |
| Reacción medida con `performance.now()` incluye la pausa | Reloj propio que acumula `dt` solo sin pausa. |
| Ganador incorrecto cuando ambos cruzan en el mismo frame | Tiempo de cruce interpolado por coche dentro del frame. |
| Mantener `Espacio` encadena cambios por repetición del sistema | Ignorar `event.repeat` en todas las teclas de juego. |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| `Espacio` con el foco en un botón del HUD (PAUSA, FIN) | `preventDefault` en `Space` durante la partida evita activar el botón enfocado; en pausa o fin el motor no intercepta. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score, vidas o carrera. |
| Salto de `dt` al reanudar | Reiniciar `lastTime` al reanudar y limitar `dt` a `1/30`. |
| `shadowBlur` pesa en equipos lentos | Solo en los dos coches; revisar fluidez al verificar. |
| Datos cacheados del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Sonido de motor y botón de silencio.
- Reducir marcha, embrague manual y revoluciones antes de la salida.
- Garaje, mejoras y elección de coche.
- Dos jugadores en el mismo teclado.
- Distancias distintas de 402 m.
- Controles táctiles.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
