import type { BlockColor } from "./constants";

export interface SpriteRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const SPRITESHEET_SRC = "/games/arkanoid/spritesheet-breakout.png";

export const SPRITES: {
  paddle: SpriteRect;
  ball: SpriteRect;
  blocks: Record<BlockColor, SpriteRect>;
} = {
  paddle: { sx: 32, sy: 112, sw: 162, sh: 14 },
  ball: { sx: 32, sy: 32, sw: 16, sh: 16 },
  blocks: {
    gray: { sx: 32, sy: 288, sw: 32, sh: 16 },
    red: { sx: 32, sy: 176, sw: 32, sh: 16 },
    yellow: { sx: 32, sy: 240, sw: 32, sh: 16 },
    cyan: { sx: 32, sy: 192, sw: 32, sh: 16 },
    magenta: { sx: 32, sy: 224, sw: 32, sh: 16 },
    hotpink: { sx: 32, sy: 256, sw: 32, sh: 16 },
    green: { sx: 32, sy: 208, sw: 32, sh: 16 },
  },
};

// 4 frames de rotura por color, en la misma fila del spritesheet (x = 256, 288, 320, 352)
const explosion = (sy: number): SpriteRect[] =>
  [256, 288, 320, 352].map((sx) => ({ sx, sy, sw: 32, sh: 16 }));

// El spritesheet no tiene frames grises: gray reutiliza los de red
export const EXPLOSION_FRAMES: Record<BlockColor, SpriteRect[]> = {
  red: explosion(176),
  cyan: explosion(192),
  green: explosion(208),
  magenta: explosion(224),
  yellow: explosion(240),
  hotpink: explosion(256),
  gray: explosion(176),
};

// Copia la imagen a un canvas fuera de pantalla, como el original
export function loadSpritesheet(): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const sheet = document.createElement("canvas");
      sheet.width = img.width;
      sheet.height = img.height;
      const sheetCtx = sheet.getContext("2d");
      if (!sheetCtx) {
        reject(new Error("Canvas 2D no disponible"));
        return;
      }
      sheetCtx.drawImage(img, 0, 0);
      resolve(sheet);
    };
    img.onerror = () => reject(new Error("No se pudo cargar el spritesheet"));
    img.src = SPRITESHEET_SRC;
  });
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLCanvasElement,
  rect: SpriteRect,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.drawImage(sheet, rect.sx, rect.sy, rect.sw, rect.sh, x, y, w, h);
}
