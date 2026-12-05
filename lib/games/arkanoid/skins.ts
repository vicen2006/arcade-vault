import { BG, type BlockColor } from "./constants";

export type SkinName = "clasico" | "retro" | "neon";

// sprite: spritesheet original · pixel: bloques planos 8-bit · glow: contornos con brillo
export type DrawStyle = "sprite" | "pixel" | "glow";

export interface Skin {
  style: DrawStyle;
  bg: string;
  grid?: string; // cuadrícula tenue de fondo alineada con los bloques
  scanlines?: string; // líneas CRT sobre la escena
  glow: number; // shadowBlur de las piezas (0 = sin brillo)
  edge: string; // borde/separación de los bloques ("transparent" = sin borde)
  bevelLight: string; // color hacia el que se aclara el bisel superior (#rrggbb, estilo "pixel")
  bevelShade: string; // color hacia el que se oscurece el bisel inferior (#rrggbb, estilo "pixel")
  paddle: string;
  ball: string;
  // Colores de bloque para los estilos dibujados; en "sprite" solo sirven de respaldo
  blocks: Record<BlockColor, string>;
  overlay: string; // velo de "NIVEL COMPLETADO"
  text: string; // texto del canvas
}

export const SKIN_KEY = "arkanoid-skin";
export const DEFAULT_SKIN: SkinName = "clasico";
export const SKIN_NAMES: SkinName[] = ["clasico", "retro", "neon"];

export function isSkinName(value: unknown): value is SkinName {
  return typeof value === "string" && (SKIN_NAMES as string[]).includes(value);
}

// Mezcla dos colores #rrggbb; t = 0 deja `hex`, t = 1 deja `to`
export function mixHex(hex: string, to: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const m = parseInt(to.slice(1), 16);
  const ch = (sh: number) => Math.round(((n >> sh) & 255) * (1 - t) + ((m >> sh) & 255) * t);
  return "#" + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("");
}

export const SKINS: Record<SkinName, Skin> = {
  // Look original: spritesheet sobre el fondo de constants.ts
  clasico: {
    style: "sprite",
    bg: BG,
    glow: 0,
    edge: "transparent",
    bevelLight: "#ffffff",
    bevelShade: "#000000",
    paddle: "#c0c0d0",
    ball: "#ffffff",
    blocks: {
      gray: "#9e9e9e",
      red: "#e53935",
      yellow: "#fdd835",
      cyan: "#00bcd4",
      magenta: "#ab47bc",
      hotpink: "#ec407a",
      green: "#43a047",
    },
    overlay: "rgba(0, 0, 0, 0.7)",
    text: "#fff",
  },
  // 8-bit/CRT: paleta corta y apagada, bloques planos con bisel y scanlines
  retro: {
    style: "pixel",
    bg: "#1b1a14",
    scanlines: "rgba(0, 0, 0, 0.25)",
    glow: 0,
    edge: "#0e0d09",
    bevelLight: "#fff4d0",
    bevelShade: "#0e0d09",
    paddle: "#d8cfa8",
    ball: "#f0e6c0",
    blocks: {
      gray: "#7a7668",
      red: "#b4523c",
      yellow: "#c9a54a",
      cyan: "#5f8f94",
      magenta: "#8a5a8c",
      hotpink: "#b86a78",
      green: "#6f8f4e",
    },
    overlay: "rgba(14, 13, 9, 0.78)",
    text: "#e8dcb0",
  },
  // Neón: fondo negro, colores saturados con brillo, bordes transparentes y cuadrícula tenue
  neon: {
    style: "glow",
    bg: "#000",
    grid: "#0d0d24",
    glow: 12,
    edge: "transparent",
    bevelLight: "#ffffff",
    bevelShade: "#000000",
    paddle: "#00f0ff",
    ball: "#fffb3a",
    blocks: {
      gray: "#b0b8ff",
      red: "#ff1744",
      yellow: "#ffee00",
      cyan: "#00f0ff",
      magenta: "#d500f9",
      hotpink: "#ff2fa0",
      green: "#39ff14",
    },
    overlay: "rgba(0, 0, 0, 0.75)",
    text: "#00f0ff",
  },
};
