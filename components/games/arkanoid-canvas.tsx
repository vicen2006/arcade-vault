"use client";

import { useEffect, useImperativeHandle, useRef, useState, type MouseEvent } from "react";
import type { GameCallbacks, GameCanvasProps } from "@/lib/games/types";
import { SOUND_KEY } from "@/lib/games/arkanoid/audio";
import { H, W } from "@/lib/games/arkanoid/constants";
import { createArkanoidEngine, type ArkanoidEngine } from "@/lib/games/arkanoid/engine";

function readMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === "off";
  } catch {
    // almacenamiento no disponible: sonido activo
    return false;
  }
}

function writeMuted(muted: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, muted ? "off" : "on");
  } catch {
    // almacenamiento no disponible
  }
}

export function ArkanoidCanvas({ ref, onStats, onGameOver, onPauseChange }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ArkanoidEngine | null>(null);
  const callbacksRef = useRef<GameCallbacks>({ onStats, onGameOver, onPauseChange });
  const [muted, setMuted] = useState(false);

  // El motor se crea una sola vez; siempre llama a los callbacks más recientes
  useEffect(() => {
    callbacksRef.current = { onStats, onGameOver, onPauseChange };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = createArkanoidEngine(canvas, {
      onStats: (stats) => callbacksRef.current.onStats(stats),
      onGameOver: (score) => callbacksRef.current.onGameOver(score),
      onPauseChange: (paused) => callbacksRef.current.onPauseChange(paused),
    });
    engineRef.current = engine;

    // La preferencia se lee tras montar para no romper la hidratación
    const savedMuted = readMuted();
    engine.setMuted(savedMuted);
    setMuted(savedMuted);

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
  }));

  // blur() evita que el botón enfocado capture Espacio y Enter durante la partida
  const handleMuteToggle = (e: MouseEvent<HTMLButtonElement>) => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
    writeMuted(next);
    e.currentTarget.blur();
  };

  return (
    <div className="arkanoid-wrap">
      <div className="arkanoid-stage">
        <canvas
          ref={canvasRef}
          className="arkanoid-canvas"
          width={W}
          height={H}
          aria-label="Juego ARKANOID"
        />
        <button
          type="button"
          className="arkanoid-mute"
          onClick={handleMuteToggle}
          aria-pressed={muted}
          aria-label={muted ? "Activar sonido" : "Silenciar sonido"}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>
    </div>
  );
}
