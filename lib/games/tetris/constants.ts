export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30;
// Canvas: tablero 300x600 a la izquierda y panel lateral de 150 px
export const W = 450;
export const H = 600;
export const BOARD_W = COLS * BLOCK;

// Índice 1–7 = I, O, T, S, Z, J, L. El mismo número indexa COLORS y PIECES
export const COLORS: (string | null)[] = [
  null,
  "#4dd0e1", // I - cyan
  "#ffd54f", // O - yellow
  "#ba68c8", // T - purple
  "#81c784", // S - green
  "#e57373", // Z - red
  "#90caf9", // J - azul pálido
  "#ffb74d", // L - orange
];

export const PIECES: (number[][] | null)[] = [
  null,
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]], // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
];

export const T_TYPE = 3;
export const PIECE_TYPES = 7;
export const KICKS = [0, -1, 1, -2, 2];

export const LINE_SCORES = [0, 100, 300, 500, 800];
export const TSPIN_SCORES = [400, 800, 1200, 1600];
export const B2B_MULT = 1.5;
export const PERFECT_BONUS = 2000;
export const MAX_SCORE = 10_000_000;

export const TSPIN_FLASH_MS = 1500;
export const PERFECT_FLASH_MS = 2000;
export const CLEAR_FLASH_MS = 150;
export const FLOAT_MS = 900;
export const PULSE_MS = 300;
export const PARTICLES_PER_CELL = 2;

// Repetición del gamepad táctil al mantener ← → ↓ (ms)
export const TOUCH_REPEAT_DELAY = 170;
export const TOUCH_REPEAT_MS = 50;
