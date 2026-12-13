// A table's views in Preact (decision 0031): the views as tabs (each with its menu: rename, duplicate, share or keep to
// oneself, remove), a search, the filter's rules and the sorts and the group as chips under them (+ Filter adds a
// rule), a bar saying a shared view is changed for you only (Reset, Save for everyone), and the windowed table showing
// the view, its column heads each with a menu (sort, group, filter, hide, move). The rules are `src/core/views.ts`.
//
//   <TableViews app={app} source={orders} label="Orders" views={[{ id: 'all', name: 'All', shared: true }]} onViews={keep} />

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { moveItem } from '../core/drag.ts';
import type { MenuItem } from '../core/menu.ts';
import type { Op, Rule, View } from '../core/views.ts';
import type { Picked } from '../core/picking.ts';
import { NOTHING_PICKED } from '../core/picking.ts';
import { changed, drafted, OPS, ruleSaid, viewedFields, viewedSource } from '../core/views.ts';
import { BulkBar } from './bulk.tsx';
import type { TableSource } from '../core/windowed.ts';
import { Popover, Select } from './fields.tsx';
import { TableView } from './table.tsx';

export interface TableViewsProps {
  app: MoonGlass;
  source: TableSource;
  label: string;
  /** The views there are to begin with; the first is shown. */
  views: readonly View[];
  /** Told the views as they change (a draft saved, a view added or renamed), to keep them. */
  onViews?: (views: View[]) => void;
}

let made = 0;

/** A record without one of its keys. */
function withoutKey<T>(was: Record<string, T>, key: string): Record<string, T> {
  const next = { ...was };
  delete next[key];
  return next;
}

export function TableViews({ app, source, label, views: given, onViews }: TableViewsProps) {
  const [views, setViewsNow] = useState<View[]>(() => [...given]);
  const [at, setAt] = useState(given[0]?.id ?? '');
  const [drafts, setDrafts] = useState<Record<string, View>>({});
  const [words, setWords] = useState('');
  const [asking, setAsking] = useState<Rule | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const adder = useRef<HTMLButtonElement>(null);
  const setViews = (next: View[]) => {
    setViewsNow(next);
    onViews?.(next);
  };
  const view = views.find((one) => one.id === at) ?? views[0]!;
  const draft = drafts[view.id];
  const shown = draft ?? view;
  const viewed = useMemo(() => viewedSource(source, shown, words), [source, shown, words]);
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
        <button ref={adder} type="button" class="mg-views-filter" onClick={() => setAsking({ field: fields[0]?.id ?? '', op: 'is', value: '' })}>
          + Filter
        </button>
        <span class="mg-views-count">{viewed.count() - (shown.group ? new Set(Array.from({ length: viewed.count() }, (_, i) => viewed.bandAt(i)).filter(Boolean)).size : 0)} of {viewed.total()}</span>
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
      <div class="mg-views-table">
        <TableView key={view.id} source={viewed} label={label} app={app} headMenu="mg.column" picked={picked} onPick={setPicked} />
        <BulkBar app={app} table={label} source={viewed} picked={picked} onPick={setPicked} />
      </div>
    </div>
  );
}

/** A rule being made: its column, how it compares, and the value (none for empty or not). */
function RuleEditor({ rule, fields, onDone, onCancel }: { rule: Rule; fields: { value: string; label: string }[]; onDone: (rule: Rule) => void; onCancel: () => void }) {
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
      <button type="submit" class="mg-button">
        Add
      </button>
    </form>
  );
}
