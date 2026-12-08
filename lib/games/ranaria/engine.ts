import {
  BASE_TIME,
  CELL,
  GOAL_COLS,
  GOAL_WIDTH,
  H,
  GOAL_POINTS,
  JUMP_MS,
  MAX_DT,
  MAX_SCORE,
  MIN_TIME,
  ROUND_POINTS,
  ROW_POINTS,
  ROW_GOALS,
  ROW_MEDIAN,
  ROW_RIVER_BOT,
  ROW_RIVER_TOP,
  ROW_ROAD_BOT,
  ROW_ROAD_TOP,
  ROW_START,
  START_COL,
  START_LIVES,
  TIME_BAR_H,
  TIME_POINTS,
  TIME_STEP,
  W,
} from "./constants";
import {
  buildLanes,
  getSupport,
  goalIndexAt,
  hitsVehicle,
  isDiving,
  laneAt,
  moveLanes,
  type Dir,
  type Entity,
  type Frog,
  type Lane,
} from "./entities";
import { DEFAULT_SKIN, SKINS, type SkinName } from "./skins";
import type { GameInput } from "../types";

export interface RanariaStats {
  score: number;
  lives: number;
  level: number;
}

export interface RanariaCallbacks {
  onStats(stats: RanariaStats): void; // solo al cambiar score, vidas o nivel
  onGameOver(finalScore: number): void; // una sola vez, al llegar a 0 vidas
  onPauseChange(paused: boolean): void; // tecla P o visibilitychange
}

export interface RanariaEngine {
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  destroy(): void;
  setSkin(name: SkinName): void; // redibuja al momento, también en pausa o game over
  press(input: GameInput): void; // gamepad táctil
  release(input: GameInput): void;
}

type Mode = "playing" | "ended";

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

// Entradas del gamepad táctil que hacen saltar a la rana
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

const isRiver = (row: number) => row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT;

// Ángulo de la rana según hacia dónde mira; se dibuja mirando arriba
const FACING_ANGLE: Record<Dir, number> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};

export const timeFor = (level: number) => Math.max(MIN_TIME, BASE_TIME - TIME_STEP * (level - 1));

const createFrog = (): Frog => {
  const x = START_COL * CELL;
  return {
    x,
    row: ROW_START,
    jumping: false,
    jumpT: 0,
    fromX: x,
    fromRow: ROW_START,
    toX: x,
    toRow: ROW_START,
  };
};

