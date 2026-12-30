// Editor templates as data (decision 0014): what a template is (an id, a name, a line, the words it is known by, its
// panels and its dock), the options an agent changes instead of code, the layout read and written as JSON, the boxes
// a dock comes to in a frame, a thumbnail drawn from those boxes, and finding a template by what someone called it.
//
// Everything here is pure and works without a screen; the parts that draw (src/templates/) build on it.

import type { Dock, DockNode, Sizing } from './dock.ts';
import { close, firstOf, groups, known, open, unfolded, views } from './dock.ts';
import type { PanelsLie } from './room.ts';
import { PANELS_LIE } from './room.ts';
import type { Theme, Tier } from './tiers.ts';
import { THEMES, TIERS } from './tiers.ts';

/** What a panel shows, for its thumbnail and for a tool that lists a template's panels. */
export type PanelKind = 'viewport' | 'timeline' | 'list' | 'tiles' | 'props' | 'grid' | 'chart' | 'meter' | 'sliders' | 'layers' | 'messages';
export const PANEL_KINDS: readonly PanelKind[] = ['viewport', 'timeline', 'list', 'tiles', 'props', 'grid', 'chart', 'meter', 'sliders', 'layers', 'messages'];

export interface PanelInfo {
  /** Keeps its tab open and its group unfolded, even in a layout saved before it stayed. */
  stays?: boolean;
  /** The view's id in the dock, and in `options.panels`. */
  id: string;
  title: string;
  kind: PanelKind;
  /** The group it opens into when it was not open. */
  home: string;
}

/** A command an agent adds as a label: it shows in the palette, a menu and the `?` sheet, and says it is a label. */
export interface ExtraCommand {
  name: string;
  /** Its keys, as kept (`mod+e`); a label with none is reached from the palette alone. */
  key?: string;
  /** The menu it is listed in (`File`, `Edit`…); the template's last menu where none is said. */
  menu?: string;
}

/** What every template takes. A template's own options sit beside these. */
export interface TemplateOptions {
  /** The editor's name in its bar. */
  title?: string;
  /** The accent colour, any CSS colour. */
  accent?: string;
  /** The panels shown at the start, by id; the others are closed and reopen from the menu. All where none is said. */
  panels?: string[];
  /** Commands that are labels only, for what the prototype shows and does not do. */
  commands?: ExtraCommand[];
  theme?: Theme;
  tier?: Tier;
  density?: 'comfortable' | 'compact';
  /** The small label that says this is a prototype; empty for none. */
  label?: string;
  /**
   * How the panels lie against the template's main viewport (decision 0164): `over` it, so moving them never rescales
   * it, or `beside` it, in the room they leave. A template with no main viewport (a grid, a page) has them beside.
   */
  viewport?: PanelsLie;
}

/** The parts of the frame around the dock a template draws, for its thumbnail. */
export interface Chrome {
  /** A bar across the top (the name, the menus). */
  bar: boolean;
  /** A rail of tools down the left. */
  tools?: boolean;
  /** A bar of the tool's options under the top bar. */
  options?: boolean;
  /** A status line along the bottom. */
  status?: boolean;
  /**
   * The template fills the frame itself (decision 0232): no bar and no menus over its dock, no room round it and no rim. Its
   * commands are in the palette and on their keys as ever.
   */
  bare?: boolean;
}

export interface TemplateInfo<O extends TemplateOptions = TemplateOptions> {
  id: string;
  name: string;
  /** One line: what it is. */
  description: string;
  /** What people call it ("video editor", "nle", "timeline"), for finding it from a description. */
  words: readonly string[];
  panels: readonly PanelInfo[];
  chrome: Chrome;
  /** Every option and its value where none is given. */
  defaults: O;
  /**
   * The names a list option may hold, by option (`{ tools: ['move', 'lasso', ...] }`): one given is kept in its order
   * with the names it does not know left out, each said as a problem. `[]` is none. For an option that is one name, the
   * names it may be.
   */
  choices?: Readonly<Record<string, readonly string[]>>;
  /** The dock it starts with, every panel in it where it shows by default. */
  dock(options: O): Dock;
  /**
   * The panel that is its main viewport, a stage drawn or zoomed (decision 0164), which the other panels lie over as
   * `viewport` says. None where its main panel is read rather than looked at (a grid of cells, a page).
   */
  main?: string;
}

