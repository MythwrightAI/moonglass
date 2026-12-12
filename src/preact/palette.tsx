// The command palette: every command offered, found by its letters, with the keys bound to it. Opened by the command
// `palette.open` (Ctrl+K in the built-in keymap); Escape or a click outside closes it and gives the keyboard back. It
// appears and leaves as every overlay of the kit does (`Presence`): the scrim fades, the palette pops.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { fits, keysOf } from '../core/commands.ts';
import { keepFocus, Presence } from './presence.tsx';

export const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function Palette({ app }: { app: MoonGlass }) {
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
  const found = app.commands
    .list()
    .filter((one) => one.shown?.() !== false)
    .map((one) => ({ one, score: fits(one.name, query) }))
    .filter((each) => each.score >= 0)
    .sort((a, b) => a.score - b.score)
    .map((each) => each.one);
  const chosen = Math.min(at, Math.max(0, found.length - 1));
  const shut = () => {
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };
  const run = (id: string) => {
    shut();
    requestAnimationFrame(() => app.run(id));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      shut();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setAt((chosen + step + found.length) % Math.max(1, found.length));
    } else if (event.key === 'Enter' && found[chosen]) {
      event.preventDefault();
      run(found[chosen].id);
    }
  };

  return (
    <Presence show={open} kind="fade">
      <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()} onMouseDown={keepFocus}>
        <Presence show={open} kind="pop">
          <div class="mg-palette" role="dialog" aria-modal="true" aria-label="Commands">
            <input
              ref={field}
              class="mg-palette-field"
              placeholder="Type a command"
              value={query}
              role="combobox"
              aria-expanded="true"
              aria-controls="mg-palette-list"
              aria-activedescendant={found[chosen] ? `cmd-${found[chosen].id}` : undefined}
              onInput={(event) => {
                setQuery(event.currentTarget.value);
                setAt(0);
              }}
              onKeyDown={onKeyDown}
            />
            <ul class="mg-palette-list" id="mg-palette-list" role="listbox">
              {found.map((one, index) => (
                <li key={one.id} id={`cmd-${one.id}`} role="option" aria-selected={index === chosen} onPointerMove={() => index !== chosen && setAt(index)} onClick={() => run(one.id)}>
                  <span>{one.name}</span>
                  {keysOf(bindings, one.id, mac).map((keys) => (
                    <kbd key={keys}>{keys}</kbd>
                  ))}
                </li>
              ))}
              {found.length === 0 && <li class="mg-palette-none">No command is called that.</li>}
            </ul>
          </div>
        </Presence>
      </div>
    </Presence>
  );
}
