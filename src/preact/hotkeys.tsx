// The Hotkeys page (decision 0040): every command with its keys, grouped by where they are heard, searched by name or
// keys. Change records the next keys pressed and says what they would clash with before they are taken; Put back
// gives a command the keys it came with; Export gives the person's own keys as JSON, Import reads them back and says
// what it could not. What is changed is the person's own layer (`app.setOwnKeys`), over the built-in and a package's.
//
//   <HotkeysPage app={app} />

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { effective, fits, isListed, keysOf, pressOf } from '../core/commands.ts';
import type { Clash } from '../core/hotkeys.ts';
import { changed, clashesOf, clashSaid, keptFromPress, ownFromJson, ownToJson, rebind, reset } from '../core/hotkeys.ts';
import { mac } from './palette.tsx';
import { useHeard } from './workbench.tsx';

interface Asking {
  command: string;
  context: string;
  keys: string | null;
  clashes: Clash[];
}

const said = (keys: string) => keysOf([{ keys, command: '_', context: 'anywhere', layer: 'own' }], '_', mac)[0] ?? keys;

/**
 * The page where a person changes the app's keys: each command's keys recorded, clashes said, put back, exported.
 * @panel
 * @also keyboard shortcuts, keybindings, remap keys
 */
export function HotkeysPage({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.listen(heard));
  useHeard((heard) => app.commands.listen(heard));
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState<Asking | null>(null);
  const [sharing, setSharing] = useState<'export' | 'import' | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const recorder = useRef<HTMLDivElement>(null);
  const pasted = useRef<HTMLTextAreaElement>(null);
  const all = app.bindings();
  const own = app.ownKeys();
  const bound = effective(all).filter((one) => one.command !== null);
  const depth = (id: string) => app.contexts.get(id)?.depth ?? 0;
  const nameOf = (id: string) => app.commands.get(id)?.name ?? id;
  const placeOf = (id: string) => bound.find((one) => one.command === id)?.context ?? app.commands.get(id)?.context ?? 'anywhere';
  useLayoutEffect(() => {
    if (asking && !asking.keys) recorder.current?.focus();
  }, [asking?.command, asking?.keys]);

  const take = (command: string, context: string, keys: string) => {
    app.setOwnKeys(rebind(own, all, command, context, keys));
    setAsking(null);
  };
  const record = (event: KeyboardEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!asking) return;
    if (event.key === 'Escape') return setAsking(null);
    const keys = keptFromPress(pressOf(event), mac);
    if (!keys) return;
    const clashes = clashesOf(all, asking.command, asking.context, keys, depth);
    if (!clashes.length) take(asking.command, asking.context, keys);
    else setAsking({ ...asking, keys, clashes });
  };

  const asked = query.trim().toLowerCase();
  const groups = new Map<string, { id: string; name: string; keys: string[] }[]>();
  for (const command of app.commands.list()) {
    const keys = keysOf(bound, command.id, mac);
    // One kept out of the palette (the palette's own, a held key's release) is listed where it has keys.
    if (!isListed(command) || (command.shown?.() === false && !keys.length)) continue;
    if (asked && fits(command.name, asked) < 0 && !keys.some((one) => one.toLowerCase().includes(asked))) continue;
    const place = keys.length ? (app.contexts.get(placeOf(command.id))?.name ?? 'Anywhere') : 'With no keys';
    groups.set(place, [...(groups.get(place) ?? []), { id: command.id, name: command.name, keys }]);
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => (a === 'Anywhere' ? -1 : b === 'Anywhere' ? 1 : a === 'With no keys' ? 1 : b === 'With no keys' ? -1 : a.localeCompare(b)));

  return (
    <div class="mg-hotkeys">
      <div class="mg-hotkeys-tools">
        <input spellcheck={false} class="mg-input mg-hotkeys-search" type="search" placeholder="Search commands or keys" aria-label="Search the commands and their keys" value={query} onInput={(event) => setQuery(event.currentTarget.value)} />
        <button type="button" class="mg-button quiet" onClick={() => (setProblems([]), setSharing(sharing === 'export' ? null : 'export'))}>
          Export
        </button>
        <button type="button" class="mg-button quiet" onClick={() => (setProblems([]), setSharing(sharing === 'import' ? null : 'import'))}>
          Import
        </button>
        <button type="button" class="mg-button quiet" disabled={!own.length} onClick={() => app.setOwnKeys([])}>
          Put every key back
        </button>
      </div>
      {sharing === 'export' && (
        <div class="mg-hotkeys-share">
          <p>Your own keys, to keep or to give to someone else ({own.length ? `${own.length} ${own.length === 1 ? 'binding' : 'bindings'}` : 'none yet'}):</p>
          <textarea spellcheck={false} class="mg-input mg-hotkeys-json" readOnly aria-label="Your own keys as JSON" value={ownToJson(own)} ref={(element) => element?.select()} />
        </div>
      )}
      {sharing === 'import' && (
        <div class="mg-hotkeys-share">
          <p>Paste keys exported here; they take the place of your own.</p>
          <textarea spellcheck={false} class="mg-input mg-hotkeys-json" aria-label="Keys to import as JSON" ref={pasted} />
          <button
            type="button"
            class="mg-button"
            onClick={() => {
              const read = ownFromJson(pasted.current?.value ?? '', app.commands.list(), app.contexts.list());
              setProblems(read.problems);
              if (read.own.length || !read.problems.length) app.setOwnKeys(read.own);
              if (!read.problems.length) setSharing(null);
            }}
          >
            Import them
          </button>
          {problems.length > 0 && (
            <ul class="mg-hotkeys-problems" role="alert">
              {problems.map((one) => (
                <li key={one}>{one}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {ordered.map(([place, list]) => (
        <section key={place} class="mg-hotkeys-group" aria-label={place}>
          <h3>{place}</h3>
          <ul>
            {list.map((one) => {
              const mine = changed(own, all, one.id);
              const here = asking?.command === one.id;
              return (
                <li key={one.id} class={`mg-hotkeys-row${here ? ' mg-hotkeys-asking' : ''}`} data-command={one.id}>
                  <span class="mg-hotkeys-name">
                    {one.name}
                    {mine && <span class="mg-hotkeys-mine">yours</span>}
                  </span>
                  <span class="mg-hotkeys-keys">
                    {one.keys.length ? one.keys.map((keys) => <kbd key={keys}>{keys}</kbd>) : <span class="mg-hotkeys-none">none</span>}
                  </span>
                  {here && !asking.keys && (
                    <div ref={recorder} class="mg-hotkeys-record" tabIndex={0} role="status" aria-live="polite" onKeyDown={record} onBlur={() => setAsking((was) => (was && !was.keys ? null : was))}>
                      Press the new keys (Esc to stop)
                    </div>
                  )}
                  {here && asking.keys && (
                    <div class="mg-hotkeys-clash" role="alert">
                      {asking.clashes.map((clash) => (
                        <p key={clash.command}>{clashSaid(clash, nameOf, said(asking.keys!))}</p>
                      ))}
                      <button type="button" class="mg-button" onClick={() => take(asking.command, asking.context, asking.keys!)}>
                        Use {said(asking.keys)}
                      </button>
                      <button type="button" class="mg-button quiet" onClick={() => setAsking(null)}>
                        Cancel
                      </button>
                    </div>
                  )}
                  {!here && (
                    <span class="mg-hotkeys-actions">
                      <button type="button" class="mg-button quiet" aria-label={`Change the keys of ${one.name}`} onClick={() => setAsking({ command: one.id, context: placeOf(one.id), keys: null, clashes: [] })}>
                        Change
                      </button>
                      {mine && (
                        <button type="button" class="mg-button quiet" aria-label={`Put back the keys of ${one.name}`} onClick={() => app.setOwnKeys(reset(own, all, one.id))}>
                          Put back
                        </button>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