/** The common options' values where neither the template nor the agent says. */
export const COMMON: Required<Omit<TemplateOptions, 'panels'>> & { panels: string[] | undefined } = {
  title: '',
  accent: '',
  panels: undefined,
  commands: [],
  theme: 'system',
  tier: 'reduced',
  density: 'compact',
  label: 'Prototype',
  viewport: 'over',
};

const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A template's options: its defaults with what was given over them (an object given for an object is merged a level
 * deep, so `{ tracks: { video: 3 } }` keeps the audio tracks), and a sentence for each thing given that does not fit.
 * What does not fit is left out, so the editor still opens.
 */
export function optionsOf<O extends TemplateOptions>(info: TemplateInfo<O>, given: unknown = {}): { options: O; problems: string[] } {
  const problems: string[] = [];
  const base = { ...COMMON, ...info.defaults } as unknown as Record<string, unknown>;
  if (!plain(given)) return { options: base as O, problems: given === undefined ? [] : [`The options for ${info.id} are an object of names and values; they were ${JSON.stringify(given)}.`] };
  const out: Record<string, unknown> = { ...base };
  const panelIds = info.panels.map((one) => one.id);
  for (const [key, value] of Object.entries(given)) {
    if (!(key in base)) {
      problems.push(`${info.id} has no option "${key}"; it has ${Object.keys(base).join(', ')}.`);
      continue;
    }
    const had = base[key];
    if (key === 'panels') {
      if (!Array.isArray(value) || value.some((one) => typeof one !== 'string')) {
        problems.push(`"panels" is a list of panel ids (${panelIds.join(', ')}).`);
        continue;
      }
      const unknown = value.filter((one) => !panelIds.includes(one));
      if (unknown.length) problems.push(`${info.id} has no panel ${unknown.map((one) => `"${one}"`).join(', ')}; its panels are ${panelIds.join(', ')}.`);
      const kept = value.filter((one) => panelIds.includes(one));
      if (kept.length) out.panels = kept;
      else if (value.length) problems.push('With none of its panels left, every panel is shown.');
      continue;
    }
    const names = info.choices?.[key];
    if (names && typeof had === 'string') {
      if (names.includes(value as string)) out[key] = value;
      else problems.push(`"${key}" is one of ${names.join(', ')}; it was given ${JSON.stringify(value)}.`);
      continue;
    }
    if (names) {
      if (!Array.isArray(value) || value.some((one) => typeof one !== 'string')) {
        problems.push(`"${key}" is a list of names from ${names.join(', ')}.`);
        continue;
      }
      const unknown = value.filter((one) => !names.includes(one));
      if (unknown.length) problems.push(`"${key}" has no ${unknown.map((one) => `"${one}"`).join(', ')}; it takes ${names.join(', ')}.`);
      const kept = [...new Set(value.filter((one) => names.includes(one)))];
      if (kept.length || !value.length) out[key] = kept;
      else problems.push(`With none of "${key}" known, it is left as ${JSON.stringify(had)}.`);
      continue;
    }
    if (key === 'commands') {
      const fine = Array.isArray(value) && value.every((one) => plain(one) && typeof one.name === 'string' && one.name.trim() && (one.key === undefined || typeof one.key === 'string') && (one.menu === undefined || typeof one.menu === 'string'));
      if (fine) out.commands = value;
      else problems.push('"commands" is a list of { "name": "Export", "key": "mod+e", "menu": "File" }, the key and menu optional.');
      continue;
    }
    if (key === 'theme' && !THEMES.includes(value as Theme)) {
      problems.push(`"theme" is one of ${THEMES.join(', ')}.`);
      continue;
    }
    if (key === 'tier' && !TIERS.includes(value as Tier)) {
      problems.push(`"tier" is one of ${TIERS.join(', ')}.`);
      continue;
    }
    if (key === 'viewport' && !PANELS_LIE.includes(value as PanelsLie)) {
      problems.push('"viewport" is over (the panels lie over the main viewport and never rescale it) or beside.');
      continue;
    }
    if (key === 'density' && value !== 'comfortable' && value !== 'compact') {
      problems.push('"density" is comfortable or compact.');
      continue;
    }
    if (had !== undefined && had !== null && typeof had !== typeof value) {
      problems.push(`"${key}" is ${Array.isArray(had) ? 'a list' : `a ${typeof had}`}, as ${JSON.stringify(had)}; it was given ${JSON.stringify(value)}.`);
      continue;
    }
    out[key] = plain(had) && plain(value) ? { ...had, ...value } : value;
  }
  if (Array.isArray(out.panels) && out.panels.length) {
    const wanted = [...out.panels];
    for (const panel of info.panels) if (panel.stays && !wanted.includes(panel.id)) wanted.push(panel.id);
    out.panels = wanted;
  }
  return { options: out as O, problems };
}

