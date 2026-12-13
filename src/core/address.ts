// Addresses (decision 0046): every view an editor shows has one, a path that names it by the names people know it by,
// with a query and, after a `#`, how it is shown (`/dealers/north/orders/SO-52004?from=/board#history`). A route is a
// pattern (`/dealers/:dealer`) registered by name; an address is read against every route, the most particular
// first, and written back from a route and its values. Ported as a contract from Mythwright's client (`address.ts`,
// `tab.ts`'s `addressOf` and `tabAt`, `inplace.ts`, `placeskept.ts`, `returned.ts`), none of which is depended on.
//
// Here too: a tab's walk (the addresses it showed, Back and Forward along them), the things left kept as they were
// (`parked`), which press opens a thing apart, a breadcrumb's trail, and each workspace's last set. Pure, so tested
// without a page.

/** A route's values, by the names its pattern gives them. */
export type Params = Record<string, string>;

/** An address read: its path, its query, and what follows its `#` (how the thing is shown). */
export interface Read {
  path: string;
  query: Params;
  at?: string;
}

/** A pattern's parts: a word that must be there, a value named (`:dealer`), or the rest of the path (`*rest`). */
type Part = { word: string } | { value: string } | { rest: string };

/** A pattern read into its parts: `/dealers/:dealer` is the word `dealers` and the value `dealer`. */
export function partsOf(pattern: string): Part[] {
  return pattern
    .split('/')
    .filter(Boolean)
    .map((one) => (one.startsWith(':') ? { value: one.slice(1) } : one.startsWith('*') ? { rest: one.slice(1) || 'rest' } : { word: one }));
}

const decode = (one: string): string => {
  try {
    return decodeURIComponent(one);
  } catch {
    return one;
  }
};

/** An address read; a path always starts with `/`, and has no `/` at its end but the root's. */
export function readAddress(text: string): Read {
  const hash = text.indexOf('#');
  const at = hash < 0 ? undefined : decode(text.slice(hash + 1)) || undefined;
  const before = hash < 0 ? text : text.slice(0, hash);
  const mark = before.indexOf('?');
  const rawPath = mark < 0 ? before : before.slice(0, mark);
  const query: Params = {};
  if (mark >= 0) {
    for (const pair of before.slice(mark + 1).split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      query[decode((eq < 0 ? pair : pair.slice(0, eq)).replace(/\+/g, ' '))] = eq < 0 ? '' : decode(pair.slice(eq + 1).replace(/\+/g, ' '));
    }
  }
  const path = `/${rawPath.split('/').filter(Boolean).join('/')}`;
  return at === undefined ? { path, query } : { path, query, at };
}

/** An address written: its path, its query in the order given, and `#at`. */
export function writeAddress(read: Read): string {
  const pairs = Object.entries(read.query).map(([key, value]) => (value === '' ? encodeURIComponent(key) : `${encodeURIComponent(key)}=${encodeQuery(value)}`));
  return `${read.path}${pairs.length ? `?${pairs.join('&')}` : ''}${read.at ? `#${encodeURI(read.at)}` : ''}`;
}

/** A query's value as written: its slashes kept, so `?from=/dealers/north` reads as it is. */
const encodeQuery = (value: string): string => encodeURIComponent(value).replace(/%2F/g, '/');

/** The values a path gives a pattern, or `null` where it is not one of it. */
export function matchPath(pattern: string, path: string): Params | null {
  const parts = partsOf(pattern);
  const words = path.split('/').filter(Boolean);
  const params: Params = {};
  for (let at = 0; at < parts.length; at++) {
    const part = parts[at]!;
    if ('rest' in part) {
      params[part.rest] = words.slice(at).map(decode).join('/');
      return params;
    }
    const word = words[at];
    if (word === undefined) return null;
    if ('word' in part) {
      if (part.word !== word) return null;
    } else params[part.value] = decode(word);
  }
  return words.length === parts.length ? params : null;
}

/** A pattern filled with values; `null` where one it names is not given. */
export function fillPath(pattern: string, params: Params): string | null {
  const written: string[] = [];
  for (const part of partsOf(pattern)) {
    if ('word' in part) written.push(part.word);
    else {
      const value = 'value' in part ? params[part.value] : params[part.rest];
      if (value === undefined || value === '') return null;
      written.push('rest' in part ? value.split('/').map(encodeURIComponent).join('/') : encodeURIComponent(value));
    }
  }
  return `/${written.join('/')}`;
}

/**
 * How particular a pattern is, to read an address against the most particular first: more parts first, and of as
 * many, the one with more words where the other has values (`/dealers/new` before `/dealers/:dealer`); a rest last.
 */
export function particular(pattern: string): number[] {
  const parts = partsOf(pattern);
  return [parts.some((one) => 'rest' in one) ? 0 : 1, parts.length, ...parts.map((one) => ('word' in one ? 2 : 'value' in one ? 1 : 0))];
}

/** Of patterns, the one an address's path is of, the most particular first, with its values; `null` where none is. */
export function routeOf<T extends { path: string }>(routes: readonly T[], path: string): { route: T; params: Params } | null {
  const order = (a: T, b: T) => {
    const one = particular(a.path);
    const two = particular(b.path);
    for (let at = 0; at < Math.max(one.length, two.length); at++) if ((one[at] ?? -1) !== (two[at] ?? -1)) return (two[at] ?? -1) - (one[at] ?? -1);
    return 0;
  };
  for (const route of [...routes].sort(order)) {
    const params = matchPath(route.path, path);
    if (params) return { route, params };
  }
  return null;
}

