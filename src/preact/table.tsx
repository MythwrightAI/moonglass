// A table over a data interface (`core/windowed.ts`): only the rows in sight and a few around them are drawn, so
// 10,000 rows scroll as smoothly as 40. The first column is frozen; the arrows, Page Up and Down, Home and End move
// from cell to cell, and the cell chosen is kept in sight. The row chosen is told (`onChoose`) and may be set from
// outside (`chosen`); with `follow`, a table scrolled to its end stays at the end as rows come. A column is widened by
// dragging its header's right edge, held to a write a frame and kept on release. Sizes are written with their units:
// Preact 11 adds none.
//
// Cells are edited as Mythwright's are (`core/cells.ts` has the rules and the keys): where the source takes changes
// and a column says it may be changed, Enter, F2 or typing edits the cell chosen; Enter saves and goes down, Tab saves
// and goes right (Shift+Tab left), Esc leaves it as it was, and the caret leaving keeps what was written. A checkbox
// is ticked with Space, Enter or a click. Where the source adds rows, a New row at the end is filled in a cell at a
// time and added with Enter. The table only asks; the app answers yes, or no with a sentence, which the table shows.
// Given the app, the table's keys are its commands, in the palette and the `?` sheet and rebound in a person's layer.
//
// Its look is options (decision 0076, gaps 37 and 41): `look="grid"` as a table's page draws one (no numbers, heads in
// the words' case with their kind's icon, the first field bold, the columns filling the width with + at the end, rows
// of 34 px, a foot with + New and the count), `look="list"` as a list in columns (no numbers, bands named in capitals
// with their count apart, the first field bold in the link's ink, rows of 36 px with a rule between); each option may
// be given alone, and the app may draw a cell (`cell`) and give each row a menu at its end (`rowMenu`).

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { CellAt } from '../core/cells.ts';
import { LinkedRows } from './linked.tsx';
import { afterSave, ask, canEdit, drafted, editText, firstEditable, moveCell, nextEditable, readCell, sameCell, scrollAcross, shownCell, TABLE_BINDINGS, tableAction, tableKeys, typedStart } from '../core/cells.ts';
import { pressOf } from '../core/commands.ts';
import { exactly, momentOf } from '../core/moments.ts';
import { hold } from '../core/held.ts';
import { tooltip } from '../core/tooltip.ts';
import type { Picked } from '../core/picking.ts';
import { NOTHING_PICKED, pickAll, pickClick, pickStretch } from '../core/picking.ts';
import type { Cell, Field, Row, TableSource } from '../core/windowed.ts';
import type { Room } from '../core/windowed.ts';
import { followedTall, scrollIn, spaced, widened, windowIn } from '../core/windowed.ts';
import { CellEdit } from './celledit.tsx';
import { Glyph } from './glyphs.tsx';
import { IconButton, openMenuOf } from './head.tsx';
import { moreBeside } from './morebeside.ts';
import { mac } from './palette.tsx';
import type { RowKey } from './rowkey.ts';
import { keyAt, tellUnkeyed } from './rowkey.ts';
import { useRowHeight } from './scale.ts';
import type { ColumnTotal } from './tabletotals.tsx';
import { TableFoot, TableTotals } from './tabletotals.tsx';
import { useHeard } from './workbench.tsx';

/** A row's height at the usual size and density; the look's scales change it (`useRowHeight`, decision 0061). */
const ROW_BASE = 28;
const NUMBER = 64;
/** A row of two lines before one is measured: two lines of words, the room between and round them. */
const TWO_LINES = 55;
/** The column of + at the end of a table whose columns fill its width. */
const ADD = 40;
/** The column of a row's menu at its end. */
const MENU = 36;
/** Each of a row's icon buttons at its end, and the room round them (gap 59). */
const TOOL = 28;
const TOOLS_ROOM = 8;

/** An icon button the app puts at the end of every row (gap 59): named by its tip, pressed or reached by the keys. */
export interface RowTool {
  id: string;
  /** Its tip and its name to a screen reader, for the row. */
  label: string | ((row: Row, index: number) => string);
  /** The kit's glyph by name, or the app's drawing. */
  icon: ComponentChildren | string;
  run: (row: Row, index: number) => void;
  /** Left out of a row it does not fit, its room kept so the others stay in line. */
  hidden?: (row: Row, index: number) => boolean;
}
/** The room between cards, where a narrow table draws each row as one (gap 56). */
const CARD_GAP = 8;

/** How a table is drawn (decision 0076); each is the usual where not said, or the look's where one is. */
export interface TableLook {
  /** The column of row numbers, which is also a row's box to tick. */
  numbers?: boolean;
  /** Column heads in small capitals, or in the words' case with their kind's icon. */
  heads?: 'capitals' | 'words';
  /** The first field's cells as the rest, bold, or bold in the link's ink. */
  lead?: 'plain' | 'bold' | 'link';
  /** The columns fill the table's width, a column of nothing taking what is left. */
  fill?: boolean;
  /** Lines between the columns. */
  lined?: boolean;
  /** A row's height at the usual size and density. */
  rowHeight?: number;
  /** A band's heading as a row of bold words, or its name in capitals with its count apart. */
  bands?: 'row' | 'apart';
  /** A rule between rows in the look's line, where the usual is fainter. */
  ruled?: boolean;
}

/** The looks a table may take whole: the usual sheet, a table's page, a list in columns. */
export const TABLE_LOOKS: Record<'sheet' | 'grid' | 'list', Required<TableLook>> = {
  sheet: { numbers: true, heads: 'capitals', lead: 'plain', fill: false, lined: false, rowHeight: ROW_BASE, bands: 'row', ruled: false },
  grid: { numbers: false, heads: 'words', lead: 'bold', fill: true, lined: true, rowHeight: 34, bands: 'row', ruled: true },
  list: { numbers: false, heads: 'capitals', lead: 'link', fill: true, lined: false, rowHeight: 36, bands: 'apart', ruled: true },
};

