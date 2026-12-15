// What a person changes of a backdrop by its own small panel (decision 0179), pure: the scene drawn, and of each scene
// its density and speed, its wind or hue, its palette, and the tier it is drawn at. It is laid over what the app says and
// kept on the machine; another scene picked in the app's own setting afterwards is the person's later word, and stands.

import type { Palette } from './flowers.ts';
import { FLOWERS_DEFAULTS, PALETTES } from './flowers.ts';
import { BUBBLES_DEFAULTS } from './bubbles.ts';
import { RAIN_DEFAULTS } from './rain.ts';
import { SNOW_DEFAULTS } from './snow.ts';
import type { Tier } from './tiers.ts';
import { TIERS } from './tiers.ts';

export type BackdropName = 'bubbles' | 'flowers' | 'snow' | 'rain';
export const BACKDROP_NAMES: readonly BackdropName[] = ['bubbles', 'flowers', 'snow', 'rain'];

export type KnobId = 'density' | 'speed' | 'hue' | 'wind';
export interface Knob {
  id: KnobId;
  name: string;
  least: number;
  most: number;
  step: number;
}

const DENSITY: Knob = { id: 'density', name: 'Density', least: 0, most: 3, step: 0.1 };
const SPEED: Knob = { id: 'speed', name: 'Speed', least: 0, most: 3, step: 0.1 };
const HUE: Knob = { id: 'hue', name: 'Hue', least: 0, most: 360, step: 5 };
const WIND: Knob = { id: 'wind', name: 'Wind', least: -0.2, most: 0.2, step: 0.01 };

const PLAIN: Readonly<Record<BackdropName, Readonly<Partial<Record<string, unknown>>>>> = { bubbles: { ...BUBBLES_DEFAULTS }, flowers: { ...FLOWERS_DEFAULTS }, snow: { ...SNOW_DEFAULTS }, rain: { ...RAIN_DEFAULTS } };

export const isBackdropName = (name: unknown): name is BackdropName => BACKDROP_NAMES.includes(name as BackdropName);

/** What a scene has to turn: a hue for bubbles, a wind for what falls. An app's own scene has none known here. */
export function knobsOf(scene: string): readonly Knob[] {
  return scene === 'bubbles' ? [DENSITY, SPEED, HUE] : isBackdropName(scene) ? [DENSITY, SPEED, WIND] : [];
}

/** What is changed of one scene. */
export type SceneChange = Partial<Record<KnobId, number>> & { palette?: Palette };

export interface BackdropSet {
  /** Another scene than the app's, and which of the app's it was chosen over. */
  scene?: { name: BackdropName; over: string };
  /** The tier the backdrop alone is drawn at. */
  tier?: Tier;
  scenes?: Partial<Record<BackdropName, SceneChange>>;
}

/** The scene drawn, where the app says `own`. */
export function sceneSaid(set: BackdropSet, own: string): string {
  return set.scene?.over === own ? set.scene.name : own;
}

/** The scene chosen: the app's own chosen again is no change. */
export function withScene(set: BackdropSet, name: BackdropName, own: string): BackdropSet {
  const { scene: _was, ...rest } = set;
  return name === own ? rest : { ...rest, scene: { name, over: own } };
}

/** The tier chosen, or the app's again. */
export function withTier(set: BackdropSet, tier: Tier | null): BackdropSet {
  const { tier: _was, ...rest } = set;
  return tier ? { ...rest, tier } : rest;
}

export function withChange(set: BackdropSet, name: BackdropName, change: SceneChange): BackdropSet {
  return { ...set, scenes: { ...set.scenes, [name]: { ...set.scenes?.[name], ...change } } };
}

/** Whether anything is changed from what the app says. */
export function isChanged(set: BackdropSet, own: string | null): boolean {
  return Boolean(set.tier || (set.scene && (own === null || set.scene.over === own)) || Object.values(set.scenes ?? {}).some((one) => one && Object.keys(one).length));
}

