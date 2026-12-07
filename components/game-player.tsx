"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Game } from "@/lib/data";
import { GAME_REGISTRY } from "@/lib/games/registry";
import type { GameHandle, GameStats } from "@/lib/games/types";
import { MAX_INITIALS, saveScore } from "@/lib/scores";
import { useSession } from "@/lib/session";
import { TouchGamepad } from "@/components/touch-gamepad";

const MOCK_LIVES = 3;

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const entry = GAME_REGISTRY[game.id];
  const hasEngine = !!entry;
  const engineRef = useRef<GameHandle>(null);
  const [mockScore, setMockScore] = useState(0);
  const [stats, setStats] = useState<GameStats>(entry?.initialStats ?? { score: 0 });
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  // La sesión se lee tras el montaje, así que el nombre se deriva en vez de copiarse a un estado.
  const name = typedName ?? user?.name ?? "INVITADO";
  // Los juegos del registro usan los valores reales del motor; el resto sigue con el mock
  const score = hasEngine ? stats.score : mockScore;
  const lives = hasEngine ? stats.lives : MOCK_LIVES;
  const level = hasEngine ? stats.level : 1 + Math.floor(mockScore / 2500);
  const lines = hasEngine ? stats.lines : undefined;

  useEffect(() => {
    if (hasEngine || over || paused) return;
    const t = setInterval(() => setMockScore((s) => s + Math.floor(10 + Math.random() * 90)), 220);
    return () => clearInterval(t);
  }, [hasEngine, over, paused]);

  // Al girar el móvil el layout se recoloca: se pausa como con el botón PAUSA
  useEffect(() => {
    if (!hasEngine || over || paused) return;
    const media = window.matchMedia("(orientation: portrait)");
    const onChange = () => {
      engineRef.current?.pause();
      setPaused(true);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [hasEngine, over, paused]);

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    if (hasEngine) {
      if (next) engineRef.current?.pause();
      else engineRef.current?.resume();
    }
  };

  const endGame = () => {
    if (hasEngine) engineRef.current?.pause();
    setOver(true);
  };

  // Tecla P o pestaña oculta. Con el modal abierto la partida no se reanuda
  const handlePauseChange = (value: boolean) => {
    if (over) {
      engineRef.current?.pause();
      return;
    }
    setPaused(value);
  };

  const handleGameOver = () => {
    setPaused(false);
    setOver(true);
  };

  const initials = name.trim().toUpperCase();
  const initialsValid = initials.length >= 1 && initials.length <= MAX_INITIALS;

  const handleSave = async () => {
    if (!hasEngine) {
      setSaved(true);
      return;
    }
    if (!initialsValid || saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      await saveScore(game.id, initials, score);
      setSaved(true);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const restart = () => {
    setMockScore(0);
    if (hasEngine) {
      engineRef.current?.restart();
      setStats(entry.initialStats);
    }
    setPaused(false);
    setOver(false);
    setSaved(false);
    setSaveError(false);
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          {lives !== undefined && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">{lives > 0 ? "♥ ".repeat(lives).trim() : "—"}</div>
            </div>
          )}
          {level !== undefined && (
            <div className="hud-stat level">
              <div className="l">Nivel</div>
              <div className="v">{String(level).padStart(2, "0")}</div>
            </div>
          )}
          {lines !== undefined && (
            <div className="hud-stat">
              <div className="l">Líneas</div>
              <div className="v">{lines}</div>
            </div>
          )}
        </div>
        <div className="hud-actions">
          <button className="btn yellow" onClick={togglePause}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={endGame}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {hasEngine ? (
            <>
              <entry.Canvas
                ref={engineRef}
                onStats={setStats}
                onGameOver={handleGameOver}
                onPauseChange={handlePauseChange}
              />
            </>
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div className="crt-content" style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}>
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {hasEngine && (
        <TouchGamepad
          layout={entry.touch}
          onPress={(input) => engineRef.current?.press(input)}
          onRelease={(input) => engineRef.current?.release(input)}
        />
      )}

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) =>
                      setTypedName(e.target.value.toUpperCase().slice(0, MAX_INITIALS))
                    }
                    placeholder="TUS INICIALES"
                    disabled={saving}
                  />
                  <button
                    className="btn yellow"
                    onClick={handleSave}
                    disabled={saving || (hasEngine && !initialsValid)}
                  >
                    {saving ? "GUARDANDO…" : saveError ? "REINTENTAR" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveError && (
                  <div role="alert" className="save-error">
                    No se pudo guardar la puntuación. Revisa tu conexión e inténtalo de nuevo.
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/biblioteca" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