/** A field's kind as the kit draws it in a head: a glyph by name. */
/** A time's cell as Mythwright's: how long ago, in the dim ink, and exactly when where it is pointed at (gap 109). */
function When({ field, value }: { field: Field; value: Cell | undefined }) {
  const ms = momentOf(value);
  if (ms === null) return null;
  return (
    <time class="mg-cell-when" dateTime={new Date(ms).toISOString()} {...tooltip(exactly(ms, field.clock))}>
      {shownCell(field, value)}
    </time>
  );
}

export const KIND_GLYPH: Record<string, string> = { text: 'kind-text', number: 'kind-number', choice: 'kind-choice', checkbox: 'kind-checkbox', date: 'calendar', time: 'kind-time', link: 'out' };

/** What a table drawn as a look is given besides its look. */
export interface TableLookProps extends TableLook {
  look?: 'sheet' | 'grid' | 'list';
  /** The + at the end of the heads, where the columns fill the width: what adds a field. */
  onAddField?: () => void;
  /** A foot under the rows: + and what adds a row (the New row begun, or the app's own `onAdd`), and the count. */
  foot?: { adding?: string; count?: string; onAdd?: () => void };
  /** What each column comes to, said under it in a line that stays in sight, or null for none (`totalSaid` in core/totals). */
  totals?: (field: Field) => ColumnTotal | null;
  /** The app's drawing of a cell, where it has one; the kit's words where it gives nothing. */
  cell?: (field: Field, value: Cell | undefined, row: Row, index: number) => ComponentChildren | undefined;
  /** A head's icon, the app's own in place of its kind's. */
  headIcon?: (field: Field) => ComponentChildren;
  /** The menu each row opens (`app.menus`), from the button at its end or a right click anywhere on it. */
  rowMenu?: string;
  /** Icon buttons at each row's end, before its menu where it has one (gap 59). */
  rowTools?: readonly RowTool[];
  /**
   * A button in each row's first cell, these its words (`Open`), shown as the row is pointed at: pressed, the row is
   * opened (`onOpen`), as Mythwright's table opens a row into its side peek (gap 118). The keys open it by Enter.
   */
  openButton?: string;
  /**
   * The row's tools and menu held at the table's right edge as it scrolls sideways, under a head of their own (the
   * words given, or none with `true`), the columns before them cut (gap 68).
   */
  toolsPinned?: boolean | string;
  rowMenuContext?: (row: Row, index: number) => string;
  /**
   * A faint line under the first field's words (a name over its state): each row two lines, as tall as they come to,
   * measured from a row drawn, so the rows are still windowed by arithmetic. A `rowHeight` given is kept to instead.
   */
  sub?: (row: Row, index: number) => ComponentChildren | null;
  /** The tone the faint line is said in, where it says a state ("Running" in the good ink, gap 53). */
  subTone?: (row: Row, index: number) => 'good' | 'warn' | 'error' | 'neutral' | null;
  /** A band's count said with its words (`2 agents`), where bands are drawn apart. */
  bandCount?: (count: number) => string;
  /**
   * The app's own rows under a band's heading, above the band's rows (a project's team over its agents, gap 54): a
   * line each, or null for none. Each line is as tall as one drawn measures, so the list is still laid out by
   * arithmetic; every band is asked as the table draws, so it is for a list in hand rather than one read a page at a time.
   */
  bandRows?: (index: number, band: { band: string; count: number }) => ComponentChildren[] | null;
  /**
   * A line of the app's under one row, across it (an agent's "Needs a key", gap 134), or null for none: a row with one
   * is taller by the line as one drawn measures, so the list is still laid out by arithmetic. Asked of every row as the
   * table draws, by its index, so it is for a list in hand. Several lines (an array of them) each stand on a line of
   * their own, the row taller by each (gap 210: an agent needing two keys).
   */
  under?: (index: number) => ComponentChildren | readonly ComponentChildren[] | null;
  /** The row's own line where lines stand under it, in px (gap 284: Mythwright's agent's line is 30 over its keys). */
  underLead?: number;
  /**
   * Each row a card of its fields, each said by its field's name, where the table's own room is narrower than this
   * many pixels (a side peek beside it, a phone), or always with `true` (gap 56). A card is a line a field, cut where
   * it is long, so every card is as tall as one drawn measures and the rows are still windowed by arithmetic.
   */
  cards?: number | boolean;
}

export interface TableProps {
  source: TableSource;
  label: string;
  /** Told the row chosen, by a click or the keys (the New row is the row after the last). */
  onChoose?: (index: number) => void;
  /** The row chosen from outside; `null` for none. */
  chosen?: number | null;
  /** Keeps the newest rows in sight while the table is at its end. */
  follow?: boolean;
  /** Told the columns' widths when one is widened, to keep them. */
  onWidths?: (widths: number[]) => void;
  /** The app: the table's keys are then its commands, listed in the palette and the sheet, and rebound by a person. */
  app?: MoonGlass;
  /** The menu each column's head opens (`app.menus`, its context the column's id), as a table's views give. */
  headMenu?: string;
  /** The head's menu opened by a press on the head too, under it, as Mythwright's column menu is (decision 0135). */
  headPress?: boolean;
  /** The rows chosen (decision 0034), kept by the app: given with `onPick`, rows may be chosen. */
  picked?: Picked;
  /** Told the rows chosen as a click, Ctrl, Shift or the keys change them. */
  onPick?: (next: Picked) => void;
  /**
   * What a row is known by, whatever its place: given where rows come above others while the table is looked at (a feed, a
   * log), so that a press begun on a row ends on it. Each its own; a row's place where none is given.
   */
  rowKey?: RowKey;
  /** A row opened: Enter, or a double press, on a cell that is not to be edited (a cell that is, is edited). */
  onOpen?: (row: Row, index: number) => void;
}

export type TableViewProps = TableProps & TableLookProps;

interface Editing {
  row: number;
  col: number;
  text: string;
}

