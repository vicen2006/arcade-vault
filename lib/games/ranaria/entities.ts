import {
  CELL,
  DIVE_UNDER,
  DIVE_VISIBLE,
  GOAL_COLS,
  GOAL_WIDTH,
  HIT_MARGIN,
  MAX_SPEED_FACTOR,
  SPEED_STEP,
  W,
} from "./constants";

export type Dir = "up" | "down" | "left" | "right";
export type EntityKind = "car" | "truck" | "log" | "turtle";

// x en px (borde izquierdo), width en celdas
export interface Entity {
  x: number;
  width: number;
  kind: EntityKind;
  dives: boolean;
}

export interface Lane {
  row: number;
  kind: "road" | "river";
  speed: number; // px/s, ya multiplicada por el factor de nivel
  dir: 1 | -1;
  entities: Entity[];
}

export interface Frog {
  x: number; // px del borde izquierdo; fraccionaria en el río por el arrastre
  row: number;
  jumping: boolean;
  jumpT: number; // ms transcurridos del salto (0–120)
  fromX: number;
  fromRow: number;
  toX: number;
  toRow: number;
}

// Las entidades recorren el tablero más una franja oculta del ancho máximo (4 celdas),
// así salen del todo por un borde antes de reaparecer por el opuesto
const OFFSCREEN = 4 * CELL;
const LOOP_W = W + OFFSCREEN;

interface LaneDef {
  row: number;
  kind: "road" | "river";
  dir: 1 | -1;
  speed: number; // px/s en nivel 1
  entities: { kind: EntityKind; width: number }[];
}

const LANE_DEFS: LaneDef[] = [
  { row: 1, kind: "river", dir: 1, speed: 80, entities: repeat("log", 2, 3) },
  { row: 2, kind: "river", dir: -1, speed: 60, entities: repeat("turtle", 2, 3) },
  { row: 3, kind: "river", dir: 1, speed: 100, entities: repeat("log", 4, 2) },
  { row: 4, kind: "river", dir: 1, speed: 70, entities: repeat("log", 3, 3) },
  { row: 5, kind: "river", dir: -1, speed: 50, entities: repeat("turtle", 3, 3) },
  { row: 7, kind: "road", dir: 1, speed: 120, entities: repeat("car", 1, 2) },
  {
    row: 8,
    kind: "road",
    dir: -1,
    speed: 70,
    entities: [
      { kind: "truck", width: 2 },
      { kind: "truck", width: 3 },
    ],
  },
  { row: 9, kind: "road", dir: 1, speed: 90, entities: repeat("car", 1, 3) },
  { row: 10, kind: "road", dir: -1, speed: 60, entities: repeat("car", 1, 3) },
];

function repeat(kind: EntityKind, width: number, count: number) {
  return Array.from({ length: count }, () => ({ kind, width }));
}

export function speedFactor(level: number): number {
  return Math.min(SPEED_STEP ** (level - 1), MAX_SPEED_FACTOR);
}

// Reparto uniforme en el recorrido; el desfase por fila evita que los carriles arranquen alineados
export function buildLanes(level: number): Lane[] {
  const factor = speedFactor(level);
  return LANE_DEFS.map((def) => {
    const spacing = LOOP_W / def.entities.length;
    const offset = (def.row * CELL * 1.5) % spacing;
    const entities = def.entities.map((e, i) => ({
      x: wrapX(i * spacing + offset - OFFSCREEN),
      width: e.width,
      kind: e.kind,
      // En cada carril de tortugas solo el primer grupo se sumerge
      dives: e.kind === "turtle" && i === 0,
    }));
    return { row: def.row, kind: def.kind, dir: def.dir, speed: def.speed * factor, entities };
  });
}

// Mantiene x en [-OFFSCREEN, W)
function wrapX(x: number): number {
  if (x >= W) return x - LOOP_W;
  if (x < -OFFSCREEN) return x + LOOP_W;
  return x;
}

export function moveLanes(lanes: Lane[], dt: number): void {
  for (const lane of lanes) {
    const dx = lane.speed * lane.dir * dt;
    for (const e of lane.entities) e.x = wrapX(e.x + dx);
  }
}

export function laneAt(lanes: Lane[], row: number): Lane | undefined {
  return lanes.find((l) => l.row === row);
}

// Ciclo: DIVE_VISIBLE s a flote y DIVE_UNDER s sumergida
export function isDiving(entity: Entity, diveClock: number): boolean {
  if (!entity.dives) return false;
  return diveClock % (DIVE_VISIBLE + DIVE_UNDER) >= DIVE_VISIBLE;
}

// Celda de la rana con margen contra el rectángulo de cada vehículo del carril
export function hitsVehicle(lane: Lane, frogX: number): boolean {
  if (lane.kind !== "road") return false;
  const left = frogX + HIT_MARGIN;
  const right = frogX + CELL - HIT_MARGIN;
  return lane.entities.some((e) => left < e.x + e.width * CELL && right > e.x);
}

// Apoyo por el centro de la rana, no por el borde; una tortuga sumergida no sirve
export function getSupport(lane: Lane, frogX: number, diveClock: number): Entity | null {
  if (lane.kind !== "river") return null;
  const center = frogX + CELL / 2;
  return (
    lane.entities.find(
      (e) => !isDiving(e, diveClock) && center >= e.x && center < e.x + e.width * CELL,
    ) ?? null
  );
}

// Índice de la boca bajo el centro de la rana, o -1 si es muro
export function goalIndexAt(frogX: number): number {
  const col = Math.floor((frogX + CELL / 2) / CELL);
  return GOAL_COLS.findIndex((c) => col >= c && col < c + GOAL_WIDTH);
}
