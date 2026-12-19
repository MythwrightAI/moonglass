// The spreadsheet's sheet view: a toolbar, the formula bar (the cell's name and its text), the grid, drawn only in the
// rows and columns in sight however many there are, and the sheet tabs with the selection's sum. The grid has the
// keyboard a spreadsheet has (the arrows, Shift to select, Ctrl to the data's edge, typing to enter, F2 or Enter to
// edit, Tab, Delete), most of it through commands in the `sheet` context (index.tsx); typing a letter starts an edit.

import { focusLater } from '../../core/keyboard.ts';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../core/app.ts';
import type { CellAt } from '../../core/formula.ts';
import { cellName, cellOf, columnName } from '../../core/formula.ts';
import { isError, shown } from '../../core/workbook.ts';
import { useHeard } from '../../preact/index.ts';
import type { SheetModel } from './model.ts';
import { HEADER, ROW } from './model.ts';
import { tooltip } from '../../core/tooltip.ts';

/** Where each column starts, from the grid's left after the row numbers. */
function startsOf(model: SheetModel): number[] {
  const out = [0];
  for (let col = 0; col < model.cols; col += 1) out.push(out[col]! + model.width(col));
  return out;
}

/** The first index whose start is past `x`, less one: the column at `x`. */
function columnAt(starts: readonly number[], x: number): number {
  let lo = 0;
  let hi = starts.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid]! <= x) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function SheetView({ app, model }: { app: MoonGlass; model: SheetModel }) {
  useHeard((heard) => model.listen(heard));
  const scroller = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLInputElement>(null);
  const [port, setPort] = useState({ top: 0, left: 0, width: 800, height: 500 });
  const [naming, setNaming] = useState<number | null>(null);
  // What is being typed into the cell name box, kept while it has the keyboard: the box shows the selection's name
  // otherwise, and a render in between (a sheet's tab chosen, the selection told) must not put that back over what was
  // typed, or Enter would go to the old place.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const starts = startsOf(model);
  const totalWidth = starts[model.cols]!;

  useLayoutEffect(() => {
    const element = scroller.current!;
    let asked: number | null = null;
    const read = () => {
      asked = null;
      setPort({ top: element.scrollTop, left: element.scrollLeft, width: element.clientWidth, height: element.clientHeight });
    };
    // Read at once as it is laid out, so the first frame draws every row and column in sight.
    read();
    const scrolled = () => {
      if (asked === null) asked = requestAnimationFrame(read);
    };
    element.addEventListener('scroll', scrolled, { passive: true });
    const watch = new ResizeObserver(scrolled);
    watch.observe(element);
    return () => {
      element.removeEventListener('scroll', scrolled);
      watch.disconnect();
      if (asked !== null) cancelAnimationFrame(asked);
    };
  }, []);

  // The cursor kept in sight as it moves.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const x = starts[model.cursor.col]!;
    const w = model.width(model.cursor.col);
    const y = model.cursor.row * ROW;
    const viewW = element.clientWidth - HEADER;
    const viewH = element.clientHeight - ROW;
    if (x < element.scrollLeft) element.scrollLeft = x;
    else if (x + w > element.scrollLeft + viewW) element.scrollLeft = x + w - viewW;
    if (y < element.scrollTop) element.scrollTop = y;
    else if (y + ROW > element.scrollTop + viewH) element.scrollTop = y + ROW - viewH;
  }, [model.cursor.col, model.cursor.row, model.active]);

  useLayoutEffect(() => {
    if (model.editing?.where === 'cell') editor.current?.focus();
  }, [model.editing?.where, Boolean(model.editing)]);

  const firstRow = Math.max(0, Math.floor(port.top / ROW) - 2);
  const lastRow = Math.min(model.rows - 1, Math.ceil((port.top + port.height) / ROW) + 2);
  const firstCol = Math.max(0, columnAt(starts, port.left) - 1);
  const lastCol = Math.min(model.cols - 1, columnAt(starts, port.left + port.width) + 1);
  const { from, to } = model.range;
  const box = { x: starts[from.col]!, y: from.row * ROW, w: starts[to.col + 1]! - starts[from.col]!, h: (to.row - from.row + 1) * ROW };

  const cellUnder = (event: { clientX: number; clientY: number }): CellAt => {
    const rect = scroller.current!.getBoundingClientRect();
    const x = event.clientX - rect.left + scroller.current!.scrollLeft - HEADER;
    const y = event.clientY - rect.top + scroller.current!.scrollTop - ROW;
    return { col: columnAt(starts, Math.max(0, x)), row: Math.max(0, Math.min(model.rows - 1, Math.floor(y / ROW))) };
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || (event.target as Element).closest('.sg-editor, .sg-resize')) return;
    const at = cellUnder(event);
    // While a formula is typed, a click puts the cell's name into it, as spreadsheets do.
    if (model.editing && /^=.*[(,+\-*/^&=<>:]$|^=$/.test(model.editing.text)) {
      model.type(model.editing.text + cellName(at));
      event.preventDefault();
      focusLater(() => editor.current);
      return;
    }
    model.commitEdit();
    model.go(at, event.shiftKey);
    scroller.current!.focus({ preventScroll: true });
    const move = (next: PointerEvent) => {
      const over = cellUnder(next);
      if (over.col !== model.cursor.col || over.row !== model.cursor.row) {
        model.cursor = over;
        model.tell();
      }
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  };

  // Typing a character on the grid starts an edit with it.
  const typed = (event: KeyboardEvent) => {
    if (model.editing || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    event.preventDefault();
    model.begin('enter', 'cell', event.key);
  };

  const editKeys = (event: KeyboardEvent) => {
    const edit = model.editing;
    if (!edit) return;
    const moves: Record<string, [number, number]> = { Enter: [0, event.shiftKey ? -1 : 1], Tab: [event.shiftKey ? -1 : 1, 0] };
    const arrows: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    let handled = true;
    if (moves[event.key]) model.commitEdit(...moves[event.key]!);
    else if (event.key === 'Escape') model.cancelEdit();
    else if (arrows[event.key] && edit.mode === 'enter' && !edit.text.startsWith('=')) model.commitEdit(...arrows[event.key]!);
    else handled = false;
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
      scroller.current?.focus({ preventScroll: true });
    }
  };

  const resize = (col: number) => (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const start = event.clientX;
    const was = model.width(col);
    let now = was;
    const move = (next: PointerEvent) => {
      now = Math.max(36, Math.min(600, was + next.clientX - start));
      model.sheet.widths = { ...model.sheet.widths, [col]: now };
      model.tell();
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      model.sheet.widths = { ...model.sheet.widths, [col]: was };
      if (now !== was) model.change('Column width', {}, {}, { [col]: now });
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  };

  const cells = [];
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let col = firstCol; col <= lastCol; col += 1) {
      const at = { col, row };
      const text = model.sheet.cells[cellName(at)];
      const style = model.sheet.styles[cellName(at)];
      if (text === undefined && !style?.fill) continue;
      const value = text === undefined ? null : model.value(at);
      const align = style?.align ?? (typeof value === 'number' ? 'right' : isError(value) || typeof value === 'boolean' ? 'center' : 'left');
      cells.push(
        <div
          key={`${col}:${row}`}
          class={`sg-cell${isError(value) ? ' sg-error' : ''}`}
          style={{ transform: `translate(${starts[col]}px, ${row * ROW}px)`, width: `${model.width(col)}px`, textAlign: align, fontWeight: style?.bold ? 700 : undefined, fontStyle: style?.italic ? 'italic' : undefined, background: style?.fill }}
          {...(isError(value) ? tooltip(value.why) : {})}
        >
          {shown(value, style?.format, style?.decimals ?? 2)}
        </div>,
      );
    }
  }
  const summary = model.summary();
  const edit = model.editing;
  const cursorText = edit ? edit.text : model.text(model.cursor);
  return (
    <div class="sg">
      <div class="sg-tools" role="toolbar" aria-label="Format">
        {(
          [
            ['sheet.undo', '↶', 'Undo'],
            ['sheet.redo', '↷', 'Redo'],
            ['-', '', ''],
            ['sheet.format.currency', '$', 'Currency'],
            ['sheet.format.percent', '%', 'Percent'],
            ['sheet.decimals.less', '.0', 'Fewer decimals'],
            ['sheet.decimals.more', '.00', 'More decimals'],
            ['-', '', ''],
            ['sheet.bold', 'B', 'Bold'],
            ['sheet.italic', 'I', 'Italic'],
            ['sheet.align.left', '⇤', 'Align left'],
            ['sheet.align.center', '↔', 'Align centre'],
            ['sheet.align.right', '⇥', 'Align right'],
            ['-', '', ''],
            ['sheet.sum', 'Σ', 'AutoSum'],
          ] as const
        ).map(([command, mark, name], i) =>
          command === '-' ? (
            <span key={i} class="sg-sep" />
          ) : (
            <button key={command} type="button" class={`sg-tool sg-tool-${command.split('.').pop()}`} {...tooltip(name)} aria-label={name} onClick={() => app.run(command)}>
              {mark}
            </button>
          ),
        )}
      </div>
      <div class="sg-bar">
        <input
          spellcheck={false}
          class="sg-name"
          aria-label="Cell name"
          value={nameDraft ?? model.rangeName}
          onFocus={(event) => setNameDraft(event.currentTarget.value)}
          onInput={(event) => setNameDraft(event.currentTarget.value)}
          onBlur={() => setNameDraft(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setNameDraft(null);
              scroller.current?.focus();
              return;
            }
            if (event.key !== 'Enter') return;
            const [a, b] = event.currentTarget.value.split(':');
            const at = cellOf(a ?? '');
            if (at) {
              model.go(at);
              const end = cellOf(b ?? '');
              if (end) model.go(end, true);
              setNameDraft(null);
              scroller.current?.focus();
            }
          }}
        />
        <span class="sg-fx">fx</span>
        <input
          spellcheck={false}
          class="sg-formula"
          aria-label="Formula"
          value={cursorText}
          onFocus={() => !model.editing && model.begin('edit', 'bar')}
          onInput={(event) => model.type(event.currentTarget.value)}
          onKeyDown={editKeys}
          onBlur={() => model.editing?.where === 'bar' && model.commitEdit()}
        />
      </div>
      <div class="sg-scroll" ref={scroller} tabIndex={0} data-sheet-grid aria-label={`Sheet ${model.sheet.name}`} role="grid" onPointerDown={down} onKeyDown={typed} onDblClick={() => model.begin('edit', 'cell')}>
        <div class="sg-colhead" style={{ width: `${totalWidth + HEADER}px` }}>
          <div class="sg-corner" />
          {Array.from({ length: lastCol - firstCol + 1 }, (_, i) => firstCol + i).map((col) => (
            <div key={col} class={`sg-colname${col >= from.col && col <= to.col ? ' sg-in' : ''}`} style={{ transform: `translateX(${HEADER + starts[col]!}px)`, width: `${model.width(col)}px` }}>
              {columnName(col)}
              <span class="sg-resize" onPointerDown={resize(col)} />
            </div>
          ))}
        </div>
        <div class="sg-body" style={{ width: `${totalWidth + HEADER}px`, height: `${model.rows * ROW}px` }}>
          <div class="sg-rowhead" style={{ height: `${model.rows * ROW}px` }}>
            {Array.from({ length: lastRow - firstRow + 1 }, (_, i) => firstRow + i).map((row) => (
              <div key={row} class={`sg-rowname${row >= from.row && row <= to.row ? ' sg-in' : ''}`} style={{ transform: `translateY(${row * ROW}px)` }}>
                {row + 1}
              </div>
            ))}
          </div>
          <div class="sg-cells" style={{ left: `${HEADER}px` }}>
            {cells}
            <div class="sg-range" style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: `${box.w}px`, height: `${box.h}px` }} />
            <div class="sg-cursor" style={{ transform: `translate(${starts[model.cursor.col]}px, ${model.cursor.row * ROW}px)`, width: `${model.width(model.cursor.col)}px` }} />
            {edit?.where === 'cell' && (
              <input
                spellcheck={false}
                ref={editor}
                class="sg-editor"
                aria-label={`Editing ${cellName(model.cursor)}`}
                style={{ transform: `translate(${starts[model.cursor.col]}px, ${model.cursor.row * ROW}px)`, minWidth: `${model.width(model.cursor.col)}px` }}
                value={edit.text}
                onInput={(event) => model.type(event.currentTarget.value)}
                onKeyDown={editKeys}
                onBlur={(event) => {
                  if (!(event.relatedTarget as Element | null)?.closest?.('.sg-formula') && model.editing?.where === 'cell') model.commitEdit();
                }}
              />
            )}
          </div>
        </div>
      </div>
      <div class="sg-foot">
        <div class="sg-tabs" role="tablist" aria-label="Sheets">
          {model.sheets.map((one, i) =>
            naming === i ? (
              <input
                spellcheck={false}
                key={i}
                class="sg-tab-edit"
                value={one.name}
                aria-label="Sheet name"
                ref={(element) => element?.focus()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                  if (event.key === 'Escape') setNaming(null);
                  event.stopPropagation();
                }}
                onBlur={(event) => {
                  setNaming(null);
                  model.renameSheet(i, event.currentTarget.value);
                }}
              />
            ) : (
              <button key={i} type="button" role="tab" aria-selected={i === model.active} class="sg-tab" onClick={() => model.show(i)} onDblClick={() => setNaming(i)}>
                {one.name}
              </button>
            ),
          )}
          <button type="button" class="sg-add" aria-label="Add a sheet" {...tooltip('Add a sheet')} onClick={() => app.run('sheet.add')}>
            +
          </button>
        </div>
        <div class="sg-sum" aria-live="polite">
          {summary ? (
            <>
              <span>Sum {shown(summary.sum, 'number')}</span>
              <span>Average {shown(summary.average, 'number')}</span>
              <span>Count {summary.count}</span>
            </>
          ) : (
            <span>{cellName(model.cursor)}</span>
          )}
        </div>
      </div>
    </div>
  );
}
