// An image editor's model as plain data: layers (order, visibility, opacity, blend, offset) and the adjustments made
// to the whole picture, turned into what a 2D canvas draws with (a filter, a warmth wash, a vignette), and the
// histogram of a picture's pixels. The image template draws it (src/templates/image/).

export type Blend = 'normal' | 'multiply' | 'screen' | 'overlay' | 'soft-light' | 'lighten' | 'darken';
export const BLENDS: readonly Blend[] = ['normal', 'multiply', 'screen', 'overlay', 'soft-light', 'lighten', 'darken'];

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  /** 0 to 1. */
  opacity: number;
  blend: Blend;
  /** Where its pixels sit, moved by the Move tool. */
  x: number;
  y: number;
}

export interface Adjustments {
  /** -100 to 100: a straight lift or drop of the light. */
  brightness: number;
  /** Stops: +1 doubles the light. */
  exposure: number;
  /** -100 to 100. */
  contrast: number;
  /** -100 to 100; -100 is grey. */
  saturation: number;
  /** Degrees round the colour wheel. */
  hue: number;
  /** -100 (cool) to 100 (warm). */
  warmth: number;
  /** A blur's radius in the picture's pixels. */
  blur: number;
  /** 0 to 100: how dark the corners go. */
  vignette: number;
  /** -100 to 100: saturation that lifts the dull colours most and leaves the strong ones be. */
  vibrance: number;
  /** Levels: the input black and white points, 0 to 255 (0 and 255 change nothing). */
  levelsBlack: number;
  levelsWhite: number;
  /** A simple curve, -100 to 100: the midtones lifted (positive) or lowered, the ends kept. */
  curve: number;
}

export const NEUTRAL: Adjustments = { brightness: 0, exposure: 0, contrast: 0, saturation: 0, hue: 0, warmth: 0, blur: 0, vignette: 0, vibrance: 0, levelsBlack: 0, levelsWhite: 255, curve: 0 };

export function isNeutral(adjust: Adjustments): boolean {
  return (Object.keys(NEUTRAL) as (keyof Adjustments)[]).every((key) => adjust[key] === NEUTRAL[key]);
}

const fixed = (n: number) => Number(n.toFixed(3));

/** The CSS filter the adjustments come to (a 2D canvas's `filter`, or an element's); `none` when nothing is changed. */
export function filterOf(adjust: Adjustments, scale = 1): string {
  const parts: string[] = [];
  if (adjust.brightness) parts.push(`brightness(${fixed(1 + adjust.brightness / 100)})`);
  if (adjust.exposure) parts.push(`brightness(${fixed(2 ** adjust.exposure)})`);
  if (adjust.contrast) parts.push(`contrast(${fixed(1 + adjust.contrast / 100)})`);
  if (adjust.saturation) parts.push(`saturate(${fixed(1 + adjust.saturation / 100)})`);
  if (adjust.hue) parts.push(`hue-rotate(${fixed(adjust.hue)}deg)`);
  if (adjust.blur) parts.push(`blur(${fixed(adjust.blur * scale)}px)`);
  return parts.length ? parts.join(' ') : 'none';
}

/** Whether the adjustments need the pixel pass (`tone`): the ones a CSS filter has no word for. */
export function needsTone(adjust: Adjustments): boolean {
  return adjust.vibrance !== 0 || adjust.levelsBlack !== 0 || adjust.levelsWhite !== 255 || adjust.curve !== 0;
}

/**
 * The pixel pass, in place on RGBA pixels: levels (the black and white points stretched to the ends), the curve (a
 * gamma that lifts or lowers the midtones and keeps the ends), then vibrance (more saturation the duller a pixel is).
 */
export function tone(rgba: Uint8ClampedArray | number[], adjust: Adjustments): void {
  const black = Math.max(0, Math.min(254, adjust.levelsBlack));
  const white = Math.max(black + 1, Math.min(255, adjust.levelsWhite));
  const gamma = 2 ** (-adjust.curve / 100);
  // One table for levels and the curve together, the same for each channel.
  const table = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v += 1) {
    const level = Math.min(1, Math.max(0, (v - black) / (white - black)));
    table[v] = Math.round(level ** gamma * 255);
  }
  const vibrance = adjust.vibrance / 100;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    let r = table[rgba[i]!]!;
    let g = table[rgba[i + 1]!]!;
    let b = table[rgba[i + 2]!]!;
    if (vibrance) {
      const most = Math.max(r, g, b);
      const least = Math.min(r, g, b);
      const dull = 1 - (most - least) / 255;
      const k = vibrance * dull;
      const grey = (r + g + b) / 3;
      r = grey + (r - grey) * (1 + k);
      g = grey + (g - grey) * (1 + k);
      b = grey + (b - grey) * (1 + k);
    }
    rgba[i] = Math.max(0, Math.min(255, Math.round(r)));
    rgba[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    rgba[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
}

/** The wash warmth lays over the picture (soft light): orange for warm, blue for cool; none at 0. */
export function warmthOf(adjust: Adjustments): { colour: string; alpha: number } | null {
  if (!adjust.warmth) return null;
  return { colour: adjust.warmth > 0 ? '#ff9a3c' : '#3c8cff', alpha: fixed((Math.abs(adjust.warmth) / 100) * 0.45) };
}

/** A layer moved `by` places in a list drawn top first (-1 is up, toward the top), held to the list's ends. */
export function moveLayer(layers: readonly Layer[], id: string, by: number): Layer[] {
  const at = layers.findIndex((one) => one.id === id);
  if (at < 0) return [...layers];
  const to = Math.max(0, Math.min(layers.length - 1, at + by));
  if (to === at) return [...layers];
  const out = layers.filter((one) => one.id !== id);
  out.splice(to, 0, layers[at]!);
  return out;
}

/** A layer with some of its settings changed. */
export function changeLayer(layers: readonly Layer[], id: string, change: Partial<Omit<Layer, 'id'>>): Layer[] {
  return layers.map((one) => (one.id === id ? { ...one, ...change } : one));
}

/** The counts of each channel's values (and the light, Rec. 709) in `bins` bins, from RGBA pixels. */
export function histogramOf(rgba: ArrayLike<number>, bins = 64): { r: number[]; g: number[]; b: number[]; light: number[] } {
  const made = () => new Array<number>(bins).fill(0);
  const out = { r: made(), g: made(), b: made(), light: made() };
  const bin = (v: number) => Math.min(bins - 1, Math.floor((v / 256) * bins));
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3]! === 0) continue;
    const [r, g, b] = [rgba[i]!, rgba[i + 1]!, rgba[i + 2]!];
    out.r[bin(r)]! += 1;
    out.g[bin(g)]! += 1;
    out.b[bin(b)]! += 1;
    out.light[bin(0.2126 * r + 0.7152 * g + 0.0722 * b)]! += 1;
  }
  return out;
}