function withStaying(state: Dock, panels: readonly (string | PanelInfo)[]): Dock {
  for (const panel of panels) {
    if (typeof panel === 'string' || !panel.stays) continue;
    if (!views(state.root).includes(panel.id)) state = open(state, panel.id, panel.home);
    state = unfolded(state, panel.id);
  }
  return state;
}

/** The dock a template starts with for these options: the panels not asked for closed, those asked for opened. */
export function startingDock<O extends TemplateOptions>(info: TemplateInfo<O>, options: O): Dock {
  let made = withStaying(info.dock(options), info.panels);
  const wanted = options.panels;
  if (!wanted?.length) return made;
  for (const view of views(made.root)) if (!wanted.includes(view) && !info.panels.some(one => one.id === view && one.stays) && views(made.root).length > 1) made = close(made, view);
  for (const view of wanted) if (!views(made.root).includes(view)) made = open(made, view, info.panels.find((one) => one.id === view)?.home);
  return made;
}

/** A layout as it is read and written: which template it is of, and the dock. */
export interface TemplateLayout {
  template: string;
  version: number;
  dock: Dock;
}

export const LAYOUT_VERSION = 1;

/** The layout of a template's dock, as plain JSON data. */
export function layoutOf(template: string, state: Dock): TemplateLayout {
  return JSON.parse(JSON.stringify({ template, version: LAYOUT_VERSION, dock: state })) as TemplateLayout;
}

/**
 * The dock a layout says, held to what a template has: the shape checked (each mistake a sentence, thrown), a panel
 * the template does not have left out, and a layout of another template refused.
 */
