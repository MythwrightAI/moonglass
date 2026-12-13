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

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { CellAt } from '../core/cells.ts';
import { afterSave, ask, canEdit, drafted, editText, firstEditable, moveCell, nextEditable, readCell, sameCell, scrollAcross, shownCell, TABLE_BINDINGS, tableAction, tableKeys, typedStart } from '../core/cells.ts';
import { pressOf } from '../core/commands.ts';
import { hold } from '../core/held.ts';
import type { Picked } from '../core/picking.ts';
import { NOTHING_PICKED, pickAll, pickClick, pickStretch } from '../core/picking.ts';
import type { Cell, Row, TableSource } from '../core/windowed.ts';
import { followed, scrollFor, widened, windowOf } from '../core/windowed.ts';
import { CellEdit } from './celledit.tsx';
import { mac } from './palette.tsx';
import { useRowHeight } from './scale.ts';
import { useHeard } from './workbench.tsx';

/** A row's height at the usual size and density; the look's scales change it (`useRowHeight`, decision 0061). */
const ROW_BASE = 28;
const NUMBER = 64;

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
  /** The rows chosen (decision 0034), kept by the app: given with `onPick`, rows may be chosen. */
  picked?: Picked;
  /** Told the rows chosen as a click, Ctrl, Shift or the keys change them. */
  onPick?: (next: Picked) => void;
}

interface Editing {
  row: number;
  col: number;
  text: string;
}

const columnsOf = (widths: readonly number[]) => `${NUMBER}px ${widths.map((one) => `${one}px`).join(' ')}`;
const widthOf = (widths: readonly number[]) => NUMBER + widths.reduce((a, b) => a + b, 0);
const idOf = (label: string) => label.replace(/[^A-Za-z0-9_-]/g, '-');

