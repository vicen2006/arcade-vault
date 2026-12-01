# SPEC 08 — Juego Arkanoid en la plataforma

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-01
> **Objective:** Portar a TypeScript el Arkanoid de `references/started-games/04-arkanoid/` como motor en `lib/games/arkanoid/`, montarlo en el reproductor de la entrada `arkanoid` (renombrada desde `bloque-buster`) mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy `bloque-buster` (ARCADE, `cover-bricks`, cyan) usa el reproductor mock de `GamePlayer` y no tiene puntuaciones. El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas y una entrada en `GAME_REGISTRY`.

El origen es `references/started-games/04-arkanoid/` (vanilla JS, `game.js` ~360 líneas + `assets/spritesheet.js`). Trae paddle, bola, 5 niveles fijos en matrices de texto, bloques de 1–3 golpes, spritesheet con animación de rotura y dos sonidos MP3. Se porta 1:1. Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07 (registro, canvas 3:4, botón de silencio con `localStorage`).

---

## Scope

**In:**

- Port en `lib/games/arkanoid/`: paddle, bola, bloques, 5 niveles (`LEVELS` y `BLOCK_TYPES` del original), colisión círculo-rectángulo por eje de menor penetración (un bloque por paso), rebote en el paddle según el punto de impacto (±60°), lanzamiento con ángulo aleatorio de ±15°.
- Dificultad del original: velocidad de bola `300 + 25 × (nivel − 1)` px/s, ancho de paddle `96 − 8 × (nivel − 1)` px, paddle a 420 px/s.
- Puntuación del original: bloques de 1 golpe 10, gris (`g`, 2 golpes) 20, metal (`m`, 3 golpes) 30. Puntos y vidas se conservan entre niveles.
- 3 vidas. Al caer la bola se pierde una y la bola vuelve pegada al paddle (`ready`).
- Estados del motor: `ready`, `playing`, `levelcomplete`, `ended`.
- Overlay NIVEL COMPLETADO dibujado en el canvas; `Espacio`, `Enter` o clic cargan el siguiente nivel.
- Victoria (despejar el nivel 5) y derrota (0 vidas) llaman a `onGameOver(score)`; se elimina el overlay GAME OVER / ¡VICTORIA! del original.
- Controles: `←`/`→` y `A`/`D` mueven; `mousemove` sobre el canvas centra el paddle en el ratón; `Espacio` o clic lanzan; `P` pausa.
- Spritesheet del original en `public/games/arkanoid/spritesheet-breakout.png`, cargado con `Image`; animación de rotura de 4 frames en 150 ms (gris reutiliza los frames rojos).
- Sonidos `ball-bounce.mp3` y `break-sound.mp3` en `public/games/arkanoid/sounds/`: rebote en paredes, paddle y bloques no destruidos; rotura al destruir un bloque.
- Botón de silencio (🔊/🔇, `aria-pressed`) en `arkanoid-canvas.tsx`, persistido en `localStorage` (`arkanoid-sound`, `'on'`/`'off'`) con `try/catch`.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`, `setMuted`.
- `destroy()` quita listeners de teclado, ratón y `visibilitychange`, cancela `requestAnimationFrame` y detiene los audios.
- HUD React con puntuación, vidas y nivel (`initialStats: { score: 0, lives: 3, level: 1 }`). Se elimina el HUD de texto del canvas.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza.
- Canvas lógico 480x640 escalado por CSS con relación 3:4, centrado con barras negras dentro del `.crt-screen` (4:3) e `image-rendering: pixelated`, como Tetris.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("arkanoid", ...)` por estar registrado; aparece en `/juegos/arkanoid` y en el Salón.
- Catálogo: migración `20261201010000_rename_bloque_buster_to_arkanoid.sql` que renombra `bloque-buster` a `arkanoid` (`id` y `title` = `ARKANOID`); `short`, `long`, `cat`, `cover`, `color` y `sort_order` quedan intactos.
- El motor limita la puntuación a `10000000` (el máximo real ronda unos pocos miles).

**Out of scope (para futuras specs):**

