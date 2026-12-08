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

// Entradas abstractas del gamepad táctil; cada motor las traduce a sus acciones
export type GameInput = "up" | "down" | "left" | "right" | "a" | "b" | "c";

// Controles que el padre puede usar sobre el motor
export interface GameHandle {
  pause(): void;
  resume(): void;
  restart(): void;
  press(input: GameInput): void;
  release(input: GameInput): void;
}

export interface TouchButton {
  input: "a" | "b" | "c";
  label: string; // texto del botón, p. ej. "GIRAR"
}

// Botones del gamepad táctil que muestra cada juego
export interface TouchLayout {
  dpad: ("up" | "down" | "left" | "right")[]; // flechas visibles
  buttons: TouchButton[];
}

export interface GameCanvasProps extends GameCallbacks {
  ref?: Ref<GameHandle>;
}
