"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ChangeEvent } from "react";
import type { GameCallbacks, GameCanvasProps } from "@/lib/games/types";
import { H, W } from "@/lib/games/ranaria/constants";
import { createRanariaEngine, type RanariaEngine } from "@/lib/games/ranaria/engine";
import { DEFAULT_SKIN, isSkinName, SKIN_KEY, type SkinName } from "@/lib/games/ranaria/skins";

const SKIN_LABELS: Record<SkinName, string> = {
  clasico: "Clásico",
  retro: "Retro",
  neon: "Neón",
};

function readPrefs(): { skin: SkinName } {
  let skin: SkinName = DEFAULT_SKIN;
  try {
    const saved = localStorage.getItem(SKIN_KEY);
    if (isSkinName(saved)) skin = saved;
  } catch {
    // almacenamiento no disponible: skin por defecto
  }
  return { skin };
}

function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // almacenamiento no disponible
  }
}

export function RanariaCanvas({ ref, onStats, onGameOver, onPauseChange }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<RanariaEngine | null>(null);
  const callbacksRef = useRef<GameCallbacks>({ onStats, onGameOver, onPauseChange });
  const [skin, setSkin] = useState<SkinName>(DEFAULT_SKIN);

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

    // La preferencia se lee tras montar para no romper la hidratación
    const prefs = readPrefs();
    engine.setSkin(prefs.skin);
    setSkin(prefs.skin);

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

  // blur() evita que el select enfocado capture las flechas durante la partida
  const handleSkinChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    if (!isSkinName(next)) return;
    setSkin(next);
    engineRef.current?.setSkin(next);
    writePref(SKIN_KEY, next);
    e.target.blur();
  };

  return (
    <div className="ranaria-wrap">
      <canvas
        ref={canvasRef}
        className="ranaria-canvas"
        width={W}
        height={H}
        aria-label="Juego RANARIA"
      />
      {/* Abajo a la derecha (franja de inicio): arriba taparía la quinta boca de las metas.
          En táctil mide ≥32px (regla compartida) y se come el carril 10, por donde entran
          los coches: se pega a la esquina y se vuelve translúcido para que se vean detrás. */}
      <select
        value={skin}
        onChange={handleSkinChange}
        aria-label="Skin"
        className="absolute right-[1.5%] bottom-[2.6%] z-[3] w-[16%] cursor-pointer rounded-[2px] border border-[rgba(0,245,255,0.45)] bg-[rgba(5,5,16,0.85)] px-[0.6%] py-[0.8%] font-[family-name:var(--pixel)] text-[clamp(7px,1.1vw,12px)] text-[var(--ink)] text-ellipsis opacity-70 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--yellow)] pointer-coarse:right-0 pointer-coarse:bottom-0 pointer-coarse:bg-[rgba(5,5,16,0.4)] pointer-coarse:opacity-60"
      >
        {Object.entries(SKIN_LABELS).map(([name, label]) => (
          <option key={name} value={name}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
