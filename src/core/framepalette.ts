// A framed page's palette (moonglass-102): the page says the colours it is drawn with, and takes a change to one, by
// messages; the host never reaches in. The colours are CSS variables on the page's :root, named in its head in one line:
//
//   <meta name="palette" content="background: --bg; panel: --panel --panel-solid; text: --text; accent: --accent">
//
// each colour a name and the variables that hold it. The protocol, in the host's word (its id, given as data, as
// `bridgeSim`'s is):
//
//   to the page    { <word>: 'palette' }                              hello: answer with the palette
//                  { <word>: 'palette', set: { <name>: <colour> } }   the colours set, whole; a name left out goes back
//   from the page  { <word>: 'palette', palette: [{ name, vars, value, alpha }] }   to window.parent, target '*'
//
// `value` is the colour as the page made it, in hex, and `alpha` its transparency (1 for none). A colour set as six-digit
// hex keeps each variable's own transparency, so a panel's glass and a line's faintness stay; one with its own (eight
// digits, or rgba) is taken whole. The page's side (`bridgePalette`, or `paletteScript` for a page that cannot bundle
// it) hears only its parent, reads only its own document and fetches nothing. The host's side is the pure part here
// (`paletteHello`, `paletteSet`, `paletteHeard`) and `useFramePalette` and `PaletteBar` in the preact layer.

import { atBodyEnd } from './framed.ts';

/** The meta's name a page says its palette in. */
export const PALETTE_META = 'palette';

/**
 * The kit's own colours as a palette: an app or template drawn with moon glass's tokens says this line. A name may hold
 * several variables: a colour and its solid twin, a line and its stronger one.
 */
export const KIT_PALETTE = 'background: --mg-bg; panel: --mg-panel --mg-panel-solid; raised: --mg-raised --mg-raised-solid; line: --mg-line --mg-line-strong; text: --mg-text; dim text: --mg-dim; accent: --mg-accent';

/** The most colours a palette says, and variables a colour names. */
export const MOST_COLOURS = 24;
export const MOST_VARS = 6;

/** One colour as a page declares it. */
export interface PaletteDeclared {
  name: string;
  vars: string[];
}

/** One colour as the page says it: as it made it, in hex, with its transparency (1 for none). */
export interface PaletteColour extends PaletteDeclared {
  value: string;
  alpha: number;
}

const VAR = /^--[A-Za-z0-9_-]{1,60}$/;
const HEX6 = /^#[0-9a-f]{6}$/;

/** A palette line read: `name: --var --var; …`, each part that is not one left out (the page's side reads it alike). */
export function readPalette(content: string): PaletteDeclared[] {
  const found: PaletteDeclared[] = [];
  for (const part of content.split(';')) {
    const at = part.indexOf(':');
    if (at < 1) continue;
    const name = part.slice(0, at).trim().slice(0, 40);
    const vars = part.slice(at + 1).trim().split(/\s+/).filter((one) => VAR.test(one)).slice(0, MOST_VARS);
    if (name && vars.length && found.length < MOST_COLOURS && !found.some((one) => one.name === name)) found.push({ name, vars });
  }
  return found;
}

/**
 * Whether a page's HTML says a palette. Each `<meta` is looked at up to its `>`, or to the end where there is none, and
 * the reading goes on after that: once through, whatever the page holds.
 */
