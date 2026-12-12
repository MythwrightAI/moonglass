// File sources: the places an editor opens files from and saves them to, registered by name (`app.fileSources`,
// decision 0006). The local one (`localfiles.ts`) is built in; an extension adds another (Google Drive, Dropbox, a
// bucket) by registering one that keeps the same promises. The editor never knows which it is talking to.

import type { Named } from './registry.ts';

export interface FileEntry {
  /** The source's own id for it: a key it keeps, a Drive file's id, a path. */
  id: string;
  name: string;
  /** The id of the source it came from. */
  source: string;
  /** Its media type, where the source knows it. */
  type?: string;
  size?: number;
  /** When it was last changed, as an ISO 8601 time. */
  modified?: string;
  /** A folder: listed into (`list(entry.id)`), never opened. */
  folder?: boolean;
}

export interface Opened {
  entry: FileEntry;
  content: Blob;
}

export interface Saving {
  /** The file saved over, when it came from this source; none to make a new one. */
  entry?: FileEntry;
  name: string;
  type: string;
  content: Blob;
  /** The folder a new file is made in (a folder entry's id); the source's top where none is given. */
  folder?: string;
}

export interface FileSource extends Named {
  /** What a person calls it: "This computer", "Google Drive". */
  name: string;
  /**
   * `null` when it can be used now, else a sentence saying what to do first ("Connect Google Drive first"). A source
   * with nothing to do first leaves it out.
   */
  ready?(): string | null;
  /** Does what `ready` asked (signs in), where the source has a way; run from a person's press (a popup may open). */
  connect?(): Promise<void>;
  /** Hears it change (connected, signed out), for whoever shows it; the function handed back stops hearing. */
  listen?(heard: () => void): () => void;
  /** What is in a folder (its top where none is given). */
  list(folder?: string): Promise<FileEntry[]>;
  /** The person picks a file in the source's own picker; `null` if they called it off. Absent where there is none. */
  pick?(accept?: readonly string[]): Promise<FileEntry | null>;
  open(entry: FileEntry): Promise<Opened>;
  /** Saves over `entry`, or makes a new file; `null` if the person called it off. Absent for a source that only reads. */
  save?(saving: Saving): Promise<FileEntry | null>;
}

/** An opened file's content as text. */
export function textOf(opened: Opened): Promise<string> {
  return opened.content.text();
}

/** What saving `text` over an opened file (or as a new file named `name`) asks of its source. */
export function savingText(text: string, over: FileEntry | { name: string; type?: string; folder?: string }): Saving {
  const type = over.type || 'text/plain';
  const content = new Blob([text], { type });
  return 'source' in over ? { entry: over, name: over.name, type, content } : { name: over.name, type, content, folder: over.folder };
}
