// What a person made, kept in this browser between visits, or only while the page is open where the browser refuses (a
// sandboxed frame, a private window, a full disk). The app says which to the person: `lasting`.

/** A place to keep text by name. */
export interface Kept {
  /** What was written under `key`, or null. */
  read(key: string): string | null;
  write(key: string, value: string): void;
  /** It is there on the next visit; false where it lives only as long as the page. */
  lasting: boolean;
}

/**
 * What a person made, kept in the browser between visits: a small store of text by name.
 * @part
 * @also keep the person's work, save in the browser, remember between visits, persist, local storage, autosave
 * @use const kept = keptStore();
 *   kept.write('shop.work', JSON.stringify(work));
 *   const was = kept.read('shop.work');
 *   if (!kept.lasting) say('What you make here is gone when the page is closed.');
 */
export function keptStore(): Kept {
  try {
    const storage = window.localStorage;
    storage.setItem('moonglass.probe', '1');
    storage.removeItem('moonglass.probe');
    return {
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
    return { read: (key) => memory.get(key) ?? null, write: (key, value) => void memory.set(key, value), lasting: false };
  }
}
