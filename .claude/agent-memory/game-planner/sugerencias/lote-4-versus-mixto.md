# Lote 4 — VERSUS + variedad

Contexto (consulta `select` a `games`, 2026-12-02): catálogo con 8 filas (arkanoid, tetris, snake, gloton, invasores, rocas, ranaria, duelo-pixel). Solo hay 1 VERSUS (duelo-pixel, cyan, ya sugerido). Las 5 propuestas requieren fila nueva en `games`. Excluidos: implementados (arkanoid, tetris, snake, rocas) y ya sugeridos (invasores, ranaria, gloton, duelo-pixel).

| Fecha | Juego (id) | Cat / Color | Estado | Motivo |
| ----- | ---------- | ----------- | ------ | ------ |
| 2026-12-02 | pala-neon | VERSUS / magenta | sugerido | Duelo de palas contra IA; esfuerzo S, reutiliza física de arkanoid; score = puntos acumulados por victorias. |
| 2026-12-02 | artilleria | VERSUS / yellow | sugerido | Duelo de cañones por turnos (ángulo + potencia) vs IA; esfuerzo M; score por rondas ganadas y precisión. |
| 2026-12-02 | estelas | VERSUS / cyan | sugerido | Duelo de estelas de luz en cuadrícula vs IA; esfuerzo M; reutiliza rejilla de snake; score por victorias y tiempo. |
| 2026-12-02 | ritmo-neon | ARCADE / magenta | sugerido | Notas que caen en 4 carriles al ritmo; aporta género nuevo (ritmo); esfuerzo M; score por precisión y combo. |
| 2026-12-02 | salto-torre | ARCADE / cyan | sugerido | Ascenso infinito saltando plataformas; esfuerzo S-M; score por altura; partidas cortas. |

## Detalle

Puntuación 1-5: Hueco / Encaje / Viabilidad / Esfuerzo (más alto = menor esfuerzo) / Originalidad.

| Juego | Hueco | Encaje | Viab. | Esfuerzo | Orig. | Total /25 | Esf. |
| ----- | ----- | ------ | ----- | -------- | ----- | --------- | ---- |
| pala-neon | 5 | 4 | 5 | 5 | 3 | 22 | S |
| artilleria | 5 | 4 | 4 | 3 | 4 | 20 | M |
| estelas | 5 | 4 | 4 | 3 | 4 | 20 | M |
| ritmo-neon | 4 | 5 | 4 | 3 | 4 | 20 | M |
| salto-torre | 3 | 5 | 5 | 4 | 3 | 20 | S-M |

### pala-neon — PALA NEON (VERSUS / magenta)
- Descripción: Gana el duelo de palas y devuelve la bola a la IA.
- Mecánica: 1 jugador (flechas/W-S) vs IA con dificultad creciente; partidas a N puntos; opcional 2P local (W/S y flechas).
- Puntuación: 100 por punto ganado + bonus por margen y por racha de rebotes; sube con cada rival más rápido. Fin: la IA llega a N puntos.
- Riesgos: parecido a un clásico genérico; mantener arte/nombre propios. Fuera de scope: online.
- Catálogo: fila nueva.

### artilleria — ARTILLERÍA (VERSUS / yellow)
- Descripción: Calcula el ángulo y la potencia y derriba la torre rival.
- Mecánica: turnos alternos vs IA en terreno generado por código; ←/→ ángulo, ↑/↓ potencia, espacio dispara; viento variable.
- Puntuación: puntos por impacto (más por menos tiros) + bonus por rondas ganadas. Fin: pierdes la torre.
- Riesgos: terreno destructible puede ser costoso; versión con terreno fijo es S-M. Fuera de scope: armas múltiples.
- Catálogo: fila nueva.

### estelas — ESTELAS (VERSUS / cyan)
- Descripción: Encierra al rival con tu estela de luz.
- Mecánica: moto de luz en rejilla vs IA (evita muros y estelas); flechas giran 90°; opcional 2P local.
- Puntuación: puntos por victoria de ronda + bonus por tiempo sobrevivido y velocidad creciente. Fin: pierdes N rondas.
- Riesgos: IA sencilla (lookahead de 1-3 celdas) para no inflar el esfuerzo. Fuera de scope: más de 2 jugadores.
- Catálogo: fila nueva.

### ritmo-neon — RITMO NEON (ARCADE / magenta)
- Descripción: Pulsa cada nota en la línea justa y mantén el combo.
- Mecánica: 4 carriles (D F J K o flechas), notas generadas por patrón/semilla sin audio licenciado; tono sintetizado (WebAudio) opcional.
- Puntuación: Perfecto/Bien/Fallo con multiplicador de combo; 1-2 min por partida. Fin: barra de vida a 0 o fin del patrón.
- Riesgos: sincronía con audio; empezar sin música, solo metrónomo visual. Fuera de scope: editor de niveles.
- Catálogo: fila nueva.

### salto-torre — SALTO TORRE (ARCADE / cyan)
- Descripción: Salta de plataforma en plataforma sin caer al vacío.
- Mecánica: ←/→ mueven (con wrap lateral), salto automático al pisar; plataformas móviles y frágiles; cámara sube.
- Puntuación: altura alcanzada (+ bonus por monedas). Fin: caer fuera de pantalla.
- Riesgos: generación procedural justa (alcance de salto). Fuera de scope: enemigos complejos.
- Catálogo: fila nueva.
