// A composer's rules, pure: what a key does, whether there is anything to send, what a paste brings to attach, what
// a pasted file with no name is called, and how a file's size reads. Ported as a contract from Mythwright's channel
// composer (`ui/src/pasted.ts`, `ui/src/fitted.ts`, `ui/src/views/composer.tsx`), which is read only.
//
// Browsers differ in what they hand over when a picture is copied: some as a file, some as an item of the
// clipboard, some both, and some only as the HTML of the page it was on. Nothing is fetched for a paste: a picture
// on the clipboard only as the address of somebody's page is not there to attach.

/** What a key in the composer's field does. */
export type ComposerKey = 'send' | 'newline' | 'blur' | null;

/**
 * Enter sends and Shift+Enter makes a new line; Ctrl or Cmd with Enter sends too. Esc lets the field go. A key
 * pressed while an input method is composing a character is the input method's.
 */
export function keyOf(key: string, held: { shift?: boolean; ctrl?: boolean; meta?: boolean; composing?: boolean }): ComposerKey {
  if (held.composing) return null;
  if (key === 'Escape') return 'blur';
  if (key !== 'Enter') return null;
  if (held.shift) return 'newline';
  return 'send';
}

/** Whether there is anything to send: words that are not only spaces, or something attached. */
export function canSend(text: string, files: readonly unknown[]): boolean {
  return text.trim().length > 0 || files.length > 0;
}

/** What is known of a file without reading it. */
export interface Like {
  name: string;
  type: string;
  size: number;
}

/** What a paste carried, as the page read it while the paste was being said. */
export interface Carried<F extends Like> {
  files: F[];
  /** Each item of the clipboard by its kind, and for one of kind `file` the file it is. */
  items: { kind: string; file: F | null }[];
  html: string;
  text: string;
}

/** What is done with a paste. */
export type Paste<F> =
  /** These are attached, and no text goes into the field. */
  | { take: 'files'; files: F[] }
  /** The pictures the HTML holds in itself (`data:` addresses) are attached, and no text goes in. */
  | { take: 'inline'; sources: string[] }
  /** The browser puts the text in as it would; `remote` where the HTML names a picture elsewhere, not here to attach. */
  | { take: 'text'; remote: boolean }
  | { take: 'nothing' };

const keyOfFile = (file: Like) => `${file.name}\n${file.type}\n${file.size}`;

/** Every file the paste carried, once: those it lists as files and those it lists as items are often the same. */
export function filesOf<F extends Like>(carried: Pick<Carried<F>, 'files' | 'items'>): F[] {
  const taken = [...carried.files];
  const counted = new Map<string, number>();
  for (const file of taken) counted.set(keyOfFile(file), (counted.get(keyOfFile(file)) ?? 0) + 1);
  for (const item of carried.items) {
    if (item.kind !== 'file' || !item.file) continue;
    const left = counted.get(keyOfFile(item.file)) ?? 0;
    if (left > 0) counted.set(keyOfFile(item.file), left - 1);
    else taken.push(item.file);
  }
  return taken;
}

/** The address of each picture the HTML holds, in order. */
export function picturesIn(html: string): string[] {
  const found: string[] = [];
  // Each `<img` up to its `>`, then on from there; one with no `>` after it is no picture, nor is any after it.
  const tag = /<img\b/gi;
  for (let at = tag.exec(html); at; at = tag.exec(html)) {
    const end = html.indexOf('>', tag.lastIndex);
    if (end < 0) break;
    const src = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(html.slice(at.index, end + 1));
    const said = src?.[1] ?? src?.[2] ?? src?.[3];
    if (said?.trim()) found.push(said.trim().replace(/&amp;/g, '&'));
    tag.lastIndex = end + 1;
  }
  return found;
}

/** Whether an address is a picture held in itself. */
export const isInline = (src: string): boolean => /^data:image\/[\w.+-]+[;,]/i.test(src);

/** What is done with a paste that carried this. */
export function pasteOf<F extends Like>(carried: Carried<F>): Paste<F> {
  const files = filesOf(carried);
  if (files.length > 0) return { take: 'files', files };
  const pictures = picturesIn(carried.html);
  const sources = pictures.filter(isInline);
  if (sources.length > 0) return { take: 'inline', sources };
  const remote = pictures.length > 0;
  if (remote || carried.text !== '') return { take: 'text', remote };
  return { take: 'nothing' };
}

/** The line said under the field for a paste, where one is: what was not there to be attached. */
export function pasteSaid(paste: Paste<unknown>): string | null {
  if (paste.take === 'text' && paste.remote) return 'The picture itself was not on the clipboard: copy it with Copy image to attach it.';
  if (paste.take === 'nothing') return 'Nothing came with that paste: the clipboard held no picture, file or text.';
  return null;
}

/** The picture a `data:` address holds, as its kind and bytes; nothing where it is no picture or cannot be read. */
export function dataOf(src: string): { type: string; bytes: Uint8Array } | null {
  const at = /^data:(image\/[\w.+-]+)((?:;[\w-]+=[^;,]*)*)(;base64)?,(.*)$/is.exec(src.trim());
  if (!at) return null;
  const [, type, , base64, body] = at;
  try {
    if (base64) {
      const binary = atob(body!.replace(/\s+/g, ''));
      return { type: type!.toLowerCase(), bytes: Uint8Array.from(binary, (one) => one.charCodeAt(0)) };
    }
    return { type: type!.toLowerCase(), bytes: new TextEncoder().encode(decodeURIComponent(body!)) };
  } catch {
    return null;
  }
}

