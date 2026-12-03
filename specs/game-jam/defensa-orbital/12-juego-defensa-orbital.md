# SPEC 12 — Juego Defensa Orbital en la plataforma

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-03
> **Objective:** Crear Defensa Orbital como motor TS en `lib/games/defensa-orbital/`, montarlo en el reproductor de una entrada nueva `defensa-orbital` del catálogo mediante `GAME_REGISTRY` y guardar sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Tema de la game jam: **Espacio**. SHOOTER tiene `invasores` (mock) y `rocas` (Asteroids, con nave libre). Esta spec añade un shooter de defensa de posición: una torreta que orbita un planeta y repele oleadas que llegan desde todas las direcciones. Es distinto de los dos anteriores: la "nave" no se desplaza por el espacio, gira alrededor de un punto fijo, y el objetivo es proteger el planeta, no sobrevivir.

El registro genérico ya existe (SPEC 07), así que un juego nuevo solo añade motor, componente canvas, entrada en `GAME_REGISTRY` y una fila en `games`. No hay juego de referencia en `references/`: las mecánicas son diseño nuevo, cerrado en esta spec. Sigue el patrón de SPEC 05 (motor TS + callbacks), SPEC 06 (`saveScore`) y SPEC 07/09 (registro, canvas 4:3 pixelado).

---

## Scope

**In:**

- Motor en `lib/games/defensa-orbital/`: canvas lógico 640x480, planeta en el centro (320, 240) de radio 28 px y torreta orbitando a 56 px del centro.
- Torreta: ángulo `θ` en radianes (0 = derecha, sentido horario en pantalla). `←` / `A` giran en sentido antihorario y `→` / `D` en horario a 3,2 rad/s. `Espacio` dispara en la dirección radial hacia fuera. `P` pausa.
- Disparo: cooldown de 250 ms, máximo 4 balas simultáneas, velocidad 520 px/s, radio 3 px. Las balas desaparecen al salir del canvas.
- Enemigos, que aparecen en el borde del canvas con un ángulo aleatorio y avanzan en línea recta hacia el centro del planeta:
  - **Dron** (1 impacto, radio 10, velocidad base, 10 puntos). Desde la oleada 1.
  - **Veloz** (1 impacto, radio 8, velocidad × 1,8, 20 puntos). Desde la oleada 2.
  - **Blindado** (3 impactos, radio 16, velocidad × 0,7, 30 puntos). Desde la oleada 3.
- Oleadas: la oleada `n` genera `6 + 2 × (n − 1)` enemigos, uno cada `max(400, 1200 − 80 × (n − 1))` ms. Velocidad base `50 + 8 × (n − 1)` px/s. El tipo se elige al azar entre los desbloqueados con pesos 60 % dron / 25 % veloz / 15 % blindado (renormalizados si faltan tipos).
- Oleada superada: cuando todos los enemigos de la oleada han aparecido y ninguno queda vivo, bonus `100 × n` puntos, banner `OLEADA n` en el canvas durante 2 s y comienza la siguiente.
- Puntuación: puntos del enemigo × número de oleada actual.
- Planeta con 3 vidas. Un enemigo que toca el planeta (distancia al centro ≤ 28 + su radio) se destruye con una pequeña explosión y quita 1 vida. Con 0 vidas la partida termina.
- Gráficos con primitivas de canvas: fondo estrellado, planeta con gradiente radial, torreta triangular, enemigos geométricos, estela de balas y partículas de explosión (vida ≤ 400 ms).
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners de teclado y `visibilitychange` y cancela `requestAnimationFrame`.
- HUD React con puntuación, vidas (del planeta) y nivel (la oleada): `initialStats: { score: 0, lives: 3, level: 1 }`. El canvas no dibuja texto de HUD salvo el banner `OLEADA n`.
- Pausa: botón, tecla `P` y `visibilitychange`. El overlay EN PAUSA de React se reutiliza. Todos los temporizadores avanzan con el `dt` del loop.
- Canvas 640x480 (4:3) escalado por CSS para llenar el `.crt-screen` (4:3), con `image-rendering: pixelated` e `imageSmoothingEnabled = false`.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)` (ya lo pinta `GamePlayer`).
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore("defensa-orbital", ...)` por estar registrado; aparece en `/juegos/defensa-orbital` y en el Salón.
- Catálogo: fila nueva `defensa-orbital` (SHOOTER, `cover-orbital`, green, `sort_order` 11) con la migración `20261203020000_game_defensa_orbital.sql`; la portada `.cover-orbital` se añade a `app/globals.css`.
- El motor limita la puntuación a `10000000`.

**Out of scope (para futuras specs):**