- Power-ups, niveles aleatorios, música de fondo (fuera también en el original).
- Cambios de jugabilidad, balance o niveles respecto al original.
- Controles táctiles.
- `Enter` o clic para reiniciar tras game over (lo hace JUGAR DE NUEVO del modal).
- Generalizar las clases CSS de Tetris a clases compartidas.
- Reescribir `short`/`long` de la entrada del catálogo.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `lives?` y `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
arkanoid: {
  Canvas: ArkanoidCanvas,
  initialStats: { score: 0, lives: 3, level: 1 },
  label: "ARKANOID",
},
```

Contrato del motor (mismo patrón que `lib/games/asteroids/engine.ts` y `lib/games/tetris/engine.ts`):

```ts
// lib/games/arkanoid/engine.ts
export interface ArkanoidStats { score: number; lives: number; level: number }

export interface ArkanoidCallbacks {
  onStats(stats: ArkanoidStats): void; // solo al cambiar score, vidas o nivel
  onGameOver(finalScore: number): void; // 0 vidas o nivel 5 despejado
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface ArkanoidEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
  setMuted(muted: boolean): void;
}

export function createArkanoidEngine(
  canvas: HTMLCanvasElement,
  callbacks: ArkanoidCallbacks,
): ArkanoidEngine;
```

