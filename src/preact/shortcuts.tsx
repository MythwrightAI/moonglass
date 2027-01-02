// The shortcuts sheet, on `?`: every command with its keys, as the keymap's layers leave them (a person's own over a
// package's over the built-in), grouped by where they are heard, and searched by name or keys. Built from the
// registries, so it is never out of step with what the keys do. It appears and leaves as the palette does (`Presence`).

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { shortcutGroups, type ShortcutGroup } from '../core/shortcuts.ts';
import { KeyChoices } from './keycaps.tsx';
import { mac } from './palette.tsx';
import { keepFocus, Presence } from './presence.tsx';
import { RoundStop } from './roundstops.tsx';

/**
 * The sheet of every keyboard shortcut, searched by name or keys, that `?` opens.
 * @also keyboard shortcuts, keybindings, help
 */
export function ShortcutsSheet({ app, keysAs, foot, ...options }: {
  app: MoonGlass;
  keysAs?: 'caps';
  /** Extra groups of local keys, written as displayed. */
  more?: readonly ShortcutGroup[];
  unbound?: boolean;
  foot?: string;
  /** Context IDs to put first. */
  order?: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const removeCommand = app.commands.add({
      id: 'help.shortcuts',
      name: 'Show keyboard shortcuts',
      run: () => {
        before.current = document.activeElement;
        setQuery('');
        setOpen(true);
      },
    });
    const removeKeys = app.keymaps.add({ id: 'moonglass.help', bindings: [{ keys: '?', command: 'help.shortcuts', context: 'anywhere', layer: 'builtin' }] });
    return () => {
      removeCommand();
      removeKeys();
    };
  }, []);
  useLayoutEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const shut = () => {
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };
  const ordered = shortcutGroups(app.commands.list(), app.bindings(), id => app.contexts.get(id)?.name ?? id, mac, query, options);

  return (
    <Presence show={open} kind="fade">
      <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()} onMouseDown={keepFocus}>
        <RoundStop of={sheet} to="last" />
        <Presence show={open} kind="pop">
          <div ref={sheet} class="mg-sheet" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onKeyDown={(event) => event.key === 'Escape' && !event.isComposing && (event.preventDefault(), event.stopPropagation(), shut())}>
            <header class="mg-sheet-head">
              <h2>Keyboard shortcuts</h2>
              <input spellcheck={false} ref={field} class="mg-sheet-field" placeholder="Search by name or keys" aria-label="Search shortcuts" value={query} onInput={(event) => setQuery(event.currentTarget.value)} />
            </header>
            <div class="mg-sheet-body">
              {ordered.map(({ title, rows }, index) => (
                <section key={index} class="mg-sheet-group">
                  <h3>{title}</h3>
                  <dl>
                    {rows.map((one, at) => (
                      <div key={at} class="mg-sheet-row">
                        <dt>{one.name}</dt>
                        <dd>
                          {!one.keys.length ? <span class="mg-sheet-none">no keys</span>
                            : keysAs === 'caps' ? <KeyChoices all={one.keys} />
                            : one.keys.map((keys) => <kbd key={keys}>{keys}</kbd>)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              {ordered.length === 0 && <p class="mg-sheet-none">Nothing is called that.</p>}
            </div>
            {foot && <div class="mg-overlay-foot"><span>{foot}</span><kbd>Esc</kbd>close</div>}
          </div>
        </Presence>
        <RoundStop of={sheet} to="first" />
      </div>
    </Presence>
  );
}
