import { COLORS } from "./constants";

export type SkinName = "retro" | "neon" | "pastel" | "pixel";
export type BlockStyle = "flat" | "neon" | "round" | "pixel";

export interface Skin {
  style: BlockStyle;
  colors: (string | null)[];
  grid?: string;
  edge?: string;
  bg: string;
}

export const SKIN_KEY = "tetris-skin";
export const SOUND_KEY = "tetris-sound";
export const SKIN_NAMES: SkinName[] = ["retro", "neon", "pastel", "pixel"];

export function isSkinName(value: unknown): value is SkinName {
  return typeof value === "string" && (SKIN_NAMES as string[]).includes(value);
}

// Mezcla dos colores #rrggbb; t = 0 deja `hex`, t = 1 deja `to`
export function mixHex(hex: string, to: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const m = parseInt(to.slice(1), 16);
  const ch = (sh: number) =>
    Math.round(((n >> sh) & 255) * (1 - t) + ((m >> sh) & 255) * t);
  return "#" + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("");
}

const BG = "#1a1a25";

export const SKINS: Record<SkinName, Skin> = {
  retro: { style: "flat", colors: COLORS, bg: BG },
  neon: {
    style: "neon",
    grid: "#1c1c30",
    edge: "transparent",
    bg: "#000",
    colors: [null, "#00f0ff", "#ffee00", "#d500f9", "#39ff14", "#ff1744", "#2979ff", "#ff9100"],
  },
  pastel: {
    style: "round",
    colors: COLORS.map((c) => (c ? mixHex(c, "#ffffff", 0.4) : c)),
    bg: BG,
  },
  pixel: { style: "pixel", colors: COLORS, bg: BG },
};

export function colorOf(skin: Skin, i: number): string {
  return skin.colors[i] || COLORS[i] || "#ffffff";
}
