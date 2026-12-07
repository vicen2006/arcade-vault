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
import { H, W } from "@/lib/games/tetris/constants";
import { createTetrisEngine, type TetrisEngine } from "@/lib/games/tetris/engine";
import { isSkinName, SKIN_KEY, SOUND_KEY, type SkinName } from "@/lib/games/tetris/skins";

const SKIN_LABELS: Record<SkinName, string> = {
  retro: "Retro",
  neon: "Neón",
  pastel: "Pastel",
  pixel: "Pixel art",
};

function readPrefs(): { skin: SkinName; muted: boolean } {
  let skin: SkinName = "retro";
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

export function TetrisCanvas({ ref, onStats, onGameOver, onPauseChange }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<TetrisEngine | null>(null);
  const callbacksRef = useRef<GameCallbacks>({ onStats, onGameOver, onPauseChange });
  const [skin, setSkin] = useState<SkinName>("retro");
  const [muted, setMuted] = useState(false);

  // El motor se crea una sola vez; siempre llama a los callbacks más recientes
  useEffect(() => {
    callbacksRef.current = { onStats, onGameOver, onPauseChange };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = createTetrisEngine(canvas, {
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

  // blur() evita que el control enfocado capture Espacio y Enter durante la partida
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
    <div className="tetris-wrap">
      <div className="tetris-stage">
        <canvas
          ref={canvasRef}
          className="tetris-canvas"
          width={W}
          height={H}
          aria-label="Juego TETRIS"
        />
        <div className="tetris-controls">
          <select
            className="tetris-skin"
            value={skin}
            onChange={handleSkinChange}
            aria-label="Skin"
          >
            {Object.entries(SKIN_LABELS).map(([name, label]) => (
              <option key={name} value={name}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="tetris-mute"
            onClick={handleMuteToggle}
            aria-pressed={muted}
            aria-label={muted ? "Activar sonido" : "Silenciar sonido"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
      </div>
    </div>
  );
}
