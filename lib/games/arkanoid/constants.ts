export const W = 480;
export const H = 640;

export const BLOCK_W = 32;
export const BLOCK_H = 16;
export const COLS = 15;
export const BLOCK_TOP = 64;
export const MAX_LEVEL = 5;

export const BASE_BALL_SPEED = 300; // px/s
export const BALL_SPEED_STEP = 25; // px/s por nivel
export const BALL_R = 6;
export const LAUNCH_SPREAD_DEG = 15;
export const BOUNCE_MAX_DEG = 60;

export const BASE_PADDLE_W = 96; // px
export const PADDLE_W_STEP = 8; // px por nivel
export const PADDLE_H = 14;
export const PADDLE_Y = H - 40;
export const PADDLE_SPEED = 420; // px/s

export const START_LIVES = 3;
export const MAX_DT = 1 / 30;
export const EXPLOSION_MS = 150;
export const MAX_SCORE = 10_000_000;
export const BG = "#0b0b1a";

export type BlockColor =
  | "gray"
  | "red"
  | "yellow"
  | "cyan"
  | "magenta"
  | "hotpink"
  | "green";

export interface BlockType {
  color: BlockColor;
  hp: number;
  points: number;
}

// Carácter de la matriz -> bloque
export const BLOCK_TYPES: Record<string, BlockType> = {
  g: { color: "gray", hp: 2, points: 20 },
  m: { color: "gray", hp: 3, points: 30 },
  r: { color: "red", hp: 1, points: 10 },
  y: { color: "yellow", hp: 1, points: 10 },
  c: { color: "cyan", hp: 1, points: 10 },
  p: { color: "magenta", hp: 1, points: 10 },
  h: { color: "hotpink", hp: 1, points: 10 },
  n: { color: "green", hp: 1, points: 10 },
};

// Cada fila tiene exactamente COLS caracteres; '.' es hueco
export const LEVELS: string[][] = [
  [
    "ggggggggggggggg",
    "rrrrrrrrrrrrrrr",
    "yyyyyyyyyyyyyyy",
    "ccccccccccccccc",
    "ppppppppppppppp",
    "nnnnnnnnnnnnnnn",
  ],
  [
    "g.g.g.g.g.g.g.g",
    "rrrrrrrrrrrrrrr",
    ".yyyyyyyyyyyyy.",
    "..ccccccccccc..",
    "...ppppppppp...",
    "....nnnnnnn....",
  ],
  [
    "ggggggggggggggg",
    "hhhhhhhhhhhhhhh",
    "r.r.r.r.r.r.r.r",
    ".y.y.y.y.y.y.y.",
    "c.c.c.c.c.c.c.c",
    ".p.p.p.p.p.p.p.",
    "nnnnnnnnnnnnnnn",
  ],
  [
    "mmmmmmmmmmmmmmm",
    "ggggggggggggggg",
    "r.rr.rr.rr.rr.r",
    "y.yy.yy.yy.yy.y",
    "c.cc.cc.cc.cc.c",
    "p.pp.pp.pp.pp.p",
    "hhhhhhhhhhhhhhh",
    "nnnnnnnnnnnnnnn",
  ],
  [
    "mmmmmmmmmmmmmmm",
    "mgggggggggggggm",
    "mgrrrrrrrrrrrgm",
    "mgryyyyyyyyyrgm",
    "mgrycccccccyrgm",
    "mgrycpppppcyrgm",
    "mgrycphhhpcyrgm",
    "mgrycpnnnpcyrgm",
  ],
];
