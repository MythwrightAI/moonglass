// A page or a picture previewed whole in a box (moonglass-142, decision 0177), its rules pure: how a framed page says how
// large it is, the size it is laid out at so that all of it is seen, how it is scaled into the box, and which of several
// choices is previewed. The page is in a frame of no origin, so it measures itself and says so; in the host's word:
//
//   to the page    { <word>: 'size' }                                           hello: say it again
//   from the page  { <word>: 'size', took: [w, h], room: [w, h], screen?: true }  to window.parent, target '*'
//
// `took` is what it takes and `room` what it was laid out in: a word from a room it is no longer in is no news. `screen`
// says it is a whole screen (an editor), laid out as one and never squeezed into the box. The page's side is
// `bridgeSize`, or `sizeScript` for a page that cannot bundle it.

import { atBodyEnd, framedPage } from './framed.ts';
import { withPaletteScript } from './framepalette.ts';

/** A page or picture to preview. */
export interface PreviewPage {
  /** Its name: the same one is loaded once and kept. */
  id: string;
  /** Where it is loaded from, or the page itself (the kit's policy put ahead of it); neither, it has not been made yet. */
  src?: string;
  html?: string;
  /** `src` is a picture, not a page. */
  picture?: boolean;
  /** What it is, said to a screen reader. */
  label?: string;
  /** A whole screen, laid out at that size and scaled into the box; a page may say it is one itself. */
  screen?: boolean;
}

export interface Size {
  w: number;
  h: number;
}

/** The size a whole screen is laid out at: a laptop's window. */
export const PREVIEW_SCREEN: Readonly<Size> = { w: 1440, h: 900 };
/** The largest size a page is believed to take. */
export const PREVIEW_MOST = 20_000;

/** What has been found of a page so far; begun again when its box changes. */
export interface Fitting {
  /** The size it is laid out at; none while it fills the box. */
  size?: Size;
  /** The room the last answer was made from: a word from that room, come late, is no news. */
  from?: Size;
  tries: number;
}

export const UNFITTED: Fitting = { tries: 0 };
/** How often a page is given more room before the size it says is taken as it is. */
const TRIES = 5;
const near = (a: Size | undefined, b: Size) => Boolean(a) && Math.abs(a!.w - b.w) <= 1 && Math.abs(a!.h - b.h) <= 1;

/**
 * What a page said (`took`, laid out in `room`) makes of what was known; the same object where nothing changes. A page
 * taller than its room is given more of the box's own shape, wider as well as taller, so one that can lay itself out wide
 * does and its words stay larger: by the root of what is over at first, since its height falls as its width grows, then by
 * all of it. One wider than its room has a width of its own, and is laid out at the size it says.
 */
export function refitted(was: Fitting, took: Size, room: Size): Fitting {
  const placed = near(was.size, room);
  if (was.size && !placed && near(was.from, room)) return was;
  const over = { w: took.w > room.w + 1, h: took.h > room.h + 1 };
  if (!over.w && !over.h) return placed || !was.size ? was : { tries: 0 };
  if (over.h && !over.w && was.tries < TRIES) {
    const beyond = took.h / room.h;
    const by = was.tries < 2 ? Math.sqrt(beyond) : beyond * 1.01;
    return { size: { w: Math.round(room.w * by), h: Math.round(room.h * by) }, from: room, tries: was.tries + 1 };
  }
  return near(was.size, took) ? was : { size: { w: took.w, h: took.h }, from: room, tries: was.tries };
}

/** Where a thing `natural` large stands in a box, whole, centred and never larger than it is. */
export function scaledInto(box: Size, natural: Size): { by: number; left: number; top: number } {
  const by = Math.min(1, box.w / natural.w || 0, box.h / natural.h || 0);
  return { by, left: (box.w - natural.w * by) / 2, top: (box.h - natural.h * by) / 2 };
}

