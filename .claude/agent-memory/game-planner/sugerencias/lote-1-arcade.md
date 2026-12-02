# Lote 1 — ARCADE (5 juegos nuevos)

Contexto: catálogo actual (select a `games`) tiene ARCADE = arkanoid (cyan), snake (green), gloton (yellow), ranaria (green). Ninguno de estos 5 ids existe en `games`, así que todos requieren fila nueva. Magenta no tiene ningún ARCADE; se prioriza.

| Fecha | Juego (id) | Cat / Color | Estado | Motivo |
| ----- | ---------- | ----------- | ------ | ------ |
| 2026-12-02 | autopista | ARCADE / cyan | sugerido | Esquiva tráfico a velocidad creciente; esfuerzo S-M, puntuación por distancia, sin assets. |
| 2026-12-02 | torre-apilada | ARCADE / magenta | sugerido | Apila bloques con timing; esfuerzo S, partidas cortas, rellena hueco magenta ARCADE. |
| 2026-12-02 | topos | ARCADE / yellow | sugerido | Golpea topos que asoman; esfuerzo S, teclado 3x3, reflejos puros. |
| 2026-12-02 | corredor-neon | ARCADE / green | sugerido | Runner infinito con salto/agacharse; esfuerzo M, parallax dibujado por código. |
| 2026-12-02 | flipper | ARCADE / magenta | sugerido | Pinball con paletas, física de bola; esfuerzo L, alto atractivo pero mayor riesgo. |

## Detalle

Puntuación 1-5 por criterio: Hueco / Encaje / Viabilidad / Esfuerzo (más puntos = menor esfuerzo) / Originalidad.

| Id | Hueco | Encaje | Viab. | Esfuerzo | Orig. | Total /25 | Talla |
| -- | ----- | ------ | ----- | -------- | ----- | --------- | ----- |
| torre-apilada | 5 | 5 | 5 | 5 | 4 | 24 | S |
| autopista | 3 | 5 | 5 | 4 | 4 | 21 | S-M |
| topos | 3 | 4 | 5 | 5 | 4 | 21 | S |
| corredor-neon | 3 | 5 | 4 | 3 | 4 | 19 | M |
| flipper | 5 | 4 | 3 | 1 | 4 | 17 | L |

### torre-apilada — TORRE APILADA (ARCADE, magenta)
- Descripción: Apila bloques al ritmo justo y alcanza el cielo.
- Mecánica: un bloque oscila horizontalmente; Espacio lo suelta y se recorta a lo que solape con el piso. Bloque perfecto = bonus y combo. Fin al no solapar nada.
- Puntuación: +10 por piso, +multiplicador por perfectos. Rango muy por debajo de 10M.
- Catálogo: fila nueva.

### autopista — AUTOPISTA (ARCADE, cyan)
- Descripción: Esquiva el tráfico y devora kilómetros de neón.
- Mecánica: vista cenital, 3-5 carriles; flechas/AD cambian de carril, tráfico y obstáculos aceleran con el tiempo. Choque = fin.
- Puntuación: distancia recorrida + bonus por adelantamientos al límite.
- Catálogo: fila nueva.

### topos — TOPOS (ARCADE, yellow)
- Descripción: Golpea a los topos antes de que se escondan.
- Mecánica: cuadrícula 3x3 mapeada a teclas numpad/QWE-ASD-ZXC (o clic); topos asoman cada vez más rápido; golpe fallido o 3 escapados restan vida.
- Puntuación: +puntos por golpe con combo según rapidez.
- Catálogo: fila nueva.

### corredor-neon — CORREDOR NEÓN (ARCADE, green)
- Descripción: Salta y agáchate por una ciudad que no se detiene.
- Mecánica: runner infinito; Espacio/Arriba salta (altura según pulsación), Abajo agacha; obstáculos bajos y aéreos con velocidad creciente. Un golpe = fin.
- Puntuación: distancia + monedas.
- Catálogo: fila nueva.

### flipper — FLIPPER (ARCADE, magenta)
- Descripción: Mantén la bola en juego entre bumpers y paletas.
- Mecánica: mesa vertical, Z/Izq y M/Der accionan paletas, Espacio lanza; bumpers, rampas y multiplicadores; 3 bolas.
- Puntuación: bumpers/objetivos con multiplicador; puede subir alto pero acotar a 10M.
- Riesgos: física de colisión curva y balance; esfuerzo L, mayor riesgo. Catálogo: fila nueva.

## Notas
- Ninguno recrea un juego comercial concreto; son géneros clásicos con nombre y arte propios.
- Orden recomendado dentro del lote: torre-apilada, autopista, topos, corredor-neon, flipper.
- Posible solape de color: topos (yellow) y corredor-neon (green) ya tienen ARCADE de ese color; se pueden cambiar a magenta/cyan si el usuario prefiere variedad.
