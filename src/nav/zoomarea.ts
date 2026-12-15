// A zoomable area of the DOM (a page, a board, a floor plan): its content laid out in content units and shown
// through a 2D view, written as one CSS transform on the content element once a frame. It is a navigation target,
// so the keys and gestures every app has zoom, pan and fit it; items marked `data-drag` move with a drag, the arrow
// keys nudge the selected one, and Esc puts a dragged one back. It fits its content the first time it has a size.

import type { MoonGlass } from '../core/app.ts';
import type { NavTarget, View2D } from '../core/navigate.ts';
import { panBy, zoomAbout } from '../core/navigate.ts';
import { fitInRoom } from '../core/room.ts';
import { navigate } from './controller.ts';
import { roomOf } from './room.ts';

export interface ZoomAreaOptions {
  /** The content's own box, in content units, for fit. */
  bounds: () => { x: number; y: number; width: number; height: number };
  /** The id of the item selected, which arrows nudge and F frames. */
  selected?: () => string | null;
  /** Where an item is, in content units, and moving it (dx, dy in content units; `done` once let go). */
  itemAt?: (id: string) => { x: number; y: number; width: number; height: number } | null;
  moveItem?: (id: string, x: number, y: number, done: boolean) => void;
  /** An item was pressed (to select it). */
  pick?: (id: string | null) => void;
  /** Told the view as it changes (to show the zoom). */
  viewed?: (view: View2D) => void;
  limits?: { min: number; max: number };
  /**
   * The scales a fit keeps between, within `limits`: never larger than `fitMost` (1 keeps it its own size), never
   * smaller than `fitLeast`, where what does not fit then shows its start.
   */
  fitMost?: number;
  fitLeast?: number;
}

export class ZoomArea implements NavTarget {
  view: View2D = { x: 0, y: 0, scale: 1 };
  private asked: number | null = null;
  private dragging: { id: string; from: { x: number; y: number }; now: { x: number; y: number } } | null = null;
  private readonly detach: () => void;
  private readonly watch: ResizeObserver;
  private fitted = false;
  private readonly frame: HTMLElement;
  private readonly content: HTMLElement;
  private readonly options: ZoomAreaOptions;

  constructor(app: MoonGlass, frame: HTMLElement, content: HTMLElement, options: ZoomAreaOptions) {
    this.frame = frame;
    this.content = content;
    this.options = options;
    content.style.transformOrigin = '0 0';
    this.detach = navigate(app, frame, this, { wheel: 'pan', leftPans: true });
    // Fitted once it has a size: an area in a hidden tab has none until its tab is shown.
    this.watch = new ResizeObserver(() => {
      if (this.fitted || frame.clientWidth < 2 || frame.clientHeight < 2) return;
      this.fitted = true;
      this.fit();
    });
    this.watch.observe(frame);
  }

  dispose(): void {
    this.detach();
    this.watch.disconnect();
    if (this.asked !== null) cancelAnimationFrame(this.asked);
  }

  /** Puts the view onto the content, once a frame. */
  private show(view: View2D): void {
    this.view = view;
    this.options.viewed?.(view);
    if (this.asked === null)
      this.asked = requestAnimationFrame(() => {
        this.asked = null;
        const { x, y, scale } = this.view;
        this.content.style.transform = `scale(${scale}) translate(${-x}px, ${-y}px)`;
      });
  }

  /** The middle of the room no panel covers. */
  private middle(): { x: number; y: number } {
    const room = roomOf(this.frame);
    return { x: room.x + room.width / 2, y: room.y + room.height / 2 };
  }

  zoomBy(factor: number, at?: { x: number; y: number }): void {
    this.show(zoomAbout(this.view, factor, at ?? this.middle(), this.options.limits));
  }

  panBy(dx: number, dy: number): void {
    this.show(panBy(this.view, dx, dy));
  }

  fit(): void {
    this.show(this.fitView());
  }

  /**
   * The view a fit comes to: the content whole about the middle, within `fitLeast` and `fitMost`; where it cannot be
   * whole at the least, its start (the top left) is shown rather than its middle.
   */
  fitView(): View2D {
    // Into the room no panel covers, where the dock's panels lie over this area (decision 0164).
    const room = roomOf(this.frame);
    const { limits, fitMost, fitLeast } = this.options;
    const kept = fitMost === undefined && fitLeast === undefined ? limits : { min: fitLeast ?? limits?.min ?? 0.05, max: fitMost ?? limits?.max ?? 40 };
    const box = this.options.bounds();
    const view = fitInRoom(box, room, 24, kept);
    if (fitLeast === undefined) return view;
    const wide = box.width * view.scale > room.width - 48;
    const tall = box.height * view.scale > room.height - 48;
    return { scale: view.scale, x: wide ? box.x - (room.x + 24) / view.scale : view.x, y: tall ? box.y - (room.y + 24) / view.scale : view.y };
  }

  actualSize(): void {
    this.show(zoomAbout(this.view, 1 / this.view.scale, this.middle(), { min: 1, max: 1 }));
  }

  frameSelection(): void {
    const id = this.options.selected?.();
    const box = id ? this.options.itemAt?.(id) : null;
    if (!box) return this.fit();
    this.show(fitInRoom({ x: box.x - box.width, y: box.y - box.height, width: box.width * 3, height: box.height * 3 }, roomOf(this.frame), 24, this.options.limits));
  }

  nudge(dx: number, dy: number): boolean {
    const id = this.options.selected?.();
    const box = id ? this.options.itemAt?.(id) : null;
    if (!id || !box || !this.options.moveItem) return false;
    this.options.moveItem(id, box.x + dx, box.y + dy, true);
    return true;
  }

  dragStart(at: { x: number; y: number }): boolean {
    const box = this.frame.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + at.x, box.top + at.y)?.closest<HTMLElement>('[data-drag]');
    const id = hit && this.content.contains(hit) ? hit.dataset.drag! : null;
    this.options.pick?.(id);
    const item = id ? this.options.itemAt?.(id) : null;
    if (!id || !item || !this.options.moveItem) return false;
    this.dragging = { id, from: { x: item.x, y: item.y }, now: { x: item.x, y: item.y } };
    return true;
  }

  dragMove(dx: number, dy: number): void {
    const drag = this.dragging;
    if (!drag) return;
    drag.now = { x: drag.now.x + dx / this.view.scale, y: drag.now.y + dy / this.view.scale };
    this.options.moveItem!(drag.id, Math.round(drag.now.x), Math.round(drag.now.y), false);
  }

  dragEnd(): void {
    const drag = this.dragging;
    this.dragging = null;
    if (drag) this.options.moveItem!(drag.id, Math.round(drag.now.x), Math.round(drag.now.y), true);
  }

  dragCancel(): void {
    const drag = this.dragging;
    this.dragging = null;
    if (drag) this.options.moveItem!(drag.id, drag.from.x, drag.from.y, true);
  }
}