/** An address as one thing: its path and query, without how it is shown (the `#`), which a step of the walk may change. */
export function thingOf(address: string): string {
  const hash = address.indexOf('#');
  return hash < 0 ? address : address.slice(0, hash);
}

/**
 * A tab's walk: the addresses it showed, the one showing at `at`. Going somewhere drops what was ahead, as a browser
 * does; it is kept to `most`, the oldest let go of.
 */
export interface Walk {
  steps: string[];
  at: number;
}

export const WALK_MOST = 50;

export const walkOf = (address: string): Walk => ({ steps: [address], at: 0 });

/** The walk gone on to `address`: the same walk where that is what shows (how it is shown may change, in place). */
export function walked(walk: Walk, address: string, most = WALK_MOST): Walk {
  const now = walk.steps[walk.at];
  if (now === address) return walk;
  if (now !== undefined && thingOf(now) === thingOf(address)) return { steps: walk.steps.map((one, at) => (at === walk.at ? address : one)), at: walk.at };
  const steps = [...walk.steps.slice(0, walk.at + 1), address].slice(-most);
  return { steps, at: steps.length - 1 };
}

/** The walk a step back (`-1`) or on (`1`); the same walk where there is none that way. */
export function stepped(walk: Walk, way: -1 | 1): Walk {
  const at = walk.at + way;
  return at < 0 || at >= walk.steps.length ? walk : { ...walk, at };
}

export const canStep = (walk: Walk, way: -1 | 1): boolean => walk.at + way >= 0 && walk.at + way < walk.steps.length;

/** How many things left are kept as they were, to be shown so again; one left further back is read anew. */
export const KEPT_BEHIND = 20;

/**
 * The things left, the latest first, once `left` was left for `showing`: what shows is not among them, nothing is
 * there twice, no more than `most` are; what that leaves out is `gone`, to be let go of (Mythwright's `parked`).
 */
export function parked(behind: readonly string[], left: string, showing: string, most = KEPT_BEHIND): { behind: string[]; gone: string[] } {
  const all = [left, ...behind].filter((key, at, list) => key !== showing && list.indexOf(key) === at);
  return { behind: all.slice(0, most), gone: all.slice(most) };
}

/** What a press is, as far as it says where what is pressed opens. */
export interface Press {
  /** 0 for the main button, 1 for the middle one. */
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
}

/** Whether a press opens a thing apart (a tab of the browser's own), as a link so pressed does: Ctrl or ⌘, or the middle button. */
export function opensApart(press: Press): boolean {
  if (press.button === 1) return true;
  return press.button === 0 && (press.ctrlKey || press.metaKey);
}

/** A crumb of a breadcrumb: an address and what it is called. */
export interface Crumb {
  address: string;
  title: string;
}

/**
 * A breadcrumb's trail to `address`, the first first: the places it was opened from (`?from=`, as Mythwright's
 * `placeFrom` shows a table's runs in the table's place), and else the places above it (`up`), each named. A place
 * that comes round again ends it, so no trail runs for ever; `most` bounds it too.
 */
export function trailOf(address: string, up: (address: string) => string | null, title: (address: string) => string, most = 8): Crumb[] {
  const trail: Crumb[] = [];
  const seen = new Set<string>();
  let at: string | null = address;
  while (at !== null && trail.length < most && !seen.has(thingOf(at))) {
    seen.add(thingOf(at));
    trail.unshift({ address: at, title: title(at) });
    const from: string | undefined = readAddress(at).query.from;
    at = from ? from : up(at);
  }
  return trail;
}

/** An address opened from `from`: the same address, saying where it was opened from, so its trail goes back there. */
export function openedFrom(address: string, from: string): string {
  const read = readAddress(address);
  return writeAddress({ ...read, query: { ...read.query, from: thingOf(from) } });
}

/**
 * The sets kept for each workspace, and which to show, as the person comes to workspace `to` from `from` with `showing`
 * the set they had: `showing` kept as `from`'s, and `to`'s shown, or its start where none was kept (`start`). Where
 * they were in none so far, or in `to` already, nothing changes but `showing` being `to`'s (Mythwright's `placeTo`,
 * for sets of tabs as its desktop window keeps them).
 */
export function setsTo<T>(sets: Readonly<Record<string, T>>, showing: T, from: string | null, to: string, start: (workspace: string) => T): { sets: Record<string, T>; show: T | null } {
  if (from === null || from === to) return { sets: { ...sets, [to]: showing }, show: null };
  const show = sets[to] ?? start(to);
  return { sets: { ...sets, [from]: showing, [to]: show }, show };
}

/** What a person is asked as they would leave unsaved changes, and what each answer does. */
export type LeavingAnswer = 'stay' | 'discard' | 'save';

/**
 * Whether leaving asks first: only a press that lets go of what is unsaved (going on in place, closing its tab), never
 * Back or Forward (what was left is kept, its draft with it) and never a tab or workspace shown instead.
 */
export function leavingAsks(how: 'go' | 'close' | 'step' | 'switch', unsaved: boolean): boolean {
  return unsaved && (how === 'go' || how === 'close');
}