/** The hello a host says to the page in its frame: the page says its size again. */
export const sizeHello = (word: string): Record<string, unknown> => ({ [word]: 'size' });

const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const pair = (value: unknown, least: number): Size | null => (Array.isArray(value) && value.length === 2 && value.every((one) => typeof one === 'number' && Number.isFinite(one) && one >= least && one <= PREVIEW_MOST) ? { w: value[0] as number, h: value[1] as number } : null);

/** What a page said of its size, in the word and held to its shape; null for anything else, and from a frame with no room. */
export function sizeHeard(data: unknown, word: string): { took: Size; room: Size; screen: boolean } | null {
  if (!plain(data) || data[word] !== 'size') return null;
  const [took, room] = [pair(data.took, 1), pair(data.room, 1)];
  return took && room ? { took, room, screen: data.screen === true } : null;
}

/**
 * The page's side, wired: it says its size as it loads, as its room changes, and a moment after what is in it changes;
 * returns what stops it. A part nearly as tall as the window that hides what is past it (a page laid out in `vh`) counts
 * with all it holds. Whole in itself (it names nothing outside its body), so `sizeScript` can write it into a page.
 */
export function bridgeSize(word: string, screen = false): () => void {
  const doc = document;
  const view = window;
  if (view.parent === view) return () => {};
  const root = doc.documentElement;
  let last = '';
  let later: ReturnType<typeof setTimeout> | null = null;
  const measure = () => {
    // Seen whole, it is never scrolled, and a scrollbar would take of its width.
    root.style.overflow = 'hidden';
    if (doc.body) doc.body.style.overflow = 'hidden';
    const [w, h] = [view.innerWidth, view.innerHeight];
    let tall = root.scrollHeight;
    let wide = root.scrollWidth;
    if (doc.body && h) {
      // The body hides what is past it too, so what is wider than it is found of the body, not of the page.
      const past = doc.body.scrollWidth - doc.body.clientWidth;
      if (past > 1) wide = Math.max(wide, Math.ceil(doc.body.getBoundingClientRect().width) + past);
      for (const one of [doc.body, ...doc.body.querySelectorAll('*')].slice(0, 3000)) {
        const more = one.scrollHeight - one.clientHeight;
        if (more < 2 || one.clientHeight < h * 0.8) continue;
        const at = one.getBoundingClientRect();
        if (at.bottom < h * 0.9) continue;
        const over = getComputedStyle(one).overflowY;
        if (over === 'hidden' || over === 'clip' || ((over === 'auto' || over === 'scroll') && at.width >= w * 0.9)) tall = Math.max(tall, Math.ceil(at.top + one.scrollHeight + Math.max(0, h - at.bottom)));
      }
    }
    return { took: [wide, tall], room: [w, h] };
  };
  const say = (always: boolean) => {
    const said = measure();
    const now = JSON.stringify(said);
    if (!always && now === last) return;
    last = now;
    view.parent.postMessage({ [word]: 'size', ...said, ...(screen ? { screen: true } : {}) }, '*');
  };
  const soon = () => {
    later ??= setTimeout(() => ((later = null), say(false)), 200);
  };
  const watch = new MutationObserver(soon);
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null;
  const loaded = () => {
    say(true);
    if (!doc.body) return;
    watch.observe(doc.body, { childList: true, subtree: true, characterData: true });
    sizes?.observe(doc.body);
  };
  const resized = () => say(true);
  const heard = (event: MessageEvent) => {
    const asked = event.data as Record<string, unknown> | null;
    if (event.source === view.parent && asked && typeof asked === 'object' && asked[word] === 'size' && !('took' in asked)) say(true);
  };
  if (doc.readyState === 'complete') loaded();
  else view.addEventListener('load', loaded, { once: true });
  view.addEventListener('resize', resized);
  view.addEventListener('message', heard);
  return () => {
    if (later) clearTimeout(later);
    watch.disconnect();
    sizes?.disconnect();
    view.removeEventListener('load', loaded);
    view.removeEventListener('resize', resized);
    view.removeEventListener('message', heard);
  };
}

