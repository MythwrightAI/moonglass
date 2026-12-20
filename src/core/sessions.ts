import type { Stands } from './stands.ts';

/** The app supplies the words for the time and the names. An id is unique within its app. */
export interface ChatSession {
  id: string;
  appId: string;
  app: string;
  title: string;
  answers: string;
  lastUsed: string;
  running: boolean;
}

export interface SessionSource {
  appId: string;
  /** This app's sessions, in display order. Replace the snapshot when it changes. */
  rows: readonly ChatSession[];
  stands?: Stands;
  again?: () => void;
  /** Supply only when allowed. Return all matching sessions (including this app's), in display order.
   * Keep this function stable until the underlying search or its data changes. */
  everywhere?: (words: string) => Promise<readonly ChatSession[]>;
}

export function sessionSearch(source: SessionSource, typed: string, everywhere: false): ChatSession[];
export function sessionSearch(source: SessionSource, typed: string, everywhere: true): ChatSession[] | Promise<readonly ChatSession[]>;
export function sessionSearch(source: SessionSource, typed: string, everywhere: boolean) {
  const words = typed.trim();
  if (everywhere && source.everywhere) return words ? source.everywhere(words) : [];
  const terms = words.toLowerCase().split(/\s+/);
  return source.rows.filter(row => {
    if (row.appId !== source.appId) return false;
    const text = (row.title + ' ' + row.answers).toLowerCase();
    return terms.every(term => text.includes(term));
  });
}
