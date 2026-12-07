"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent,
} from "react";
import type { GameCallbacks, GameCanvasProps } from "@/lib/games/types";
import { SOUND_KEY } from "@/lib/games/arkanoid/audio";
import { H, W } from "@/lib/games/arkanoid/constants";
import { createArkanoidEngine, type ArkanoidEngine } from "@/lib/games/arkanoid/engine";
import { DEFAULT_SKIN, isSkinName, SKIN_KEY, type SkinName } from "@/lib/games/arkanoid/skins";

const SKIN_LABELS: Record<SkinName, string> = {
  clasico: "Clásico",
  retro: "Retro",
  neon: "Neón",
};

function readPrefs(): { skin: SkinName; muted: boolean } {
  let skin: SkinName = DEFAULT_SKIN;
  let muted = false;
  try {
    const savedSkin = localStorage.getItem(SKIN_KEY);
    if (isSkinName(savedSkin)) skin = savedSkin;
    muted = localStorage.getItem(SOUND_KEY) === "off";
  } catch {
    // almacenamiento no disponible: valores por defecto
  }
  return { skin, muted };
}

function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // almacenamiento no disponible
  }
}

export function ArkanoidCanvas({ ref, onStats, onGameOver, onPauseChange }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ArkanoidEngine | null>(null);
  const callbacksRef = useRef<GameCallbacks>({ onStats, onGameOver, onPauseChange });
  const [skin, setSkin] = useState<SkinName>(DEFAULT_SKIN);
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

    // Las preferencias se leen tras montar para no romper la hidratación
    const prefs = readPrefs();
    engine.setSkin(prefs.skin);
    engine.setMuted(prefs.muted);
    setSkin(prefs.skin);
    setMuted(prefs.muted);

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

  // blur() evita que el control enfocado capture las flechas, Espacio y Enter durante la partida
  const handleSkinChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    if (!isSkinName(next)) return;
    setSkin(next);
    engineRef.current?.setSkin(next);
    writePref(SKIN_KEY, next);
    e.target.blur();
  };

  const handleMuteToggle = (e: MouseEvent<HTMLButtonElement>) => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
    writePref(SOUND_KEY, next ? "off" : "on");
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
        {/* Selector en la franja libre sobre los bloques, a la izquierda del botón de silencio */}
        <select
          value={skin}
          onChange={handleSkinChange}
          aria-label="Skin"
          className="absolute top-[2cqw] left-[2cqw] z-[3] w-[28cqw] cursor-pointer rounded-[2px] border border-[rgba(0,245,255,0.45)] bg-[rgba(5,5,16,0.85)] px-[0.8cqw] py-[1.2cqw] font-[family-name:var(--pixel)] text-[length:max(7px,2.4cqw)] text-[var(--ink)] text-ellipsis focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--yellow)]"
        >
          {Object.entries(SKIN_LABELS).map(([name, label]) => (
            <option key={name} value={name}>
              {label}
            </option>
          ))}
        </select>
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