export function readLayout(given: unknown, template: string, panels: readonly (string | PanelInfo)[]): Dock {
  const names = panels.map(one => typeof one === 'string' ? one : one.id);
  const said = typeof given === 'string' ? parse(given) : given;
  if (!plain(said)) throw new Error('A layout is an object: { "template", "version", "dock" }, as layout() gives it.');
  if (said.template !== undefined && said.template !== template) throw new Error(`That layout is of the template "${String(said.template)}", and this is "${template}".`);
  if (said.version !== undefined && said.version !== LAYOUT_VERSION) throw new Error(`That layout is of version ${String(said.version)}; this reads version ${LAYOUT_VERSION}.`);
  const state = plain(said.dock) ? said.dock : said;
  if (!plain(state) || !plain(state.root)) throw new Error('A layout\'s dock has a "root": a group or a split.');
  const ids = new Set<string>();
  const seen = new Set<string>();
  const node = (one: unknown, where: string): DockNode => {
    if (!plain(one)) throw new Error(`${where} is not a group or a split.`);
    if (typeof one.id !== 'string' || !one.id) throw new Error(`${where} has no id.`);
    if (ids.has(one.id)) throw new Error(`Two parts of the layout have the id "${one.id}".`);
    ids.add(one.id);
    if (one.kind === 'group') {
      if (!Array.isArray(one.tabs) || one.tabs.some((tab) => typeof tab !== 'string')) throw new Error(`The group "${one.id}" has no list of tabs.`);
      for (const tab of one.tabs as string[]) {
        if (seen.has(tab)) throw new Error(`The panel "${tab}" is in the layout twice.`);
        seen.add(tab);
      }
      const tabs = one.tabs as string[];
      const active = typeof one.active === 'string' && tabs.includes(one.active) ? one.active : (tabs[0] ?? null);
      // What was shown before the tab that is: closing that one goes back to it, also in a layout that was kept.
      const shown = Array.isArray(one.shown) ? (one.shown as unknown[]).filter((tab): tab is string => typeof tab === 'string' && tabs.includes(tab)) : [];
      return {
        kind: 'group', id: one.id, tabs: [...tabs], active,
        ...(shown.length ? { shown } : {}),
        ...(one.strip === false ? { strip: false } : {}),
        ...(one.folded === true ? { folded: true } : {}),
        ...(one.ground === 'page' ? { ground: 'page' } : {}),
      };
    }
    if (one.kind === 'split') {
      if (one.dir !== 'row' && one.dir !== 'column') throw new Error(`The split "${one.id}" is a row or a column.`);
      return { kind: 'split', id: one.id, dir: one.dir, sizing: sizingOf(one.sizing, one.id), first: node(one.first, `The first part of "${one.id}"`), second: node(one.second, `The second part of "${one.id}"`) };
    }
    throw new Error(`${where} is of the kind ${JSON.stringify(one.kind)}; a part is a "group" or a "split".`);
  };
  const root = node(state.root, 'The root');
  const closed = Array.isArray(state.closed)
    ? state.closed.filter((one): one is { view: string; group: string; index: number } => plain(one) && typeof one.view === 'string' && typeof one.group === 'string' && typeof one.index === 'number' && !seen.has(one.view))
    : [];
  const next = typeof state.next === 'number' && Number.isFinite(state.next) ? state.next : 1;
  ids.clear();
  seen.clear();
  const places = state.places === undefined ? {} : { places: node(state.places, 'The saved places') };
  const kept = withStaying(known({ root, closed, next, ...places }, (view) => names.includes(view)), panels);
  if (!views(kept.root).length) throw new Error(`That layout shows none of this template's panels (${names.join(', ')}).`);
  return kept;
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`That layout is not JSON: ${(error as Error).message}.`);
  }
}

function sizingOf(given: unknown, id: string): Sizing {
  const fine = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  if (plain(given)) {
    if (fine(given.ratio) && given.ratio <= 1) return { ratio: given.ratio };
    if (fine(given.firstPx)) return { firstPx: given.firstPx };
    if (fine(given.secondPx)) return { secondPx: given.secondPx };
  }
  throw new Error(`The split "${id}" has a sizing of { "ratio": 0 to 1 }, { "firstPx": n } or { "secondPx": n }.`);
}

/** A group's place in a frame. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  group: string;
  /** The view showing, or none. */
  view: string | null;
  tabs: string[];
}

/** Where each group of a dock is in a frame `width` by `height`; pixel sizings are multiplied by `scale`. */
export function boxesOf(node: DockNode, width: number, height: number, scale = 1, x = 0, y = 0): Box[] {
  if (node.kind === 'group') return [{ x, y, width, height, group: node.id, view: node.active, tabs: [...node.tabs] }];
  const scaled: Sizing = 'firstPx' in node.sizing ? { firstPx: node.sizing.firstPx * scale } : 'secondPx' in node.sizing ? { secondPx: node.sizing.secondPx * scale } : node.sizing;
  const span = node.dir === 'row' ? width : height;
  const first = Math.max(0, Math.min(span, firstOf(scaled, span)));
  return node.dir === 'row'
    ? [...boxesOf(node.first, first, height, scale, x, y), ...boxesOf(node.second, width - first, height, scale, x + first, y)]
    : [...boxesOf(node.first, width, first, scale, x, y), ...boxesOf(node.second, width, height - first, scale, x, y + first)];
}

/** The groups' boxes as the workbench lays them out in pixels: each split's edge `GAP` wide between its parts, a part
 *  sized in pixels that size, a part of a ratio its share of what the edge leaves. */
