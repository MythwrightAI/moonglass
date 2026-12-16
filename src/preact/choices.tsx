// A choice of a few options, each with its sentence under it (gap 76): a group of cards as one form control, one chosen
// at a time. It is a radio group: Tab comes in on the chosen card (the first where none is), the arrows, Home and End
// move along and choose as they go, and Space chooses the card the keyboard is on. Inside a `Field` it takes the
// field's label and what is said under it.

import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { stepAlong } from '../core/runs.ts';

/** An option: its id, its name, the sentence under it, and the app's own drawing at its start. */
export interface ChoiceCard {
  id: string;
  name: string;
  says?: string;
  icon?: ComponentChildren;
  disabled?: boolean;
}

export interface ChoiceCardsProps {
  options: readonly ChoiceCard[];
  value: string | null;
  onChange: (id: string) => void;
  /** Its name, where no `Field` labels it. */
  label?: string;
  /** Side by side while they fit (`row`), or one under another (the default). */
  lay?: 'column' | 'row';
  /**
   * `written` (moonglass-95, gap 255): each card's words set as they were written, their lines and spaces kept, under its
   * name in small capitals, as Mythwright's Yours and Theirs where a save met a change made elsewhere.
   */
  look?: 'written';
  /** Given by a `Field`. */
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
}

/**
 * One of a few options chosen from cards, each with a sentence under its name.
 * @also options, question, radio buttons, yes or no, plan
 */
export function ChoiceCards(props: ChoiceCardsProps) {
  const { options, value, onChange, label, lay = 'column', id, look } = props;
  const group = useRef<HTMLDivElement>(null);
  const open = options.filter((one) => !one.disabled);
  const stop = open.some((one) => one.id === value) ? value : (open[0]?.id ?? null);
  const keyed = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const from = open.findIndex((one) => one.id === (event.target as HTMLElement).dataset.choice);
    const to = stepAlong(open.length, from < 0 ? null : from, event.key === 'j' || event.key === 'k' || event.key === 'h' || event.key === 'l' ? '' : event.key);
    if (to === null) return;
    event.preventDefault();
    onChange(open[to]!.id);
    group.current?.querySelector<HTMLElement>(`[data-choice="${CSS.escape(open[to]!.id)}"]`)?.focus();
  };
  return (
    <div
      ref={group}
      id={id}
      class={`mg-choices mg-choices-${lay}`}
      data-look={look}
      role="radiogroup"
      aria-label={id ? undefined : label}
      aria-labelledby={id ? `${id}-label` : undefined}
      aria-describedby={props['aria-describedby']}
      aria-invalid={props['aria-invalid']}
      aria-required={props['aria-required']}
      onKeyDown={keyed}
    >
      {options.map((one) => (
        <div
          key={one.id}
          class="mg-choice"
          role="radio"
          data-choice={one.id}
          aria-checked={one.id === value}
          aria-disabled={one.disabled || undefined}
          tabIndex={one.id === stop ? 0 : -1}
          onClick={() => !one.disabled && onChange(one.id)}
          onKeyDown={(event) => {
            if (event.key === ' ' && !one.disabled) {
              event.preventDefault();
              onChange(one.id);
            }
          }}
        >
          <span class="mg-choice-dot" aria-hidden="true" />
          {one.icon && (
            <span class="mg-choice-icon" aria-hidden="true">
              {one.icon}
            </span>
          )}
          <span class="mg-choice-words">
            <span class="mg-choice-name">{one.name}</span>
            {one.says && <span class="mg-choice-says">{one.says}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}
