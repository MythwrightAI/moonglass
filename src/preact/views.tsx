// A table's views in Preact (decision 0031): the views as tabs (each with its menu: rename, duplicate, share or keep to
// oneself, remove), a search, the filter's rules and the sorts and the group as chips under them (+ Filter adds a
// rule), a bar saying a shared view is changed for you only (Reset, Save for everyone), and the windowed table showing
// the view, its column heads each with a menu (sort, group, filter, hide, move). The rules are `src/core/views.ts`.
//
//   <TableViews app={app} source={orders} label="Orders" views={[{ id: 'all', name: 'All', shared: true }]} onViews={keep} />

import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { moveItem } from '../core/drag.ts';
import type { MenuItem } from '../core/menu.ts';
import type { Colour, ColourRule, ViewLayout } from '../core/layouts.ts';
import { COLOURS, dateField, LAYOUT_NAMES, LAYOUTS, titleField } from '../core/layouts.ts';
import type { Op, Rule, View } from '../core/views.ts';
import type { Picked } from '../core/picking.ts';
import { NOTHING_PICKED } from '../core/picking.ts';
import { ask } from '../core/cells.ts';
import { changed, drafted, OPS, ruleSaid, viewedFields, viewedSource } from '../core/views.ts';
import { BulkBar } from './bulk.tsx';
import type { Row, TableSource } from '../core/windowed.ts';
import { CalendarView } from './calendar.tsx';
import { Cards } from './gallery.tsx';
import { Popover, Select } from './fields.tsx';
import { TableView } from './table.tsx';
import { Glide } from './glide.tsx';

export interface TableViewsProps {
  app: MoonGlass;
  source: TableSource;
  label: string;
  /** The views there are to begin with; the first is shown. */
  views: readonly View[];
  /** Told the views as they change (a draft saved, a view added or renamed), to keep them. */
  onViews?: (views: View[]) => void;
  /** Told a row opened from a gallery, a list or a calendar: the row and its place in the source. */
  onOpen?: (row: Row, at: number) => void;
  /** Today, as `YYYY-MM-DD`, for a calendar (a check gives its own). */
  today?: string;
}

let made = 0;

/** A record without one of its keys. */
function withoutKey<T>(was: Record<string, T>, key: string): Record<string, T> {
  const next = { ...was };
  delete next[key];
  return next;
}

