import {
  B2B_MULT,
  BLOCK,
  BOARD_W,
  COLS,
  H,
  KICKS,
  LINE_SCORES,
  MAX_SCORE,
  PERFECT_BONUS,
  PERFECT_FLASH_MS,
  PIECE_TYPES,
  PIECES,
  ROWS,
  T_TYPE,
  TSPIN_FLASH_MS,
  TOUCH_REPEAT_DELAY,
  TOUCH_REPEAT_MS,
  TSPIN_SCORES,
  W,
} from "./constants";
import type { GameInput } from "../types";
import { createAudio } from "./audio";
import { createEffects, type ClearedRow } from "./effects";
import { createPiece, drawBlock, drawPiece, rotateCW, type Piece } from "./entities";
import { colorOf, SKINS, type Skin, type SkinName } from "./skins";

export type { SkinName } from "./skins";

export interface TetrisStats {
  score: number;
  level: number;
  lines: number;
}

export interface TetrisCallbacks {
  onStats(stats: TetrisStats): void; // al cambiar score, nivel o líneas
  onGameOver(finalScore: number): void; // al fallar el spawn de una pieza
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface TetrisEngine {
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  destroy(): void;
  setSkin(name: SkinName): void; // redibuja aunque esté en pausa o game over
  setMuted(muted: boolean): void;
  press(input: GameInput): void; // gamepad táctil
  release(input: GameInput): void;
}

const TSPIN_NAMES = ["T-SPIN", "T-SPIN SINGLE", "T-SPIN DOUBLE", "T-SPIN TRIPLE"];
const MAX_DT = 50;
const PANEL_X = BOARD_W;
const PANEL_W = W - BOARD_W;
const PANEL_BLOCK = 24; // lado de celda de NEXT y HOLD (caja de 4x4)
const DEFAULT_GRID = "#22222e";
const LABEL_COLOR = "#8b8ba7";

// Teclas con las que el navegador haría scroll o activaría un botón enfocado
const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space"];

// Entradas táctiles que repiten mientras se mantienen
const REPEAT_INPUTS: GameInput[] = ["left", "right", "down"];

// Teclas que el usuario escribe en un campo de formulario no son del juego
const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable);

function randomPiece(): Piece {
  return createPiece(1 + Math.floor(Math.random() * PIECE_TYPES));
}

function createBoard(): number[][] {
  return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
}

