// A table over a data interface (`core/windowed.ts`): only the rows in sight and a few around them are drawn, so
// 10,000 rows scroll as smoothly as 40. The first column is frozen; the arrow keys, Page Up and Down, Home and End
// move through the rows, and the row chosen is kept in sight. Sizes are written with their units: Preact 11 adds none.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { TableSource } from '../core/windowed.ts';
import { scrollFor, windowOf } from '../core/windowed.ts';

const ROW = 28;
const NUMBER = 64;

export function TableView({ source, label }: { source: TableSource; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(400);
  const [chosen, setChosen] = useState(0);
  const count = source.count();
  const widths = useMemo(() => source.fields.map((field) => field.width ?? 140), [source]);
  const columns = `${NUMBER}px ${widths.map((one) => `${one}px`).join(' ')}`;
  const width = NUMBER + widths.reduce((a, b) => a + b, 0);

  useLayoutEffect(() => {
    const el = box.current!;
    const watch = new ResizeObserver(([entry]) => entry && setHeight(entry.contentRect.height - ROW));
    watch.observe(el);
    let asked: number | null = null;
    const onScroll = () => {
      if (asked === null)
        asked = requestAnimationFrame(() => {
          asked = null;
          setScrollTop(el.scrollTop);
        });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener('scroll', onScroll);
      if (asked !== null) cancelAnimationFrame(asked);
    };
  }, []);

  useEffect(() => {
    const el = box.current!;
    const to = scrollFor(chosen, el.scrollTop, height, ROW);
    if (to !== null) el.scrollTop = to;
  }, [chosen, height]);

  const at = windowOf(scrollTop, height, ROW, count);
  const rows = source.read(at.first, at.last);

  const onKeyDown = (event: KeyboardEvent) => {
    const page = Math.max(1, Math.floor(height / ROW) - 1);
    const to = { ArrowDown: chosen + 1, ArrowUp: chosen - 1, PageDown: chosen + page, PageUp: chosen - page, Home: 0, End: count - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setChosen(Math.max(0, Math.min(count - 1, to)));
  };

  return (
    <div class="mg-table" ref={box} tabIndex={0} role="grid" aria-label={label} aria-rowcount={count + 1} aria-colcount={source.fields.length + 1} aria-activedescendant={`row-${label}-${chosen}`} onKeyDown={onKeyDown}>
      <div class="mg-table-head" role="row" aria-rowindex={1} style={{ gridTemplateColumns: columns, width: `${width}px` }}>
        <div class="mg-cell mg-frozen" role="columnheader">
          #
        </div>
        {source.fields.map((field) => (
          <div key={field.id} class={`mg-cell${field.kind === 'number' ? ' mg-number' : ''}`} role="columnheader">
            {field.name}
          </div>
        ))}
      </div>
      <div class="mg-table-rows" style={{ height: `${at.height}px`, width: `${width}px` }}>
        {rows.map((row, offset) => {
          const index = at.first + offset;
          return (
            <div
              key={index}
              id={`row-${label}-${index}`}
              class="mg-row"
              role="row"
              aria-rowindex={index + 2}
              aria-selected={index === chosen}
              style={{ gridTemplateColumns: columns, transform: `translateY(${index * ROW}px)` }}
              onClick={() => setChosen(index)}
            >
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