/** The columns' template and width: the numbers where shown, each field, then what fills the width, + and a row's tools and menu. */
interface Laid {
  number: number;
  fill: boolean;
  add: boolean;
  tools: number;
  menu: boolean;
  /** The tools and menu held at the right edge, under a head of their own (gap 68). */
  pinned: boolean;
}
const toolsWidth = (laid: Laid) => (laid.tools ? laid.tools * TOOL + TOOLS_ROOM : 0);
const columnsOf = (widths: readonly number[], laid: Laid) =>
  [laid.number ? `${laid.number}px` : '', ...widths.map((one) => `${one}px`), laid.fill ? 'minmax(0, 1fr)' : '', laid.add ? `${ADD}px` : '', laid.tools ? `${toolsWidth(laid)}px` : '', laid.menu ? `${MENU}px` : ''].filter(Boolean).join(' ');
const widthOf = (widths: readonly number[], laid: Laid) => {
  const px = laid.number + widths.reduce((a, b) => a + b, 0) + (laid.add ? ADD : 0) + toolsWidth(laid) + (laid.menu ? MENU : 0);
  return laid.fill ? `max(100%, ${px}px)` : `${px}px`;
};
const idOf = (label: string) => label.replace(/[^A-Za-z0-9_-]/g, '-');

/**
 * A table of rows and columns that stays fast at any length: scrolled, sorted, its cells edited by the keys, its
 * columns widened.
 * @panel
 * @also grid, spreadsheet, list of thousands of rows, records, cells, sort, columns, recordings, orders, entries,
 *   log book, register, history
 * @not its rows are not put in order by dragging: that is the app's.
 */
