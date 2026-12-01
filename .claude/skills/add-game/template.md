# SPEC NN — Juego <NOMBRE> en la plataforma

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06
> **Date:** <fecha leída de la sesión>
> **Objective:** <una sola frase: portar/crear <juego> como motor TS en `lib/games/<id>/`, montarlo en el reproductor de la entrada `<id>` y guardar sus puntuaciones en el leaderboard>.

---

## Por qué existe esta spec

<Estado actual de la entrada `<id>` (reproductor mock, leaderboard vacío). Origen del juego (carpeta de `references/started-games/` o diseño nuevo). Qué patrón sigue: SPEC 05 + SPEC 06.>

---

## Scope

**In:**

- <Si falta el registro> Refactor: `lib/games/types.ts` y `lib/games/registry.ts`; `GamePlayer` deja de usar `isRocas` y consulta el registro; `rocas` migrado sin cambios de comportamiento.
- Port/implementación en `lib/games/<id>/`: <entidades, mecánicas, puntuación, niveles>.
- Motor encapsulado: sin globals ni `document.getElementById`; recibe canvas y callbacks; `start`, `pause`, `resume`, `restart`, `destroy`.
- `destroy()` quita listeners y cancela `requestAnimationFrame`.
- `components/games/<id>-canvas.tsx` (cliente) y registro en `GAME_REGISTRY`.
- HUD React con <stats>; el canvas conserva <elementos propios>; se quitan overlays de game over del original.
- Pausa: botón, tecla `P`, `visibilitychange`.
- Canvas lógico <W>x<H>, escalado por CSS con relación <aspecto>.
- Aviso "REQUIERE TECLADO" con `(pointer: coarse)`.
- Leaderboard: GUARDAR PUNTUACIÓN llama `saveScore` para `<id>` (por estar registrado); aparece en `/juegos/<id>` y en el Salón.
- Catálogo: <reusa la entrada `<id>` sin migración | migración que inserta `<id>` en `games`>.
- Assets: <ninguno | `public/games/<id>/...`>.

**Out of scope (para futuras specs):**

- Controles táctiles.
- <Sonido, si no entra>.
- Cambios de jugabilidad o balance respecto al original.
- Antitrampas, Auth, cambios de esquema en Supabase.
- Los demás juegos del catálogo (siguen con el mock).
- Tests (el proyecto no tiene test runner).

---

## Data model

Contrato del motor (mismo patrón que `lib/games/asteroids/engine.ts`):

```ts
// lib/games/<id>/engine.ts
export interface <Nombre>Stats { score: number; /* lives, level, lines... */ }

export interface <Nombre>Callbacks {
  onStats(stats: <Nombre>Stats): void; // solo al cambiar un valor, no cada frame
  onGameOver(finalScore: number): void;
  onPauseChange(paused: boolean): void;
}

export interface <Nombre>Engine {
  start(): void; pause(): void; resume(): void; restart(): void; destroy(): void;
}

export function create<Nombre>Engine(
  canvas: HTMLCanvasElement,
  callbacks: <Nombre>Callbacks,
): <Nombre>Engine;
```

Estado interno: <lista de variables que eran globals>.

Archivos:

| Archivo | Contenido |
| --- | --- |
| `lib/games/<id>/constants.ts` | <...> |
| `lib/games/<id>/entities.ts` | <...> |
| `lib/games/<id>/engine.ts` | `create<Nombre>Engine`, input, loop, update, draw |
| `components/games/<id>-canvas.tsx` | `"use client"`, monta canvas, crea y destruye el motor |
| `lib/games/registry.ts` | entrada `<id>` en `GAME_REGISTRY` |
| `components/game-player.tsx` (modifica) | <solo si hace falta> |
| `app/globals.css` (modifica) | estilos del canvas escalado y aviso de teclado |
| `supabase/migrations/<ts>_game_<id>.sql` | <solo si fila nueva> |

---

## Implementation plan

Antes de escribir código, leer en `node_modules/next/dist/docs/` lo relativo a Client Components y refs/efectos en React 19. Usar `/frontend-design` para los ajustes visuales.

