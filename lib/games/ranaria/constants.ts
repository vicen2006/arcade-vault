export const COLS = 16;
export const ROWS = 12;
export const CELL = 40; // px
export const W = COLS * CELL;
export const H = ROWS * CELL;

// Zonas por fila (0 = arriba)
export const ROW_GOALS = 0;
export const ROW_RIVER_TOP = 1;
export const ROW_RIVER_BOT = 5;
export const ROW_MEDIAN = 6;
export const ROW_ROAD_TOP = 7;
export const ROW_ROAD_BOT = 10;
export const ROW_START = 11;

export const START_COL = 7;
export const GOAL_COLS = [1, 4, 7, 10, 13]; // columna izquierda de cada boca (2 de ancho)
export const GOAL_WIDTH = 2; // celdas

export const JUMP_MS = 120;
export const START_LIVES = 3;

export const BASE_TIME = 30; // s
export const TIME_STEP = 2; // s menos por nivel
export const MIN_TIME = 15; // s

export const SPEED_STEP = 1.15; // factor por nivel
export const MAX_SPEED_FACTOR = 2.5;

export const DIVE_VISIBLE = 3; // s
export const DIVE_UNDER = 1.5; // s

export const HIT_MARGIN = 6; // px

// Puntos (todos se multiplican por el nivel)
export const ROW_POINTS = 10;
export const GOAL_POINTS = 50;
export const TIME_POINTS = 10; // por segundo entero restante
export const ROUND_POINTS = 200;

export const MAX_DT = 1 / 30;
export const MAX_SCORE = 10_000_000;

export const TIME_BAR_H = 6; // px

export const COLORS = {
  goalWall: "#15151f",
  goalBay: "#001f2a",
  goalEdge: "#00f5ff",
  river: "#04122e",
  riverLine: "#0a2350",
  median: "#1a0a2e",
  road: "#0b0b14",
  roadLine: "#4a4f70",
  start: "#1a0a2e",
  safeEdge: "#aa00ff",
  car: "#ff006e",
  carLight: "#f5ff00",
  truck: "#ff7700",
  truckCab: "#ffcf3a",
  log: "#8a4b1f",
  logEdge: "#d97a3a",
  turtle: "#00c870",
  turtleShell: "#00ff88",
  turtleDiving: "rgba(0, 255, 136, 0.35)",
  frog: "#00ff88",
  frogEye: "#e6e9ff",
  frogPupil: "#0a0a0f",
  frogHome: "#00ff88",
  timeOk: "#00ff88",
  timeWarn: "#f5ff00",
  timeLow: "#ff006e",
  timeTrack: "#15151f",
};