- Sonido y botón de silencio.
- Power-ups, mejoras de torreta, armas alternativas y jefes.
- Torreta con apuntado libre (ratón) y controles táctiles.
- Enemigos que disparan.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

No cambia `lib/games/types.ts`: `GameStats` ya admite `lives?` y `level?`.

Registro (`lib/games/registry.ts`), entrada nueva:

```ts
"defensa-orbital": {
  Canvas: DefensaOrbitalCanvas,
  initialStats: { score: 0, lives: 3, level: 1 },
  label: "DEFENSA ORBITAL",
},
```

Contrato del motor (mismo patrón que `lib/games/asteroids/engine.ts`):

```ts
// lib/games/defensa-orbital/engine.ts
export interface DefensaOrbitalStats { score: number; lives: number; level: number }

export interface DefensaOrbitalCallbacks {
  onStats(stats: DefensaOrbitalStats): void; // solo al cambiar score, vidas o nivel
  onGameOver(finalScore: number): void; // 0 vidas del planeta
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface DefensaOrbitalEngine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function createDefensaOrbitalEngine(
  canvas: HTMLCanvasElement,
  callbacks: DefensaOrbitalCallbacks,
): DefensaOrbitalEngine;
```

Estado interno del motor: `mode: 'ready' | 'playing' | 'wavebreak' | 'ended'`, `angle`, `fireCooldown`, `bullets`, `enemies`, `particles`, `wave`, `toSpawn`, `spawnTimer`, `breakLeft`, `score`, `lives`, `keys`, `paused`, `destroyed`, `lastTime`, `frameId`, `lastStats`, `gameOverSent`.

```ts
type EnemyKind = 'dron' | 'veloz' | 'blindado';
type Enemy = { kind: EnemyKind; x: number; y: number; r: number; speed: number; hp: number };
type Bullet = { x: number; y: number; vx: number; vy: number };
```

`mode` pasa de `ready` a `playing` con la primera pulsación de giro o disparo; en `wavebreak` los enemigos no aparecen pero la torreta se puede mover y disparar.

Constantes (`constants.ts`): `W = 640`, `H = 480`, `CX = 320`, `CY = 240`, `PLANET_R = 28`, `ORBIT_R = 56`, `TURN_SPEED = 3.2`, `FIRE_COOLDOWN_MS = 250`, `MAX_BULLETS = 4`, `BULLET_SPEED = 520`, `BULLET_R = 3`, `START_LIVES = 3`, `BASE_ENEMIES = 6`, `ENEMIES_STEP = 2`, `BASE_SPAWN_MS = 1200`, `SPAWN_STEP_MS = 80`, `MIN_SPAWN_MS = 400`, `BASE_SPEED = 50`, `SPEED_STEP = 8`, `WAVE_BREAK_MS = 2000`, `WAVE_BONUS = 100`, `ENEMY_TYPES` (`radius`, `hp`, `speedMul`, `points`, `unlockWave`, `weight`), `SPAWN_MARGIN = 20`, `MAX_DT = 1 / 30`, `MAX_SCORE = 10_000_000`, colores (`BG`, `PLANET`, `TURRET`, `BULLET`, `ENEMY_COLORS`).

Aparición: punto en el borde ampliado `SPAWN_MARGIN` px fuera del canvas, sobre la circunferencia de radio `hypot(W, H) / 2` centrada en el planeta, con ángulo aleatorio. Colisión bala-enemigo: círculo contra círculo.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/defensa-orbital/constants.ts` | tamaños, tiempos, tipos de enemigo, puntuación, colores, `MAX_SCORE` |
| `lib/games/defensa-orbital/entities.ts` | tipos `Enemy`, `Bullet`, `Particle`; `spawnEnemy`, `pickKind`, `enemiesInWave`, `spawnIntervalFor`, `baseSpeedFor`, `circlesHit`, `drawPlanet`, `drawTurret`, `drawEnemy`, `drawBullet`, `drawParticles` |
| `lib/games/defensa-orbital/engine.ts` | `createDefensaOrbitalEngine`, input, loop por fases, update, draw |
| `components/games/defensa-orbital-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` (modifica) | entrada `defensa-orbital` |
| `app/globals.css` (modifica) | `.orbital-wrap`, `.orbital-canvas` (4:3, `pixelated`) y `.cover-orbital` |
| `supabase/migrations/20261203020000_game_defensa_orbital.sql` | fila nueva en `games` |

Migración (solo `insert`, sin cambios de esquema):

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'defensa-orbital',
  'DEFENSA ORBITAL',
  'Gira alrededor del planeta y frena la invasión.',
  'Eres la última torreta en órbita. Gira alrededor del planeta, dispara a las naves que llegan desde todos los ángulos y aguanta oleada tras oleada. Si tres enemigos tocan el planeta, la defensa cae.',
  'SHOOTER', 'cover-orbital', 'green', 11
);
```

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales (planeta, torreta, enemigos, banner `OLEADA n`, portada `cover-orbital`, canvas 4:3 en el CRT).

