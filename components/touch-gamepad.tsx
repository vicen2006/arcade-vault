"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import type { GameInput, TouchLayout } from "@/lib/games/types";

interface TouchGamepadProps {
  layout: TouchLayout;
  onPress(input: GameInput): void;
  onRelease(input: GameInput): void;
}

type Arrow = TouchLayout["dpad"][number];

// Flechas de la cruz con su nombre accesible; la posición la da el CSS (.tg-up, …)
const ARROWS: { dir: Arrow; label: string }[] = [
  { dir: "up", label: "Arriba" },
  { dir: "left", label: "Izquierda" },
  { dir: "right", label: "Derecha" },
  { dir: "down", label: "Abajo" },
];

const ARROW_ROTATION: Record<Arrow, number> = { up: 0, right: 90, down: 180, left: 270 };

export function TouchGamepad({ layout, onPress, onRelease }: TouchGamepadProps) {
  // Entradas pulsadas por pointerId: cada dedo se libera por separado (multitáctil)
  const held = useRef(new Map<number, GameInput>());
  const handlers = useRef({ onPress, onRelease });

  useEffect(() => {
    handlers.current = { onPress, onRelease };
  });

  // Al desmontar no puede quedar ninguna entrada pegada en el motor
  useEffect(() => {
    const map = held.current;
    return () => {
      for (const input of map.values()) handlers.current.onRelease(input);
      map.clear();
    };
  }, []);

  const down = (input: GameInput) => (e: PointerEvent<HTMLButtonElement>) => {
    // Sin foco ni clic sintético: el input del modal no pierde el teclado
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.pressed = "true";
    held.current.set(e.pointerId, input);
    handlers.current.onPress(input);
  };

  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const input = held.current.get(e.pointerId);
    if (!input) return;
    held.current.delete(e.pointerId);
    delete e.currentTarget.dataset.pressed;
    handlers.current.onRelease(input);
  };

  const pointerProps = (input: GameInput) => ({
    onPointerDown: down(input),
    onPointerUp: up,
    onPointerCancel: up,
    onPointerLeave: up,
    onLostPointerCapture: up,
    tabIndex: -1,
    type: "button" as const,
  });

  const solo = layout.buttons.length === 0;

  return (
    <div
      className={`touch-gamepad${solo ? " solo" : ""}`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="tg-dpad">
        {ARROWS.filter((a) => layout.dpad.includes(a.dir)).map((a) => (
          <button
            key={a.dir}
            className={`tg-arrow tg-${a.dir}`}
            aria-label={a.label}
            {...pointerProps(a.dir)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M8 3 L14 12 L2 12 Z"
                transform={`rotate(${ARROW_ROTATION[a.dir]} 8 8)`}
              />
            </svg>
          </button>
        ))}
        <span className="tg-hub" aria-hidden="true" />
      </div>

      {!solo && (
        <div className="tg-actions">
          {layout.buttons.map((b) => (
            <div key={b.input} className={`tg-action tg-${b.input}`}>
              <button className="tg-dome" aria-label={b.label} {...pointerProps(b.input)} />
              <span className="tg-label" aria-hidden="true">
                {b.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
