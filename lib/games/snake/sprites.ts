import { CELL } from "./constants";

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