function framedBoxes(node: DockNode, x: number, y: number, width: number, height: number): Box[] {
  if (node.kind === 'group') return [{ x, y, width, height, group: node.id, view: node.active, tabs: [...node.tabs] }];
  const row = node.dir === 'row';
  const room = Math.max(0, (row ? width : height) - GAP);
  const first = Math.max(0, Math.min(room, firstOf(node.sizing, room)));
  return row
    ? [...framedBoxes(node.first, x, y, first, height), ...framedBoxes(node.second, x + first + GAP, y, room - first, height)]
    : [...framedBoxes(node.first, x, y, width, first), ...framedBoxes(node.second, x, y + first + GAP, width, room - first)];
}

/** The frame a template is drawn for when its thumbnail is made, in pixels. */
export const NOMINAL = { width: 1440, height: 900 };
/** The frame's measures at that size, as `templates.css` lays them: the bar, the options' bar, the tools' rail, a
 *  status line, and the room between the dock's groups and round them. */
const BAR = 48;
const OPTIONS = 36;
const TOOLS = 56;
const STATUS = 22;
const GAP = 8;

const round = (n: number) => Math.round(n * 10) / 10;
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * A thumbnail of a template drawn from its own layout, as an SVG text: the frame's bars, each group a box, and in each
 * a small figure of what its panel shows (a timeline's clips, a grid's lines). The same layout gives the same picture.
 */
export function thumbnailSvg<O extends TemplateOptions>(info: TemplateInfo<O>, state?: Dock, size = { width: 240, height: 150 }, accent = '#46e3ff'): string {
  const { width, height } = size;
  // The accent is the app's: written into the picture only as an attribute's escaped words.
  accent = escape(accent);
  const dockOf = state ?? startingDock(info, { ...COMMON, ...info.defaults } as O);
  const k = width / NOMINAL.width;
  const ky = height / NOMINAL.height;
  const r = (n: number) => round(n * k);
  const ry = (n: number) => round(n * ky);
  // The frame's own measures (`templates.css`), at the nominal frame and scaled: the bar 48 px across the top, the
  // options' bar 36 px inset 8 at each side with 8 under it, the tools' rail 56 px from the body's top to the foot, the
  // dock's groups 8 px apart and 8 px from the frame's sides and foot, meeting the bar above them (the gallery's look
  // checked beside each template's own page, 0.105.0).
  const parts: string[] = [`<rect width="${width}" height="${height}" rx="1" fill="#070a14"/>`];
  let top = 0;
  let left = 0;
  let bottom = NOMINAL.height;
  if (info.chrome.bar) {
    parts.push(`<rect x="0" y="0" width="${width}" height="${ry(BAR)}" fill="#0d1324"/>`, `<circle cx="${r(22)}" cy="${ry(BAR / 2)}" r="${round(9 * k)}" fill="${accent}"/>`);
    top = BAR;
  }
  if (info.chrome.options) {
    parts.push(`<rect x="${r(GAP)}" y="${ry(top)}" width="${r(NOMINAL.width - 2 * GAP)}" height="${ry(OPTIONS)}" rx="1" fill="#0b1020"/>`);
    top += OPTIONS + GAP;
  }
  if (info.chrome.status) {
    parts.push(`<rect x="0" y="${ry(NOMINAL.height - STATUS)}" width="${width}" height="${ry(STATUS)}" fill="#0b1020"/>`);
    bottom -= STATUS;
  }
  if (info.chrome.tools) {
    parts.push(`<rect x="0" y="${ry(top)}" width="${r(TOOLS)}" height="${ry(bottom - top)}" fill="#0b1020"/>`);
    for (let i = 0; i < 6; i += 1) parts.push(`<rect x="${r(18)}" y="${ry(top + 14 + i * 40)}" width="${r(20)}" height="${ry(20)}" rx="1" fill="${i === 1 ? accent : '#26304f'}"/>`);
    left = TOOLS;
  }
  const kinds = new Map(info.panels.map((one) => [one.id, one.kind]));
  // The dock as the workbench lays it: a gap from the frame's sides and foot, its splits' edges a gap wide, a part sized
  // in pixels that size and the other taking the rest.
  const inset = info.chrome.bare ? 0 : GAP;
  for (const box of framedBoxes(dockOf.root, left + inset, top, NOMINAL.width - left - 2 * inset, bottom - top - inset)) {
    const b = { x: box.x * k, y: box.y * ky, width: box.width * k, height: box.height * ky };
    parts.push(`<g data-view="${escape(box.view ?? '')}"><rect x="${round(b.x)}" y="${round(b.y)}" width="${round(b.width)}" height="${round(b.height)}" rx="1" fill="#0f1628" stroke="#222c48" stroke-width="0.6"/>`);
    const tab = info.chrome.bare ? 0 : Math.min(b.height, 30 * k + 3);
    if (!info.chrome.bare) box.tabs.forEach((one, i) => parts.push(`<rect x="${round(b.x + 4 + i * 26)}" y="${round(b.y + 2)}" width="22" height="${round(Math.max(2, tab - 4))}" rx="1" fill="${one === box.view ? '#2a3760' : '#182038'}"/>`));
    const inner = { x: b.x + 4, y: b.y + tab + 2, width: Math.max(0, b.width - 8), height: Math.max(0, b.height - tab - 6) };
    parts.push(figure(kinds.get(box.view ?? '') ?? 'list', inner, accent), '</g>');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escape(info.name)}">${parts.join('')}</svg>`;
}

