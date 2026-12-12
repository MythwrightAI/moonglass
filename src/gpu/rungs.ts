// The ladder's pure parts (decision 0008): which rungs are tried and in what order, the rung a capability report
// comes to, the sentences that say why each rung above was passed, which rungs a shader can run on, and the line an
// app shows ("WebGPU · full"). Nothing here touches a browser, so all of it is tested with stand-ins.

import { askedPath, PATH_NAMES, RUNGS } from '../canvas/ladder.ts';
import type { Path, Tier } from '../core/tiers.ts';

/** A rung of the ladder: the graphics API a device is on. The same names as the tiers' `Path`. */
export type Rung = Path;
export { RUNGS };
export const RUNG_NAMES = PATH_NAMES;

/** Why a rung was not taken, as a word a test or an app can switch on; `rungSaid` makes it a sentence. */
export type MissKind =
  | 'no-api' // WebGPU: no `navigator.gpu` (or not a secure context)
  | 'no-adapter' // WebGPU: no adapter offered
  | 'no-device' // WebGPU: the adapter refused a device
  | 'missing-features' // WebGPU: the adapter lacks a feature the app asked for
  | 'no-context' // the canvas gave no context of the rung's kind
  | 'taken' // the canvas already holds another kind of context
  | 'no-shader' // none of the app's shaders, or not all, can run on the rung
  | 'above-asked' // passed over: a lower rung was asked for
  | 'not-preferred'; // passed over: the app prefers a lower rung

export interface Miss {
  rung: Rung;
  kind: MissKind;
  /** What the browser said, or the names the sentence lists (features, shaders, the address's key). */
  detail?: string;
}

/** What the browser offers on each rung: `true` where the rung opens, a miss where not. */
export type CapabilityReport = Partial<Record<Rung, true | Omit<Miss, 'rung'>>>;

export interface LadderAsk {
  /** The rung to start from: the top one where none is said. A rung above it is passed as `not-preferred`. */
  prefer?: Rung;
  /** The lowest rung the app accepts: below it, nothing is acquired and the reasons are thrown. */
  require?: Rung;
  /** A rung forced (by the address, `?gpu=`, or a setting): the climb starts there, said as asked for. */
  force?: Rung | null;
  /** Where the force came from, for the sentence: `the address (?gpu=webgl2)` where it was the address. */
  forcedBy?: string;
}

/** The rungs to try, in order: from the forced rung (else the preferred, else the top) down to `require`. */
export function climbOrder(ask: LadderAsk = {}): Rung[] {
  const start = RUNGS.indexOf(ask.force ?? ask.prefer ?? 'webgpu');
  const end = RUNGS.indexOf(ask.require ?? 'canvas2d');
  return RUNGS.slice(Math.max(0, start), end + 1);
}

/** The rungs above where the climb starts, each with why it was passed over. */
export function passedOver(ask: LadderAsk = {}): Miss[] {
  const start = RUNGS.indexOf(ask.force ?? ask.prefer ?? 'webgpu');
  return RUNGS.slice(0, Math.max(0, start)).map((rung) =>
    ask.force ? { rung, kind: 'above-asked', detail: ask.forcedBy } : { rung, kind: 'not-preferred' },
  );
}

/** One miss as a sentence, without the rung's name: `this browser offers no WebGPU (navigator.gpu is not there)`. */
export function missSaid(miss: Omit<Miss, 'rung'> & { rung?: Rung }): string {
  const name = miss.rung ? RUNG_NAMES[miss.rung] : 'this rung';
  switch (miss.kind) {
    case 'no-api':
      return 'this browser offers no WebGPU (navigator.gpu is not there, or the page is not a secure context)';
    case 'no-adapter':
      return 'WebGPU offered no adapter (no GPU it will use here, or it is turned off)';
    case 'no-device':
      return `the adapter refused a device${miss.detail ? `: ${miss.detail}` : ''}`;
    case 'missing-features':
      return `the adapter lacks ${miss.detail ?? 'a feature the app asked for'}`;
    case 'no-context':
      return `the canvas gave no ${name} context (not offered here, or turned off)${miss.detail ? `: ${miss.detail}` : ''}`;
    case 'taken':
      return `the canvas already holds ${miss.detail ? `a ${miss.detail}` : 'another kind of'} context; give the ladder a fresh canvas`;
    case 'no-shader':
      return `the app's shaders cannot run on it (${miss.detail ?? 'none has a form for it'})`;
    case 'above-asked':
      return `passed over: a lower rung was asked for${miss.detail ? ` in ${miss.detail}` : ''}`;
    case 'not-preferred':
      return 'passed over: the app prefers a lower rung';
  }
}

/** A miss as `WebGPU: …`. */
export function rungSaid(miss: Miss): string {
  return `${RUNG_NAMES[miss.rung]}: ${missSaid(miss)}`;
}

/** Why the device is on `rung`: the sentence an app shows beside its info line. */
export function reasonOf(rung: Rung, missed: readonly Miss[], ask: LadderAsk = {}): string {
  const name = RUNG_NAMES[rung];
  if (ask.force === rung) return `${name}, asked for in ${ask.forcedBy ?? 'the app'}`;
  const real = missed.filter((one) => one.kind !== 'not-preferred' && one.kind !== 'above-asked');
  if (!missed.length) return `${name}, the top rung`;
  if (!real.length) return `${name}, the rung the app prefers`;
  return `${name}, since ${real.map(rungSaid).join('; ')}`;
}

