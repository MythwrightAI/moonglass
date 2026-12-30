// A page that is not the app's, shown in a frame of no origin (gap 137, decision 0149): the rules, pure. The page is
// the app's to read (moon glass fetches nothing and holds no authority); the kit puts a policy ahead of it, so it may
// reach nothing over the network, and hears only the two things such a page may say back: that it is ready to be told
// the reader's colours, and how tall it is.

/**
 * What a framed page may load, as a content policy: its own scripts and styles, the script addresses the app names
 * (a library served beside it), pictures, sounds and fonts it carries itself, and nothing over the network.
 */
export function framePolicy(scripts: readonly string[] = []): string {
  const kept = scripts.filter((one) => /^[a-z][a-z0-9+.-]*:\/\/[^\s;'"]+$/i.test(one));
  return [
    "default-src 'none'",
    `script-src 'unsafe-inline'${kept.map((one) => ` ${one}`).join('')}`,
    "style-src 'unsafe-inline'",
    'img-src data: blob:',
    'media-src data: blob:',
    'font-src data:',
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ');
}

/** What a frame of no origin may let its page do beyond its scripts (gap 290): send a form, open a dialog, a window. */
export type FrameMay = 'forms' | 'modals' | 'popups';
export const FRAME_MAY: readonly FrameMay[] = ['forms', 'modals', 'popups'];

/**
 * The sandbox a framed page is held in: its scripts always, and what the app lets it beyond them, in one order, a word
 * that is none of the three left out. Never its own origin: whatever is let, it reaches nothing of the page round it.
 */
export function frameSandbox(may: readonly string[] = []): string {
  return ['allow-scripts', ...FRAME_MAY.filter((one) => may.includes(one)).map((one) => `allow-${one}`)].join(' ');
}

/** The page as its frame is handed it: the policy ahead of it, written so no quote in it ends the attribute. */
export function framedPage(html: string, policy: string = framePolicy()): string {
  const said = policy.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="${said}">${html}`;
}

/**
 * A page with a script written right before its last `</body>`, however that is cased, or at its end where it has none.
 * Found in the page itself: a copy made small is longer than the page, by one for each `İ` in it.
 */
export function atBodyEnd(html: string, script: string): string {
  let at = html.length;
  for (const found of html.matchAll(/<\/body>/gi)) at = found.index;
  return html.slice(0, at) + script + html.slice(at);
}

/**
 * A page with a script written ahead of all of its own: after its doctype, `<html>`, `<head>` and the `<meta>`s and
 * title that open it (its character set and any policy stay first), whichever of them it has; at its very start where it
 * has none.
 * Only what opens the page is looked at, so words in it that look like a tag are never taken for one.
 */
export function atPageStart(html: string, script: string): string {
  let at = 0;
  const take = (one: RegExp): boolean => {
    one.lastIndex = at;
    const found = one.exec(html);
    if (found) at += found[0].length;
    return found !== null;
  };
  // Space and comments, each comment read in one way only: many in a row would else be tried in every grouping.
  const skip = () => {
    for (;;) {
      take(/\s*/y);
      const end = html.startsWith('<!--', at) ? html.indexOf('-->', at + 2) : -1;
      if (end < 0) return;
      at = end + 3;
    }
  };
  skip();
  take(/<!doctype[^>]*>/iy);
  skip();
  take(/<html(?:\s[^>]*)?>/iy);
  skip();
  take(/<head(?:\s[^>]*)?>/iy);
  for (;;) {
    const from = at;
    skip();
    if (take(/<meta\s(?:"[^"]*"|'[^']*'|[^'">])*>/iy) || take(/<title(?:\s[^>]*)?>[^<]*<\/title\s*>/iy)) continue;
    return html.slice(0, from) + script + html.slice(from);
  }
}

/** What a framed page said, where it is one of the two things it may say, as this page `id`: ready, or its height. */
export interface FrameSaid {
  ready: boolean;
  /** Its height, at least 40 and at most `tallest`, in whole pixels up; null where it said none. */
  height: number | null;
}

/** What a message from a framed page says, or null where it is none of its, or says nothing it may. */
export function frameSaid(data: unknown, id: string, tallest: number): FrameSaid | null {
  if (!data || typeof data !== 'object') return null;
  const told = data as { view?: unknown; ready?: unknown; height?: unknown };
  if (told.view !== id) return null;
  const ready = told.ready === true;
  const height = typeof told.height === 'number' && Number.isFinite(told.height) ? Math.max(40, Math.min(Math.ceil(told.height), Math.max(40, tallest))) : null;
  return ready || height !== null ? { ready, height } : null;
}
