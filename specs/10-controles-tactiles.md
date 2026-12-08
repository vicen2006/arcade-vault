# SPEC 10 — Controles táctiles para los juegos

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Date:** 2026-12-07
> **Objective:** Añadir un gamepad virtual bajo el CRT, visible solo en pantallas táctiles, que maneje los cuatro juegos del `GAME_REGISTRY` mediante una API `press`/`release` en cada motor, para poder jugarlos completos en un móvil en vertical.

---

## Por qué existe esta spec

Hoy los cuatro motores (`rocas`, `tetris`, `arkanoid`, `snake`) solo escuchan `keydown`/`keyup` en `window`. En un móvil no hay teclado: `GamePlayer` pinta "REQUIERE TECLADO" con `(pointer: coarse)` y no se puede jugar. Las specs 05, 07, 08 y 09 dejaron los controles táctiles fuera de scope; esta spec los añade de forma común a todos los juegos con motor.

---

## Scope

**In:**

- Componente `components/touch-gamepad.tsx`: cruceta (`←` `↑` `→` `↓`) y botones de acción con etiqueta, renderizado por `GamePlayer` en una franja bajo el `.crt`, solo para juegos del `GAME_REGISTRY`.
- Visibilidad solo por CSS con `@media (pointer: coarse)`; en escritorio el gamepad no se ve ni ocupa espacio.
- Se elimina el aviso "REQUIERE TECLADO" (`.keyboard-notice` y su `div` en `GamePlayer`).
- Entrada con Pointer Events por botón (`pointerdown` → `press`, `pointerup`/`pointercancel`/`pointerleave` → `release`), con `setPointerCapture`; multitáctil (p. ej. girar + disparar en Asteroids a la vez).
- API nueva en `GameHandle`: `press(input)` y `release(input)`. Cada motor la implementa reutilizando la misma lógica que su teclado.
- Configuración de botones por juego en el `GAME_REGISTRY` (campo `touch`):
  - `snake`: cruceta (4 direcciones); sin botones.
  - `tetris`: `←` `→` mover, `↓` bajada suave, `↑` girar; botones GIRAR (`a`), SOLTAR (`b`, caída dura), GUARDAR (`c`, hold).
  - `arkanoid`: `←` `→` mover paleta (cruceta sin `↑`/`↓`); botón LANZAR (`a`, equivale a Espacio/Enter: lanza la bola y continúa en `levelcomplete`).
  - `rocas`: `←` `→` girar, `↑` propulsar (sin `↓`); botones DISPARO (`a`, Espacio) y NOVA (`b`, tecla `B`: detona la Bomba Nova guardada).
- Mantener pulsado: en Asteroids y Arkanoid la acción dura mientras el botón está pulsado (igual que `keys[...]`). En Tetris, `←` `→` `↓` repiten mientras se mantienen (retardo `TOUCH_REPEAT_DELAY = 170` ms, intervalo `TOUCH_REPEAT_MS = 50` ms) implementado en el motor. En Snake cada pulsación encola un giro (sin repetición).
- `press`/`release` no hacen nada con el motor en pausa, en fin de partida o destruido. El botón PAUSA de React sigue siendo la pausa en táctil (no hay botón P en el gamepad).
- Bloqueo de gestos del navegador: `touch-action: none`, `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none` en gamepad y canvas; `contextmenu` cancelado en el gamepad. Sin zoom por doble toque, sin selección de texto ni menú por pulsación larga, sin scroll al arrastrar sobre los controles.
- Pausa automática al cambiar de orientación: `GamePlayer` escucha `matchMedia("(orientation: portrait)")` (`change`) y, si hay motor y la partida no ha terminado, pausa como el botón PAUSA.
- Ajustes móviles a 375px de ancho en vertical: HUD (stats + PAUSA/FIN/SALIR) sin desborde, selectores de skin y botones de silencio dentro del CRT tocables, modal FIN DEL JUEGO completo en pantalla con input y botones usables, objetivos táctiles ≥ 44x44 px en gamepad y botones del HUD/modal.
- Orientación garantizada: vertical. En horizontal se ve el mismo layout apilado (puede haber scroll de página).