const ENDINGS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/x-icon': 'ico' };
const endingOf = (type: string) => ENDINGS[type.toLowerCase()] ?? (type.toLowerCase().split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'bin');
const UNNAMED = /^(?:|image|images|blob|untitled|clipboard|clipboard image|unknown|file)$/i;
const two = (figure: number) => String(figure).padStart(2, '0');

/** What a pasted file is called: its own name where it has one worth keeping, else `pasted-` and when. */
export function pastedName(name: string, type: string, at: Date): string {
  const dot = name.lastIndexOf('.');
  const stem = (dot > 0 ? name.slice(0, dot) : name).trim();
  if (!UNNAMED.test(stem)) return name;
  return `pasted-${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}.${endingOf(type)}`;
}

/** A file's size as a person reads it. */
export function sizeSaid(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Whether a file is a picture the browser shows, to be drawn as a thumbnail. */
export const isPicture = (type: string): boolean => /^image\/(png|jpeg|gif|webp|avif|svg\+xml)$/i.test(type);

/** How a field growing with its words is fitted: only taller where words were added, else measured afresh. */
export function fitWay(length: number, was: number): 'grown' | 'anew' {
  return was >= 0 && length > was ? 'grown' : 'anew';
}

/** A glass composer's words and line, in whole pixels, so one line's box is 38 px at any device ratio. */
export const GLASS_SIZE = 17;
export const GLASS_LINE = 26;

/**
 * How far below a line's middle a font draws the middle of its lower-case letters (half its x-height above the
 * baseline), in whole pixels, from its ascent, descent and x-height: a field's padding is moved by it, so the letters
 * sit on the middle whatever the font (one centres them, another, as on Windows, sets them low).
 */
export function letterShift(ascent: number, descent: number, xHeight: number, line = GLASS_LINE): number {
  const baseline = (line - (ascent + descent)) / 2 + ascent;
  return Math.round(baseline - xHeight / 2 - line / 2);
}

/** What a composer offers as a word is typed after `@` (people, agents) or `/` (commands): what is put in its place. */
export interface Offer {
  id: string;
  label: string;
  /** What replaces the trigger and the words typed after it, a space following. */
  insert: string;
  /** A second line, quieter (an agent's role, a command's key). */
  hint?: string;
}

/**
 * The word being typed at the caret that asks for offers (decision 0029): one starting with a trigger (`@`, `/`) at the
 * start of the text or after a space, the caret in it, no space typed since. Null where there is none.
 */
export function triggerAt(text: string, caret: number, triggers: readonly string[] = ['@', '/']): { trigger: string; query: string; start: number } | null {
  const before = text.slice(0, caret);
  const start = Math.max(before.lastIndexOf(' '), before.lastIndexOf('\n')) + 1;
  const word = before.slice(start);
  const trigger = triggers.find((one) => word.startsWith(one));
  if (!trigger) return null;
  // A slash asks for a command only at the very start (a path or a fraction later in the text does not).
  if (trigger === '/' && start !== 0) return null;
  return { trigger, query: word.slice(trigger.length), start };
}

/** The text with the word from `start` to the caret replaced by `insert` and a space, and where the caret goes. */
export function completeWith(text: string, start: number, caret: number, insert: string): { text: string; caret: number } {
  const after = text.slice(caret).replace(/^\S*/, '');
  const put = `${insert} `;
  return { text: text.slice(0, start) + put + after.replace(/^ /, ''), caret: start + put.length };
}

/**
 * Up and Down through what was sent (`sent`, oldest first) from the field: Up with the field empty, or at what was
 * recalled, goes to the one before; Down to the one after, then empty. Null where the key is the field's own.
 */
export function recallStep(sent: readonly string[], at: number | null, key: string, text: string): { at: number | null; text: string } | null {
  if (!sent.length) return null;
  const recalled = at !== null && text === sent[at];
  if (key === 'ArrowUp' && (text === '' || recalled)) {
    const to = at === null ? sent.length - 1 : Math.max(0, at - 1);
    return { at: to, text: sent[to]! };
  }
  if (key === 'ArrowDown' && recalled) return at! + 1 < sent.length ? { at: at! + 1, text: sent[at! + 1]! } : { at: null, text: '' };
  return null;
}

/** Who is typing, said as a person would: "Ada is typing…", "Ada and Lin are typing…", "Several people are typing…". */
export function typingSaid(names: readonly string[]): string {
  if (!names.length) return '';
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]} are typing…`;
  return 'Several people are typing…';
}

/** A sent message's way: drawn at once, faint, while it is sending; as itself once sent. A refused one leaves. */
export interface Outgoing {
  id: number;
  text: string;
  state: 'sending' | 'sent';
}

/** What was sent and how far it has got: each drawn at once, faint, never sent twice, its words back if refused. */
export class Outbox {
  list: Outgoing[] = [];
  private next = 1;

  /** Something sent: drawn at once, sending. Its id; nothing is added for words already on their way. */
  add(text: string): number | null {
    if (this.list.some((one) => one.state === 'sending' && one.text === text)) return null;
    const id = this.next++;
    this.list = [...this.list, { id, text, state: 'sending' }];
    return id;
  }

  /** It arrived. */
  sent(id: number): void {
    this.list = this.list.map((one) => (one.id === id ? { ...one, state: 'sent' } : one));
  }

  /** It was refused: it leaves the list, and its words are handed back, for the field to hold again. */
  refuse(id: number): string | null {
    const one = this.list.find((item) => item.id === id);
    if (!one) return null;
    this.list = this.list.filter((item) => item.id !== id);
    return one.text;
  }
}