export function TableView({ source, label, onChoose, chosen: asked, follow = false, onWidths, app, headMenu, picked = NOTHING_PICKED, onPick }: TableProps) {
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const ROW = useRowHeight(ROW_BASE);
  const [boxHeight, setBoxHeight] = useState(400 + ROW_BASE);
  const height = boxHeight - ROW;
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
  const adds = Boolean(source.add);
  const edits = fields.some((field) => canEdit(field, takes || adds));
  const total = count + (adds ? 1 : 0);
  const newRow = adds ? count : -1;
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
    const watch = new ResizeObserver(([entry]) => entry && setBoxHeight(entry.contentRect.height));
    watch.observe(el);
    let waiting: number | null = null;
    const onScroll = () => {
      if (waiting === null)
        waiting = requestAnimationFrame(() => {
          waiting = null;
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
    if (!follow) return;
    const el = box.current!;
    const to = followed(el.scrollTop, height, ROW, before, count);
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
    if (was.chosen === chosen && scrollFor(chosen, el.scrollTop, was.height, ROW) !== null) return;
    const to = scrollFor(chosen, el.scrollTop, height, ROW);
    if (to !== null) el.scrollTop = to;
  }, [chosen, height]);

  useEffect(() => {
    const el = box.current!;
    const to = scrollAcross(col, widths, NUMBER, el.scrollLeft, el.clientWidth);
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
    if (was.row === newRow) setDraft(null);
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
      onNew.current = true;
      setCol(firstEditable(fields, adds) ?? 0);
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
    if (command === 'table.edit') return chosen !== null && begin(chosen, col);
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

  const at = windowOf(scrollTop, height, ROW, total);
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
        el.style.setProperty('--mg-cols', columnsOf(now));
        el.style.setProperty('--mg-cols-width', `${widthOf(now)}px`);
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

  return (
    <div
      class={`mg-table${edits ? ' mg-table-edits' : ''}`}
      ref={box}
      tabIndex={0}
      role="grid"
      aria-label={label}
      aria-multiselectable={picking || undefined}
      aria-rowcount={total + 1}
      aria-colcount={fields.length + 1}
      aria-activedescendant={chosen === null || editing ? undefined : cellId(chosen, col)}
      aria-busy={busy || undefined}
      style={{ '--mg-cols': columnsOf(widths), '--mg-cols-width': `${widthOf(widths)}px`, '--mg-row': `${ROW}px` }}
      onKeyDown={onKeyDown}
      onFocus={() => keys.current?.activate((command) => acting.current(command))}
    >
      <div class="mg-table-head" role="row" aria-rowindex={1}>
        <div class="mg-cell mg-frozen" role="columnheader">
          #
        </div>
        {fields.map((field, index) => (
          <div key={field.id} class={`mg-cell${numeric(field.kind)}`} role="columnheader" tabIndex={headMenu ? -1 : undefined} data-menu={headMenu} data-menu-context={headMenu ? field.id : undefined}>
            {field.name}
            <span class="mg-col-edge" role="separator" aria-orientation="vertical" aria-label={`Widen ${field.name}`} onPointerDown={(event) => widen(index, event)} />
          </div>
        ))}
      </div>
      <div class="mg-table-rows" style={{ height: `${at.height}px` }}>
        {drawn.map(({ index, row }) => {
          const isNew = index === newRow;
          // A band's heading (a view grouped by a column): one cell across the row, its value and its count.
          const band = isNew ? null : (source.bandAt?.(index) ?? null);
          if (band !== null) {
            return (
              <div key={index} class="mg-row mg-band" role="row" aria-rowindex={index + 2} style={{ transform: `translateY(${index * ROW}px)` }}>
                <div class="mg-cell mg-band-cell" role="rowheader">
                  {band}
                </div>
              </div>
            );
          }
          // A row still being fetched, or one that could not be had: said across the row, nothing to edit or choose.
          const failed = isNew ? null : (source.failed?.(index) ?? null);
          const loading = !isNew && !failed && Boolean(source.loading?.(index));
          if (failed || loading) {
            return (
              <div key={index} class={`mg-row ${failed ? 'mg-row-failed' : 'mg-row-loading'}`} role="row" aria-rowindex={index + 2} aria-busy={loading || undefined} style={{ transform: `translateY(${index * ROW}px)` }}>
                <div class="mg-cell mg-frozen mg-number" role="rowheader">
                  {source.numberAt?.(index) ?? index + 1}
                </div>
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
              key={isNew ? 'new' : index}
              id={`row-${label}-${index}`}
              class={`mg-row${isNew ? ' mg-row-new' : ''}${isPicked ? ' mg-row-picked' : ''}`}
              role="row"
              aria-rowindex={index + 2}
              aria-selected={picking ? isPicked : index === chosen}
              data-colour={isNew ? undefined : (source.colourAt?.(index) ?? undefined)}
              style={{ transform: `translateY(${index * ROW}px)` }}
            >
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
              {fields.map((field, column) => {
                const here = index === chosen && column === col;
                const value = isNew ? draft?.[field.id] : row?.[field.id];
                const open = editing && editing.row === index && editing.col === column;
                const may = mayEdit(index, column);
                const classes = `mg-cell${numeric(field.kind)}${here ? ' mg-at' : ''}${open ? ' mg-cell-edit' : ''}${may ? ' mg-may' : ''}`;
                if (open) {
                  return (
                    <div key={field.id} id={cellId(index, column)} class={classes} role="gridcell">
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
                    aria-selected={here}
                    aria-readonly={edits && !may ? true : undefined}
                    onClick={(event) => {
                      if (isNew) return void begin(index, column);
                      pickBy(event);
                      choose(index, column);
                      if (field.kind === 'checkbox' && (event.target as Element).closest('.mg-check')) void toggle(index, column);
                    }}
                    onDblClick={() => !isNew && begin(index, column)}
                  >
                    {empty ? (
                      <span class="mg-new-says">{source.adding ?? 'New'}</span>
                    ) : field.kind === 'checkbox' ? (
                      <span class="mg-check" data-on={value ? 'true' : 'false'} role="img" aria-label={shownCell(field, value)} />
                    ) : (
                      shownCell(field, value)
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {said && (
        <div class="mg-table-said" role="alert">
          {said}
        </div>
      )}
    </div>
  );
}
