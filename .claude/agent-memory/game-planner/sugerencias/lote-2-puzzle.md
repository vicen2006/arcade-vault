# Lote 2 — PUZZLE (5 juegos nuevos)

Contexto: catálogo (consultado con `select`) tiene 8 filas; PUZZLE solo tiene `tetris` (magenta, implementado). Ninguna de las 5 propuestas existe en `games`: todas necesitan fila nueva (sort_order 9-13) y registro en `GAME_REGISTRY`. Todas son motor TS + canvas, teclado/ratón, sin red.

| Fecha | Juego (id) | Cat / Color | Estado | Motivo |
| ----- | ---------- | ----------- | ------ | ------ |
| 2026-12-02 | fusion | PUZZLE / yellow | sugerido | Fusión de fichas en rejilla 4x4; esfuerzo S, score acumulativo comparable, sin tiempo real. |
| 2026-12-02 | gemas | PUZZLE / cyan | sugerido | Combina 3+ gemas con cascadas; esfuerzo M, partidas de 60 s, buen score. |
| 2026-12-02 | minas-neon | PUZZLE / green | sugerido | Despeje de campo con números; esfuerzo M, score por casillas y tiempo. |
| 2026-12-02 | burbujas | PUZZLE / magenta | sugerido | Dispara burbujas de color y revienta grupos; esfuerzo M, reutiliza apuntado/colisión de rocas. |
| 2026-12-02 | cajas | PUZZLE / cyan | sugerido | Empuja cajas a destinos; esfuerzo M, niveles generados por código, score por movimientos. |

## Detalle

Puntuación: H=hueco, E=encaje, V=viabilidad, F=esfuerzo (más alto = menos esfuerzo), O=originalidad.

| id | H | E | V | F | O | Total /25 | Esfuerzo |
| -- | - | - | - | - | - | --------- | -------- |
| fusion | 5 | 5 | 5 | 5 | 4 | 24 | S |
| gemas | 5 | 5 | 4 | 3 | 3 | 20 | M |
| minas-neon | 5 | 4 | 4 | 3 | 3 | 19 | M |
| burbujas | 5 | 4 | 4 | 3 | 4 | 20 | M |
| cajas | 5 | 3 | 4 | 3 | 3 | 18 | M |

### fusion — PUZZLE / yellow
Descripción: Desliza y fusiona fichas de neón hasta el núcleo máximo.
Mecánica: flechas deslizan todas las fichas; dos iguales se suman. Puntos = suma de fusiones; fin al bloquear la rejilla. Fila nueva en `games`. Riesgo: genre cercano a un título comercial conocido; usar nombre, arte y progresión propios (fichas con símbolos, no el mismo estilo de números/colores).

### gemas — PUZZLE / cyan
Descripción: Alinea gemas y provoca cascadas antes de que acabe el tiempo.
Mecánica: flechas/ratón mueven cursor e intercambian gemas adyacentes; 3+ iguales explotan, caen nuevas, multiplicador por cascada. Partida 60-90 s, fin por tiempo. Fila nueva en `games`.

### minas-neon — PUZZLE / green
Descripción: Despeja el campo sin pisar ninguna mina.
Mecánica: ratón/teclado revela casillas, marca con bandera; números indican minas vecinas. Puntos por casillas seguras y bonus por tiempo restante; fin al explotar o limpiar. Fila nueva en `games`. Riesgo: ratón obligatorio o cursor con teclado.

### burbujas — PUZZLE / magenta
Descripción: Dispara burbujas y revienta racimos antes de que bajen.
Mecánica: izq/der apuntan, espacio dispara; 3+ del mismo color revientan, las colgadas caen. El techo baja cada N disparos; puntos por racimo y caídas. Fin al tocar la línea inferior. Fila nueva en `games`.

### cajas — PUZZLE / cyan
Descripción: Empuja las cajas hasta sus destinos en pocos pasos.
Mecánica: flechas mueven y empujan; niveles definidos por código (arrays), deshacer con Z. Puntos por nivel con bonus por pocos movimientos. Fin tras N niveles o al abandonar. Fila nueva en `games`. Riesgo: score menos comparable, contenido de niveles a diseñar (esfuerzo creciente).
