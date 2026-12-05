import { BG, BODY, GRID, HEAD } from "./constants";

export type SkinName = "clasico" | "retro" | "neon";

// flat: bloques planos (look original) · pixel: bloques 8-bit con marco oscuro · glow: bloques con brillo
export type DrawStyle = "flat" | "pixel" | "glow";

// Las tres usan la fruta aleatoria de fruits.png · sprite: tal cual · pixel: rebajada a 8x8 y
// ampliada sin suavizado · glow: con halo de brillo
export type FruitStyle = "sprite" | "pixel" | "glow";

export interface Skin {
  style: DrawStyle;
  fruitStyle: FruitStyle;
  bg: string;
  grid: string; // líneas de la cuadrícula
  head: string;
  body: string;
  shade?: string; // marco de los segmentos en estilo pixel
  fruitFilter?: string; // filtro CSS del canvas aplicado al sprite de la fruta
  fruitGlow?: string; // color del halo de la fruta en estilo glow
  glow: number; // shadowBlur de serpiente y fruta (0 = sin brillo)
  scanlines?: string; // líneas CRT sobre la escena
}

export const SKIN_KEY = "snake-skin";
export const DEFAULT_SKIN: SkinName = "clasico";
export const SKIN_NAMES: SkinName[] = ["clasico", "retro", "neon"];

export function isSkinName(value: unknown): value is SkinName {
  return typeof value === "string" && (SKIN_NAMES as string[]).includes(value);
}

export const SKINS: Record<SkinName, Skin> = {
  // Look original: los colores de constants.ts y las frutas de fruits.png
  clasico: {
    style: "flat",
    fruitStyle: "sprite",
    bg: BG,
    grid: GRID,
    head: HEAD,
    body: BODY,
    glow: 0,
  },
  // 8-bit/CRT: paleta ámbar apagada, bloques con marco, fruta pixelada y scanlines
  retro: {
    style: "pixel",
    fruitStyle: "pixel",
    bg: "#1b1712",
    grid: "#27211a",
    head: "#e8c872",
    body: "#a8873f",
    shade: "#5e4a22",
    fruitFilter: "sepia(0.45) saturate(0.85)",
    glow: 0,
    scanlines: "rgba(0, 0, 0, 0.3)",
  },
  // Fondo negro, colores saturados con brillo y cuadrícula tenue
  neon: {
    style: "glow",
    fruitStyle: "glow",
    bg: "#000000",
    grid: "#0d1824",
    head: "#eaff3a",
    body: "#00e5ff",
    fruitFilter: "saturate(1.8) brightness(1.15)",
    fruitGlow: "#ff2e88",
    glow: 14,
  },
};
