---
name: add-game
description: Genera la spec para añadir un juego jugable a Arcade Vault (motor TS en canvas + HUD + leaderboard en Supabase), a partir o no de una carpeta de references/started-games. Solo escribe la spec; la implementación la hace /spec-impl.
disable-model-invocation: true
argument-hint: '<nombre del juego> [carpeta en references/started-games, p. ej. 03-tetris]'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), mcp__supabase__list_tables, mcp__supabase__execute_sql
---

# /add-game — Spec de un juego nuevo

## Contexto de sesión

Fecha de hoy (úsala en la cabecera de la spec, nunca la adivines):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe specs/"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "Sin referencias"`

Juegos ya portados:
!`ls lib/games/ 2>/dev/null || echo "Ninguno"`

¿Existe el registro de juegos?
!`ls lib/games/registry.ts 2>/dev/null || echo "NO existe lib/games/registry.ts"`

---

Este skill produce **solo** `specs/NN-juego-<slug>.md`. **No escribe código, no aplica migraciones, no modifica `references/`.** Las respuestas y la spec van en español.

El patrón sale de `specs/05-juego-asteroids.md` (motor TS + callbacks) y `specs/06-leaderboard-y-tabla-juegos.md` (tablas `games`/`scores`, `saveScore`). Lee `reference.md` (mismo directorio) y `template.md` antes de preguntar.

## Fase 0 — Leer el skill `/spec` (obligatorio, antes de todo)

Este skill es una especialización de `/spec`. Antes de preguntar o escribir nada, lee **completos**:

1. `.claude/skills/spec/SKILL.md`: método, fases, reglas duras y tono de las preguntas.
2. `.claude/skills/spec/template.md`: forma, secciones y reglas globales de toda spec.

Tómalos como fuente de verdad. Si chocan con `template.md` o `reference.md` de este skill, gana `/spec` en forma y método; este skill solo aporta el contenido específico de juegos. No escribas la spec sin haberlos leído en esta sesión.

## Fase 1 — Contexto

1. Lee `CLAUDE.md` y `AGENTS.md`.
2. Lee `specs/05-juego-asteroids.md`, `specs/06-leaderboard-y-tabla-juegos.md` y las dos specs más recientes (convenciones de idioma, estados, encabezados).
3. Lee `components/game-player.tsx`, `components/games/asteroids-canvas.tsx`, la cabecera de `lib/games/asteroids/engine.ts`, `lib/scores.ts` y `lib/games-repo.ts`.
4. Catálogo actual: `execute_sql` con `select id, title, cat, cover, color from games order by sort_order` (solo `select`). Si el MCP no responde, lee `supabase/migrations/`.
5. Si `$ARGUMENTS` está vacío, pregunta el nombre del juego en una frase.

## Fase 2 — Origen del juego

**Con referencia** (el segundo argumento, o un nombre que coincida con una carpeta de `references/started-games/`): lee `README.md`, `CLAUDE.md`, `index.html`, `style.css`, `game.js` y lista `assets/`. Extrae:

- Entidades, constantes (tamaño del canvas, velocidades, duraciones).
- Puntuación, vidas, niveles, condición de fin.
- Controles y teclas que hacen `preventDefault`.
- Globals, `document.getElementById`, listeners y timers que el motor TS debe encapsular.
- UI propia (HUD, overlays de game over/pausa/inicio) que pasa a React o se elimina.
- Assets (sonidos, spritesheets) y dónde irían en `public/games/<id>/`.

**Sin referencia:** pregunta mecánicas, controles, puntuación, fin de partida y niveles.

## Fase 3 — Preguntas

Bloques de 3 a 5 con `AskUserQuestion`, recomendación primero. Cubre al menos:

1. **Catálogo.** Reusar una entrada de `games` que encaje (p. ej. `03-tetris` → `tetris`, `04-arkanoid` → `bloque-buster`, `02-asteroids` → `rocas`) o crear fila nueva (`id`, título, textos, `cat`, `cover`, `color`, `sort_order`).
2. **HUD.** Qué stats pasan a React (score siempre; vidas, nivel, líneas…) y qué queda en el canvas.
3. **Fidelidad.** Port 1:1 o cambios. Sonido sí/no. Táctil (por defecto fuera, con aviso REQUIERE TECLADO).
4. **Canvas.** Tamaño lógico y relación de aspecto.
5. **Puntuación.** Rango esperado frente al tope `10000000` del `check` de `scores`.

Para cuando sepas responder sin suponer: qué archivos cambian, cuál es el primer y el último paso y cómo se verifica. Si algo abre otra caja de Pandora (multijugador, controles táctiles, sonido complejo), propón dejarlo fuera de scope.

## Fase 4 — Escribir la spec

1. Número: el mayor de `specs/` + 1, con dos dígitos. Slug: `juego-<nombre-kebab>`.
2. Estructura: `template.md`. Estado `Borrador`, `Depends on: SPEC 05, SPEC 06` (más las que apliquen). Fecha: la leída arriba.
3. Si `lib/games/registry.ts` **no existe**, el paso 1 del plan es el refactor al registro descrito en `reference.md` (migrando `rocas` sin cambio de comportamiento) y se añaden sus criterios de aceptación.
4. Si el catálogo es fila nueva, incluye la migración `supabase/migrations/<ts>_game_<id>.sql` (solo `insert` en `games`; sin cambios de esquema) y su verificación con `list_tables`/`execute_sql`.
5. Si se reusa entrada, indica que no hay migración y qué textos de `games` quedan intactos.
6. Verifica que cada spec citada en `Depends on:` exista en `specs/`.
7. Escribe el archivo directamente, sin pedir permiso. Solo pregunta si ya existe.

## Fase 5 — Cierre

Informa en pocas líneas: ruta creada, estado `Borrador` (cámbialo a `Aprobado` tras revisarla) y siguiente paso `/spec-impl NN-juego-<slug>`. **Detente.** No propongas implementar ni escribas código.

## Reglas duras

- Nunca escribas código ni apliques migraciones.
- Nunca modifiques `references/`.
- No asumas decisiones sin confirmar; pregunta en la Fase 3.
- Criterios de aceptación verificables (booleanos), nunca "funciona bien".
- Si la feature es demasiado grande (varios juegos a la vez), propón una spec por juego.
