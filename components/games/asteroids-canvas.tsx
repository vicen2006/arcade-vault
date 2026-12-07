"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
} from "react";
import type { GameHandle } from "@/lib/games/types";
import { H, W } from "@/lib/games/asteroids/constants";
import {
  createAsteroidsEngine,
  type AsteroidsCallbacks,
  type AsteroidsEngine,
} from "@/lib/games/asteroids/engine";
import {
  DEFAULT_SKIN,
  isSkinName,
  SKIN_KEY,
  type SkinName,
} from "@/lib/games/asteroids/skins";

// Controles que el padre puede usar sobre el motor (mismo contrato que el registro)
export type AsteroidsHandle = GameHandle;

interface AsteroidsCanvasProps extends AsteroidsCallbacks {
  ref?: Ref<AsteroidsHandle>;
}

const SKIN_LABELS: Record<SkinName, string> = {
  clasico: "Clásico",
  retro: "Retro",
  neon: "Neón",
};

function readSkin(): SkinName {
  try {
    const saved = localStorage.getItem(SKIN_KEY);
    if (isSkinName(saved)) return saved;
  } catch {
    // almacenamiento no disponible: skin por defecto
  }
  return DEFAULT_SKIN;
}

function writeSkin(name: SkinName) {
  try {
    localStorage.setItem(SKIN_KEY, name);
  } catch {
    // almacenamiento no disponible
  }
}

export function AsteroidsCanvas({
  ref,
  onStats,
  onGameOver,
  onPauseChange,
}: AsteroidsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine | null>(null);
  const callbacksRef = useRef<AsteroidsCallbacks>({
    onStats,
    onGameOver,
    onPauseChange,
  });
  const [skin, setSkin] = useState<SkinName>(DEFAULT_SKIN);

  // El motor se crea una sola vez; siempre llama a los callbacks más recientes
  useEffect(() => {
    callbacksRef.current = { onStats, onGameOver, onPauseChange };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = createAsteroidsEngine(canvas, {
      onStats: (stats) => callbacksRef.current.onStats(stats),
      onGameOver: (score) => callbacksRef.current.onGameOver(score),
      onPauseChange: (paused) => callbacksRef.current.onPauseChange(paused),
    });
    engineRef.current = engine;

    // La preferencia se lee tras montar para no romper la hidratación
    const saved = readSkin();
    engine.setSkin(saved);
    setSkin(saved);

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

  // blur() evita que el select enfocado capture las flechas y Espacio durante la partida
  const handleSkinChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    if (!isSkinName(next)) return;
    setSkin(next);
    engineRef.current?.setSkin(next);
    writeSkin(next);
    e.target.blur();
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        className="asteroids-canvas"
        width={W}
        height={H}
        aria-label="Juego ROCAS"
      />
      <select
        value={skin}
        onChange={handleSkinChange}
        aria-label="Skin"
        className="absolute right-[1.5%] bottom-[2%] z-[3] w-[18%] cursor-pointer rounded-[2px] border border-[rgba(0,245,255,0.45)] bg-[rgba(5,5,16,0.85)] px-[0.6%] py-[0.8%] font-[family-name:var(--pixel)] text-[clamp(7px,1.1vw,12px)] text-[var(--ink)] text-ellipsis focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--yellow)]"
      >
        {Object.entries(SKIN_LABELS).map(([name, label]) => (
          <option key={name} value={name}>
            {label}
          </option>
        ))}
      </select>
    </>
  );
}