1. <Si falta el registro> **Registro genérico.** …
2. **Constantes y entidades.** … Verificación: `npx tsc --noEmit`.
3. **Motor.** … Verificación: `npx tsc --noEmit`.
4. **Componente canvas.** … Verificación: se juega con teclado en `/juegos/<id>/jugar`.
5. **Registro y leaderboard.** Registrar `<id>`; HUD y modal reales; `saveScore`. Verificación: jugar, guardar, ver la fila con `execute_sql` (solo `select`), en `/juegos/<id>` y en el Salón.
6. **Estilos.** Relación <aspecto> a 375px, 768px y 1440px sin desbordar.
7. <Si fila nueva> **Catálogo.** Migración + `apply_migration`. Verificación: `list_tables`.
8. **Pulido.** `npm run lint`, `npm run build`, consola limpia, navegar ida y vuelta, borrar filas de prueba de `scores`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Existen `lib/games/<id>/constants.ts`, `entities.ts`, `engine.ts` y `components/games/<id>-canvas.tsx`.
- [ ] `<id>` está en `GAME_REGISTRY` y `GamePlayer` no contiene ramas por id de juego.
- [ ] Controles: <lista concreta>.
- [ ] Puntuación: <reglas> y el HUD React muestra el valor real.
- [ ] <Criterios de vidas/nivel/fin propios del juego>.
- [ ] Al terminar la partida se abre el modal FIN DEL JUEGO con la puntuación real.
- [ ] JUGAR DE NUEVO reinicia la partida y cierra el modal; FIN abre el modal y detiene el juego.
- [ ] PAUSA, `P` y ocultar la pestaña congelan el juego sin salto de `dt`.
- [ ] Con el modal abierto se puede escribir en el input de iniciales y las teclas no mueven el juego.
- [ ] Tras SALIR y volver varias veces no hay loops duplicados ni errores en consola.
- [ ] A 375px, 768px y 1440px el canvas mantiene la relación y no hay scroll horizontal.
- [ ] En emulación táctil se ve "REQUIERE TECLADO".
- [ ] GUARDAR PUNTUACIÓN inserta una fila con iniciales en mayúsculas y la puntuación real; en error se puede reintentar sin perder la puntuación.
- [ ] La fila aparece en el top 10 de `/juegos/<id>` y en la pestaña `<id>` del Salón; `best` y `plays` son correctos.
- [ ] `rocas` sigue funcionando igual (partida, guardado, leaderboard).
- [ ] Los juegos sin motor siguen con el reproductor mock.
- [ ] <Si fila nueva> `games` tiene la fila `<id>` con `cat`, `cover` y `color` acordados.
- [ ] `references/started-games/<carpeta>/` queda sin modificar.
- [ ] No quedan filas de prueba en `scores`.

---

## Decisions

- **Sí:** <reusar/crear entrada de catálogo>. <Motivo>.
- **Sí:** motor TS encapsulado con callbacks. Mismo patrón que SPEC 05.
- **Sí:** registro genérico en vez de ramas por id. Cada juego nuevo solo añade una entrada.
- **No:** iframe con el juego estático. Comunicación torpe con HUD y modal.
- **No:** cambios de jugabilidad ni controles táctiles.
- <Más decisiones propias, con motivo breve.>

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Strict Mode crea dos loops | `destroy()` cancela rAF y listeners; criterio "sin loops duplicados". |
| `preventDefault` bloquea el input del modal | Ignorar teclas con foco en `input`/`textarea` y en pausa/game over. |
| `onStats` cada frame provoca renders excesivos | Emitir solo cuando cambian los valores. |
| Salto de `dt` al reanudar | Reiniciar `lastTime` al reanudar; limitar `dt`. |
| Escalado CSS deforma el canvas | `aspect-ratio` y ancho 100%; revisar a 3 anchos. |
| <Riesgos propios: audio autoplay, assets, rendimiento> | <...> |
| APIs de React 19 / Next 16 distintas al conocimiento previo | Leer `node_modules/next/dist/docs/` antes de escribir código. |

---

## What is **not** in this spec

- <Lista explícita de lo que queda fuera>.

Cada uno de esos puntos, si se hace, va en su propia spec.