export function TableViews({ app, source, label, views: given, onViews, onOpen, today }: TableViewsProps) {
  const [views, setViewsNow] = useState<View[]>(() => [...given]);
  const [at, setAt] = useState(given[0]?.id ?? '');
  const [drafts, setDrafts] = useState<Record<string, View>>({});
  const [words, setWords] = useState('');
  const [asking, setAsking] = useState<Rule | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [colouring, setColouring] = useState<Rule | null>(null);
  const adder = useRef<HTMLButtonElement>(null);
  const colourer = useRef<HTMLButtonElement>(null);
  const setViews = (next: View[]) => {
    setViewsNow(next);
    onViews?.(next);
  };
  const view = views.find((one) => one.id === at) ?? views[0]!;
  const draft = drafts[view.id];
  const shown = draft ?? view;
  // A source whose server shows views is asked for the view a page at a time (decision 0064); else it is kept here.
  const viewed = useMemo(() => (source.viewed ? source.viewed(shown, words) : viewedSource(source, shown, words)), [source, shown, words]);
  // A view the server shows is a table: the other layouts draw every row they show, which is never had here.
  const layouts = source.viewed ? (['table'] as const) : LAYOUTS;
  // Drawn again as the source's rows change, whatever the layout: a calendar's row moved, a gallery's card changed.
  const [, redraw] = useState(0);
  useEffect(() => viewed.listen?.(() => redraw((n) => n + 1)), [viewed]);
  // The rows chosen are places in what the view shows: another view, or other words, lets them go.
  const [picked, setPicked] = useState<Picked>(NOTHING_PICKED);
  useEffect(() => setPicked(NOTHING_PICKED), [viewed]);

  // A change to what the view shows: a draft of a shared view, the view itself if it is one's own.
  const change = (what: Partial<View>) => {
    const next = changed(view, draft, what);
    if (next.draft) setDrafts((was) => ({ ...was, [view.id]: next.draft! }));
    else setViews(views.map((one) => (one.id === view.id ? next.view : one)));
  };
  const rules = (shown.filter?.rules ?? []).filter((one): one is Rule => 'field' in one);
  const layout: ViewLayout = source.viewed ? 'table' : (shown.layout ?? 'table');
  const shownFields = viewedFields(source.fields, shown);
  const title = titleField(shownFields, shown.title);
  const dates = source.fields.filter((one) => one.kind === 'date' || one.id === shown.date);
  const date = dateField(source.fields, shown.date);
  const opened = (row: Row, index: number) => onOpen?.(row, viewed.sourceAt(index) ?? index);
  const fields = source.fields;
  const nameOf = (id: string) => fields.find((one) => one.id === id)?.name ?? id;

  // The column heads' menu and the views' menu, registered while the views are drawn; they read the latest state.
  const now = useRef({ view, shown, change, views, setViews });
  now.current = { view, shown, change, views, setViews };
  useEffect(() => {
    const column = app.menus.add({
      id: 'mg.column',
      title: 'Column',
      items: (id): MenuItem[] => {
        if (!id) return [];
        const { shown: current, change: alter } = now.current;
        const ordered = viewedFields(fields, current).map((one) => one.id);
        const at = ordered.indexOf(id);
        const move = (by: number) => alter({ order: moveItem(ordered, at, at + by) });
        return [
          { id: 'up', label: 'Sort ascending', run: () => alter({ sorts: [{ field: id, dir: 'up' }] }) },
          { id: 'down', label: 'Sort descending', run: () => alter({ sorts: [{ field: id, dir: 'down' }] }) },
          current.group === id ? { id: 'ungroup', label: 'Ungroup', run: () => alter({ group: null }) } : { id: 'group', label: `Group by ${nameOf(id)}`, run: () => alter({ group: id }) },
          { id: 'filter', label: `Filter by ${nameOf(id)}…`, run: () => setAsking({ field: id, op: 'is', value: '' }) },
          { kind: 'separator' },
          { id: 'left', label: 'Move left', disabled: at <= 0, run: () => move(-1) },
          { id: 'right', label: 'Move right', disabled: at >= ordered.length - 1, run: () => move(1) },
          { id: 'hide', label: `Hide ${nameOf(id)}`, disabled: ordered.length <= 1, run: () => alter({ hidden: [...(current.hidden ?? []), id] }) },
          ...(current.hidden?.length ? [{ id: 'show', label: 'Show every column', run: () => alter({ hidden: [] }) }] : []),
        ];
      },
    });
    const tab = app.menus.add({
      id: 'mg.view',
      title: 'View',
      items: (id): MenuItem[] => {
        const { views: all, setViews: set } = now.current;
        const one = all.find((each) => each.id === id);
        if (!one) return [];
        return [
          { id: 'rename', label: 'Rename', run: () => setRenaming(one.id) },
          { id: 'duplicate', label: 'Duplicate', run: () => set([...all, { ...one, id: `view-${++made}`, name: `${one.name} copy`, shared: false }]) },
          { id: 'share', label: one.shared ? 'Keep it to myself' : 'Share with everyone', run: () => set(all.map((each) => (each.id === one.id ? { ...each, shared: !each.shared } : each))) },
          { kind: 'separator' },
          { id: 'remove', label: 'Remove', danger: true, disabled: all.length <= 1, run: () => (set(all.filter((each) => each.id !== one.id)), setAt(all.find((each) => each.id !== one.id)!.id)) },
        ];
      },
    });
    return () => (column(), tab());
  }, [app]);

  const addRule = (rule: Rule) => {
    change({ filter: { join: shown.filter?.join ?? 'all', rules: [...(shown.filter?.rules ?? []), rule] } });
    setAsking(null);
  };
  return (
    <div class="mg-views">
      <div class="mg-views-tabs" role="tablist" aria-label={`${label}: views`}>
        <Glide chosen='[aria-selected="true"]' class="mg-views-mark" axis="x" />
        {views.map((one) =>
          renaming === one.id ? (
            <input
              key={one.id}
              class="mg-input mg-views-rename"
              aria-label="The view's name"
              value={one.name}
              ref={(element) => {
                if (element && document.activeElement !== element) requestAnimationFrame(() => element.select());
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') setViews(views.map((each) => (each.id === one.id ? { ...each, name: event.currentTarget.value.trim() || each.name } : each)));
                if (event.key === 'Enter' || event.key === 'Escape') (event.preventDefault(), setRenaming(null));
              }}
              onBlur={() => setRenaming(null)}
            />
          ) : (
            <button key={one.id} type="button" role="tab" class="mg-views-tab" aria-selected={one.id === view.id} data-menu="mg.view" data-menu-context={one.id} onClick={() => setAt(one.id)}>
              {one.name}
              {one.shared && <span class="mg-views-shared">shared</span>}
            </button>
          ),
        )}
        <button
          type="button"
          class="mg-views-add"
          aria-label="New view"
          onClick={() => {
            const id = `view-${++made}`;
            setViews([...views, { id, name: `View ${views.length + 1}`, shared: false }]);
            setAt(id);
          }}
        >
          +
        </button>
      </div>
      <div class="mg-views-tools">
        <input class="mg-input mg-views-search" type="search" placeholder="Search" aria-label={`Search ${label}`} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        {rules.map((rule, i) => (
          <span key={`${rule.field}-${i}`} class="mg-views-chip">
            {ruleSaid(rule, fields)}
            <button type="button" aria-label={`Remove the rule ${ruleSaid(rule, fields)}`} onClick={() => change({ filter: { join: shown.filter?.join ?? 'all', rules: rules.filter((_, k) => k !== i) } })}>
              ×
            </button>
          </span>
        ))}
        {rules.length > 1 && (
          <button type="button" class="mg-views-join" onClick={() => change({ filter: { join: shown.filter?.join === 'any' ? 'all' : 'any', rules } })}>
            {shown.filter?.join === 'any' ? 'Any of these' : 'All of these'}
          </button>
        )}
        {(shown.sorts ?? []).map((sort) => (
          <span key={sort.field} class="mg-views-chip">
            <button type="button" class="mg-views-chip-word" onClick={() => change({ sorts: (shown.sorts ?? []).map((one) => (one.field === sort.field ? { ...one, dir: one.dir === 'up' ? 'down' : 'up' } : one)) })}>
              {nameOf(sort.field)} {sort.dir === 'up' ? '↑' : '↓'}
            </button>
            <button type="button" aria-label={`Stop sorting by ${nameOf(sort.field)}`} onClick={() => change({ sorts: (shown.sorts ?? []).filter((one) => one.field !== sort.field) })}>
              ×
            </button>
          </span>
        ))}
        {shown.group && (
          <span class="mg-views-chip">
            Grouped by {nameOf(shown.group)}
            <button type="button" aria-label="Ungroup" onClick={() => change({ group: null })}>
              ×
            </button>
          </span>
        )}
        {(shown.colours ?? []).map((one, i) => (
          <span key={`colour-${i}`} class="mg-views-chip mg-views-colour" data-colour={one.colour}>
            <span class="mg-views-swatch" aria-hidden="true" />
            {ruleSaid(one.rule, fields)}
            <button type="button" aria-label={`Remove the colour for ${ruleSaid(one.rule, fields)}`} onClick={() => change({ colours: (shown.colours ?? []).filter((_, k) => k !== i) })}>
              ×
            </button>
          </span>
        ))}
        <button ref={adder} type="button" class="mg-views-filter" onClick={() => setAsking({ field: fields[0]?.id ?? '', op: 'is', value: '' })}>
          + Filter
        </button>
        <button ref={colourer} type="button" class="mg-views-filter" onClick={() => setColouring({ field: fields[0]?.id ?? '', op: 'is', value: '' })}>
          + Colour
        </button>
        <span class="mg-views-layout">
          <Select label="Layout" value={layout} options={layouts.map((one) => ({ value: one, label: LAYOUT_NAMES[one] }))} onChange={(next: ViewLayout) => change({ layout: next })} />
          {(layout === 'gallery' || layout === 'list') && <Select label="Titled by" value={title?.id ?? ''} options={shownFields.map((one) => ({ value: one.id, label: one.name }))} onChange={(next) => change({ title: next })} />}
          {layout === 'calendar' && dates.length > 0 && <Select label="Placed by" value={date?.id ?? ''} options={dates.map((one) => ({ value: one.id, label: one.name }))} onChange={(next) => change({ date: next })} />}
        </span>
        <span class="mg-views-count">{viewed.rows()} of {viewed.total()}</span>
      </div>
      {drafted(view, draft) && (
        <div class="mg-views-draft" role="status">
          <span>Changed for you only.</span>
          <button type="button" class="mg-button quiet" onClick={() => setDrafts((was) => withoutKey(was, view.id))}>
            Reset
          </button>
          <button
            type="button"
            class="mg-button"
            onClick={() => {
              setViews(views.map((one) => (one.id === view.id ? { ...draft!, id: one.id, name: one.name, shared: true } : one)));
              setDrafts((was) => withoutKey(was, view.id));
            }}
          >
            Save for everyone
          </button>
        </div>
      )}
      <Popover open={asking !== null} anchor={() => adder.current} close={() => setAsking(null)} label="A filter's rule" class="mg-views-rule">
        {asking && <RuleEditor rule={asking} fields={fields.map((one) => ({ value: one.id, label: one.name }))} onDone={addRule} onCancel={() => setAsking(null)} />}
      </Popover>
      <Popover open={colouring !== null} anchor={() => colourer.current} close={() => setColouring(null)} label="A colour for the rows that keep to a rule" class="mg-views-rule">
        {colouring && <ColourEditor rule={colouring} fields={fields.map((one) => ({ value: one.id, label: one.name }))} onDone={(made) => (setColouring(null), change({ colours: [...(shown.colours ?? []), made] }))} onCancel={() => setColouring(null)} />}
      </Popover>
      <div class="mg-views-table" data-layout={layout}>
        {layout === 'table' && <TableView key={view.id} source={viewed} label={label} app={app} headMenu="mg.column" picked={picked} onPick={setPicked} />}
        {(layout === 'gallery' || layout === 'list') && (
          <Cards key={`${view.id}-${layout}`} shown={viewed.shown()} colourAt={viewed.colourAt} fields={shownFields} title={title} label={label} list={layout === 'list'} picked={picked} onPick={setPicked} onOpen={opened} />
        )}
        {layout === 'calendar' && (
          <CalendarView
            key={view.id}
            shown={viewed.shown()}
            colourAt={viewed.colourAt}
            date={date}
            title={titleField(shownFields, shown.title)}
            label={label}
            today={today}
            onOpen={opened}
            span={shown.span ?? 'month'}
            onSpan={(next) => change({ span: next })}
            onMove={viewed.change && date ? async (index, value) => {
              const said = await ask(() => viewed.change!(index, date.id, value));
              return said.ok ? null : (said.why ?? 'That move was not taken.');
            } : undefined}
          />
        )}
        <BulkBar app={app} table={label} source={viewed} picked={picked} onPick={setPicked} />
      </div>
    </div>
  );
}

