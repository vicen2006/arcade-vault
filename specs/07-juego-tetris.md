# SPEC 07 — Juego Tetris en la plataforma

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06
> **Date:** 2026-12-01
> **Objective:** Portar a TypeScript el núcleo del Tetris de `references/started-games/03-tetris/` (con skins, efectos de limpieza y sonido) como motor en `lib/games/tetris/`, montarlo en el reproductor de la entrada `tetris` mediante un registro genérico de juegos y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy `tetris` (PUZZLE, `cover-tetro`) usa el reproductor mock de `GamePlayer` y su leaderboard está vacío. Solo `rocas` tiene motor real: `GamePlayer` lo detecta con `isRocas = game.id === "rocas"` y `saveScore` solo se llama en esa rama. Un segundo juego real obliga a sustituir esa rama por un registro genérico (`lib/games/registry.ts`) para que cada juego nuevo solo añada una entrada.

El origen es `references/started-games/03-tetris/` (vanilla JS con DOM, ~1560 líneas). Trae mucho más que el Tetris clásico (desafíos, habilidades con energía, powerups, piezas extra, skins, tema, récords locales, efectos, sonido). Esta spec porta el núcleo, la puntuación avanzada, las 4 skins, los efectos de limpieza y el sonido; el resto queda fuera. Sigue el patrón de SPEC 05 (motor TS + callbacks) y SPEC 06 (`saveScore`).

---

## Scope

**In:**

- Refactor: `lib/games/types.ts` y `lib/games/registry.ts`; `GamePlayer` deja de usar `isRocas` y consulta el registro; `rocas` migrado sin cambios de comportamiento.
- `GameStats` admite `lines?` además de `lives?` y `level?`; el HUD de `GamePlayer` muestra vidas, nivel y líneas solo si el juego las define.
- Port en `lib/games/tetris/`: las 7 piezas clásicas (I, O, T, S, Z, J, L), tablero 10x20, rotación horaria con wall kicks `[0, -1, 1, -2, 2]`, soft drop, hard drop, pieza fantasma, NEXT, HOLD (una vez por pieza), niveles y velocidad de caída.
- Puntuación avanzada: líneas `[100, 300, 500, 800]` × nivel, combo, T-spin (400 / 800 / 1200 / 1600), Back-to-Back ×1.5 y Perfect Clear (+2000 × nivel). Soft drop +1 por fila, hard drop +2 por celda.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe el canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners y cancela `requestAnimationFrame`.
- Canvas único 450x600: tablero 300x600 a la izquierda y panel lateral de 150 px dibujado por el motor (NEXT, HOLD, COMBO, B2B). Banners en el tablero para T-SPIN y PERFECT CLEAR.
- HUD React con puntuación, nivel y líneas. Sin vidas (el juego no las tiene). Se quitan el overlay de game over, el menú de pausa, la pantalla de inicio y el panel DOM del original.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza.
- Skins (4, del original): **Retro** (bloques planos), **Neón** (fondo negro y `shadowBlur`), **Pastel** (colores mezclados con blanco 40 % y bordes redondeados) y **Pixel art** (damero sobre cada bloque). Afectan al tablero, la pieza fantasma, el panel lateral (NEXT/HOLD) y las partículas. El motor dibuja el fondo del canvas (la skin Neón lo fuerza a negro).
- Efectos al despejar líneas (del original): flash blanco de 150 ms sobre las filas, partículas del color de cada celda (`2 + min(combo, 6)` por celda), texto flotante `+puntos` (900 ms) y pulso del texto `COMBO xN` del canvas (300 ms). Todos se congelan con la pausa.
- Sonido sintetizado con Web Audio, sin archivos: arpegio al despejar (el tono sube con el combo, onda cuadrada en despeje difícil), fanfarria de Perfect Clear, tono grave al perder un combo mayor que 1 y blip de T-spin sin líneas. `AudioContext` creado de forma perezosa en el primer sonido; `destroy()` lo cierra.
- Barra de controles React en `tetris-canvas.tsx` con selector de skin y botón de silencio (🔊/🔇, `aria-pressed`). Skin y silencio se guardan en `localStorage` (`tetris-skin`, `tetris-sound`) con `try/catch`; valores inválidos o ausentes caen a `retro` y sonido activo.
- `components/games/tetris-canvas.tsx` (cliente) y entrada `tetris` en `GAME_REGISTRY`.
- Canvas escalado por CSS con relación 3:4, centrado y con barras negras dentro del `.crt-screen` (que es 4:3).
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)`.
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("tetris", ...)` por estar registrado; aparece en `/juegos/tetris` y en el Salón.
- Catálogo: la entrada `caida` se renombra a `tetris` (`id` y `title`) con la migración `20261201000000_rename_caida_to_tetris.sql`; `short`, `long`, `cat`, `cover` y `color` quedan intactos.
- El motor limita la puntuación a `10000000` para no violar el `check` de `scores`.

