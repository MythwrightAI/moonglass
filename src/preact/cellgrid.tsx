// A grid of cells in colours (moonglass-165): how busy each hour of each day was, a year of days, a memory's blocks, each
// cell as strong in colour as its value is, or in the colour of its kind. One canvas, drawn as what it shows or the look
// changes and at no other time, so ten thousand cells are as cheap as ten. What a cell says stands by it as it is pointed at
// or walked to by the arrows, and is read out.
//
//   <CellGrid label="Cars by day and hour" rows={['Mon', 'Tue']} columns={hours} cell={(row, column) => ({ value: cars[row][column], says: `${cars[row][column]} cars` })} />

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Cell, CellPlace } from '../core/cellgrid.ts';
import { cellAt, cellRange, cellStep, cellStrength, labelsClear, layCells, rowsClear } from '../core/cellgrid.ts';

export interface CellGridProps {
  /** What it is a grid of, for those who cannot see it. */
  label: string;
  /** A name for each row, an empty one where none is to be written; or how many there are, with no names. */
  rows: readonly string[] | number;
  columns: readonly string[] | number;
  /** What a cell is: its value, or its kind's colour, and what it says. Asked for each as the grid is drawn. */
  cell: (row: number, column: number) => Cell | null;
  /** The look's colour the values are drawn in, 1 to 8. */
  tone?: number;
  /** The least and the most a colour stands for; what there is among the cells, where none is said. */
  range?: { least: number; most: number };
  /** A line under it saying what the faintest and the fullest are, in the app's words: `(value) => `${value} cars``. */
  scale?: (value: number) => string;
  /** The least and the most a cell's side may be, in pixels, the gap with it. */
  size?: readonly [number, number];
  chosen?: CellPlace | null;
  /** Told the cell pressed, or chosen by Enter or Space. */
  onChoose?: (place: CellPlace) => void;
}

const namesOf = (given: readonly string[] | number): readonly string[] => (typeof given === 'number' ? Array.from({ length: given }, () => '') : given);
const SWATCHES = [0, 0.25, 0.5, 0.75, 1];

/**
 * A grid of coloured cells: values by day and hour, every day's activity, blocks by their kind.
 * @also heatmap, heat, activity each day coloured by how much happened, grid of cells in colours, memory blocks used and free, matrix of values
 * @not a map of places.
 */
