// The built-in file source: files on this computer, through the browser. Where the File System Access API is offered
// (Chromium), a file picked can be saved back in place and a new one saved where the person chooses; elsewhere a
// file is picked with an <input type="file"> and saved by downloading it. A browser lists no folder it was not
// handed, so `list` is the files picked or saved here this session, the newest first.
//
// The browser is reached only through a `LocalHost`, so the source is tested with a stand-in one.

import type { FileEntry, FileSource, Opened, Saving } from './files.ts';

/** A file the person picked (or a place they chose to save to): how to read it, and to write it where allowed. */
export interface Picked {
  name: string;
  type?: string;
  read(): Promise<Blob>;
  write?(content: Blob): Promise<void>;
}

/** What the local source asks of the browser. */
export interface LocalHost {
  /** The person picks a file; `null` if they called it off. */
  pick(accept?: readonly string[]): Promise<Picked | null>;
  /** The person chooses where a new file goes; absent where the browser has no way, and then it is downloaded. */
  saveAs?(name: string, type: string): Promise<Picked | null>;
  download(name: string, content: Blob): void;
}

/**
 * Files on this computer: one saved where the person says, one opened; a download and a file box where the browser gives
 * no more, as in a sandboxed frame. The local source, `local`, over the browser (or a stand-in host).
 * @part
 * @also save to a file, open a file, download, export, import, load a file
 * @use const files = localFiles();
 *   await files.save!(savingText(text, { name: 'stock.json' }));
 *   const entry = await files.pick!(['.json']);
 *   if (entry) read(await textOf(await files.open(entry)));
 */
export function localFiles(host: LocalHost = browserHost()): FileSource {
  const known = new Map<string, { entry: FileEntry; picked: Picked | null }>();
  let made = 0;
  const keep = (picked: Picked | null, name: string, type: string | undefined, size?: number): FileEntry => {
    made += 1;
    const entry: FileEntry = { id: `local-${made}`, name, source: 'local', type, size, modified: new Date().toISOString() };
    known.set(entry.id, { entry, picked });
    return entry;
  };
  return {
    id: 'local',
    name: 'This computer',
    async list() {
      return [...known.values()].map((one) => one.entry).reverse();
    },
    async pick(accept) {
      const picked = await host.pick(accept);
      if (!picked) return null;
      const content = await picked.read();
      return keep(picked, picked.name, picked.type || content.type || undefined, content.size);
    },
    async open(entry): Promise<Opened> {
      const kept = known.get(entry.id);
      if (!kept?.picked) throw new Error(`"${entry.name}" was ${kept ? 'downloaded, and a browser cannot read a download back' : 'not picked here'}: pick it again from this computer.`);
      return { entry: kept.entry, content: await kept.picked.read() };
    },
    async save(saving: Saving) {
      const kept = saving.entry ? known.get(saving.entry.id) : undefined;
      if (kept?.picked?.write) {
        await kept.picked.write(saving.content);
        kept.entry.size = saving.content.size;
        kept.entry.modified = new Date().toISOString();
        return kept.entry;
      }
      if (host.saveAs) {
        const place = await host.saveAs(saving.name, saving.type);
        if (!place) return null;
        await place.write?.(saving.content);
        return keep(place, place.name, saving.type, saving.content.size);
      }
      host.download(saving.name, saving.content);
      return keep(null, saving.name, saving.type, saving.content.size);
    },
  };
}

// The File System Access API, as much of it as is used; Chromium offers it, and TypeScript's DOM types leave it out.
interface Handle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(content: Blob): Promise<void>; close(): Promise<void> }>;
  requestPermission?(options: { mode: 'readwrite' }): Promise<'granted' | 'denied' | 'prompt'>;
}
interface PickerWindow {
  showOpenFilePicker?(options?: { types?: { description: string; accept: Record<string, string[]> }[] }): Promise<Handle[]>;
  showSaveFilePicker?(options?: { suggestedName?: string }): Promise<Handle>;
}

const calledOff = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';
/** The browser has the picker and this page may not use it: a frame of no origin. The older ways are tried then. One
 * asked for with no press of a person's is refused in all of them, so that is said. */
const refused = (error: unknown) => error instanceof DOMException && (error.name === 'SecurityError' || error.name === 'NotAllowedError') && navigator.userActivation?.isActive !== false;

const fromHandle = (handle: Handle): Picked => ({
  name: handle.name,
  read: () => handle.getFile(),
  async write(content) {
    if (handle.requestPermission && (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') {
      throw new Error(`The browser was not allowed to write "${handle.name}": allow it when asked, or save it as a new file.`);
    }
    const stream = await handle.createWritable();
    await stream.write(content);
    await stream.close();
  },
});

/** `accept` as File System Access wants it: media types, each with the extensions asked (or none). */
function acceptOf(accept: readonly string[]): Record<string, string[]> {
  const types = accept.filter((one) => one.includes('/'));
  const extensions = accept.filter((one) => one.startsWith('.'));
  const out: Record<string, string[]> = Object.fromEntries(types.map((one) => [one, []]));
  if (extensions.length) out['application/octet-stream'] = extensions;
  return out;
}

/** The browser as the local source's host: File System Access where it is offered, an input and a download elsewhere. */
export function browserHost(): LocalHost {
  const pickers = () => globalThis as unknown as PickerWindow;
  return {
    async pick(accept) {
      const open = pickers().showOpenFilePicker;
      if (open) {
        try {
          const [handle] = await open.call(globalThis, accept?.length ? { types: [{ description: 'Files', accept: acceptOf(accept) }] } : undefined);
          return handle ? fromHandle(handle) : null;
        } catch (error) {
          if (calledOff(error)) return null;
          if (!refused(error)) throw error;
        }
      }
      const input = document.createElement('input');
      input.type = 'file';
      if (accept?.length) input.accept = accept.join(',');
      return new Promise((done) => {
        input.addEventListener('change', () => {
          const file = input.files?.[0];
          done(file ? { name: file.name, type: file.type, read: async () => file } : null);
        });
        input.addEventListener('cancel', () => done(null));
        input.click();
      });
    },
    saveAs: pickers().showSaveFilePicker
      ? async (name) => {
          try {
            return fromHandle(await pickers().showSaveFilePicker!.call(globalThis, { suggestedName: name }));
          } catch (error) {
            if (calledOff(error)) return null;
            if (!refused(error)) throw error;
            return { name, read: () => Promise.reject(new Error(`"${name}" was downloaded, and a browser cannot read a download back: pick it again from this computer.`)), write: async (content) => downloaded(name, content) };
          }
        }
      : undefined,
    download: downloaded,
  };
}

function downloaded(name: string, content: Blob): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}
