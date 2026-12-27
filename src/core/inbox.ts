// Inbox lines (decision 0055): what each line shows and does, as Mythwright's inbox has it (`ui/src/inbox.ts`,
// `views/inbox.tsx`, `docs/working/inbox.md`, *The inbox in the client*), none of which is depended on. A line is
// something addressed to the person: read on sight, saved, put away or done. The list holds still while it is
// pointed at, counting what arrives at its head, so nothing moves under the pointer. What the box holds and what each
// change does are the app's (an `InboxSource`); here are its rules, pure.

import type { SaysStands } from './stands.ts';

/** A line: what it is (`title`), what was said (`said`), who by and when, whether it was read and whether it is saved. */
export interface InboxLine {
  id: string;
  title: string;
  said?: string;
  from?: string;
  when?: string;
  /** Where it was said (a channel, a page), a faint line under its words in the side panel's look (gap 174). */
  where?: string;
  read?: boolean;
  saved?: boolean;
}

/** What may be done to lines: read or unread, saved or not, put away (kept, off the list) or done, and back again. */
export type InboxChange = 'read' | 'unread' | 'save' | 'unsave' | 'away' | 'done' | 'back';

/** A change's answer: done, or the sentence that refuses it. */
export type InboxAnswer = true | string;

/** A change asked and not yet answered. */
export interface InboxPending {
  ids: readonly string[];
  change: InboxChange;
}

/** What an app's answer comes to: done, or a sentence (a failed promise's message, or one said for it). */
export function inboxAnswer(said: unknown): InboxAnswer {
  if (said === true) return true;
  if (typeof said === 'string' && said.trim()) return said;
  if (said instanceof Error && said.message) return said.message;
  return 'That change was not made: try it again in a moment.';
}

/**
 * A line as it will be once the changes asked of it are made, while they are not yet answered: read or unread, saved
 * or not, and `going` where it is being put away or done (drawn going, and put back if it is refused).
 */
export function pendingLine(line: InboxLine, pending: readonly InboxPending[]): InboxLine & { going?: boolean } {
  let out: InboxLine & { going?: boolean } = line;
  for (const one of pending) {
    if (!one.ids.includes(line.id)) continue;
    if (one.change === 'read' || one.change === 'unread') out = { ...out, read: one.change === 'read' };
    else if (one.change === 'save' || one.change === 'unsave') out = { ...out, saved: one.change === 'save' };
    else if (one.change === 'away' || one.change === 'done') out = { ...out, going: true };
    else if (one.change === 'back') out = { ...out, going: false };
  }
  return out;
}

/** The box, as the app keeps it: its lines (those put away or done are not among them), and each change answered. */
export interface InboxSource extends SaysStands {
  lines(): readonly InboxLine[];
  /**
   * True where done, or a sentence where it is refused, said on the list; or a promise of either (decision 0065), the
   * line shown as it will be meanwhile and put back where the answer is a refusal, or the promise fails.
   */
  change(ids: readonly string[], change: InboxChange): InboxAnswer | Promise<InboxAnswer>;
  listen(heard: () => void): () => void;
}

/** How long a line is in sight before it is read (Mythwright's lines are read as they are seen). */
export const READ_DWELL_MS = 800;

/**
 * The lines in the order they are drawn: as they are, where nobody is pointing at the list; while it is pointed at,
 * as they were drawn (those taken away by somebody else left in their place, `gone`), and those that came meanwhile
 * counted at its head (`waiting`), so nothing moves under the pointer.
 */
export function heldOrder(shown: readonly string[], now: readonly string[], holding: boolean): { order: string[]; waiting: string[]; gone: string[] } {
  if (!holding) return { order: [...now], waiting: [], gone: [] };
  const there = new Set(now);
  const drawn = new Set(shown);
  return { order: [...shown], waiting: now.filter((one) => !drawn.has(one)), gone: shown.filter((one) => !there.has(one)) };
}

/** Of the lines in sight since when, those seen for `dwell` by `now`. */
export function seenLong(since: ReadonlyMap<string, number>, now: number, dwell = READ_DWELL_MS): string[] {
  return [...since].filter(([, at]) => now - at >= dwell).map(([id]) => id);
}

