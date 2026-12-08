# Juegos con skins — Arcade Vault

Skins obligatorias: `clasico` (default), `retro`, `neon`. Patrón de referencia: `lib/games/tetris/skins.ts`.

Este archivo lo mantiene `@skin-designer`: actualiza la fila del juego cada vez que le aplica skins.

| ID         | Carpeta motor          | clasico | retro | neon | Extras        | Estado     | Fecha |
| ---------- | ---------------------- | ------- | ----- | ---- | ------------- | ---------- | ----- |
| `tetris`   | `lib/games/tetris/`    | ❌      | ⚠️    | ✅   | pastel, pixel | incompleto | —     |
| `arkanoid` | `lib/games/arkanoid/`  | ✅      | ✅    | ✅   | —             | completo   | 2026-12-05 |
| `snake`    | `lib/games/snake/`     | ✅      | ✅    | ✅   | —             | completo   | 2026-12-05 |
| `rocas`    | `lib/games/asteroids/` | ✅      | ✅    | ✅   | —             | completo   | 2026-12-05 |
| `ranaria`  | `lib/games/ranaria/`   | ✅      | ✅    | ✅   | —             | completo   | 2026-12-08 |

Leyenda: ✅ cumple · ⚠️ existe pero no cumple la norma · ❌ falta.

Estados: `sin skins` / `incompleto` / `completo`.

Notas:

- Tetris: la skin `retro` actual es el look original del juego. Debe renombrarse a `clasico` (default) y crearse una `retro` nueva (8-bit/CRT). `pastel` y `pixel` se mantienen como extras.
