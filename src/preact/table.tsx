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
// be given alone, and the app may draw a cell (`cell`) and give each row a menu at its end (`rowMenu`). In both, numbers are
// in the words' letters from the left and a choice is a coloured tag (moonglass-209); words too long end in three dots in any.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { CameBy, CellAt } from '../core/cells.ts';
import { LinkedRows } from './linked.tsx';
import { afterSave, ask, canEdit, drafted, firstEditable, firstWritten, moveCell, nextEditable, readCell, sameCell, shownCell, TABLE_BINDINGS, tableAction, tableKeys, typedStart } from '../core/cells.ts';
import { pressOf } from '../core/commands.ts';
import { columnsHeld } from '../core/frozen.ts';
import { hold } from '../core/held.ts';
import { atFoot } from '../core/messages.ts';
import { tooltip } from '../core/tooltip.ts';
import { NOTHING_PICKED, pickAll, pickClick, pickedOf, pickStretch } from '../core/picking.ts';
import { isKnown, linesToFill, listShows } from '../core/stands.ts';
import type { Cell, Field, Room, Row } from '../core/windowed.ts';
import { useBands } from './tablebands.tsx';
import { columnWidths, firstWhole, layWidths, scrollIn, spaced, stripesOf, widened, windowIn } from '../core/windowed.ts';
import { CellEdit, initialText } from './celledit.tsx';
import { useAcross } from './tableacross.ts';
import { useCellKeys, useWantedRow } from './cellwaiting.ts';
import { Glyph } from './glyphs.tsx';
import { IconButton, openMenuOf } from './head.tsx';
import { heldAt, heldClass, heldStyle } from './heldcells.ts';
import { hearWriting, heldByItsBox } from './keptplace.ts';
import { ListStanding } from './liststanding.tsx';
import { moreBeside } from './morebeside.ts';
import { mac } from './palette.tsx';
import { keyAt, keysNow, tellUnkeyed, usePlaced } from './rowkey.ts';
import { usePressedLine } from './pressedline.ts';
import { When } from './when.tsx';
import { useRowHeight } from './scale.ts';
import type { TableViewProps } from './tablelook.ts';
import { ROW_BASE, TABLE_LOOKS } from './tablelook.ts';
import { TableFoot, TableTotals } from './tabletotals.tsx';
import { ChoiceTag } from './tagselect.tsx';
import type { Turning } from './tickcell.tsx';
import { TickCell, TICKS } from './tickcell.tsx';
import { useHeard } from './workbench.tsx';

const NUMBER = 64;
/** The room of a row's box to tick where there are no numbers: 16 px, 7 in (moonglass-213). */
const PICKS = 26;
/** A row of two lines before one is measured: two lines of words, the room between and round them. */
const TWO_LINES = 55;
import { MENU, toolsWidth, columnsOf, besidesOf, widthOf, type Laid } from './tablewidth.ts';
import { useTurns } from './pager.tsx';
/** The room between cards, where a narrow table draws each row as one (gap 56). */
const CARD_GAP = 8;

export const KIND_GLYPH: Record<string, string> = { text: 'kind-text', number: 'kind-number', duration: 'kind-duration', choice: 'kind-choice', checkbox: 'kind-checkbox', date: 'calendar', time: 'kind-time', link: 'out' };

interface Editing extends CellAt {
  text: string;
  fresh?: boolean;
}

