// A table's views in Preact (decision 0031): the views as tabs (each with its menu: rename, duplicate, share or keep to
// oneself, remove), a search, the filter's rules and the sorts and the group as chips under them (+ Filter adds a
// rule), a bar saying a shared view is changed for you only (Reset, Save for everyone), and the windowed table showing
// the view, its column heads each with a menu (sort, group, filter, hide, move). The rules are `src/core/views.ts`.
//
//   <TableViews app={app} source={orders} label="Orders" views={[{ id: 'all', name: 'All', shared: true }]} onViews={keep} />
//
// With `bar="icons"` (decision 0075, gap 36) the views are drawn as an app's page head arranges them: each tab with its
// layout's icon and no word of whether it is shared, a + that adds a view of a layout chosen from its menu, filter, sort
// and search as icons with the rules as chips under them, and the app's New as the primary button at the right; a
// view's layout and its colours are lines of the tab's menu.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { moveItem } from '../core/drag.ts';
import type { MenuItem } from '../core/menu.ts';
import type { Colour, ColourRule, Tint, ViewLayout } from '../core/layouts.ts';
import { COLOURS, dateField, LAYOUT_NAMES, LAYOUT_SAYS, LAYOUTS, tintedSource, titleField } from '../core/layouts.ts';
import { frozenUpTo } from '../core/frozen.ts';
import { totalName, totalsFor, totalSaid } from '../core/totals.ts';
import type { TotalNames } from '../core/totals.ts';
import { focusLater } from '../core/keyboard.ts';
import type { Rule, View } from '../core/views.ts';
import type { Called, Picked } from '../core/picking.ts';
import { NOTHING_PICKED } from '../core/picking.ts';
import { ask } from '../core/cells.ts';
import { tooltip } from '../core/tooltip.ts';
import { isKnown, listShows } from '../core/stands.ts';
import { changed, drafted, isOwnRule, ruleSaid, placedBeside, viewedFields, sameRows, viewedSource, withWidth } from '../core/views.ts';
import type { ViewEditing, ViewPart } from '../core/viewparts.ts';
import { propertiesShown, shownSaid } from '../core/viewparts.ts';
import type { FilterPart } from '../core/viewpick.ts';
import { editGroup, filterable, freshRule, isFilterGroup, partSaid, readRule, ruleIsKnown, ruleIsSaid, ruleOn, waysOf, withoutPart, withPart } from '../core/viewpick.ts';
import { BulkBar } from './bulk.tsx';
import type { Field, Row, TableSource } from '../core/windowed.ts';
import { CalendarView } from './calendar.tsx';
import { Cards, type CardsProps } from './gallery.tsx';
import { Popover, Select } from './fields.tsx';
import type { RowKey } from './rowkey.ts';
import { KIND_GLYPH, TableView } from './table.tsx';
import type { TableLookProps } from './tablelook.ts';
import { Glide } from './glide.tsx';
import { Glyph } from './glyphs.tsx';
import { FindWords, IconButton, openMenuOf, ViewTabs, ViewTools } from './head.tsx';
import type { FilterAsked } from './viewpick.tsx';
import { resolvedFilter } from '../core/filterdays.ts';
import { SortLines } from './sortlines.tsx';
import { FilterPick, SortPick } from './viewpick.tsx';

import { optionsOf, SizeButton } from './pager.tsx';
import type { PageView } from './pager.tsx';
export interface TableViewsProps {
  /** Show ordered sorts. A string explains why the source can take only one. */
  sortsMany?: boolean | string;
  /** Group names held by the app. Search keeps matches open without changing the list. */
  folds?: import('./tablelook.ts').TableProps['folds'];
  /** Show a choice value in its column's tone. */
  bandsAs?: 'tag';
  pages?: import('../core/tablepages.ts').Pages;
  app: MoonGlass;
  source: TableSource;
  label: string;
  /** The views there are to begin with; the first is shown. */
  views: readonly View[];
  /** Told the views as they change (a draft saved, a view added or renamed), to keep them. */
  onViews?: (views: View[]) => void;
  /**
   * Told a row opened from a grid (Enter or a double press on a cell not to be edited), a gallery, a list or a
   * calendar: the row and its place in the source.
   */
  onOpen?: (row: Row, at: number) => void;
  /** What a row is known by, whatever its place, so that a press begun on one ends on it though others come above it. */
  rowKey?: RowKey;
  /** What the rows are, one and several (`['order', 'orders']`), said while some are chosen: "2 orders chosen". */
  called?: Called;
  /** Today, as `YYYY-MM-DD`, for a calendar (a check gives its own). */
  today?: string;
  /** `words` (the usual): tabs, a search box, + Filter, + Colour and a layout's choice. `icons`: as a page head has them. */
  bar?: 'words' | 'icons';
  /** The app's one main action at the right of the tools (`icons`): a new row, as the app makes one. */
  onNew?: () => void;
  newLabel?: string;
  /** The app's drawing for each layout, in place of the kit's (`icons`). */
  icons?: Partial<Record<ViewLayout, ComponentChildren>>;
  /** How the table layout is drawn (decision 0076): `{ look: 'grid' }`, a foot, the app's cells, a row's menu. */
  table?: TableLookProps;
  /** Views whose body the app draws (decision 0077), by name: a form among the tabs with its own icon. */
  bodies?: Record<string, DrawnView>;
  /** Each shown field's width by id on release or reset. Use view.widths for widths kept with a view. */
  onWidths?: (widths: Readonly<Record<string, number>>) => void;
  /** Told the view shown (its draft, where it has one) as it is first drawn and as it changes (63). */
  onShown?: (view: View) => void;
  /** The table's foot for the view shown, in place of `table.foot`, with how many rows of data it holds (63). */
  footOf?: (view: View, held: number) => TableLookProps['foot'];
  /** New as a menu (`icons`): what the page can make, given by the app, opened by a press or the keys (64). */
  newItems?: () => readonly MenuItem[];
  /** The handle an app opens the view's parts by from outside its bar (gap 102), Property visibility, Filter, Sort, Group, and begins a new row by (moonglass-225). */
  editing?: ViewEditing;
  /**
   * The app's own lines at the top of a column's menu (gap 123), as Mythwright's has Choose icon…: given the field and
   * its head, which what a line opens is put under (the icon picker). A field's own icon is drawn by `table.headIcon`.
   */
  columnLines?: (field: Field, head: () => HTMLElement | null) => readonly MenuItem[];
  /**
   * A column's menu as Mythwright's (decision 0135, gap 172): opened by a press on the head, 252 px wide, headed by the
   * column's mark and its name (in a box that renames it, where `rename` is given) over what it is for (in a box, where
   * `onWords` is given), its lines 30 px with their marks.
   */
  columnMenu?: ColumnMenu;
  /**
   * How a gallery and a calendar are laid out (decision 0131, gaps 175 and 176): `choices: false` leaves Titled by and
   * Placed by out of the bar (the app offers them where it does), `spans: false` leaves the calendar a month with no
   * Month, Week and Day; `card` a gallery card's least height and width and the room round the cards and between them,
   * and the app's picture over each with a line of its own under it (`cover`, `line`, decision 0138).
   */
  layoutLook?: { choices?: boolean; spans?: boolean; weeks?: 'six' | 'touched'; monthHead?: 'around' | 'end'; monthSaid?: string; card?: Pick<CardsProps, 'least' | 'width' | 'room' | 'gap' | 'roomTop' | 'fixed' | 'cover' | 'coverHeight' | 'line' | 'bands' | 'ruleRoom'> & { fields?: CardsProps['fieldLook']; bandOf?: (row: Row) => string } };
  /** What a view's menu, opened on its tab, has of the app's own (moonglass-238): Copy link and Settings, or its lines chosen. */
  viewMenu?: ViewMenu;
  /** Each figure under a column as the app calls it, beside the figure and in Total under it (gap 308): `{ filled: 'Filled' }`. */
  totalNames?: TotalNames;
  /**
   * The app's own colours, in place of the views' rules and of making them here (moonglass-218): asked each row with no
   * field, and each of its cells with its field, in every layout.
   */
  tint?: Tint;
}

