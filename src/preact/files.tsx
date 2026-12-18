// The file sources, drawn: a choice of source (this computer, and any an extension added), what it needs first (a
// Connect button), its folder listed, and Pick where it has its own picker. A file chosen is opened through its source
// and handed to the app (`onOpen`); saving is the app's, through `source.save`.

import { useEffect, useReducer, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { FileEntry, Opened } from '../core/files.ts';
import { listShows } from '../core/stands.ts';
import { ListStanding } from './liststanding.tsx';
import { Segmented } from './tabstrip.tsx';
import { useHeard } from './workbench.tsx';

const sentence = (error: unknown) => (error instanceof Error ? error.message : String(error));

export interface FilesProps {
  app: MoonGlass;
  onOpen: (opened: Opened) => void;
  /** What a picker offers (`.txt`, `text/plain`). */
  accept?: readonly string[];
  /** Changed by the app to have the list read again (after a save). */
  stamp?: unknown;
}

/**
 * Files opened from where the app may reach them: this computer, or a store an extension adds, its folder listed.
 * @panel
 * @also file browser, open a file, documents, import, cloud drive
 */
export function FilesView({ app, onOpen, accept, stamp }: FilesProps) {
  useHeard((heard) => app.fileSources.listen(heard));
  const sources = app.fileSources.list();
  const [chosen, choose] = useState(sources[0]?.id ?? '');
  const source = app.fileSources.get(chosen) ?? sources[0];
  const [, again] = useReducer((n: number) => n + 1, 0);
  const [reads, readAgain] = useReducer((n: number) => n + 1, 0);
  useEffect(() => source?.listen?.(() => again(0)), [source]);
  const [path, setPath] = useState<FileEntry[]>([]);
  const [entries, setEntries] = useState<FileEntry[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [unread, setUnread] = useState<string | null>(null);
  const first = source?.ready?.() ?? null;
  const folder = path.at(-1)?.id;

  useEffect(() => {
    let gone = false;
    setEntries(null);
    setUnread(null);
    if (!source || first) return;
    source.list(folder).then(
      (found) => !gone && setEntries(found),
      (error) => !gone && setUnread(sentence(error)),
    );
    return () => void (gone = true);
  }, [source, first, folder, stamp, reads]);

  const doing = (work: () => Promise<void>) => () => {
    setSaid(null);
    work().catch((error) => setSaid(sentence(error)));
  };
  const openEntry = (entry: FileEntry) =>
    doing(async () => {
      if (entry.folder) return setPath([...path, entry]);
      onOpen(await source!.open(entry));
    });
  const pick = doing(async () => {
    const entry = await source!.pick!(accept);
    if (!entry) return;
    readAgain(0);
    onOpen(await source!.open(entry));
  });

  if (!source) return <p class="mg-files-none">There is nowhere to open files from.</p>;
  return (
    <div class="mg-files" data-source={source.id}>
      {sources.length > 1 && (
        <Segmented
          label="Open from"
          options={sources.map((one) => one.id)}
          names={Object.fromEntries(sources.map((one) => [one.id, one.name]))}
          value={source.id}
          onChange={(id) => {
            choose(id);
            setPath([]);
            setSaid(null);
          }}
        />
      )}
      <div class="mg-files-bar">
        {path.length > 0 && (
          <button type="button" class="mg-ext-button" onClick={() => setPath(path.slice(0, -1))}>
            Up
          </button>
        )}
        <span class="mg-files-where">{[source.name, ...path.map((one) => one.name)].join(' / ')}</span>
        {source.pick && (
          <button type="button" class="mg-ext-button" onClick={pick}>
            Pick a file…
          </button>
        )}
      </div>
      {first ? (
        <div class="mg-files-first">
          <p>{first}</p>
          {source.connect && (
            <button type="button" class="mg-ext-button mg-ext-primary" onClick={doing(() => source.connect!())}>
              Connect
            </button>
          )}
        </div>
      ) : entries === null ? (
        <ListStanding label={`Files in ${source.name}`} shows={listShows(0, unread === null ? 'reading' : { failed: unread })} again={() => readAgain(0)} />
      ) : entries.length === 0 ? (
        <p class="mg-files-none">{source.pick ? 'Nothing here yet: pick a file.' : 'Nothing here.'}</p>
      ) : (
        <ul class="mg-files-list" aria-label={`Files in ${source.name}`}>
          {entries.map((entry) => (
            <li key={entry.id}>
              <button type="button" class="mg-files-entry" data-folder={entry.folder ? 'true' : undefined} onClick={openEntry(entry)}>
                <span class="mg-files-name">{entry.folder ? `${entry.name}/` : entry.name}</span>
                {entry.size !== undefined && <span class="mg-files-size">{sized(entry.size)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {said && (
        <p class="mg-ext-said" role="alert">
          {said}
        </p>
      )}
    </div>
  );
}

const sized = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
