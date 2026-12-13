// The image editor's state: the document, its layers (data from core/imaging.ts, pixels on a canvas each), the
// adjustments, the brush and the marquee, and the history. A layer's pixels are its base painted again with the
// strokes made on it since, in order, so undo and redo are values: the history keeps the strokes, never whole layers.

import type { MoonGlass } from '../../core/app.ts';
import { History } from '../../core/history.ts';
import type { Adjustments, Layer } from '../../core/imaging.ts';
import { changeLayer, filterOf, moveLayer, NEUTRAL, needsTone, tone, warmthOf } from '../../core/imaging.ts';
import type { Point, Selection } from '../../core/selecting.ts';
import { floodSelection, lassoSelection } from '../../core/selecting.ts';
import { idOf } from '../../core/selection.ts';
import type { ImageOptions } from './info.ts';
import type { ShapeKind } from './info.ts';
import type { Base, TextBase } from './paint.ts';
import { paintBase, paintText } from './paint.ts';

/** The pixels of a stroke's box once it was made. */
export interface Patch {
  layer: string;
  x: number;
  y: number;
  data: ImageData;
}

export interface ImageState {
  layers: Layer[];
  /** What each layer is painted from: a base, the pixels it was copied from, or its text. */
  bases: Record<string, Base | ImageData | TextBase>;
  adjust: Adjustments;
  paint: Patch[];
  /** The crop: the part of the document shown and kept; all of it where none. */
  crop: Rect | null;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Heard = () => void;

const layer = (id: string, name: string, change: Partial<Layer> = {}): Layer => ({ id, name, visible: true, opacity: 1, blend: 'normal', x: 0, y: 0, ...change });

export class ImageModel {
  readonly width: number;
  readonly height: number;
  readonly name: string;
  state: ImageState;
  readonly history: History<ImageState>;
  readonly brush = { size: 36, hardness: 0.6, opacity: 0.85, colour: '#ffc94a', back: '#1b1f2a' };
  /** The selection: a box (the Marquee), a freehand shape (the Lasso) or a flood (the Magic wand). */
  selection: Selection | null = null;
  /** The Magic wand's tolerance, 0 to 255 on each channel. */
  tolerance = 32;
  /** The Shapes tool's shape and its line's width. */
  shape: ShapeKind = 'rectangle';
  /** The Text tool's size in document pixels. */
  textSize = 64;
  /** The crop being set on the canvas, with its Apply and Cancel (the canvas fills these in while it is shown). */
  cropActions: { pending: () => Rect; apply: () => boolean; cancel: () => boolean } | null = null;
  /** The composite, kept until something changes it. */
  readonly composite: HTMLCanvasElement;
  /** Whether the 2D canvas draws a filter itself; where not, the view lays the filter on its element. */
  readonly filters: boolean;
  private canvases = new Map<string, HTMLCanvasElement>();
  private applied = new Map<string, { base: Base | ImageData | TextBase; patches: Patch[] }>();
  private stale = true;
  private next = 1;
  private heard = new Set<Heard>();
  private readonly app: MoonGlass;

  constructor(app: MoonGlass, options: ImageOptions) {
    this.app = app;
    this.width = Math.max(64, Math.min(4096, Math.round(options.document.width)));
    this.height = Math.max(64, Math.min(4096, Math.round(options.document.height)));
    this.name = options.document.name;
    const layers = options.sample ? [layer('beam', 'Lamp beam', { blend: 'screen', opacity: 0.8 }), layer('lighthouse', 'Lighthouse'), layer('harbour', 'Harbour'), layer('sky', 'Sky')] : [layer('background', 'Background')];
    const bases: Record<string, Base | ImageData | TextBase> = options.sample ? { beam: 'beam', lighthouse: 'lighthouse', harbour: 'harbour', sky: 'sky' } : { background: 'empty' };
    this.state = { layers, bases, adjust: { ...NEUTRAL }, paint: [], crop: null };
    this.history = new History(this.state, 'Open');
    this.composite = this.canvas();
    this.filters = 'filter' in this.composite.getContext('2d')!;
    if (!options.sample) {
      const g = this.layerCanvas('background').getContext('2d')!;
      g.fillStyle = '#f4efe6';
      g.fillRect(0, 0, this.width, this.height);
      this.state.bases.background = g.getImageData(0, 0, this.width, this.height);
      this.applied.set('background', { base: this.state.bases.background, patches: [] });
    }
    app.selection.select(`layer:${options.sample ? 'lighthouse' : 'background'}`, 'open');
    app.selection.listen(() => this.tell(false));
  }

