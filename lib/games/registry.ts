import type { ComponentType } from "react";
import { ArkanoidCanvas } from "@/components/games/arkanoid-canvas";
import { AsteroidsCanvas } from "@/components/games/asteroids-canvas";
import { RanariaCanvas } from "@/components/games/ranaria-canvas";
import { SnakeCanvas } from "@/components/games/snake-canvas";
import { TetrisCanvas } from "@/components/games/tetris-canvas";
import type { GameCanvasProps, GameStats, TouchLayout } from "@/lib/games/types";

// Juegos con motor real. Los ids que no estén aquí siguen con el reproductor mock
export const GAME_REGISTRY: Record<
  string,
  {
    Canvas: ComponentType<GameCanvasProps>;
    initialStats: GameStats;
    label: string;
    touch: TouchLayout;
  }
> = {
  rocas: {
    Canvas: AsteroidsCanvas,
    initialStats: { score: 0, lives: 3, level: 1 },
    label: "ROCAS",
    touch: {
      dpad: ["up", "left", "right"],
      buttons: [
        { input: "a", label: "DISPARO" },
        { input: "b", label: "NOVA" },
      ],
    },
  },
  tetris: {
    Canvas: TetrisCanvas,
    initialStats: { score: 0, level: 1, lines: 0 },
    label: "TETRIS",
    touch: {
      dpad: ["up", "down", "left", "right"],
      buttons: [
        { input: "a", label: "GIRAR" },
        { input: "b", label: "SOLTAR" },
        { input: "c", label: "GUARDAR" },
      ],
    },
  },
  arkanoid: {
    Canvas: ArkanoidCanvas,
    initialStats: { score: 0, lives: 3, level: 1 },
    label: "ARKANOID",
    touch: {
      dpad: ["left", "right"],
      buttons: [{ input: "a", label: "LANZAR" }],
    },
  },
  snake: {
    Canvas: SnakeCanvas,
    initialStats: { score: 0, level: 1 },
    label: "SNAKE",
    touch: {
      dpad: ["up", "down", "left", "right"],
      buttons: [],
    },
  },
  ranaria: {
    Canvas: RanariaCanvas,
    initialStats: { score: 0, lives: 3, level: 1 },
    label: "RANARIA",
    touch: { dpad: ["up", "down", "left", "right"], buttons: [] },
  },
};