**Out of scope (para futuras specs):**

- Piezas extra (tuerca, Y, U, +, single) y powerups (bomba, rayo, tinte, gravedad, congelar, comodín). El pool aleatorio es solo I, O, T, S, Z, J, L con igual peso.
- Modo desafíos, habilidades y barra de energía, deshacer, vista de 5 piezas.
- Tema claro/oscuro, nivel inicial configurable, récords locales (`localStorage` `tetris-records`).
- Pulso CSS del HUD (`.pulse` en COMBO/B2B del original; aquí no están en el HUD de React).
- Sonidos de mover, rotar, fijar y game over (no existen en el original), y los tonos de energía llena y rotación inversa (dependen de sistemas fuera de scope).
- Controles táctiles.
- Tecla `Esc` como pausa (queda solo `P`).
- Cambios de jugabilidad o balance respecto al núcleo del original.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo, salvo `rocas`: siguen con el mock.
- Tests (el proyecto no tiene test runner).

---

## Data model

Contrato compartido, nuevo (`lib/games/types.ts`):

```ts
export interface GameStats { score: number; lives?: number; level?: number; lines?: number }

export interface GameCallbacks {
  onStats(stats: GameStats): void;
  onGameOver(finalScore: number): void;
  onPauseChange(paused: boolean): void;
}

export interface GameHandle { pause(): void; resume(): void; restart(): void }
export interface GameCanvasProps extends GameCallbacks { ref?: Ref<GameHandle> }
```

Registro (`lib/games/registry.ts`):

```ts
export const GAME_REGISTRY: Record<string, {
  Canvas: ComponentType<GameCanvasProps>;
  initialStats: GameStats;
  label: string;
}> = {
  rocas: { Canvas: AsteroidsCanvas, initialStats: { score: 0, lives: 3, level: 1 }, label: "ROCAS" },
  tetris: { Canvas: TetrisCanvas, initialStats: { score: 0, level: 1, lines: 0 }, label: "TETRIS" },
};
```

Contrato del motor (mismo patrón que `lib/games/asteroids/engine.ts`):

```ts
// lib/games/tetris/engine.ts
export interface TetrisStats { score: number; level: number; lines: number }

export interface TetrisCallbacks {
  onStats(stats: TetrisStats): void; // solo al cambiar score, nivel o líneas
  onGameOver(finalScore: number): void; // al fallar el spawn de una pieza
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export type SkinName = "retro" | "neon" | "pastel" | "pixel";

export interface TetrisEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
  setSkin(name: SkinName): void; // redibuja aunque esté en pausa o game over
  setMuted(muted: boolean): void;
}

export function createTetrisEngine(
  canvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisEngine;
```

