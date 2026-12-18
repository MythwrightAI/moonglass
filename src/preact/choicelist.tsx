// A list of many choices (moonglass-89; decision 0152), for Mythwright's decide blocks and ArgoFab's interview: the
// choices as Mythwright's decide grid draws them (a row of pills up to four, two columns up to eight, three past, the
// first ten each with its number), laid in the groups the app names, each under its heading and folded past a few with
// "N more" to open it; past `findAfter` choices a find box over them narrows them as words are typed. One is chosen,
// or several with `many`. Tab comes in on one choice (the chosen, or the first), the arrows walk them as they are laid,
// across the groups, Enter or Space presses one, and 1 to 9 and 0 the first ten shown; ↓ goes from the find box into
// them, Enter there takes the first found, and Esc empties it. What a press makes of the choice is said to the app,
// which keeps it (and may refuse it).
//
//   <ChoiceList label="Colour" choices={choices} chosen={chosen} onChange={(next) => setChosen(next)} />

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ListedChoice } from '../core/choicelist.ts';
import { choiceColumns, choiceKey, choiceMoved, choiceOfKey, choicesLaid, choiceToggled } from '../core/choicelist.ts';
import { tooltip } from '../core/tooltip.ts';
import { SmallHeading } from './panel.tsx';

export interface ChoiceListProps {
  /** What is being chosen, said to a screen reader. */
  label: string;
  choices: readonly ListedChoice[];
  /** The ids chosen: one, or several with `many`. */
  chosen: readonly string[];
  /** Told what is chosen once a choice is pressed, and which was pressed. */
  onChange: (chosen: string[], pressed: string) => void;
  /** Several may be chosen, each pressed on and off. */
  many?: boolean;
  /** A find box stands over the choices past this many (12). */
  findAfter?: number;
  /** A group shows its first this many until opened (6). */
  foldPast?: number;
  /** The find box's words while it is empty, and its name. */
  findLabel?: string;
  /** What is said where nothing has the words typed. */
  none?: (typed: string) => string;
  /** Nothing may be pressed (an answer being sent, or not this reader's to give). */
  disabled?: boolean;
}

/**
 * One or several chosen of many options, in groups, found by typing, by numbers and by the arrows.
 * @also pick from a long list by typing, search and choose, options, species, select many, multiple choice
 */
