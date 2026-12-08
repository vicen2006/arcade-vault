---
name: spec-impl-game
description: Implementa una spec de juego aprobada siguiendo /spec-impl y, al terminar, lanza en secuencia (nunca en paralelo) el agente skin-designer y después mobile-porter sobre el juego recién implementado.
disable-model-invocation: true
argument-hint: <NN-juego-slug>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*)
---

# /spec-impl-game — Implementar una spec de juego + skins + móvil

## Contexto de sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "No existe specs/"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin archivo de configuración: AutoCreateBranch: true, AutoCommitSteps: false"`

Juegos con motor:
!`ls lib/games/ 2>/dev/null || echo "Ninguno"`

---

Este skill es una especialización de `/spec-impl`. Hace lo mismo y, al terminar la implementación, lanza dos subagentes **uno después del otro**: `skin-designer` y luego `mobile-porter`. Las respuestas van en español.

## Fase 0 — Leer `/spec-impl` (obligatorio, antes de todo)

Lee **completo** `.claude/skills/spec-impl/SKILL.md`. Es la fuente de verdad de las fases 1 a 4. No implementes nada sin haberlo leído en esta sesión.

- Donde ese archivo diga `$ARGUMENTS`, usa el argumento de este comando: `$ARGUMENTS`.
- El contexto de sesión que cita (estado, rama, specs, configuración) es el de arriba.

## Fases 1 a 4 — Igual que `/spec-impl`

Sigue `/spec-impl` al pie de la letra: identificar la spec, validar que el estado significa `Aprobado`, crear y activar la rama `spec-NN-slug`, mostrar el resumen y aplicar las pausas por paso, `AutoCommitSteps` y las reglas de ambigüedad y de alcance.

Dos añadidos:

1. **Fase 1.** La spec debe ser de un juego: slug `juego-…`, o un plan que cree `lib/games/<carpeta>/` y registre el juego en `GAME_REGISTRY`. Si no lo es, dilo, sugiere `/spec-impl` y detente.
2. **Fase 3.** Extrae de la spec el **id del juego**: la clave en `GAME_REGISTRY` (igual a `games.id`). Muéstralo en el resumen junto a objetivo, alcance, plan y criterios. Si la spec no lo deja claro, pregunta antes de empezar.

El cierre de `/spec-impl` ("All steps of the plan are implemented") **no** se muestra todavía: lo sustituye la Fase 5.

## Fase 5 — Skins y móvil (nueva)

Empieza solo cuando el usuario aprueba el diff del último paso del plan.

1. **Precondiciones.** El id debe estar en `lib/games/registry.ts` y en `references/implemented-games/juegos-implementados.md`; ambos agentes lo exigen. Si falta alguno, detente, explica qué falta y no lances ningún agente.
2. **Agente 1: `skin-designer`.** Avisa en una línea y llama a `Agent` con `subagent_type: "skin-designer"`. Prompt: el id del juego, la ruta de la spec y la rama activa. Espera su resultado.
3. **Resumen 1.** Resume archivos tocados, skins aplicadas y resultado de `tsc`/lint. Si el agente falló o dejó errores, detente y pregunta si sigues con `mobile-porter`.
4. **Agente 2: `mobile-porter`.** Solo después del paso 3. Llama a `Agent` con `subagent_type: "mobile-porter"`. Prompt: el id del juego, la ruta de la spec y la rama activa. Espera su resultado.
5. **Resumen 2.** Resume archivos tocados, verificación (`tsc`, lint, Playwright) y capturas `.playwright-screenshots/mobile-<id>-*.png`.
6. **Cierre.** Muestra:

   ```
   ✅ Plan implementado, skins aplicadas y juego portado a móvil.

   Siguiente paso: verifica uno a uno los criterios de aceptación de la spec.
   Si todos pasan, cambia el estado a "Implementado" y haz el commit final
   antes de fusionar la rama. Los cambios de skin-designer y mobile-porter
   están en la rama sin commit.
   ```

## Reglas duras

- Los agentes **nunca** se lanzan en paralelo: una sola llamada `Agent` por mensaje, y la segunda solo cuando la primera haya terminado.
- No lances ningún agente si la implementación se detuvo (estado no aprobado, ambigüedad sin resolver, paso sin aprobar).
- No hagas commit de los cambios de los agentes, ni siquiera con `AutoCommitSteps: true`: lo decide el usuario.
- Nunca hagas push.