/** A panel's small figure inside its box. Every kind is drawn from the box alone, so it is the same each time. */
function figure(kind: PanelKind, b: { x: number; y: number; width: number; height: number }, accent: string): string {
  if (b.width < 4 || b.height < 4) return '';
  const r = (x: number, y: number, w: number, h: number, fill: string, rx = 1) => `<rect x="${round(x)}" y="${round(y)}" width="${round(Math.max(0, w))}" height="${round(Math.max(0, h))}" rx="${rx}" fill="${fill}"/>`;
  const out: string[] = [];
  const rows = (n: number, from = 0) => Math.max(1, Math.min(n, Math.floor((b.height - from) / 9)));
  switch (kind) {
    case 'viewport': {
      const w = Math.min(b.width, b.height * 1.6);
      const h = w / 1.6;
      out.push(r(b.x + (b.width - w) / 2, b.y + (b.height - h) / 2, w, h, '#000'), r(b.x + (b.width - w) / 2, b.y + (b.height - h) / 2, w * 0.55, h, accent, 0), r(b.x + (b.width - w) / 2 + w * 0.55, b.y + (b.height - h) / 2, w * 0.45, h, '#ff4fd8', 0));
      break;
    }
    case 'timeline': {
      const n = rows(4);
      const lane = b.height / n;
      for (let i = 0; i < n; i += 1) {
        const y = b.y + i * lane + 1;
        const fill = i < n / 2 ? '#3a6bd8' : '#2fae7c';
        for (let c = 0; c < 3; c += 1) out.push(r(b.x + ((c * 0.31 + i * 0.07) % 0.8) * b.width, y, b.width * (0.16 + ((c + i) % 3) * 0.05), lane - 2, fill));
      }
      out.push(r(b.x + b.width * 0.42, b.y, 1, b.height, '#ff5a5a', 0));
      break;
    }
    case 'tiles': {
      const cols = Math.max(1, Math.floor(b.width / 22));
      const w = b.width / cols;
      for (let i = 0; i < cols * Math.max(1, Math.floor(b.height / 18)); i += 1) out.push(r(b.x + (i % cols) * w + 1, b.y + Math.floor(i / cols) * 18 + 1, w - 2, 12, ['#3a6bd8', '#c0563f', '#2fae7c', '#8a5cd8'][i % 4]!));
      break;
    }
    case 'grid': {
      for (let y = b.y; y <= b.y + b.height; y += 7) out.push(r(b.x, y, b.width, 0.5, '#2a3456', 0));
      for (let x = b.x; x <= b.x + b.width; x += 22) out.push(r(x, b.y, 0.5, b.height, '#2a3456', 0));
      out.push(`<rect x="${round(b.x + 22)}" y="${round(b.y + 14)}" width="22" height="7" fill="none" stroke="${accent}" stroke-width="1"/>`);
      break;
    }
    case 'chart': {
      const points = Array.from({ length: 8 }, (_, i) => `${round(b.x + (i / 7) * b.width)},${round(b.y + b.height * (0.75 - 0.5 * Math.abs(Math.sin(i * 1.3))))}`).join(' ');
      out.push(`<polyline points="${points}" fill="none" stroke="${accent}" stroke-width="1.2"/>`);
      break;
    }
    case 'meter':
      out.push(r(b.x + b.width * 0.2, b.y + b.height * 0.3, b.width * 0.22, b.height * 0.7, '#2fae7c'), r(b.x + b.width * 0.58, b.y + b.height * 0.45, b.width * 0.22, b.height * 0.55, '#2fae7c'));
      break;
    case 'sliders':
      for (let i = 0; i < rows(7, 0); i += 1) out.push(r(b.x, b.y + i * 9 + 4, b.width, 1.2, '#2a3456', 0), r(b.x + b.width * (0.3 + ((i * 0.37) % 0.5)), b.y + i * 9 + 2, 4, 5, accent, 2));
      break;
    case 'layers':
      for (let i = 0; i < rows(5); i += 1) out.push(r(b.x, b.y + i * 9, 10, 7, ['#3a6bd8', '#c0563f', '#2fae7c', '#8a5cd8', '#d8b23a'][i % 5]!), r(b.x + 13, b.y + i * 9 + 2, b.width * 0.5, 3, i === 1 ? accent : '#3a4466'));
      break;
    case 'props':
      for (let i = 0; i < rows(6); i += 1) out.push(r(b.x, b.y + i * 9 + 2, b.width * 0.35, 3, '#3a4466'), r(b.x + b.width * 0.45, b.y + i * 9 + 1, b.width * 0.5, 5, '#1f2a48'));
      break;
    case 'messages': {
      // The list, a few messages, and the box under them.
      const list = b.width * 0.19;
      for (let i = 0; i < rows(7); i += 1) out.push(r(b.x + 3, b.y + 6 + i * 9, list * (0.45 + ((i * 0.23) % 0.35)), 3, i === 2 ? accent : '#3a4466'));
      out.push(r(b.x + list, b.y - 2, 0.6, b.height + 6, '#222c48', 0));
      const wide = (b.width - list) * 0.6;
      const at = b.x + list + (b.width - list - wide) / 2;
      const said = Math.min(5, Math.floor((b.height - 30) / 20));
      for (let i = 0; i < said; i += 1) {
        const y = b.y + 10 + i * 20;
        out.push(r(at, y, 7, 7, i % 2 ? '#8a5cd8' : '#3a6bd8'), r(at + 11, y, wide * 0.2, 2.4, '#5a6690'), r(at + 11, y + 5, wide * (0.5 + ((i * 0.31) % 0.4)), 2.4, '#3a4466'));
      }
      out.push(r(at, b.y + b.height - 15, wide, 11, '#1f2a48'), r(at + wide - 8, b.y + b.height - 11.5, 4, 4, accent));
      break;
    }
    case 'list':
      for (let i = 0; i < rows(8); i += 1) out.push(r(b.x + (i % 3 ? 6 : 0), b.y + i * 9 + 2, b.width * (0.4 + ((i * 0.23) % 0.4)), 3, i === 1 ? accent : '#3a4466'));
      break;
  }
  return out.join('');
}

/**
 * The templates that fit what someone said ("an NLE for trailers"), the best first: a template's word found whole in
 * it counts by its length, and each word of it among a template's words counts a little. None where nothing fits.
 */
export function findTemplates<T extends Pick<TemplateInfo, 'id' | 'name' | 'words'>>(all: readonly T[], said: string): T[] {
  const text = ` ${said.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  const words = text.trim().split(' ').filter((one) => one.length > 1);
  const scored = all.map((one) => {
    const names = [one.id.replace(/-/g, ' '), one.name.toLowerCase(), ...one.words.map((word) => word.toLowerCase())];
    let score = 0;
    for (const name of names) if (text.includes(` ${name} `)) score += 10 + name.length;
    const known = new Set(names.flatMap((name) => name.split(' ')));
    for (const word of words) if (known.has(word)) score += 2;
    return { one, score };
  });
  return scored
    .filter((one) => one.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((one) => one.one);
}

/** Every group's id, for a tool that says where a panel may go. */
export function groupIds(state: Dock): string[] {
  return groups(state.root).map((one) => one.id);
}
