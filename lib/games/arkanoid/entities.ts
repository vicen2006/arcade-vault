import {
  BALL_R,
  BALL_SPEED_STEP,
  BASE_BALL_SPEED,
  BASE_PADDLE_W,
  BLOCK_H,
  BLOCK_TOP,
  BLOCK_TYPES,
  BLOCK_W,
  BOUNCE_MAX_DEG,
  COLS,
  LEVELS,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_W_STEP,
  PADDLE_Y,
  W,
  type BlockColor,
} from "./constants";

export interface Block {
  x: number;
  y: number;
  color: BlockColor;
  hp: number;
  points: number;
  exploding: boolean;
  explodeAge: number; // segundos desde que se rompió; avanza con el dt del loop
}

export interface Paddle {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
}

export interface Ball {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  speed: number;
}

export const ballSpeedFor = (level: number) => BASE_BALL_SPEED + BALL_SPEED_STEP * (level - 1);
export const paddleWidthFor = (level: number) => BASE_PADDLE_W - PADDLE_W_STEP * (level - 1);

export function createPaddle(level: number): Paddle {
  const w = paddleWidthFor(level);
  return { x: (W - w) / 2, y: PADDLE_Y, w, h: PADDLE_H, speed: PADDLE_SPEED };
}

export function createBall(level: number): Ball {
  return { x: 0, y: 0, r: BALL_R, vx: 0, vy: 0, speed: ballSpeedFor(level) };
}

export function clampPaddle(paddle: Paddle) {
  paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));
}

export function stickBall(ball: Ball, paddle: Paddle) {
  ball.x = paddle.x + paddle.w / 2;
  ball.y = paddle.y - ball.r;
}

export function buildLevel(level: number): Block[] {
  const blocks: Block[] = [];
  LEVELS[level - 1].forEach((rowStr, row) => {
    for (let col = 0; col < COLS; col++) {
      const type = BLOCK_TYPES[rowStr[col]];
      if (!type) continue;
      blocks.push({
        x: col * BLOCK_W,
        y: BLOCK_TOP + row * BLOCK_H,
        color: type.color,
        hp: type.hp,
        points: type.points,
        exploding: false,
        explodeAge: 0,
      });
    }
  });
  return blocks;
}

// Colisión círculo-rectángulo: eje de menor penetración, un solo bloque por paso.
// Devuelve el bloque golpeado y si quedó destruido, o null si no hubo choque.
export function collideBlocks(
  ball: Ball,
  blocks: Block[],
): { block: Block; destroyed: boolean } | null {
  for (const block of blocks) {
    if (block.exploding) continue;
    const cx = Math.max(block.x, Math.min(ball.x, block.x + BLOCK_W));
    const cy = Math.max(block.y, Math.min(ball.y, block.y + BLOCK_H));
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    if (dx * dx + dy * dy >= ball.r * ball.r) continue;

    const inside = dx === 0 && dy === 0;
    const overlapX = inside
      ? Math.min(ball.x - block.x, block.x + BLOCK_W - ball.x) + ball.r
      : ball.r - Math.abs(dx);
    const overlapY = inside
      ? Math.min(ball.y - block.y, block.y + BLOCK_H - ball.y) + ball.r
      : ball.r - Math.abs(dy);
    const hitSide = Math.abs(dx) > Math.abs(dy) || (inside && overlapX < overlapY);

    if (hitSide) {
      const dir = ball.x < block.x + BLOCK_W / 2 ? -1 : 1;
      ball.x += dir * overlapX;
      ball.vx = dir * Math.abs(ball.vx);
    } else {
      const dir = ball.y < block.y + BLOCK_H / 2 ? -1 : 1;
      ball.y += dir * overlapY;
      ball.vy = dir * Math.abs(ball.vy);
    }

    block.hp -= 1;
    const destroyed = block.hp <= 0;
    if (destroyed) {
      block.exploding = true;
      block.explodeAge = 0;
    }
    return { block, destroyed };
  }
  return null;
}

// Rebote en el paddle: el ángulo depende del punto de impacto (±BOUNCE_MAX_DEG en los extremos)
export function bouncePaddle(ball: Ball, paddle: Paddle): boolean {
  if (
    !(
      ball.vy > 0 &&
      ball.y + ball.r >= paddle.y &&
      ball.y - ball.r <= paddle.y + paddle.h &&
      ball.x >= paddle.x - ball.r &&
      ball.x <= paddle.x + paddle.w + ball.r
    )
  ) {
    return false;
  }
  const center = paddle.x + paddle.w / 2;
  const offset = Math.max(-1, Math.min(1, (ball.x - center) / (paddle.w / 2)));
  const angle = (offset * BOUNCE_MAX_DEG * Math.PI) / 180;
  ball.y = paddle.y - ball.r;
  ball.vx = ball.speed * Math.sin(angle);
  ball.vy = -ball.speed * Math.cos(angle);
  return true;
}