/** What is thrown when no rung at or above `require` opens. */
export function refusalOf(missed: readonly Miss[], ask: LadderAsk = {}): string {
  const lowest = RUNG_NAMES[ask.require ?? 'canvas2d'];
  return `No rung down to ${lowest} opened here: ${missed.map(rungSaid).join('; ')}. ${
    ask.require && ask.require !== 'canvas2d' ? `The app needs ${lowest} or better; another browser or machine may offer it.` : 'Try another browser.'
  }`;
}

export interface Chosen {
  rung: Rung;
  missed: Miss[];
  reason: string;
}

/**
 * The rung a capability report comes to, for an app that probed its own way (or a test). `acquire` reaches the same
 * answer by trying each rung in turn, since a rung cannot be probed without opening it. Throws `refusalOf` where none
 * at or above `require` opens; a rung the report leaves out is taken as not offered.
 */
export function chooseRung(report: CapabilityReport, ask: LadderAsk = {}, shaders: readonly ShaderForms[] = []): Chosen {
  const missed = passedOver(ask);
  for (const rung of climbOrder(ask)) {
    const lacking = shadersLacking(shaders, rung);
    if (lacking) {
      missed.push({ rung, kind: 'no-shader', detail: lacking });
      continue;
    }
    const said = report[rung] ?? { kind: 'no-context' as const };
    if (said === true) return { rung, missed, reason: reasonOf(rung, missed, ask) };
    missed.push({ rung, ...said });
  }
  throw new Error(refusalOf(missed, ask));
}

/** The rung forced in an address: `?gpu=webgl2` (or the older `?path=`, which the line and three.js read too). */
export function askedRung(search: string): Rung | null {
  return askedPath(search);
}

/** The forms a shader is written in, as far as the ladder cares: which rungs it can run on. */
export interface ShaderForms {
  name: string;
  wgsl?: string;
  glsl?: string;
  canvas2d?: unknown;
}

/** The rungs a shader can run on: WebGPU with WGSL, WebGL2 with GLSL ES 3.0, the 2D canvas with a 2D form. */
export function runsOn(shader: ShaderForms): Rung[] {
  return RUNGS.filter((rung) => formOf(shader, rung) !== undefined);
}

export function formOf(shader: ShaderForms, rung: Rung): unknown {
  return rung === 'webgpu' ? shader.wgsl : rung === 'webgl2' ? shader.glsl : shader.canvas2d;
}

/** The shaders that cannot run on `rung`, named, or `null` where all can. */
export function shadersLacking(shaders: readonly ShaderForms[], rung: Rung): string | null {
  const lacking = shaders.filter((one) => formOf(one, rung) === undefined).map((one) => one.name);
  if (!lacking.length) return null;
  const form = rung === 'webgpu' ? 'WGSL' : rung === 'webgl2' ? 'GLSL' : '2D form';
  return `${lacking.join(', ')} ${lacking.length === 1 ? 'has' : 'have'} no ${form}`;
}

/** Why a shader cannot run on the rung a device is on, for the error a pass throws. */
export function cannotRun(shader: ShaderForms, rung: Rung): string {
  const form = rung === 'webgpu' ? 'WGSL' : rung === 'webgl2' ? 'GLSL ES 3.0' : 'canvas2d form';
  const on = runsOn(shader).map((one) => RUNG_NAMES[one]);
  return `The shader ${shader.name} has no ${form}, so it cannot run on ${RUNG_NAMES[rung]}${
    on.length ? ` (it runs on ${on.join(' and ')})` : ''
  }. Give it one, or pass it in acquire's \`shaders\` so the ladder skips this rung.`;
}

/** The info line an app shows, `WebGPU · full`: the rung, and the tier drawn on it. */
export function lineOf(rung: Rung, tier: Tier): string {
  return `${RUNG_NAMES[rung]} · ${tier}`;
}

/**
 * The bindings a full-screen pass gives its WGSL, in order: the uniforms at 0 (where it has any), its sampler at 1,
 * each input at 2 and on. The GLSL form reads the uniform block `U` and the samplers `input0`, `input1`, ….
 */
export function bindingsOf(inputs: number, uniforms: number): string[] {
  const said = uniforms > 0 ? ['@binding(0) var<uniform> u: U'] : [];
  if (inputs > 0) said.push('@binding(1) var s: sampler');
  for (let i = 0; i < inputs; i += 1) said.push(`@binding(${2 + i}) var input${i}: texture_2d<f32>`);
  return said;
}

/** Bytes a uniform buffer of `floats` takes: whole 16-byte rows, at least one (WebGPU's and std140's alignment). */
export function uniformBytes(floats: number): number {
  return Math.max(16, Math.ceil((floats * 4) / 16) * 16);
}

/** Bytes a row of a read-back takes on WebGPU: whole multiples of 256. */
export function paddedRow(width: number): number {
  return Math.ceil((width * 4) / 256) * 256;
}