Estado interno del motor (antes globals): `mode: 'ready' | 'playing' | 'levelcomplete' | 'ended'`, `level`, `score`, `lives`, `blocks` (`{ x, y, color, hp, points, exploding, explodeAge }`), `paddle` (`{ x, y, w, h, speed }`), `ball` (`{ x, y, r, vx, vy, speed }`), `keys`, `muted`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`.

`explodeAge` sustituye a `explodeStart` (`performance.now()` del original): avanza con el `dt` del loop para que la rotura se congele en pausa.

Constantes (`constants.ts`, valores del original): `W = 480`, `H = 640`, `BLOCK_W = 32`, `BLOCK_H = 16`, `COLS = 15`, `BLOCK_TOP = 64`, `MAX_LEVEL = 5`, `BASE_BALL_SPEED = 300`, `BALL_SPEED_STEP = 25`, `BASE_PADDLE_W = 96`, `PADDLE_W_STEP = 8`, `PADDLE_H = 14`, `PADDLE_Y = H - 40`, `PADDLE_SPEED = 420`, `BALL_R = 6`, `LAUNCH_SPREAD_DEG = 15`, `BOUNCE_MAX_DEG = 60`, `MAX_DT = 1 / 30`, `EXPLOSION_MS = 150`, `START_LIVES = 3`, `MAX_SCORE = 10_000_000`, `BG = '#0b0b1a'`, `BLOCK_TYPES` y `LEVELS` (matrices de texto, 15 caracteres por fila, `.` es hueco).

Sprites (`sprites.ts`): `SPRITES` (`paddle`, `ball`, `blocks.<color>`), `EXPLOSION_FRAMES[color]` (gris = frames rojos), `SPRITESHEET_SRC = '/games/arkanoid/spritesheet-breakout.png'`, `loadSpritesheet(): Promise<HTMLCanvasElement>` (copia a canvas fuera de pantalla), `drawSprite(ctx, sheet, rect, x, y, w, h)`.

Audio (`audio.ts`): `createAudio()` devuelve `{ play(name: 'bounce' | 'break'), setMuted(m), destroy() }` sobre dos `HTMLAudioElement` (`/games/arkanoid/sounds/ball-bounce.mp3`, `/games/arkanoid/sounds/break-sound.mp3`). `play` reinicia `currentTime` e ignora el rechazo de la promesa (autoplay). Clave de `localStorage`: `SOUND_KEY = 'arkanoid-sound'`.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/arkanoid/constants.ts` | tamaños, velocidades, `BLOCK_TYPES`, `LEVELS`, `MAX_SCORE` |
| `lib/games/arkanoid/sprites.ts` | `SPRITES`, `EXPLOSION_FRAMES`, `loadSpritesheet`, `drawSprite` |
| `lib/games/arkanoid/audio.ts` | `createAudio`, `SOUND_KEY` |
| `lib/games/arkanoid/entities.ts` | tipos `Block`, `Paddle`, `Ball`; `buildLevel(n)`, `collideBlocks`, `bouncePaddle` |
| `lib/games/arkanoid/engine.ts` | `createArkanoidEngine`, input (teclado y ratón), loop, update, draw, overlay NIVEL COMPLETADO, `setMuted` |
| `components/games/arkanoid-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor; botón de silencio; lee y escribe `localStorage` |
| `lib/games/registry.ts` (modifica) | entrada `arkanoid` |
| `app/globals.css` (modifica) | `.arkanoid-wrap`, `.arkanoid-stage`, `.arkanoid-canvas` (3:4, `pixelated`), `.arkanoid-mute` |
| `public/games/arkanoid/spritesheet-breakout.png` | copia del original |
| `public/games/arkanoid/sounds/ball-bounce.mp3`, `break-sound.mp3` | copias del original |
| `supabase/migrations/20261201010000_rename_bloque_buster_to_arkanoid.sql` | renombra la entrada |

Migración: inserta `arkanoid` con `title = 'ARKANOID'` y el resto de columnas copiadas de `bloque-buster`, mueve sus `scores` (`scores_game_id_fkey` no tiene `ON UPDATE CASCADE`) y borra `bloque-buster`. Mismo patrón que `20261201000000_rename_caida_to_tetris.sql`.

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components, refs/efectos en React 19 y archivos estáticos de `public/`. Usar `/frontend-design` para los ajustes visuales (canvas 3:4 en el CRT, overlay NIVEL COMPLETADO, botón de silencio).

1. **Catálogo.** Crear la migración y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, short, cat, cover, color, sort_order from games order by sort_order`) muestra `arkanoid` / `ARKANOID` en `sort_order` 1 y no `bloque-buster`; `/juegos/arkanoid` carga con el mock y `/juegos/bloque-buster` da 404.
2. **Assets.** Copiar spritesheet y MP3 a `public/games/arkanoid/` (sin modificar `references/`). Verificación: `/games/arkanoid/spritesheet-breakout.png` y los dos MP3 responden 200 con `npm run dev`.
3. **Constantes, sprites y audio.** Crear `constants.ts`, `sprites.ts` y `audio.ts` portando valores, matrices y rectángulos del original. Verificación: `npx tsc --noEmit`.
4. **Entidades.** Crear `entities.ts` con `buildLevel`, `collideBlocks` y `bouncePaddle` portados 1:1. Verificación: `npx tsc --noEmit`.
5. **Motor.** Crear `engine.ts`: carga del spritesheet antes del primer frame (con guarda `destroyed`), input por `keydown`/`keyup` (`preventDefault` en `ArrowLeft`, `ArrowRight`, `Space` y `Enter` solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`), `mousemove` y `click` sobre el canvas (ignorados en pausa y fin), loop con `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar, estados, `explodeAge`, overlay NIVEL COMPLETADO, `onStats` solo al cambiar, `onGameOver` una sola vez, `P`, `visibilitychange`, `setMuted`. Verificación: `npx tsc --noEmit`.
6. **Componente canvas y registro.** Crear `arkanoid-canvas.tsx` siguiendo `tetris-canvas.tsx` (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`, preferencia de sonido leída tras montar, `blur()` tras pulsar el botón). Añadir `arkanoid` a `GAME_REGISTRY`. Verificación: en `/juegos/arkanoid/jugar` se juega con teclado y ratón, suenan rebote y rotura y el botón silencia.
7. **Estilos.** Canvas 3:4 centrado con barras negras y `pixelated`, botón de silencio en una esquina con `cqw`, ajuste con el aviso de teclado. Verificación: a 375px, 768px y 1440px no hay desborde ni deformación.
8. **Leaderboard y pulido.** Jugar, terminar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/arkanoid` y en el Salón. `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [X] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [X] Existen `lib/games/arkanoid/constants.ts`, `sprites.ts`, `audio.ts`, `entities.ts`, `engine.ts` y `components/games/arkanoid-canvas.tsx`.
- [X] `rocas`, `tetris` y `arkanoid` están en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [X] `games` tiene la fila `arkanoid` con `title = 'ARKANOID'`, `cat = 'ARCADE'`, `cover = 'cover-bricks'`, `color = 'cyan'`, `sort_order = 1` y los mismos `short` y `long` que tenía `bloque-buster`; `bloque-buster` ya no existe.
- [X] `/juegos/arkanoid` muestra la portada y textos del catálogo; `/juegos/bloque-buster` devuelve 404.
- [X] Controles: `←`/`→` y `A`/`D` mueven el paddle a 420 px/s; mover el ratón sobre el canvas centra el paddle en el cursor; `Espacio` o clic lanzan la bola; `P` pausa.
- [X] La bola sale pegada al paddle y se lanza con un ángulo de ±15° respecto a la vertical.
- [X] El rebote en el paddle cambia el ángulo según el punto de impacto, hasta ±60° en los extremos.
- [X] El nivel 1 tiene 6 filas de 15 bloques y los 5 niveles coinciden con `LEVELS` del original.
- [X] Un bloque de color se rompe de 1 golpe y suma 10; gris (`g`) necesita 2 y suma 20; metal (`m`) necesita 3 y suma 30.
- [X] Romper un bloque muestra la animación de 4 frames en 150 ms y suena `break-sound.mp3`; rebotar en pared, paddle o bloque no destruido suena `ball-bounce.mp3`.
- [X] En el nivel N la bola va a `300 + 25 × (N − 1)` px/s y el paddle mide `96 − 8 × (N − 1)` px.
- [X] Al despejar los niveles 1–4 aparece NIVEL COMPLETADO en el canvas; `Espacio`, `Enter` o clic cargan el siguiente con la bola pegada al paddle; puntos y vidas se conservan.
- [X] Si la bola cae por abajo se pierde una vida y vuelve pegada al paddle; con 0 vidas se abre el modal FIN DEL JUEGO con la puntuación real.
- [X] Al despejar el nivel 5 se abre el modal FIN DEL JUEGO con la puntuación real.
- [X] El HUD de React muestra puntuación, vidas y nivel reales; el canvas no dibuja texto de PUNTOS, NIVEL ni VIDAS.
- [X] La puntuación emitida nunca supera `10000000`.
- [X] El botón de silencio cambia entre 🔊 y 🔇, actualiza `aria-pressed` y no suena nada en silencio.
- [X] El silencio persiste al recargar (`arkanoid-sound`); con `localStorage` vacío, inválido o no disponible el juego arranca con sonido y sin errores.
- [X] Tras pulsar el botón de silencio, `Espacio` lanza la bola y no reactiva el botón.
- [X] No hay errores de autoplay en consola antes de la primera interacción.
- [X] JUGAR DE NUEVO reinicia la partida (score 0, 3 vidas, nivel 1) y cierra el modal; FIN abre el modal y detiene el juego.
- [X] PAUSA, `P` y ocultar la pestaña congelan bola, paddle y animaciones de rotura, sin salto de `dt` al reanudar.
- [X] En pausa, mover el ratón o hacer clic sobre el canvas no mueve el paddle ni lanza la bola.
- [X] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven el paddle.
- [X] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [X] Tras SALIR y volver varias veces no hay loops duplicados (la bola va a velocidad normal) ni errores en consola.
- [X] A 375px, 768px y 1440px el canvas mantiene 3:4, se ve pixelado sin desenfoque y no hay scroll horizontal.
- [X] En emulación táctil se ve "REQUIERE TECLADO" sin tapar el botón de silencio.
- [X] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'arkanoid'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [X] La fila aparece en el top 10 de `/juegos/arkanoid` y en la pestaña `arkanoid` del Salón; `best` y `plays` son correctos.
- [X] `rocas` y `tetris` siguen funcionando igual (partida, guardado, leaderboard).
- [X] Los juegos sin motor (p. ej. `/juegos/serpentina/jugar`) siguen con el reproductor mock.
- [X] `references/started-games/04-arkanoid/` queda sin modificar.
- [X] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** renombrar `bloque-buster` a `arkanoid` (`title` `ARKANOID`) con textos, portada, color y orden intactos. Id, URL y título coinciden con el juego, como en `caida → tetris`.
- **No:** reescribir `long`. Queda fuera para no mezclar contenido con el port.
- **No:** fila nueva. Dejaría `bloque-buster` duplicado como mock.
- **Sí:** port 1:1 de niveles, dificultad, puntos y colisiones. Es lo que existe y está probado en el original.
- **Sí:** NIVEL COMPLETADO como overlay en el canvas. Es un estado intermedio de la partida, no un fin.
- **Sí:** victoria y game over van al modal FIN DEL JUEGO. El modal de React manda en el fin de partida; se elimina el overlay del original y el reinicio con `Enter`/clic.
- **Sí:** teclado y ratón. El original los soporta y el ratón no es táctil.
- **No:** controles táctiles. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **Sí:** MP3 originales en `public/games/arkanoid/sounds/` con `HTMLAudioElement`. Son los sonidos del juego; no hace falta Web Audio.
- **Sí:** botón de silencio en `arkanoid-canvas.tsx` con `localStorage` (`arkanoid-sound`), como Tetris. No toca el contrato del registro ni `GamePlayer`.
- **Sí:** HUD React con puntuación, vidas y nivel; se quita el HUD de texto del canvas. Evita duplicar datos.
- **Sí:** canvas 3:4 centrado como Tetris, con clases `.arkanoid-*` propias.
- **No:** generalizar las clases de Tetris a clases compartidas. Tocaría Tetris en una spec que no es suya.
- **Sí:** `explodeAge` acumulado con `dt` en vez de `performance.now()`. Así la animación de rotura se congela en pausa.
- **Sí:** `P` como única tecla de pausa (el original no tenía pausa). Patrón de la plataforma.
- **Sí:** el motor limita la puntuación a `10000000`. Coherente con Tetris, aunque el máximo real es de unos pocos miles.
- **No:** iframe con el juego estático. Comunicación torpe con HUD y modal.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops o dos cargas del spritesheet | `destroy()` cancela rAF y listeners; el callback de carga no arranca nada si `destroyed`. |
| El loop arranca antes de cargar el spritesheet y no dibuja nada | El primer frame se pide tras resolver `loadSpritesheet`; antes se pinta solo el fondo `BG`. |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| `Enter` cuando el foco está en un botón de React | Solo se intercepta en `levelcomplete` y sin foco en controles editables; el botón de silencio hace `blur()`. |
| Clic sobre el canvas reanuda o lanza en pausa | `click` y `mousemove` se ignoran con `paused` o `mode === 'ended'`. |
| Autoplay bloquea los MP3 | Se reproducen tras teclas o clics; la promesa rechazada de `play()` se ignora. |
| `HTMLAudioElement` sigue sonando al salir | `destroy()` pausa ambos audios y suelta las referencias. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score, vidas o nivel. |
| Salto de `dt` al reanudar | Reiniciar `lastTime` al reanudar y limitar `dt` a `1/30`. |
| Coordenadas del ratón erróneas al escalar el canvas | Convertir con `getBoundingClientRect()` y `W / rect.width`, como el original. |
| Sprites borrosos al escalar | `imageSmoothingEnabled = false` y `image-rendering: pixelated`. |
| Enlaces antiguos a `/juegos/bloque-buster` | Aceptado: 404, como pasó con `caida`. |
| Datos cacheados del leaderboard tardan en reflejar el guardado o el renombrado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Power-ups, niveles aleatorios y música de fondo.
- Cambios de jugabilidad, balance o niveles.
- Controles táctiles.
- Reinicio con `Enter`/clic tras el fin (lo hace el modal).
- Clases CSS compartidas entre juegos.
- Nuevos textos del catálogo.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