export function createRanariaEngine(
  canvas: HTMLCanvasElement,
  callbacks: RanariaCallbacks,
): RanariaEngine {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado ──────────────────────────────────────────────────────────────────
  let mode: Mode = "playing";
  let lanes: Lane[] = buildLanes(1);
  let frog: Frog = createFrog();
  let facing: Dir = "up";
  let pendingDir: Dir | null = null;
  let goals: boolean[] = GOAL_COLS.map(() => false);
  let bestRow = ROW_START;
  let timeLeft = timeFor(1); // s
  let diveClock = 0; // s
  let score = 0;
  let lives = START_LIVES;
  let level = 1;

  let paused = false;
  let destroyed = false;
  let started = false;
  let gameOverSent = false;
  let lastTime: number | null = null;
  let frameId = 0;
  let lastStats: RanariaStats | null = null;
  let skin = SKINS[DEFAULT_SKIN];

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

  function resetGame() {
    mode = "playing";
    level = 1;
    lanes = buildLanes(level);
    frog = createFrog();
    facing = "up";
    pendingDir = null;
    goals = GOAL_COLS.map(() => false);
    bestRow = ROW_START;
    timeLeft = timeFor(level);
    diveClock = 0;
    score = 0;
    lives = START_LIVES;
    gameOverSent = false;
  }

  // Devuelve false si el salto saldría del tablero
  function startJump(dir: Dir): boolean {
    let toX = frog.x;
    let toRow = frog.row;
    if (dir === "up") toRow -= 1;
    else if (dir === "down") toRow += 1;
    else if (dir === "left") toX -= CELL;
    else toX += CELL;
    if (toRow < ROW_GOALS || toRow > ROW_START || toX < 0 || toX > W - CELL) return false;

    facing = dir;
    frog.jumping = true;
    frog.jumpT = 0;
    frog.fromX = frog.x;
    frog.fromRow = frog.row;
    frog.toX = toX;
    frog.toRow = toRow;
    return true;
  }

  // Misma lógica para teclado y gamepad táctil
  function jump(dir: Dir) {
    if (mode !== "playing") return;
    // Durante el salto solo se guarda la última dirección pedida
    if (frog.jumping) {
      pendingDir = dir;
      return;
    }
    startJump(dir);
  }

  function addScore(points: number) {
    score = Math.min(MAX_SCORE, score + points * level);
  }

  function endGame() {
    mode = "ended";
    if (gameOverSent) return;
    gameOverSent = true;
    callbacks.onGameOver(score);
  }

  // Nuevo intento desde el inicio con el tiempo completo
  function resetAttempt() {
    frog = createFrog();
    facing = "up";
    pendingDir = null;
    bestRow = ROW_START;
    timeLeft = timeFor(level);
  }

  function die() {
    lives -= 1;
    emitStats();
    if (lives <= 0) {
      endGame();
      return;
    }
    resetAttempt();
  }

  // Al llenar las 5 bocas se vacían, sube el nivel y se reconstruyen los carriles
  function completeRound() {
    addScore(ROUND_POINTS);
    level += 1;
    goals = GOAL_COLS.map(() => false);
    lanes = buildLanes(level);
    diveClock = 0;
  }

  function reachGoal() {
    const i = goalIndexAt(frog.x);
    // Muro o boca ocupada
    if (i < 0 || goals[i]) {
      die();
      return;
    }
    goals[i] = true;
    addScore(GOAL_POINTS + TIME_POINTS * Math.floor(timeLeft));
    if (goals.every(Boolean)) completeRound();
    emitStats();
    resetAttempt();
  }

  // Vehículo, agua sin apoyo (o tortuga sumergida) y arrastre fuera del borde
  function isHazard(): boolean {
    const lane = laneAt(lanes, frog.row);
    if (!lane) return false;
    if (lane.kind === "road") return hitsVehicle(lane, frog.x);
    const center = frog.x + CELL / 2;
    if (center < 0 || center > W) return true;
    return !getSupport(lane, frog.x, diveClock);
  }

  function land() {
    frog.jumping = false;
    frog.x = frog.toX;
    frog.row = frog.toRow;
    // Fuera del río la rana vuelve a la rejilla
    if (!isRiver(frog.row)) frog.x = Math.round(frog.x / CELL) * CELL;

    if (frog.row === ROW_GOALS) {
      reachGoal();
      return;
    }
    if (isHazard()) {
      die();
      return;
    }
    // Solo puntúa la primera vez que se alcanza cada fila en el intento
    if (frog.row < bestRow) {
      bestRow = frog.row;
      addScore(ROW_POINTS);
      emitStats();
    }
  }

  function updateFrog(dt: number) {
    if (frog.jumping) {
      frog.jumpT += dt * 1000;
      if (frog.jumpT < JUMP_MS) return;
      land();
      // Si murió o llegó a una boca, resetAttempt ya vació el salto pendiente
      if (mode !== "playing") return;
      const next = pendingDir;
      pendingDir = null;
      if (next) startJump(next);
      return;
    }

    // Sobre un tronco o una tortuga la rana viaja con él
    const lane = laneAt(lanes, frog.row);
    if (lane && getSupport(lane, frog.x, diveClock)) {
      frog.x += lane.speed * lane.dir * dt;
    }
    if (isHazard()) die();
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
    moveLanes(lanes, dt);
    diveClock += dt;
    timeLeft -= dt;
    if (timeLeft <= 0) {
      die();
      return;
    }
    updateFrog(dt);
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
    const dir = KEY_DIRS[e.code];
    // Un salto por pulsación: mantener la tecla no repite
    if (!dir || e.repeat) return;
    jump(dir);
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
  // Brillo de la skin glow; quien lo activa debe envolverlo en save/restore
  function glowOn(c: CanvasRenderingContext2D, color: string) {
    if (skin.glow <= 0) return;
    c.shadowBlur = skin.glow;
    c.shadowColor = color;
  }

  function drawBoard(c: CanvasRenderingContext2D) {
    // Metas: muro con 5 bocas
    c.fillStyle = skin.colors.goalWall;
    c.fillRect(0, ROW_GOALS * CELL, W, CELL);
    GOAL_COLS.forEach((col, i) => {
      const x = col * CELL;
      c.fillStyle = skin.colors.goalBay;
      c.fillRect(x, ROW_GOALS * CELL, GOAL_WIDTH * CELL, CELL);
      c.save();
      glowOn(c, skin.colors.goalEdge);
      c.strokeStyle = skin.colors.goalEdge;
      c.lineWidth = 2;
      c.strokeRect(x + 2, ROW_GOALS * CELL + 2, GOAL_WIDTH * CELL - 4, CELL - 4);
      c.restore();
      if (goals[i]) {
        drawFrogShape(c, x + (GOAL_WIDTH * CELL) / 2, ROW_GOALS * CELL + CELL / 2, "down", false, skin.colors.frogHome);
      }
    });

    // Río con ondas
    const riverY = ROW_RIVER_TOP * CELL;
    const riverH = (ROW_RIVER_BOT - ROW_RIVER_TOP + 1) * CELL;
    c.fillStyle = skin.colors.river;
    c.fillRect(0, riverY, W, riverH);
    c.fillStyle = skin.colors.riverLine;
    for (let row = ROW_RIVER_TOP; row <= ROW_RIVER_BOT; row++) {
      const shift = (row % 2) * 20;
      for (let x = shift; x < W; x += 40) c.fillRect(x, row * CELL + CELL / 2, 14, 2);
    }

    // Mediana e inicio seguros
    for (const row of [ROW_MEDIAN, ROW_START]) {
      c.fillStyle = row === ROW_MEDIAN ? skin.colors.median : skin.colors.start;
      c.fillRect(0, row * CELL, W, CELL);
      c.fillStyle = skin.colors.safeEdge;
      c.fillRect(0, row * CELL, W, 2);
      c.fillRect(0, row * CELL + CELL - 2, W, 2);
    }

    // Carretera con líneas discontinuas entre carriles
    const roadY = ROW_ROAD_TOP * CELL;
    c.fillStyle = skin.colors.road;
    c.fillRect(0, roadY, W, (ROW_ROAD_BOT - ROW_ROAD_TOP + 1) * CELL);
    c.fillStyle = skin.colors.roadLine;
    for (let row = ROW_ROAD_TOP + 1; row <= ROW_ROAD_BOT; row++) {
      for (let x = 10; x < W; x += 40) c.fillRect(x, row * CELL - 1, 20, 2);
    }

    // Cuadrícula tenue (solo en las skins que la definen)
    if (skin.grid) {
      c.fillStyle = skin.grid;
      for (let x = CELL; x < W; x += CELL) c.fillRect(x, 0, 1, H);
      for (let y = CELL; y < H; y += CELL) c.fillRect(0, y, W, 1);
    }
  }

  // Líneas CRT sobre toda la escena
  function drawScanlines(c: CanvasRenderingContext2D) {
    if (!skin.scanlines) return;
    c.fillStyle = skin.scanlines;
    for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
  }

  function drawEntity(c: CanvasRenderingContext2D, lane: Lane, e: Entity) {
    const x = e.x;
    const y = lane.row * CELL;
    const w = e.width * CELL;
    // Frente del vehículo según el sentido del carril
    const front = lane.dir === 1 ? x + w : x;
    c.save();

    if (e.kind === "car") {
      glowOn(c, skin.colors.car);
      c.fillStyle = skin.colors.car;
      c.fillRect(x + 4, y + 8, w - 8, CELL - 16);
      c.fillStyle = skin.colors.road;
      c.fillRect(x + w / 2 - 5, y + 11, 10, CELL - 22);
      c.fillStyle = skin.colors.carLight;
      const lx = lane.dir === 1 ? front - 8 : front + 4;
      c.fillRect(lx, y + 10, 4, 5);
      c.fillRect(lx, y + CELL - 15, 4, 5);
    } else if (e.kind === "truck") {
      glowOn(c, skin.colors.truck);
      c.fillStyle = skin.colors.truck;
      c.fillRect(x + 3, y + 6, w - 6, CELL - 12);
      c.fillStyle = skin.colors.truckCab;
      const cx = lane.dir === 1 ? front - 15 : front + 3;
      c.fillRect(cx, y + 8, 12, CELL - 16);
    } else if (e.kind === "log") {
      glowOn(c, skin.colors.log);
      c.fillStyle = skin.colors.log;
      c.fillRect(x + 2, y + 7, w - 4, CELL - 14);
      c.fillStyle = skin.colors.logEdge;
      c.fillRect(x + 2, y + 7, 5, CELL - 14);
      c.fillRect(x + w - 7, y + 7, 5, CELL - 14);
      for (let i = 1; i < e.width; i++) c.fillRect(x + i * CELL - 6, y + 14, 12, 2);
    } else {
      const diving = isDiving(e, diveClock);
      for (let i = 0; i < e.width; i++) {
        const cx = x + i * CELL + CELL / 2;
        const cy = y + CELL / 2;
        // En estilo pixel la tortuga es un bloque cuadrado
        const pixel = skin.style === "pixel";
        c.beginPath();
        if (pixel) c.rect(cx - 13, cy - 13, 26, 26);
        else c.arc(cx, cy, 14, 0, Math.PI * 2);
        if (diving) {
          // Sumergida: solo el contorno, no sirve de apoyo
          c.strokeStyle = skin.colors.turtleDiving;
          c.lineWidth = 2;
          c.stroke();
        } else {
          glowOn(c, skin.colors.turtle);
          c.fillStyle = skin.colors.turtle;
          c.fill();
          c.beginPath();
          if (pixel) c.rect(cx - 7, cy - 7, 14, 14);
          else c.arc(cx, cy, 8, 0, Math.PI * 2);
          c.fillStyle = skin.colors.turtleShell;
          c.fill();
        }
      }
    }

    c.restore();
  }

  // Rana centrada en (cx, cy); con el salto en curso las patas se estiran
  function drawFrogShape(
    c: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    dir: Dir,
    leaping: boolean,
    color: string,
  ) {
    c.save();
    c.translate(cx, cy);
    c.rotate(FACING_ANGLE[dir]);
    const reach = leaping ? 15 : 10;
    glowOn(c, color);
    c.fillStyle = color;
    c.fillRect(-reach, -reach, 6, 6);
    c.fillRect(reach - 6, -reach, 6, 6);
    c.fillRect(-reach, reach - 6, 6, 6);
    c.fillRect(reach - 6, reach - 6, 6, 6);
    // En estilo pixel el cuerpo es un bloque cuadrado
    if (skin.style === "pixel") {
      c.fillRect(-8, -11, 16, 22);
    } else {
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
    }
    c.shadowBlur = 0;
    c.fillStyle = skin.colors.frogEye;
    c.fillRect(-7, -9, 5, 5);
    c.fillRect(2, -9, 5, 5);
    c.fillStyle = skin.colors.frogPupil;
    c.fillRect(-6, -9, 2, 2);
    c.fillRect(4, -9, 2, 2);
    c.restore();
  }

  function drawFrog(c: CanvasRenderingContext2D) {
    const t = frog.jumping ? Math.min(frog.jumpT / JUMP_MS, 1) : 1;
    const x = frog.jumping ? frog.fromX + (frog.toX - frog.fromX) * t : frog.x;
    const row = frog.jumping ? frog.fromRow + (frog.toRow - frog.fromRow) * t : frog.row;
    drawFrogShape(c, x + CELL / 2, row * CELL + CELL / 2, facing, frog.jumping, skin.colors.frog);
  }

  // Barra de tiempo en el borde inferior: verde, amarilla bajo el 50 %, roja bajo el 25 %
  function drawTimeBar(c: CanvasRenderingContext2D) {
    const ratio = Math.max(0, timeLeft / timeFor(level));
    c.fillStyle = skin.colors.timeTrack;
    c.fillRect(0, H - TIME_BAR_H, W, TIME_BAR_H);
    c.fillStyle = ratio < 0.25 ? skin.colors.timeLow : ratio < 0.5 ? skin.colors.timeWarn : skin.colors.timeOk;
    c.fillRect(0, H - TIME_BAR_H, W * ratio, TIME_BAR_H);
  }

  function draw() {
    const c = ctx!;
    c.clearRect(0, 0, W, H);
    drawBoard(c);
    for (const lane of lanes) {
      for (const e of lane.entities) drawEntity(c, lane, e);
    }
    drawFrog(c);
    drawTimeBar(c);
    drawScanlines(c);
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
      frameId = requestAnimationFrame(loop);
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
      const dir = INPUT_DIRS[input];
      if (dir) jump(dir);
    },
    // Cada toque es un salto: soltar no hace nada
    release() {},
  };
}
