// A stat tile: a figure with its label and unit, a sentence saying what it means, a sparkline of its recent values,
// and a tone (good, warn, bad) where the figure has a target. On the raised ground (the usual) or, with `ground="panel"`,
// on the panel's own ground with a line round it (gap 80); its figure's size is the token `stat-figure-size`.

import { Sparkline } from './charts.tsx';

export function StatTile({ label, value, unit, sentence, values, tone, ground = 'raised' }: { label: string; value: string | number; unit?: string; sentence?: string; values?: readonly number[]; tone?: 'good' | 'warn' | 'bad'; ground?: 'raised' | 'panel' }) {
  return (
    <figure class={`mg-stat${ground === 'panel' ? ' is-panel' : ''}`} data-tone={tone}>
      <figcaption class="mg-stat-label">{label}</figcaption>
      <div class="mg-stat-figure">
        <b>{value}</b>
        {unit && <small>{unit}</small>}
      </div>
      {values && values.length > 1 && <Sparkline values={values} width={120} height={22} label={label} />}
      {sentence && <p class="mg-stat-sentence">{sentence}</p>}
    </figure>
  );
}
