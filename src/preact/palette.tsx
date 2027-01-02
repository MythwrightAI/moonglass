// The command palette: every command offered, found by its letters, with the keys bound to it. Opened by the command
// `palette.open` (Ctrl+K in the built-in keymap); Escape or a click outside closes it and gives the keyboard back. It
// appears and leaves as every overlay of the kit does (`Presence`): the scrim fades, the palette pops.

import { useResultPress } from './pressedline.ts';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { fits, isListed, keysOf } from '../core/commands.ts';
import { paletteOrder, used } from '../core/finding.ts';
import { KeyChoices } from './keycaps.tsx';
import { keepFocus, Presence } from './presence.tsx';

export const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export interface PaletteProps {
  app: MoonGlass;
  /** Show command IDs and search them after names. */
  ids?: boolean;
  /** Draw each key separately and distinguish alternative shortcuts. */
  keysAs?: 'caps';
  /** Show the run and close keys, optionally with the app's words on the left. */
  foot?: boolean | string;
  /** The commands run from the palette lately, kept by the app (decision 0043); the palette keeps its own where not. */
  recent?: readonly string[];
  onRecent?: (recent: string[]) => void;
}

/**
 * The command palette: every command of the app found by a few letters and run, with its keys beside it.
 * @also quick open, command bar
 */
export function Palette({ app, recent: given, onRecent, ids, keysAs, foot }: PaletteProps) {
  const [kept, setKept] = useState<readonly string[]>(given ?? []);
  const recent = given ?? kept;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);

  useEffect(
    () =>
      app.commands.add({
        id: 'palette.open',
        name: 'Show all commands',
        run: () => {
          before.current = document.activeElement;
          setQuery('');
          setAt(0);
          setOpen(true);
        },
        shown: () => false,
      }),
    [],
  );
  // Focused as it is drawn, before the browser hears another key: keys typed straight after Ctrl+K go to the field.
  useLayoutEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const bindings = app.bindings();
  // Used lately first with nothing typed; typed, the better fit, then the one used more lately.
  const ordered = paletteOrder(
    app.commands.list().filter((one) => isListed(one) && one.shown?.() !== false),
    query,
    recent,
    fits,
    ids,
  );
  const found = ordered.map((each) => each.command);
  const lately = ordered.filter((each) => each.recent).length;
  const chosen = Math.min(at, Math.max(0, found.length - 1));
  const results = useResultPress(field, setAt);
  const shut = () => {
    results.clear();
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };
  const run = (id: string) => {
    const next = used(recent, id);
    setKept(next);
    onRecent?.(next);
    shut();
    requestAnimationFrame(() => app.run(id));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // While a word is being composed (Japanese, Chinese), the keys are the word's.
    if (event.isComposing) return;
    const place = results.position(chosen);
    // The box is the palette's one stop: Tab stays in it.
    if (event.key === 'Tab') event.preventDefault();
    else if (event.key === 'Escape') {
      event.preventDefault();
      shut();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      results.clear();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setAt((place + step + found.length) % Math.max(1, found.length));
    } else if (event.key === 'Enter' && found[place]) {
      event.preventDefault();
      run(found[place].id);
    }
  };

  return (
    <Presence show={open} kind="fade">
      <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()} onMouseDown={keepFocus}>
        <Presence show={open} kind="pop">
          <div class="mg-palette" data-ids={ids || undefined} role="dialog" aria-modal="true" aria-label="Commands">
            <input
              spellcheck={false}
              ref={field}
              class="mg-palette-field"
              placeholder="Type a command"
              value={query}
              role="combobox"
              aria-expanded="true"
              aria-controls="mg-palette-list"
              aria-activedescendant={found[chosen] ? `cmd-${found[chosen].id}` : undefined}
              onInput={(event) => {
                results.clear();
                setQuery(event.currentTarget.value);
                setAt(0);
              }}
              onKeyDown={onKeyDown}
            />
            <ul class="mg-palette-list" id="mg-palette-list" role="listbox">
              {found.map((one, index) => {
                const all = keysOf(bindings, one.id, mac);
                return [
                  !query.trim() && lately > 0 && (index === 0 || index === lately) && (
                    <li key={`heading-${index}`} role="presentation" class="mg-palette-heading">
                      {index === 0 ? 'Recently used' : 'Every command'}
                    </li>
                  ),
                  <li key={one.id} id={`cmd-${one.id}`} role="option" aria-selected={index === chosen} data-recent={!query.trim() && index < lately ? 'true' : undefined} {...results.option(index)} onClick={() => run(one.id)}>
                    <span>{one.name}</span>
                    {ids && <span class="mg-palette-id">{one.id}</span>}
                    {keysAs === 'caps' ? <KeyChoices all={all} /> : all.map((keys) => <kbd key={keys}>{keys}</kbd>)}
                  </li>,
                ];
              })}
              {found.length === 0 && <li class="mg-palette-none">No command is called that.</li>}
            </ul>
            {foot && (
              <div class="mg-overlay-foot">
                <span>{typeof foot === 'string' && foot}</span>
                <kbd aria-label="Enter">↵</kbd>run<kbd>Esc</kbd>close
              </div>
            )}
          </div>
        </Presence>
      </div>
    </Presence>
  );
}
