import { POWERUP_STYLE, type PowerUpType } from "./constants";

export type SkinName = "clasico" | "retro" | "neon";

// vector: líneas finas (look original) · pixel: bloques planos 8-bit · glow: trazos con brillo
export type DrawStyle = "vector" | "pixel" | "glow";

export interface Skin {
  style: DrawStyle;
  bg: string;
  grid?: string; // cuadrícula tenue de fondo
  scanlines?: string; // líneas CRT sobre la escena
  glow: number; // shadowBlur de los trazos (0 = sin brillo)
  lineWidth: number;
  ship: string;
  flame: string; // llama normal del propulsor
  asteroid: string; // contorno
  asteroidFill: string; // relleno ("transparent" = solo contorno)
  bullet: string;
  particle: string; // la transparencia la pone la vida de la partícula
  powerUps: Record<PowerUpType, string>; // ítems, escudo, llama hiper, HUD y destello Nova
}

export const SKIN_KEY = "rocas-skin";
export const DEFAULT_SKIN: SkinName = "clasico";
export const SKIN_NAMES: SkinName[] = ["clasico", "retro", "neon"];

export function isSkinName(value: unknown): value is SkinName {
  return typeof value === "string" && (SKIN_NAMES as string[]).includes(value);
}

export const SKINS: Record<SkinName, Skin> = {
  // Look original: vector blanco sobre negro y los colores de constants.ts
  clasico: {
    style: "vector",
    bg: "#000",
    glow: 0,
    lineWidth: 1.5,
    ship: "#fff",
    flame: "rgba(255, 130, 0, 0.85)",
    asteroid: "#fff",
    asteroidFill: "transparent",
    bullet: "#fff",
    particle: "#fff",
    powerUps: {
      triple: POWERUP_STYLE.triple.color,
      shield: POWERUP_STYLE.shield.color,
      slow: POWERUP_STYLE.slow.color,
      hyper: POWERUP_STYLE.hyper.color,
      nova: POWERUP_STYLE.nova.color,
    },
  },
  // 8-bit/CRT: paleta corta y apagada, bloques planos y scanlines
  retro: {
    style: "pixel",
    bg: "#16150f",
    scanlines: "rgba(0, 0, 0, 0.28)",
    glow: 0,
    lineWidth: 3,
    ship: "#e4dcb4",
    flame: "#c8743a",
    asteroid: "#a8987a",
    asteroidFill: "#3b3528",
    bullet: "#f2e4a6",
    particle: "#cbbb92",
    powerUps: {
      triple: "#6f94a8",
      shield: "#7fa364",
      slow: "#cfa64c",
      hyper: "#c46f4a",
      nova: "#a66c94",
    },
  },
  // Neón: fondo negro, colores saturados con brillo y cuadrícula tenue
  neon: {
    style: "glow",
    bg: "#000",
    grid: "#0e0e26",
    glow: 14,
    lineWidth: 2,
    ship: "#00f0ff",
    flame: "#ff9100",
    asteroid: "#ff2bd6",
    asteroidFill: "transparent",
    bullet: "#f4ffff",
    particle: "#ff7af0",
    powerUps: {
      triple: "#2979ff",
      shield: "#39ff14",
      slow: "#ffee00",
      hyper: "#ff6d00",
      nova: "#d500f9",
    },
  },
};

// Aplica (o quita) el brillo de la skin para el siguiente trazo
export function applyGlow(
  ctx: CanvasRenderingContext2D,
  skin: Skin,
  color: string,
  scale = 1,
) {
  ctx.shadowBlur = skin.glow * scale;
  ctx.shadowColor = skin.glow > 0 ? color : "transparent";
}
