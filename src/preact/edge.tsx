// The edge between a split's two parts, held and dragged by Mythwright's rules (`core/held.ts`): the sizes go straight
// onto the two parts' styles at most once a frame, and the dock is told once, when the edge is let go. Reachable by
// keyboard: an edge is a separator that takes focus, and the arrow keys move it.

import type { MoonGlass } from '../core/app.ts';
import type { DockNode, Sizing, Split } from '../core/dock.ts';
import { resize, sized } from '../core/dock.ts';
import { hold } from '../core/held.ts';

/**
 * The flex of a split's two parts for a sizing, whose first part is `px` of `span`. A part sized in pixels is that size
 * and gives way only where the window is narrower than the parts sized so (0.105.0): the frame stays inside the window.
 */
export function flexOf(sizing: Sizing): [string, string] {
  if ('firstPx' in sizing) return [`0 1 ${sizing.firstPx}px`, '1 1 0'];
  if ('secondPx' in sizing) return ['1 1 0', `0 1 ${sizing.secondPx}px`];
  return [`${sizing.ratio} 1 0`, `${1 - sizing.ratio} 1 0`];
}

const LEAST = 120;
const STEP = 16;

/**
 * A handle between two parts of the app that drags their shared edge, or moves it by the arrows.
 * @also splitter, resize, drag the border
 */
export function Edge({ app, split, moved }: { app: MoonGlass; split: Split; moved?: (root: DockNode, id: string) => void }) {
  const row = split.dir === 'row';
  const measure = (edge: HTMLElement) => {
    const first = edge.previousElementSibling as HTMLElement;
    const second = edge.nextElementSibling as HTMLElement;
    const box = (one: HTMLElement) => one.getBoundingClientRect()[row ? 'width' : 'height'];
    return { first, second, size: box(first), span: box(first) + box(second) };
  };
  const put = (first: HTMLElement, second: HTMLElement, sizing: Sizing) => {
    const [a, b] = flexOf(sizing);
    first.style.flex = a;
    second.style.flex = b;
  };

  const commit = (size: number, px: number, span: number) => {
    if (px === size) return;
    app.setDock((was) => {
      const next = resize(was, split.id, sized(split.sizing, px, span, LEAST));
      if (row && !('ratio' in split.sizing)) moved?.(next.root, split.id);
      return next;
    });
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const edge = event.currentTarget as HTMLElement;
    const { first, second, size, span } = measure(edge);
    edge.setPointerCapture(event.pointerId);
    document.documentElement.classList.add('mg-edge-held');
    const held = hold({
      size,
      at: row ? event.clientX : event.clientY,
      towards: 1,
      fit: (asked) => Math.max(LEAST, Math.min(span - LEAST, asked)),
      draw: (px) => put(first, second, sized(split.sizing, px, span, LEAST)),
    });
    const onMove = (moved: PointerEvent) => held.move(row ? moved.clientX : moved.clientY);
    const end = (calledOff: boolean) => {
      edge.removeEventListener('pointermove', onMove);
      edge.removeEventListener('pointerup', onUp);
      edge.removeEventListener('pointercancel', onCancel);
      document.documentElement.classList.remove('mg-edge-held');
      const px = calledOff ? held.callOff() : held.letGo();
      if (!calledOff) commit(size, px, span);
    };
    const onUp = () => end(false);
    const onCancel = () => end(true);
    edge.addEventListener('pointermove', onMove);
    edge.addEventListener('pointerup', onUp);
    edge.addEventListener('pointercancel', onCancel);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const towards = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!towards || (row && event.key.includes('Up')) || (row && event.key.includes('Down')) || (!row && event.key.includes('Left')) || (!row && event.key.includes('Right'))) return;
    event.preventDefault();
    const { size, span } = measure(event.currentTarget as HTMLElement);
    const px = Math.max(LEAST, Math.min(span - LEAST, size + towards * STEP * (event.shiftKey ? 4 : 1)));
    commit(size, px, span);
  };

  return (
    <div
      class={`mg-edge mg-edge-${split.dir}`}
      role="separator"
      aria-orientation={row ? 'vertical' : 'horizontal'}
      aria-label="Resize"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    />
  );
}
