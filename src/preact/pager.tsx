import { scrollIn, type Spaced } from '../core/windowed.ts';
import { createPortal } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { displaySize, numbered, pageWords, showing, typedNumber } from '../core/tablepages.ts';
import type { Pages, SizeChoice, TablePages } from '../core/tablepages.ts';
import { Popover } from './fields.tsx';
import { useKept } from './places.tsx';
import type { TableViewProps } from './tablelook.ts';

interface Choice {
  options: TablePages;
  choice?: SizeChoice;
  select: (size?: SizeChoice) => void;
  missing?: boolean;
}
export function SizeButton({ options, choice, select, missing, inBar, anchor, close }: Choice & {
  inBar?: boolean; anchor?: Element | null; close?: () => void;
}) {
  const names = { ...pageWords, ...options.names };
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const expanded = open || !!close;
  useLayoutEffect(() => {
    if (expanded) first.current?.focus({preventScroll:true});
  },[expanded]);
  const move = (event:KeyboardEvent) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); away(); return; }
    const lines = [...(first.current?.parentElement?.querySelectorAll<HTMLElement>('button,input') ?? [])];
    const at = lines.indexOf(event.target as HTMLElement);
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!delta && event.key !== 'Tab') return;
    event.preventDefault();
    event.stopPropagation();
    const by = delta || (event.shiftKey ? -1 : 1);
    lines[(at + by + lines.length) % lines.length]?.focus();
  };
  const usual = displaySize(undefined,options);
  const size = displaySize(choice,options);
  const most = options.most ?? 200;
  const away = () => {
    setOpen(false);
    setError(false);
    close?.();
    (anchor as HTMLElement ?? button.current)?.focus();
  };
  const pick = (value?: SizeChoice) => { away(); select(value); };
  const line = (label:string, value?:SizeChoice) =>
    <button ref={value === undefined ? first : undefined} type="button" aria-pressed={choice === value} onClick={() => pick(value)}>{label}</button>;
  return <>
    <button type="button" class="mg-size-choice" ref={button} aria-haspopup="dialog" aria-expanded={expanded}
      onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } }}
      onClick={() => expanded ? away() : setOpen(true)}>{inBar ? names.size : size ? `${size} ${names.per}` : names.off} ▾</button>
    {typeof document !== 'undefined' && createPortal(<Popover open={expanded} anchor={() => (anchor as HTMLElement ?? button.current)} label={names.size} close={away} class="mg-size-menu">
      <div class="mg-turn-options" onKeyDown={move}>
      {missing && <p>{names.missing}</p>}
      {line(`${names.usual}: ${usual || names.off}`)}
      {line(names.off, 'off')}
      {(options.sizes ?? [25,50,75,100]).filter(n => n > 0 && n <= most).map(n => line(String(n), n))}
      <form onSubmit={event => {
        event.preventDefault();
        const n = typedNumber(String(new FormData(event.currentTarget).get('size')), most);
        if (n) pick(n); else setError(true);
      }}>
        <input spellcheck={false} class="mg-input" inputMode="numeric" name="size" aria-label={names.other} placeholder={names.other} />
        <button type="submit" aria-label={names.size}>✓</button>
      </form>
      {error && <span role="alert">{names.invalid(most)}</span>}
      </div>
    </Popover>, document.body)}
  </>;
}

export type Pager<T> = import("../core/paged.ts").Pager<T>;
export interface PagerProps {
  count: number;
  size: number;
  current: number;
  onPage: (current: number) => void;
  label?: string;
  atLeast?: boolean;
  names?: TablePages['names'];
  sizes?: Choice;
}