**Out of scope (para futuras specs):**

- Layout horizontal optimizado (cruceta y botones a los lados del CRT).
- Gestos (swipe, arrastrar la paleta de Arkanoid con el dedo). El toque en el canvas de Arkanoid sigue funcionando como el `click` actual, sin cambios.
- Vibración (`navigator.vibrate`).
- Interruptor manual para mostrar/ocultar el gamepad (tablets con teclado).
- Pantalla completa (Fullscreen API) y bloqueo de orientación.
- Reescribir los textos que los motores dibujan en el canvas (p. ej. "Espacio, Enter o clic para continuar").
- Gamepad en juegos sin motor (reproductor mock).
- Mandos físicos (Gamepad API).
- Juegos nuevos, cambios en Supabase, tests automatizados.

---

## Data model

`lib/games/types.ts` (modifica):

```ts
// Entradas abstractas del gamepad táctil; cada motor las traduce a sus acciones
export type GameInput = "up" | "down" | "left" | "right" | "a" | "b" | "c";

export interface GameHandle {
  pause(): void;
  resume(): void;
  restart(): void;
  press(input: GameInput): void;
  release(input: GameInput): void;
}

export interface TouchButton {
  input: "a" | "b" | "c";
  label: string; // texto del botón, p. ej. "GIRAR"
}

export interface TouchLayout {
  dpad: ("up" | "down" | "left" | "right")[]; // flechas visibles
  buttons: TouchButton[];
}
```

`lib/games/registry.ts` (modifica): cada entrada gana `touch: TouchLayout`.

```ts
snake:    { ..., touch: { dpad: ["up", "down", "left", "right"], buttons: [] } },
tetris:   { ..., touch: { dpad: ["up", "down", "left", "right"], buttons: [
            { input: "a", label: "GIRAR" }, { input: "b", label: "SOLTAR" }, { input: "c", label: "GUARDAR" } ] } },
arkanoid: { ..., touch: { dpad: ["left", "right"], buttons: [{ input: "a", label: "LANZAR" }] } },
rocas:    { ..., touch: { dpad: ["up", "left", "right"], buttons: [
            { input: "a", label: "DISPARO" }, { input: "b", label: "NOVA" } ] } },
```

Mapeo en cada motor (`press`/`release` reutilizan el código del teclado; p. ej. extraer `handleAction(code)` desde `onKeyDown`):

| Juego | `up` | `down` | `left` / `right` | `a` | `b` | `c` |
| --- | --- | --- | --- | --- | --- | --- |
| `snake` | girar arriba | girar abajo | girar izq./der. | — | — | — |
| `tetris` | rotar | bajada suave (repite) | mover (repite) | rotar | caída dura | hold |
| `arkanoid` | — | — | mover paleta (mantener) | lanzar / continuar | — | — |
| `rocas` | propulsar (mantener) | — | girar (mantener) | disparar | Bomba Nova | — |

Props del componente:

```ts
// components/touch-gamepad.tsx
interface TouchGamepadProps {
  layout: TouchLayout;
  onPress(input: GameInput): void;
  onRelease(input: GameInput): void;
}
```

Archivos:

| Archivo | Cambio |
| --- | --- |
| `lib/games/types.ts` | `GameInput`, `TouchButton`, `TouchLayout`; `press`/`release` en `GameHandle` |
| `lib/games/registry.ts` | campo `touch` por juego |
| `lib/games/{snake,tetris,arkanoid,asteroids}/engine.ts` | `press`/`release` en la interfaz del motor; en Tetris, repetición táctil |
| `lib/games/tetris/constants.ts` | `TOUCH_REPEAT_DELAY`, `TOUCH_REPEAT_MS` |
| `components/games/*-canvas.tsx` (4) | `useImperativeHandle` expone `press`/`release` |
| `components/touch-gamepad.tsx` (nuevo) | `"use client"`, cruceta + botones, Pointer Events |
| `components/game-player.tsx` | renderiza el gamepad, quita `.keyboard-notice`, pausa al girar |
| `app/globals.css` | estilos del gamepad, `(pointer: coarse)`, `touch-action`, ajustes a 375px, quitar `.keyboard-notice` |

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs en React 19. Usar `/frontend-design` para el diseño del gamepad (estética neón/CRT del proyecto).

