import { COLS, ROWS, START_LENGTH } from "./constants";

export type Dir = "up" | "down" | "left" | "right";

// Columnas 0–19, filas 0–14, origen arriba a la izquierda
export interface Cell {
  x: number;
  y: number;
}

const DELTAS: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITES: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

// Cabeza en el centro mirando a la derecha; el cuerpo queda a su izquierda
export function createSnake(): Cell[] {
  const hx = Math.floor(COLS / 2);
  const hy = Math.floor(ROWS / 2);
  return Array.from({ length: START_LENGTH }, (_, i) => ({ x: hx - i, y: hy }));
}

export function nextHead(head: Cell, dir: Dir): Cell {
  const d = DELTAS[dir];
  return { x: head.x + d.x, y: head.y + d.y };
}

export function isOpposite(a: Dir, b: Dir): boolean {
  return OPPOSITES[a] === b;
}

export function hitsWall(cell: Cell): boolean {
  return cell.x < 0 || cell.x >= COLS || cell.y < 0 || cell.y >= ROWS;
}

// Si la serpiente no crece, la cola se libera en este mismo tick y no cuenta como choque
export function hitsSelf(snake: Cell[], head: Cell, grows: boolean): boolean {
  const end = grows ? snake.length : snake.length - 1;
  for (let i = 0; i < end; i++) {
    if (snake[i].x === head.x && snake[i].y === head.y) return true;
  }
  return false;
}

// null cuando el tablero está lleno
export function randomFreeCell(snake: Cell[]): Cell | null {
  const taken = new Set(snake.map((c) => c.y * COLS + c.x));
  const free: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!taken.has(y * COLS + x)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}