export function CellGrid({ label, rows, columns, cell, tone = 1, range: given, scale, size = [5, 26], chosen = null, onChoose }: CellGridProps) {
  const [down, along] = [namesOf(rows), namesOf(columns)];
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<CellPlace | null>(null);
  const [keyed, setKeyed] = useState(false);

  useLayoutEffect(() => {
    const measure = () => setWidth(box.current!.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const laid = useMemo(() => layCells(down.length, along.length, width, size[0], size[1]), [down.length, along.length, width, size[0], size[1]]);
  const step = laid.size + laid.gap;
  const cells = down.map((_, row) => along.map((__, column) => cell(row, column)));
  const range = given ?? cellRange(cells.flat().map((one) => one?.value));

  const paint = () => {
    const at = canvas.current;
    if (!at || !width) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [wide, tall] = [Math.max(1, Math.round(laid.width * ratio)), Math.max(1, Math.round(laid.height * ratio))];
    if (at.width !== wide) at.width = wide;
    if (at.height !== tall) at.height = tall;
    const g = at.getContext('2d')!;
    const css = getComputedStyle(at);
    const inks = Array.from({ length: 8 }, (_, n) => css.getPropertyValue(`--mg-cat-${n + 1}`).trim());
    const empty = css.getPropertyValue('--mg-cellgrid-empty').trim();
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, laid.width, laid.height);
    cells.forEach((line, row) =>
      line.forEach((one, column) => {
        if (!one) return;
        const valued = one.value !== undefined && one.value !== null;
        const strong = valued ? (range ? cellStrength(one.value!, range) : 1) : one.value === null ? 0 : one.tone ? 1 : 0;
        const [x, y] = [column * step, row * step];
        // The empty cell's ground under each, so that a faint one is faint on every look.
        if (strong < 1) {
          g.globalAlpha = 1;
          g.fillStyle = empty;
          g.fillRect(x, y, laid.size, laid.size);
        }
        if (!strong) return;
        g.globalAlpha = strong;
        g.fillStyle = inks[((one.tone ?? tone) - 1) & 7]!;
        g.fillRect(x, y, laid.size, laid.size);
      }),
    );
    g.globalAlpha = 1;
  };
  const latest = useRef(paint);
  latest.current = paint;
  useLayoutEffect(paint);
  // The look may change under it, which draws nothing of the app's again.
  useEffect(() => {
    const looks = new MutationObserver(() => latest.current());
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-light', 'style'] });
    return () => looks.disconnect();
  }, []);

  const saidOf = ({ row, column }: CellPlace) => {
    const one = cells[row]?.[column];
    const where = [down[row], along[column]].filter(Boolean).join(', ');
    const what = one?.says ?? (one?.value === undefined || one.value === null ? '' : String(one.value));
    return where && what ? `${where}: ${what}` : where || what || `Row ${row + 1}, column ${column + 1}`;
  };
  const over = (event: PointerEvent | MouseEvent) => {
    const { left, top } = canvas.current!.getBoundingClientRect();
    return cellAt(event.clientX - left, event.clientY - top, down.length, along.length, laid);
  };
  const same = (a: CellPlace | null, b: CellPlace | null) => a?.row === b?.row && a?.column === b?.column;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.metaKey) return;
    if ((event.key === 'Enter' || event.key === ' ') && at && onChoose) {
      event.preventDefault();
      return onChoose(at);
    }
    const next = at ? cellStep(event.key, at, down.length, along.length, event.ctrlKey) : cellStep(event.key, { row: 0, column: 0 }, 1, 1);
    if (!next) return;
    event.preventDefault();
    setKeyed(true);
    setAt(next);
  };
  // Walked to by the keys, a cell out of sight is brought into it.
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => void (keyed && mark.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })), [at, keyed]);
  const placed = ({ row, column }: CellPlace) => ({ left: `${column * step}px`, top: `${row * step}px`, width: `${laid.size}px`, height: `${laid.size}px` });
  // Beside the cell and over the grid's own scroller, on the side that has the room.
  const tipAt = ({ row, column }: CellPlace) => {
    const held = box.current!;
    const x = held.offsetLeft - held.scrollLeft + column * step;
    const top = `${row * step + (along.some(Boolean) ? 18 : 0) + laid.size / 2}px`;
    const whole = held.offsetLeft + held.clientWidth;
    return x > whole / 2 ? { right: `${whole - x + 4}px`, top } : { left: `${x + laid.size + 4}px`, top };
  };
  const named = [down.some(Boolean), along.some(Boolean)] as const;
  const here = at && at.row < down.length && at.column < along.length ? at : null;
  return (
    <div class="mg-cellgrid" data-rows={named[0] || undefined}>
      {named[0] && (
        <div class="mg-cellgrid-rows" data-under={named[1] || undefined} aria-hidden="true" style={{ height: `${laid.height}px` }}>
          {/* As wide as the widest of them, the rest standing over it. */}
          <span class="mg-cellgrid-widest">{down.reduce((most, one) => (one.length > most.length ? one : most), '')}</span>
          {rowsClear(down, step).map((row) => (
            <span key={row} class="mg-cellgrid-name" style={{ top: `${row * step + laid.size / 2}px` }}>
              {down[row]}
            </span>
          ))}
        </div>
      )}
      <div class="mg-cellgrid-box" ref={box}>
        <div class="mg-cellgrid-whole" style={{ width: `${laid.width}px` }}>
          {named[1] && (
            <div class="mg-cellgrid-columns" aria-hidden="true">
              {labelsClear(along, step, 7).map((column) => (
                <span key={column} class="mg-cellgrid-name" style={{ left: `${column * step}px` }}>
                  {along[column]}
                </span>
              ))}
            </div>
          )}
          <div class="mg-cellgrid-cells" style={{ height: `${laid.height}px` }}>
            <canvas
              ref={canvas}
              role="img"
              tabIndex={0}
              aria-label={`${label}, ${down.length} by ${along.length}: the arrows go from cell to cell${onChoose ? ', Enter chooses one' : ''}`}
              data-chooses={onChoose ? '' : undefined}
              style={{ width: `${laid.width}px`, height: `${laid.height}px` }}
              onPointerMove={(event) => {
                const next = over(event);
                if (!same(next, at)) setAt(next);
                setKeyed(false);
              }}
              onPointerLeave={() => !keyed && setAt(null)}
              onBlur={() => setAt(null)}
              onClick={(event) => {
                const place = over(event);
                if (place) onChoose?.(place);
              }}
              onKeyDown={onKeyDown}
            />
            {chosen && <span class="mg-cellgrid-mark" data-chosen style={placed(chosen)} />}
            {here && <span class="mg-cellgrid-mark" ref={mark} style={placed(here)} />}
          </div>
        </div>
        {scale && range && (
          <p class="mg-cellgrid-scale" style={{ '--mg-cellgrid-tone': `var(--mg-cat-${((tone - 1) & 7) + 1})` }}>
            <span>{scale(Math.min(0, range.least))}</span>
            {SWATCHES.map((share) => (
              <i key={share} aria-hidden="true" style={{ '--mg-cellgrid-strong': `${share ? 15 + 85 * share : range.least < 0 ? 15 : 0}%` }} />
            ))}
            <span>{scale(range.most)}</span>
          </p>
        )}
      </div>
      {here && (
        <span class="mg-cellgrid-tip" aria-hidden="true" style={tipAt(here)}>
          {saidOf(here)}
        </span>
      )}
      <p class="mg-cellgrid-said" role="status">
        {keyed && here ? saidOf(here) : ''}
      </p>
    </div>
  );
}