/** A rule being made: its column, how it compares, and the value (none for empty or not). */
function RuleEditor({ rule, fields, onDone, onCancel, children }: { rule: Rule; fields: { value: string; label: string }[]; onDone: (rule: Rule) => void; onCancel: () => void; children?: ComponentChildren }) {
  const [now, setNow] = useState(rule);
  const value = useRef<HTMLInputElement>(null);
  useEffect(() => void requestAnimationFrame(() => value.current?.focus()), []);
  const needs = now.op !== 'is empty' && now.op !== 'is not empty';
  return (
    <form
      class="mg-views-rule-form"
      onSubmit={(event) => {
        event.preventDefault();
        onDone(needs ? now : { field: now.field, op: now.op });
      }}
      onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), onCancel())}
    >
      <Select label="Column" value={now.field} options={fields} onChange={(field) => setNow({ ...now, field })} />
      <Select label="How" value={now.op} options={OPS as readonly Op[]} onChange={(op) => setNow({ ...now, op })} />
      {needs && <input ref={value} class="mg-input" aria-label="Value" value={now.value ?? ''} onInput={(event) => setNow({ ...now, value: event.currentTarget.value })} />}
      {children}
      <button type="submit" class="mg-button">
        Add
      </button>
    </form>
  );
}

/** A colour for the rows that keep to a rule: the rule, as a filter's is made, and the colour. */
function ColourEditor({ rule, fields, onDone, onCancel }: { rule: Rule; fields: { value: string; label: string }[]; onDone: (made: ColourRule) => void; onCancel: () => void }) {
  const [colour, setColour] = useState<Colour>('green');
  return (
    <RuleEditor rule={rule} fields={fields} onDone={(made) => onDone({ rule: made, colour })} onCancel={onCancel}>
      <Select label="Colour" value={colour} options={COLOURS} onChange={setColour} />
    </RuleEditor>
  );
}
