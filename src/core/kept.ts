// What a person made, kept in this browser between visits, or only while the page is open where the browser refuses (a
// sandboxed frame, a private window, a full disk). The app says which to the person: `lasting`.

/** A place to keep text by name. */
export interface Kept {
  /** What was written under `key`, or null. */
  read(key: string): string | null;
  write(key: string, value: string): void;
  /** It is there on the next visit; false where it lives only as long as the page. */
  lasting: boolean;
  /** Hear other windows until the returned function is called. Older app stores may omit this. */
  listen?(heard: (key: string, value: string) => void): () => void;
}

export interface SharedKept extends Kept {
  listen: NonNullable<Kept['listen']>;
}

/** An app's server connection. Update the readable snapshot before dispatching each
 * message. Carry the sending window's stamp unchanged, including on echoes. */
export interface KeptStream {
  read(key: string): string | null;
  write(key: string, value: string, from: string): void;
  listen(heard: (key: string, value: string, from: string) => void): () => void;
}

// One stamp per page, even when two panels connect separately to the stream.
let pageStamp: string | undefined;

/**
 * What a person made, kept in the browser between visits: a small store of text by name.
 * @part
 * @also keep the person's work, save in the browser, remember between visits, persist, local storage, autosave, share between windows
 * @use const kept = keptStore();
 *   kept.write('shop.work', JSON.stringify(work));
 *   const stop = kept.listen((key, value) => { if (key === 'shop.work') show(value); });
 *   const was = kept.read('shop.work');
 *   if (!kept.lasting) say('What you make here is gone when the page is closed.');
 */
export function keptStore(stream?: KeptStream): SharedKept {
  if (stream) {
    const sender = pageStamp ??= crypto.getRandomValues(new Uint32Array(4)).join('-');
    return {
      lasting: true,
      read: key => stream.read(key),
      write: (key, value) => stream.write(key, value, sender),
      listen: heard => stream.listen((key, value, from) => {
        if (from !== sender) heard(key, value);
      }),
    };
  }
  try {
    const storage = window.localStorage;
    const probe = 'moonglass.probe';
    if (storage.getItem(probe) === null) {
      storage.setItem(probe, '1');
      storage.removeItem(probe);
    }
    return {
      listen: heard => {
        const changed = (event: StorageEvent) => {
          if (event.storageArea === storage && event.key !== null && event.key !== probe && event.newValue !== null)
            heard(event.key, event.newValue);
        };
        window.addEventListener('storage', changed);
        return () => window.removeEventListener('storage', changed);
      },
      read: (key) => {
        try {
          return storage.getItem(key);
        } catch {
          return null;
        }
      },
      write: (key, value) => {
        try {
          storage.setItem(key, value);
        } catch {
          /* full, or taken away since: it lives as long as the page */
        }
      },
      lasting: true,
    };
  } catch {
    const memory = new Map<string, string>();
    return { read: (key) => memory.get(key) ?? null, write: (key, value) => void memory.set(key, value), listen: () => () => {}, lasting: false };
  }
}
