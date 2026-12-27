// What a table is given (`TableView` in table.tsx): its look, whole or an option at a time (decision 0076), what the app
// draws in it, and what it tells the app.

import type { ComponentChildren } from 'preact';
import type { MoonGlass } from '../core/app.ts';
import type { Picked } from '../core/picking.ts';
import type { ViewEditing } from '../core/viewparts.ts';
import type { Cell, Field, Row, TableSource, UsualWidths } from '../core/windowed.ts';
import type { RowKey } from './rowkey.ts';
import type { ColumnTotal } from './tabletotals.tsx';

/** A row's height at the usual size and density; the look's scales change it (`useRowHeight`, decision 0061). */
export const ROW_BASE = 28;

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

/** How a table is drawn (decision 0076); each is the usual where not said, or the look's where one is. */
export interface TableLook {
  /** The column of row numbers, which is also a row's box to tick. */
  numbers?: boolean;
  /**
   * Where rows may be chosen and have no numbers: a box to tick before the first column, 26 px with its room, and one over
   * them for every row (moonglass-213). A row's shows as the row is pointed at, and every row's once one is chosen.
   */
  picks?: boolean;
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
  /** Numbers in the code's letters at their column's right (`apart`), or in the words' letters from its left (`words`, moonglass-209). */
  figures?: 'apart' | 'words';
  /** A choice's cells as coloured tags, and the list they are chosen from (moonglass-209). */
  tags?: boolean;
  /** How wide a column is whose field says no width: the first, and the rest. */
  widths?: UsualWidths;
  /**
   * With less room than they take, the columns draw closer before any is scrolled out of sight, each down to its field's `least` and one
   * made wider by hand not at all; where even that does not fit, a row's menu and tools stay at the edge (moonglass-248).
   */
  gives?: boolean;
}

/** The looks a table may take whole: the usual sheet, a table's page, a list in columns. */
export const TABLE_LOOKS: Record<'sheet' | 'grid' | 'list', Required<TableLook>> = {
  sheet: { numbers: true, picks: false, heads: 'capitals', lead: 'plain', fill: false, lined: false, rowHeight: ROW_BASE, bands: 'row', ruled: false, figures: 'apart', tags: false, widths: { first: 140, rest: 140 }, gives: false },
  grid: { numbers: false, picks: false, heads: 'words', lead: 'bold', fill: true, lined: true, rowHeight: 34, bands: 'row', ruled: true, figures: 'words', tags: true, widths: { first: 420, rest: 130 }, gives: false },
  list: { numbers: false, picks: false, heads: 'capitals', lead: 'link', fill: true, lined: false, rowHeight: 36, bands: 'apart', ruled: true, figures: 'words', tags: true, widths: { first: 140, rest: 140 }, gives: true },
};

/** What a table drawn as a look is given besides its look. */
export interface TableLookProps extends TableLook {
  look?: 'sheet' | 'grid' | 'list';
  /** The + at the end of the heads, where the columns fill the width: what adds a field. */
  onAddField?: () => void;
  /** A foot under the rows: + and what adds a row (the New row begun, or the app's own `onAdd`), and the count. */
  foot?: { adding?: string; count?: string; onAdd?: () => void };
  /** The handle an app begins a new row by from a button of its own (moonglass-225): `editing.addRow()`. */
  editing?: ViewEditing;
  /** Said where the table is known to hold no row (its source `stands` here, moonglass-214). */
  empty?: ComponentChildren;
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
   * The row open beside the table (a side peek), by its `rowKey`, or null for none (moonglass-226): it stands on grey for as long
   * as the app says so, and is the same row as the table is sorted or rows come above it. With no `rowKey` it is the row's place.
   */
  openRow?: string | null;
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
  /** Group names held by the app. Search keeps matches open without changing the list. */
  folds?: { folded: string[]; onFold: (next: string[]) => void; description?: (value: string) => string | undefined; searching?: boolean };
  /** Show a choice value in its column's tone. */
  bandsAs?: 'tag';
  /** The grouping column, including its options and tones. */
  bandField?: Field;
  pages?: import('../core/tablepages.ts').Pages;
  pageView?: import('./pager.tsx').PageView;
  source: TableSource;
  label: string;
  /** Told the row chosen, by a click or the keys (the New row is the row after the last). */
  onChoose?: (index: number) => void;
  /** The row chosen from outside; `null` for none. */
  chosen?: number | null;
  /** Keeps the newest rows in sight while the table is at its end. */
  follow?: boolean;
  /**
   * How many of its first columns stay at the left while the rest are scrolled sideways (a view's `frozen` names the last
   * of them): as many of those as leave the rest a third of the room.
   */
  frozen?: number;
  /** Columns made wider or narrower, by id, kept by whoever draws the table; with `onColumnWidth` (moonglass-219). */
  columnWidths?: Readonly<Record<string, number>>;
  /** Told a column's new width as its edge is let go, or null as two presses on it put it back; with none, the table keeps them. */
  onColumnWidth?: (field: string, width: number | null) => void;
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
