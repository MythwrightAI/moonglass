// Two or three ways to go on, each told before it is picked (moonglass-246), as the classic client asks how an agent is
// added: a line a way, with the app's sign in a box, its title, a sentence under it and an arrow at its end. The whole line
// is the button, and it is picked at once: nothing stays chosen, where `ChoiceCards` keeps one of a few. Tab reaches every
// line; ↑ and ↓, Home and End go along them too.

import type { ComponentChildren } from 'preact';
import { stepAlong } from '../core/runs.ts';
import { Glyph } from './glyphs.tsx';

/** A way: its id, its title, the sentence that says what it means, and the app's own drawing in the box at its start. */
export interface PickLine {
  id: string;
  title: string;
  says?: string;
  icon?: ComponentChildren;
  /** Why it cannot be picked now, said in place of its sentence; the line is faint and stays in reach, so that it is read. */
  refused?: string;
}

export interface PickLinesProps {
  lines: readonly PickLine[];
  onPick: (id: string) => void;
  /** What is picked, for whoever cannot see what stands round the list. */
  label: string;
}

const KEYS = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End']);

function walked(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !KEYS.has(event.key)) return;
  const lines = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.mg-pickline')];
  const at = lines.indexOf(event.target as HTMLElement);
  event.preventDefault();
  const to = stepAlong(lines.length, at < 0 ? null : at, event.key);
  if (to !== null) lines[to]!.focus();
}

/**
 * Two or three ways to go on, each a line with a sign, a title, a sentence and an arrow, one pressed to go there.
 * @also how to add something, pick one, which way, kinds of new thing, options with a description, next step
 * @not a choice that stays chosen in a form: that is ChoiceCards
 */
export function PickLines({ lines, onPick, label }: PickLinesProps) {
  return (
    <ul class="mg-picklines" aria-label={label} onKeyDown={walked}>
      {lines.map((one) => {
        const says = one.refused ?? one.says;
        return (
          <li key={one.id}>
            <button type="button" class="mg-pickline" aria-disabled={one.refused === undefined ? undefined : true} onClick={() => one.refused === undefined && onPick(one.id)}>
              {one.icon && (
                <span class="mg-pickline-sign" aria-hidden="true">
                  {one.icon}
                </span>
              )}
              <span class="mg-pickline-words">
                <span class="mg-pickline-title">{one.title}</span>
                {says && <span class="mg-pickline-says">{says}</span>}
              </span>
              <span class="mg-pickline-on" aria-hidden="true">
                <Glyph name="chevron" />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
