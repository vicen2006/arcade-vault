import type { ComponentType } from "react";
import { ArkanoidCanvas } from "@/components/games/arkanoid-canvas";
import { AsteroidsCanvas } from "@/components/games/asteroids-canvas";
import { SnakeCanvas } from "@/components/games/snake-canvas";
import { TetrisCanvas } from "@/components/games/tetris-canvas";
import type { GameCanvasProps, GameStats } from "@/lib/games/types";

// Juegos con motor real. Los ids que no estén aquí siguen con el reproductor mock
export const GAME_REGISTRY: Record<
  string,
  {
    Canvas: ComponentType<GameCanvasProps>;
    initialStats: GameStats;
    label: string;
  }
> = {
  rocas: {
    Canvas: AsteroidsCanvas,
    initialStats: { score: 0, lives: 3, level: 1 },
    label: "ROCAS",
  },
  tetris: {
    Canvas: TetrisCanvas,
    initialStats: { score: 0, level: 1, lines: 0 },
    label: "TETRIS",
  },
  arkanoid: {
    Canvas: ArkanoidCanvas,
    initialStats: { score: 0, lives: 3, level: 1 },
    label: "ARKANOID",
  },
  snake: {
    Canvas: SnakeCanvas,
    initialStats: { score: 0, level: 1 },
    label: "SNAKE",
  },
};
