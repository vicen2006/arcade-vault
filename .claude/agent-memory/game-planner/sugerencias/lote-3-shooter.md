# Lote 3 de 4: SHOOTER

Fecha: 2026-12-02. Catálogo consultado (select): 8 filas. SHOOTER ya tiene `invasores` (green, sugerido) y `rocas` (yellow, implementado). Colores libres en SHOOTER: cyan y magenta. Excluidos: arkanoid, tetris, snake, rocas, invasores, ranaria, gloton, duelo-pixel.

| Fecha | Juego (id) | Cat / Color | Estado | Motivo |
| ----- | ---------- | ----------- | ------ | ------ |
| 2026-12-02 | cupula | SHOOTER / cyan | sugerido | Defensa de ciudades con retícula contra misiles; 21/25, esfuerzo M, color cyan libre en SHOOTER. |
| 2026-12-02 | enjambre | SHOOTER / magenta | sugerido | Arena de supervivencia con movimiento y disparo independientes; 22/25, esfuerzo M, reutiliza balas/colisiones de rocas. |
| 2026-12-02 | estela | SHOOTER / magenta | sugerido | Matamarcianos de scroll vertical con oleadas y power-ups; 16/25, esfuerzo L. |
| 2026-12-02 | bastion | SHOOTER / green | sugerido | Torreta fija con apuntado 360 grados y oleadas; 22/25, esfuerzo S-M. |
| 2026-12-02 | galeria-neon | SHOOTER / yellow | sugerido | Galería de tiro con blancos móviles y combos; 22/25, esfuerzo S. |

## Matriz de puntuación (1-5; esfuerzo: más puntos = menor esfuerzo)

| Juego | Hueco | Encaje | Viabilidad | Esfuerzo | Originalidad | Total /25 | Esf. |
| ----- | ----- | ------ | ---------- | -------- | ------------ | --------- | ---- |
| cupula | 5 | 4 | 4 | 3 | 5 | 21 | M |
| enjambre | 4 | 5 | 4 | 4 | 5 | 22 | M |
| estela | 4 | 4 | 3 | 2 | 3 | 16 | L |
| bastion | 3 | 5 | 5 | 4 | 5 | 22 | S-M |
| galeria-neon | 3 | 5 | 5 | 5 | 4 | 22 | S |

## Detalle

### cupula (SHOOTER / cyan) - 21/25, esfuerzo M
- Descripción: Protege tus ciudades de la lluvia de misiles.
- Mecánica: misiles enemigos caen hacia ciudades; el jugador mueve una retícula y lanza interceptores que explotan en área. Controles: flechas mueven retícula, Espacio dispara, munición limitada por oleada.
- Puntuación: puntos por misil destruido, bonus por ciudades y munición sobrante al acabar la oleada. Fin: sin ciudades.
- Riesgos: evitar parecerse a un clásico concreto (nombres, arte, niveles propios). Retícula con teclado es menos ágil que ratón.
- Fila nueva en `games`: sí.

### enjambre (SHOOTER / magenta) - 22/25, esfuerzo M
- Descripción: Sobrevive a la marea de bichos neón.
- Mecánica: arena cerrada, enemigos aparecen por los bordes y persiguen. Controles: WASD mueve, flechas disparan en 4/8 direcciones. Reutiliza balas, colisiones y partículas de `rocas`.
- Puntuación: puntos por enemigo con multiplicador de racha; oleadas crecientes. Fin: vidas a 0.
- Riesgos: dos grupos de teclas pueden ser incómodos; alternativa disparo automático hacia el movimiento.
- Fila nueva en `games`: sí.

### estela (SHOOTER / magenta) - 16/25, esfuerzo L
- Descripción: Abre camino entre oleadas de naves en vuelo rasante.
- Mecánica: scroll vertical, patrones de enemigos, power-ups (disparo doble, escudo), jefe al final de cada tramo. Controles: flechas + Espacio.
- Puntuación: por enemigo + bonus de tramo. Fin: sin vidas.
- Riesgos: coste alto en patrones de oleada y jefes; solapa con `invasores` y `rocas`. Último de la lista.
- Fila nueva en `games`: sí.

### bastion (SHOOTER / green) - 22/25, esfuerzo S-M
- Descripción: Una torreta, mil atacantes: defiende el núcleo.
- Mecánica: torreta fija en el centro, apuntado rotatorio 360 grados, enemigos de varios tipos (rápidos, blindados) se acercan; mejoras entre oleadas (cadencia, daño). Controles: Izq/Der giran, Espacio dispara.
- Puntuación: por enemigo + bonus de oleada. Fin: núcleo sin vida.
- Riesgos: color green ya usado en SHOOTER por `invasores`.
- Fila nueva en `games`: sí.

### galeria-neon (SHOOTER / yellow) - 22/25, esfuerzo S
- Descripción: Acierta a los blancos antes de que desaparezcan.
- Mecánica: blancos cruzan carriles a distintas velocidades; mira movida con flechas, Espacio dispara; blancos "trampa" restan puntos. Partidas de 60 segundos.
- Puntuación: puntos por blanco con combo por aciertos seguidos. Fin: tiempo agotado.
- Riesgos: poca profundidad; yellow ya usado por `rocas`.
- Fila nueva en `games`: sí.

## Recomendación de orden
1. enjambre y bastion (mejor encaje y reutilización), 2. galeria-neon (rápido), 3. cupula (hueco cyan), 4. estela (esfuerzo L).
Siguiente paso: `/add-game <nombre>` para el elegido.