  private canvas(): HTMLCanvasElement {
    const made = document.createElement('canvas');
    made.width = this.width;
    made.height = this.height;
    return made;
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  /** Tells the views; `changed` where the picture changed and the composite is to be made again. */
  tell(changed = true): void {
    if (changed) this.stale = true;
    for (const one of this.heard) one();
    this.app.frames.invalidate();
  }

  get active(): Layer | undefined {
    const pick = this.app.selection.current;
    return pick?.startsWith('layer:') ? this.state.layers.find((one) => one.id === idOf(pick)) : undefined;
  }

  /** A layer's canvas, its pixels brought up to the state (its base, then its strokes). */
  layerCanvas(id: string): HTMLCanvasElement {
    let made = this.canvases.get(id);
    if (!made) {
      made = this.canvas();
      this.canvases.set(id, made);
    }
    const base = this.state.bases[id] ?? 'empty';
    const patches = this.state.paint.filter((one) => one.layer === id);
    const was = this.applied.get(id);
    const same = was && was.base === base && was.patches.length === patches.length && was.patches.every((one, i) => one === patches[i]);
    if (!same) {
      const g = made.getContext('2d')!;
      const grows = was && was.base === base && was.patches.every((one, i) => one === patches[i]);
      if (!grows) {
        if (typeof base === 'string') paintBase(g, base, this.width, this.height);
        else if ('kind' in base) paintText(g, base, this.width, this.height);
        else g.putImageData(base, 0, 0);
      }
      for (const one of patches.slice(grows ? was.patches.length : 0)) g.putImageData(one.data, one.x, one.y);
      this.applied.set(id, { base, patches });
    }
    return made;
  }

  /** Marks a layer's pixels as drawn on directly (a stroke under way), so they are not painted again until it ends. */
  touched(id: string): void {
    const was = this.applied.get(id);
    if (was) this.applied.set(id, { ...was });
    this.stale = true;
  }

  /** The composite of the visible layers with the adjustments, made again only after a change. */
  compose(): HTMLCanvasElement {
    if (!this.stale) return this.composite;
    this.stale = false;
    const g = this.composite.getContext('2d')!;
    g.save();
    g.clearRect(0, 0, this.width, this.height);
    if (this.filters) g.filter = filterOf(this.state.adjust);
    for (const one of [...this.state.layers].reverse()) {
      if (!one.visible) continue;
      g.globalAlpha = one.opacity;
      g.globalCompositeOperation = one.blend === 'normal' ? 'source-over' : one.blend;
      g.drawImage(this.layerCanvas(one.id), one.x, one.y);
    }
    g.restore();
    const warm = warmthOf(this.state.adjust);
    if (warm) {
      g.save();
      g.globalCompositeOperation = 'soft-light';
      g.globalAlpha = warm.alpha;
      g.fillStyle = warm.colour;
      g.fillRect(0, 0, this.width, this.height);
      g.restore();
    }
    if (this.state.adjust.vignette) {
      this.vignette(g);
    }
    // What a filter has no word for (levels, the curve, vibrance): a pass over the pixels, only when one is set.
    if (needsTone(this.state.adjust)) {
      const pixels = g.getImageData(0, 0, this.width, this.height);
      tone(pixels.data, this.state.adjust);
      g.putImageData(pixels, 0, 0);
    }
    return this.composite;
  }

  private vignette(g: CanvasRenderingContext2D): void {
    const k = this.state.adjust.vignette / 100;
    // Radii never below nought, whatever the vignette's setting or the picture's size.
    const inner = Math.max(0, Math.min(this.width, this.height) * (0.55 - 0.3 * Math.min(1, Math.max(0, k))));
    const shade = g.createRadialGradient(this.width / 2, this.height / 2, inner, this.width / 2, this.height / 2, Math.max(inner, Math.hypot(this.width, this.height) / 2));
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, `rgba(0,0,0,${0.85 * k})`);
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = shade;
    g.fillRect(0, 0, this.width, this.height);
    g.restore();
  }

  /** A new state, one step in the history. */
  commit(state: ImageState, label: string): void {
    this.state = state;
    this.history.push(state, label);
    this.tell();
  }

  /** A state shown while a change is under way (a slider dragged), with no step yet. */
  show(state: ImageState): void {
    this.state = state;
    this.tell();
  }

