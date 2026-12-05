import { CELL, H, W } from "./constants";
import type { Skin } from "./skins";

export interface SpriteRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const FRUITS_SRC = "/games/snake/fruits.png";

// Fila pixel-art de fruits.png (y = 136, alto 160). Se usan por índice: los nombres del
// atlas original no coinciden con los dibujos y la elección es aleatoria
const row = (sx: number, sw: number): SpriteRect => ({ sx, sy: 136, sw, sh: 160 });

export const FRUIT_RECTS: SpriteRect[] = [
  row(34, 110),
  row(186, 150),
  row(378, 110),
  row(540, 130),
  row(712, 130),
  row(894, 110),
  row(1066, 110),
  row(1228, 130),
  row(1400, 130),
  row(1582, 110),
  row(1734, 150),
  row(1906, 150),
  row(2068, 170),
  row(2250, 140),
  row(2432, 130),
  row(2604, 130),
  row(2786, 110),
  row(2948, 130),
  row(3110, 150),
  row(3302, 110),
  row(3454, 150),
  row(3637, 130),
];

export function loadFruits(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar fruits.png"));
    img.src = FRUITS_SRC;
  });
}

// Ajusta el sprite a la celda conservando su proporción, centrado
export function drawFruit(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  rectIndex: number,
  cellX: number,
  cellY: number,
) {
  const r = FRUIT_RECTS[rectIndex];
  const scale = Math.min(CELL / r.sw, CELL / r.sh);
  const dw = Math.round(r.sw * scale);
  const dh = Math.round(r.sh * scale);
  const dx = cellX * CELL + Math.floor((CELL - dw) / 2);
  const dy = cellY * CELL + Math.floor((CELL - dh) / 2);
  ctx.drawImage(sheet, r.sx, r.sy, r.sw, r.sh, dx, dy, dw, dh);
}

// Resolución de la fruta pixelada: el sprite se rebaja a 8x8 y se amplía a la celda sin suavizado
const PIXEL_RES = 8;
let pixelCanvas: HTMLCanvasElement | null = null;

function drawPixelFruit(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  rectIndex: number,
  cellX: number,
  cellY: number,
) {
  pixelCanvas ??= Object.assign(document.createElement("canvas"), {
    width: PIXEL_RES,
    height: PIXEL_RES,
  });
  const pc = pixelCanvas.getContext("2d");
  if (!pc) return drawFruit(ctx, sheet, rectIndex, cellX, cellY);
  const r = FRUIT_RECTS[rectIndex];
  const scale = Math.min(PIXEL_RES / r.sw, PIXEL_RES / r.sh);
  const dw = r.sw * scale;
  const dh = r.sh * scale;
  pc.clearRect(0, 0, PIXEL_RES, PIXEL_RES);
  pc.drawImage(sheet, r.sx, r.sy, r.sw, r.sh, (PIXEL_RES - dw) / 2, (PIXEL_RES - dh) / 2, dw, dh);
  const size = CELL - 8;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pixelCanvas, cellX * CELL + 4, cellY * CELL + 4, size, size);
  ctx.restore();
}

// Fruta según la skin: siempre el sprite aleatorio de fruits.png, con el tratamiento de la skin
export function drawSkinFruit(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  sheet: HTMLImageElement,
  rectIndex: number,
  cellX: number,
  cellY: number,
) {
  ctx.save();
  if (skin.fruitFilter) ctx.filter = skin.fruitFilter;
  if (skin.fruitStyle === "glow") {
    ctx.shadowColor = skin.fruitGlow ?? skin.head;
    ctx.shadowBlur = skin.glow;
  }
  if (skin.fruitStyle === "pixel") drawPixelFruit(ctx, sheet, rectIndex, cellX, cellY);
  else drawFruit(ctx, sheet, rectIndex, cellX, cellY);
  ctx.restore();
}

// Un segmento de la serpiente con el estilo de la skin
export function drawSegment(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  isHead: boolean,
  cellX: number,
  cellY: number,
) {
  const color = isHead ? skin.head : skin.body;
  const x = cellX * CELL;
  const y = cellY * CELL;
  if (skin.style === "glow") {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = skin.glow;
    ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
    ctx.restore();
    return;
  }
  if (skin.style === "pixel") {
    // Marco oscuro de 4 px y núcleo de color: bloque 8-bit sin antialias
    ctx.fillStyle = skin.shade ?? skin.bg;
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = color;
    ctx.fillRect(x + 4, y + 4, CELL - 8, CELL - 8);
    return;
  }
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
}

// Líneas CRT horizontales cada 3 px sobre toda la escena
export function drawScanlines(ctx: CanvasRenderingContext2D, skin: Skin) {
  if (!skin.scanlines) return;
  ctx.fillStyle = skin.scanlines;
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
}
