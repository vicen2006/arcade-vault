import {
  BLOCK,
  BOARD_W,
  CLEAR_FLASH_MS,
  FLOAT_MS,
  PARTICLES_PER_CELL,
  PULSE_MS,
} from "./constants";
import { colorOf, type Skin } from "./skins";

export interface ClearedRow {
  y: number;
  cells: number[];
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  colorIndex: number;
}

interface FloatText {
  text: string;
  x: number;
  y: number;
  life: number;
}

export interface Effects {
  // Registra flash, partículas, `+puntos` y pulso de COMBO de un despeje
  trigger(rows: ClearedRow[], gained: number, combo: number): void;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, skin: Skin): void;
  comboScale(): number; // 1 al disparar el pulso, 0 al terminar
  reset(): void;
}

export function createEffects(): Effects {
  let flashRows: number[] = [];
  let flashLeft = 0;
  let comboPulse = 0;
  let particles: Particle[] = [];
  let floats: FloatText[] = [];

  return {
    trigger(rows, gained, combo) {
      flashRows = rows.map((r) => r.y);
      flashLeft = CLEAR_FLASH_MS;
      const perCell = PARTICLES_PER_CELL + Math.min(combo, 6);
      for (const row of rows) {
        row.cells.forEach((v, c) => {
          for (let i = 0; i < perCell; i++) {
            const life = 600 + Math.random() * 300;
            particles.push({
              x: c * BLOCK + BLOCK / 2,
              y: row.y * BLOCK + BLOCK / 2,
              vx: (Math.random() - 0.5) * 0.25,
              vy: -Math.random() * 0.25,
              life,
              max: life,
              colorIndex: v,
            });
          }
        });
      }
      const midY = rows.reduce((s, r) => s + r.y, 0) / rows.length;
      floats.push({
        text: "+" + gained.toLocaleString("es-ES"),
        x: BOARD_W / 2,
        y: midY * BLOCK + BLOCK / 2,
        life: FLOAT_MS,
      });
      if (combo > 1) comboPulse = PULSE_MS;
    },

    update(dt) {
      if (flashLeft > 0) flashLeft = Math.max(0, flashLeft - dt);
      if (comboPulse > 0) comboPulse = Math.max(0, comboPulse - dt);
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.0006 * dt;
        p.life -= dt;
      }
      particles = particles.filter((p) => p.life > 0);
      for (const f of floats) {
        f.y -= 0.04 * dt;
        f.life -= dt;
      }
      floats = floats.filter((f) => f.life > 0);
    },

    draw(ctx, skin) {
      if (flashLeft > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flashLeft / CLEAR_FLASH_MS})`;
        for (const y of flashRows) ctx.fillRect(0, y * BLOCK, BOARD_W, BLOCK);
      }

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = colorOf(skin, p.colorIndex);
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;

      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffd54f";
      for (const f of floats) {
        ctx.globalAlpha = Math.max(0, f.life / FLOAT_MS);
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
    },

    comboScale() {
      return comboPulse / PULSE_MS;
    },

    reset() {
      flashRows = [];
      flashLeft = 0;
      comboPulse = 0;
      particles = [];
      floats = [];
    },
  };
}
