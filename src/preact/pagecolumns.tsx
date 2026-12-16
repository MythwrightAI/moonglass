// A page's blocks in columns (moonglass-126, M8; decision 0169), as Mythwright's page lays its columns out: side by side
// 20 px apart, equal unless the app keeps other shares, one over another where the row is narrower than 560 px. Between
// two a handle moves their edge: held and dragged by Mythwright's rules (`core/held.ts`: the widths go straight onto the
// row at most once a frame, the app told once, as it is let go; Esc calls it off), or with the keyboard, a separator the
// arrows move (Shift four times as far), Home and End to the least either side may be. The shares are the app's data.
//
//   <LayoutColumns shares={block.widths} onShares={(widths) => save(block.id, widths)} label="Two columns">
//     {[<Prose source={left} />, <Prose source={right} />]}
//   </LayoutColumns>

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { hold } from '../core/held.ts';
import { COLUMN_GAP, EDGE_STEP, edgeSaid, gridOf, LEAST_SHARE, movedEdge, sharesOf, stacked } from '../core/pagecolumns.ts';

export interface LayoutColumnsProps {
  /** What each column holds, in order: two to four. */
  children: ComponentChildren[];
  /** How wide each is, as shares the app kept; even where it kept none or they do not fit. */
  shares?: readonly number[] | null;
  /** Told the shares once an edge is let go or moved by a key; without it the columns cannot be resized. */
  onShares?: (shares: number[]) => void;
  /** What the row is, for whoever reads it by ear. */
  label?: string;
}

/**
 * A page's blocks side by side in columns whose edges are dragged.
 * @also split, two panels side by side, resizable columns, compare side by side
 */
export function LayoutColumns({ children, shares, onShares, label = 'Columns' }: LayoutColumnsProps) {
  const columns = children.filter((one) => one !== null && one !== undefined && one !== false);
  const now = sharesOf(shares, columns.length);
  const row = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  // Laid one over another by the row's own width, as a container query would, measured as it changes.
  useLayoutEffect(() => {
    const box = row.current;
    if (!box) return;
    const measure = () => setNarrow(stacked(box.getBoundingClientRect().width));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  const put = (widths: readonly number[]) => row.current?.style.setProperty('--mg-columns', gridOf(widths));
  const press = (edge: number, event: PointerEvent) => {
    if (!onShares || event.button !== 0) return;
    const box = row.current!;
    const room = box.getBoundingClientRect().width - COLUMN_GAP * (now.length - 1);
    if (room <= 0) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    let latest = now;
    const held = hold({
      size: now[edge]! * room,
      at: event.clientX,
      towards: 1,
      fit: (px) => Math.max(LEAST_SHARE * room, Math.min((now[edge]! + now[edge + 1]! - LEAST_SHARE) * room, px)),
      draw: (px) => {
        latest = movedEdge(now, edge, px / room - now[edge]!);
        put(latest);
      },
    });
    box.dataset.held = '';
    const move = (moved: PointerEvent) => held.move(moved.clientX);
    const finish = (calledOff: boolean) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      delete box.dataset.held;
      if (calledOff) {
        held.callOff();
        put(now);
        return;
      }
      held.letGo();
      if (latest !== now) onShares(latest);
    };
    const up = () => finish(false);
    const cancel = () => finish(true);
    const escape = (key: KeyboardEvent) => {
      if (key.key !== 'Escape') return;
      key.preventDefault();
      key.stopPropagation();
      finish(true);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape, true);
  };
  const keys = (edge: number, event: KeyboardEvent) => {
    if (!onShares) return;
    const step = EDGE_STEP * (event.shiftKey ? 4 : 1);
    const by = { ArrowLeft: -step, ArrowRight: step, Home: -1, End: 1 }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    onShares(movedEdge(now, edge, by));
  };

  // The handles stand in the gaps: each edge's middle, from the shares before it and the gaps passed.
  let before = 0;
  const edges = now.slice(0, -1).map((share, edge) => {
    before += share;
    return { edge, left: `calc((100% - ${COLUMN_GAP * (now.length - 1)}px) * ${before} + ${COLUMN_GAP * edge + COLUMN_GAP / 2}px)` };
  });
  return (
    <div ref={row} class="mg-columns" role="group" aria-label={label} data-count={now.length} data-stacked={narrow || undefined} style={{ '--mg-columns': gridOf(now) }}>
      {columns.map((one, at) => (
        <div key={at} class="mg-columns-column" data-column={at}>
          {one}
        </div>
      ))}
      {onShares &&
        !narrow &&
        edges.map(({ edge, left }) => (
          <div
            key={`edge-${edge}`}
            class="mg-columns-edge"
            role="separator"
            aria-orientation="vertical"
            aria-label={edgeSaid(now, edge)}
            aria-valuenow={Math.round(now[edge]! * 100)}
            aria-valuemin={Math.round(LEAST_SHARE * 100)}
            aria-valuemax={Math.round((now[edge]! + now[edge + 1]! - LEAST_SHARE) * 100)}
            tabIndex={0}
            data-edge={edge}
            style={{ left }}
            onPointerDown={(event) => press(edge, event)}
            onKeyDown={(event) => keys(edge, event)}
          />
        ))}
    </div>
  );
}