export function ChoiceList({ label, choices, chosen, onChange, many = false, findAfter = 12, foldPast = 6, findLabel = 'Find a choice', none = (typed) => `Nothing here says “${typed}”.`, disabled = false }: ChoiceListProps) {
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const find = useRef<HTMLInputElement>(null);
  const focusAt = useRef<number | null>(null);
  const groups = useMemo(() => choicesLaid(choices, { typed, open, foldPast }), [choices, typed, open, foldPast]);
  const shown = groups.flatMap((one) => one.shown);
  const columns = choiceColumns(choices.length);
  const finding = choices.length > findAfter;
  // The one stop of Tab: where the keys last were, else the first chosen shown, else the first.
  const firstChosen = shown.findIndex((one) => chosen.includes(one.id));
  const stop = at !== null && at < shown.length ? at : firstChosen >= 0 ? firstChosen : 0;
  useLayoutEffect(() => {
    if (focusAt.current === null) return;
    root.current?.querySelector<HTMLElement>(`[data-at="${focusAt.current}"]`)?.focus();
    focusAt.current = null;
  });
  const go = (to: number) => {
    setAt(to);
    focusAt.current = to;
    root.current?.querySelector<HTMLElement>(`[data-at="${to}"]`)?.focus();
  };
  const press = (one: ListedChoice) => {
    if (disabled || one.disabled) return;
    onChange(choiceToggled(choices, chosen, one.id, many), one.id);
  };
  const onKeys = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const from = Number((event.target as HTMLElement).dataset.at);
    if (Number.isNaN(from)) return;
    const numbered = columns !== null ? choiceOfKey(event.key) : null;
    if (numbered !== null) {
      const one = shown[numbered];
      if (!one) return;
      event.preventDefault();
      go(numbered);
      press(one);
      return;
    }
    // The columns as they are drawn, which a narrow window may make fewer.
    const grid = root.current?.querySelector<HTMLElement>('.mg-choice-pills[data-columns]');
    const drawn = columns === null || !grid ? columns : Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length);
    if (event.key === 'ArrowUp' && finding && drawn !== null && from < Math.min(drawn, groups[0]?.shown.length ?? 0)) {
      event.preventDefault();
      find.current?.focus();
      return;
    }
    const to = choiceMoved(
      groups.map((one) => one.shown.length),
      drawn,
      from,
      event.key,
    );
    if (to === null) return;
    event.preventDefault();
    go(to);
  };
  const onFindKeys = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' && shown.length) {
      event.preventDefault();
      go(0);
    } else if (event.key === 'Enter' && shown.length) {
      event.preventDefault();
      go(0);
      press(shown[0]!);
    } else if (event.key === 'Escape' && typed) {
      event.preventDefault();
      event.stopPropagation();
      setTyped('');
    }
  };
  let nth = 0;
  return (
    <div ref={root} class="mg-choicelist" role={many ? 'group' : 'radiogroup'} aria-label={label} data-many={many ? 'yes' : undefined} data-columns={columns ?? undefined}>
      {finding && (
        <input
          spellcheck={false}
          ref={find}
          class="mg-input mg-choice-find"
          type="search"
          aria-label={findLabel}
          placeholder={findLabel}
          value={typed}
          onInput={(event) => (setTyped(event.currentTarget.value), setAt(null))}
          onKeyDown={onFindKeys}
        />
      )}
      {groups.map((group) => (
        <section key={group.name ?? ''} class="mg-choice-group" data-group={group.name ?? undefined} aria-label={group.name ?? undefined}>
          {group.name !== null && (
            <SmallHeading level={4} class="mg-choice-head" part="choice-group">
              {group.name}
              <span class="mg-choice-count">{group.count}</span>
            </SmallHeading>
          )}
          <div class="mg-choice-pills" data-columns={columns ?? undefined} style={columns ? { '--mg-choice-columns': String(columns) } : undefined} onKeyDown={onKeys}>
            {group.shown.map((one) => {
              const place = nth++;
              const key = columns !== null ? choiceKey(place) : null;
              const on = chosen.includes(one.id);
              return (
                <button
                  key={one.id}
                  type="button"
                  class="mg-choice-pill"
                  role={many ? 'checkbox' : 'radio'}
                  aria-checked={on}
                  aria-disabled={disabled || one.disabled || undefined}
                  aria-keyshortcuts={key ?? undefined}
                  data-choice={one.id}
                  data-at={place}
                  tabIndex={place === stop ? 0 : -1}
                  onClick={() => (setAt(place), press(one))}
                  {...(one.disabled && one.why ? tooltip(one.why) : {})}
                >
                  {columns !== null && (
                    // Past the tenth no key, and its place kept, so every choice's words stand on one line.
                    <kbd class="mg-choice-key" aria-hidden="true">
                      {key ?? ''}
                    </kbd>
                  )}
                  <span class="mg-choice-pill-words">{one.name}</span>
                </button>
              );
            })}
          </div>
          {group.hidden > 0 && (
            <button
              type="button"
              class="mg-button link mg-choice-more"
              aria-label={`${group.hidden} more in ${group.name}`}
              onClick={() => {
                setOpen([...open, group.name!]);
                // The first of those opened takes the keyboard.
                const first = shownBefore(groups, group.name!) + group.shown.length;
                setAt(first);
                focusAt.current = first;
              }}
            >
              {group.hidden} more
            </button>
          )}
        </section>
      ))}
      {finding && !shown.length && <p class="mg-choice-none">{none(typed.trim())}</p>}
    </div>
  );
}

/** How many choices are shown before the group `name`'s, along all the groups. */
function shownBefore(groups: ReturnType<typeof choicesLaid>, name: string): number {
  let count = 0;
  for (const one of groups) {
    if (one.name === name) return count;
    count += one.shown.length;
  }
  return count;
}