/** A cell's words, cut with three dots where the column is narrower than they are. */
const wordsOf = (said: string) => (said ? <span class="mg-cell-words">{said}</span> : '');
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
  const { label, onChoose, chosen: requested, follow = false, onWidths, app, headMenu, headPress, onOpen, rowKey } = props;
  const { onAddField, foot, totals, cell: drawCell, headIcon, rowMenu, rowMenuContext, rowTools = [], bandCount, sub, subTone, bandRows, cards, toolsPinned, openButton, openRow: openKey = null, under: rowUnder, underLead } = props;
  // Narrower than the app says, each row is a card (gap 56): no numbers, nothing to fill the width or add a field.
  const [boxWidth, setBoxWidth] = useState(Number.POSITIVE_INFINITY);
  const asCards = cards === true || (typeof cards === 'number' && boxWidth < cards);
  const base = TABLE_LOOKS[props.look ?? 'sheet'];
  const numbers = !asCards && (props.numbers ?? base.numbers);
  const boxed = !asCards && !numbers && Boolean(props.onPick) && (props.picks ?? base.picks);
  const heads = props.heads ?? base.heads;
  const lead = props.lead ?? base.lead;
  const fill = !asCards && (props.fill ?? base.fill);
  const lined = props.lined ?? base.lined;
  const bands = props.bands ?? base.bands;
  const ruled = props.ruled ?? base.ruled;
  const figures = props.figures ?? base.figures;
  const tags = props.tags ?? base.tags;
  const laid: Laid = { number: numbers ? NUMBER : boxed ? PICKS : 0, fill, add: fill && Boolean(onAddField), tools: rowTools.length, menu: Boolean(rowMenu), pinned: !asCards && Boolean(toolsPinned) && (rowTools.length > 0 || Boolean(rowMenu)) };
  const pinnedHead = typeof toolsPinned === 'string' ? toolsPinned : '';
  useHeard((heard) => props.source.listen?.(heard) ?? (() => {}));
  const box = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<number | null>(requested ?? null);
  const turns = useTurns(props, box, chosen, setChosen);
  const { source, absolute, count: all } = turns;
  const asked = turns.enabled && requested != null ? turns.local(requested) < 0 ? undefined : turns.local(requested) : requested;
  const turningPages = turns.enabled && turns.sections.some(s => s.last > 1);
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
  // Nothing is chosen until somebody comes to it (moonglass-208): a press on a row, or the keyboard.

  const [col, setCol] = useState(0);
  // Widths made by hand go with their column, wherever it is moved and whatever is put in beside it.
  const [own, setOwn] = useState<Readonly<Record<string, number>>>({});
  const made = props.onColumnWidth ? (props.columnWidths ?? {}) : own;
  const { widths, over } = layWidths(source.fields, made, props.widths ?? base.widths, !asCards && (props.gives ?? base.gives) ? boxWidth - besidesOf(laid) : Number.POSITIVE_INFINITY);
  // Where they do not fit at their narrowest they are scrolled, and what acts on a row stays in sight (moonglass-248).
  laid.pinned ||= over && (laid.tools > 0 || laid.menu);
  const held = asCards ? 0 : columnsHeld(widths, props.frozen ?? 0, laid.number, boxWidth);
  const [editing, setEditingNow] = useState<Editing | null>(null);
  const [draft, setDraft] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [turning, setTurning] = useState<Turning | null>(null);
  const tickAt = (row: Row | null | undefined, index: number, field: Field) => `${keyAt(rowKey, row, absolute(index))} ${field.id}`;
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
  const shows = listShows(count, source.stands?.());
  const known = isKnown(shows);
  const [picked, onPick] = usePlaced(props.picked ?? NOTHING_PICKED, props.onPick, all, keysNow(props.source, rowKey));
  const fields = source.fields;
  const takes = Boolean(source.change);
  // With a foot, the New row is drawn only once its + has begun it.
  const [footAdding, setFootAdding] = useState(false);
  // Nor one at all until it is known what stands over it.
  const adds = known && Boolean(source.add) && (!foot || footAdding);
  const edits = fields.some((field) => canEdit(field, takes || Boolean(source.add)));
  const total = count + (adds ? 1 : 0);
  const newRow = adds ? count : -1;
  // The app's rows under the bands' headings, and the room each takes: its lines and the room round them, as measured.
  const underLine = useRowHeight(ROW_BASE);
  const [under, setUnder] = useState<{ line: number; gap: number; pad: number } | null>(null);
  // Among cards, a band's heading is a line tall, not a card's height.
  const compactGroups = turns.groups && boxWidth < 440 && turningPages;
  const bandRow = asCards ? lineRow : ROW;
  const roomed = new Map<number, ComponentChildren[]>();
  const rooms: Room[] = [];
  if ((bandRows && source.bandOf) || ((asCards || compactGroups) && source.bandAt)) {
    const { line, gap, pad } = under ?? { line: underLine, gap: 0, pad: 0 };
    for (let index = 0; index < count; index += 1) {
      const band = source.bandOf?.(index) ?? null;
      if (!band && !source.bandAt?.(index)) continue;
      const lines = band && bandRows && !turns.section(index)?.shut ? bandRows(absolute(index), band) : null;
      if (lines?.length) roomed.set(index, lines);
      const px = (lines?.length ? lines.length * line + (lines.length - 1) * gap + pad : 0) + (compactGroups ? turns.headingHeight(index,bandRow) : bandRow) - ROW;
      if (px) rooms.push({ at: index, px });
    }
  }
  // The app's lines under single rows, and the room each takes: each line as tall as it measures drawn (gap 315), by its
  // row's place and its own under it; one not drawn yet as the first measured, or as a guess before any is.
  const [underTall, setUnderTall] = useState<number | null>(null);
  const [linesTall, setLinesTall] = useState<ReadonlyMap<string, number>>(() => new Map());
  const underGuess = useRowHeight(30);
  const underRows = new Map<number, readonly ComponentChildren[]>();
  if (rowUnder && !asCards) {
    for (let index = 0; index < count; index += 1) {
      const given = rowUnder(absolute(index));
      if (given === null || given === undefined) continue;
      const lines = Array.isArray(given) ? (given as readonly ComponentChildren[]) : [given as ComponentChildren];
      if (!lines.length) continue;
      underRows.set(index, lines);
      const tall = lines.reduce<number>((sum, _line, at) => sum + (linesTall.get(`${index}:${at}`) ?? underTall ?? underGuess), 0);
      rooms.push({ at: index, px: tall + (underLead === undefined ? 0 : underLead - ROW) });
    }
  }
  const space = spaced(ROW, total, rooms);
  const groups = useBands(props, turns, box, space, height, scrollTop, chosen, setChosen);
  const laidHeight = useRef(space.height);
  const id = idOf(label);
  // A row may be chosen where it is a row of data that has come: not a band's heading, the New row or one loading.
  useLayoutEffect(() => turns.position(space,height));
  const inRange = (index: number) => turns.enabled ? index >= 0 && index < all && !turns.headings.has(index) : index >= 0 && index < count && !source.bandAt?.(index) && !source.loading?.(index) && !source.failed?.(index);
  const pickable = (i:number) => inRange(i) && !props.source.loading?.(i) && !props.source.failed?.(i);
  const stretchable = (i: number) => !turns.locate(i)?.shut && pickable(i);
  const picking = Boolean(onPick);
  const every = boxed ? pickedOf(picked, all, pickable) : 'none';

  // The app's commands for the table's keys, while it is drawn.
  const keys = useRef<ReturnType<typeof tableKeys> | null>(null);
  useEffect(() => {
    if (!app) return;
    keys.current = tableKeys(app, turningPages);
    return () => {
      keys.current?.release();
      keys.current = null;
    };
  }, [app, turningPages]);

  // A table that follows its end (moonglass-243) does so until somebody scrolls it away, and again once it is scrolled back. Whether it
  // does is what it knew before its box or its rows changed: asked after, the end has moved and the answer is no. The lines under
  // its rows, what they come to and the foot, are no part of what is read: a table with its last row in sight is at its end.
  const following = useRef(follow);
  const seen = useRef<number | null>(null);
  const scrolled = useRef(() => {});
  scrolled.current = () => {
    const el = box.current!;
    // A box under it measured as it is written in scrolls it, and nobody did.
    if (!follow || !el.clientHeight || heldByItsBox(el, seen, el.scrollHeight, following.current)) return;
    const under = Math.max(0, el.scrollHeight - HEAD - laidHeight.current);
    following.current = atFoot(el.scrollTop, el.clientHeight, el.scrollHeight, under + ROW / 2);
  };

  useLayoutEffect(() => {
    const el = box.current!;
    if (follow) hearWriting();
    // A table out of sight measures nothing wide: it is not narrow, and stays as it was drawn until it is seen again.
    const watch = new ResizeObserver(([entry]) => entry && (setBoxHeight(entry.contentRect.height), entry.contentRect.width > 0 && setBoxWidth(entry.contentRect.width)));
    watch.observe(el);
    let waiting: number | null = null;
    const onScroll = () => {
      if (waiting === null)
        waiting = requestAnimationFrame(() => {
          waiting = null;
          scrolled.current();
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
  }, [turns.framed]);

  useLayoutEffect(() => moreBeside(box.current!));
  useEffect(() => void (!rowKey && (onChoose || onOpen || onPick || rowMenu) && tellUnkeyed(label)), []);

  // While it follows it stands at its very end after each draw, whatever changed: rows come or grown, its box, the lines under its
  // rows. Out of sight is no change.
  useLayoutEffect(() => {
    laidHeight.current = space.height;
    const el = box.current!;
    if (!follow || !el.clientHeight) return;
    seen.current = el.clientHeight;
    const end = el.scrollHeight - el.clientHeight;
    if (!following.current || end - el.scrollTop <= 0.5) return;
    el.scrollTop = end;
    setScrollTop(el.scrollTop);
  });

  // Rows came: the New row, chosen, stays chosen.
  useLayoutEffect(() => {
    if (onNew.current && adds && chosen !== count) {
      setChosen(count);
      onChoose?.(all);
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
    if (to === null) return;
    el.scrollTop = to;
    // Known at once, before rows that come meanwhile would take it back to its end.
    scrolled.current();
  }, [chosen, height]);

  const across = useAcross(box, widths, held, laid, asCards);

  const press = usePressedLine();
  const keyboardCell = () => {
    const cell = press.line.current;
    if (!cell) return { chosen, col };
    if (!cell.isConnected) return { chosen: null, col };
    return { chosen: Number(cell.dataset.cellRow), col: Number(cell.dataset.cellColumn) };
  };
  // `by` says how the cell was come to, for how far the table scrolls across to it; null scrolls nothing.
  const choose = (index: number, column = col, by: CameBy | null = 'keys') => {
    press.clear();
    onNew.current = index === newRow;
    groups.clear();
    setChosen(index);
    setCol(column);
    if (by) across(column, by);
    onChoose?.(absolute(index));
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
    setTurning({ at: tickAt(source.read(row, row + 1)[0], row, field), to: next });
    const answer = await ask(() => source.change!(row, field.id, next));
    setTurning(null);
    setBusy(false);
    setSaid(answer.ok ? '' : answer.why!);
    return true;
  };

  /** Opens a row of data where the app opens rows; the New row and a row still coming are not. */
  const openRow = (row: number): boolean => {
    if (!onOpen || row >= count || source.bandAt?.(row) != null || source.loading?.(row) || source.failed?.(row)) return false;
    const read = source.read(row, row + 1)[0];
    if (!read) return false;
    onOpen(read, absolute(row));
    return true;
  };

  /** Begins editing a cell (the New row at its first column that may be changed), with what was typed, if anything. */
  const begin = (row: number, column: number, typed?: string, by: CameBy = 'write'): boolean => {
    let at = column;
    if (row === newRow && !mayEdit(row, at)) at = firstEditable(fields, adds) ?? -1;
    if (at < 0 || !mayEdit(row, at) || busy) return false;
    const field = fields[at]!;
    if (field.kind === 'checkbox') {
      if (typed !== undefined) return false;
      across(at, by);
      void toggle(row, at);
      return true;
    }
    const value = valueAt(row, at);
    const text = typed === undefined ? initialText(field, value) : typedStart(field, typed, value);
    if (text === null) return false;
    choose(row, at, by);
    setSaid('');
    setEditing({ row, col: at, text, fresh: typed !== undefined });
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

  /** Saves the cell being edited, and goes `how`; `here` keeps to the cell, `stay` is the caret leaving for somewhere else. */
  const save = async (how: 'down' | 'right' | 'left' | 'here' | 'stay') => {
    const was = edit.current;
    if (!was || busy) return;
    const field = fields[was.col]!;
    const previous = valueAt(was.row, was.col);
    const read = readCell(field, was.text, was.fresh ? undefined : previous);
    if (!read.ok) {
      setSaid(read.why);
      if (how === 'stay') {
        setEditing(null);
        if (was.row !== newRow) setSaid(`${read.why} The cell was left as it was.`);
      }
      return;
    }
    // `take` is asked before the editor goes: gone on to another box, the keyboard stays there (moonglass-388).
    const moveOn = (row: number, take = true) => {
      setEditing(null);
      setSaid('');
      if (how === 'stay') return;
      if (how === 'here') return void (take && focusTable());
      const to = afterSave({ row, col: was.col }, how, total, fields.length);
      // Gone on to another box meanwhile, the table is not scrolled either.
      if (groups.move(to, row, how === 'left' ? 'table.prev' : 'table.next')) choose(to.row, to.col, take ? 'keys' : null);
      if (take) focusTable();
    };
    if (was.row === newRow) {
      const next = drafted(draft, field, read.value);
      setDraft(next);
      // Across the New row a cell at a time, its cells kept until it is added.
      if (how === 'right' || how === 'left') {
        const to = nextEditable(fields, was.col, how === 'right' ? 1 : -1, adds);
        if (to !== null) {
          setCol(to);
          across(to);
          setEditing({ row: newRow, col: to, text: initialText(fields[to]!, next[fields[to]!.id]) });
          return;
        }
        if (how === 'left') return;
      }
      if (how === 'stay') return setEditing(null);
      edit.current = null;
      setBusy(true);
      return cellKeys.hold(ask(() => source.add!(next)), (answer) => {
        setBusy(false);
        if (!answer.ok) {
          edit.current = was;
          return setSaid(answer.why!);
        }
        const take = cellKeys.mayTake();
        setDraft(null);
        setEditing(null);
        setSaid('');
        if (turns.revealNeeded) turns.revealAdded(next);
        // A foot's New row goes once it is added, the row added chosen; else the New row stays chosen for the next.
        if (foot) {
          setFootAdding(false);
          onNew.current = false;
          choose(count, firstEditable(fields, true) ?? 0, take ? 'keys' : null);
        } else {
          onNew.current = true;
          setCol(firstEditable(fields, adds) ?? 0);
          if (take) across(firstEditable(fields, adds) ?? 0);
        }
        if (take) focusTable();
      });
    }
    if (sameCell(previous, read.value)) return moveOn(was.row);
    // Held while the app answers, so the caret leaving asks nothing twice.
    edit.current = null;
    setBusy(true);
    await cellKeys.hold(ask(() => source.change!(was.row, field.id, read.value)), (answer) => {
      setBusy(false);
      if (answer.ok) return moveOn(was.row, cellKeys.mayTake());
      edit.current = how === 'stay' ? null : was;
      if (how === 'stay') setEditing(null);
      setSaid(how === 'stay' ? `${answer.why} The cell was left as it was.` : answer.why!);
    });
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
    const { chosen, col } = keyboardCell();
    if (command.startsWith('table.turn-')) return turns.step(chosen ?? 0, command === 'table.turn-next' ? 1 : -1);
    const at: CellAt = { row: chosen ?? -1, col };
    if (command.startsWith('table.pick')) {
      if (!onPick) return false;
      if (command === 'table.pick-none') {
        if (!picked.rows.size) return false;
        onPick(NOTHING_PICKED);
        return true;
      }
      if (command === 'table.pick-all') return count > 0 && (onPick(pickAll(all, pickable)), true);
      if (chosen === null || chosen >= count) return false;
      if (command === 'table.pick') return (onPick(pickClick(picked, absolute(chosen), 'toggle', pickable)), true);
      const to = moveCell(at, command === 'table.pick-up' ? 'table.up' : 'table.down', count, fields.length);
      if (!to || !groups.move(to, chosen, command === 'table.pick-up' ? 'table.up' : 'table.down')) return false;
      const next = pickStretch(picked, absolute(chosen), absolute(to.row), stretchable);
      onPick(groups.keepHidden(next, picked));
      choose(to.row, to.col);
      return true;
    }
    if (command === 'table.edit') return chosen !== null && (begin(chosen, col) || openRow(chosen));
    if (command === 'table.toggle') {
      if (chosen === null || fields[col]?.kind !== 'checkbox' || !mayEdit(chosen, col)) return false;
      across(col, 'write');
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
    if (turns.groups && chosen !== null && (command.startsWith('table.page-') || command === 'table.last')) {
      const section = turns.section(chosen);
      if (section && section.last > 1) to.row = Math.max(section.first, Math.min(section.first + section.to - section.from - 1, to.row));
    }
    if (!groups.move(to, chosen, command, page)) return true;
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
    const { chosen, col } = keyboardCell();
    // Typing on a cell that may be changed begins editing it with what was typed.
    if (chosen !== null && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey && begin(chosen, col, event.key)) event.preventDefault();
  };
  const cellKeys = useCellKeys({ box, edit, bindings, act, write: (text) => setEditing({ ...edit.current!, text }), begin: (letter) => { const { chosen, col } = keyboardCell(); if (chosen !== null) begin(chosen, col, letter); } });
  const at = turns.printing ? {first: 0, last: count, height: space.height} : windowIn(space, scrollTop, height, ROW, total);
  const striped = stripesOf(source);
  const drawn: { index: number; row: Row | null }[] = source.read(at.first, Math.min(at.last, count)).map((row, offset) => ({ index: at.first + offset, row }));
  groups.pin(drawn);
  if (adds && newRow >= at.first && newRow < at.last) drawn.push({ index: newRow, row: null });
  // The row being edited is drawn wherever it is scrolled to, so its editor is not lost.
  if (editing && !drawn.some((one) => one.index === editing.row)) drawn.push({ index: editing.row, row: editing.row === newRow ? null : (source.read(editing.row, editing.row + 1)[0] ?? null) });

  // A column's width kept, or put back to the usual with null: by whoever draws the table where they ask, else here.
  const keepWidth = (field: string, width: number | null) => {
    const { [field]: _was, ...rest } = made;
    const next = width === null ? rest : { ...rest, [field]: width };
    if (props.onColumnWidth) props.onColumnWidth(field, width);
    else setOwn(next);
    onWidths?.(columnWidths(fields, next, props.widths ?? base.widths));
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
    const stays = held;
    const pull = hold({
      size: widths[index]!,
      at: event.clientX,
      towards: 1,
      fit: (want) => Math.max(48, want),
      draw: (size) => {
        now = widened(widths, index, size - widths[index]!);
        el.style.setProperty('--mg-cols', columnsOf(now, laid));
        el.style.setProperty('--mg-cols-width', widthOf(now, laid));
        for (const [name, left] of Object.entries(heldStyle(now, stays, laid.number))) el.style.setProperty(name, left);
      },
    });
    const move = (moved: PointerEvent) => pull.move(moved.clientX);
    const up = () => {
      edge.removeEventListener('pointermove', move);
      edge.removeEventListener('pointerup', up);
      pull.letGo();
      // A press that pulled nothing makes no width.
      if (now[index] !== widths[index]) keepWidth(fields[index]!.id, now[index]!);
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
    addRow();
  };
  // Asked for a new row, by the foot or by the app (moonglass-225): begun once what stands over it is known and nothing is
  // being saved, so one asked for while the rows still come opens under them.
  const { wanted, setWanted, mayWrite } = useWantedRow(cellKeys.mayTake);
  const addRow = (): boolean => {
    if (!source.add || shows.shows === 'failed' || firstEditable(fields) === null) return false;
    const now = edit.current;
    if (now && now.row === newRow) return (box.current?.querySelector<HTMLElement>('.mg-cell-input')?.focus(), true);
    if (now) void save('stay');
    setWanted(true);
    return true;
  };
  const adder = useRef(addRow);
  adder.current = addRow;
  useEffect(() => props.editing?.attachRows(() => adder.current()), [props.editing]);
  useEffect(() => {
    if (!wanted || busy) return;
    // It could not be read, or the row asked for is the one being written: nothing is left to open later.
    if (shows.shows === 'failed' || editing?.row === newRow) return setWanted(false);
    if (editing || !known) return;
    if (!adds) return setFootAdding(true);
    setWanted(false);
    // A cell just left that was refused still says why.
    const why = said;
    // Gone on to another box since it was asked for: the row is chosen and not written in.
    const take = mayWrite();
    const first = take ? firstWritten(fields) : null;
    if (first === null) (choose(newRow, firstEditable(fields) ?? 0), take && focusTable());
    else begin(newRow, first);
    if (why) setSaid(why);
    // Scrolled away from, though it was chosen already.
    const to = scrollIn(space, newRow, box.current!.scrollTop, height);
    if (to !== null) box.current!.scrollTop = to;
    if (first !== null) across(first);
  }, [wanted, busy, editing, known, adds, shows.shows]);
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
  // Each line under a row measured as drawn, with the room round it; the first, the guess for those not drawn yet.
  useLayoutEffect(() => {
    const lines = box.current?.querySelectorAll<HTMLElement>('.mg-row-under[data-under]');
    if (!lines?.length) return;
    let next: Map<string, number> | null = null;
    for (const line of lines) {
      const tall = line.getBoundingClientRect().height;
      const id = line.dataset.under!;
      if (Math.abs(tall - (linesTall.get(id) ?? -1)) > 0.25) (next ??= new Map(linesTall)).set(id, tall);
    }
    if (next) setLinesTall(next);
    const first = lines[0]!.getBoundingClientRect().height;
    if (Math.abs(first - (underTall ?? 0)) > 0.25) setUnderTall(first);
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

  const grid = (
    <div
      class={`mg-table${edits ? ' mg-table-edits' : ''}`}
      data-look={props.look && props.look !== 'sheet' ? props.look : undefined}
      data-heads={heads === 'words' ? 'words' : undefined}
      data-lead={lead === 'plain' ? undefined : lead}
      data-lined={lined || undefined}
      data-ruled={ruled || undefined}
      data-figures={figures === 'words' ? 'words' : undefined}
      data-numbers={numbers ? undefined : 'none'}
      data-picks={boxed ? every : undefined}
      data-foot={foot ? '' : undefined}
      data-totals={totals && !asCards ? '' : undefined}
      data-two={sub ? '' : undefined}
      data-turns={compactGroups ? "compact" : turningPages ? "wide" : undefined}
      data-cards={asCards ? '' : undefined}
      data-pinned={laid.pinned ? '' : undefined}
      data-adds={laid.add ? '' : undefined}
      ref={box} data-own-place={follow && following.current ? '' : undefined /* at its end, a dock puts no place back */}
      tabIndex={0}
      role="grid"
      aria-label={label}
      aria-multiselectable={picking || undefined}
      aria-rowcount={known ? all + (adds ? 1 : 0) + 1 : -1}
      aria-colcount={fields.length + (numbers || boxed ? 1 : 0)}
      aria-activedescendant={chosen === null || editing ? undefined : cellId(chosen, col)}
      aria-busy={busy || shows.shows === 'reading' || undefined}
      style={{ '--mg-turn-room': turningPages || groups.enabled || props.bandsAs ? `${boxWidth}px` : undefined, ...heldStyle(widths, held, laid.number), '--mg-cols': columnsOf(widths, laid), '--mg-cols-width': asCards ? '100%' : widthOf(widths, laid), '--mg-row': `${ROW}px`, '--mg-row-lead': `${underLead ?? ROW}px`, '--mg-head-row': `${HEAD}px`, '--mg-band-row': `${bandRow}px`, '--mg-tools-width': `${toolsWidth(laid)}px`, '--mg-menu-width': laid.menu ? `${MENU}px` : '0px' }}
      onBlur={press.clear}
      onKeyDown={onKeyDown}
      {...cellKeys.on}
      onFocus={() => {
        // Reached by the keys, its first row in sight is where they are.
        if (chosen === null && asked === undefined && !follow && box.current?.matches(':focus-visible')) setChosen(groups.entry(firstWhole(space, box.current.scrollTop, count)));
        keys.current?.activate((command) => (box.current?.contains(document.activeElement) && !document.activeElement?.closest('.mg-list-stands, .mg-band-fold') ? acting.current(command) : false));
      }}
    >
      <div class="mg-table-head" role="row" aria-rowindex={1}>
        {numbers && (
          <div class="mg-cell mg-frozen" role="columnheader">
            #
          </div>
        )}
        {boxed && (
          <div class="mg-cell mg-frozen mg-picks" role="columnheader" onClick={() => onPick?.(every === 'all' ? NOTHING_PICKED : pickAll(all, pickable))} {...tooltip(every === 'all' ? 'Let every row go' : 'Choose every row', every === 'all' ? 'Esc' : 'Ctrl+A')}>
            <span class="mg-pick mg-pick-box" role="checkbox" aria-checked={every === 'some' ? 'mixed' : every === 'all'} aria-label="Every row" data-on={every === 'all' ? 'true' : every === 'some' ? 'some' : 'false'} />
          </div>
        )}
        {fields.map((field, index) => (
          <div key={field.id} class={`mg-cell${numeric(field.kind)}${heldClass(index, held)}`} style={heldAt(index, held, true)} role="columnheader" tabIndex={headMenu ? -1 : undefined} data-menu={headMenu} data-menu-context={headMenu ? field.id : undefined} aria-haspopup={headMenu && headPress ? 'menu' : undefined} onClick={headMenu && headPress ? (event) => !(event.target as Element).closest('.mg-col-edge') && openMenuOf(event.currentTarget) : undefined}>
            {heads === 'words' && <span class="mg-head-icon">{headIcon?.(field) ?? <Glyph name={KIND_GLYPH[field.kind ?? 'text'] ?? 'kind-text'} />}</span>}
            {heads === 'words' ? <span class="mg-head-name">{field.name}</span> : wordsOf(field.name)}
            <span class="mg-col-edge" role="separator" aria-orientation="vertical" aria-label={`Widen ${field.name}`} onPointerDown={(event) => widen(index, event)} onDblClick={() => made[field.id] !== undefined && keepWidth(field.id, null)} />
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
                key={groups.key(index)}
                class={`mg-row mg-band${parts ? ' mg-band-apart' : ''}${lines ? ' mg-band-roomed' : ''}`}
                role="row"
                aria-rowindex={absolute(index) + 2}
                style={{ transform: `translateY(${space.top(index)}px)`, height: lines || asCards || compactGroups ? `${space.tall(index)}px` : undefined }}
              >
                <div class="mg-cell mg-band-cell" role="rowheader">
                  {groups.button(index) ?? (parts ? (
                    <>
                      <span class="mg-band-name">{parts.band}</span>
                      <span class="mg-band-count">{bandCount ? bandCount(parts.count) : parts.count}</span>
                    </>
                  ) : (
                    wordsOf(band)
                  ))}
                  {turns.band(index)}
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
              <div key={index} class={`mg-row ${failed ? 'mg-row-failed' : 'mg-row-loading'}`} role="row" aria-rowindex={absolute(index) + 2} aria-busy={loading || undefined} style={{ transform: `translateY(${space.top(index)}px)` }}>
                {numbers && (
                  <div class="mg-cell mg-frozen mg-number" role="rowheader">
                    {source.numberAt?.(index) ?? index + 1}
                  </div>
                )}
                {boxed && <div class="mg-cell mg-frozen mg-picks" role="presentation" />}
                <div class="mg-cell mg-row-said" role="gridcell">
                  {failed && turns.enabled && props.source.retryRows && <button class="mg-button" type="button" onClick={props.source.retryRows}>{turns.names.retry}</button>}
                  {failed ?? <span class="mg-row-loading-bar" aria-label="Loading" />}
                </div>
              </div>
            );
          }
          const isPicked = picking && picked.rows.has(absolute(index));
          const isOpen = openKey !== null && !isNew && String(keyAt(rowKey, row, absolute(index))) === openKey;
          // A click with Shift picks the range, with Ctrl or Cmd toggles the row; a plain click lets the rows go.
          const pickBy = (event: MouseEvent): boolean => {
            if (!onPick || isNew) return false;
            if (event.shiftKey || event.ctrlKey || event.metaKey) {
              onPick(pickClick(picked, absolute(index), event.shiftKey ? 'range' : 'toggle', stretchable));
              return true;
            }
            if (picked.rows.size) onPick(NOTHING_PICKED);
            return false;
          };
          return (
            <div
              key={isNew ? 'new' : keyAt(rowKey, row, absolute(index))}
              id={`row-${label}-${index}`}
              class={`mg-row${isNew ? ' mg-row-new' : ''}${isPicked ? ' mg-row-picked' : ''}${underRows.has(index) ? ' mg-row-roomed' : ''}`}
              role="row"
              aria-rowindex={absolute(index) + 2}
              aria-selected={picking ? isPicked : index === chosen}
              aria-current={isOpen || undefined}
              data-stripe={!isNew && !asCards && editing?.row !== index && striped(index) ? '' : undefined}
              data-open={isOpen ? '' : undefined}
              data-menu={!isNew && row ? rowMenu : undefined}
              data-menu-context={!isNew && row && rowMenu ? (rowMenuContext?.(row, absolute(index)) ?? String(absolute(index))) : undefined}
              data-colour={isNew ? undefined : (source.colourAt?.(index) ?? undefined)}
              style={{ transform: `translateY(${space.top(index)}px)`, height: underRows.has(index) ? `${space.tall(index)}px` : undefined }}
              onMouseDown={(event) => {
                // Shift picks the range of rows: it does not mark the words between as well, as the browser would.
                if (!event.shiftKey || !onPick || isNew || (event.target as Element).closest('input, textarea')) return;
                event.preventDefault();
                focusTable();
              }}
            >
              {numbers && (
                <div
                  class={`mg-cell mg-frozen mg-number${picking && !isNew ? ' mg-pickable' : ''}`}
                  role="rowheader"
                  onClick={(event) => {
                    if (isNew) return void begin(index, col, undefined, 'press');
                    // The number is the row's box to tick: a click toggles it, with Shift picks the range.
                    if (onPick) onPick(pickClick(picked, absolute(index), event.shiftKey ? 'range' : 'toggle', stretchable));
                    choose(index, col, null);
                  }}
                >
                  {picking && !isNew && <span class="mg-pick" data-on={isPicked ? 'true' : 'false'} aria-hidden="true" />}
                  <span class="mg-number-said">{isNew ? '+' : (source.numberAt?.(index) ?? index + 1)}</span>
                </div>
              )}
              {boxed && (
                <div
                  class="mg-cell mg-frozen mg-picks"
                  role={isNew ? 'presentation' : 'gridcell'}
                  onClick={(event) => {
                    if (isNew || !onPick) return;
                    onPick(pickClick(picked, absolute(index), event.shiftKey ? 'range' : 'toggle', stretchable));
                    choose(index, col, null);
                  }}
                >
                  {!isNew && <span class="mg-pick mg-pick-box" role="checkbox" aria-checked={isPicked} aria-label={`Choose ${(fields[0] && shownCell(fields[0], row?.[fields[0].id])) || `row ${index + 1}`}`} data-on={isPicked ? 'true' : 'false'} />}
                </div>
              )}
              {fields.map((field, column) => {
                const here = index === chosen && column === col;
                const value = isNew ? draft?.[field.id] : row?.[field.id];
                const open = editing && editing.row === index && editing.col === column;
                const may = mayEdit(index, column);
                const classes = `mg-cell${numeric(field.kind)}${column === 0 && lead !== 'plain' ? ' mg-cell-lead' : ''}${here ? ' mg-at' : ''}${open ? ' mg-cell-edit' : ''}${may ? ' mg-may' : ''}${heldClass(column, held)}`;
                const own = !isNew && row && drawCell ? drawCell(field, value, row, absolute(index)) : undefined;
                const under = column === 0 && !isNew && row && sub ? sub(row, absolute(index)) : null;
                const drawn = under !== null && under !== undefined ? (
                  <span class="mg-cell-two">
                    <span class="mg-cell-title">{own !== undefined ? own : shownCell(field, value)}</span>
                    <span class="mg-cell-sub" data-tone={(row && subTone?.(row, absolute(index))) || undefined}>
                      {under}
                    </span>
                  </span>
                ) : typeof own === 'string' || typeof own === 'number' ? (
                  wordsOf(String(own))
                ) : (
                  own
                );
                if (open) {
                  return (
                    <div key={field.id} id={cellId(index, column)} class={classes} style={heldAt(column, held)} role="gridcell" data-label={asCards ? field.name : undefined}>
                      <CellEdit field={field} text={editing.text} busy={busy} onText={(text) => setEditing({ ...editing, text })} onKey={cellKeys.onEditKey} onLeave={() => void save('stay')} tags={tags} onPressed={() => !isNew && void save('here')} />
                    </div>
                  );
                }
                const empty = isNew && !draft && column === (firstEditable(fields, adds) ?? 0);
                return (
                  <div
                    key={field.id}
                    id={cellId(index, column)}
                    class={classes}
                    style={heldAt(column, held)}
                    role="gridcell"
                    data-colour={isNew ? undefined : (source.cellColourAt?.(index, field.id) ?? undefined)}
                    data-label={asCards ? field.name : undefined}
                    data-cell-row={index} data-cell-column={column}
                    onPointerDown={press.down}
                    aria-selected={here}
                    aria-readonly={edits && !may ? true : undefined}
                    onClick={(event) => {
                      if (isNew) return void begin(index, column, undefined, 'press');
                      pickBy(event);
                      choose(index, column, 'press');
                      if (field.kind === 'checkbox' && (event.target as Element).closest(TICKS)) void toggle(index, column);
                    }}
                    onDblClick={(event) => !isNew && !(event.target as Element).closest(TICKS) && (begin(index, column, undefined, 'press') || openRow(index))}
                  >
                    {empty ? (
                      <span class="mg-new-says">{source.adding ?? 'New'}</span>
                    ) : drawn !== undefined ? (
                      drawn
                    ) : field.kind === 'checkbox' ? (
                      <TickCell field={field} value={turning?.at === tickAt(row, index, field) ? turning.to : value} may={may} />
                    ) : field.kind === 'time' ? (
                      <When field={field} value={value} />
                    ) : field.kind === 'link' ? (
                      <LinkedRows field={field} value={value} />
                    ) : tags && field.kind === 'choice' && value ? (
                      <ChoiceTag option={String(value)} tone={field.tones?.[String(value)]} />
                    ) : (
                      wordsOf(shownCell(field, value))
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
              {after(String(absolute(index)))}
              {laid.tools > 0 && (
                <div class="mg-cell mg-cell-tools" role="gridcell" data-menu-too={laid.menu || undefined}>
                  {!isNew &&
                    row &&
                    rowTools.map((tool) =>
                      tool.hidden?.(row, absolute(index)) ? (
                        <span key={tool.id} class="mg-row-tool-room" aria-hidden="true" />
                      ) : (
                        <IconButton key={tool.id} label={typeof tool.label === 'string' ? tool.label : tool.label(row, absolute(index))} icon={tool.icon} onPress={() => tool.run(row, absolute(index))} />
                      ),
                    )}
                </div>
              )}
              {laid.menu && (
                <div class="mg-cell mg-cell-menu" role="gridcell">
                  {!isNew && row && <IconButton label={`More for row ${source.numberAt?.(index) ?? index + 1}`} icon="more" menu={rowMenu} menuContext={rowMenuContext ? rowMenuContext(row, absolute(index)) : String(absolute(index))} />}
                </div>
              )}
              {(underRows.get(index) ?? []).map((line, at) => (
                // A press here is the app's: the row is not chosen or opened by it.
                <div key={`under-${at}`} class="mg-row-under" data-under={`${index}:${at}`} role="gridcell" onClick={(event) => event.stopPropagation()} onDblClick={(event) => event.stopPropagation()}>
                  {line}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <ListStanding label={label} shows={shows} tall={ROW} count={linesToFill(height, ROW)} shape={asCards ? 'cards' : 'lines'} again={source.again && (() => source.again!())} />
      {shows.shows === 'empty' && props.empty && <div class="mg-list-empty">{props.empty}</div>}
      {totals && !asCards && <TableTotals all={turningPages || turns.sections.some(s => s.shut) ? turns.names.all : undefined} held={held} fields={fields} numbers={numbers || boxed} after={[...(laid.fill ? [''] : []), ...(laid.add ? ['mg-total-add'] : []), ...(laid.tools > 0 ? ['mg-total-tools'] : []), ...(laid.menu ? ['mg-total-menu'] : [])]} of={known ? totals : () => null} />}
      {foot && <TableFoot foot={known ? foot : { ...foot, count: undefined }} adding={source.add ? (source.adding ?? 'New') : null} onAdd={footAdd} />}
      {said && <div class="mg-table-said" role="alert">{said}</div>}
    </div>
  );
  return turns.framed ? <div class="mg-paged">{grid}{turns.controls}</div> : grid;
}