/** What the app adds to a view's menu, or says of its lines. Each is told the view as it is kept, not a draft of it. */
export interface ViewMenu {
  /** Copies a link to the view: Copy link is there only where this is given. */
  copyLink?: (view: View) => void;
  /** Opens the view's settings: Settings is there only where this is given. */
  settings?: (view: View) => void;
  /** The menu's lines: given the kit's own, each by its id (`rename`, `share`, `remove`, `who` the words at its foot), the lines drawn. */
  lines?: (view: View, kit: readonly MenuItem[]) => readonly MenuItem[];
}

/** Who sees a view, at the foot of its menu, as the classic client says it. */
const seenBy = (view: View) => (view.shared ? 'Shared: everybody who may read this table sees this view.' : 'Only you see this view.');

/** A body the app draws for a view (a form): what it is called among the layouts, its icon, and the drawing. */
export interface DrawnView {
  name: string;
  /** What it is for, in a sentence said under its name where a view is added (moonglass-224). */
  says?: string;
  icon?: ComponentChildren;
  /** The view's body, given the view as shown (its draft where it has one). */
  draw: (view: View) => ComponentChildren;
}

let made = 0;

/** After the name of a view only its maker sees (moonglass-238), as the classic client's: a small lock, read out with the name. */
const OWN_VIEW = (
  <span role="img" aria-label="only you see it" {...tooltip('Only you see this view')}>
    <Glyph name="lock" />
  </span>
);

/** The body the app draws a view with, where it names one the app gave; null for a layout of the kit's. */
function drawnBy(view: View, bodies: Record<string, DrawnView> | undefined): string | null {
  return view.body && bodies?.[view.body] ? view.body : null;
}

/** A record without one of its keys. */
function withoutKey<T>(was: Record<string, T>, key: string): Record<string, T> {
  const next = { ...was };
  delete next[key];
  return next;
}


/** A column's menu as Mythwright's (decision 0135): its look, and the app's answers for the field's name and words. */
export interface ColumnMenu {
  look: 'column';
  /** Renames the field: a sentence where the name is refused. */
  rename?: (field: Field, name: string) => string | void;
  /** What the field is for, said under its name. */
  words?: (field: Field) => string | undefined;
  onWords?: (field: Field, words: string) => void;
  /** The column's own mark heading its menu, a glyph by name; its kind's where none is said. */
  mark?: (field: Field) => string | undefined;
  /** The head's mark a button (gap 226, Mythwright's choosing the column's icon), told the field and the button. */
  onMark?: (field: Field, from: HTMLElement) => void;
  /**
   * Makes a column beside this one, at its left or its right (moonglass-209): Insert left and Insert right, there only where
   * this is given. It answers the new column's id, and the view then shows it there; nothing where none was made.
   */
  insert?: (beside: Field, side: 'left' | 'right') => string | void | Promise<string | void>;
  /**
   * The menu's lines (gap 226): given the kit's own (sort, group, filter, move, hide, each by its id), the lines drawn,
   * so an app keeps, orders, drops and adds to them as its column menu has them (Calculate, Freeze up to here, Insert,
   * a note at its foot). With none, the kit's.
   */
  lines?: (field: Field, kit: readonly MenuItem[]) => readonly MenuItem[];
}

/**
 * A table with views of it: each its own filter, sort, groups and layout as a table, board, gallery, list or
 * calendar.
 * @panel
 * @also grid, spreadsheet, list, records, rows, sort, filter, group, board, gallery, calendar, database, overdue,
 *   checks, rota, members
 */
