# SPEC 11 — Juego Eco Estelar en la plataforma

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear Eco Estelar como motor TS en `lib/games/eco-estelar/`, montarlo en el reproductor de una entrada nueva `eco-estelar` del catálogo mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Tema de la game jam: **Espacio**. La categoría PUZZLE solo tiene `tetris`, y ningún juego del catálogo trabaja la memoria. Esta spec añade un PUZZLE de memoria de secuencias: cuatro estrellas se encienden en un orden que el jugador debe repetir, y la secuencia crece cada ronda. Las partidas son cortas, el ranking depende de aguantar rondas y de la rapidez de respuesta.

El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas, entrada en `GAME_REGISTRY` y una fila en `games`. No hay juego de referencia en `references/`: las mecánicas son diseño nuevo, cerrado en esta spec. Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07/08 (registro, canvas 3:4 centrado, canvas pixelado).

---

## Scope

**In:**

- Motor en `lib/games/eco-estelar/`: canvas lógico 480x640 con cuatro estrellas dispuestas en rombo (arriba, izquierda, derecha, abajo) alrededor de un núcleo central.
- Mapeo de teclas: `↑` / `W` estrella superior, `←` / `A` izquierda, `→` / `D` derecha, `↓` / `S` inferior. `P` pausa.
- Fases del motor: `ready` (esperando la primera tecla o `Espacio`/`Enter`), `showing` (el motor reproduce la secuencia), `input` (el jugador repite), `roundok` (pausa breve de 700 ms tras acertar), `fail` (pausa breve de 900 ms tras fallar), `ended`.
- Secuencia: ronda `r` tiene longitud `r + 2` (3 en la ronda 1). Cada ronda genera una secuencia nueva aleatoria (4 estrellas con igual probabilidad).
- Reproducción: cada estrella se ilumina `max(220, 500 − 20 × (r − 1))` ms con un hueco de 150 ms. Durante `showing` el input se ignora.
- Entrada: cada pulsación correcta ilumina la estrella 150 ms y suma `10 × r`. Una pulsación incorrecta, o 5 s sin pulsar, es un fallo.
- Fallo: pierde 1 vida (3 al inicio), no suma bonus de ronda y la **misma secuencia** se repite tras la pausa `fail`. Con 0 vidas la partida termina.
- Acierto de ronda: suma `100 × r` más bonus de rapidez `floor(max(0, (L × 1000 − T)) / 100)`, con `L` = longitud de la secuencia y `T` = ms transcurridos en la fase `input`. Pasa a la ronda siguiente.
- Victoria: completar la ronda 30 termina la partida con `onGameOver(score)`.
- Fondo estrellado estático, estrellas con halo y núcleo central que "late" al reproducir; todo con primitivas de canvas (sin sprites ni assets).
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- HUD React con puntuación, vidas y nivel (la ronda): `initialStats: { score: 0, lives: 3, level: 1 }`. El canvas no dibuja texto de HUD; solo muestra los rótulos "MIRA" y "REPITE" según la fase.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza. Todos los temporizadores avanzan con el `dt` del loop, así que se congelan con la pausa.
- Canvas 480x640 (3:4) escalado por CSS, centrado con barras negras dentro del `.crt-screen` (4:3), con `image-rendering: pixelated`, como Tetris y Arkanoid.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("eco-estelar", ...)` por estar registrado; aparece en `/juegos/eco-estelar` y en el Salón.
- Catálogo: fila nueva `eco-estelar` (PUZZLE, `cover-eco`, magenta, `sort_order` 10) con la migración `20261203010000_game_eco_estelar.sql`; la portada `.cover-eco` se añade a `app/globals.css`.
- El motor limita la puntuación a `10000000` (el máximo real ronda unos pocos miles).

**Out of scope (para futuras specs):**

- Sonido (los tonos por estrella son el siguiente paso natural) y botón de silencio.
- Modos alternativos (secuencia infinita, secuencia inversa, más de 4 estrellas).
- Controles táctiles o por ratón.
- Semilla compartida o "reto diario".
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `lives?` y `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
"eco-estelar": {
  Canvas: EcoEstelarCanvas,
  initialStats: { score: 0, lives: 3, level: 1 },
  label: "ECO ESTELAR",
},
```

Contrato del motor (mismo patrón que `lib/games/arkanoid/engine.ts`):

```ts
// lib/games/eco-estelar/engine.ts
export interface EcoEstelarStats { score: number; lives: number; level: number }