export function createTetrisEngine(
  canvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks,
): TetrisEngine {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado ──────────────────────────────────────────────────────────────────
  let board = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let hold = 0; // tipo reservado, 0 = vacío
  let holdUsed = false;
  let score = 0;
  let lines = 0;
  let level = 1;
  let combo = 0;
  let b2b = 0;
  let lastRotate = false;
  let dropInterval = 1000;
  let dropAccum = 0;
  let tspinText = "";
  let tspinLeft = 0;
  let perfectLeft = 0;
  let state: "playing" | "gameover" = "playing";
  let paused = false;
  let skin: Skin = SKINS.retro;
  const effects = createEffects();
  const audio = createAudio();

  let destroyed = false;
  let started = false;
  let gameOverSent = false;
  let lastTime: number | null = null;
  let frameId = 0;
  let lastStats: TetrisStats | null = null;

  // ── Lógica ──────────────────────────────────────────────────────────────────
  function emitStats(force = false) {
    if (
      !force &&
      lastStats &&
      lastStats.score === score &&
      lastStats.level === level &&
      lastStats.lines === lines
    ) {
      return;
    }
    lastStats = { score, level, lines };
    callbacks.onStats(lastStats);
  }

  function addScore(points: number) {
    score = Math.min(MAX_SCORE, score + points);
  }

  function collide(shape: number[][], ox: number, oy: number) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function endGame() {
    state = "gameover";
    stopRepeat();
    if (gameOverSent) return;
    gameOverSent = true;
    callbacks.onGameOver(score);
  }

  function spawn() {
    lastRotate = false;
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) endGame();
  }

  function resetGame() {
    board = createBoard();
    current = randomPiece();
    next = randomPiece();
    hold = 0;
    holdUsed = false;
    score = 0;
    lines = 0;
    level = 1;
    combo = 0;
    b2b = 0;
    lastRotate = false;
    dropInterval = 1000;
    dropAccum = 0;
    tspinText = "";
    tspinLeft = 0;
    perfectLeft = 0;
    effects.reset();
    state = "playing";
    gameOverSent = false;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of KICKS) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        lastRotate = true;
        return;
      }
    }
  }

  // Reserva la pieza actual (o la intercambia con la reservada); una vez por pieza
  function holdPiece() {
    if (holdUsed) return;
    if (!hold) {
      hold = current.type;
      holdUsed = true;
      spawn();
    } else {
      const piece = createPiece(hold);
      if (collide(piece.shape, piece.x, piece.y)) return;
      hold = current.type;
      current = piece;
      holdUsed = true;
      lastRotate = false;
    }
    dropAccum = 0;
  }

  function merge() {
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c]) board[current.y + r][current.x + c] = current.shape[r][c];
  }

  // T fijada justo tras rotar con ≥3 esquinas de su caja 3x3 ocupadas (fuera del tablero cuenta)
  function isTSpin() {
    if (current.type !== T_TYPE || !lastRotate) return false;
    let filled = 0;
    for (const [dr, dc] of [[0, 0], [0, 2], [2, 0], [2, 2]]) {
      const r = current.y + dr;
      const c = current.x + dc;
      if (c < 0 || c >= COLS || r >= ROWS || (r >= 0 && board[r][c])) filled++;
    }
    return filled >= 3;
  }

  function clearLines(tspin: boolean) {
    let cleared = 0;
    const fullRows: ClearedRow[] = [];
    const before = score;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        fullRows.push({ y: r - cleared, cells: [...board[r]] });
        board.splice(r, 1);
        board.unshift(new Array<number>(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      const hard = cleared === 4 || tspin;
      const b2bBonus = hard && b2b > 0;
      b2b = hard ? b2b + 1 : 0;
      combo++;
      const base = (tspin ? TSPIN_SCORES[cleared] : LINE_SCORES[cleared]) || 0;
      addScore(Math.round(base * level * (b2bBonus ? B2B_MULT : 1) * combo));
      lines += cleared;
      const perfect = board.every((row) => row.every((v) => v === 0));
      if (perfect) {
        addScore(PERFECT_BONUS * level);
        perfectLeft = PERFECT_FLASH_MS;
      }
      level = Math.max(1, Math.floor(lines / 10) + 1);
      dropInterval = Math.max(100, 1000 - (level - 1) * 90);
      effects.trigger(fullRows, score - before, combo);
      audio.playClear(cleared, combo, hard);
      if (perfect) audio.playPerfect();
    } else if (tspin) {
      addScore(TSPIN_SCORES[0] * level);
      audio.playTspinBlip();
    }
    if (tspin) {
      tspinText = TSPIN_NAMES[cleared] || TSPIN_NAMES[3];
      tspinLeft = TSPIN_FLASH_MS;
    }
    return cleared;
  }

  function ghostY() {
    let gy = current.y;
    while (!collide(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }

  function lockPiece() {
    const tspin = isTSpin();
    merge();
    if (!clearLines(tspin)) {
      if (combo > 1) audio.playBreak();
      combo = 0;
    }
    holdUsed = false;
    spawn();
    emitStats();
  }

  function hardDrop() {
    const gy = ghostY();
    addScore((gy - current.y) * 2);
    if (gy !== current.y) lastRotate = false;
    current.y = gy;
    lockPiece();
  }

  function softDrop() {
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      lastRotate = false;
      addScore(1);
      emitStats();
    } else {
      lockPiece();
    }
  }

  function moveBy(dx: number) {
    if (!collide(current.shape, current.x + dx, current.y)) {
      current.x += dx;
      lastRotate = false;
    }
  }

  // ── Gamepad táctil ──────────────────────────────────────────────────────────
  // En teclado la repetición la da el SO; en táctil la genera el motor
  let repeatInput: GameInput | null = null;
  let repeatDelay: ReturnType<typeof setTimeout> | undefined;
  let repeatTimer: ReturnType<typeof setInterval> | undefined;

  function stopRepeat() {
    clearTimeout(repeatDelay);
    clearInterval(repeatTimer);
    repeatDelay = undefined;
    repeatTimer = undefined;
    repeatInput = null;
  }

  function touchAction(input: GameInput) {
    switch (input) {
      case "left":
        moveBy(-1);
        break;
      case "right":
        moveBy(1);
        break;
      case "down":
        softDrop();
        break;
      case "up":
      case "a":
        tryRotate();
        break;
      case "b":
        hardDrop();
        break;
      case "c":
        holdPiece();
        break;
    }
  }

  const canAct = () => !destroyed && !paused && state !== "gameover";

  function press(input: GameInput) {
    if (!canAct()) return;
    touchAction(input);
    if (!REPEAT_INPUTS.includes(input) || !canAct()) return;
    // Solo repite la última entrada mantenida
    stopRepeat();
    repeatInput = input;
    repeatDelay = setTimeout(() => {
      repeatTimer = setInterval(() => {
        if (!canAct()) {
          stopRepeat();
          return;
        }
        touchAction(input);
      }, TOUCH_REPEAT_MS);
    }, TOUCH_REPEAT_DELAY);
  }

  function release(input: GameInput) {
    if (input === repeatInput) stopRepeat();
  }

  function setPaused(value: boolean, notify: boolean) {
    if (destroyed || paused === value) return;
    if (value) stopRepeat();
    paused = value;
    // Al reanudar no debe haber salto de dt
    lastTime = null;
    if (notify) callbacks.onPauseChange(paused);
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  // El motor solo captura teclas mientras se juega y no se escribe en un campo
  const capturing = (target: EventTarget | null) =>
    !paused && state !== "gameover" && !isEditable(target);

  function onKeyDown(e: KeyboardEvent) {
    if (e.code === "KeyP") {
      if (!e.repeat && state !== "gameover" && !isEditable(e.target)) {
        setPaused(!paused, true);
      }
      return;
    }

    if (!capturing(e.target)) return;
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    switch (e.code) {
      case "ArrowLeft":
        moveBy(-1);
        break;
      case "ArrowRight":
        moveBy(1);
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        hardDrop();
        break;
      case "KeyC":
      case "ShiftLeft":
      case "ShiftRight":
        holdPiece();
        break;
    }
  }

  function onKeyUp(e: KeyboardEvent) {
    // Evita que Espacio active un botón enfocado al soltar la tecla
    if (GAME_KEYS.includes(e.code) && capturing(e.target)) e.preventDefault();
  }

  function onVisibilityChange() {
    if (document.hidden && !paused && state !== "gameover") {
      setPaused(true, true);
    }
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  document.addEventListener("visibilitychange", onVisibilityChange);

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function drawGrid() {
    ctx!.strokeStyle = skin.grid ?? DEFAULT_GRID;
    ctx!.lineWidth = 0.5;
    for (let c = 1; c < COLS; c++) {
      ctx!.beginPath();
      ctx!.moveTo(c * BLOCK, 0);
      ctx!.lineTo(c * BLOCK, ROWS * BLOCK);
      ctx!.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx!.beginPath();
      ctx!.moveTo(0, r * BLOCK);
      ctx!.lineTo(BOARD_W, r * BLOCK);
      ctx!.stroke();
    }
  }

  // Dibuja una pieza centrada en su caja de 4x4 con la esquina en (x, y)
  function drawPreview(type: number, x: number, y: number, alpha = 1) {
    const shape = PIECES[type]!;
    const piece: Piece = {
      type,
      shape,
      x: Math.floor((4 - shape[0].length) / 2),
      y: Math.floor((4 - shape.length) / 2),
    };
    ctx!.save();
    ctx!.translate(x, y);
    drawPiece(ctx!, skin, piece, PANEL_BLOCK, alpha);
    ctx!.restore();
  }

  function drawPanel() {
    const c = ctx!;
    const cx = PANEL_X + PANEL_W / 2;
    const boxX = PANEL_X + (PANEL_W - 4 * PANEL_BLOCK) / 2;

    c.strokeStyle = skin.grid ?? DEFAULT_GRID;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(PANEL_X + 0.5, 0);
    c.lineTo(PANEL_X + 0.5, H);
    c.stroke();

    c.textAlign = "center";
    c.font = "bold 14px sans-serif";
    c.fillStyle = LABEL_COLOR;
    c.fillText("NEXT", cx, 30);
    drawPreview(next.type, boxX, 42);

    c.fillStyle = LABEL_COLOR;
    c.fillText("HOLD", cx, 180);
    if (hold) drawPreview(hold, boxX, 192, holdUsed ? 0.4 : 1);

    c.fillStyle = LABEL_COLOR;
    c.fillText("COMBO", cx, 340);
    c.font = `bold ${Math.round(20 + 8 * effects.comboScale())}px sans-serif`;
    c.fillStyle = combo > 1 ? "#ffd54f" : LABEL_COLOR;
    c.fillText(combo > 1 ? `x${combo}` : "—", cx, 368);

    c.font = "bold 14px sans-serif";
    c.fillStyle = LABEL_COLOR;
    c.fillText("B2B", cx, 420);
    c.font = "bold 20px sans-serif";
    c.fillStyle = b2b > 1 ? "#4dd0e1" : LABEL_COLOR;
    c.fillText(b2b > 1 ? `x${b2b}` : "—", cx, 448);
  }

  function draw() {
    const c = ctx!;
    c.clearRect(0, 0, W, H);
    c.fillStyle = skin.bg;
    c.fillRect(0, 0, W, H);
    drawGrid();

    for (let r = 0; r < ROWS; r++)
      for (let col = 0; col < COLS; col++)
        drawBlock(c, skin, col, r, board[r][col], BLOCK);

    if (state === "playing") {
      drawPiece(c, skin, { ...current, y: ghostY() }, BLOCK, 0.2);
    }
    drawPiece(c, skin, current, BLOCK);

    effects.draw(c, skin);

    c.textAlign = "center";
    if (tspinLeft > 0) {
      c.fillStyle = colorOf(skin, T_TYPE);
      c.font = "bold 20px sans-serif";
      c.fillText(tspinText, BOARD_W / 2, H / 3);
    }
    if (perfectLeft > 0) {
      c.fillStyle = "#ffd54f";
      c.font = "bold 24px sans-serif";
      c.fillText("PERFECT CLEAR!", BOARD_W / 2, H / 2);
    }

    drawPanel();
  }

  // ── Loop ────────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    frameId = requestAnimationFrame(loop);
    if (paused) return;

    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;

    effects.update(dt);
    if (state === "playing") {
      if (tspinLeft > 0) tspinLeft = Math.max(0, tspinLeft - dt);
      if (perfectLeft > 0) perfectLeft = Math.max(0, perfectLeft - dt);
      dropAccum += dt;
      if (dropAccum >= dropInterval) {
        dropAccum = 0;
        if (!collide(current.shape, current.x, current.y + 1)) {
          current.y++;
          lastRotate = false;
        } else {
          lockPiece();
        }
      }
    }
    draw();
  }

  resetGame();
  draw();

  return {
    start() {
      if (started || destroyed) return;
      started = true;
      emitStats(true);
      frameId = requestAnimationFrame(loop);
    },
    pause() {
      setPaused(true, false);
    },
    resume() {
      if (state === "gameover") return;
      setPaused(false, false);
    },
    restart() {
      if (destroyed) return;
      stopRepeat();
      paused = false;
      lastTime = null;
      resetGame();
      emitStats(true);
      draw();
    },
    destroy() {
      destroyed = true;
      stopRepeat();
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      audio.close();
    },
    setSkin(name: SkinName) {
      skin = SKINS[name] ?? SKINS.retro;
      draw();
    },
    setMuted(value: boolean) {
      audio.setMuted(value);
    },
    press,
    release,
  };
}
