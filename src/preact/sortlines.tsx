import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dropIndex, moveItem, reorderKey } from '../core/drag.ts';
import { focusLater } from '../core/keyboard.ts';
import type { Field } from '../core/windowed.ts';
import type { Sort } from '../core/views.ts';
import { Glyph } from './glyphs.tsx';

interface Props {
  fields: readonly Field[];
  sorts: readonly Sort[];
  single?: string;
  close: () => void;
  change: (next: Sort[]) => void;
}

/** The order of the sorts is the order in which ties are broken. */
export function SortLines({ fields, sorts, single, close, change }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [carry, setCarry] = useState<{ from: number; to: number; boxes: DOMRect[]; top: number } | null>(null);
  const pointer = useRef(0);
  const lines = () => box.current?.querySelectorAll<HTMLElement>('.mg-sort-line');
  const focus = (at: number, grip = false) => focusLater(() => lines()?.[at]?.querySelector<HTMLElement>(grip ? 'button' : 'select'));
  useLayoutEffect(() => focus(0), []);
  const move = (from: number, to: number) => {
    if (from !== to) change(moveItem(sorts, from, to));
    focus(to, true);
  };
  const free = fields.filter(field => !sorts.some(sort => sort.field === field.id));
  const preview = carry ? moveItem(sorts, carry.from, carry.to) : sorts;
  // The lines were read as the drag began: what has scrolled since is taken off where the pointer is (moonglass-371).
  const landing = () => dropIndex(pointer.current - (box.current!.getBoundingClientRect().top - carry!.top), carry!.boxes, 'y', carry!.from);
  const follow = () => {
    const to = landing();
    if (to !== carry!.to) setCarry({ ...carry!, to });
  };
  useLayoutEffect(() => {
    if (!carry) return;
    window.addEventListener('scroll', follow, true);
    return () => window.removeEventListener('scroll', follow, true);
  }, [carry]);
  return (
    <div ref={box} class="mg-sort-lines"
      onPointerMove={event => {
        if (!carry) return;
        pointer.current = event.clientY;
        follow();
      }}
      onPointerCancel={() => setCarry(null)}
      onPointerUp={event => {
        pointer.current = event.clientY;
        if (carry) move(carry.from, landing());
        setCarry(null);
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          event.preventDefault();
          if (carry) setCarry(null);
          else close();
        }
      }}>
      {preview.map(({ field, dir }, at) => {
        const name = fields.find(one => one.id === field)?.name ?? field;
        const replace = (sort: Sort) => change(sorts.map((one, i) => i === at ? sort : one));
        return (
          <div class="mg-sort-line" key={field} data-moving={carry?.to === at || undefined}>
            {sorts.length > 1 ? <button type="button" aria-label={`Move ${name} sort`} class="mg-sort-handle"
              aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
              onKeyDown={event => {
                const to = event.altKey ? reorderKey(at, sorts.length, event.key) : null;
                if (to === null || carry) return;
                event.preventDefault();
                move(at, to);
              }}
              onPointerDown={event => {
                if (event.button !== 0) return;
                event.currentTarget.focus();
                box.current?.setPointerCapture(event.pointerId);
                pointer.current = event.clientY;
                setCarry({ from: at, to: at, boxes: Array.from(lines() ?? [], line => line.getBoundingClientRect()), top: box.current!.getBoundingClientRect().top });
              }}>⠿</button> : <span class="mg-sort-handle" />}
            <select class="mg-input" aria-label={`Column for sort ${at + 1}`} value={field}
              onChange={event => {
                replace({ field: event.currentTarget.value, dir });
                focus(at);
              }}>
              {[{ id: field, name }, ...free].map(one => <option key={one.id} value={one.id}>{one.name}</option>)}
            </select>
            <select class="mg-input" aria-label={`Direction for ${name}`} value={dir}
              onChange={event => replace({ field, dir: event.currentTarget.value === 'up' ? 'up' : 'down' })}>
              <option value="up">Ascending</option>
              <option value="down">Descending</option>
            </select>
            <button type="button" aria-label={`Remove ${name} sort`} onClick={() => {
              change(sorts.filter((_, i) => i !== at));
              if (sorts.length > 1) focus(Math.min(at, sorts.length - 2));
            }}><Glyph name="cross" /></button>
          </div>
        );
      })}
      <div class="mg-sort-actions">
        {free.length > 0 && <button type="button" disabled={!!single} title={single} onClick={() => {
          change([...sorts, { field: free[0]!.id, dir: 'up' }]);
          focus(sorts.length);
        }}><Glyph name="plus" />Add a sort</button>}
        <button type="button" onClick={() => change([])}>Stop sorting</button>
      </div>
      {single && <span>{single}</span>}
    </div>
  );
}
