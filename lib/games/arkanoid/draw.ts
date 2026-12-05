import { BLOCK_H, BLOCK_W, H, W } from "./constants";
import type { Ball, Block, Paddle } from "./entities";
import { mixHex, type Skin } from "./skins";

// Dibujo de las skins sin spritesheet ("pixel" y "glow"). El estilo "sprite" se pinta en el motor.

// Fondo y, si la skin la tiene, cuadrícula alineada con la rejilla de bloques
export function drawBackground(c: CanvasRenderingContext2D, skin: Skin) {
  c.fillStyle = skin.bg;
  c.fillRect(0, 0, W, H);
  if (!skin.grid) return;
  c.strokeStyle = skin.grid;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = BLOCK_W; x < W; x += BLOCK_W) {
    c.moveTo(x + 0.5, 0);
    c.lineTo(x + 0.5, H);
  }
  for (let y = BLOCK_H * 2; y < H; y += BLOCK_H * 2) {
    c.moveTo(0, y + 0.5);
    c.lineTo(W, y + 0.5);
  }
  c.stroke();
}

// progress: 0 = bloque entero, 1 = rotura terminada
export function drawBlock(c: CanvasRenderingContext2D, skin: Skin, block: Block, progress: number) {
  const color = skin.blocks[block.color];
  if (skin.style === "pixel") {
    // Rotura en 4 pasos: el bloque encoge a saltos, como una animación de pocos frames
    const step = Math.min(3, Math.floor(progress * 4));
    const inset = step * 3;
    const x = block.x + inset;
    const y = block.y + Math.min(inset, BLOCK_H / 2 - 1);
    const w = BLOCK_W - inset * 2;
    const h = Math.max(2, BLOCK_H - inset * 2);
    c.fillStyle = skin.edge;
    c.fillRect(x, y, w, h);
    c.fillStyle = color;
    c.fillRect(x + 2, y + 2, w - 4, h - 4);
    if (step === 0) {
      c.fillStyle = mixHex(color, skin.bevelLight, 0.3);
      c.fillRect(x + 2, y + 2, w - 4, 2);
      c.fillStyle = mixHex(color, skin.bevelShade, 0.35);
      c.fillRect(x + 2, y + h - 4, w - 4, 2);
    }
    return;
  }
  // glow: relleno translúcido y contorno brillante; al romperse se desvanece y crece
  const grow = progress * 4;
  const x = block.x + 2 - grow;
  const y = block.y + 2 - grow / 2;
  const w = BLOCK_W - 4 + grow * 2;
  const h = BLOCK_H - 4 + grow;
  c.save();
  c.shadowColor = color;
  c.shadowBlur = skin.glow;
  c.fillStyle = color;
  c.globalAlpha = (1 - progress) * 0.22;
  c.fillRect(x, y, w, h);
  c.globalAlpha = 1 - progress;
  c.strokeStyle = color;
  c.lineWidth = 1.5;
  c.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  c.restore();
}

export function drawPaddle(c: CanvasRenderingContext2D, skin: Skin, paddle: Paddle) {
  if (skin.style === "pixel") {
    c.fillStyle = skin.edge;
    c.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    c.fillStyle = skin.paddle;
    c.fillRect(paddle.x + 2, paddle.y + 2, paddle.w - 4, paddle.h - 4);
    c.fillStyle = mixHex(skin.paddle, skin.bevelShade, 0.35);
    c.fillRect(paddle.x + 2, paddle.y + 2, 6, paddle.h - 4);
    c.fillRect(paddle.x + paddle.w - 8, paddle.y + 2, 6, paddle.h - 4);
    return;
  }
  c.save();
  c.shadowColor = skin.paddle;
  c.shadowBlur = skin.glow;
  c.fillStyle = skin.paddle;
  c.globalAlpha = 0.25;
  c.beginPath();
  c.roundRect(paddle.x + 1, paddle.y + 1, paddle.w - 2, paddle.h - 2, paddle.h / 2);
  c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = skin.paddle;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}

export function drawBall(c: CanvasRenderingContext2D, skin: Skin, ball: Ball) {
  if (skin.style === "pixel") {
    // Bola cuadrada, como en las máquinas de 8 bits
    c.fillStyle = skin.ball;
    c.fillRect(Math.round(ball.x - ball.r), Math.round(ball.y - ball.r), ball.r * 2, ball.r * 2);
    return;
  }
  c.save();
  c.shadowColor = skin.ball;
  c.shadowBlur = skin.glow * 1.5;
  c.fillStyle = skin.ball;
  c.beginPath();
  c.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// Líneas CRT horizontales sobre toda la escena
export function drawScanlines(c: CanvasRenderingContext2D, skin: Skin) {
  if (!skin.scanlines) return;
  c.fillStyle = skin.scanlines;
  for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
}
