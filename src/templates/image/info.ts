// The image editor template as data: its panels, its dock, its options. Its parts are in index.tsx.

import { dock, group, split } from '../../core/dock.ts';
import type { TemplateInfo, TemplateOptions } from '../../core/templates.ts';

export const TOOL_IDS = ['move', 'marquee', 'brush', 'eraser', 'eyedropper', 'hand', 'zoom'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export interface ImageOptions extends TemplateOptions {
  /** The document: its file name and size in pixels. */
  document: { name: string; width: number; height: number };
  /** The tools in the rail, by id, in order. */
  tools: string[];
  /** The colours offered beside the brush. */
  swatches: string[];
  /** Whether the sample picture's layers are there at the start; a blank document where not. */
  sample: boolean;
}

export const imageInfo: TemplateInfo<ImageOptions> = {
  id: 'image-editor',
  name: 'Image editor',
  description: 'A layered image editor: canvas with zoom and pan, tools, layers, adjustments that change the picture, and history.',
  words: ['image editor', 'photo editor', 'image', 'photo', 'raster', 'paint', 'painting', 'layers', 'photoshop', 'gimp', 'retouch', 'canvas', 'picture', 'drawing'],
  panels: [
    { id: 'canvas', title: 'Canvas', kind: 'viewport', home: 'main' },
    { id: 'adjustments', title: 'Adjustments', kind: 'sliders', home: 'upper' },
    { id: 'properties', title: 'Properties', kind: 'props', home: 'upper' },
    { id: 'layers', title: 'Layers', kind: 'layers', home: 'lower' },
    { id: 'history', title: 'History', kind: 'list', home: 'lower' },
  ],
  chrome: { bar: true, tools: true, options: true },
  defaults: {
    title: 'Untitled',
    document: { name: 'harbour-dusk.psd', width: 1600, height: 1000 },
    tools: [...TOOL_IDS],
    swatches: ['#f4efe6', '#1b1f2a', '#ff6b4a', '#ffc94a', '#4ad6ff', '#7a5cff', '#3ecf8e'],
    sample: true,
  },
  dock: () => dock(split('s-main', 'row', { secondPx: 310 }, group('main', ['canvas']), split('s-side', 'column', { ratio: 0.52 }, group('upper', ['adjustments', 'properties']), group('lower', ['layers', 'history'])))),
};
