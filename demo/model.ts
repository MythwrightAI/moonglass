// The demo's line as one model: its time, the stations and what each is set to, what has been built, and what the
// viewports report. The Line panel keeps the run's own options (speed, paused, tier, theme) by label, as an immediate
// panel does; everything a property grid or a table shows is read from here, so they never hold a copy.

import type { Row, TableSource } from '../src/core/windowed.ts';
import type { TransportModel } from '../src/core/transport.ts';
import type { ImmediatePanel } from '../src/core/immediate.ts';
import type { Path } from '../src/core/tiers.ts';
import { built, PAINT_NAMES, paintOf, START, STATION_KINDS, STATION_NAMES, stepped } from './line/scene.ts';
import type { StationKind } from './line/scene.ts';

/** Steps of the line a second at speed 1. */
export const RATE = 0.12;

export interface StationSettings {
  crew: number;
  lamp: boolean;
  /** Seconds of work a car, as the planner set it; only shown. */
  cycle: number;
}

type Heard = () => void;

export class LineModel {
  /** The line's time, in steps; the picture is a function of it alone. */
  time = 0;
  /** The furthest time reached, so the timeline can go back and forward over what was run. */
  furthest = 0;
  kinds: StationKind[] = STATION_KINDS.slice(0, 5);
  readonly settings = new Map<StationKind, StationSettings>(STATION_KINDS.map((kind, i) => [kind, { crew: 2 + (i % 3), lamp: true, cycle: 40 + i * 6 }]));
  slowHeld = false;
  /** Where each station's card stands on the floor plan, in its units. */
  readonly floor = new Map<StationKind, { x: number; y: number }>(STATION_KINDS.map((kind, i) => [kind, { x: 40 + (i % 4) * 220, y: 40 + Math.floor(i / 4) * 170 }]));
  readonly stats = { path: 'opening' as Path | 'opening', detail: '', frameMs: 0, headroom: 1, built: 0 };
  /** Frame cost samples (ms) and cars built, a sample each quarter second while the line runs. */
  readonly frameSamples: number[] = [];
  readonly builtSamples: number[] = [];
  private heard = new Set<Heard>();
  private readonly panel: ImmediatePanel;

  constructor(panel: ImmediatePanel) {
    this.panel = panel;
  }

  playing(): boolean {
    return !this.panel.state.get('paused', false) && this.speed() > 0;
  }

  speed(): number {
    return this.panel.state.get('speed', 3);
  }

  /** The speed the line runs at now: a fifth of it while slow motion is held. */
  runningSpeed(): number {
    return this.speed() * (this.slowHeld ? 0.2 : 1);
  }

  /** Moves the line on by `dt` real seconds, while it plays. */
  advance(dt: number): void {
    if (!this.playing()) return;
    this.time += dt * this.runningSpeed() * RATE;
    this.furthest = Math.max(this.furthest, this.time);
  }

  /** Goes to `time` on the line (the timeline scrubbed, a step). */
  seek(time: number): void {
    this.time = Math.max(0, time);
    this.furthest = Math.max(this.furthest, this.time);
    this.tell();
  }

  setting(kind: StationKind): StationSettings {
    return this.settings.get(kind)!;
  }

  change(kind: StationKind, change: Partial<StationSettings>): void {
    Object.assign(this.setting(kind), change);
    this.tell();
  }

  /** Moves a station's card on the floor plan; `done` once let go. */
  place(kind: StationKind, x: number, y: number): void {
    this.floor.set(kind, { x, y });
    this.tell();
  }

  /** Cars built by now. */
  built(): number {
    return built(this.time);
  }

  /** Samples what the viewport said, a quarter second apart. */
  sample(frameMs: number): void {
    this.frameSamples.push(frameMs);
    this.builtSamples.push(this.built());
    for (const list of [this.frameSamples, this.builtSamples]) if (list.length > 120) list.shift();
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  tell(): void {
    for (const one of this.heard) one();
  }
}

/** The line as a transport drives it: play and pause, a step either way, the speeds, and the timeline of what ran. */
export function transportOf(line: LineModel, panel: ImmediatePanel): TransportModel {
  return {
    playing: () => line.playing(),
    play: (on) => {
      if (on && line.speed() === 0) panel.state.set('speed', 1);
      panel.state.set('paused', !on);
    },
    step: () => {
      panel.state.set('paused', true);
      line.seek(Math.floor(line.time) + 1);
    },
    back: () => {
      panel.state.set('paused', true);
      line.seek(Math.max(0, Math.ceil(line.time) - 1));
    },
    speeds: [0.5, 1, 3, 10],
    speed: () => line.speed(),
    setSpeed: (speed) => panel.state.set('speed', speed),
    timeline: {
      from: () => 0,
      to: () => line.furthest,
      at: () => line.time,
      seek: (at, done) => {
        if (!done) panel.state.set('paused', true);
        line.seek(at);
      },
      label: (at) => `${built(at)} built`,
      step: 0.01,
    },
    listen: (heard) => {
      const a = line.listen(heard);
      const b = panel.state.listen(heard);
      return () => {
        a();
        b();
      };
    },
  };
}

/** The `index`th car to leave a line of `slots` slots: which it is (`k`, as the scene numbers cars) and its paint. */
export function carOf(index: number, slots: number): { k: number; id: string; paint: string } {
  const k = START + index + 1 - slots;
  return { k, id: carId(k), paint: PAINT_NAMES[paintOf(k)]! };
}

/** A car's name, from its number on the line. */
export const carId = (k: number): string => `VF-${String(20000 + k).padStart(5, '0')}`;

/** The cars built, as a log: one row a car, newest last, read from the line's time so a rewind takes rows away. */
export function logOf(line: LineModel): TableSource {
  return {
    fields: [
      { id: 'car', name: 'Car', width: 100 },
      { id: 'paint', name: 'Paint', width: 90 },
      { id: 'step', name: 'Left at step', width: 110, kind: 'number' },
      { id: 'stations', name: 'Stations', width: 90, kind: 'number' },
    ],
    count: () => line.built(),
    stands: () => 'here',
    read(from, to) {
      const rows: Row[] = [];
      for (let i = from; i < to; i++) {
        const car = carOf(i, line.kinds.length + 2);
        rows.push({ car: car.id, paint: car.paint, step: START + i + 1, stations: line.kinds.length });
      }
      return rows;
    },
    listen: (heard) => line.listen(heard),
  };
}

/** Where car `k` is on the line now, in slots, and how many stations' parts it has. */
export function whereIs(line: LineModel, k: number): { slot: number; parts: number } {
  const u = stepped(line.time + START) - k;
  const parts = line.kinds.filter((_, j) => u > j + 1 + 1e-6).length;
  return { slot: u, parts };
}

export const stationName = (kind: StationKind): string => STATION_NAMES[kind];
