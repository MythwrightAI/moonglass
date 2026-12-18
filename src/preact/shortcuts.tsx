// The shortcuts sheet, on `?`: every command with its keys, as the keymap's layers leave them (a person's own over a
// package's over the built-in), grouped by where they are heard, and searched by name or keys. Built from the
// registries, so it is never out of step with what the keys do. It appears and leaves as the palette does (`Presence`).

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { effective, fits, isListed, keysOf } from '../core/commands.ts';
import { mac } from './palette.tsx';
import { keepFocus, Presence } from './presence.tsx';

/**
 * The sheet of every keyboard shortcut, searched by name or keys, that `?` opens.
 * @also keyboard shortcuts, keybindings, help
 */
export function ShortcutsSheet({ app }: { app: MoonGlass }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);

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
  const bindings = effective(app.bindings()).filter((one) => one.command !== null);
  const groups = new Map<string, { id: string; name: string; keys: string[] }[]>();
  const asked = query.trim();
  for (const command of app.commands.list()) {
    if (!isListed(command) || command.shown?.() === false) continue;
    const keys = keysOf(bindings, command.id, mac);
    const where = bindings.find((one) => one.command === command.id)?.context;
    const heading = keys.length ? (app.contexts.get(where ?? 'anywhere')?.name ?? where ?? 'Anywhere') : 'From the palette (Ctrl+K)';
    if (asked && fits(command.name, asked) < 0 && !keys.some((one) => one.toLowerCase().includes(asked.toLowerCase()))) continue;
    const list = groups.get(heading) ?? [];
    list.push({ id: command.id, name: command.name, keys });
    groups.set(heading, list);
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => (a.startsWith('From') ? 1 : b.startsWith('From') ? -1 : a === 'Anywhere' ? -1 : b === 'Anywhere' ? 1 : a.localeCompare(b)));

  return (
    <Presence show={open} kind="fade">
      <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()} onMouseDown={keepFocus}>
        <Presence show={open} kind="pop">
          <div class="mg-sheet" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), shut())}>
            <header class="mg-sheet-head">
              <h2>Keyboard shortcuts</h2>
              <input spellcheck={false} ref={field} class="mg-sheet-field" placeholder="Search by name or keys" aria-label="Search shortcuts" value={query} onInput={(event) => setQuery(event.currentTarget.value)} />
            </header>
            <div class="mg-sheet-body">
              {ordered.map(([heading, list]) => (
                <section key={heading} class="mg-sheet-group">
                  <h3>{heading}</h3>
                  <dl>
                    {list.map((one) => (
                      <div key={one.id} class="mg-sheet-row">
                        <dt>{one.name}</dt>
                        <dd>{one.keys.length ? one.keys.map((keys) => <kbd key={keys}>{keys}</kbd>) : <span class="mg-sheet-none">no keys</span>}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              {ordered.length === 0 && <p class="mg-sheet-none">Nothing is called that.</p>}
            </div>
          </div>
        </Presence>
      </div>
    </Presence>
  );
}
