// The image editor template as data: its panels, its dock, its options. Its parts are in index.tsx.

import { dock, group, split } from '../../core/dock.ts';
import type { TemplateInfo, TemplateOptions } from '../../core/templates.ts';

/** Every tool the template has, in the rail's order; `tools` chooses which are there. */
export const TOOL_IDS = ['move', 'marquee', 'lasso', 'wand', 'crop', 'brush', 'eraser', 'shapes', 'text', 'eyedropper', 'hand', 'zoom'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

/** Each tool's name and key, as image editors key them. */
export const TOOLS: Readonly<Record<ToolId, { name: string; key: string }>> = {
  move: { name: 'Move', key: 'v' },
  marquee: { name: 'Marquee', key: 'm' },
  lasso: { name: 'Lasso', key: 'l' },
  wand: { name: 'Magic wand', key: 'w' },
  crop: { name: 'Crop', key: 'c' },
  brush: { name: 'Brush', key: 'b' },
  eraser: { name: 'Eraser', key: 'e' },
  shapes: { name: 'Shapes', key: 'u' },
  text: { name: 'Text', key: 't' },
  eyedropper: { name: 'Eyedropper', key: 'i' },
  hand: { name: 'Hand', key: 'h' },
  zoom: { name: 'Zoom', key: 'z' },
};

/**
 * The tool in hand once a crop is applied, so that the picture is seen as it was cropped: the one `before` Crop was chosen,
 * else Move, else the first there is; null where the rail has Crop alone.
 */
export function toolAfterCrop(tools: readonly string[], before: string | null): string | null {
  const others = tools.filter((one) => one !== 'crop');
  return [before, 'move'].find((one) => one !== null && others.includes(one)) ?? others[0] ?? null;
}

/** Every adjustment the template has, in the panel's order; `adjustments` chooses which show. */
export const ADJUSTMENT_IDS = ['brightness', 'contrast', 'exposure', 'saturation', 'hue', 'temperature', 'vibrance', 'levels', 'curves', 'blur', 'vignette'] as const;
export type AdjustmentId = (typeof ADJUSTMENT_IDS)[number];

/** The shapes the Shapes tool draws. */
export const SHAPES = ['rectangle', 'ellipse', 'line'] as const;
export type ShapeKind = (typeof SHAPES)[number];

export interface ImageOptions extends TemplateOptions {
  /** The document: its name and size in pixels. */
  document: { name: string; width: number; height: number };
  /**
   * The tools in the rail, by id, in order: any of move, marquee, lasso, wand (Magic wand), crop, brush, eraser,
   * shapes, text, eyedropper, hand, zoom; an id it does not know is left out, and none is every tool.
   */
  tools: string[];
  /**
   * The adjustments shown, by id, in order: any of brightness, contrast, exposure, saturation, hue, temperature,
   * vibrance, levels, curves (a simple midtone curve), blur, vignette. Only those listed show; `[]` is none.
   */
  adjustments: string[];
  /** The shapes the Shapes tool offers, of rectangle, ellipse and line; none is all three. */
  shapes: string[];
  /** The colours offered beside the brush. */
  swatches: string[];
  /** Whether the sample picture's layers are there at the start; a blank document where not. */
  sample: boolean;
}

export const imageInfo: TemplateInfo<ImageOptions> = {
  id: 'image-editor',
  name: 'Image editor',
  description: 'A layered image editor: canvas with zoom and pan, tools (selections, lasso, magic wand, crop, brush, shapes, text), layers, adjustments that change the picture, and history.',
  words: ['image editor', 'photo editor', 'image', 'photo', 'raster', 'paint', 'painting', 'layers', 'photoshop', 'gimp', 'retouch', 'canvas', 'picture', 'drawing', 'crop', 'lasso', 'magic wand'],
  panels: [
    { id: 'canvas', title: 'Canvas', kind: 'viewport', home: 'main' },
    { id: 'adjustments', title: 'Adjustments', kind: 'sliders', home: 'upper' },
    { id: 'properties', title: 'Properties', kind: 'props', home: 'upper' },
    { id: 'layers', title: 'Layers', kind: 'layers', home: 'lower' },
    { id: 'history', title: 'History', kind: 'list', home: 'lower' },
  ],
  chrome: { bar: true, tools: true, options: true },
  choices: { tools: TOOL_IDS, adjustments: ADJUSTMENT_IDS, shapes: SHAPES },
  defaults: {
    title: 'Untitled',
    document: { name: 'harbour-dusk', width: 1600, height: 1000 },
    tools: [...TOOL_IDS],
    adjustments: ['exposure', 'contrast', 'saturation', 'hue', 'temperature', 'blur', 'vignette'],
    shapes: [...SHAPES],
    swatches: ['#f4efe6', '#1b1f2a', '#ff6b4a', '#ffc94a', '#4ad6ff', '#7a5cff', '#3ecf8e'],
    sample: true,
  },
  main: 'canvas',
  dock: () => dock(split('s-main', 'row', { secondPx: 310 }, group('main', ['canvas']), split('s-side', 'column', { ratio: 0.52 }, group('upper', ['adjustments', 'properties']), group('lower', ['layers', 'history'])))),
};