/**
 * Whether a line in sight is read by sight: one unread, and not marked unread by the person (which holds until it is
 * opened, or marked read again).
 */
export function readsBySight(line: Pick<InboxLine, 'read'>, markedUnread: boolean): boolean {
  return !line.read && !markedUnread;
}

/** Where a key moves along `count` lines from `at`: ↑ ↓, j k, Home, End; `null` for another key. */
export function inboxStep(count: number, at: number, key: string): number | null {
  if (count === 0) return null;
  const from = at < 0 ? -1 : at;
  if (key === 'ArrowDown' || key === 'j') return Math.min(count - 1, from + 1);
  if (key === 'ArrowUp' || key === 'k') return Math.max(0, from - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** The change a key asks of a line: `r` read or unread, `s` saved or not, `e` put away, `d` done; `null` for another. */
export function changeOfKey(key: string, line: Pick<InboxLine, 'read' | 'saved'>): InboxChange | null {
  if (key === 'r') return line.read ? 'unread' : 'read';
  if (key === 's') return line.saved ? 'unsave' : 'save';
  if (key === 'e') return 'away';
  if (key === 'd') return 'done';
  return null;
}

/** What a line's buttons may do: kept to come back to, put away, done. */
export type InboxAct = 'save' | 'away' | 'done';

/** A line's button: the change it asks, its name and key, its drawing (a `Glyph`'s name), filled where it is `on`. */
export interface InboxButton {
  change: InboxChange;
  label: string;
  key: string;
  mark: string;
  on: boolean;
}

const ACTS: Record<InboxAct, { label: string; key: string; mark: string }> = {
  save: { label: 'Save', key: 's', mark: 'bookmark' },
  away: { label: 'Put away', key: 'e', mark: 'cross' },
  done: { label: 'Done', key: 'd', mark: 'check' },
};

/**
 * The buttons a line has (moonglass-211): those the app names, else a bookmark and an × in a side panel, as Mythwright's,
 * and Done after them in a list. The keys do all three wherever the buttons stop.
 */
export function actsOf(line: Pick<InboxLine, 'saved'>, look: 'list' | 'side' = 'list', acts: readonly InboxAct[] = look === 'side' ? ['save', 'away'] : ['save', 'away', 'done']): InboxButton[] {
  return acts.map((act) => {
    const on = act === 'save' && Boolean(line.saved);
    return { change: on ? 'unsave' : act, ...ACTS[act], ...(on ? { label: 'Saved: no longer' } : {}), on };
  });
}

/** The most of a line its tip says: past it the tip would stand taller than a window. */
const WHOLE = 600;

/** All a line says in one piece, as its tip says it: who or what, where, and the words its row cuts. */
export function lineWhole({ title, where, said }: Pick<InboxLine, 'title' | 'where' | 'said'>): string {
  const all = `${title}${where ? ` in ${where}` : ''}${said ? `: ${said}` : ''}`;
  return all.length > WHOLE ? `${all.slice(0, WHOLE - 1).trimEnd()}…` : all;
}

/** What a change done is said as, in a toast. */
export function changeSaid(change: InboxChange, count: number): string {
  const lines = count === 1 ? 'A line' : `${count} lines`;
  const done: Record<InboxChange, string> = { read: 'marked read', unread: 'marked unread', save: 'saved', unsave: 'no longer saved', away: 'put away', done: 'done', back: 'back in the inbox' };
  return `${lines} ${done[change]}`;
}

/** What waits said at the list's head: nothing where nothing does. */
export function waitingSaid(count: number): string {
  return count === 0 ? '' : count === 1 ? '1 new line' : `${count} new lines`;
}

/** Matching lines stay visible until the search clears, without writing the app's fold preference. */
export function inboxFoot(open: boolean, words: string, matches: number) {
  const forced = words.trim() !== '' && matches > 0;
  return { open: open || forced, forced };
}

/** The first character tags the section. A transfer fades in its old place but only a new id counts. */
export function heldInbox(shown: readonly string[], now: readonly string[], holding: boolean) {
  const held = heldOrder(shown, now, holding);
  if (!held.waiting.length) return held;
  const known = new Set(shown.map(key => key.slice(1)));
  return { ...held, waiting: held.waiting.filter(key => !known.has(key.slice(1))) };
}
