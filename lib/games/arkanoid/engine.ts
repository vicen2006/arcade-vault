import {
  BLOCK_H,
  BLOCK_W,
  EXPLOSION_MS,
  H,
  LAUNCH_SPREAD_DEG,
  MAX_DT,
  MAX_LEVEL,
  MAX_SCORE,
  START_LIVES,
  W,
} from "./constants";
import type { GameInput } from "../types";
import { createAudio } from "./audio";
import {
  bouncePaddle,
  buildLevel,
  clampPaddle,
  collideBlocks,
  createBall,
  createPaddle,
  stickBall,
  type Ball,
  type Block,
  type Paddle,
} from "./entities";
import { drawSprite, EXPLOSION_FRAMES, loadSpritesheet, SPRITES } from "./sprites";
import { drawBackground, drawBall, drawBlock, drawPaddle, drawScanlines } from "./draw";
import { DEFAULT_SKIN, SKINS, type Skin, type SkinName } from "./skins";

export interface ArkanoidStats {
  score: number;
  lives: number;
  level: number;
}

export interface ArkanoidCallbacks {
  onStats(stats: ArkanoidStats): void; // al cambiar score, vidas o nivel
  onGameOver(finalScore: number): void; // al perder la última vida o despejar el nivel 5
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface ArkanoidEngine {
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  destroy(): void;
  setMuted(muted: boolean): void;
  setSkin(name: SkinName): void; // redibuja también en pausa o tras el game over
  press(input: GameInput): void; // gamepad táctil
  release(input: GameInput): void;
}

type Mode = "ready" | "playing" | "levelcomplete" | "ended";

// Teclas con las que el navegador haría scroll o activaría un botón enfocado.
// ArrowUp y ArrowDown no se usan en el juego, pero no deben desplazar la página
const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"];

// Teclas que el usuario escribe en un campo de formulario no son del juego
const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable);