/** What another scene takes of the app's own options: where it keeps clear, its ground and its seed. */
const SHARED = ['keepClear', 'clearMargin', 'ground', 'seed'] as const;

/** The options `name` is drawn with, where the app draws `own` with `options`. */
export function optionsLaid(set: BackdropSet, name: BackdropName, own: string, options: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const from = name === own ? { ...options } : Object.fromEntries(SHARED.filter((one) => options[one] !== undefined).map((one) => [one, options[one]]));
  return { ...from, ...set.scenes?.[name] };
}

/** A knob's value as it is drawn: changed, the app's, or the scene's own. */
export function knobValue(options: Readonly<Record<string, unknown>>, name: BackdropName, id: KnobId | 'palette'): number | string {
  return (options[id] ?? PLAIN[name][id] ?? 0) as number | string;
}

/** What was kept, read again: anything in it that is not known is left out. */
export function readBackdropSet(kept: string | null | undefined): BackdropSet {
  let read: unknown;
  try {
    read = JSON.parse(kept ?? '');
  } catch {
    return {};
  }
  if (!read || typeof read !== 'object') return {};
  const { scene, tier, scenes } = read as { scene?: { name?: unknown; over?: unknown }; tier?: unknown; scenes?: Record<string, Record<string, unknown>> };
  const out: BackdropSet = {};
  if (scene && isBackdropName(scene.name) && typeof scene.over === 'string') out.scene = { name: scene.name, over: scene.over };
  if ((TIERS as readonly unknown[]).includes(tier)) out.tier = tier as Tier;
  for (const name of BACKDROP_NAMES) {
    const said = scenes?.[name];
    if (!said || typeof said !== 'object') continue;
    const change: SceneChange = {};
    for (const { id, least, most } of knobsOf(name)) {
      const value = said[id];
      if (typeof value === 'number' && Number.isFinite(value)) change[id] = Math.min(most, Math.max(least, value));
    }
    if (name === 'flowers' && typeof said.palette === 'string' && Object.hasOwn(PALETTES, said.palette)) change.palette = said.palette as Palette;
    if (Object.keys(change).length) out.scenes = { ...out.scenes, [name]: change };
  }
  return out;
}

/** Where a small panel stands after a move, kept wholly in the window with `gap` round it. */
export function panelPlaced(at: { x: number; y: number }, panel: { width: number; height: number }, width: number, height: number, gap = 8): { x: number; y: number } {
  const within = (value: number, most: number) => Math.round(Math.max(gap, Math.min(most - gap, value)));
  return { x: within(at.x, width - panel.width), y: within(at.y, height - panel.height) };
}

/** What a scene's things are called. */
const THINGS: Readonly<Record<string, string>> = { bubbles: 'bubbles', flowers: 'petals', snow: 'flakes', rain: 'drops' };
const RUNGS: Readonly<Record<string, string>> = { webgpu: 'WebGPU', webgl2: 'WebGL2', canvas2d: '2D canvas' };

/** The line of figures: how it is drawn, the frames in the last second, the script's time a frame, how many things. */
export function figuresSaid(stats: { scene: string; rung: string; tier: string; state: string; rate: number; cpuMs: number; waited: number; sceneStats: { things: number } | null }): string {
  if (stats.rung === 'none') return 'Nothing here can draw it';
  const rung = RUNGS[stats.rung];
  if (!rung || stats.state === 'opening') return 'Opening…';
  const how = `${rung}, ${stats.tier}`;
  if (stats.state !== 'running') return `${how}: ${stats.state === 'off' ? 'off' : 'resting'}`;
  const held = stats.waited ? ` · ${stats.waited} held for the GPU` : '';
  return `${how} · ${stats.rate} fps · ${stats.cpuMs.toFixed(2)} ms${held} · ${stats.sceneStats?.things ?? 0} ${THINGS[stats.scene] ?? 'things'}`;
}
