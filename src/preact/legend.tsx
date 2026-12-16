// What each colour of a drawing means (moonglass-171), standing by itself beside any: a canvas of an app's own, a grid of
// cells, a timeline. Its marks are the look's eight colours by their number, or an app's own; given `onToggle`, each is a
// button that puts its part of the drawing away and back.
//
//   <Legend label="What a thread does" items={[{ name: 'Computes', tone: 1 }, { name: 'Waits', tone: 8, says: '41%' }]} />

import { toneOf } from '../core/tone.ts';

export interface LegendItem {
  name: string;
  /** One of the look's eight colours, 1 to 8 (`--mg-cat-1`); or a colour of the app's own, as CSS. */
  tone?: number;
  colour?: string;
  /** What is said after its name: how many, what share. */
  says?: string;
}

export interface LegendProps {
  /** What the colours are of, for those who cannot see the drawing. */
  label: string;
  items: readonly LegendItem[];
  /** The mark's shape: a square (the usual), a dot, or a line as a chart's series is. */
  mark?: 'square' | 'dot' | 'line';
  /** One under another, and not in a row that wraps. */
  stacked?: boolean;
  /** The names of those put away, and told as one is put away or back. */
  off?: ReadonlySet<string>;
  onToggle?: (name: string) => void;
}

/**
 * What each colour of a drawing means: a mark and a name for each, beside a canvas, a grid or a chart of the app's own.
 * @also key, colour key, legend of colours, what the colours mean, swatches with names
 * @not a chart's own: `Plot` draws its legend itself.
 */
export function Legend({ label, items, mark = 'square', stacked = false, off, onToggle }: LegendProps) {
  const face = ({ name, tone, colour, says }: LegendItem) => (
    <>
      <i class="mg-legend-mark" data-mark={mark} style={{ '--mg-legend': colour ?? `var(--mg-cat-${(((tone ?? toneOf(name)) + 7) % 8) + 1})` }} aria-hidden="true" />
      <span class="mg-legend-name">{name}</span>
      {says && <span class="mg-legend-says">{says}</span>}
    </>
  );
  return (
    <ul class="mg-legend" data-stacked={stacked ? '' : undefined} aria-label={label}>
      {items.map((one) => (
        <li key={one.name}>
          {onToggle ? (
            <button type="button" class="mg-legend-item" aria-pressed={!off?.has(one.name)} onClick={() => onToggle(one.name)}>
              {face(one)}
            </button>
          ) : (
            <span class="mg-legend-item">{face(one)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