1. **Tipos y registro.** Añadir `GameInput`, `TouchButton`, `TouchLayout` y `press`/`release` a `GameHandle`; añadir `touch` a las cuatro entradas del registro. Para compilar, los cuatro canvas exponen `press`/`release` como no-op temporal. Verificación: `npx tsc --noEmit`.
2. **Snake.** `press`/`release` en el motor (encolar giro con las mismas reglas que el teclado, arranque desde `ready`); conectar en `snake-canvas.tsx`. Verificación: `npx tsc --noEmit`; en escritorio el teclado sigue igual.
3. **Tetris.** `press`/`release` con repetición táctil de `←` `→` `↓` (timers limpiados en `release`, pausa, fin, `restart` y `destroy`). Verificación: `npx tsc --noEmit`; teclado igual.
4. **Arkanoid.** `press`/`release` sobre el mismo mapa `keys` y la acción de lanzar/continuar. Verificación: `npx tsc --noEmit`; teclado y ratón igual.
5. **Asteroids.** `press`/`release` sobre `keys`/`justPressed`. Verificación: `npx tsc --noEmit`; teclado igual.
6. **Gamepad.** Crear `touch-gamepad.tsx` y sus estilos; `GamePlayer` lo renderiza bajo el `.crt` con `entry.touch`, llamando a `engineRef.current?.press/release`; quitar `.keyboard-notice`. Verificación: con emulación táctil (Playwright, móvil 375x667) se juegan los cuatro juegos; en escritorio no aparece.
7. **Gestos del navegador y orientación.** `touch-action`/`user-select`/`contextmenu` en gamepad y canvas; pausa al cambiar orientación. Verificación: pulsación larga y doble toque no hacen zoom, selección ni menú; girar el viewport muestra EN PAUSA.
8. **Ajustes a 375px y pulido.** HUD, selectores de skin, botones de silencio y modal FIN DEL JUEGO a 375px; objetivos ≥ 44 px. `npm run lint`, `npm run build`, consola limpia; capturas en `.playwright-screenshots/`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [X] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [X] `GameHandle` tiene `press` y `release`; las cuatro entradas del `GAME_REGISTRY` tienen `touch`.
- [X] Con emulación táctil (`pointer: coarse`, 375x667) el gamepad aparece bajo el CRT en `rocas`, `tetris`, `arkanoid` y `snake`; en escritorio (ratón) no aparece ni deja hueco.
- [X] El texto "REQUIERE TECLADO" ya no existe en la app.
- [X] `/juegos/gloton/jugar` (mock) no muestra gamepad.
- [X] Cada juego muestra solo las flechas y botones de su `touch` con las etiquetas de la tabla.
- [X] Snake: con la cruceta se arranca, se gira y se completa una partida hasta FIN DEL JUEGO; la dirección opuesta se ignora.
- [X] Tetris: `←` `→` mueven y repiten al mantener; `↓` baja y repite; GIRAR y `↑` rotan; SOLTAR hace caída dura; GUARDAR hace hold.
- [X] Arkanoid: mantener `←`/`→` mueve la paleta de forma continua y se para al soltar; LANZAR lanza la bola y continúa tras completar nivel.
- [X] Asteroids: mantener `↑` propulsa y `←`/`→` giran mientras se mantienen; DISPARO dispara; NOVA detona la Bomba Nova si hay una guardada; girar y disparar a la vez funciona (multitáctil).
- [X] Ninguna acción queda "pegada": soltar el dedo fuera del botón o un `pointercancel` libera la entrada.
- [X] En pausa o con el modal FIN DEL JUEGO abierto, pulsar el gamepad no mueve el juego.
- [X] Mantener pulsado o hacer doble toque sobre el gamepad o el canvas no hace zoom, no selecciona texto, no abre menú contextual y no hace scroll.
- [X] Cambiar la orientación del viewport durante la partida muestra EN PAUSA; REANUDAR continúa.
- [X] A 375px en vertical: HUD sin desborde horizontal, selector de skin y botón de silencio tocables, modal FIN DEL JUEGO visible entero con input y GUARDAR PUNTUACIÓN usables; botones del gamepad y del HUD miden ≥ 44x44 px.
- [X] Guardar una puntuación desde móvil inserta la fila en `scores` (se borra al terminar la verificación).
- [X] En escritorio, los cuatro juegos se juegan con teclado (y ratón en Arkanoid) igual que antes.
- [X] Tras SALIR y volver varias veces no hay loops duplicados, timers de repetición huérfanos ni errores en consola.