export function TableView(props: TableViewProps) {
  const { source, label, onChoose, chosen: asked, follow = false, onWidths, app, headMenu, headPress, picked = NOTHING_PICKED, onPick, onOpen, rowKey } = props;
  const { onAddField, foot, totals, cell: drawCell, headIcon, rowMenu, rowMenuContext, rowTools = [], bandCount, sub, subTone, bandRows, cards, toolsPinned, openButton, under: rowUnder, underLead } = props;
  // Narrower than the app says, each row is a card (gap 56): no numbers, nothing to fill the width or add a field.
  const [boxWidth, setBoxWidth] = useState(Number.POSITIVE_INFINITY);
  const asCards = cards === true || (typeof cards === 'number' && boxWidth < cards);
  const base = TABLE_LOOKS[props.look ?? 'sheet'];
  const numbers = !asCards && (props.numbers ?? base.numbers);
  const heads = props.heads ?? base.heads;
  const lead = props.lead ?? base.lead;
  const fill = !asCards && (props.fill ?? base.fill);
  const lined = props.lined ?? base.lined;
  const bands = props.bands ?? base.bands;
  const ruled = props.ruled ?? base.ruled;
  const laid: Laid = { number: numbers ? NUMBER : 0, fill, add: fill && Boolean(onAddField), tools: rowTools.length, menu: Boolean(rowMenu), pinned: !asCards && Boolean(toolsPinned) && (rowTools.length > 0 || Boolean(rowMenu)) };
  const pinnedHead = typeof toolsPinned === 'string' ? toolsPinned : '';
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  // Rows of two lines are as tall as a row drawn measures; until one is, a guess at two lines and their room.
  const [twoTall, setTwoTall] = useState<number | null>(null);
  const measures = Boolean(sub) && props.rowHeight === undefined && !asCards;
  const lineRow = useRowHeight(props.rowHeight ?? base.rowHeight);
  const guessed = useRowHeight(TWO_LINES);
  // A card is as tall as one drawn measures, with the room between cards; until one is, a guess at a line a field.
  const [cardTall, setCardTall] = useState<number | null>(null);
  const cardGuess = useRowHeight(source.fields.length * 20 + 22 + (sub ? 18 : 0));
  const ROW = asCards ? (cardTall ?? cardGuess) + CARD_GAP : measures ? (twoTall ?? guessed) : lineRow;
  // The heads stay a line tall over rows of two; cards have none in sight.
  const HEAD = asCards ? 0 : lineRow;
  const [boxHeight, setBoxHeight] = useState(400 + ROW_BASE);
  const height = boxHeight - HEAD;
  // A table that follows chooses nothing at first, so it is not held at its top.
  const [chosen, setChosen] = useState<number | null>(asked === undefined ? (follow ? null : 0) : asked);
  const [col, setCol] = useState(0);
  const [widths, setWidths] = useState(() => source.fields.map((field) => field.width ?? 140));
  const [editing, setEditingNow] = useState<Editing | null>(null);
  const [draft, setDraft] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  // What is being edited, read at once by what the caret leaving does, before the next draw.
  const edit = useRef<Editing | null>(null);
  const setEditing = (next: Editing | null) => {
    edit.current = next;
    setEditingNow(next);
  };
  // The New row stays chosen as rows are added above it.
  const onNew = useRef(false);
  const count = source.count();
  const counted = useRef(count);
  const fields = source.fields;
  const takes = Boolean(source.change);
  // With a foot, the New row is drawn only once its + has begun it.
  const [footAdding, setFootAdding] = useState(false);
  const adds = Boolean(source.add) && (!foot || footAdding);
  const edits = fields.some((field) => canEdit(field, takes || Boolean(source.add)));
  const total = count + (adds ? 1 : 0);
  const newRow = adds ? count : -1;
  // The app's rows under the bands' headings, and the room each takes: its lines and the room round them, as measured.
  const underLine = useRowHeight(ROW_BASE);
  const [under, setUnder] = useState<{ line: number; gap: number; pad: number } | null>(null);
  // Among cards, a band's heading is a line tall, not a card's height.
  const bandRow = asCards ? lineRow : ROW;
  const roomed = new Map<number, ComponentChildren[]>();
  const rooms: Room[] = [];
  if ((bandRows && source.bandOf) || (asCards && source.bandAt)) {
    const { line, gap, pad } = under ?? { line: underLine, gap: 0, pad: 0 };
    for (let index = 0; index < count; index += 1) {
      const band = source.bandOf?.(index) ?? null;
      if (!band && !source.bandAt?.(index)) continue;
      const lines = band && bandRows ? bandRows(index, band) : null;
      if (lines?.length) roomed.set(index, lines);
      const px = (lines?.length ? lines.length * line + (lines.length - 1) * gap + pad : 0) + bandRow - ROW;
      if (px) rooms.push({ at: index, px });
    }
  }
  // The app's lines under single rows, and the room each takes, as one drawn measures.
  const [underTall, setUnderTall] = useState<number | null>(null);
  const underGuess = useRowHeight(30);
  const underRows = new Map<number, readonly ComponentChildren[]>();
  if (rowUnder && !asCards) {
    for (let index = 0; index < count; index += 1) {
      const given = rowUnder(index);
      if (given === null || given === undefined) continue;
      const lines = Array.isArray(given) ? (given as readonly ComponentChildren[]) : [given as ComponentChildren];
      if (!lines.length) continue;
      underRows.set(index, lines);
      rooms.push({ at: index, px: (underTall ?? underGuess) * lines.length + (underLead === undefined ? 0 : underLead - ROW) });
    }
  }
  const space = spaced(ROW, total, rooms);
  const laidHeight = useRef(space.height);
  const id = idOf(label);
  // A row may be chosen where it is a row of data that has come: not a band's heading, the New row or one loading.
  const pickable = (index: number) => index >= 0 && index < count && !source.bandAt?.(index) && !source.loading?.(index) && !source.failed?.(index);
  const picking = Boolean(onPick);

  // The app's commands for the table's keys, while it is drawn.
  const keys = useRef<ReturnType<typeof tableKeys> | null>(null);
  useEffect(() => {
    if (!app) return;
    keys.current = tableKeys(app);
    return () => {
      keys.current?.release();
      keys.current = null;
    };
  }, [app]);

  useLayoutEffect(() => {
    const el = box.current!;
    // A table out of sight measures nothing wide: it is not narrow, and stays as it was drawn until it is seen again.
    const watch = new ResizeObserver(([entry]) => entry && (setBoxHeight(entry.contentRect.height), entry.contentRect.width > 0 && setBoxWidth(entry.contentRect.width)));
    watch.observe(el);
    let waiting: number | null = null;
    const onScroll = () => {
      if (waiting === null)
        waiting = requestAnimationFrame(() => {
          waiting = null;
          moreBeside(el);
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

  useLayoutEffect(() => moreBeside(box.current!));
  useEffect(() => void (!rowKey && (onChoose || onOpen || onPick || rowMenu) && tellUnkeyed(label)), []);

  // A table that follows opens at its end, where the newest rows are.
  useLayoutEffect(() => {
    if (!follow) return;
    const el = box.current!;
    el.scrollTop = el.scrollHeight;
    setScrollTop(el.scrollTop);
  }, []);

  // Rows came: a table at its end goes to the new end, and the New row, chosen, stays chosen.
  useLayoutEffect(() => {
    const before = counted.current;
    counted.current = count;
    if (onNew.current && adds && chosen !== count) {
      setChosen(count);
      onChoose?.(count);
    }
    const tallBefore = laidHeight.current;
    laidHeight.current = space.height;
    if (!follow || before === count) return;
    const el = box.current!;
    const to = followedTall(el.scrollTop, height, ROW, tallBefore, space.height);
    if (to !== null) {
      el.scrollTop = to;
      setScrollTop(to);
    }
  }, [count]);

  // A row chosen from outside.
  useEffect(() => {
    if (asked !== undefined && asked !== chosen) {
      onNew.current = adds && asked === count;
      setChosen(asked);
    }
  }, [asked]);

  // The chosen row kept in sight as it is chosen, and as the table changes size only if it was in sight: a table
  // scrolled away from it before its first size came is not pulled back.
  const sighted = useRef({ chosen, height });
  useEffect(() => {
    const el = box.current!;
    const was = sighted.current;
    sighted.current = { chosen, height };
    if (chosen === null) return;
    if (was.chosen === chosen && scrollIn(space, chosen, el.scrollTop, was.height) !== null) return;
    const to = scrollIn(space, chosen, el.scrollTop, height);
    if (to !== null) el.scrollTop = to;
  }, [chosen, height]);

  useEffect(() => {
    const el = box.current!;
    const to = scrollAcross(col, widths, laid.number, el.scrollLeft, el.clientWidth);
    if (to !== null) el.scrollLeft = to;
  }, [col]);

  const choose = (index: number, column = col) => {
    onNew.current = index === newRow;
    setChosen(index);
    setCol(column);
    onChoose?.(index);
  };

  const valueAt = (row: number, column: number): Cell | undefined => {
    const field = fields[column];
    if (!field) return undefined;
    if (row === newRow) return draft?.[field.id];
    return source.read(row, row + 1)[0]?.[field.id];
  };
  const mayEdit = (row: number, column: number) => canEdit(fields[column], row === newRow ? adds : takes);
  const focusTable = () => box.current?.focus({ preventScroll: true });

  /** Ticks or unticks a checkbox cell: asked of the app at once, or kept in the New row until it is added. */
  const toggle = async (row: number, column: number) => {
    const field = fields[column]!;
    if (!mayEdit(row, column) || field.kind !== 'checkbox' || busy) return false;
    const next = !valueAt(row, column);
    if (row === newRow) {
      setDraft(drafted(draft, field, next));
      return true;
    }
    setBusy(true);
    const answer = await ask(() => source.change!(row, field.id, next));
    setBusy(false);
    setSaid(answer.ok ? '' : answer.why!);
    return true;
  };

  /** Opens a row of data where the app opens rows; the New row and a row still coming are not. */
  const openRow = (row: number): boolean => {
    if (!onOpen || row >= count || source.bandAt?.(row) != null || source.loading?.(row) || source.failed?.(row)) return false;
    const read = source.read(row, row + 1)[0];
    if (!read) return false;
    onOpen(read, row);
    return true;
  };

  /** Begins editing a cell (the New row at its first column that may be changed), with what was typed, if anything. */
  const begin = (row: number, column: number, typed?: string): boolean => {
    let at = column;
    if (row === newRow && !mayEdit(row, at)) at = firstEditable(fields, adds) ?? -1;
    if (at < 0 || !mayEdit(row, at) || busy) return false;
    const field = fields[at]!;
    if (field.kind === 'checkbox') {
      if (typed !== undefined) return false;
      void toggle(row, at);
      return true;
    }
    const value = valueAt(row, at);
    const text = typed === undefined ? editText(value) : typedStart(field, typed, value);
    if (text === null) return false;
    choose(row, at);
    setSaid('');
    setEditing({ row, col: at, text });
    return true;
  };

  /** Leaves the cell being edited as it was; the New row's draft goes with it. */
  const cancel = () => {
    const was = edit.current;
    if (!was) return;
    setEditing(null);
    if (was.row === newRow) (setDraft(null), setFootAdding(false));
    setSaid('');
    focusTable();
  };

  /** Saves the cell being edited, and goes `how`; `stay` is the caret leaving for somewhere else. */
  const save = async (how: 'down' | 'right' | 'left' | 'stay') => {
    const was = edit.current;
    if (!was || busy) return;
    const field = fields[was.col]!;
    const read = readCell(field, was.text);
    if (!read.ok) {
      setSaid(read.why);
      if (how === 'stay') {
        setEditing(null);
        if (was.row !== newRow) setSaid(`${read.why} The cell was left as it was.`);
      }
      return;
    }
    const moveOn = (row: number) => {
      setEditing(null);
      setSaid('');
      if (how === 'stay') return;
      const to = afterSave({ row, col: was.col }, how, total, fields.length);
      choose(to.row, to.col);
      focusTable();
    };
    if (was.row === newRow) {
      const next = drafted(draft, field, read.value);
      setDraft(next);
      // Across the New row a cell at a time, its cells kept until it is added.
      if (how === 'right' || how === 'left') {
        const to = nextEditable(fields, was.col, how === 'right' ? 1 : -1, adds);
        if (to !== null) {
          setCol(to);
          setEditing({ row: newRow, col: to, text: editText(next[fields[to]!.id]) });
          return;
        }
        if (how === 'left') return;
      }
      if (how === 'stay') return setEditing(null);
      edit.current = null;
      setBusy(true);
      const answer = await ask(() => source.add!(next));
      setBusy(false);
      if (!answer.ok) {
        edit.current = was;
        return setSaid(answer.why!);
      }
      setDraft(null);
      setEditing(null);
      setSaid('');
      // A foot's New row goes once it is added, the row added chosen; else the New row stays chosen for the next.
      if (foot) {
        setFootAdding(false);
        onNew.current = false;
        choose(count, firstEditable(fields, true) ?? 0);
      } else {
        onNew.current = true;
        setCol(firstEditable(fields, adds) ?? 0);
      }
      focusTable();
      return;
    }
    if (sameCell(valueAt(was.row, was.col), read.value)) return moveOn(was.row);
    // Held while the app answers, so the caret leaving asks nothing twice.
    edit.current = null;
    setBusy(true);
    const answer = await ask(() => source.change!(was.row, field.id, read.value));
    setBusy(false);
    if (!answer.ok) {
      edit.current = how === 'stay' ? null : was;
      if (how === 'stay') setEditing(null);
      return setSaid(how === 'stay' ? `${answer.why} The cell was left as it was.` : answer.why!);
    }
    moveOn(was.row);
  };

  const bindings = () => (app ? app.bindings() : TABLE_BINDINGS);

  /** Does one of the table's commands; whether it did anything. */
  const act = (command: string): boolean => {
    if (edit.current) {
      if (command === 'table.save-down') void save('down');
      else if (command === 'table.save-right') void save('right');
      else if (command === 'table.save-left') void save('left');
      else if (command === 'table.cancel') cancel();
      else return false;
      return true;
    }
    const at: CellAt = { row: chosen ?? -1, col };
    if (command.startsWith('table.pick')) {
      if (!onPick) return false;
      if (command === 'table.pick-none') {
        if (!picked.rows.size) return false;
        onPick(NOTHING_PICKED);
        return true;
      }
      if (command === 'table.pick-all') return count > 0 && (onPick(pickAll(count, pickable)), true);
      if (chosen === null || chosen >= count) return false;
      if (command === 'table.pick') return (onPick(pickClick(picked, chosen, 'toggle', pickable)), true);
      const to = moveCell(at, command === 'table.pick-up' ? 'table.up' : 'table.down', count, fields.length);
      if (!to) return false;
      onPick(pickStretch(picked, chosen, to.row, pickable));
      choose(to.row, to.col);
      return true;
    }
    if (command === 'table.edit') return chosen !== null && (begin(chosen, col) || openRow(chosen));
    if (command === 'table.toggle') {
      if (chosen === null || fields[col]?.kind !== 'checkbox' || !mayEdit(chosen, col)) return false;
      void toggle(chosen, col);
      return true;
    }
    // Tab leaves a table that does not edit, as it leaves any other part of the page.
    if ((command === 'table.next' || command === 'table.prev') && !edits) return false;
    if (total === 0) return false;
    const page = Math.max(1, Math.floor(height / ROW) - 1);
    // With nothing chosen, a move begins at the first row (End at the last).
    const to = chosen === null ? (command === 'table.last' ? moveCell({ row: 0, col }, command, total, fields.length) : { row: 0, col }) : moveCell(at, command, total, fields.length, page);
    if (!to) return false;
    setSaid('');
    choose(to.row, to.col);
    return true;
  };

  // The app's commands act through the latest of these, so a command from the palette sees the table as it is now.
  const acting = useRef(act);
  acting.current = act;

  const onKeyDown = (event: KeyboardEvent) => {
    if (edit.current || event.defaultPrevented || event.isComposing || event.target !== box.current) return;
    const press = pressOf(event);
    if (!press) return;
    const command = tableAction(bindings(), press, false, mac);
    if (command && act(command)) return event.preventDefault();
    // Typing on a cell that may be changed begins editing it with what was typed.
    if (chosen !== null && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey && begin(chosen, col, event.key)) event.preventDefault();
  };
  const onEditKey = (event: KeyboardEvent): boolean => {
    if (event.isComposing) return false;
    const press = pressOf(event);
    const command = press && tableAction(bindings(), press, true, mac);
    return command ? act(command) : false;
  };

  const at = windowIn(space, scrollTop, height, ROW, total);
  const drawn: { index: number; row: Row | null }[] = source.read(at.first, Math.min(at.last, count)).map((row, offset) => ({ index: at.first + offset, row }));
  if (adds && newRow >= at.first && newRow < at.last) drawn.push({ index: newRow, row: null });
  // The row being edited is drawn wherever it is scrolled to, so its editor is not lost.
  if (editing && !drawn.some((one) => one.index === editing.row)) drawn.push({ index: editing.row, row: editing.row === newRow ? null : (source.read(editing.row, editing.row + 1)[0] ?? null) });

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
        el.style.setProperty('--mg-cols', columnsOf(now, laid));
        el.style.setProperty('--mg-cols-width', widthOf(now, laid));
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

  const cellId = (row: number, column: number) => `cell-${id}-${row}-${column}`;
  const numeric = (kind: string | undefined) => (kind === 'number' ? ' mg-number' : '');
  // What stands after the fields in every row: the room that fills the width, the + column, a row's menu.
  const after = (key: string) => (
    <>
      {laid.fill && <div key={`${key}-fill`} class="mg-cell mg-cell-fill" role="presentation" />}
      {laid.add && <div key={`${key}-add`} class="mg-cell mg-cell-add" role="presentation" />}
    </>
  );
  // A foot's + begins the New row, or asks the app's own.
  const footAdd = () => {
    if (foot?.onAdd) return foot.onAdd();
    if (!source.add) return;
    onNew.current = true;
    setFootAdding(true);
  };
  useEffect(() => {
    if (footAdding && !edit.current) begin(count, firstEditable(fields, true) ?? 0);
  }, [footAdding]);
  // A row of two lines measured as drawn: its lines, the cell's room above and below them, and the rule under it.
  useLayoutEffect(() => {
    if (!measures) return;
    const two = box.current?.querySelector<HTMLElement>('.mg-row .mg-cell-two');
    const cell = two?.parentElement;
    const line = cell?.parentElement;
    if (!two || !cell || !line) return;
    const room = getComputedStyle(cell);
    const tall = two.getBoundingClientRect().height + parseFloat(room.paddingTop) + parseFloat(room.paddingBottom) + parseFloat(getComputedStyle(line).borderBottomWidth);
    if (Math.abs(tall - (twoTall ?? 0)) > 0.25) setTwoTall(tall);
  });
  // A card measured as drawn: its lines and the room round them.
  useLayoutEffect(() => {
    if (!asCards) return;
    const card = box.current?.querySelector<HTMLElement>('.mg-row:not(.mg-band):not(.mg-row-new):not(.mg-row-loading):not(.mg-row-failed)');
    if (!card) return;
    const tall = card.getBoundingClientRect().height;
    if (Math.abs(tall - (cardTall ?? 0)) > 0.25) setCardTall(tall);
  });
  // A line under a row measured as drawn, with the room round it.
  useLayoutEffect(() => {
    const line = box.current?.querySelector<HTMLElement>('.mg-row-under');
    if (!line) return;
    const tall = line.getBoundingClientRect().height;
    if (Math.abs(tall - (underTall ?? 0)) > 0.25) setUnderTall(tall);
  });
  // The app's rows under a band measured as drawn: a line, the gap between lines and the room round them.
  useLayoutEffect(() => {
    const room = box.current?.querySelector<HTMLElement>('.mg-band-under');
    const line = room?.querySelector<HTMLElement>('.mg-band-under-line');
    if (!room || !line) return;
    const style = getComputedStyle(room);
    const next = { line: line.getBoundingClientRect().height, gap: parseFloat(style.rowGap) || 0, pad: parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) };
    if (!under || Math.abs(next.line - under.line) > 0.25 || Math.abs(next.gap - under.gap) > 0.25 || Math.abs(next.pad - under.pad) > 0.25) setUnder(next);
  });

  return (
    <div
      class={`mg-table${edits ? ' mg-table-edits' : ''}`}
      data-look={props.look && props.look !== 'sheet' ? props.look : undefined}
      data-heads={heads === 'words' ? 'words' : undefined}
      data-lead={lead === 'plain' ? undefined : lead}
      data-lined={lined || undefined}
      data-ruled={ruled || undefined}
      data-numbers={numbers ? undefined : 'none'}
      data-foot={foot ? '' : undefined}
      data-totals={totals && !asCards ? '' : undefined}
      data-two={sub ? '' : undefined}
      data-cards={asCards ? '' : undefined}
      data-pinned={laid.pinned ? '' : undefined}
      ref={box}
      tabIndex={0}
      role="grid"
      aria-label={label}
      aria-multiselectable={picking || undefined}
      aria-rowcount={total + 1}
      aria-colcount={fields.length + (numbers ? 1 : 0)}
      aria-activedescendant={chosen === null || editing ? undefined : cellId(chosen, col)}
      aria-busy={busy || undefined}
      style={{ '--mg-cols': columnsOf(widths, laid), '--mg-cols-width': asCards ? '100%' : widthOf(widths, laid), '--mg-row': `${ROW}px`, '--mg-row-lead': `${underLead ?? ROW}px`, '--mg-head-row': `${HEAD}px`, '--mg-band-row': `${bandRow}px`, '--mg-tools-width': `${toolsWidth(laid)}px`, '--mg-menu-width': laid.menu ? `${MENU}px` : '0px' }}
      onKeyDown={onKeyDown}
      onFocus={() => keys.current?.activate((command) => (box.current?.contains(document.activeElement) ? acting.current(command) : false))}
    >
      <div class="mg-table-head" role="row" aria-rowindex={1}>
        {numbers && (
          <div class="mg-cell mg-frozen" role="columnheader">
            #
          </div>
        )}
        {fields.map((field, index) => (
          <div key={field.id} class={`mg-cell${numeric(field.kind)}`} role="columnheader" tabIndex={headMenu ? -1 : undefined} data-menu={headMenu} data-menu-context={headMenu ? field.id : undefined} aria-haspopup={headMenu && headPress ? 'menu' : undefined} onClick={headMenu && headPress ? (event) => !(event.target as Element).closest('.mg-col-edge') && openMenuOf(event.currentTarget) : undefined}>
            {heads === 'words' && <span class="mg-head-icon">{headIcon?.(field) ?? <Glyph name={KIND_GLYPH[field.kind ?? 'text'] ?? 'kind-text'} />}</span>}
            {heads === 'words' ? <span class="mg-head-name">{field.name}</span> : field.name}
            <span class="mg-col-edge" role="separator" aria-orientation="vertical" aria-label={`Widen ${field.name}`} onPointerDown={(event) => widen(index, event)} />
          </div>
        ))}
        {laid.fill && <div class="mg-cell mg-cell-fill" role="presentation" />}
        {laid.add && (
          <div class="mg-cell mg-cell-add" role="presentation">
            <IconButton label="New field" icon="plus" onPress={onAddField} />
          </div>
        )}
        {laid.pinned ? (
          <div class={`mg-cell mg-cell-pinned-head${laid.tools > 0 && laid.menu ? ' mg-cell-pinned-both' : ''}`} role="columnheader" style={{ gridColumn: laid.tools > 0 && laid.menu ? 'span 2' : undefined }}>
            {pinnedHead}
          </div>
        ) : (
          <>
            {laid.tools > 0 && <div class="mg-cell mg-cell-tools" role="presentation" />}
            {laid.menu && <div class="mg-cell mg-cell-menu" role="presentation" />}
          </>
        )}
      </div>
      <div class="mg-table-rows" style={{ height: `${at.height}px` }}>
        {drawn.map(({ index, row }) => {
          const isNew = index === newRow;
          // A band's heading (a view grouped by a column): one cell across the row, its value and its count.
          const band = isNew ? null : (source.bandAt?.(index) ?? null);
          if (band !== null) {
            // Drawn apart: its name in capitals and its count in the faint ink beside it.
            const parts = bands === 'apart' ? (source.bandOf?.(index) ?? null) : null;
            const lines = roomed.get(index);
            return (
              <div
                key={index}
                class={`mg-row mg-band${parts ? ' mg-band-apart' : ''}${lines ? ' mg-band-roomed' : ''}`}
                role="row"
                aria-rowindex={index + 2}
                style={{ transform: `translateY(${space.top(index)}px)`, height: lines || asCards ? `${space.tall(index)}px` : undefined }}
              >
                <div class="mg-cell mg-band-cell" role="rowheader">
                  {parts ? (
                    <>
                      <span class="mg-band-name">{parts.band}</span>
                      <span class="mg-band-count">{bandCount ? bandCount(parts.count) : parts.count}</span>
                    </>
                  ) : (
                    band
                  )}
                </div>
                {lines && (
                  <div class="mg-band-under" role="presentation">
                    {lines.map((line, at) => (
                      <div key={at} class="mg-band-under-line">
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          // A row still being fetched, or one that could not be had: said across the row, nothing to edit or choose.
          const failed = isNew ? null : (source.failed?.(index) ?? null);
          const loading = !isNew && !failed && Boolean(source.loading?.(index));
          if (failed || loading) {
            return (
              <div key={index} class={`mg-row ${failed ? 'mg-row-failed' : 'mg-row-loading'}`} role="row" aria-rowindex={index + 2} aria-busy={loading || undefined} style={{ transform: `translateY(${space.top(index)}px)` }}>
                {numbers && (
                  <div class="mg-cell mg-frozen mg-number" role="rowheader">
                    {source.numberAt?.(index) ?? index + 1}
                  </div>
                )}
                <div class="mg-cell mg-row-said" role="gridcell">
                  {failed ?? <span class="mg-row-loading-bar" aria-label="Loading" />}
                </div>
              </div>
            );
          }
          const isPicked = picking && picked.rows.has(index);
          // A click with Shift picks the range, with Ctrl or Cmd toggles the row; a plain click lets the rows go.
          const pickBy = (event: MouseEvent): boolean => {
            if (!onPick || isNew) return false;
            if (event.shiftKey || event.ctrlKey || event.metaKey) {
              onPick(pickClick(picked, index, event.shiftKey ? 'range' : 'toggle', pickable));
              return true;
            }
            if (picked.rows.size) onPick(NOTHING_PICKED);
            return false;
          };
          return (
            <div
              key={isNew ? 'new' : keyAt(rowKey, row, index)}
              id={`row-${label}-${index}`}
              class={`mg-row${isNew ? ' mg-row-new' : ''}${isPicked ? ' mg-row-picked' : ''}${underRows.has(index) ? ' mg-row-roomed' : ''}`}
              role="row"
              aria-rowindex={index + 2}
              aria-selected={picking ? isPicked : index === chosen}
              data-menu={!isNew && row ? rowMenu : undefined}
              data-menu-context={!isNew && row && rowMenu ? (rowMenuContext?.(row, index) ?? String(index)) : undefined}
              data-colour={isNew ? undefined : (source.colourAt?.(index) ?? undefined)}
              style={{ transform: `translateY(${space.top(index)}px)`, height: underRows.has(index) ? `${space.tall(index)}px` : undefined }}
            >
              {numbers && (
                <div
                  class={`mg-cell mg-frozen mg-number${picking && !isNew ? ' mg-pickable' : ''}`}
                  role="rowheader"
                  onClick={(event) => {
                    if (isNew) return void begin(index, col);
                    // The number is the row's box to tick: a click toggles it, with Shift picks the range.
                    if (onPick) onPick(pickClick(picked, index, event.shiftKey ? 'range' : 'toggle', pickable));
                    choose(index);
                  }}
                >
                  {picking && !isNew && <span class="mg-pick" data-on={isPicked ? 'true' : 'false'} aria-hidden="true" />}
                  <span class="mg-number-said">{isNew ? '+' : (source.numberAt?.(index) ?? index + 1)}</span>
                </div>
              )}
              {fields.map((field, column) => {
                const here = index === chosen && column === col;
                const value = isNew ? draft?.[field.id] : row?.[field.id];
                const open = editing && editing.row === index && editing.col === column;
                const may = mayEdit(index, column);
                const classes = `mg-cell${numeric(field.kind)}${column === 0 && lead !== 'plain' ? ' mg-cell-lead' : ''}${here ? ' mg-at' : ''}${open ? ' mg-cell-edit' : ''}${may ? ' mg-may' : ''}`;
                const own = !isNew && row && drawCell ? drawCell(field, value, row, index) : undefined;
                const under = column === 0 && !isNew && row && sub ? sub(row, index) : null;
                const drawn = under !== null && under !== undefined ? (
                  <span class="mg-cell-two">
                    <span class="mg-cell-title">{own !== undefined ? own : shownCell(field, value)}</span>
                    <span class="mg-cell-sub" data-tone={(row && subTone?.(row, index)) || undefined}>
                      {under}
                    </span>
                  </span>
                ) : (
                  own
                );
                if (open) {
                  return (
                    <div key={field.id} id={cellId(index, column)} class={classes} role="gridcell" data-label={asCards ? field.name : undefined}>
                      <CellEdit field={field} text={editing.text} busy={busy} onText={(text) => setEditing({ ...editing, text })} onKey={onEditKey} onLeave={() => void save('stay')} />
                    </div>
                  );
                }
                const empty = isNew && !draft && column === (firstEditable(fields, adds) ?? 0);
                return (
                  <div
                    key={field.id}
                    id={cellId(index, column)}
                    class={classes}
                    role="gridcell"
                    data-label={asCards ? field.name : undefined}
                    aria-selected={here}
                    aria-readonly={edits && !may ? true : undefined}
                    onClick={(event) => {
                      if (isNew) return void begin(index, column);
                      pickBy(event);
                      choose(index, column);
                      if (field.kind === 'checkbox' && (event.target as Element).closest('.mg-check')) void toggle(index, column);
                    }}
                    onDblClick={() => !isNew && (begin(index, column) || openRow(index))}
                  >
                    {empty ? (
                      <span class="mg-new-says">{source.adding ?? 'New'}</span>
                    ) : drawn !== undefined ? (
                      drawn
                    ) : field.kind === 'checkbox' ? (
                      <span class="mg-check" data-on={value ? 'true' : 'false'} role="img" aria-label={shownCell(field, value)} />
                    ) : field.kind === 'time' ? (
                      <When field={field} value={value} />
                    ) : field.kind === 'link' ? (
                      <LinkedRows field={field} value={value} />
                    ) : (
                      shownCell(field, value)
                    )}
                    {column === 0 && openButton && onOpen && !isNew && row && (
                      <button
                        type="button"
                        class="mg-cell-open"
                        tabIndex={-1}
                        aria-label={`${openButton} ${shownCell(field, value)}`}
                        onMouseDown={(event) => event.stopPropagation()}
                        onClick={(event) => (event.stopPropagation(), openRow(index))}
                        onDblClick={(event) => event.stopPropagation()}
                      >
                        {openButton}
                      </button>
                    )}
                  </div>
                );
              })}
              {after(String(index))}
              {laid.tools > 0 && (
                <div class="mg-cell mg-cell-tools" role="gridcell" data-menu-too={laid.menu || undefined}>
                  {!isNew &&
                    row &&
                    rowTools.map((tool) =>
                      tool.hidden?.(row, index) ? (
                        <span key={tool.id} class="mg-row-tool-room" aria-hidden="true" />
                      ) : (
                        <IconButton key={tool.id} label={typeof tool.label === 'string' ? tool.label : tool.label(row, index)} icon={tool.icon} onPress={() => tool.run(row, index)} />
                      ),
                    )}
                </div>
              )}
              {laid.menu && (
                <div class="mg-cell mg-cell-menu" role="gridcell">
                  {!isNew && row && <IconButton label={`More for row ${source.numberAt?.(index) ?? index + 1}`} icon="more" menu={rowMenu} menuContext={rowMenuContext ? rowMenuContext(row, index) : String(index)} />}
                </div>
              )}
              {(underRows.get(index) ?? []).map((line, at) => (
                // A press here is the app's: the row is not chosen or opened by it.
                <div key={`under-${at}`} class="mg-row-under" role="gridcell" onClick={(event) => event.stopPropagation()} onDblClick={(event) => event.stopPropagation()}>
                  {line}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {totals && !asCards && <TableTotals fields={fields} numbers={numbers} after={(laid.fill ? 1 : 0) + (laid.add ? 1 : 0) + (laid.tools > 0 ? 1 : 0) + (laid.menu ? 1 : 0)} of={totals} />}
      {foot && <TableFoot foot={foot} adding={source.add ? (source.adding ?? 'New') : null} onAdd={footAdd} />}
      {said && (
        <div class="mg-table-said" role="alert">
          {said}
        </div>
      )}
    </div>
  );
}