export function TableViews({ app, sortsMany, folds, bandsAs, pages, source, label, views: given, onViews, onOpen, today, bar = 'words', onNew, newLabel = 'New', icons, table: look, bodies, onShown, onWidths, footOf, newItems, editing, columnLines, layoutLook, columnMenu, viewMenu, rowKey, called, totalNames, tint }: TableViewsProps) {
  // Each table's menus are its own, so two tables drawn at once never answer for each other.
  const menus = useMemo(() => ({ column: `mg.column-${++made}`, view: `mg.view-${made}`, add: `mg.view-add-${made}`, made: `mg.view-new-${made}`, group: `mg.view-group-${made}` }), []);
  // Where a part opened from outside the bar stands (gap 102): under the app's line, else in the bar.
  const partAnchor = useRef<Element | null>(null);
  const [properties, setProperties] = useState(false);
  const [finding, setFinding] = useState(false);
  const [views, setViewsNow] = useState<View[]>(() => [...given]);
  const [at, setAt] = useState(given[0]?.id ?? '');
  const [drafts, setDrafts] = useState<Record<string, View>>({});
  const [words, setWords] = useState('');
  // Filter and Sort begin with the column (moonglass-223): where each stands while it is open.
  const [asking, setAsking] = useState<FilterAsked | null>(null);
  const [sorting, setSorting] = useState<{ field: string | null } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [colouring, setColouring] = useState<Rule | null>(null);
  const adder = useRef<HTMLButtonElement>(null);
  const sorter = useRef<HTMLButtonElement>(null);
  const colourer = useRef<HTMLButtonElement>(null);
  const setViews = (next: View[]) => {
    setViewsNow(next);
    onViews?.(next);
  };
  // Views the app gives later (one made or removed elsewhere) take effect (gap 79): the view shown stays where it is
  // still given, its draft with it. A new array of the same views changes nothing, so an app may write them inline.
  const lastGiven = useRef(JSON.stringify(given));
  useLayoutEffect(() => {
    const said = JSON.stringify(given);
    if (said === lastGiven.current) return;
    lastGiven.current = said;
    setViewsNow([...given]);
    setAt((was) => (given.some((one) => one.id === was) ? was : (given[0]?.id ?? '')));
    setDrafts((was) => Object.fromEntries(Object.entries(was).filter(([id]) => given.some((one) => one.id === id))));
  }, [given]);
  const view = views.find((one) => one.id === at) ?? views[0]!;
  const draft = drafts[view.id];
  const shown = draft ?? view;
  // The app told the view shown, each time it is another or changes.
  const shownTold = useRef(onShown);
  shownTold.current = onShown;
  useEffect(() => shownTold.current?.(shown), [shown]);
  // The app's New menu, read as it opens.
  const newNow = useRef(newItems);
  newNow.current = newItems;
  useEffect(() => (newItems ? app.menus.add({ id: menus.made, title: newLabel, items: () => [...(newNow.current?.() ?? [])] }) : undefined), [app, Boolean(newItems), newLabel]);
  // A source whose server shows views is asked for the view a page at a time (decision 0064); else it is kept here.
  // A gallery whose view groups by nothing takes the app's groups where it says them (moonglass-105), with no "Grouped
  // by" among the view's chips, since the view's group is still nobody's.
  // Read through a ref, so that a function the app makes anew each time it draws neither makes the view again nor lets go
  // of the rows chosen; the bands are read again as the source changes.
  const bandBy = (shown.layout ?? 'table') === 'gallery' && !shown.group ? layoutLook?.card?.bandOf : undefined;
  const bandNow = useRef(bandBy);
  bandNow.current = bandBy;
  const banded = Boolean(bandBy);
  // The app's colours, read through a ref for the same reason.
  const tintNow = useRef(tint);
  tintNow.current = tint;
  const tints = Boolean(tint);
  // A column made wider changes no row: the view is not read again, and the rows chosen stay chosen.
  const read = useRef(shown);
  if (!sameRows(read.current, shown)) read.current = shown;
  const rowsOf = useMemo(() => read.current.filter
    ? { ...read.current, filter: resolvedFilter(read.current.filter, today) } : read.current, [read.current, today]);
  const folding = !!folds && (shown.layout ?? 'table') === 'table';
  const viewed = useMemo(() => {
    const made = source.viewed ? source.viewed(rowsOf, words) : viewedSource(source, rowsOf, words, banded ? (row) => bandNow.current?.(row) ?? '' : undefined, folding);
    return tints ? tintedSource(made, (row, field) => tintNow.current?.(row, field)) : made;
  }, [source, rowsOf, words, banded, tints, folding]);
  // A view the server shows is a table: the other layouts draw every row they show, which is never had here.
  const layouts = source.viewed ? (['table'] as const) : LAYOUTS;
  // Drawn again as the source's rows change, whatever the layout: a calendar's row moved, a gallery's card changed.
  const [, redraw] = useState(0);
  useEffect(() => viewed.listen?.(() => redraw((n) => n + 1)), [viewed]);
  // The rows chosen are rows of what the view shows, each known by its `rowKey`: another view, or other words, lets them go.
  // A page turn keeps the same view. A search changes it. Pass a fresh selection on
  // that very draw, before the table can place old keys among the new results.
  const result = useMemo(() => ({}), [viewed]);
  const [selection, select] = useState<{ result: object; picked: Picked }>({ result, picked: NOTHING_PICKED });
  const picked = selection.result === result ? selection.picked : NOTHING_PICKED;
  const setPicked = (next: Picked) => select({ result, picked: next });

  // A change to what the view shows: a draft of a shared view, the view itself if it is one's own.
  const change = (what: Partial<View>) => {
    const next = changed(view, draft, what);
    if (next.draft) setDrafts((was) => ({ ...was, [view.id]: next.draft! }));
    else setViews(views.map((one) => (one.id === view.id ? next.view : one)));
  };
  // Its rules and its groups of them, each a chip: one left out here filtered with nothing to say so.
  const parts = shown.filter?.rules ?? [];
  const layout: ViewLayout = source.viewed ? 'table' : (shown.layout ?? 'table');
  const { bandOf: _bandOf, ...cardLook } = layoutLook?.card ?? {};
  const reportWidths = onWidths && ((sizes: number[]) => {
    onWidths(Object.fromEntries(viewed.fields.map((field, i) => [field.id, sizes[i]!])));
  });
  const shownFields = viewedFields(source.fields, shown);
  const title = titleField(shownFields, shown.title);
  const dates = source.fields.filter((one) => one.kind === 'date' || one.kind === 'time' || one.id === shown.date);
  const date = dateField(source.fields, shown.date);
  const asked = Object.entries(shown.totals ?? {}).filter(([id]) => shownFields.some((one) => one.id === id));
  // Read once for all the columns, and only where a column asks.
  const kept = asked.length > 0 && !viewed.totalled && !source.viewed ? viewed.shown().flatMap((one) => ('band' in one ? [] : [one.row])) : [];
  const said = new Map(
    asked.map(([id, total]) => {
      const field = shownFields.find((one) => one.id === id)!;
      return [id, { name: totalName(total, field, totalNames), said: viewed.totalled ? (viewed.totalled(id, total) ?? '…') : totalSaid(total, field, kept.map((row) => row[id])) }] as const;
    }),
  );
  const totals = said.size ? (field: Field) => said.get(field.id) ?? null : undefined;
  // How what the view shows stands; the app's words for a table that holds nothing are said only where it does, and not
  // where the view keeps none of its rows.
  const stands = viewed.stands?.();
  const standing = { stands, again: viewed.again && (() => viewed.again!()), empty: viewed.total() ? undefined : look?.empty };
  const known = stands !== 'reading' && isKnown(listShows(viewed.count(), stands));
  const opened = (row: Row, index: number) => onOpen?.(row, viewed.sourceAt(index) ?? index);
  const fields = source.fields;
  const nameOf = (id: string) => fields.find((one) => one.id === id)?.name ?? id;

  // The column heads' menu and the views' menu, registered while the views are drawn; they read the latest state.
  // Where the server shows the view, its rows are never all here: it says what a column comes to, or none is offered.
  const totalled = !source.viewed || Boolean(viewed.totalled);
  const now = useRef({ view, shown, change, views, setViews, layouts, bodies, columnLines, columnMenu, viewMenu, fields, totalled, totalNames });
  now.current = { view, shown, change, views, setViews, layouts, bodies, columnLines, columnMenu, viewMenu, fields, totalled, totalNames };
  useEffect(() => {
    const column = app.menus.add({
      id: menus.column,
      title: 'Column',
      ...(columnMenu
        ? {
            look: columnMenu.look,
            // As Mythwright's, the column itself heads its menu.
            head: (id: string | null) => {
              const field = now.current.fields.find((one) => one.id === id);
              const as = now.current.columnMenu;
              return field && as
                ? {
                    mark: as.mark?.(field) ?? KIND_GLYPH[field.kind ?? 'text'] ?? 'kind-text',
                    name: field.name,
                    onMark: as.onMark && ((from: HTMLElement) => as.onMark!(field, from)),
                    onName: as.rename && ((name: string) => as.rename!(field, name)),
                    words: as.words?.(field),
                    onWords: as.onWords && ((words: string) => as.onWords!(field, words)),
                  }
                : null;
            },
          }
        : {}),
      items: (id): MenuItem[] => {
        if (!id) return [];
        const { shown: current, change: alter, fields } = now.current;
        const nameOf = (id: string) => fields.find((one) => one.id === id)?.name ?? id;
        const ordered = viewedFields(fields, current).map((one) => one.id);
        const at = ordered.indexOf(id);
        const move = (by: number) => alter({ order: moveItem(ordered, at, at + by) });
        const field = fields.find((one) => one.id === id);
        const head = () => document.querySelector<HTMLElement>(`[data-menu="${menus.column}"][data-menu-context="${CSS.escape(id)}"]`);
        const own = field ? (now.current.columnLines?.(field, head) ?? []) : [];
        const as = now.current.columnMenu;
        // As Mythwright's, each line has its mark.
        const marked = (mark: string) => (as ? { mark } : {});
        const insertAt = (side: 'left' | 'right') => async () => {
          const made = field && (await as?.insert?.(field, side));
          if (!made) return;
          const { shown, change, fields } = now.current;
          change({ order: placedBeside(viewedFields(fields, shown).map((one) => one.id), made, id, side) });
        };
        const kit: MenuItem[] = [
          ...own,
          ...(own.length ? [{ kind: 'separator' as const }] : []),
          { id: 'up', label: 'Sort ascending', ...marked('sort-up'), run: () => alter({ sorts: [{ field: id, dir: 'up' }] }) },
          { id: 'down', label: 'Sort descending', ...marked('sort-down'), run: () => alter({ sorts: [{ field: id, dir: 'down' }] }) },
          current.group === id ? { id: 'ungroup', label: 'Ungroup', ...marked('group'), run: () => alter({ group: null }) } : { id: 'group', label: `Group by ${nameOf(id)}`, ...marked('group'), run: () => alter({ group: id }) },
          ...(field && !waysOf(field).length ? [] : [{ id: 'filter', label: `Filter by ${nameOf(id)}…`, ...marked('funnel'), run: () => setAsking({ step: 'rule', field: id, back: false }) }]),
          ...(field && now.current.totalled
            ? [
                {
                  id: 'total',
                  label: 'Total under it',
                  ...marked('sigma'),
                  items: [
                    { id: 'total-none', label: 'None', checked: !current.totals?.[id], run: () => alter({ totals: Object.fromEntries(Object.entries(current.totals ?? {}).filter(([one]) => one !== id)) }) },
                    ...totalsFor(field).map((total) => ({ id: `total-${total}`, label: totalName(total, field, now.current.totalNames), checked: current.totals?.[id] === total, run: () => alter({ totals: { ...current.totals, [id]: total } }) })),
                  ],
                },
              ]
            : []),
          current.frozen === id ? { id: 'unfreeze', label: 'Unfreeze', ...marked('freeze'), run: () => alter({ frozen: undefined }) } : { id: 'freeze', label: 'Freeze up to here', ...marked('freeze'), run: () => alter({ frozen: id }) },
          ...(current.widths?.[id] === undefined ? [] : [{ id: 'width', label: 'Usual width', ...marked('sync'), run: () => alter({ widths: withWidth(current.widths, id, null) }) }]),
          { kind: 'separator' },
          { id: 'left', label: 'Move left', ...marked('left'), disabled: at <= 0, run: () => move(-1) },
          { id: 'right', label: 'Move right', ...marked('right'), disabled: at >= ordered.length - 1, run: () => move(1) },
          ...(as?.insert
            ? [
                { id: 'insert-left', label: 'Insert left', ...marked('insert-left'), run: insertAt('left') },
                { id: 'insert-right', label: 'Insert right', ...marked('insert-right'), run: insertAt('right') },
              ]
            : []),
          { id: 'hide', label: `Hide ${nameOf(id)}`, ...marked('hide'), disabled: ordered.length <= 1, run: () => alter({ hidden: [...(current.hidden ?? []), id] }) },
          ...(current.hidden?.length ? [{ id: 'show', label: 'Show every column', ...marked('table'), run: () => alter({ hidden: [] }) }] : []),
        ];
        return field && as?.lines ? [...as.lines(field, kit)] : kit;
      },
    });
    const tab = app.menus.add({
      id: menus.view,
      title: 'View',
      // As the classic client's: each line with its sign, 228 px wide (moonglass-238).
      look: 'row',
      width: 228,
      items: (id): MenuItem[] => {
        const { views: all, setViews: set, layouts: may, view: atNow, change: alter, bodies: own, viewMenu: app } = now.current;
        const one = all.find((each) => each.id === id);
        if (!one) return [];
        // As icons, a view's layout and its colours are lines of its menu, for the view shown.
        const laid: MenuItem[] =
          bar === 'icons' && one.id === atNow.id
            ? [
                {
                  id: 'layout',
                  label: 'Layout',
                  mark: one.layout ?? 'table',
                  items: [
                    ...may.map((kind) => ({ id: kind, label: LAYOUT_NAMES[kind], mark: kind, checked: !drawnBy(one, own) && (one.layout ?? 'table') === kind, run: () => alter({ layout: kind, body: undefined }) })),
                    ...Object.entries(own ?? {}).map(([id, body]) => ({ id: `body-${id}`, label: body.name, mark: 'form', checked: drawnBy(one, own) === id, run: () => alter({ body: id }) })),
                  ],
                },
                ...(tintNow.current || !filterable(now.current.fields).length ? [] : [{ id: 'colour', label: 'Colour by a rule…', mark: 'palette', run: () => setColouring(freshRule(now.current.fields)) }]),
                { kind: 'separator' },
              ]
            : [];
        const kit: MenuItem[] = [
          ...laid,
          { id: 'rename', label: 'Rename', mark: 'pencil', run: () => setRenaming(one.id) },
          { id: 'duplicate', label: 'Duplicate', mark: 'copy', run: () => set([...all, { ...one, id: `view-${++made}`, name: `${one.name} copy`, shared: false }]) },
          ...(app?.copyLink ? [{ id: 'link', label: 'Copy link', mark: 'link', run: () => app.copyLink!(one) }] : []),
          ...(app?.settings ? [{ id: 'settings', label: 'Settings', mark: 'gear', run: () => app.settings!(one) }] : []),
          { id: 'share', label: one.shared ? 'Keep it to myself' : 'Share with everyone', mark: one.shared ? 'lock' : 'person', run: () => set(all.map((each) => (each.id === one.id ? { ...each, shared: !each.shared } : each))) },
          { kind: 'separator' },
          { id: 'remove', label: 'Remove', mark: 'bin', danger: true, disabled: all.length <= 1, run: () => (set(all.filter((each) => each.id !== one.id)), setAt(all.find((each) => each.id !== one.id)!.id)) },
          { kind: 'separator' },
          { kind: 'heading', id: 'who', label: seenBy(one), note: true },
        ];
        return app?.lines ? [...app.lines(one, kit)] : kit;
      },
    });
    // As icons, + adds a view of a layout chosen.
    const add = app.menus.add({
      id: menus.add,
      title: 'New view',
      look: 'kinds',
      items: (): MenuItem[] => {
        const added = (name: string, what: Partial<View>) => () => {
          const { views: all, setViews: set } = now.current;
          const id = `view-${++made}`;
          set([...all, { id, name: `${name} ${all.length + 1}`, shared: false, ...what }]);
          setAt(id);
        };
        return [
          ...now.current.layouts.map((kind) => ({ id: kind, label: LAYOUT_NAMES[kind], hint: LAYOUT_SAYS[kind], run: added(LAYOUT_NAMES[kind], { layout: kind }) })),
          ...Object.entries(now.current.bodies ?? {}).map(([id, body]) => ({ id: `body-${id}`, label: body.name, hint: body.says, run: added(body.name, { body: id }) })),
        ];
      },
    });
    const group = app.menus.add({
      id: menus.group,
      title: 'Group',
      items: (): MenuItem[] => {
        const { shown: current, change: alter } = now.current;
        return [
          ...fields.map((one): MenuItem => ({ id: one.id, label: one.name, checked: current.group === one.id, run: () => alter({ group: one.id }) })),
          ...(current.group ? [{ kind: 'separator' } as const, { id: 'none', label: 'Ungroup', run: () => alter({ group: null }) }] : []),
        ];
      },
    });
    return () => (column(), tab(), add(), group());
  }, [app]);

  // The view's parts opened from outside its bar (gap 102), on the view shown and its draft.
  const [outside, setOutside] = useState(0);
  const [choosing, setChoosing] = useState(false);
  const options = optionsOf(pages);
  const pageView: PageView | undefined = layout === 'table' && look?.look !== 'list' && (pages || shown.pages !== undefined) ? {
    options, choice: shown.pages, outside: setOutside,
    reset: JSON.stringify([view.id,words,shown.filter,shown.sorts,shown.group]),
    missing: !!shown.group && known && !viewed.groups?.(),
    select: size => { change({pages:size}); options.onSize?.(size); },
  } : undefined;
  const sizeButton = pageView && <SizeButton {...pageView} inBar anchor={choosing ? partAnchor.current : null} close={choosing ? () => {setChoosing(false); partAnchor.current=null;} : undefined}/>;
  const openPart = useRef<(part: ViewPart, anchor: Element | null, byKeys: boolean) => boolean>(() => false);
  openPart.current = (part, anchor, byKeys) => {
    partAnchor.current = anchor;
    const box = (anchor ?? adder.current)?.getBoundingClientRect();
    const at = box ? { left: box.left, top: box.top, width: box.width, height: box.height } : { x: 0, y: 0 };
    if (part === 'pages') return !!pageView && (setChoosing(true), true);
    if (part === 'filter') return (setAsking({ step: 'columns' }), true);
    if (part === 'sort') return (setSorting({ field: null }), true);
    if (part === 'properties') return (setProperties(true), true);
    return app.menus.show(menus.group, at, null, byKeys, anchor ? { wide: Math.round(at.width ?? 0), checks: 'end' } : {});
  };
  useEffect(() => editing?.attach((part, anchor, byKeys) => openPart.current(part, anchor, byKeys)), [editing]);
  const counted = propertiesShown(fields, shown);

  // Each closes with the keyboard back on what opened it: a line of the app's, a group's chip, or the button in the bar.
  const anchorOf = (button: HTMLElement | null) => (partAnchor.current as HTMLElement | null) ?? button;
  const askAway = () => (anchorOf(adder.current)?.focus(), (partAnchor.current = null), setAsking(null));
  const sortAway = () => (anchorOf(sorter.current ?? adder.current)?.focus(), (partAnchor.current = null), setSorting(null));
  const putPart = (part: FilterPart, at: number | null) => (change({ filter: withPart(shown.filter, part, at) }), askAway());
  const markOf = (field: Field) => columnMenu?.mark?.(field) ?? KIND_GLYPH[field.kind ?? 'text'] ?? 'kind-text';
  const chips = (
    <>
    {parts.map((part, i) => (
      <span key={`${isFilterGroup(part) ? 'group' : isOwnRule(part) ? `own-${part.own}` : part.field}-${i}`} class="mg-views-chip">
        {isFilterGroup(part) ? (
          <button type="button" class="mg-views-chip-word mg-views-chip-group" aria-haspopup="dialog" aria-expanded={false} {...tooltip(partSaid(part, fields))} onClick={(event) => ((partAnchor.current = event.currentTarget), setAsking({ step: 'group', group: editGroup(part, fields), at: i, back: false }))}>
            {partSaid(part, fields)}
          </button>
        ) : !isOwnRule(part) && ruleIsKnown(part) && fields.some((field) => field.id === part.field) ? (
          <button type="button" class="mg-views-chip-word mg-views-chip-group" aria-haspopup="dialog" aria-expanded={asking?.step === 'edit' && asking.at === i}
            onClick={(event) => ((partAnchor.current = event.currentTarget), setAsking({ step: 'edit', rule: part, at: i }))}>
            {partSaid(part, fields)}
          </button>
        ) : (
          <span class="mg-views-chip-group" {...(isOwnRule(part) ? tooltip(partSaid(part, fields)) : {})}>{partSaid(part, fields)}</span>
        )}
        <button type="button" aria-label={`Remove the ${isFilterGroup(part) ? 'group' : 'rule'} ${partSaid(part, fields)}`} onClick={() => change({ filter: withoutPart(shown.filter, i) })}>
          ×
        </button>
      </span>
    ))}
    {parts.length > 1 && (
      <button type="button" class="mg-views-join" onClick={() => change({ filter: { join: shown.filter?.join === 'any' ? 'all' : 'any', rules: parts } })}>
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
    {(tint ? [] : (shown.colours ?? [])).map((one, i) => (
      <span key={`colour-${i}`} class="mg-views-chip mg-views-colour" data-colour={one.colour}>
        <span class="mg-views-swatch" aria-hidden="true" />
        {ruleSaid(one.rule, fields)}
        {one.on === 'cell' && <span class="mg-views-colour-on">its cell</span>}
        <button type="button" aria-label={`Remove the colour for ${ruleSaid(one.rule, fields)}`} onClick={() => change({ colours: (shown.colours ?? []).filter((_, k) => k !== i) })}>
          ×
        </button>
      </span>
    ))}
    </>
  );
  const laidOf = (one: View): ViewLayout => (source.viewed ? 'table' : (one.layout ?? 'table'));
  const own = drawnBy(shown, bodies);
  const iconOf = (one: View) => {
    const body = drawnBy(one.id === view.id ? shown : one, bodies);
    if (body) return bodies![body]!.icon ?? <Glyph name="form" />;
    const kind = one.id === view.id ? layout : laidOf(one);
    return icons?.[kind] ?? <Glyph name={kind} />;
  };
  const choices = layoutLook?.choices === false ? null : (
    <>
      {(layout === 'gallery' || layout === 'list') && <Select label="Titled by" value={title?.id ?? ''} options={shownFields.map((one) => ({ value: one.id, label: one.name }))} onChange={(next) => change({ title: next })} />}
      {layout === 'calendar' && dates.length > 0 && <Select label="Placed by" value={date?.id ?? ''} options={dates.map((one) => ({ value: one.id, label: one.name }))} onChange={(next) => change({ date: next })} />}
    </>
  );
  const head =
    bar === 'icons' ? (
      <>
        <ViewTabs
          label={label}
          tabs={views.map((one) => ({ id: one.id, name: one.name, icon: iconOf(one), after: one.shared ? undefined : OWN_VIEW }))}
          at={view.id}
          onPick={setAt}
          menu={menus.view}
          renaming={renaming}
          onRenamed={(id, name) => (setRenaming(null), name && setViews(views.map((each) => (each.id === id ? { ...each, name } : each))))}
          addMenu={menus.add}
        />
        <ViewTools
          label={label}
          end={
            newItems ? (
              <button type="button" class="mg-button primary mg-viewtools-new" aria-haspopup="menu" aria-expanded={false} data-menu={menus.made} onClick={(event) => openMenuOf(event.currentTarget)}>
                {newLabel}
              </button>
            ) : (
              onNew && (
                <button type="button" class="mg-button primary mg-viewtools-new" onClick={onNew}>
                  {newLabel}
                </button>
              )
            )
          }
        >
          {/* A body the app draws is the app's whole: the rows' tools are not its. */}
          {!own && (
            <>
              <IconButton label="Filter" icon="filter" buttonRef={adder} count={parts.length} open={asking !== null && !partAnchor.current} onPress={() => ((partAnchor.current = null), setAsking({ step: 'columns' }))} />
              <IconButton label="Sort" icon="sort" buttonRef={sorter} count={shown.sorts?.length} open={sorting !== null && !partAnchor.current} onPress={() => ((partAnchor.current = null), setSorting({ field: null }))} />
              {sizeButton}
              <FindWords label={label} words={words} onWords={setWords} open={finding} onOpen={setFinding} />
              {choices}
            </>
          )}
        </ViewTools>
        {!own && (parts.length > 0 || (shown.sorts ?? []).length > 0 || shown.group || (!tint && (shown.colours ?? []).length > 0)) && <div class="mg-views-chips">{chips}</div>}
      </>
    ) : (
      <>
      <div class="mg-views-tabs" role="tablist" aria-label={`${label}: views`}>
        <Glide chosen='[aria-selected="true"]' class="mg-views-mark" axis="x" />
        {views.map((one) =>
          renaming === one.id ? (
            <input
              spellcheck={false}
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
            <button key={one.id} type="button" role="tab" class="mg-views-tab" aria-selected={one.id === view.id} data-menu={menus.view} data-menu-context={one.id} onClick={() => setAt(one.id)}>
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
        <input spellcheck={false} class="mg-input mg-views-search" type="search" placeholder="Search" aria-label={`Search ${label}`} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        {chips}
        {sizeButton}
        <button ref={adder} type="button" class="mg-views-filter" aria-haspopup="dialog" aria-expanded={false} onClick={() => ((partAnchor.current = null), setAsking({ step: 'columns' }))}>
          + Filter
        </button>
        <button ref={colourer} type="button" class="mg-views-filter" disabled={!filterable(fields).length} onClick={() => setColouring(freshRule(fields))}>
          + Colour
        </button>
        <span class="mg-views-layout">
          <Select
            label="Layout"
            value={own ? `body:${own}` : layout}
            options={[...layouts.map((one) => ({ value: one as string, label: LAYOUT_NAMES[one] })), ...Object.entries(bodies ?? {}).map(([id, body]) => ({ value: `body:${id}`, label: body.name }))]}
            onChange={(next: string) => change(next.startsWith('body:') ? { body: next.slice(5) } : { layout: next as ViewLayout, body: undefined })}
          />
          {choices}
        </span>
        <span class="mg-views-count">{known && `${viewed.rows()} of ${viewed.total()}`}</span>
      </div>
      </>
    );
  return (
    <div class={bar === 'icons' ? 'mg-views mg-views-icons' : 'mg-views'}>
      {head}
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
      <Popover open={asking !== null} anchor={() => anchorOf(adder.current)} close={() => ((partAnchor.current = null), setAsking(null))} label="Filter" class="mg-view-pick">
        {asking && <FilterPick source={source} today={today} count={parts.length}
          onLive={(rule, at, insert) => {
            if (insert && rule && shown.filter) {
              const rules = [...parts];
              rules.splice(at, 0, rule);
              change({ filter: { ...shown.filter, rules } });
              return;
            }
            // Its chip goes with it: the popover stands by Filter then, and the keyboard goes back there.
            if (!rule) partAnchor.current = null;
            if (rule || at < parts.length) change({ filter: rule ? withPart(shown.filter, rule, at) : withoutPart(shown.filter, at) });
          }} asking={asking} fields={fields} markOf={markOf} onAsk={setAsking} onDone={putPart} onClose={askAway} />}
      </Popover>
      <Popover open={sorting !== null} anchor={() => anchorOf(sorter.current ?? adder.current)} close={() => ((partAnchor.current = null), setSorting(null))} label="Sort" class="mg-view-pick">
        {sorting && (sortsMany && shown.sorts?.length ?
          <SortLines close={sortAway} fields={fields} sorts={shown.sorts} single={typeof sortsMany === 'string' ? sortsMany : undefined}
            change={sorts => { change({ sorts }); if (!sorts.length) sortAway(); }} /> :
          <SortPick asking={sorting} fields={fields} markOf={markOf} sorts={shown.sorts} onAsk={next => next.field && sortsMany ? change({ sorts: [{ field: next.field, dir: 'up' }] }) : setSorting(next)}
            onDone={(sorts) => (change({ sorts }), sortAway())} onClose={sortAway} />)}
      </Popover>
      <Popover open={properties} anchor={() => (partAnchor.current as HTMLElement | null) ?? adder.current} close={() => ((partAnchor.current = null), setProperties(false))} label="Property visibility" class="mg-views-properties">
        {properties && (
          <div class="mg-views-shown" data-shown={shownSaid(counted)}>
            <div class="mg-views-shown-head">
              <span>Property visibility</span>
              <span class="mg-views-shown-count">{shownSaid(counted)}</span>
            </div>
            {viewedFields(fields, { ...shown, hidden: [] }).map((one, i) => {
              const on = !(shown.hidden ?? []).includes(one.id);
              return (
                <label key={one.id} class="mg-views-shown-line">
                  <span>{one.name}</span>
                  <input type="checkbox" role="switch" checked={on} disabled={i === 0} onChange={() => change({ hidden: on ? [...(shown.hidden ?? []), one.id] : (shown.hidden ?? []).filter((id) => id !== one.id) })} />
                </label>
              );
            })}
          </div>
        )}
      </Popover>
      <Popover open={colouring !== null} anchor={() => colourer.current ?? adder.current} close={() => setColouring(null)} label="A colour by a rule" class="mg-views-rule">
        {colouring && <ColourEditor rule={colouring} fields={fields} onDone={(made) => (setColouring(null), change({ colours: [...(shown.colours ?? []), made] }))} onCancel={() => setColouring(null)} />}
      </Popover>
      {own && (
        <div class="mg-views-table mg-views-body" data-layout="body" data-body={own}>
          {bodies![own]!.draw(shown)}
        </div>
      )}
      {!own && (
      <div class="mg-views-table" data-layout={layout}>
        {layout === 'table' && <TableView folds={shown.group && folds ? {...folds, searching: !!words.trim()} : undefined}
          bandsAs={bandsAs} bandField={fields.find(f => f.id === shown.group)} pageView={pageView} key={view.id} rowKey={rowKey} {...look} editing={editing} empty={standing.empty} frozen={frozenUpTo(viewed.fields, shown.frozen)} totals={totals ?? look?.totals} columnWidths={shown.widths} onWidths={reportWidths} onColumnWidth={(field, width) => change({ widths: withWidth(shown.widths, field, width) })} foot={footOf ? footOf(shown, viewed.rows()) : look?.foot} source={viewed} label={label} app={app} headMenu={menus.column} headPress={Boolean(columnMenu)} picked={picked} onPick={setPicked} onOpen={onOpen ? opened : undefined} />}
        {(layout === 'gallery' || layout === 'list') && (
          <Cards key={`${view.id}-${layout}`} {...(layout === 'gallery' ? cardLook : undefined)} fieldLook={cardLook.fields} {...standing} shown={viewed.shown()} colourAt={viewed.colourAt} cellColourAt={viewed.cellColourAt} fields={shownFields} title={title} label={label} rowKey={rowKey} list={layout === 'list'} picked={picked} onPick={setPicked} onOpen={opened} />
        )}
        {layout === 'calendar' && (
          <CalendarView
            key={view.id}
            stands={stands}
            again={standing.again}
            shown={viewed.shown()}
            colourAt={viewed.colourAt}
            date={date}
            title={titleField(shownFields, shown.title)}
            label={label}
            today={today}
            rowKey={rowKey}
            onOpen={opened}
            span={shown.span ?? 'month'}
            weeks={layoutLook?.weeks}
            head={layoutLook?.monthHead}
            said={layoutLook?.monthSaid}
            onSpan={layoutLook?.spans === false ? undefined : (next) => change({ span: next })}
            onMove={viewed.change && date && date.kind !== 'time' ? async (index, value) => {
              const said = await ask(() => viewed.change!(index, date.id, value));
              return said.ok ? null : (said.why ?? 'That move was not taken.');
            } : undefined}
          />
        )}
        <BulkBar elsewhere={pageView && outside ? `${outside} ${options.names?.elsewhere ?? 'on other pages'}` : undefined} app={app} table={label} source={viewed} picked={picked} onPick={setPicked} rowKey={rowKey} called={called} />
      </div>
      )}
    </div>
  );
}

/** A rule a colour is given by: its column, a way that column takes, and a value where the way has one. */
function RuleEditor({ rule, fields, onDone, onCancel, children }: { rule: Rule; fields: readonly Field[]; onDone: (rule: Rule) => void; onCancel: () => void; children?: ComponentChildren }) {
  const [now, setNow] = useState({ ...rule, value: rule.value ?? '' });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => focusLater(() => form.current?.querySelector<HTMLElement>('[aria-label="Value"]') ?? form.current?.querySelector<HTMLElement>('button')), []);
  const of = (id: string) => fields.find((one) => one.id === id);
  const ways = waysOf(of(now.field), now.op);
  const takes = ways.find((one) => one.id === now.op)?.value ?? 'text';
  const read = readRule(now, of(now.field));
  const ready = read.rule !== null && (of(now.field)?.kind !== 'duration' || ruleIsSaid(read.rule));
  const turn = (next: typeof now) => setNow(ruleOn(next, of(next.field), now));
  return (
    <form
      ref={form}
      class="mg-views-rule-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && read.rule) onDone(read.rule);
      }}
      onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), onCancel())}
    >
      <Select label="Column" value={now.field} options={filterable(fields).map((one) => ({ value: one.id, label: one.name }))} onChange={(field) => turn({ ...now, field })} />
      <Select label="How" value={now.op} options={ways.map((one) => ({ value: one.id, label: one.said }))} onChange={(op) => turn({ ...now, op })} />
      {takes === 'text' && <input spellcheck={false} class="mg-input" aria-label="Value" value={now.value} onInput={(event) => setNow({ ...now, value: event.currentTarget.value })} />}
      {takes !== 'text' && takes !== 'none' && <Select label="Value" value={now.value} options={takes} onChange={(value) => setNow({ ...now, value })} />}
      {read.wrong && <p role="alert" class="mg-rule-wrong">{read.wrong}</p>}
      {children}
      <button type="submit" class="mg-button" disabled={!ready}>
        Add
      </button>
    </form>
  );
}

/** What a colour is laid on. */
const LAID_ON = [{ value: 'row' as const, label: 'The whole row' }, { value: 'cell' as const, label: 'Only its cell' }];

/** A colour by a rule: the rule, as a filter's is made, the colour, and whether a row that keeps to it has it whole or in that cell. */
function ColourEditor({ rule, fields, onDone, onCancel }: { rule: Rule; fields: readonly Field[]; onDone: (made: ColourRule) => void; onCancel: () => void }) {
  const [colour, setColour] = useState<Colour>('green');
  const [on, setOn] = useState<'row' | 'cell'>('row');
  return (
    <RuleEditor rule={rule} fields={fields} onDone={(made) => onDone({ rule: made, colour, ...(on === 'cell' ? { on } : {}) })} onCancel={onCancel}>
      <Select label="Colour" value={colour} options={COLOURS} onChange={setColour} />
      <Select label="On" value={on} options={LAID_ON} onChange={setOn} />
    </RuleEditor>
  );
}