/** Turn through numbered pages of a list or table, or type the page to show. */
export function Pager({ count, size, current, onPage, label, atLeast, names: given, sizes }: PagerProps) {
  const names = { ...pageWords, ...given };
  const [typed,setTyped] = useState<string|null>(null);
  useEffect(() => setTyped(null), [current,size]);
  const span = numbered(count,size,current);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current;
    return () => {
      if (!el?.contains(document.activeElement)) return;
      const frame = el.closest('.mg-paged');
      const target = frame?.closest('.mg-views')?.querySelector<HTMLElement>('.mg-views-tools .mg-size-choice')
        ?? frame?.querySelector<HTMLElement>('.mg-table');
      queueMicrotask(() => target?.focus({preventScroll:true}));
    };
  },[]);
  if (!size || span.last < 2) return null;
  const n = span.current;
  const end = (atLeast ? names.least + ' ' : '') + span.last;
  const say = `${names.page} ${n} ${names.of} ${end}, ${names.rows} ${span.from+1} ${names.through} ${span.to} ${names.of} ${atLeast ? names.least + ' ' : ''}${count.toLocaleString()}`;
  const step = (by: number, name:string) => {
    const disabled = n+by < 1 || n+by > span.last;
    return <button type="button" aria-label={name} aria-disabled={disabled} onClick={() => !disabled && onPage(n+by)}>{by > 0 ? '›' : '‹'}</button>;
  };
  return <div ref={root} class="mg-turn" role="group" aria-label={label ?? names.page}>
    <span class="mg-turn-line">
      {step(-1,names.previous)}
      {names.page}
      <input spellcheck={false} aria-label={names.page} inputMode="numeric" value={typed ?? String(n)} onInput={e => setTyped(e.currentTarget.value)} style={{width:`calc(${String(span.last).length}ch + 12px)`}}
        onFocus={e => e.currentTarget.select()} onBlur={() => setTyped(null)}
        onKeyDown={e => {
          if (e.key !== 'Enter' && e.key !== 'Escape') return;
          e.stopPropagation();
          e.preventDefault();
          const next = typedNumber(e.currentTarget.value,span.last);
          setTyped(null);
          if (e.key === 'Enter' && next && next !== n) onPage(next);
        }}/>
      {names.of} {end}
      {step(1,names.next)}
    </span>
    {sizes && <SizeButton {...sizes}/>}
    <span class="mg-turn-live" aria-live="polite" aria-atomic="true">{say}</span>
  </div>;
}

export interface PageView extends Choice {
  reset: string;
  outside: (n:number) => void;
}
export const optionsOf = (pages?: Pages): TablePages => typeof pages === 'object' ? pages : { size: pages ? 50 : 'off' };