export function saysPalette(html: string): boolean {
  const tag = /<meta\b/gi;
  while (tag.test(html)) {
    const end = html.indexOf('>', tag.lastIndex);
    if (/\bname=["']?palette["'\s>]/i.test(html.slice(tag.lastIndex, end < 0 ? html.length : end + 1))) return true;
    if (end < 0) break;
    tag.lastIndex = end + 1;
  }
  return false;
}

/** A page with its palette said in its head, where it says none. */
export function withPalette(html: string, content: string): string {
  if (saysPalette(html)) return html;
  const meta = `<meta name="${PALETTE_META}" content="${content.replace(/[<&"]/g, (c) => (c === '<' ? '&lt;' : c === '&' ? '&amp;' : '&quot;'))}">`;
  const at = html.search(/<\/head>/i);
  return at < 0 ? meta + html : `${html.slice(0, at)}${meta}\n${html.slice(at)}`;
}

/** The hello a host says to the page in its frame: the page answers with its palette. */
export const paletteHello = (word: string): Record<string, unknown> => ({ [word]: 'palette' });

/** The colours the host sets, whole, by name: a name left out goes back to the page's own. */
export const paletteSet = (word: string, colours: Readonly<Record<string, string>>): Record<string, unknown> => ({ [word]: 'palette', set: { ...colours } });

/** The palette a page said, in the word, held to its shape; `null` for anything else (an empty one is a palette). */
export function paletteHeard(data: unknown, word: string): PaletteColour[] | null {
  if (!data || typeof data !== 'object') return null;
  const one = data as Record<string, unknown>;
  if (one[word] !== 'palette' || !Array.isArray(one.palette)) return null;
  const found: PaletteColour[] = [];
  for (const said of one.palette.slice(0, MOST_COLOURS) as unknown[]) {
    const colour = (said ?? {}) as Record<string, unknown>;
    const vars = Array.isArray(colour.vars) ? colour.vars.filter((each): each is string => typeof each === 'string' && VAR.test(each)).slice(0, MOST_VARS) : [];
    if (typeof colour.name !== 'string' || !colour.name || colour.name.length > 40 || !vars.length || typeof colour.value !== 'string' || !HEX6.test(colour.value)) continue;
    if (found.some((each) => each.name === colour.name)) continue;
    const alpha = typeof colour.alpha === 'number' && colour.alpha >= 0 && colour.alpha <= 1 ? colour.alpha : 1;
    found.push({ name: colour.name, vars, value: colour.value, alpha });
  }
  return found;
}

/**
 * The page's side, wired: reads the palette its head says, answers its parent's hello with it (and says it once as the
 * page loads), and sets the colours its parent sends on :root, putting back the page's own for a name left out. Nothing
 * where the page says no palette. Returns what stops it. Whole in itself (it names nothing outside its body), so
 * `paletteScript` can write it into a page as it is.
 */
export function bridgePalette(word: string): () => void {
  const doc = document;
  const meta = doc.querySelector('meta[name="palette"]');
  if (!meta || window.parent === window) return () => {};
  const declared: { name: string; vars: string[] }[] = [];
  for (const part of (meta.getAttribute('content') || '').split(';')) {
    const at = part.indexOf(':');
    if (at < 1) continue;
    const name = part.slice(0, at).trim().slice(0, 40);
    const vars = part.slice(at + 1).trim().split(/\s+/).filter((one) => /^--[A-Za-z0-9_-]{1,60}$/.test(one)).slice(0, 6);
    if (name && vars.length && declared.length < 24 && !declared.some((one) => one.name === name)) declared.push({ name, vars });
  }
  if (!declared.length) return () => {};
  const root = doc.documentElement;
  // The page's own inline values of the variables set, put back as a name goes back; what is set now; each variable's
  // own transparency, as the page made it.
  const own = new Map<string, [string, string]>();
  const applied = new Map<string, string>();
  const alpha: Record<string, number> = {};
  const probe = (text: string) => {
    const span = doc.createElement('span');
    span.style.color = text;
    if (!span.style.color) return null;
    span.style.display = 'none';
    root.appendChild(span);
    const said = getComputedStyle(span).color;
    span.remove();
    const found = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(said);
    if (!found) return null;
    return { r: Number(found[1]), g: Number(found[2]), b: Number(found[3]), a: found[4] === undefined ? 1 : found[5] ? Number(found[4]) / 100 : Number(found[4]) };
  };
  const hex = (c: { r: number; g: number; b: number }) => '#' + [c.r, c.g, c.b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
  const putBack = (name: string) => {
    const was = own.get(name);
    if (!was) return;
    if (was[0]) root.style.setProperty(name, was[0], was[1]);
    else root.style.removeProperty(name);
  };
  const made = () => {
    for (const name of applied.keys()) putBack(name);
    const style = getComputedStyle(root);
    const out: { name: string; vars: string[]; value: string; alpha: number }[] = [];
    for (const one of declared) {
      for (const name of one.vars) alpha[name] = probe(style.getPropertyValue(name).trim())?.a ?? 1;
      const colour = probe(style.getPropertyValue(one.vars[0]!).trim());
      if (colour) out.push({ name: one.name, vars: one.vars, value: hex(colour), alpha: Math.round(colour.a * 1000) / 1000 });
    }
    for (const [name, value] of applied) root.style.setProperty(name, value, 'important');
    return out;
  };
  const set = (colours: Record<string, unknown>) => {
    if (!Object.keys(alpha).length) made();
    for (const name of applied.keys()) putBack(name);
    applied.clear();
    for (const one of declared) {
      const given = colours[one.name];
      if (typeof given !== 'string') continue;
      const colour = probe(given);
      if (!colour) continue;
      const opaque = /^#[0-9a-f]{6}$/i.test(given.trim());
      for (const name of one.vars) {
        if (!own.has(name)) own.set(name, [root.style.getPropertyValue(name), root.style.getPropertyPriority(name)]);
        const a = opaque ? (alpha[name] ?? 1) : colour.a;
        const value = a < 1 ? `rgba(${colour.r}, ${colour.g}, ${colour.b}, ${a})` : hex(colour);
        applied.set(name, value);
        root.style.setProperty(name, value, 'important');
      }
    }
  };
  const say = () => window.parent.postMessage({ [word]: 'palette', palette: made() }, '*');
  const heard = (event: MessageEvent) => {
    const asked = event.data;
    if (event.source !== window.parent || !asked || typeof asked !== 'object' || asked[word] !== 'palette' || 'palette' in asked) return;
    if (asked.set && typeof asked.set === 'object') set(asked.set);
    else say();
  };
  window.addEventListener('message', heard);
  if (doc.readyState === 'complete') say();
  else window.addEventListener('load', say, { once: true });
  return () => {
    window.removeEventListener('message', heard);
    window.removeEventListener('load', say);
  };
}

/** The page's side as a script to write into a page that cannot bundle it (one an agent wrote by hand), in the word. */
export function paletteScript(word: string): string {
  return `<script>(${bridgePalette.toString()})(${JSON.stringify(word).replace(/</g, '\\u003c')});</script>`;
}

/** A page with the page's side written in at its end, where it says a palette; as it was where it says none. */
export function withPaletteScript(html: string, word: string): string {
  return saysPalette(html) ? atBodyEnd(html, paletteScript(word)) : html;
}
