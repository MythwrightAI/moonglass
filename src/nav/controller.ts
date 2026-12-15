// The navigation controller: one set of gestures for any surface (a three.js viewport, a canvas, a page or a board
// in the DOM), beside the keys every app is given (`core/navigate.ts`, in the context `navigable`).
//
//   zoom   Ctrl/Cmd and the wheel (a trackpad's pinch comes so), two fingers pinched on a touch screen; about the
//          pointer
//   pan    Space held and a drag, a middle drag, the wheel or two fingers scrolled, two fingers dragged on touch
//   drag   a press on something that moves (the surface says what), then the pointer; Esc calls it off
//
// Moves are written at most once a frame, as held edges are. The element is marked `data-navigable`, so the keys
// are heard in it, and pointing at it or giving it the keyboard makes it the surface the commands act on.

import type { MoonGlass } from '../core/app.ts';
import type { NavTarget } from '../core/navigate.ts';
import { wheelZoom } from '../core/navigate.ts';

export interface NavOptions {
  /** What a plain wheel (or two fingers scrolled) does: pan (a page, a board, a canvas), zoom, or nothing (a surface
   *  whose own camera hears the wheel). Ctrl or Cmd with the wheel always zooms, unless this is 'none'. */
  wheel?: 'pan' | 'zoom' | 'none';
  /** A plain left drag on nothing that moves pans (2D); false where the surface's own camera turns with it (3D). */
  leftPans?: boolean;
}

type Mode = { kind: 'pan' } | { kind: 'drag' } | { kind: 'pinch'; distance: number; mid: { x: number; y: number } } | null;

export function navigate(app: MoonGlass, element: HTMLElement, target: NavTarget, options: NavOptions = {}): () => void {
  const wheel = options.wheel ?? 'pan';
  const leftPans = options.leftPans ?? true;
  element.dataset.navigable = 'true';
  if (!element.hasAttribute('tabindex')) element.tabIndex = 0;
  const removeTarget = app.navigation.add(element, target);
  const enter = () => app.navigation.enter(element);

  let space = false;
  let mode: Mode = null;
  let last = { x: 0, y: 0 };
  const touches = new Map<number, { x: number; y: number }>();
  // Moves gathered between frames, and written once a frame.
  let owed = { dx: 0, dy: 0 };
  let asked: number | null = null;
  const flush = () => {
    asked = null;
    const { dx, dy } = owed;
    owed = { dx: 0, dy: 0 };
    if (!dx && !dy) return;
    if (mode?.kind === 'drag') target.dragMove?.(dx, dy);
    else target.panBy(dx, dy);
  };
  const owe = (dx: number, dy: number) => {
    owed.dx += dx;
    owed.dy += dy;
    if (asked === null) asked = requestAnimationFrame(flush);
  };
  const local = (event: { clientX: number; clientY: number }) => {
    const box = element.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const onWheel = (event: WheelEvent) => {
    if (wheel === 'none') return;
    enter();
    event.preventDefault();
    if (event.ctrlKey || event.metaKey || wheel === 'zoom') target.zoomBy(wheelZoom(event.deltaY, event.deltaMode), local(event));
    else {
      const sideways = event.shiftKey && !event.deltaX;
      owe(-(sideways ? event.deltaY : event.deltaX), -(sideways ? 0 : event.deltaY));
    }
  };

  const end = (cancelled: boolean) => {
    if (mode?.kind === 'drag') {
      if (asked !== null) {
        cancelAnimationFrame(asked);
        asked = null;
      }
      if (cancelled) target.dragCancel?.();
      else {
        flush();
        target.dragEnd?.();
      }
    } else flush();
    mode = null;
    element.classList.remove('mg-panning', 'mg-dragging');
  };

  const onDown = (event: PointerEvent) => {
    enter();
    // A press gives the surface the keyboard, so its keys (the arrows, F, 0) are heard next; a box in it keeps its own.
    if (!(event.target as Element).closest('input, textarea, select, button, [contenteditable="true"]')) element.focus({ preventScroll: true });
    if (event.pointerType === 'touch') {
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touches.size === 2) {
        end(false);
        const [a, b] = [...touches.values()] as [{ x: number; y: number }, { x: number; y: number }];
        mode = { kind: 'pinch', distance: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
        return;
      }
    }
    const at = local(event);
    if (event.button === 1 || (event.button === 0 && space)) mode = { kind: 'pan' };
    else if (event.button === 0 && target.dragStart?.(at)) mode = { kind: 'drag' };
    else if (event.button === 0 && leftPans) mode = { kind: 'pan' };
    else return;
    event.preventDefault();
    element.setPointerCapture(event.pointerId);
    element.classList.add(mode.kind === 'drag' ? 'mg-dragging' : 'mg-panning');
    last = { x: event.clientX, y: event.clientY };
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch' && touches.has(event.pointerId)) {
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (mode?.kind === 'pinch' && touches.size === 2) {
        const [a, b] = [...touches.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const box = element.getBoundingClientRect();
        if (mode.distance > 0) target.zoomBy(distance / mode.distance, { x: mid.x - box.left, y: mid.y - box.top });
        target.panBy(mid.x - mode.mid.x, mid.y - mode.mid.y);
        mode = { kind: 'pinch', distance, mid };
        return;
      }
    }
    if (!mode || mode.kind === 'pinch') return;
    owe(event.clientX - last.x, event.clientY - last.y);
    last = { x: event.clientX, y: event.clientY };
  };

  const onUp = (event: PointerEvent) => {
    touches.delete(event.pointerId);
    if (mode?.kind === 'pinch') {
      if (touches.size < 2) mode = null;
      return;
    }
    if (mode) end(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // Space held is a hand: it pans with a drag, and is not a press of anything else.
      event.preventDefault();
      event.stopPropagation();
      space = true;
      element.classList.add('mg-space-held');
    }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== ' ') return;
    space = false;
    element.classList.remove('mg-space-held');
  };
  // Esc calls a drag off wherever the keyboard is, before anything else hears it.
  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || mode?.kind !== 'drag') return;
    event.preventDefault();
    event.stopPropagation();
    end(true);
  };
  const onBlur = () => {
    space = false;
    element.classList.remove('mg-space-held');
  };

  element.addEventListener('wheel', onWheel, { passive: false });
  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointercancel', onUp);
  element.addEventListener('pointerenter', enter);
  element.addEventListener('focusin', enter);
  element.addEventListener('keydown', onKeyDown);
  element.addEventListener('keyup', onKeyUp);
  element.addEventListener('blur', onBlur);
  window.addEventListener('keydown', onEscape, true);
  // Given the keyboard before it listened (a dialog's first stop, taken as it opened): the keys are its from now.
  if (typeof document !== 'undefined' && element.contains(document.activeElement)) enter();
  return () => {
    removeTarget();
    if (asked !== null) cancelAnimationFrame(asked);
    element.removeEventListener('wheel', onWheel);
    element.removeEventListener('pointerdown', onDown);
    element.removeEventListener('pointermove', onMove);
    element.removeEventListener('pointerup', onUp);
    element.removeEventListener('pointercancel', onUp);
    element.removeEventListener('pointerenter', enter);
    element.removeEventListener('focusin', enter);
    element.removeEventListener('keydown', onKeyDown);
    element.removeEventListener('keyup', onKeyUp);
    element.removeEventListener('blur', onBlur);
    window.removeEventListener('keydown', onEscape, true);
    delete element.dataset.navigable;
  };
}
