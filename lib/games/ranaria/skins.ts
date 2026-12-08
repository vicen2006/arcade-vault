import { COLORS } from "./constants";

export type SkinName = "clasico" | "retro" | "neon";

// flat: formas originales · pixel: rana y tortugas en bloques cuadrados 8-bit · glow: formas con brillo
export type DrawStyle = "flat" | "pixel" | "glow";

// Mismas claves que COLORS: cada skin da un color a cada parte del tablero
export type Palette = Record<keyof typeof COLORS, string>;

export interface Skin {
  style: DrawStyle;
  colors: Palette;
  glow: number; // shadowBlur de vehículos, troncos, tortugas, rana y bocas (0 = sin brillo)
  grid?: string; // cuadrícula tenue sobre el tablero
  scanlines?: string; // líneas CRT sobre la escena
}

export const SKIN_KEY = "ranaria-skin";
export const DEFAULT_SKIN: SkinName = "clasico";
export const SKIN_NAMES: SkinName[] = ["clasico", "retro", "neon"];

export function isSkinName(value: unknown): value is SkinName {
  return typeof value === "string" && (SKIN_NAMES as string[]).includes(value);
}

export const SKINS: Record<SkinName, Skin> = {
  // Look original: los colores de constants.ts sin cambios
  clasico: {
    style: "flat",
    colors: COLORS,
    glow: 0,
  },
  // 8-bit/CRT: paleta reducida y apagada (tierra, oliva y pizarra), bloques cuadrados y scanlines
  retro: {
    style: "pixel",
    colors: {
      goalWall: "#2a2620",
      goalBay: "#1d2a2a",
      goalEdge: "#8fa39a",
      river: "#1f3340",
      riverLine: "#2e4858",
      median: "#3a3529",
      road: "#1c1b19",
      roadLine: "#6b665a",
      start: "#3a3529",
      safeEdge: "#7a6f58",
      car: "#b5563e",
      carLight: "#e0c87a",
      truck: "#c08a3e",
      truckCab: "#d9b870",
      log: "#6e4f33",
      logEdge: "#9a7550",
      turtle: "#55703f",
      turtleShell: "#7e9a5a",
      turtleDiving: "rgba(126, 154, 90, 0.35)",
      frog: "#b8d47a",
      frogEye: "#e8e0c8",
      frogPupil: "#1c1b19",
      frogHome: "#b8d47a",
      timeOk: "#b8d47a",
      timeWarn: "#e0c87a",
      timeLow: "#b5563e",
      timeTrack: "#2a2620",
    },
    glow: 0,
    scanlines: "rgba(0, 0, 0, 0.28)",
  },
  // Fondo negro, colores saturados con brillo y cuadrícula tenue
  neon: {
    style: "glow",
    colors: {
      goalWall: "#000000",
      goalBay: "#00080d",
      goalEdge: "#00f0ff",
      river: "#00030c",
      riverLine: "#00407a",
      median: "#000000",
      road: "#000000",
      roadLine: "#3a3a66",
      start: "#000000",
      safeEdge: "#c400ff",
      car: "#ff2e88",
      carLight: "#fff36b",
      truck: "#ff8a00",
      truckCab: "#ffe14d",
      log: "#ff7a1a",
      logEdge: "#ffd04a",
      turtle: "#00b3ff",
      turtleShell: "#9be8ff",
      turtleDiving: "rgba(0, 179, 255, 0.35)",
      frog: "#39ff14",
      frogEye: "#ffffff",
      frogPupil: "#000000",
      frogHome: "#39ff14",
      timeOk: "#39ff14",
      timeWarn: "#fff36b",
      timeLow: "#ff2e88",
      timeTrack: "#0b1020",
    },
    glow: 12,
    grid: "rgba(80, 120, 255, 0.08)",
  },
};