---

## Decisions

- **Sí:** gamepad virtual común (cruceta + botones). Una sola UI, predecible y verificable en los cuatro juegos.
- **No:** gestos por juego (swipe, arrastrar paleta). Cuatro diseños distintos; queda para otra spec.
- **Sí:** API `press`/`release` en el motor con `GameInput` abstracto. Tipado y explícito; el motor decide cómo traducir cada entrada.
- **No:** disparar `KeyboardEvent` sintéticos en `window`. Frágil con `isEditable`, `preventDefault` y `e.repeat`.
- **Sí:** botones por juego con etiqueta en el registro. Cada juego muestra solo lo que usa; la config vive junto a `Canvas` e `initialStats`.
- **No:** layout fijo A/B/C con botones inactivos. Confunde.
- **Sí:** gamepad bajo el CRT. No tapa el tablero.
- **No:** superpuesto al canvas o forzar horizontal.
- **Sí:** visibilidad por `(pointer: coarse)` en CSS. Mismo criterio que ya usaba el aviso de teclado; sin estado ni hidratación.
- **No:** interruptor manual. Queda para otra spec.
- **Sí:** repetición táctil de Tetris dentro del motor. En teclado la repetición la da el SO; en táctil no existe.
- **Sí:** quitar "REQUIERE TECLADO". Deja de ser cierto.
- **Sí:** pausa al cambiar orientación. El layout se recoloca y el jugador pierde el control un momento.
- **Sí:** solo vertical garantizado. Horizontal optimizado es otra spec.
- **No:** vibración. No pedida.
- **No:** gamepad en el mock. No tiene input real.
- **No:** botón P en el gamepad. El botón PAUSA del HUD ya cubre la pausa.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Entrada "pegada" si el dedo sale del botón o el navegador cancela el toque | `setPointerCapture` y `release` en `pointerup`, `pointercancel`, `lostpointercapture`; los motores limpian entradas táctiles en pausa, `restart` y `destroy`. |
| Timers de repetición de Tetris vivos tras pausa o al desmontar | Limpiar en `release`, pausa, fin, `restart` y `destroy`. |
| Toques simultáneos no soportados | Pointer Events por botón (cada `pointerId` independiente), sin `touchstart` global. |
| El navegador hace zoom/scroll o abre menú al mantener pulsado | `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, `contextmenu` cancelado. |
| `(pointer: coarse)` falla en dispositivos híbridos | Aceptado; el interruptor manual queda para otra spec. |
| El gamepad roba el foco y rompe el input del modal | Botones con `tabIndex={-1}` y `preventDefault` en `pointerdown`; no se renderizan acciones con el modal abierto. |
| `press` llega con el motor en pausa o terminado | Cada motor ignora `press` si está en pausa, terminado o destruido. |
| CRT + gamepad no caben en vertical en pantallas bajas | Se acepta scroll de página; verificación a 375x667. |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- Layout horizontal optimizado.
- Gestos táctiles.
- Vibración.
- Interruptor manual del gamepad.
- Pantalla completa y bloqueo de orientación.
- Textos del canvas adaptados a táctil.
- Gamepad en el reproductor mock.
- Mandos físicos.
- Juegos nuevos, cambios en Supabase y tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
