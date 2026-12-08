import {
  BASE_TICK_MS,
  CELL,
  COLS,
  FRUIT_POINTS,
  FRUITS_PER_LEVEL,
  H,
  MAX_DT,
  MAX_SCORE,
  MAX_TURN_QUEUE,
  MIN_TICK_MS,
  ROWS,
  TICK_STEP_MS,
  W,
} from "./constants";
import {
  createSnake,
  hitsSelf,
  hitsWall,
  isOpposite,
  nextHead,
  randomFreeCell,
  type Cell,
  type Dir,
} from "./entities";
import type { GameInput } from "../types";
import { DEFAULT_SKIN, SKINS, type Skin, type SkinName } from "./skins";
import {
  drawScanlines,
  drawSegment,
  drawSkinFruit,
  FRUIT_RECTS,
  loadFruits,
} from "./sprites";

export interface SnakeStats {
  score: number;
  level: number;
}

export interface SnakeCallbacks {
  onStats(stats: SnakeStats): void; // al cambiar score o nivel
  onGameOver(finalScore: number): void; // al chocar o llenar el tablero
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface SnakeEngine {
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  destroy(): void;
  setSkin(name: SkinName): void; // redibuja al momento, también en pausa o game over
  press(input: GameInput): void; // gamepad táctil
  release(input: GameInput): void;
}

type Mode = "ready" | "playing" | "ended";

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

// Entradas del gamepad táctil que giran la serpiente
const INPUT_DIRS: Partial<Record<GameInput, Dir>> = {
  up: "up",
  down: "down",
  left: "left",
  right: "right",
};

// Teclas con las que el navegador haría scroll de la página
const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

// Teclas que el usuario escribe en un campo de formulario no son del juego
const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable);

const levelFor = (eaten: number) => 1 + Math.floor(eaten / FRUITS_PER_LEVEL);
const tickFor = (level: number) =>
  Math.max(MIN_TICK_MS, BASE_TICK_MS - TICK_STEP_MS * (level - 1));

export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: SnakeCallbacks,
): SnakeEngine {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");
  ctx.imageSmoothingEnabled = false;

  // ── Estado ──────────────────────────────────────────────────────────────────
  let mode: Mode = "ready";
  let snake: Cell[] = createSnake();
  let dir: Dir = "right";
  let turnQueue: Dir[] = [];
  let fruit: { cell: Cell; sprite: number } | null = null;
  let eaten = 0;
  let score = 0;
  let level = 1;
  let tickAccum = 0; // ms
  let sheet: HTMLImageElement | null = null;
  let skin: Skin = SKINS[DEFAULT_SKIN];

  let paused = false;
  let destroyed = false;
  let started = false;
  let gameOverSent = false;
  let lastTime: number | null = null;
  let frameId = 0;
  let lastStats: SnakeStats | null = null;

  // ── Lógica ──────────────────────────────────────────────────────────────────
  function emitStats(force = false) {
    if (!force && lastStats && lastStats.score === score && lastStats.level === level) {
      return;
    }
    lastStats = { score, level };
    callbacks.onStats(lastStats);
  }

  function endGame() {
    mode = "ended";
    if (gameOverSent) return;
    gameOverSent = true;
    callbacks.onGameOver(score);
  }

  // Devuelve false si el tablero está lleno
  function spawnFruit(): boolean {
    const cell = randomFreeCell(snake);
    if (!cell) {
      fruit = null;
      return false;
    }
    fruit = { cell, sprite: Math.floor(Math.random() * FRUIT_RECTS.length) };
    return true;
  }

  function resetGame() {
    mode = "ready";
    snake = createSnake();
    dir = "right";
    turnQueue = [];
    eaten = 0;
    score = 0;
    level = 1;
    tickAccum = 0;
    gameOverSent = false;
    spawnFruit();
  }

  // Cada giro se valida contra el último pendiente, no solo contra la dirección vigente
  function queueTurn(next: Dir) {
    const ref = turnQueue.length > 0 ? turnQueue[turnQueue.length - 1] : dir;
    if (next === ref || isOpposite(next, ref)) return;
    if (turnQueue.length < MAX_TURN_QUEUE) turnQueue.push(next);
  }

  function step() {
    const turn = turnQueue.shift();
    if (turn) dir = turn;

    const head = nextHead(snake[0], dir);
    if (hitsWall(head)) {
      endGame();
      return;
    }
    const grows = !!fruit && fruit.cell.x === head.x && fruit.cell.y === head.y;
    if (hitsSelf(snake, head, grows)) {
      endGame();
      return;
    }

    snake.unshift(head);
    if (!grows) {
      snake.pop();
      return;
    }

    score = Math.min(MAX_SCORE, score + FRUIT_POINTS * level);
    eaten += 1;
    level = levelFor(eaten);
    emitStats();
    if (!spawnFruit()) endGame();
  }

  function setPaused(value: boolean, notify: boolean) {
    if (destroyed || paused === value) return;
    paused = value;
    // Al reanudar no debe haber salto de dt
    lastTime = null;
    if (notify) callbacks.onPauseChange(paused);
  }

  function update(dt: number) {
    if (mode !== "playing") return;
    tickAccum += dt * 1000;
    const interval = tickFor(level);
    // Como máximo un tick por frame
    if (tickAccum >= interval) {
      tickAccum -= interval;
      step();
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
    if (SCROLL_KEYS.includes(e.code)) e.preventDefault();
    const next = KEY_DIRS[e.code];
    if (!next || e.repeat) return;
    turnTo(next);
  }

  // Misma lógica para teclado y gamepad táctil
  function turnTo(next: Dir) {
    if (mode === "ready") {
      // Arranca con la primera dirección válida; dar la vuelta sobre el cuerpo se ignora
      if (isOpposite(next, dir)) return;
      queueTurn(next);
      mode = "playing";
      return;
    }
    queueTurn(next);
  }

  function onKeyUp(e: KeyboardEvent) {
    // Evita desplazar la página al soltar una flecha durante la partida
    if (SCROLL_KEYS.includes(e.code) && capturing(e.target)) e.preventDefault();
  }

  function onVisibilityChange() {
    if (document.hidden && !paused && mode !== "ended") {
      setPaused(true, true);
    }
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  document.addEventListener("visibilitychange", onVisibilityChange);

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function draw() {
    const c = ctx!;
    c.fillStyle = skin.bg;
    c.fillRect(0, 0, W, H);
    if (!sheet) return;

    c.fillStyle = skin.grid;
    for (let x = 1; x < COLS; x++) c.fillRect(x * CELL, 0, 1, H);
    for (let y = 1; y < ROWS; y++) c.fillRect(0, y * CELL, W, 1);

    if (fruit) drawSkinFruit(c, skin, sheet, fruit.sprite, fruit.cell.x, fruit.cell.y);

    for (let i = snake.length - 1; i >= 0; i--) {
      drawSegment(c, skin, i === 0, snake[i].x, snake[i].y);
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
      // El loop arranca al cargar fruits.png; antes solo se pinta el fondo
      loadFruits()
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
    },
    setSkin(name) {
      skin = SKINS[name];
      // En pausa o game over el loop no pinta: se redibuja aquí
      if (!destroyed) draw();
    },
    press(input) {
      if (destroyed || paused || mode === "ended") return;
      const next = INPUT_DIRS[input];
      if (next) turnTo(next);
    },
    // Cada pulsación encola un giro: soltar no hace nada
    release() {},
  };
}
