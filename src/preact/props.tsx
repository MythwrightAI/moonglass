// A property grid drawn: each row its model's value now, a change said through `set` (`core/props.ts`). A number is
// typed, stepped with the arrow keys (ten steps with Shift), or scrubbed by dragging its label, as an engine editor's
// are; a switch, a set of choices, a line of text, a value only read, a section's heading.

import { useState } from 'preact/hooks';
import type { PropertyGrid, PropRow } from '../core/props.ts';
import { rowsOf, scrubbed, shownNumber, stepped, typedNumber } from '../core/props.ts';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';

/**
 * The properties of the thing selected, as rows of names with a control each. `look="setting"` draws each row as a
 * settings section's line (0132): its label in the words' ink, its control at the line's end, a switch a settings
 * switch. `look="system"` (gap 215) puts the switch before its words, at 400 on a 24 px line, and says why where
 * one may not be turned. The default is an inspector's grid of a label beside its value.
 * @panel
 * @also fields of one record edited, details, form of a thing, customer, inspector, attributes, switch, number
 */
export function PropertyView({ grid, look }: { grid: PropertyGrid; look?: 'setting' | 'system' }) {
  useHeard((heard) => (grid.listen ? grid.listen(heard) : () => {}));
  const rows = rowsOf(grid);
  return (
    <div class="mg-props" role="group" aria-label={grid.title} data-look={look}>
      {rows.map((row, at) => (
        <Row key={`${row.kind}:${row.label}:${at}`} row={row} />
      ))}
    </div>
  );
}

function Row({ row }: { row: PropRow }) {
  switch (row.kind) {
    case 'section':
      return <h3 class="mg-props-section">{row.label}</h3>;
    case 'empty':
      return <p class="mg-props-empty">{row.label}</p>;
    case 'number':
      return <NumberRow row={row} />;
    case 'toggle':
      return (
        <div class="mg-prop" data-refused={row.refused ? '' : undefined} data-as={row.as} {...(row.hint ? tooltip(row.hint) : {})}>
          <span class="mg-prop-label">{row.label}</span>
          <span class="mg-prop-value">
            {row.as === 'check' ? (
              <input type="checkbox" class="mg-prop-check" checked={row.value} aria-label={row.label} disabled={Boolean(row.refused)} {...(row.refused ? { 'aria-description': row.refused } : {})} onChange={(event) => row.set(event.currentTarget.checked)} />
            ) : (
            <button class="mg-prop-switch" role="switch" aria-checked={row.value} aria-label={row.label} aria-disabled={row.refused ? true : undefined} {...(row.refused ? { 'aria-description': row.refused } : {})} onClick={() => !row.refused && row.set(!row.value)}>
              <span />
            </button>
            )}
          </span>
          {row.refused && <span class="mg-prop-refused">{row.refused}</span>}
        </div>
      );
    case 'choice':
      return (
        <div class="mg-prop" {...(row.hint ? tooltip(row.hint) : {})}>
          <span class="mg-prop-label">{row.label}</span>
          <span class="mg-prop-value">
            <select class="mg-prop-select" aria-label={row.label} value={row.value} onChange={(event) => row.set(event.currentTarget.value)}>
              {row.options.map((one) => (
                <option key={one} value={one}>
                  {one}
                </option>
              ))}
            </select>
          </span>
        </div>
      );
    case 'text':
      return <TextRow row={row} />;
    case 'read':
      return (
        <div class="mg-prop" {...(row.hint ? tooltip(row.hint) : {})}>
          <span class="mg-prop-label">{row.label}</span>
          <span class={`mg-prop-value mg-prop-read${row.tone ? ` mg-tone-${row.tone}` : ''}`}>{row.value}</span>
        </div>
      );
  }
}

function NumberRow({ row }: { row: Extract<PropRow, { kind: 'number' }> }) {
  const [typing, setTyping] = useState<string | null>(null);
  const { min, max, step, unit, percent, hint } = row.options;
  const done = (value: number) => row.options.released?.(value);
  const commit = (text: string) => {
    setTyping(null);
    const typed = typedNumber(text, percent);
    if (typed === null) return;
    row.set(typed);
    done(typed);
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const from = event.clientX;
    const start = row.value;
    let now = start;
    const move = (moved: PointerEvent) => {
      now = scrubbed(start, moved.clientX - from, min, max, step, moved.altKey);
      row.set(now);
    };
    const up = () => {
      if (now !== start) done(now);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.documentElement.classList.remove('mg-scrubbing');
    };
    document.documentElement.classList.add('mg-scrubbing');
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const field = event.currentTarget as HTMLInputElement;
    if (event.key === 'Enter') commit(field.value);
    else if (event.key === 'Escape') {
      setTyping(null);
      field.blur();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      setTyping(null);
      const next = stepped(row.value, event.key === 'ArrowUp', min, max, step, event.shiftKey);
      row.set(next);
      done(next);
    }
  };
  return (
    <label class="mg-prop mg-prop-number" {...(hint ? tooltip(hint) : {})}>
      <span class="mg-prop-label mg-prop-scrub" onPointerDown={onPointerDown} {...tooltip('Drag to change; Alt for fine steps')}>
        {row.label}
      </span>
      <span class="mg-prop-value">
        <input
          spellcheck={false}
          class="mg-prop-input"
          inputMode="decimal"
          aria-label={row.label}
          value={typing ?? shownNumber(row.value, step, percent)}
          onInput={(event) => setTyping(event.currentTarget.value)}
          onBlur={(event) => typing !== null && commit(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
        {(unit || percent) && <span class="mg-prop-unit">{percent ? '%' : unit}</span>}
      </span>
    </label>
  );
}

function TextRow({ row }: { row: Extract<PropRow, { kind: 'text' }> }) {
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <label class="mg-prop" {...(row.hint ? tooltip(row.hint) : {})}>
      <span class="mg-prop-label">{row.label}</span>
      <span class="mg-prop-value">
        <input
          spellcheck={false}
          class="mg-prop-input mg-prop-text"
          aria-label={row.label}
          value={typing ?? row.value}
          onInput={(event) => setTyping(event.currentTarget.value)}
          onBlur={(event) => {
            if (typing !== null) row.set(event.currentTarget.value);
            setTyping(null);
          }}
          onKeyDown={(event) => event.key === 'Enter' && (event.currentTarget as HTMLInputElement).blur()}
        />
      </span>
    </label>
  );
}
