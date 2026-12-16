// A list of settings lines (gap 60), as a panel of a thing's settings or details beside it: groups under quiet headings,
// each line its icon, its words, its value at the right in the words' type, a chevron where it opens something in the
// list's place, a switch where it turns something on and off, and the error ink for a line that removes. ↑ and ↓ go
// along the lines that may be pressed (Home and End to the first and last), Enter or Space presses one, and → presses a
// line that opens. The list keeps no state of its own but where the keys are: what a press does is the app's. A line
// with choices of its own (gap 103) opens them under itself as a menu as wide as it, the chosen one checked at the right
// (the list's `app` draws it); the line says the chosen one's words with a down chevron.
//
//   <SettingsLines label="Settings" groups={[{ id: 'rows', heading: 'Rows', lines: [{ id: 'who', label: 'Who writes
//     them', icon: 'gear', value: 'Everybody', opens: true, press: () => open('who') }] }]} />

import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { SettingGroup, SettingLine } from '../core/lines.ts';
import { lineAtFirst, lineSaid, lineStep, linesOf, pressable } from '../core/lines.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glyph } from './glyphs.tsx';

export interface SettingsLinesProps {
  label: string;
  groups: readonly SettingGroup[];
  /** The line the keys rest on as the list is first drawn (the one opened last, coming back to the list). */
  at?: string | null;
  /** The app, whose menus draw a line's choices. */
  app?: MoonGlass;
  /** Lines as the rows of a list (gap 117, Mythwright's New project): the words over what they mean, the switch or value at the right, a line between rows. */
  look?: 'rows';
}

let made = 0;

const KEYS: Record<string, 'up' | 'down' | 'home' | 'end'> = { ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end' };

/**
 * Settings as lines, each a name, a few words and its value or switch, opening to what it has under it.
 * @panel
 * @also preferences, options, switches, toggles
 */
export function SettingsLines({ label, groups, at = null, app, look }: SettingsLinesProps) {
  const lines = linesOf(groups);
  // The choices' menu, one for the list, read as it opens: its context is the line's id.
  const menu = useMemo(() => `mg.line-choices-${++made}`, []);
  const now = useRef(lines);
  now.current = lines;
  useEffect(
    () =>
      app?.menus.add({
        id: menu,
        title: 'Choices',
        items: (id) => {
          const line = now.current.find((one) => one.id === id);
          return (line?.choices ?? []).map((one) => ({ id: one.value, label: one.label, checked: one.value === line?.chosen, run: () => line?.choose?.(one.value) }));
        },
      }),
    [app, menu],
  );
  const openChoices = (line: SettingLine, from: HTMLElement, byKeys: boolean) => {
    if (!app) return;
    const box = from.getBoundingClientRect();
    app.menus.show(menu, { left: box.left, top: box.top, width: box.width, height: box.height }, line.id, byKeys, { wide: Math.round(box.width), checks: 'end' });
  };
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
    const target = event.target as HTMLElement;
    // A line's box (gap 107): → back to its line, ↑ ↓ along the boxes.
    const boxOf = lines.findIndex((line) => line.id === target.dataset?.pick);
    if (boxOf >= 0) {
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault();
      if (event.key === 'ArrowRight') return go(boxOf);
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        const picking = lines.filter((line) => line.pick);
        const next = picking[picking.indexOf(lines[boxOf]!) + (event.key === 'ArrowDown' ? 1 : -1)];
        if (next) box.current?.querySelector<HTMLElement>(`[data-pick="${CSS.escape(next.id)}"]`)?.focus();
      }
      return;
    }
    const from = lines.findIndex((line) => line.id === target.dataset?.line);
    if (from < 0) return;
    if (event.key === 'ArrowLeft' && lines[from]!.pick) {
      event.preventDefault();
      return box.current?.querySelector<HTMLElement>(`[data-pick="${CSS.escape(lines[from]!.id)}"]`)?.focus();
    }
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
    <div class="mg-lines" data-look={look} ref={box} role="group" aria-label={label} onKeyDown={onKeyDown}>
      {groups.map((group) => (
        <div key={group.id} class="mg-lines-group" role="group" aria-label={group.heading} data-group={group.id}>
          {group.heading && (
            <div class="mg-lines-heading" aria-hidden="true">
              {group.heading}
            </div>
          )}
          <div class="mg-lines-list">
            {group.lines.map((line) => (
              <Line key={line.id} line={line} resting={line.id === restingId} onFocus={() => setHere(line.id)} onChoices={openChoices} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Line({ line, resting, onFocus, onChoices }: { line: SettingLine; resting: boolean; onFocus: () => void; onChoices: (line: SettingLine, from: HTMLElement, byKeys: boolean) => void }) {
  const choosing = Boolean(line.choices?.length);
  const value = choosing ? (line.choices!.find((one) => one.value === line.chosen)?.label ?? line.value) : line.value;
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
        {value !== undefined && value !== null && value !== '' && <span class="mg-line-value">{value as ComponentChildren}</span>}
        {choosing && (
          <span class="mg-line-more mg-line-down" aria-hidden="true">
            <Glyph name="down" />
          </span>
        )}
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
  if (line.pick) {
    const { pick, ...plain } = line;
    return (
      <div class="mg-line-picking" data-picked={line.picked ? 'true' : undefined}>
        <input type="checkbox" class="mg-line-pick" data-pick={line.id} tabIndex={-1} checked={Boolean(line.picked)} aria-label={line.pickLabel ?? `Choose ${line.label}`} onChange={(event) => pick(event.currentTarget.checked)} />
        <Line line={plain} resting={resting} onFocus={onFocus} onChoices={onChoices} />
      </div>
    );
  }
  if (!line.press && !choosing) {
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
      aria-haspopup={choosing ? 'menu' : undefined}
      aria-expanded={choosing ? false : undefined}
      aria-label={lineSaid(line)}
      {...(why ? tooltip(why) : {})}
      onFocus={onFocus}
      onClick={(event) => pressable(line) && (choosing ? onChoices(line, event.currentTarget, event.detail === 0) : line.press!())}
    >
      {inner}
    </button>
  );
}
