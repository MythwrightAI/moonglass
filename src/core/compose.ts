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
  for (const tag of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(tag[0]);
    const said = src?.[1] ?? src?.[2] ?? src?.[3];
    if (said?.trim()) found.push(said.trim().replace(/&amp;/g, '&'));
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