Estado interno del motor (antes globals): `board` (matriz 20x10, `0` vacío o índice de pieza 1–7), `current`, `next`, `hold`, `holdUsed`, `score`, `lines`, `level`, `combo`, `b2b`, `lastRotate`, `dropInterval`, `dropAccum`, `lastTime`, `tspinText`/`tspinLeft`, `perfectLeft`, `state: 'playing' | 'gameover'`, `paused`, `skin`, `muted`, `flashRows`/`flashLeft`, `particles`, `floats`, `comboPulse`.

Constantes en `constants.ts` (valores del original): `COLS = 10`, `ROWS = 20`, `BLOCK = 30`, `W = 450`, `H = 600`, `LINE_SCORES = [0, 100, 300, 500, 800]`, `TSPIN_SCORES = [400, 800, 1200, 1600]`, `B2B_MULT = 1.5`, `PERFECT_BONUS = 2000`, `TSPIN_FLASH_MS = 1500`, `PERFECT_FLASH_MS = 2000`, `CLEAR_FLASH_MS = 150`, `FLOAT_MS = 900`, `PULSE_MS = 300`, `PARTICLES_PER_CELL = 2`, `MAX_SCORE = 10_000_000`.

Skins (`skins.ts`): `SKINS: Record<SkinName, { style: 'flat' | 'neon' | 'round' | 'pixel'; colors: (string | null)[]; grid?: string; edge?: string; bg: string }>`. `retro` y `pixel` usan `COLORS`; `neon` tiene paleta propia, `grid: '#1c1c30'`, `edge: 'transparent'` y `bg: '#000'`; `pastel` es `COLORS` mezclado con blanco 0.4 (`mixHex`). `colorOf(skin, i)` cae a `COLORS`. Claves de `localStorage`: `SKIN_KEY = 'tetris-skin'`, `SOUND_KEY = 'tetris-sound'` (`'on'` / `'off'`).

Audio (`audio.ts`): `createAudio()` devuelve `{ playClear(n, combo, strong), playPerfect(), playBreak(), playTspinBlip(), setMuted(m), close() }` sobre un `AudioContext` perezoso (`playTone(freq, dur, type, delay)`, ganancia 0.15). `playClear`: base `440 × 2^((min(max(combo,1)-1, 12))/6)`, pasos `[0, 4, 7, 12]` semitonos, `strong ? 'square' : 'triangle'`. `playPerfect`: `[523.25, 659.25, 783.99, 1046.5, 1318.5]`. `playBreak`: 110 Hz `sawtooth`. Blip de T-spin sin líneas: 330 Hz `square`, 0.2 s. "Strong" = despeje difícil (4 líneas o T-spin con líneas). Nivel: `max(1, floor(lines / 10) + 1)`. Intervalo de caída: `max(100, 1000 - (level - 1) * 90)` ms. Los 7 colores salen de `COLORS` del original, sin skins.

Reglas de puntuación (del original): `combo` sube con cada fijación que despeja líneas y se reinicia con una que no despeja; la puntuación de línea se multiplica por `combo`. B2B cuenta despejes "difíciles" (4 líneas o T-spin con líneas); uno difícil con `b2b > 0` previo multiplica la base × 1.5; un despeje de 1–3 líneas lo reinicia. T-spin: tipo T, última acción una rotación y al menos 3 de las 4 esquinas de su caja 3x3 ocupadas o fuera del tablero; un T-spin sin líneas puntúa `400 × nivel` y reinicia el combo.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/types.ts` | `GameStats`, `GameCallbacks`, `GameHandle`, `GameCanvasProps` |
| `lib/games/registry.ts` | `GAME_REGISTRY` con `rocas` y `tetris` |
| `lib/games/tetris/constants.ts` | tamaños, piezas, colores, tablas de puntuación, duraciones |
| `lib/games/tetris/skins.ts` | `SkinName`, `SKINS`, `mixHex`, `colorOf`, claves de `localStorage` |
| `lib/games/tetris/audio.ts` | `createAudio` (Web Audio sintetizado, silencio, cierre) |
| `lib/games/tetris/effects.ts` | estado y actualización de flash, partículas, flotantes y pulso; dibujo de los mismos |
| `lib/games/tetris/entities.ts` | tipo `Piece`, `createPiece`, `rotateCW`, `drawBlock` (despacha por `style` de la skin), `drawPiece` (reciben `ctx` y skin) |
| `lib/games/tetris/engine.ts` | `createTetrisEngine`, input, loop, colisión, líneas, puntuación, dibujo del tablero y del panel, `setSkin`, `setMuted` |
| `components/games/tetris-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor; barra React con selector de skin y botón de silencio; lee y escribe `localStorage` |
| `components/game-player.tsx` (modifica) | consulta `GAME_REGISTRY`; HUD con vidas/nivel/líneas opcionales |
| `components/games/asteroids-canvas.tsx` (modifica) | solo si hace falta adaptarlo a `GameCanvasProps` |
| `app/globals.css` (modifica) | clase del canvas 3:4 centrado y aviso de teclado |