  undo(): boolean {
    const back = this.history.undo();
    if (!back) return false;
    this.state = back;
    this.keepActive();
    this.tell();
    return true;
  }

  redo(): boolean {
    const again = this.history.redo();
    if (!again) return false;
    this.state = again;
    this.keepActive();
    this.tell();
    return true;
  }

  jump(index: number): void {
    const to = this.history.jump(index);
    if (!to) return;
    this.state = to;
    this.keepActive();
    this.tell();
  }

  private keepActive(): void {
    if (!this.active) this.app.selection.select(this.state.layers[0] ? `layer:${this.state.layers[0].id}` : null, 'history');
  }

  changeLayer(id: string, change: Partial<Omit<Layer, 'id'>>, label: string, step = true): void {
    const next = { ...this.state, layers: changeLayer(this.state.layers, id, change) };
    if (step) this.commit(next, label);
    else this.show(next);
  }

  moveLayer(by: number): boolean {
    const one = this.active;
    if (!one) return false;
    const layers = moveLayer(this.state.layers, one.id, by);
    if (layers.every((l, i) => l === this.state.layers[i])) return false;
    this.commit({ ...this.state, layers }, by < 0 ? 'Move layer up' : 'Move layer down');
    return true;
  }

  /** A new empty layer above the active one, or a copy of it. */
  addLayer(copy: boolean): boolean {
    const from = this.active;
    if (copy && !from) return false;
    const id = `layer${this.next++}`;
    const at = from ? this.state.layers.indexOf(from) : 0;
    const made: Layer = copy && from ? { ...from, id, name: `${from.name} copy` } : layer(id, `Layer ${this.next - 1}`);
    const base: Base | ImageData = copy && from ? this.layerCanvas(from.id).getContext('2d')!.getImageData(0, 0, this.width, this.height) : 'empty';
    const layers = [...this.state.layers];
    layers.splice(at, 0, made);
    this.commit({ ...this.state, layers, bases: { ...this.state.bases, [id]: base } }, copy ? 'Duplicate layer' : 'New layer');
    this.app.selection.select(`layer:${id}`, 'layers');
    return true;
  }

  removeLayer(): boolean {
    const one = this.active;
    if (!one || this.state.layers.length < 2) return false;
    const at = this.state.layers.indexOf(one);
    const layers = this.state.layers.filter((l) => l.id !== one.id);
    this.commit({ ...this.state, layers }, 'Delete layer');
    this.app.selection.select(`layer:${layers[Math.min(at, layers.length - 1)]!.id}`, 'layers');
    return true;
  }

  /** The stroke drawn on a layer's canvas, kept as a patch of the box it touched: one step. */
  endStroke(id: string, box: Rect, label: string): void {
    const x = Math.max(0, Math.floor(box.x));
    const y = Math.max(0, Math.floor(box.y));
    const w = Math.min(this.width, Math.ceil(box.x + box.width)) - x;
    const h = Math.min(this.height, Math.ceil(box.y + box.height)) - y;
    if (w <= 0 || h <= 0) return;
    const data = this.layerCanvas(id).getContext('2d')!.getImageData(x, y, w, h);
    const patch: Patch = { layer: id, x, y, data };
    const paint = [...this.state.paint, patch];
    // The canvas already shows the stroke: what it has applied is the new list, so it is not painted again.
    this.applied.set(id, { base: this.state.bases[id] ?? 'empty', patches: paint.filter((one) => one.layer === id) });
    this.commit({ ...this.state, paint }, label);
  }

  /** The selection's box, as the Marquee makes it; setting one makes a box selection. */
  get marquee(): Rect | null {
    return this.selection?.box ?? null;
  }

  set marquee(box: Rect | null) {
    this.selection = box ? { box, mask: null } : null;
  }

  /** Clears what is selected on the active layer: its box, or only the pixels its mask takes. */
  clearMarquee(): boolean {
    const one = this.active;
    const chosen = this.selection;
    if (!one || !chosen) return false;
    const { box, mask } = chosen;
    const g = this.layerCanvas(one.id).getContext('2d')!;
    const at = { x: box.x - one.x, y: box.y - one.y, width: box.width, height: box.height };
    if (!mask) g.clearRect(at.x, at.y, at.width, at.height);
    else {
      const pixels = g.getImageData(at.x, at.y, at.width, at.height);
      for (let i = 0; i < mask.length; i += 1) if (mask[i]) pixels.data[i * 4 + 3] = 0;
      g.putImageData(pixels, at.x, at.y);
    }
    this.endStroke(one.id, at, 'Clear');
    return true;
  }

