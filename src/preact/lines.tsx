// A list of settings lines (gap 60), as a panel of a thing's settings or details beside it: groups under quiet headings,
// each line its icon, its words, its value at the right in the words' type, a chevron where it opens something in the
// list's place, a switch where it turns something on and off, and the error ink for a line that removes. ↑ and ↓ go
// along the lines that may be pressed (Home and End to the first and last), Enter or Space presses one, and → presses a
// line that opens. The list keeps no state of its own but where the keys are: what a press does is the app's.
//
//   <SettingsLines label="Settings" groups={[{ id: 'rows', heading: 'Rows', lines: [{ id: 'who', label: 'Who writes
//     them', icon: 'gear', value: 'Everybody', opens: true, press: () => open('who') }] }]} />

import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { SettingGroup, SettingLine } from '../core/lines.ts';
import { lineAtFirst, lineSaid, lineStep, linesOf, pressable } from '../core/lines.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glyph } from './glyphs.tsx';

export interface SettingsLinesProps {
  label: string;
  groups: readonly SettingGroup[];
  /** The line the keys rest on as the list is first drawn (the one opened last, coming back to the list). */
  at?: string | null;
}

const KEYS: Record<string, 'up' | 'down' | 'home' | 'end'> = { ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end' };

export function SettingsLines({ label, groups, at = null }: SettingsLinesProps) {
  const lines = linesOf(groups);
  const [here, setHere] = useState<string | null>(at);
  const box = useRef<HTMLDivElement>(null);
  // One line is in the page's Tab order, the one the keys rest on; the arrows move it.
  const resting = lineAtFirst(lines, here);
  const restingId = resting >= 0 ? lines[resting]!.id : null;
  const go = (index: number) => {
    const line = lines[index];
    if (!line) return;
    setHere(line.id);
    box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(line.id)}"]`)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const from = lines.findIndex((line) => line.id === (event.target as HTMLElement).dataset?.line);
    if (from < 0) return;
    const key = KEYS[event.key];
    if (key) {
      event.preventDefault();
      return go(lineStep(lines, from, key));
    }
    if (event.key === 'ArrowRight' && lines[from]!.opens && pressable(lines[from]!)) {
      event.preventDefault();
      lines[from]!.press!();
    }
  };
  return (
    <div class="mg-lines" ref={box} role="group" aria-label={label} onKeyDown={onKeyDown}>
      {groups.map((group) => (
        <div key={group.id} class="mg-lines-group" role="group" aria-label={group.heading} data-group={group.id}>
          {group.heading && (
            <div class="mg-lines-heading" aria-hidden="true">
              {group.heading}
            </div>
          )}
          <div class="mg-lines-list">
            {group.lines.map((line) => (
              <Line key={line.id} line={line} resting={line.id === restingId} onFocus={() => setHere(line.id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Line({ line, resting, onFocus }: { line: SettingLine; resting: boolean; onFocus: () => void }) {
  const icon = line.icon === undefined ? null : typeof line.icon === 'string' ? <Glyph name={line.icon} /> : (line.icon as ComponentChildren);
  const inner = (
    <>
      <span class="mg-line-main">
        {icon !== null && (
          <span class="mg-line-mark" aria-hidden="true">
            {icon}
          </span>
        )}
        <span class="mg-line-words">{line.label}</span>
        {line.value !== undefined && line.value !== null && line.value !== '' && <span class="mg-line-value">{line.value as ComponentChildren}</span>}
        {line.on !== undefined && (
          <span class="mg-line-switch" data-on={line.on ? 'true' : 'false'} aria-hidden="true">
            <span />
          </span>
        )}
        {line.opens && (
          <span class="mg-line-more" aria-hidden="true">
            <Glyph name="chevron" />
          </span>
        )}
      </span>
      {line.said && <span class="mg-line-said">{line.said}</span>}
    </>
  );
  const tone = line.tone === 'error' ? 'error' : undefined;
  if (!line.press) {
    return (
      <div class="mg-line" data-tone={tone} data-words="">
        {inner}
      </div>
    );
  }
  const why = typeof line.disabled === 'string' ? line.disabled : null;
  return (
    <button
      type="button"
      class="mg-line"
      data-line={line.id}
      data-tone={tone}
      tabIndex={resting ? 0 : -1}
      role={line.on !== undefined ? 'switch' : undefined}
      aria-checked={line.on !== undefined ? line.on : undefined}
      aria-disabled={line.disabled ? true : undefined}
      aria-label={lineSaid(line)}
      {...(why ? tooltip(why) : {})}
      onFocus={onFocus}
      onClick={() => pressable(line) && line.press!()}
    >
      {inner}
    </button>
  );
}