export function useTurns(props: TableViewProps, box: {current: HTMLDivElement | null}, chosen:number|null, choose:(n:number|null)=>void) {
  const {source:base, pageView:view, pages, label, rowKey, openRow, follow} = props;
  const [own,setOwn] = useState<SizeChoice>();
  const options = view?.options ?? optionsOf(pages);
  const sizes = view ?? {options, choice: own, select: (n?:SizeChoice) => { setOwn(n); options.onSize?.(n); }};
  const size = follow || props.look === 'list' ? 0 : displaySize(sizes.choice,options);
  const reset = JSON.stringify([view?.reset,size]);
  const [place,keep] = useKept('pages.'+label, {reset, turns:{} as Record<string,number>});
  const turns = place.reset === reset ? place.turns : {};
  const folds = props.folds;
  const hidden = folds?.searching ? [] : folds?.folded ?? (props.bandsAs ? [] : undefined);
  const page = showing(base,size,turns,hidden);
  const names = { ...pageWords,...options.names };
  type Section = typeof page.sections[number];
  const pending = useRef<{row:number; top:number; explicit:boolean; select:boolean} | null>(null);
  const turn = (s:Section, n:number, target?:number) => {
    if (n<1 || n>s.last) return;
    const select = chosen !== null || document.activeElement === box.current;
    pending.current = {row:target ?? s.first,top:s.head,explicit:target !== undefined,select};
    keep({reset, turns:{...turns,[s.band]:n}});
    if (n !== s.current) options.onPage?.(n,page.groups ? s.band : undefined);
  };
  const reveal = (at:number, current = page) => {
    const s = current.locate(at);
    if (!page.enabled || !s || (!size && !s.shut) || at < s.offset) return;
    if (s.shut && folds) folds.onFold(folds.folded.filter(b => b !== s.band));
    const i = at-s.offset;
    const width = size || s.count;
    turn(s,1+Math.floor(i/width),s.first+i%width);
  };
  const revealAdded = (row: import('../core/windowed.ts').Row) => {
    const key = rowKey?.(row,base.count()-1);
    const current = showing(base,size,turns,hidden);
    const index = key && !base.loading ? base.read(0,base.count()).findIndex((r,i) =>
      !base.bandAt?.(i) && rowKey!(r,i) === key) : -1;
    // An app can fill defaults or copy the draft when inserting it. Look for the group that grew.
    const before = new Map(page.sections.map(s => [s.band,s.count]));
    const grew = current.sections.find(s => s.count > (before.get(s.band) ?? 0));
    reveal(index >= 0 ? index : grew ? grew.offset + grew.count - 1 : base.count()-1, current);
  };
  const state = size || hidden ? base.stands?.() : undefined;
  const ready = state === undefined || state === 'here';
  const paged = !!size && page.enabled;
  const revealNeeded = paged || page.sections.some(s => s.shut);
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!paged) return;
    const print = matchMedia('print');
    const update = () => setPrinting(print.matches);
    update();
    print.addEventListener('change', update);
    return () => print.removeEventListener('change', update);
  }, [paged]);
  useLayoutEffect(() => {
    if (!ready) return;
    if (place.reset !== reset || page.sections.some(s => (turns[s.band] ?? 1) !== s.current)) {
      keep({reset,turns:Object.fromEntries(page.sections.map(s => [s.band,s.current]))});
      if (place.reset !== reset) options.onPage?.(1);
      else for (const s of page.sections) {
        if ((turns[s.band] ?? 1) !== s.current) options.onPage?.(s.current,page.groups ? s.band : undefined);
      }
      if (box.current) box.current.scrollTop = 0;
      choose(null);
    }
  },[reset,ready,page.count]);
  const seen = useRef<{open?:string|null; chosen?:number|null}>({});
  useEffect(() => {
    if (!ready || !page.enabled || !page.count) return;
    const previous = seen.current;
    seen.current = {open:openRow,chosen:props.chosen};
    if (!revealNeeded) return;
    if (props.chosen != null && props.chosen !== previous.chosen) reveal(props.chosen);
    if (openRow == null || openRow === previous.open) return;
    if (base.locateRow) {
      let live = true;
      void base.locateRow(openRow).then(i => { if (live && i != null) reveal(i); }, () => {});
      return () => {live=false;};
    }
    if (folds && !rowKey && Number.isInteger(Number(openRow))) reveal(Number(openRow));
    if (rowKey && !base.loading) {
      const i = base.read(0,page.count).findIndex((row,i) => !base.bandAt?.(i) && rowKey(row,i) === openRow);
      if (i >= 0) reveal(i);
    }
  },[openRow,props.chosen,ready,!!page.count,reset]);
  useLayoutEffect(() => {
    const other = page.enabled && props.picked ? [...props.picked.rows].filter(i => page.local(i)<0 && !page.locate(i)?.shut).length : 0;
    view?.outside(other);
  },[props.picked,place,reset,page.count,hidden]);
  const pager = (s?:Section) => page.enabled && s && !s.shut && s.last>1 ?
    <Pager count={s.count} current={s.current} label={s.band || label} size={size} atLeast={base.atLeast?.()} names={names} sizes={sizes} onPage={n => turn(s,n)}/> : null;
  const foot = !page.groups && pager(page.sections[0]);
  const framed = !follow && props.look !== 'list' && !!(view || pages);
  const controls = foot || (framed && !view && <SizeButton {...sizes} missing={page.groups===null} inBar/>);
  const step = (row:number, by:number) => {
    const s = page.section(row);
    if (!page.enabled || !s || s.shut || s.last<2) return false;
    turn(s,s.current+by);
    return true;
  };
  // Measure the label and wrapped buttons at their actual text and touch sizes.
  const [heights,setHeights] = useState(new Map<number,number>());
  useLayoutEffect(() => {
    const grid = box.current;
    if (grid?.dataset.turns !== 'compact') return;
    const observer = new ResizeObserver(entries => {
      const next = new Map(heights);
      for (const {target} of entries) {
        const index = Number(target.parentElement?.getAttribute('aria-rowindex'))-2;
        next.set(index,Math.ceil(target.getBoundingClientRect().height));
      }
      if ([...next].some(([i,h])=>heights.get(i)!==h)) setHeights(next);
    });
    grid.querySelectorAll('.mg-band-cell:has(.mg-turn)').forEach(cell=>observer.observe(cell));
    return () => observer.disconnect();
  });
  return {...page,
    /** Wrap the grid when the size choice must remain available. */
    framed,
    /** Draw all rows of the current page for print. */
    printing: paged && printing, names, revealNeeded,
    /** Locate an inserted row after the source has changed. */
    revealAdded,
    /** Turn the group containing the keyboard row. */
    step,
    /** Footer pager or the standalone size choice. */
    controls,
    /** Only a heading with multiple pages needs extra room. */
    headingHeight(i:number,line:number) {
      const s = page.section(i);
      return s && !s.shut && s.last>1 ? heights.get(page.absolute(i)) ?? line*3 : line;
    },
    /** Pager beside a group heading, in displayed coordinates. */
    band:(i:number) => {
      const s = page.section(i);
      return page.groups && s?.head === i ? pager(s) : null;
    },
    /** Apply a pending turn after layout, keeping an already visible target still. */
    position(space:Spaced,height:number) {
      const next = pending.current;
      const el = box.current;
      if (!next || !el) return;
      pending.current = null;
      if (next.explicit) {
        const to = scrollIn(space,next.row,el.scrollTop,height);
        if (to !== null) el.scrollTop = to;
        choose(next.row);
      } else {
        el.scrollTop = space.top(next.top);
        if (next.select) {
          choose(next.row);
          props.onChoose?.(page.absolute(next.row));
        }
      }
    }};
}
