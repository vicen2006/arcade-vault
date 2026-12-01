import type { Ref } from "react";

// Stats que el HUD de GamePlayer muestra; cada juego define solo las que tiene
export interface GameStats {
  score: number;
  lives?: number;
  level?: number;
  lines?: number;
}

export interface GameCallbacks {
  onStats(stats: GameStats): void;
  onGameOver(finalScore: number): void;
  onPauseChange(paused: boolean): void;
}

// Controles que el padre puede usar sobre el motor
export interface GameHandle {
  pause(): void;
  resume(): void;
  restart(): void;
}

export interface GameCanvasProps extends GameCallbacks {
  ref?: Ref<GameHandle>;
}
