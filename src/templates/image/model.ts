// The image editor's state: the document, its layers (data from core/imaging.ts, pixels on a canvas each), the
// adjustments, the brush and the marquee, and the history. A layer's pixels are its base painted again with the
// strokes made on it since, in order, so undo and redo are values: the history keeps the strokes, never whole layers.

import type { MoonGlass } from '../../core/app.ts';
import { History } from '../../core/history.ts';
import type { Adjustments, Layer } from '../../core/imaging.ts';
import { changeLayer, filterOf, moveLayer, NEUTRAL, warmthOf } from '../../core/imaging.ts';
import { idOf } from '../../core/selection.ts';
import type { ImageOptions } from './info.ts';
import type { Base } from './paint.ts';
import { paintBase } from './paint.ts';

/** The pixels of a stroke's box once it was made. */
export interface Patch {
  layer: string;
  x: number;
  y: number;
  data: ImageData;
}

export interface ImageState {
  layers: Layer[];
  /** What each layer is painted from: a base, or the pixels it was copied from. */
  bases: Record<string, Base | ImageData>;
  adjust: Adjustments;
  paint: Patch[];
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
  marquee: Rect | null = null;
  /** The composite, kept until something changes it. */
  readonly composite: HTMLCanvasElement;
  /** Whether the 2D canvas draws a filter itself; where not, the view lays the filter on its element. */
  readonly filters: boolean;
  private canvases = new Map<string, HTMLCanvasElement>();
  private applied = new Map<string, { base: Base | ImageData; patches: Patch[] }>();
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
    const bases: Record<string, Base | ImageData> = options.sample ? { beam: 'beam', lighthouse: 'lighthouse', harbour: 'harbour', sky: 'sky' } : { background: 'empty' };
    this.state = { layers, bases, adjust: { ...NEUTRAL }, paint: [] };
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
    return this.composite;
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

  /** Clears the marquee's box on the active layer. */
  clearMarquee(): boolean {
    const one = this.active;
    const box = this.marquee;
    if (!one || !box) return false;
    const g = this.layerCanvas(one.id).getContext('2d')!;
    g.clearRect(box.x - one.x, box.y - one.y, box.width, box.height);
    this.endStroke(one.id, { x: box.x - one.x, y: box.y - one.y, width: box.width, height: box.height }, 'Clear');
    return true;
  }

  /** The colour of the composite at a point of the document, as `#rrggbb`. */
  colourAt(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    const [r, g, b] = this.compose().getContext('2d')!.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    return `#${[r, g, b].map((n) => n!.toString(16).padStart(2, '0')).join('')}`;
  }
}
