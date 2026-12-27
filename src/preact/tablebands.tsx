import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { scrollIn, type Row, type Spaced } from '../core/windowed.ts';
import type { TableViewProps } from './tablelook.ts';
import type { useTurns } from './pager.tsx';
import { tooltip } from '../core/tooltip.ts';
import type { Picked } from '../core/picking.ts';
import { foldBox } from './outline.tsx';
import { ChoiceTag } from './tagselect.tsx';

type Page = ReturnType<typeof useTurns>;

/** Keep one group button in the Tab order, including while its row is outside the window. */
export function useBands(props: TableViewProps, page: Page, box: {current: HTMLDivElement | null},
  space: Spaced, height: number, top: number, chosen: number | null, choose: (i: number | null) => void) {
  const { folds, bandField, bandsAs, bandCount } = props;
  const enabled = !!folds && !!page.groups;
  const sections = enabled ? page.sections : [];
  const [last, setLast] = useState<string>();
  const stop = !enabled ? undefined : sections.find(s => s.band === last)
    ?? sections.find(s => space.top(s.head) >= top && space.top(s.head) < top + height)
    ?? page.section(space.at(top));
  const anchor = useRef<string | undefined>(undefined);
  const pending = useRef<string | undefined>(undefined);
  // Remember focus before reconciliation removes a heading, even if grouping itself goes away.
  const active = box.current?.ownerDocument.activeElement;
  const focused = active?.matches('.mg-band-fold') && box.current?.contains(active) ? active : null;
  const previous = useRef(page);
  const go = (band: string) => {
    pending.current = band;
    setLast(band);
  };
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = page;
    const el = box.current;
    if (focused && !focused.isConnected && document.activeElement === document.body) el?.focus({preventScroll:true});
    if (!enabled || !el) { anchor.current = undefined; return; }
    // Keep the same data row when a group above changes its height.
    if (chosen !== null && old.groups && old.count === page.count &&
      old.sections.some((s,i) => s.shut !== sections[i]?.shut)) {
      const at = old.absolute(chosen);
      const group = page.locate(at);
      if (group?.shut) {
        choose(null);
        anchor.current = group.band;
        if (document.activeElement === el) go(group.band);
      } else if (group) {
        const local = page.local(at);
        choose(local < 0 ? null : local);
      }
    }
    if (pending.current === undefined) return;
    const target = sections.find(s => s.band === pending.current);
    if (!target) { pending.current = undefined; return; }
    const button = el.querySelector<HTMLButtonElement>(`[data-fold-head="${target.head}"]`);
    if (!button) return;
    pending.current = undefined;
    const y = scrollIn(space,target.head,el.scrollTop,height);
    if (y !== null) el.scrollTop = y;
    button.focus({preventScroll:true});
  });

  const skip = (row: number, step: number) => {
    if (!enabled || (props.source.add && row === page.source.count())) return row;
    while (row >= 0 && row < page.source.count() && page.section(row)?.head === row) row += step;
    return row < 0 || row >= page.source.count() ? null : row;
  };
  return {
    enabled,
    key: (i: number) => enabled ? 'band-' + page.section(i)?.band : i,
    clear: () => { anchor.current = undefined; },
    entry: (i: number | null) => anchor.current !== undefined || i === null ? null : skip(i,1),
    keepHidden(next: Picked, was: Picked): Picked {
      if (!enabled) return next;
      const kept = [...was.rows].filter(i => page.locate(i)?.shut);
      return kept.length ? {...next, rows:new Set([...next.rows, ...kept])} : next;
    },
    move(to: {row:number}, from: number | null, command: string, distance = 1) {
      if (!enabled) return true;
      const jump = command === 'table.page-up' || command === 'table.page-down';
      const vertical = jump || command === 'table.up' || command === 'table.down';
      const step = ['table.up','table.page-up','table.last','table.prev'].includes(command) ? -1 : 1;
      const start = vertical && from === null && sections.find(s => s.band === anchor.current);
      const row = start ? Math.max(0, Math.min(page.source.count()-1, start.head + step * (jump ? distance : 1))) : to.row;
      // Page keys can land among headings at either edge. Settle on the nearest data there.
      const next = skip(row, step) ?? (jump ? skip(row, -step) : null);
      if (next === null) return false;
      to.row = next;
      return true;
    },
    pin(rows: {index:number; row: Row | null}[]) {
      if (enabled && stop && !rows.some(r => r.index === stop.head)) rows.push({index:stop.head,row:{}});
    },
    button(i: number) {
      if (!page.groups || (!folds && !bandsAs)) return null;
      const s = page.section(i);
      if (!s) return null;
      const { band, shut } = s;
      const tag = bandsAs === 'tag' && bandField?.options?.includes(band);
      const description = folds?.description?.(band);
      const label = <>
        {tag ? <ChoiceTag option={band} tone={bandField?.tones?.[band]} /> : <strong>{band}</strong>}
        {description && <span class="mg-band-detail">{description}</span>}
        <span class="mg-band-count">{bandCount ? bandCount(s.count) : s.count}</span>
      </>;
      if (!folds) return <span class="mg-band-label">{label}</span>;
      const toggle = () => {
        if (!folds.searching) folds.onFold(shut ? folds.folded.filter(b => b !== band) : [...folds.folded,band]);
      };
      return <button type="button" class="mg-band-fold" data-fold-head={i} tabIndex={stop === s ? 0 : -1}
        {...(folds.searching ? tooltip('Clear the search to fold matching groups.') : {})}
        aria-expanded={!shut} aria-disabled={folds.searching || undefined} onFocus={() => setLast(band)}
        onClick={toggle} onKeyDown={event => {
          const key = event.key;
          if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey ||
              !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter',' '].includes(key)) return;
          event.stopPropagation();
          if (key === 'ArrowLeft' || key === 'ArrowRight') {
            event.preventDefault();
            if ((key === 'ArrowRight') === shut) toggle();
            return;
          }
          const index = sections.indexOf(s);
          const next = key === 'Home' ? 0 : key === 'End' ? sections.length-1 :
            key === 'ArrowUp' ? index-1 : key === 'ArrowDown' ? index+1 : null;
          if (next === null) return;
          event.preventDefault();
          const target = sections[next];
          if (target && target !== s) go(target.band);
        }}><span class="mg-band-mark">{foldBox(!shut)}</span>{label}</button>;
    },
  };
}