export interface EcoEstelarCallbacks {
  onStats(stats: EcoEstelarStats): void; // solo al cambiar score, vidas o nivel
  onGameOver(finalScore: number): void; // 0 vidas o ronda 30 completada
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface EcoEstelarEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function createEcoEstelarEngine(
  canvas: HTMLCanvasElement,
  callbacks: EcoEstelarCallbacks,
): EcoEstelarEngine;
```

Estado interno del motor: `phase: 'ready' | 'showing' | 'input' | 'roundok' | 'fail' | 'ended'`, `round`, `lives`, `score`, `sequence` (`StarId[]`), `showIndex`, `showClock`, `inputIndex`, `inputElapsed`, `idleClock`, `lit` (`StarId | null`), `litClock`, `phaseClock`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`.

```ts
type StarId = 0 | 1 | 2 | 3; // 0 arriba, 1 izquierda, 2 derecha, 3 abajo
```

Constantes (`constants.ts`): `W = 480`, `H = 640`, `STAR_COUNT = 4`, `STAR_R = 56`, `CENTER = { x: 240, y: 320 }`, `STAR_OFFSET = 150`, `START_LIVES = 3`, `MAX_ROUND = 30`, `BASE_SEQ_LEN = 2` (longitud = ronda + 2), `BASE_LIT_MS = 500`, `LIT_STEP_MS = 20`, `MIN_LIT_MS = 220`, `GAP_MS = 150`, `PRESS_LIT_MS = 150`, `IDLE_LIMIT_MS = 5000`, `ROUND_OK_MS = 700`, `FAIL_MS = 900`, `PRESS_POINTS = 10`, `ROUND_POINTS = 100`, `BONUS_WINDOW_MS_PER_STEP = 1000`, `BONUS_DIVISOR_MS = 100`, `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores por estrella (`STAR_COLORS`: cyan, magenta, amarillo, verde), `BG`.

Puntuación máxima teórica: ronda 30 con secuencia de 32 pulsaciones; `PRESS` ≈ 10 × 30 × 32 y bonus de ronda ≈ 100 × 30 + 32 × 10, por ronda; el total sumado queda en pocas decenas de miles, muy por debajo de `10000000`.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/eco-estelar/constants.ts` | tamaños, tiempos, puntuación, colores, `MAX_SCORE` |
| `lib/games/eco-estelar/entities.ts` | tipo `StarId`; `starCenter`, `makeSequence`, `litMsFor`, `roundBonus`, `keyToStar`, `drawStar`, `drawCore`, `drawBackground` |
| `lib/games/eco-estelar/engine.ts` | `createEcoEstelarEngine`, input, máquina de fases, loop, update, draw |
| `components/games/eco-estelar-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` (modifica) | entrada `eco-estelar` |
| `app/globals.css` (modifica) | `.eco-wrap`, `.eco-canvas` (3:4, `pixelated`) y `.cover-eco` |
| `supabase/migrations/20261203010000_game_eco_estelar.sql` | fila nueva en `games` |

Migración (solo `insert`, sin cambios de esquema):

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'eco-estelar',
  'ECO ESTELAR',
  'Memoriza y repite el eco de las estrellas.',
  'Cuatro estrellas se iluminan en un orden misterioso. Obsérvalas, repite la secuencia con las flechas y aguanta ronda tras ronda mientras el eco se hace más largo y más rápido. Tres fallos y la constelación se apaga.',
  'PUZZLE', 'cover-eco', 'magenta', 10
);
```

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (halo de las estrellas, rótulos MIRA/REPITE, portada `cover-eco`, canvas 3:4 en el CRT).

1. **Catálogo.** Crear la migración y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, cat, cover, color, sort_order from games order by sort_order`) muestra `eco-estelar` en `sort_order` 10; `/juegos/eco-estelar` carga con el mock.
2. **Constantes y entidades.** Crear `constants.ts` y `entities.ts` (posiciones de las estrellas, generador de secuencia, curvas de velocidad y bonus, dibujo con primitivas). Verificación: `npx tsc --noEmit`.
3. **Motor.** Crear `engine.ts`: máquina de fases con temporizadores acumulados por `dt` (`showing` → `input` → `roundok`/`fail`), input por `keydown` (`preventDefault` en flechas solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`; ignorado durante `showing`, `roundok` y `fail`), validación pulsación a pulsación, tiempo de inactividad de 5 s, vidas, bonus de rapidez, victoria en la ronda 30, `onStats` solo al cambiar, `onGameOver` una sola vez, `P`, `visibilitychange`. Verificación: `npx tsc --noEmit`.
4. **Componente canvas y registro.** Crear `eco-estelar-canvas.tsx` siguiendo `tetris-canvas.tsx` sin barra de controles (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`). Añadir `eco-estelar` a `GAME_REGISTRY`. Verificación: en `/juegos/eco-estelar/jugar` se juega con teclado.
5. **Estilos y portada.** `.eco-wrap`/`.eco-canvas` 3:4 centrado con barras negras y `pixelated`, compatible con el aviso de teclado; `.cover-eco` (cuatro puntos luminosos en rombo sobre degradado magenta). Verificación: a 375px, 768px y 1440px no hay desborde ni deformación; la portada se ve en biblioteca, detalle y home.
6. **Leaderboard.** Jugar, terminar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/eco-estelar` y en el Salón. Verificación: `best` y `plays` correctos.
7. **Pulido.** `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Existen `lib/games/eco-estelar/constants.ts`, `entities.ts`, `engine.ts` y `components/games/eco-estelar-canvas.tsx`.
- [ ] `eco-estelar` está en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [ ] `games` tiene la fila `eco-estelar` con `title = 'ECO ESTELAR'`, `cat = 'PUZZLE'`, `cover = 'cover-eco'`, `color = 'magenta'` y `sort_order = 10`.
- [ ] `/juegos/eco-estelar` muestra la portada y los textos del catálogo.
- [ ] La partida arranca en `ready`; la primera tecla (o `Espacio`/`Enter`) inicia la ronda 1 y la secuencia de 3 estrellas se reproduce sola.
- [ ] En la ronda `r` la secuencia tiene `r + 2` estrellas y cada una se ilumina `max(220, 500 − 20 × (r − 1))` ms con 150 ms de hueco.
- [ ] Durante la reproducción las pulsaciones se ignoran; en `input` el rótulo cambia de MIRA a REPITE.
- [ ] `↑` `←` `→` `↓` y `W` `A` `D` `S` activan la estrella correspondiente; `P` pausa.
- [ ] Cada pulsación correcta ilumina la estrella 150 ms y suma `10 × ronda`.
- [ ] Completar la secuencia suma `100 × ronda` más `floor(max(0, L × 1000 − T) / 100)` y avanza a la ronda siguiente tras 700 ms.
- [ ] Una pulsación incorrecta o 5 s sin pulsar quita una vida, no suma bonus y repite la misma secuencia tras 900 ms.
- [ ] Con 0 vidas se abre el modal FIN DEL JUEGO con la puntuación real; completar la ronda 30 también lo abre.
- [ ] El HUD de React muestra puntuación, vidas y nivel (ronda) reales; el canvas no dibuja texto de PUNTOS, VIDAS ni RONDA.
- [ ] La puntuación emitida nunca supera `10000000`.
- [ ] JUGAR DE NUEVO reinicia la partida (score 0, 3 vidas, ronda 1) y cierra el modal; FIN abre el modal y detiene el juego.
- [ ] PAUSA, `P` y ocultar la pestaña congelan la reproducción, el cronómetro de entrada y el límite de 5 s, sin salto de `dt` al reanudar.
- [ ] Con el modal abierto se puede escribir en el input de iniciales y las teclas no activan estrellas.
- [ ] Las flechas no hacen scroll de la página durante la partida.
- [ ] Tras SALIR y volver varias veces no hay loops duplicados (la reproducción va a velocidad normal) ni errores en consola.
- [ ] A 375px, 768px y 1440px el canvas mantiene 3:4, se ve pixelado sin desenfoque y no hay scroll horizontal.
- [ ] En emulación táctil se ve "REQUIERE TECLADO".
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'eco-estelar'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [ ] La fila aparece en el top 10 de `/juegos/eco-estelar` y en la pestaña `eco-estelar` del Salón; `best` y `plays` son correctos.
- [ ] `rocas`, `tetris`, `arkanoid` y `snake` siguen funcionando igual (partida, guardado, leaderboard).
- [ ] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [ ] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** fila nueva en `games` (PUZZLE, magenta, `sort_order` 10). Ningún juego del catálogo encaja con un puzzle de memoria.
- **Sí:** diseño nuevo de mecánicas cerrado en esta spec. No hay referencia en `references/`.
- **Sí:** repetir la misma secuencia tras un fallo. Penaliza con una vida pero no con una secuencia nueva imposible de aprender.
- **Sí:** 3 vidas y tope en la ronda 30. Garantiza que la partida termine y acota la puntuación.
- **Sí:** bonus de rapidez con ventana `L × 1000` ms. Premia la fluidez y separa puntuaciones iguales en rondas.
- **Sí:** límite de 5 s de inactividad como fallo. Evita partidas colgadas indefinidamente.
- **Sí:** todos los temporizadores con `dt` del loop, no `performance.now()`. Se congelan con la pausa.
- **Sí:** canvas 480x640 (3:4) con barras negras. Coherente con Tetris y Arkanoid.
- **Sí:** el motor limita la puntuación a `10000000`. Coherente con el resto de juegos.
- **No:** sonido. Los tonos por estrella son diseño extra; van en otra spec.
- **No:** ratón ni táctil. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **No:** iframe con un juego estático. Comunicación torpe con HUD y modal.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| Pulsaciones durante `showing` cuentan como fallo | El input se descarta explícitamente fuera de la fase `input`. |
| Pulsación repetida por tecla mantenida (autorepeat) | Ignorar eventos con `event.repeat`. |
| Desincronía entre iluminación y temporizador al pausar | Todo avanza con `dt` limitado a `MAX_DT`; `lastTime` se reinicia al reanudar. |
| Dos pulsaciones en el mismo frame | Procesar una por evento, avanzando `inputIndex` de forma síncrona. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score, vidas o nivel. |
| El jugador no distingue las estrellas (accesibilidad de color) | Cada estrella lleva además una flecha dibujada en su centro; no depende solo del color. |
| Escalado CSS desenfoca el texto de los rótulos | Tamaños de fuente enteros e `image-rendering: pixelated`; revisión a tres anchos. |
| Datos cacheados del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Sonido y botón de silencio.
- Modos alternativos, más estrellas o secuencia inversa.
- Controles táctiles y por ratón.
- Reto diario o semilla compartida.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
