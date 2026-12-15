// The assembly line as a draw list: pure, from the line's time and settings, with nothing kept between frames, so the
// same time always draws the same picture and a paused line needs no drawing at all.
//
// Cars move in steps, as an indexed line does: each step eases out of one slot and into the next, then dwells, and a
// station adds its part during the dwell. Every quad is a rounded rectangle, a soft glow (added, not laid over) or a
// streak (added, brightest at its leading end); every graphics path draws exactly these three.

import type { Tier } from '../../src/core/tiers.ts';

export const SOLID = 0;
export const GLOW = 1;
export const STREAK = 2;
/** Floats a quad takes: x, y, width, height, red, green, blue, alpha, shape, corner. */
export const STRIDE = 10;

export class DrawList {
  data = new Float32Array(STRIDE * 1024);
  count = 0;
  scale = 1;
  /** The view drawn through (zoom and pan), in CSS pixels of the picture. */
  view = { x: 0, y: 0, scale: 1 };

  clear(scale: number, view = { x: 0, y: 0, scale: 1 }): void {
    this.count = 0;
    this.scale = scale;
    this.view = view;
  }

  quad(x: number, y: number, w: number, h: number, colour: Rgb, alpha: number, shape = SOLID, corner = 0): void {
    if (alpha <= 0.002 || w <= 0 || h <= 0) return;
    if ((this.count + 1) * STRIDE > this.data.length) {
      const grown = new Float32Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    const k = this.scale * this.view.scale;
    this.data.set([(x - this.view.x) * k, (y - this.view.y) * k, w * k, h * k, colour[0], colour[1], colour[2], alpha, shape, corner * k], this.count * STRIDE);
    this.count += 1;
  }
}

export type Rgb = readonly [number, number, number];
const rgb = (hex: number): Rgb => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** The colours of the floor around the cars, for each theme; the neutral one is grey and lights nothing. */
export interface Stage {
  background: Rgb;
  floor: Rgb;
  belt: Rgb;
  tread: Rgb;
  light: Rgb;
  glows: boolean;
}
export const STAGES: Readonly<Record<'system' | 'moon' | 'neutral' | 'calm' | 'grid-iron' | 'rose-pine' | 'tokyo-midnight', Stage>> = {
  'grid-iron': { background: rgb(0x0c0c0c), floor: rgb(0x1b1b1b), belt: rgb(0x141414), tread: rgb(0x262626), light: rgb(0xdc7b32), glows: false },
  'rose-pine': { background: rgb(0x191724), floor: rgb(0x26233a), belt: rgb(0x1f1d2e), tread: rgb(0x34314c), light: rgb(0xebbcba), glows: false },
  'tokyo-midnight': { background: rgb(0x16161e), floor: rgb(0x1f2231), belt: rgb(0x1a1b26), tread: rgb(0x292e42), light: rgb(0x7aa2f7), glows: false },
  calm: { background: rgb(0x14181d), floor: rgb(0x222a33), belt: rgb(0x1f262e), tread: rgb(0x34404c), light: rgb(0x6ea8fe), glows: false },
  moon: { background: rgb(0x070a14), floor: rgb(0x18203a), belt: rgb(0x111829), tread: rgb(0x26314f), light: rgb(0x46e3ff), glows: true },
  system: { background: rgb(0x1b1b1b), floor: rgb(0x2c2c2c), belt: rgb(0x232323), tread: rgb(0x3a3a3a), light: rgb(0x7ea6d8), glows: false },
  neutral: { background: rgb(0x1c1c1c), floor: rgb(0x2a2a2a), belt: rgb(0x262626), tread: rgb(0x3a3a3a), light: rgb(0x9fb4cc), glows: false },
};
export const BACKGROUND = STAGES.moon.background;
const STEEL = rgb(0x7d8aa8);
const PRIMER = rgb(0x8d95a8);
const TYRE = rgb(0x0b0d12);
const HUB = rgb(0xb8c2d6);
const EMBER = rgb(0xff8a3d);
const GO = rgb(0x5dffa8);
const WHITE = rgb(0xffffff);
export const PAINTS: Rgb[] = [0xe8364f, 0x2f7bff, 0xffc23d, 0x16d6a0, 0xb04dff, 0xf4f6fb, 0xff6a1f, 0x1c2230].map(rgb);
export const PAINT_HEX = ['#e8364f', '#2f7bff', '#ffc23d', '#16d6a0', '#b04dff', '#f4f6fb', '#ff6a1f', '#1c2230'];
export const PAINT_NAMES = ['Red', 'Blue', 'Gold', 'Teal', 'Violet', 'White', 'Orange', 'Night'];

/** The stations a line may have, in the order they are added. */
export const STATION_KINDS = ['frame', 'drivetrain', 'body', 'paint', 'wheels', 'inspection', 'polish', 'lights'] as const;
export type StationKind = (typeof STATION_KINDS)[number];
export const STATION_NAMES: Record<StationKind, string> = {
  frame: 'Frame',
  drivetrain: 'Drivetrain',
  body: 'Body',
  paint: 'Paint',
  wheels: 'Wheels',
  inspection: 'Inspection',
  polish: 'Polish',
  lights: 'Lights',
};

/** Of each step, the share spent moving; the rest is the dwell. */
const MOVING = 0.55;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (t: number) => Math.max(0, Math.min(1, t));

/** How far the line has stepped at time `t`, in slots, eased. */
export function stepped(t: number): number {
  const whole = Math.floor(t);
  return whole + ease(clamp((t - whole) / MOVING));
}

export interface Layout {
  width: number;
  height: number;
  left: number;
  slot: number;
  slots: number;
  belt: number;
  beltHeight: number;
  stations: number[];
}

export function layoutOf(width: number, height: number, stations: number): Layout {
  const left = Math.max(28, width * 0.05);
  const slots = stations + 2;
  const slot = (width - 2 * left) / slots;
  const beltHeight = Math.min(slot * 0.5, height * 0.14);
  const belt = height * 0.6;
  return { width, height, left, slot, slots, belt, beltHeight, stations: Array.from({ length: stations }, (_, j) => left + slot * (j + 1.5)) };
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Which paint car `k` gets, as an index into the paints. */
export const paintOf = (k: number): number => Math.floor(hash(k) * PAINTS.length);

/** What the scene is told beside the time: what is selected, and each station's crew and lamp. */
export interface LineExtras {
  selected?: string | null;
  crew?: (kind: StationKind) => number;
  lamp?: (kind: StationKind) => boolean;
}

/** What is under a point of the picture: a car (`car:<k>`), a station's gantry (`station:<kind>`), or nothing. */
export function pickAt(x: number, y: number, t: number, at: Layout, kinds: readonly StationKind[]): string | null {
  const p = stepped(t + START);
  const carLength = Math.min(at.slot * 0.72, at.height * 0.42);
  const carHeight = carLength * 0.42;
  const top = at.belt - at.beltHeight * 0.5 - carHeight * 1.2;
  if (y >= top && y <= at.belt + at.beltHeight * 0.5) {
    const k = Math.round(p - ((x - at.left) / at.slot - 0.5));
    const u = p - k;
    if (u >= 0 && u <= at.slots && Math.abs(at.left + (u + 0.5) * at.slot - x) <= carLength * 0.55) return `car:${k}`;
  }
  const beamY = at.belt - at.beltHeight * 0.5 - carHeight * 1.9;
  if (y >= beamY - 12 && y <= at.belt + at.beltHeight * 0.5 + 30) {
    const j = at.stations.findIndex((sx) => Math.abs(sx - x) <= at.slot * 0.5);
    if (j >= 0 && kinds[j]) return `station:${kinds[j]}`;
  }
  return null;
}

/** How many cars have left the line by time `t`. */
export function built(t: number): number {
  return Math.max(0, Math.floor(stepped(t + START)) - START);
}

/** The line starts this many steps in, so it is full from the first frame. */
export const START = 24;

export function drawLine(list: DrawList, t: number, at: Layout, kinds: readonly StationKind[], tier: Tier, stage: Stage = STAGES.moon, extras: LineExtras = {}): void {
  const selected = extras.selected ?? null;
  const glow = !stage.glows ? 0 : tier === 'full' ? 1 : tier === 'reduced' ? 0.4 : 0;
  const lavish = tier === 'full' && stage.glows;
  const { floor: FLOOR_LINE, belt: BELT, tread: TREAD, light: ION, background: BACKGROUND } = stage;
  const { left, slot, belt, beltHeight, width } = at;
  const time = t + START;
  const p = stepped(time);
  const phase = time - Math.floor(time);
  const dwelling = phase >= MOVING;
  const dwell = dwelling ? (phase - MOVING) / (1 - MOVING) : 0;

  // The floor: lines that run with the belt, and a pool of light under it.
  for (let i = 1; i < 6; i++) list.quad(0, belt - beltHeight * 0.5 - i * i * 7, width, 1, FLOOR_LINE, 0.5 - i * 0.07);
  for (let i = 1; i < 6; i++) list.quad(0, belt + beltHeight * 0.5 + i * i * 7, width, 1, FLOOR_LINE, 0.5 - i * 0.07);
  if (glow) list.quad(left - slot, belt - beltHeight * 2.2, width - 2 * left + 2 * slot, beltHeight * 4.4, ION, 0.1 * glow, GLOW);

  // The belt, and its treads, which move as the cars do.
  list.quad(left - 8, belt - beltHeight / 2, width - 2 * left + 16, beltHeight, BELT, 1, SOLID, beltHeight * 0.18);
  const gap = Math.max(10, slot / 6);
  const shift = ((p * slot) % gap) - gap;
  for (let x = left + shift; x < width - left; x += gap) if (x > left - 2) list.quad(x, belt - beltHeight * 0.38, 2, beltHeight * 0.76, TREAD, 0.9);
  if (glow) list.quad(left - 8, belt - beltHeight / 2 - 1, width - 2 * left + 16, 2, ION, 0.55 * glow);

  const carLength = Math.min(slot * 0.72, at.height * 0.42);
  const carHeight = carLength * 0.42;

  // The gantries: posts and a beam over each station, lit while it works.
  at.stations.forEach((x, j) => {
    const working = dwelling;
    const beamY = belt - beltHeight * 0.5 - carHeight * 1.9;
    const kind = kinds[j]!;
    const lamp = extras.lamp ? extras.lamp(kind) : true;
    const lit = working && lamp ? Math.sin(Math.PI * dwell) : 0;
    const colour = kind === 'paint' ? EMBER : ION;
    if (selected === `station:${kind}`) {
      list.quad(x - slot * 0.56, beamY - 10, slot * 1.12, belt - beamY + beltHeight * 0.5 + 12, ION, 0.12, SOLID, 8);
      list.quad(x - slot * 0.56, beamY - 10, slot * 1.12, 2, ION, 0.9);
    }
    const crew = extras.crew ? extras.crew(kind) : 0;
    for (let c = 0; c < crew; c++) list.quad(x - (crew * 7) / 2 + c * 7 + 1, beamY - 12, 4, 4, lamp ? ION : STEEL, lamp ? 0.85 : 0.5, SOLID, 2);
    list.quad(x - slot * 0.48, beamY, 3, belt - beamY - beltHeight * 0.5, STEEL, 0.55);
    list.quad(x + slot * 0.48 - 3, beamY, 3, belt - beamY - beltHeight * 0.5, STEEL, 0.55);
    list.quad(x - slot * 0.5, beamY - 4, slot, 6, STEEL, 0.9, SOLID, 3);
    list.quad(x - slot * 0.3, beamY + 1, slot * 0.6, 2, colour, 0.35 + 0.65 * lit);
    if (glow && lit > 0) list.quad(x - slot * 0.6, beamY - slot * 0.35, slot * 1.2, slot * 0.9, colour, 0.35 * lit * glow, GLOW);
  });

  // The cars: car k is at slot p - k, and has the part of each station it has reached.
  const first = Math.ceil(p - at.slots - 1);
  const last = Math.floor(p + 1);
  for (let k = first; k <= last; k++) {
    const u = p - k;
    const x = left + (u + 0.5) * slot;
    const entering = clamp(u + 1);
    const leaving = clamp(at.slots - u);
    const shown = Math.min(entering, leaving);
    const paint = PAINTS[paintOf(k)]!;
    if (selected === `car:${k}`) list.quad(x - carLength * 0.62, belt - beltHeight * 0.5 - carLength * 0.42 * 1.25, carLength * 1.24, carLength * 0.42 * 1.25 + 4, ION, 0.16 * shown, SOLID, 6);
    const amounts = at.stations.map((_, j) => {
      const there = j + 1;
      if (u < there - 1e-6) return 0;
      if (u > there + 1e-6) return 1;
      return dwelling ? ease(dwell) : 1;
    });
    const has = (kind: StationKind) => {
      const j = kinds.indexOf(kind);
      return j < 0 ? 0 : (amounts[j] ?? 0);
    };
    const y = belt - beltHeight * 0.5 - carHeight;

    // A streak behind a car that moves, at full only.
    if (lavish && !dwelling && u > 0) {
      const behind = left + (stepped(time - 0.12) - k + 0.5) * slot;
      const length = x - behind;
      if (length > 2) list.quad(behind - carLength * 0.5, y + carHeight * 0.2, length, carHeight * 0.6, ION, 0.28 * shown, STREAK);
    }

    list.quad(x - carLength * 0.55, belt - beltHeight * 0.5 - 4, carLength * 1.1, 5, STEEL, 0.8 * shown, SOLID, 2);
    const frame = has('frame');
    if (frame) list.quad(x - (carLength * 0.5) * (0.6 + 0.4 * frame), y + carHeight * 0.62, carLength * (0.6 + 0.4 * frame), carHeight * 0.2, STEEL, frame * shown, SOLID, 3);
    const drive = has('drivetrain');
    if (drive) {
      list.quad(x + carLength * 0.12, y + carHeight * 0.4, carLength * 0.26, carHeight * 0.26, EMBER, drive * shown, SOLID, 3);
      if (glow) list.quad(x, y + carHeight * 0.1, carLength * 0.5, carHeight * 0.8, EMBER, 0.3 * drive * shown * glow, GLOW);
    }
    const body = has('body');
    if (body) {
      const painted = has('paint');
      const colour: Rgb = [0, 1, 2].map((c) => PRIMER[c]! + (paint[c]! - PRIMER[c]!) * painted) as unknown as Rgb;
      const grow = 0.7 + 0.3 * body;
      list.quad(x - carLength * 0.5 * grow, y + carHeight * 0.18, carLength * grow, carHeight * 0.5, colour, body * shown, SOLID, carHeight * 0.18);
      list.quad(x - carLength * 0.26 * grow, y - carHeight * 0.1, carLength * 0.46 * grow, carHeight * 0.34, colour, body * shown, SOLID, carHeight * 0.16);
      list.quad(x - carLength * 0.2, y - carHeight * 0.04, carLength * 0.34, carHeight * 0.2, BACKGROUND, 0.6 * body * shown, SOLID, carHeight * 0.08);
      if (glow && painted > 0 && painted < 1) list.quad(x - carLength * 0.8, y - carHeight * 0.6, carLength * 1.6, carHeight * 2, paint, 0.45 * glow * Math.sin(Math.PI * painted), GLOW);
    }
    const wheels = has('wheels');
    if (wheels) {
      const r = carHeight * 0.24 * (0.5 + 0.5 * wheels);
      for (const side of [-0.32, 0.3]) {
        list.quad(x + carLength * side - r, y + carHeight * 0.74 - r, 2 * r, 2 * r, TYRE, wheels * shown, SOLID, r);
        list.quad(x + carLength * side - r * 0.4, y + carHeight * 0.74 - r * 0.4, r * 0.8, r * 0.8, HUB, wheels * shown, SOLID, r * 0.4);
      }
    }
    const checked = has('inspection');
    if (checked) list.quad(x - 3, y - carHeight * 0.32, 6, 6, GO, checked * shown, SOLID, 3);
    const polish = has('polish');
    if (polish && body) list.quad(x - carLength * 0.38, y + carHeight * 0.24, carLength * 0.5, 2, WHITE, 0.7 * polish * shown, SOLID, 1);
    const lights = has('lights');
    if (lights) {
      list.quad(x + carLength * 0.44, y + carHeight * 0.28, 5, 4, WHITE, lights * shown, SOLID, 2);
      if (glow) list.quad(x + carLength * 0.3, y - carHeight * 0.1, carLength * 0.7, carHeight * 0.9, WHITE, 0.35 * lights * shown * glow, GLOW);
    }

    // Sparks where a station is working on this car, at full only.
    if (lavish && dwelling) {
      const j = amounts.findIndex((a) => a > 0 && a < 1);
      if (j >= 0) {
        const colour = kinds[j] === 'paint' ? paint : kinds[j] === 'drivetrain' ? EMBER : ION;
        for (let s = 0; s < 12; s++) {
          const angle = Math.PI * (1.1 + 0.8 * hash(k * 31 + s * 7 + j));
          const speed = slot * (0.5 + hash(k * 17 + s * 13 + j) * 0.9);
          const tt = dwell * 0.9;
          const sx = x + Math.cos(angle) * speed * tt;
          const sy = y + Math.sin(angle) * speed * tt + slot * 0.9 * tt * tt;
          const fade = (1 - dwell) * shown;
          list.quad(sx - 1.5, sy - 1.5, 3, 3, WHITE, fade, SOLID, 1.5);
          list.quad(sx - 7, sy - 7, 14, 14, colour, 0.6 * fade, GLOW);
        }
      }
    }
  }
}