1. **Catálogo.** Crear la migración y aplicarla con `apply_migration`. Verificación: `execute_sql` (`select id, title, cat, cover, color, sort_order from games order by sort_order`) muestra `defensa-orbital` en `sort_order` 11; `/juegos/defensa-orbital` carga con el mock.
2. **Constantes y entidades.** Crear `constants.ts` y `entities.ts` (generación de enemigos, curvas de oleada, colisión círculo-círculo, dibujo con primitivas). Verificación: `npx tsc --noEmit`.
3. **Motor.** Crear `engine.ts`: input por `keydown`/`keyup` (`preventDefault` en flechas y `Espacio` solo con el motor vivo, sin pausa ni fin y sin foco en `input`/`textarea`/`select`/`contentEditable`), loop con `dt` limitado a `MAX_DT` y `lastTime` reiniciado al reanudar, giro de la torreta, disparo con cooldown y límite de balas, aparición de enemigos por oleada, daño y puntuación, pausa entre oleadas, vidas del planeta, `onStats` solo al cambiar, `onGameOver` una sola vez, `P`, `visibilitychange`. Verificación: `npx tsc --noEmit`.
4. **Componente canvas y registro.** Crear `defensa-orbital-canvas.tsx` siguiendo `asteroids-canvas.tsx` (`ref` por prop, `useImperativeHandle`, motor creado una vez, callbacks leídos de un `ref`). Añadir `defensa-orbital` a `GAME_REGISTRY`. Verificación: en `/juegos/defensa-orbital/jugar` se juega con teclado.
5. **Estilos y portada.** `.orbital-wrap`/`.orbital-canvas` 4:3 que llena el `.crt-screen`, `pixelated`, compatible con el aviso de teclado; `.cover-orbital` (planeta con anillo de órbita y puntos enemigos). Verificación: a 375px, 768px y 1440px no hay desborde ni deformación; la portada se ve en biblioteca, detalle y home.
6. **Leaderboard.** Jugar, terminar, guardar; ver la fila con `execute_sql` (solo `select`), en `/juegos/defensa-orbital` y en el Salón. Verificación: `best` y `plays` correctos.
7. **Pulido.** `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta varias veces, borrar las filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Existen `lib/games/defensa-orbital/constants.ts`, `entities.ts`, `engine.ts` y `components/games/defensa-orbital-canvas.tsx`.
- [ ] `defensa-orbital` está en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [ ] `games` tiene la fila `defensa-orbital` con `title = 'DEFENSA ORBITAL'`, `cat = 'SHOOTER'`, `cover = 'cover-orbital'`, `color = 'green'` y `sort_order = 11`.
- [ ] `/juegos/defensa-orbital` muestra la portada y los textos del catálogo.
- [ ] El planeta está en el centro y la torreta orbita a 56 px; no aparecen enemigos hasta la primera pulsación de giro o disparo.
- [ ] `←` `→` y `A` `D` giran la torreta a 3,2 rad/s; `Espacio` dispara; `P` pausa.
- [ ] Mantener `Espacio` respeta el cooldown de 250 ms y no hay más de 4 balas en pantalla.
- [ ] Un dron muere de 1 impacto y suma `10 × oleada`; un veloz suma `20 × oleada`; un blindado necesita 3 impactos y suma `30 × oleada`.
- [ ] La oleada 1 solo trae drones, la 2 añade veloces y la 3 añade blindados.
- [ ] La oleada `n` genera `6 + 2 × (n − 1)` enemigos con intervalo `max(400, 1200 − 80 × (n − 1))` ms.
- [ ] Un enemigo que toca el planeta desaparece y quita una vida; con 0 vidas se abre el modal FIN DEL JUEGO con la puntuación real.
- [ ] Al eliminar la última unidad de una oleada se suma `100 × n`, aparece el banner `OLEADA n+1` durante 2 s y después empieza la siguiente.
- [ ] El HUD de React muestra puntuación, vidas y nivel (oleada) reales; el canvas no dibuja texto de HUD salvo el banner de oleada.
- [ ] La puntuación emitida nunca supera `10000000`.
- [ ] JUGAR DE NUEVO reinicia la partida (score 0, 3 vidas, oleada 1, sin enemigos ni balas) y cierra el modal; FIN abre el modal y detiene el juego.
- [ ] PAUSA, `P` y ocultar la pestaña congelan torreta, balas, enemigos y temporizadores, sin salto de `dt` al reanudar.
- [ ] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven ni disparan la torreta.
- [ ] Las flechas y `Espacio` no hacen scroll de la página durante la partida.
- [ ] Tras SALIR y volver varias veces no hay loops duplicados (los enemigos avanzan a velocidad normal) ni errores en consola.
- [ ] A 375px, 768px y 1440px el canvas mantiene 4:3, se ve pixelado sin desenfoque y no hay scroll horizontal.
- [ ] En emulación táctil se ve "REQUIERE TECLADO".
- [ ] GUARDAR PUNTUACIÓN inserta una fila con `game_id = 'defensa-orbital'`, iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [ ] La fila aparece en el top 10 de `/juegos/defensa-orbital` y en la pestaña `defensa-orbital` del Salón; `best` y `plays` son correctos.
- [ ] `rocas`, `tetris`, `arkanoid` y `snake` siguen funcionando igual (partida, guardado, leaderboard).
- [ ] Los juegos sin motor (p. ej. `/juegos/gloton/jugar`) siguen con el reproductor mock.
- [ ] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** fila nueva en `games` (SHOOTER, green, `sort_order` 11). `invasores` sigue como mock y tiene otra mecánica (formación lateral); reusar su entrada cambiaría su identidad.
- **Sí:** diseño nuevo de mecánicas cerrado en esta spec. No hay referencia en `references/`.
- **Sí:** torreta en órbita fija con giro por teclado. Distingue el juego de `rocas` (nave libre con inercia) y se juega con tres teclas.
- **Sí:** vidas en el planeta y no en la torreta. La torreta no puede morir, lo que simplifica el estado y refuerza el objetivo de defensa.
- **Sí:** tres tipos de enemigo desbloqueados por oleada. Da variedad y curva de dificultad con tablas de datos, no con reglas nuevas.
- **Sí:** puntos × oleada más bonus `100 × n`. Recompensa avanzar y mantiene el ranking abierto sin pasar de unos cientos de miles.
- **Sí:** pausa de 2 s entre oleadas con banner. Marca el progreso y deja respirar al jugador.
- **Sí:** todos los temporizadores con `dt` del loop. Se congelan con la pausa.
- **Sí:** el motor limita la puntuación a `10000000`. Coherente con el resto de juegos.
- **No:** apuntado con ratón ni táctil. Fuera de scope; se avisa con "REQUIERE TECLADO".
- **No:** sonido, power-ups ni enemigos que disparan. Cada uno añade estado y reglas.
- **No:** iframe con un juego estático. Comunicación torpe con HUD y modal.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea`/`select`/`contentEditable` y en pausa/fin (`isEditable`). |
| `Espacio` mantenido dispara a ráfagas fuera del cooldown | El cooldown vive en el motor (`fireCooldown` con `dt`), no depende del autorepeat del teclado. |
| Salto de `dt` al reanudar genera enemigos o daño de golpe | `dt` limitado a `MAX_DT`, `lastTime` reiniciado al reanudar y un solo enemigo por tick de aparición. |
| Enemigo que atraviesa una bala rápida (tunneling) | Bala a 520 px/s con `dt ≤ 1/30` (≈17 px por paso) frente a radios de 8–16 px; se comprueba también el punto medio del segmento. |
| Dos enemigos aparecen superpuestos | Aceptado: aparecen por el borde con ángulo aleatorio y avanzan convergiendo; no hay colisión entre enemigos. |
| Dificultad inabordable en oleadas altas | Velocidad lineal `50 + 8 × (n − 1)` y aparición con mínimo de 400 ms; la torreta gira a 3,2 rad/s (≈ media vuelta en 1 s). |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian score, vidas o nivel. |
| Partículas acumuladas degradan el rendimiento | Vida corta (≤ 400 ms), filtrado cada frame y vaciado en `restart()`/`destroy()`. |
| Escalado CSS deforma o desenfoca el canvas | `aspect-ratio: 4 / 3`, `image-rendering: pixelated`; revisión a tres anchos. |
| Datos cacheados del leaderboard tardan en reflejar el guardado | Aceptado en SPEC 06 (`cacheLife("minutes")`). |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Sonido y botón de silencio.
- Power-ups, mejoras, armas alternativas y jefes.
- Apuntado con ratón y controles táctiles.
- Enemigos que disparan.
- Antitrampas, Auth y cambios de esquema en Supabase.
- Port de los demás juegos del catálogo.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