  /** The Lasso's selection from a freehand path in document pixels; none where it encloses nothing. */
  selectPath(path: readonly Point[]): void {
    this.selection = lassoSelection(path, this.width, this.height);
    this.tell(false);
  }

  /** The Magic wand's selection: the like colours reached from a point of the picture, within the tolerance. */
  selectLike(x: number, y: number): boolean {
    const pixels = this.compose().getContext('2d')!.getImageData(0, 0, this.width, this.height).data;
    this.selection = floodSelection(pixels, this.width, this.height, x, y, this.tolerance);
    this.tell(false);
    return Boolean(this.selection);
  }

  /** The part of the document shown and kept: the crop, or all of it. */
  get frame(): Rect {
    return this.state.crop ?? { x: 0, y: 0, width: this.width, height: this.height };
  }

  /** Crops to a box of the document: one step. */
  applyCrop(box: Rect): boolean {
    const now = this.frame;
    if (box.width < 1 || box.height < 1 || (box.x === now.x && box.y === now.y && box.width === now.width && box.height === now.height)) return false;
    this.selection = null;
    this.commit({ ...this.state, crop: { ...box } }, 'Crop');
    return true;
  }

  /** A shape drawn on the active layer from `a` to `b` (document pixels), in the brush's colour: one step. */
  drawShape(a: Point, b: Point): boolean {
    const one = this.active;
    if (!one || !one.visible) return false;
    const g = this.layerCanvas(one.id).getContext('2d')!;
    const [x0, y0, x1, y1] = [a.x - one.x, a.y - one.y, b.x - one.x, b.y - one.y];
    const width = Math.max(1, this.brush.size / 4);
    g.save();
    g.globalAlpha = this.brush.opacity;
    g.fillStyle = this.brush.colour;
    g.strokeStyle = this.brush.colour;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    if (this.shape === 'line') {
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    } else if (this.shape === 'ellipse') {
      g.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      g.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      g.fill();
    }
    g.restore();
    const pad = width;
    this.touched(one.id);
    this.endStroke(one.id, { x: Math.min(x0, x1) - pad, y: Math.min(y0, y1) - pad, width: Math.abs(x1 - x0) + pad * 2, height: Math.abs(y1 - y0) + pad * 2 }, this.shape === 'line' ? 'Line' : this.shape === 'ellipse' ? 'Ellipse' : 'Rectangle');
    return true;
  }

  /** A new text layer with its first line's baseline at (x, y), empty until typed into; its id. */
  addText(x: number, y: number): string {
    const id = `layer${this.next++}`;
    const at = this.active ? this.state.layers.indexOf(this.active) : 0;
    const layers = [...this.state.layers];
    layers.splice(Math.max(0, at), 0, layer(id, 'Text'));
    const base: TextBase = { kind: 'text', text: '', x: Math.round(x), y: Math.round(y), size: this.textSize, colour: this.brush.colour };
    this.show({ ...this.state, layers, bases: { ...this.state.bases, [id]: base } });
    this.app.selection.select(`layer:${id}`, 'text');
    return id;
  }

  /** A text layer's words, shown as typed; `done` makes them one step (or takes an empty new layer away). */
  setText(id: string, text: string, done: boolean): void {
    const base = this.state.bases[id];
    if (!base || typeof base === 'string' || !('kind' in base)) return;
    const name = text.trim().split('\n')[0]?.slice(0, 24) || 'Text';
    const next = { ...this.state, bases: { ...this.state.bases, [id]: { ...base, text } }, layers: changeLayer(this.state.layers, id, { name }) };
    if (!done) return this.show(next);
    if (!text.trim()) {
      // An empty text layer is not kept: back to where it was before it was placed.
      this.state = this.history.now;
      this.keepActive();
      return this.tell();
    }
    this.commit(next, 'Text');
  }

  /** Whether a layer is a text layer, and its text if it is. */
  textOf(id: string): TextBase | null {
    const base = this.state.bases[id];
    return base && typeof base !== 'string' && 'kind' in base ? base : null;
  }

  /** The colour of the composite at a point of the document, as `#rrggbb`. */
  colourAt(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    const [r, g, b] = this.compose().getContext('2d')!.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    return `#${[r, g, b].map((n) => n!.toString(16).padStart(2, '0')).join('')}`;
  }
}
