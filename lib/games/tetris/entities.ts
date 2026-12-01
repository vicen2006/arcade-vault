import { COLS, PIECES } from "./constants";
import { colorOf, type Skin } from "./skins";

export interface Piece {
  type: number;
  shape: number[][];
  x: number;
  y: number;
}

export function createPiece(type: number): Piece {
  const shape = PIECES[type]!.map((row) => [...row]);
  return {
    type,
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
}

export function rotateCW(shape: number[][]): number[][] {
  const rows = shape.length;
  const cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array<number>(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}

// Rectángulo redondeado (roundRect con fallback a arcTo)
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// x e y en celdas; `size` es el lado de la celda en px
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  x: number,
  y: number,
  colorIndex: number,
  size: number,
  alpha = 1,
) {
  if (!colorIndex) return;
  const color = colorOf(skin, colorIndex);
  const style = skin.style;
  const bx = x * size + 1;
  const by = y * size + 1;
  const bs = size - 2;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  if (style === "round") {
    roundRectPath(ctx, bx, by, bs, bs, bs * 0.3);
    ctx.fill();
  } else {
    if (style === "neon") {
      ctx.shadowColor = color;
      ctx.shadowBlur = size * 0.5;
    }
    ctx.fillRect(bx, by, bs, bs);
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    if (style === "pixel") {
      // damero de "píxeles" más claros / oscuros
      const p = Math.max(2, Math.round(size / 6));
      for (let i = 0; i * p < bs; i++) {
        for (let j = 0; j * p < bs; j++) {
          ctx.fillStyle = (i + j) % 2 ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.16)";
          ctx.fillRect(bx + i * p, by + j * p, Math.min(p, bs - i * p), Math.min(p, bs - j * p));
        }
      }
    } else {
      // highlight
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(bx, by, bs, 4);
    }
  }
  const edge = skin.edge ?? "transparent";
  if (edge !== "transparent") {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    if (style === "round") roundRectPath(ctx, x * size + 1.5, y * size + 1.5, size - 3, size - 3, (size - 2) * 0.3);
    else {
      ctx.beginPath();
      ctx.rect(x * size + 1.5, y * size + 1.5, size - 3, size - 3);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawPiece(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  piece: Piece,
  size: number,
  alpha = 1,
) {
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c]) drawBlock(ctx, skin, piece.x + c, piece.y + r, piece.shape[r][c], size, alpha);
}
