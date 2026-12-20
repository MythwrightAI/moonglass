// A stat tile: a figure with its label and unit, a sentence saying what it means, a sparkline of its recent values,
// and a tone (good, warn, bad) where the figure has a target. On the raised ground (the usual) or, with `ground="panel"`,
// on the panel's own ground with a line round it (gap 80); its figure's size is the token `stat-figure-size`.

import { useFigures, type FigureMotion } from './figuremotion.ts';
import { Sparkline } from './charts.tsx';

// As a project's tile (`look="tile"`, gap 116, Mythwright's project page): its label, the figure at 22 px with its unit,
// and its words cut to one line under it; a button where it opens something (`onOpen`). With `ground="panel"` (gap 157,
// Mythwright's Measurements) on the panel's ground with a line round it.
/**
 * One figure large with its name, what it means, a small line of its past and whether it is good: a dashboard's
 * tile.
 * @also KPI, metric, big number, dashboard tile, summary of the day, total, how it went, live value, temperature
 *   now, gauge reading
 * @not one tile; tiles arranged by the person are not here, and it warns of nothing by itself.
 */
export function StatTile({ label, value, unit, sentence, values, tone, ground = 'raised', look, onOpen, ...motion }: FigureMotion & { label: string; value: string | number; unit?: string; sentence?: string; values?: readonly number[]; tone?: 'good' | 'warn' | 'bad'; ground?: 'raised' | 'panel'; look?: 'tile'; onOpen?: () => void }) {
  const numeric = typeof value === 'number' && Number.isFinite(value);
  const tween = useFigures(motion, [numeric ? [value] : []]);
  const counting = numeric && tween.positions;
  const tile = look === 'tile';
  const inside = (
    <>
      {tile ? <span class="mg-stat-label">{label}</span> : <figcaption class="mg-stat-label">{label}</figcaption>}
      <div class="mg-stat-figure">
        {counting ? <b role="img" aria-label={String(value)}>{Number(tween.values[0]![0]!.toFixed(String(value).split('.')[1]?.length ?? 0))}</b> : <b>{value}</b>}
        {unit && (tile ? <small> {unit}</small> : <small>{unit}</small>)}
      </div>
      {values && values.length > 1 && <Sparkline {...motion} values={values} width={120} height={22} label={label} />}
      {/* A tile keeps its line for words, said or not, so tiles in a row stand as tall. */}
      {(sentence || tile) && <p class="mg-stat-sentence">{sentence || '\u00a0'}</p>}
    </>
  );
  if (tile && onOpen)
    return (
      <button type="button" class="mg-stat" data-look="tile" data-ground={ground} data-tone={tone} onClick={onOpen}>
        {inside}
      </button>
    );
  if (tile)
    return (
      <div class="mg-stat" data-look="tile" data-ground={ground} data-tone={tone}>
        {inside}
      </div>
    );
  return (
    <figure class={`mg-stat${ground === 'panel' ? ' is-panel' : ''}`} data-tone={tone}>
      {inside}
    </figure>
  );
}