export function createArkanoidEngine(
  canvas: HTMLCanvasElement,
  callbacks: ArkanoidCallbacks,
): ArkanoidEngine {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");
  ctx.imageSmoothingEnabled = false;

  // ── Estado ──────────────────────────────────────────────────────────────────
  let mode: Mode = "ready";
  let level = 1;
  let score = 0;
  let lives = START_LIVES;
  let blocks: Block[] = [];
  let paddle: Paddle = createPaddle(1);
  let ball: Ball = createBall(1);
  let sheet: HTMLCanvasElement | null = null;
  let skin: Skin = SKINS[DEFAULT_SKIN];
  const audio = createAudio();
  const keys: Record<string, boolean> = {};

  let paused = false;
  let destroyed = false;
  let started = false;
  let gameOverSent = false;
  let lastTime: number | null = null;
  let frameId = 0;
  let lastStats: ArkanoidStats | null = null;

  // ── Lógica ──────────────────────────────────────────────────────────────────
  function emitStats(force = false) {
    if (
      !force &&
      lastStats &&
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === level
    ) {
      return;
    }
    lastStats = { score, lives, level };
    callbacks.onStats(lastStats);
  }

  function addScore(points: number) {
    score = Math.min(MAX_SCORE, score + points);
  }

  function endGame() {
    mode = "ended";
    if (gameOverSent) return;
    gameOverSent = true;
    callbacks.onGameOver(score);
  }

  function loadLevel(n: number) {
    level = n;
    ball = createBall(n);
    paddle = createPaddle(n);
    blocks = buildLevel(n);
    stickBall(ball, paddle);
  }

  function resetGame() {
    score = 0;
    lives = START_LIVES;
    mode = "ready";
    gameOverSent = false;
    for (const code of Object.keys(keys)) keys[code] = false;
    loadLevel(1);
  }

  function nextLevel() {
    loadLevel(level + 1);
    mode = "ready";
    emitStats();
  }

  function launchBall() {
    if (mode !== "ready") return;
    const angle = ((Math.random() * 2 - 1) * LAUNCH_SPREAD_DEG * Math.PI) / 180;
    ball.vx = ball.speed * Math.sin(angle);
    ball.vy = -ball.speed * Math.cos(angle);
    mode = "playing";
  }

  // Espacio y clic: continuar si el nivel está completo; si no, lanzar la bola
  function advance() {
    if (mode === "levelcomplete") nextLevel();
    else launchBall();
  }

  function setPaused(value: boolean, notify: boolean) {
    if (destroyed || paused === value) return;
    // Un dedo levantado durante la pausa no debe dejar la paleta moviéndose
    if (value) releaseTouch();
    paused = value;
    // Al reanudar no debe haber salto de dt
    lastTime = null;
    if (notify) callbacks.onPauseChange(paused);
  }

  function update(dt: number) {
    for (const block of blocks) if (block.exploding) block.explodeAge += dt;
    blocks = blocks.filter((b) => !b.exploding || b.explodeAge * 1000 < EXPLOSION_MS);

    if (mode === "playing" && blocks.length === 0) {
      if (level < MAX_LEVEL) mode = "levelcomplete";
      else endGame();
    }
    if (mode === "ended" || mode === "levelcomplete") return;

    let dir = 0;
    if (keys.ArrowLeft || keys.KeyA || keys.TouchLeft) dir -= 1;
    if (keys.ArrowRight || keys.KeyD || keys.TouchRight) dir += 1;
    paddle.x += dir * paddle.speed * dt;
    clampPaddle(paddle);

    if (mode === "ready") {
      stickBall(ball, paddle);
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
      audio.play("bounce");
    } else if (ball.x + ball.r > W) {
      ball.x = W - ball.r;
      ball.vx = -Math.abs(ball.vx);
      audio.play("bounce");
    }
    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
      audio.play("bounce");
    }

    const hit = collideBlocks(ball, blocks);
    if (hit) {
      if (hit.destroyed) {
        addScore(hit.block.points);
        audio.play("break");
        emitStats();
      } else {
        audio.play("bounce");
      }
    }

    if (bouncePaddle(ball, paddle)) audio.play("bounce");

    if (ball.y - ball.r > H) {
      lives -= 1;
      emitStats();
      stickBall(ball, paddle);
      if (lives > 0) mode = "ready";
      else endGame();
    }
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  // El motor solo captura teclas mientras se juega y no se escribe en un campo
  const capturing = (target: EventTarget | null) =>
    !paused && mode !== "ended" && !isEditable(target);

  function onKeyDown(e: KeyboardEvent) {
    if (e.code === "KeyP") {
      if (!e.repeat && mode !== "ended" && !isEditable(e.target)) {
        setPaused(!paused, true);
      }
      return;
    }

    if (!capturing(e.target)) return;
    const isContinue = e.code === "Enter" && mode === "levelcomplete";
    if (GAME_KEYS.includes(e.code) || isContinue) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === "Space") advance();
    else if (isContinue) nextLevel();
  }

  function onKeyUp(e: KeyboardEvent) {
    keys[e.code] = false;
    // Evita que Espacio active un botón enfocado al soltar la tecla
    if (GAME_KEYS.includes(e.code) && capturing(e.target)) e.preventDefault();
  }

  function onVisibilityChange() {
    if (document.hidden && !paused && mode !== "ended") {
      setPaused(true, true);
    }
  }

  function onMouseMove(e: MouseEvent) {
    if (paused || mode === "ended") return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const mx = (e.clientX - rect.left) * (W / rect.width);
    paddle.x = mx - paddle.w / 2;
    clampPaddle(paddle);
  }

  function onClick() {
    if (paused || mode === "ended") return;
    advance();
  }

  // Gamepad táctil: ← → se mantienen en el mismo mapa keys con nombres propios
  const TOUCH_KEYS: Partial<Record<GameInput, string>> = {
    left: "TouchLeft",
    right: "TouchRight",
  };

  function releaseTouch() {
    for (const code of Object.values(TOUCH_KEYS)) keys[code] = false;
  }

  function press(input: GameInput) {
    if (destroyed || paused || mode === "ended") return;
    const code = TOUCH_KEYS[input];
    if (code) keys[code] = true;
    else if (input === "a") advance();
  }

  function release(input: GameInput) {
    const code = TOUCH_KEYS[input];
    if (code) keys[code] = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  document.addEventListener("visibilitychange", onVisibilityChange);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("click", onClick);

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function draw() {
    const c = ctx!;
    drawBackground(c, skin);
    // Sin spritesheet aún solo se pinta el fondo, como antes de tener skins
    if (!sheet) return;

    if (skin.style === "sprite") {
      for (const block of blocks) {
        if (block.exploding) {
          const frames = EXPLOSION_FRAMES[block.color];
          const i = Math.min(
            frames.length - 1,
            Math.floor((block.explodeAge * 1000) / (EXPLOSION_MS / frames.length)),
          );
          drawSprite(c, sheet, frames[i], block.x, block.y, BLOCK_W, BLOCK_H);
        } else {
          drawSprite(c, sheet, SPRITES.blocks[block.color], block.x, block.y, BLOCK_W, BLOCK_H);
        }
      }
      drawSprite(c, sheet, SPRITES.paddle, paddle.x, paddle.y, paddle.w, paddle.h);
      drawSprite(c, sheet, SPRITES.ball, ball.x - ball.r, ball.y - ball.r, ball.r * 2, ball.r * 2);
    } else {
      for (const block of blocks) {
        const progress = block.exploding ? Math.min(1, (block.explodeAge * 1000) / EXPLOSION_MS) : 0;
        drawBlock(c, skin, block, progress);
      }
      drawPaddle(c, skin, paddle);
      drawBall(c, skin, ball);
    }

    if (mode === "levelcomplete") {
      c.fillStyle = skin.overlay;
      c.fillRect(0, 0, W, H);
      c.fillStyle = skin.text;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "32px monospace";
      c.fillText("NIVEL COMPLETADO", W / 2, H / 2 - 12);
      c.font = "16px monospace";
      c.fillText("Espacio, Enter o clic para continuar", W / 2, H / 2 + 24);
    }
    drawScanlines(c, skin);
  }

  // ── Loop ────────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    frameId = requestAnimationFrame(loop);
    if (paused) return;

    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;

    update(dt);
    draw();
  }

  resetGame();
  draw();

  return {
    start() {
      if (started || destroyed) return;
      started = true;
      emitStats(true);
      // El loop arranca al cargar el spritesheet; antes solo se pinta el fondo
      loadSpritesheet()
        .then((loaded) => {
          if (destroyed) return;
          sheet = loaded;
          frameId = requestAnimationFrame(loop);
        })
        .catch((err) => console.error(err));
    },
    pause() {
      setPaused(true, false);
    },
    resume() {
      if (mode === "ended") return;
      setPaused(false, false);
    },
    restart() {
      if (destroyed) return;
      paused = false;
      lastTime = null;
      resetGame();
      emitStats(true);
      draw();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("click", onClick);
      audio.destroy();
    },
    setMuted(value: boolean) {
      audio.setMuted(value);
    },
    setSkin(name: SkinName) {
      skin = SKINS[name] ?? SKINS[DEFAULT_SKIN];
      // El loop no pinta en pausa: se redibuja aquí para ver la skin al momento
      if (!destroyed) draw();
    },
    press,
    release,
  };
}
