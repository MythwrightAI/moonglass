// A table over a data interface (`core/windowed.ts`): only the rows in sight and a few around them are drawn, so
// 10,000 rows scroll as smoothly as 40. The first column is frozen; the arrow keys, Page Up and Down, Home and End
// move through the rows, and the row chosen is kept in sight. The row chosen is told (`onChoose`) and may be set
// from outside (`chosen`); with `follow`, a table scrolled to its end stays at the end as rows come. A column is
// widened by dragging its header's right edge, held to a write a frame and kept on release. Sizes are written with
// their units: Preact 11 adds none.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { hold } from '../core/held.ts';
import type { TableSource } from '../core/windowed.ts';
import { followed, scrollFor, widened, windowOf } from '../core/windowed.ts';
import { useHeard } from './workbench.tsx';

const ROW = 28;
const NUMBER = 64;

export interface TableProps {
  source: TableSource;
  label: string;
  /** Told the row chosen, by a click or the keys. */
  onChoose?: (index: number) => void;
  /** The row chosen from outside; `null` for none. */
  chosen?: number | null;
  /** Keeps the newest rows in sight while the table is at its end. */
  follow?: boolean;
  /** Told the columns' widths when one is widened, to keep them. */
  onWidths?: (widths: number[]) => void;
}

const columnsOf = (widths: readonly number[]) => `${NUMBER}px ${widths.map((one) => `${one}px`).join(' ')}`;
const widthOf = (widths: readonly number[]) => NUMBER + widths.reduce((a, b) => a + b, 0);

export function TableView({ source, label, onChoose, chosen: asked, follow = false, onWidths }: TableProps) {
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(400);
  // A table that follows chooses nothing at first, so it is not held at its top.
  const [chosen, setChosen] = useState<number | null>(asked === undefined ? (follow ? null : 0) : asked);
  const [widths, setWidths] = useState(() => source.fields.map((field) => field.width ?? 140));
  const count = source.count();
  const counted = useRef(count);

  useLayoutEffect(() => {
    const el = box.current!;
    const watch = new ResizeObserver(([entry]) => entry && setHeight(entry.contentRect.height - ROW));
    watch.observe(el);
    let waiting: number | null = null;
    const onScroll = () => {
      if (waiting === null)
        waiting = requestAnimationFrame(() => {
          waiting = null;
          setScrollTop(el.scrollTop);
        });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener('scroll', onScroll);
      if (waiting !== null) cancelAnimationFrame(waiting);
    };
  }, []);

  // A table that follows opens at its end, where the newest rows are.
  useLayoutEffect(() => {
    if (!follow) return;
    const el = box.current!;
    el.scrollTop = el.scrollHeight;
    setScrollTop(el.scrollTop);
  }, []);

  // Rows came: a table at its end goes to the new end.
  useLayoutEffect(() => {
    const before = counted.current;
    counted.current = count;
    if (!follow) return;
    const el = box.current!;
    const to = followed(el.scrollTop, height, ROW, before, count);
    if (to !== null) {
      el.scrollTop = to;
      setScrollTop(to);
    }
  }, [count]);

  // A row chosen from outside.
  useEffect(() => {
    if (asked !== undefined && asked !== chosen) setChosen(asked);
  }, [asked]);

  useEffect(() => {
    const el = box.current!;
    if (chosen === null) return;
    const to = scrollFor(chosen, el.scrollTop, height, ROW);
    if (to !== null) el.scrollTop = to;
  }, [chosen, height]);

  const choose = (index: number) => {
    setChosen(index);
    onChoose?.(index);
  };

  const at = windowOf(scrollTop, height, ROW, count);
  const rows = source.read(at.first, at.last);

  const onKeyDown = (event: KeyboardEvent) => {
    const page = Math.max(1, Math.floor(height / ROW) - 1);
    const from = chosen ?? -1;
    const to = { ArrowDown: from + 1, ArrowUp: from - 1, PageDown: from + page, PageUp: from - page, Home: 0, End: count - 1 }[event.key];
    if (to === undefined || count === 0) return;
    event.preventDefault();
    choose(Math.max(0, Math.min(count - 1, to)));
  };

  // Widening a column: the widths go onto the table's own variables once a frame, and are kept when let go.
  const widen = (index: number, event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const el = box.current!;
    const edge = event.currentTarget as HTMLElement;
    edge.setPointerCapture(event.pointerId);
    let now = widths;
    const held = hold({
      size: widths[index]!,
      at: event.clientX,
      towards: 1,
      fit: (want) => Math.max(48, want),
      draw: (size) => {
        now = widened(widths, index, size - widths[index]!);
        el.style.setProperty('--mg-cols', columnsOf(now));
        el.style.setProperty('--mg-cols-width', `${widthOf(now)}px`);
      },
    });
    const move = (moved: PointerEvent) => held.move(moved.clientX);
    const up = () => {
      edge.removeEventListener('pointermove', move);
      edge.removeEventListener('pointerup', up);
      held.letGo();
      setWidths(now);
      onWidths?.(now);
    };
    edge.addEventListener('pointermove', move);
    edge.addEventListener('pointerup', up);
  };

  return (
    <div
      class="mg-table"
      ref={box}
      tabIndex={0}
      role="grid"
      aria-label={label}
      aria-rowcount={count + 1}
      aria-colcount={source.fields.length + 1}
      aria-activedescendant={chosen === null ? undefined : `row-${label}-${chosen}`}
      style={{ '--mg-cols': columnsOf(widths), '--mg-cols-width': `${widthOf(widths)}px` }}
      onKeyDown={onKeyDown}
    >
      <div class="mg-table-head" role="row" aria-rowindex={1}>
        <div class="mg-cell mg-frozen" role="columnheader">
          #
        </div>
        {source.fields.map((field, index) => (
          <div key={field.id} class={`mg-cell${field.kind === 'number' ? ' mg-number' : ''}`} role="columnheader">
            {field.name}
            <span class="mg-col-edge" role="separator" aria-orientation="vertical" aria-label={`Widen ${field.name}`} onPointerDown={(event) => widen(index, event)} />
          </div>
        ))}
      </div>
      <div class="mg-table-rows" style={{ height: `${at.height}px` }}>
        {rows.map((row, offset) => {
          const index = at.first + offset;
          return (
            <div key={index} id={`row-${label}-${index}`} class="mg-row" role="row" aria-rowindex={index + 2} aria-selected={index === chosen} style={{ transform: `translateY(${index * ROW}px)` }} onClick={() => choose(index)}>
              <div class="mg-cell mg-frozen mg-number" role="rowheader">
                {index + 1}
              </div>
              {source.fields.map((field) => (
                <div key={field.id} class={`mg-cell${field.kind === 'number' ? ' mg-number' : ''}`} role="gridcell">
                  {row[field.id]}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