/** The page's side as a script to write into a page that cannot bundle it, in the word. */
export function sizeScript(word: string, screen = false): string {
  return `<script>(${bridgeSize.toString()})(${JSON.stringify(word).replace(/</g, '\\u003c')}, ${screen});</script>`;
}

/** A page with the page's side written in at its end. */
export function withSizeScript(html: string, word: string, screen = false): string {
  return atBodyEnd(html, sizeScript(word, screen));
}

/** A page given as `html` as its frame is handed it, and what it was made from. */
export interface Written {
  from: readonly [html: string, word: string, screen: boolean | undefined, policy: string | undefined];
  srcdoc: string;
}

/** The page written for its frame: what `was` made where nothing it was made from changed, so it is made once. */
export function writtenPage(was: Written | undefined, html: string, word: string, screen: boolean | undefined, policy: string | undefined): Written {
  const from: Written['from'] = [html, word, screen, policy];
  if (was && was.from.every((one, i) => one === from[i])) return was;
  return { from, srcdoc: framedPage(withSizeScript(withPaletteScript(html, word), word, screen), policy) };
}

/** A choice that may have a page of its own. */
export interface PreviewOption {
  id: string;
  label: string;
  page?: PreviewPage;
  disabled?: boolean;
}

/**
 * What is previewed, and whose it is: the choice last looked at, which stays until another is, so the pointer can go into
 * the preview; before any is, the last chosen that has a page; else the question's own page; else the first choice's with
 * one, which is not chosen by it. One looked at with no page of its own shows the question's, where there is one.
 */
export function previewOf(options: readonly PreviewOption[], own: PreviewPage | null, looked: string | null, chosen: readonly string[]): { page: PreviewPage | null; of: string | null } {
  const paged = (id: string | undefined) => options.find((one) => one.id === id && one.page) ?? null;
  const at = chosen.filter((id) => paged(id)).at(-1);
  const resting = paged(at) ?? (own ? null : (options.find((one) => one.page) ?? null));
  const seen = options.some((one) => one.id === looked) ? (paged(looked ?? undefined) ?? (own ? null : resting)) : resting;
  return seen ? { page: seen.page!, of: seen.id } : { page: own, of: null };
}

/** Whether a pointer that moved by `(dx, dy)` is on its way to the preview rather than along the choices. */
export function towardsPreview(dx: number, dy: number, preview: 'left' | 'right' | 'above' | 'below'): boolean {
  const way = { left: -dx, right: dx, above: -dy, below: dy }[preview];
  return way > Math.abs(preview === 'left' || preview === 'right' ? dy : dx);
}

/** How a page's loading stands. One that loads and never says its size holds the browser's error page. */
export interface PreviewLoad {
  state: 'loading' | 'shown' | 'failed';
  /** Which asking for it this is: a new one is a new request. */
  asked: number;
  /** Whether it was tried again by itself already. */
  retried: boolean;
}

export const LOADING: PreviewLoad = { state: 'loading', asked: 0, retried: false };
/** How long a page may take to load, and how long one that has loaded has to say its size. */
export const PREVIEW_LOAD_MS = 12_000;
export const PREVIEW_SAY_MS = 2_500;

/** What becomes of a load: shown as it says so, tried again once by itself as it does not, then failed; `retry` by hand. */
export function loadAfter(was: PreviewLoad, what: 'shown' | 'missed' | 'retry'): PreviewLoad {
  if (what === 'shown') return was.state === 'shown' ? was : { ...was, state: 'shown' };
  if (what === 'retry') return { state: 'loading', asked: was.asked + 1, retried: false };
  if (was.state !== 'loading') return was;
  return was.retried ? { ...was, state: 'failed' } : { state: 'loading', asked: was.asked + 1, retried: true };
}