Migración: `supabase/migrations/20261201000000_rename_caida_to_tetris.sql` inserta `tetris` con los datos de `caida`, mueve sus `scores` y borra `caida` (`scores_game_id_fkey` no tiene `ON UPDATE CASCADE`). `short`, `long`, `cat`, `cover` y `color` se conservan.

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (canvas 3:4 en el CRT, panel lateral, banners, barra de skin y silencio).

1. **Registro genérico.** Crear `lib/games/types.ts` y `lib/games/registry.ts` con `rocas` como única entrada. Cambiar `GamePlayer`: `const entry = GAME_REGISTRY[game.id]`; `isRocas` pasa a `!!entry`; `<entry.Canvas ... />` en el CRT; `saveScore` y stats iniciales desde la entrada; vidas, nivel y líneas del HUD solo si el juego las define; los juegos sin entrada conservan el mock. Verificación: `npx tsc --noEmit`; `rocas` se juega, pausa y guarda igual que antes; `/juegos/serpentina/jugar` sigue con el mock.
2. **Constantes, skins y entidades.** Crear `constants.ts`, `skins.ts` y `entities.ts` portando de `game.js` solo los tipos 1–7 (piezas, colores, `rotateCW`) y `drawBlock` con sus 4 estilos (`flat`, `neon`, `round` con `roundRect` y fallback `arcTo`, `pixel`). Verificación: `npx tsc --noEmit`.
3. **Motor.** Crear `engine.ts` con `createTetrisEngine`: input por `keydown` (`preventDefault` en teclas de juego solo con el motor vivo, sin pausa ni game over y sin foco en `input`/`textarea`/`select`/`contentEditable`), loop con `dt` limitado y `lastTime` reiniciado al reanudar, colisión, wall kicks, ghost, hold, líneas, combo, T-spin, B2B, Perfect Clear, nivel, dibujo del fondo, del tablero y del panel lateral según la skin, `setSkin`, `P`, `visibilitychange`, `onStats` solo al cambiar. Verificación: `npx tsc --noEmit`.
4. **Efectos y sonido.** Crear `effects.ts` y `audio.ts` y enchufarlos al motor: al despejar líneas se registran las filas completas (con las celdas) antes de borrarlas y se disparan flash, partículas, `+puntos`, pulso de COMBO y sonido; los temporizadores avanzan con `dt` del loop (congelados en pausa); `playBreak` al fijar sin despejar con `combo > 1` y blip de T-spin sin líneas; `setMuted` silencia y `destroy()` cierra el `AudioContext`. Verificación: `npx tsc --noEmit`.
5. **Componente canvas.** Crear `tetris-canvas.tsx` siguiendo `asteroids-canvas.tsx` (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`) y añadir la barra con selector de skin y botón de silencio: tras montar, lee `tetris-skin` y `tetris-sound` (con `try/catch`) y los aplica con `setSkin`/`setMuted`; al cambiar los escribe. El selector y el botón hacen `blur()` tras el cambio para no capturar `Espacio`/`Enter`. Verificación: montado de forma temporal en `/juegos/tetris/jugar`, se juega con teclado, cambian las 4 skins y se oyen y silencian los sonidos.
6. **Registro y leaderboard.** Añadir `tetris` a `GAME_REGISTRY`. Verificación: jugar, terminar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/tetris` y en el Salón.
7. **Estilos.** Canvas 3:4 centrado con barras negras en `.crt-screen` (4:3), estilo de la barra de controles y aviso de teclado. Verificación: a 375px, 768px y 1440px no hay desborde ni deformación.
8. **Pulido.** `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [X] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [X] Existen `lib/games/types.ts`, `lib/games/registry.ts`, `lib/games/tetris/constants.ts`, `entities.ts`, `engine.ts` y `components/games/tetris-canvas.tsx`.
- [X] `rocas` y `tetris` están en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [X] `rocas` sigue funcionando igual (partida, pausa, modal, guardado, leaderboard) tras el refactor.
- [X] Los juegos sin motor (p. ej. `/juegos/serpentina/jugar`) siguen con el reproductor mock.
- [X] En `/juegos/tetris/jugar` el tablero es 10x20 y aparecen solo las 7 piezas clásicas (ni tuerca, Y, U, +, single ni powerups).
- [X] Controles: `←` `→` mueven, `↑` y `X` rotan en sentido horario, `↓` baja una fila, `Espacio` hace hard drop, `C` y `Shift` reservan una pieza, `P` pausa.
- [X] La rotación usa los desplazamientos `[0, -1, 1, -2, 2]` y se descarta si ninguno cabe.
- [X] HOLD solo se puede usar una vez por pieza y NEXT muestra la siguiente pieza.
- [X] El fantasma muestra dónde aterrizará la pieza actual.
- [X] Soft drop suma 1 punto por fila y hard drop 2 puntos por celda recorrida.
- [X] Despejar 1, 2, 3 y 4 líneas con combo 1 suma 100, 300, 500 y 800 × nivel.
- [X] Despejar líneas en fijaciones consecutivas multiplica la puntuación por el combo; una fijación sin despeje lo reinicia.
- [X] Un T-spin puntúa 400 / 800 / 1200 / 1600 según 0–3 líneas, × nivel × combo, y muestra el banner T-SPIN.
- [X] Un despeje difícil (4 líneas o T-spin con líneas) tras otro suma ×1.5 a la base; uno de 1–3 líneas rompe la cadena.
- [X] Dejar el tablero vacío tras despejar suma `2000 × nivel` y muestra el banner PERFECT CLEAR.
- [X] El nivel sube cada 10 líneas y el intervalo de caída sigue `max(100, 1000 - (nivel - 1) × 90)` ms.
- [X] El HUD de React muestra puntuación, nivel y líneas reales y no muestra vidas; el panel del canvas muestra NEXT, HOLD, COMBO y B2B.
- [X] Existen `lib/games/tetris/skins.ts`, `audio.ts` y `effects.ts`.
- [X] Hay 4 skins seleccionables (Retro, Neón, Pastel, Pixel art) y cambian al instante tablero, fantasma, NEXT, HOLD y fondo, también en pausa y en game over.
- [X] En Neón el fondo del canvas es negro y los bloques tienen brillo; en Pastel tienen esquinas redondeadas; en Pixel art muestran damero.
- [X] Al despejar líneas se ven el flash blanco (150 ms), las partículas, el `+puntos` flotante y el pulso del texto `COMBO xN` cuando `combo > 1`.
- [X] Con la partida en pausa los efectos no avanzan y al reanudar continúan sin saltos.
- [X] Al despejar líneas suena el arpegio con tono creciente según el combo; un despeje difícil usa onda cuadrada; Perfect Clear suena la fanfarria; perder un combo mayor que 1 suena el tono grave; un T-spin sin líneas suena el blip.
- [X] El botón de silencio cambia entre 🔊 y 🔇, actualiza `aria-pressed` y no suena nada en silencio.
- [X] Skin y silencio persisten al recargar (`tetris-skin`, `tetris-sound`); con `localStorage` vacío, inválido o no disponible el juego arranca en Retro con sonido activo y sin errores.
- [X] Tras usar el selector de skin o el botón de silencio, `Espacio` hace hard drop y no reactiva el control.
- [X] No hay sonido antes de la primera interacción del usuario (sin errores de autoplay en consola) y al salir del juego se cierra el `AudioContext`.
- [X] La puntuación emitida nunca supera `10000000`.
- [X] Al fallar el spawn de una pieza se abre el modal FIN DEL JUEGO con la puntuación real.
- [X] JUGAR DE NUEVO reinicia la partida (score 0, nivel 1, 0 líneas) y cierra el modal; FIN abre el modal y detiene el juego.
- [X] PAUSA, `P` y ocultar la pestaña congelan el juego sin salto de `dt` ni caída instantánea al reanudar.
- [X] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven la pieza.
- [X] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [X] Tras SALIR y volver varias veces no hay loops duplicados (la caída va a velocidad normal) ni errores en consola.
- [X] A 375px, 768px y 1440px el canvas mantiene 3:4 y no hay scroll horizontal.
- [X] En emulación táctil se ve "REQUIERE TECLADO".
- [X] GUARDAR PUNTUACIÓN inserta una fila con iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [X] La fila aparece en el top 10 de `/juegos/tetris` y en la pestaña `tetris` del Salón; `best` y `plays` son correctos.
- [X] La fila `tetris` de `games` conserva `title`, `short`, `long`, `cat`, `cover` y `color`.
- [X] `references/started-games/03-tetris/` queda sin modificar.
- [X] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** reusar la entrada del catálogo (PUZZLE, `cover-tetro`) renombrándola de `caida` a `tetris`, para que id, URL y título coincidan con el juego. Evita un duplicado en el catálogo.
- **Sí:** registro genérico (`GAME_REGISTRY`) como paso 1. Con dos juegos reales, las ramas por id no escalan; cada juego nuevo solo añade una entrada.
- **Sí:** motor TS encapsulado con callbacks. Mismo patrón que SPEC 05.
- **Sí:** núcleo + puntuación avanzada (combo, T-spin, B2B, Perfect Clear). Es lo que da profundidad al ranking sin arrastrar los sistemas de desafíos y powerups.
- **No:** piezas extra, powerups, desafíos, habilidades y deshacer. Cada uno añade estado y reglas; van en specs aparte si se quieren.
- **Sí:** canvas único 450x600 con panel lateral dibujado por el motor. Mantiene el contrato uniforme del registro (un canvas, tres callbacks).
- **No:** NEXT y HOLD como canvases React. Obligaría a ampliar los callbacks con piezas y rompería la uniformidad.
- **Sí:** `GameStats.lines` opcional y HUD condicional. Tetris no tiene vidas, y las líneas son la métrica natural del juego.
- **Sí:** HUD con score, nivel y líneas en React; combo y B2B quedan en el canvas. Son efímeros y específicos del juego, como los timers de power-ups en Asteroids.
- **Sí:** solo `P` para pausar. `Esc` era el atajo del menú de pausa del original, que se elimina; el patrón de la plataforma es `P`.
- **Sí:** se conservan los banners T-SPIN y PERFECT CLEAR. Dan feedback de la puntuación avanzada con poco código.
- **Sí:** las 4 skins del original (Retro, Neón, Pastel, Pixel art), sin el tema claro/oscuro. El tema es de la plataforma; las skins son del juego.
- **Sí:** selector de skin y botón de silencio como barra React dentro de `tetris-canvas.tsx`, que llama a `engine.setSkin`/`setMuted`. No toca el contrato uniforme del registro ni `GamePlayer`.
- **No:** ampliar `GameCanvasProps` con ajustes ni dibujar los controles dentro del canvas. Lo primero toca `rocas`; lo segundo exige hit-testing y se ve pixelado al escalar.
- **Sí:** skin y silencio en `localStorage` (`tetris-skin`, `tetris-sound`), como el original. Preferencias por navegador; sin cambios en Supabase.
- **Sí:** los 4 efectos de limpieza del original (flash, partículas, `+puntos`, pulso de COMBO) en el canvas; el pulso CSS del HUD queda fuera porque COMBO/B2B no están en el HUD de React.
- **Sí:** solo los sonidos del original que dependen del núcleo (despeje, Perfect Clear, combo perdido, T-spin sin líneas), sintetizados con Web Audio. Sin archivos de audio.
- **No:** sonidos de mover, rotar, fijar ni game over; no existen en el original y serían diseño nuevo.
- **Sí:** piezas extra y powerups siguen fuera por decisión explícita (no gustaron las extra: tuerca, Y, U, +, single). El pool aleatorio es solo las 7 clásicas.
- **Sí:** cola de piezas reducida a `next`. La cola de 5 solo servía a la habilidad "Ver 5 piezas"; la distribución es la misma (7 piezas con igual peso).
- **Sí:** el motor limita la puntuación a `10000000`. Evita que el `check` de `scores` rechace una partida extrema.
- **No:** controles táctiles. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **No:** iframe con el juego estático. Comunicación torpe con HUD y modal.
- **Sí:** el DOM del original (panel, menús, overlays) se elimina y su información pasa a React o al canvas. El motor no toca `document`.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| El refactor del registro rompe `rocas` | Paso 1 aislado, con criterio explícito de que `rocas` se comporta igual; verificar partida, pausa, modal y guardado antes de seguir. |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`contentEditable` y en pausa/game over (`isEditable`). |
| `Shift` sin `preventDefault` y teclas repetidas (`keydown` con repetición del SO) | El original depende de la repetición del teclado para mover y bajar; se mantiene. No hay DAS propio. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score, nivel o líneas. |
| Salto de `dt` al reanudar | Reiniciar `lastTime` al reanudar y limitar `dt`. |
| Canvas 3:4 dentro de un `.crt-screen` 4:3 se ve pequeño en móvil | `height: 100%`, `aspect-ratio: 3 / 4` y centrado; revisar a 375px. En móvil ya hay aviso de teclado. |
| Escalado CSS desenfoca el texto del panel | Texto dibujado con tamaños enteros y revisión a tres anchos. |
| Autoplay: el navegador bloquea el `AudioContext` hasta un gesto | Crearlo de forma perezosa en el primer sonido (ya tras teclas del usuario) y llamar a `resume()` si está `suspended`. |
| El selector de skin o el botón de silencio capturan `Espacio`/`Enter` y teclas de juego | `blur()` tras el cambio y `select` ignorado por `isEditable` del motor. |
| `localStorage` no disponible o con valores inválidos | `try/catch` en lectura y escritura; fallback a `retro` y sonido activo. |
| Leer `localStorage` en el render rompe la hidratación de Next | Leerlo en un efecto tras montar; el primer render usa `retro` y sonido activo. |
| Partículas y flotantes acumulados degradan el rendimiento | Vida corta (≤900 ms), filtrado cada frame y vaciado en `restart()`/`destroy()`. |
| `shadowBlur` de Neón pesa en equipos lentos | Solo se aplica en esa skin y por bloque; revisar fluidez al verificar. |
| Datos cacheados del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Piezas extra (tuerca, Y, U, +, single), powerups, desafíos, habilidades, deshacer y vista de varias piezas.
- Tema claro/oscuro, nivel inicial y récords locales.
- Sonidos de mover, rotar, fijar y game over; pulso CSS del HUD.
- Controles táctiles y `Esc` como pausa.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos de `references/started-games/`.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
