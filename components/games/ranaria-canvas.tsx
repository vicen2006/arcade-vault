"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import type { GameCallbacks, GameCanvasProps } from "@/lib/games/types";
import { H, W } from "@/lib/games/ranaria/constants";
import { createRanariaEngine, type RanariaEngine } from "@/lib/games/ranaria/engine";

export function RanariaCanvas({ ref, onStats, onGameOver, onPauseChange }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<RanariaEngine | null>(null);
  const callbacksRef = useRef<GameCallbacks>({ onStats, onGameOver, onPauseChange });

  // El motor se crea una sola vez; siempre llama a los callbacks más recientes
  useEffect(() => {
    callbacksRef.current = { onStats, onGameOver, onPauseChange };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = createRanariaEngine(canvas, {
      onStats: (stats) => callbacksRef.current.onStats(stats),
      onGameOver: (score) => callbacksRef.current.onGameOver(score),
      onPauseChange: (paused) => callbacksRef.current.onPauseChange(paused),
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    pause: () => engineRef.current?.pause(),
    resume: () => engineRef.current?.resume(),
    restart: () => engineRef.current?.restart(),
    press: (input) => engineRef.current?.press(input),
    release: (input) => engineRef.current?.release(input),
  }));

  return (
    <div className="ranaria-wrap">
      <canvas
        ref={canvasRef}
        className="ranaria-canvas"
        width={W}
        height={H}
        aria-label="Juego RANARIA"
      />
    </div>
  );
}
