// What every editor template shares (decision 0014): a template's parts beside its data, and `mountTemplate`, which
// makes the app, registers what the template brings, and draws the frame round the dock: the bar with the editor's
// name, its menus, a label saying it is a prototype, the palette, the `?` sheet, and a word when a label-only command
// is used. It also keeps the layout (`layout()`, `apply(json)`), offers it to a page that frames the editor
// (`postMessage`), and keeps it between visits where the browser lets it.

import type { ComponentType } from 'preact';
import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MoonGlass } from '../core/app.ts';
import type { Binding } from '../core/commands.ts';
import { betweenItems } from '../core/menu.ts';
import { isListed, keysOf } from '../core/commands.ts';
import { dock, group, groupOf } from '../core/dock.ts';
import { focusLater } from '../core/keyboard.ts';
import { keptStore, type SharedKept } from '../core/kept.ts';
import type { PanelInfo, TemplateInfo, TemplateLayout, TemplateOptions } from '../core/templates.ts';
import { layoutOf, optionsOf, readLayout, startingDock } from '../core/templates.ts';
import { lifeOf } from '../core/toast.ts';
import { tooltip } from '../core/tooltip.ts';
import { useCutEdges } from '../preact/cutedges.ts';
import { fitBar } from '../preact/fitbar.ts';
import { Glyph } from '../preact/glyphs.tsx';
import { openedStop, hearOpeners, pressed as lastPress, pressedAgain } from '../preact/opener.ts';
import type { Tier } from '../core/tiers.ts';
import { applyTheme, applyTier, TIERS } from '../core/tiers.ts';
import { bridgeTour } from '../core/tourbridge.ts';
import { appearanceCommand, DesktopChrome, hearKeys, type KeptWords, mac, Palette, Pill, Presence, SearchButton, ShortcutsSheet, TopBar, useHeard, wearAppearance, Workbench } from '../preact/index.ts';

/** A menu of the bar: its name and its commands by id, `-` for a line between them. */
export interface Menu {
  name: string;
  items: string[];
}

/** What a template draws round the dock, beside its views. */
export interface Parts {
  menus: Menu[];
  /** A rail of tools down the left. */
  tools?: ComponentType;
  /** A bar of options under the top bar. */
  options?: ComponentType;
  /** Something in the top bar, after the menus. */
  bar?: ComponentType;
  dispose?: () => void;
}

/** A template: its data (`core/templates.ts`) and its parts, which register its views, commands and keys. */
export interface Template<O extends TemplateOptions = TemplateOptions> extends TemplateInfo<O> {
  parts(app: MoonGlass, options: O, kit: Kit): Parts;
}

/** What the kit hands a template's parts. */
export interface Kit {
  /** Says something for a moment at the foot of the editor: 3.5 s, or a third of a second a word where that is longer. */
  say(text: string): void;
  /** Keys bound in the template's own layer (the package's), in a context (`anywhere` unless said; `not-typing` for
   *  keys that act on the editor's work, so a box, a button and a list keep their own). A key of the kit's own that is bound to
   *  something else says so in the console, once, in a build for working on: `{ takes: true }` takes it on purpose. */
  bind(bindings: Record<string, string>, context?: string, how?: { takes?: boolean }): void;
  /** What the app handed in by code (`MountOptions.code`), for the template to check and take. */
  code: unknown;
  /** Where a person's choices are kept between visits, the look's among them; nothing is kept where the page may not. */
  kept: KeptWords;
}

/** A template running in the page. */
export interface TemplateHandle<O extends TemplateOptions = TemplateOptions> {
  id: string;
  app: MoonGlass;
  options: O;
  /** What did not fit in the options given, each a sentence; they were left out. */
  problems: string[];
  /** The layout now, as JSON data. */
  layout(): TemplateLayout;
  /** Puts a layout back (an object or its JSON text); a mistake is thrown as a sentence and changes nothing. */
  apply(layout: unknown): void;
  /** The layout the template starts with. */
  reset(): void;
  /** Hears the layout change. */
  listen(heard: (layout: TemplateLayout) => void): () => void;
  dispose(): void;
}

export interface MountOptions {
  /** Share saved layouts and appearance and offer each panel in its own window.
   * Use this same store for the work the panels share. */
  shared?: SharedKept;
  /** Defaults to Window and “Show or hide …”. The label changes only the menu line. */
  panelMenu?: { name?: string; label?: (panel: PanelInfo) => string };
  options?: unknown;
  /** A layout to start with, over the one kept. */
  layout?: unknown;
  /** Keeps the layout between visits where the browser lets the page keep anything (not in a sandboxed frame). */
  keep?: boolean;
  /**
   * What the app hands the template by code, beside its options (which are JSON): a simulation's own model and stage
   * (decision 0124). Each template says what it takes; one that takes none leaves it.
   */
  code?: unknown;
}

/** Words said at the foot of the editor, one at a time, each as long as a notice in the corner with those words (`lifeOf`). */
class Words {
  text = '';
  shown = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private heard = new Set<() => void>();
  say = (text: string) => {
    this.text = text;
    this.shown = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.shown = false;
      this.tell();
    }, lifeOf({}, text));
    this.tell();
  };
  listen = (heard: () => void) => (this.heard.add(heard), () => void this.heard.delete(heard));
  private tell() {
    for (const one of this.heard) one();
  }
}

/**
 * The word a template answers a guided tour in (decision 0165): a page that frames a template plays a tour over it with
 * `framedTourPage(frame, TEMPLATE_TOUR_WORD)`.
 */
export const TEMPLATE_TOUR_WORD = 'moonglass';

/** The keys going round dark, light and following the system in every template. */
export const APPEARANCE_KEYS = 'alt+shift+l';

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'command';

/**
 * A whole app's frame round panels of your own: its menus, its panels docked and kept as a person left them, the palette,
 * the shortcuts sheet, dark and light. Starts a template in `root`, one of the kit's or the app's
 * own: its options are read (what does not fit is said in `problems`) and its frame drawn. docs/first-app.md is a whole one.
 * @part
 * @also start an app, app shell, whole app, application frame, menu bar, window with panels, workspace, first app
 * @use mountTemplate({ ...info, parts: (app, options, kit) => ({ menus }) }, document.getElementById('root')!);
 */
export function mountTemplate<O extends TemplateOptions>(template: Template<O>, root: HTMLElement, mount: MountOptions = {}): TemplateHandle<O> {
  const { options, problems } = optionsOf(template, mount.options);
  for (const one of problems) console.warn(`${template.id}: ${one}`);
  const start = startingDock(template, options);
  const app = new MoonGlass(start);
  const words = new Words();
  const kept = mount.shared ?? keptStore();
  const windows = mount.shared && kept.lasting && window.parent === window;
  const requested = windows && new URL(location.href).searchParams.get('mg-panel');
  const key = `moonglass.template.${template.id}.layout`;
  const panelIds = template.panels.map((one) => one.id);
  const html = document.documentElement;

  const tierNow = () => (html.dataset.tier as Tier) ?? 'reduced';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  applyTheme(html, options.theme ?? 'system');
  applyTier(html, options.tier ?? 'reduced', calm);
  // The look switch (decision 0158): dark, light or following the system, the last until the person says, kept for
  // every template of the page's origin where the browser lets it keep anything.
  const choices: KeptWords = mount.shared ?? { read: kept.read, write: kept.write };
  const unwear = wearAppearance(app, { theme: () => html.dataset.theme ?? 'system', listen: () => () => {}, kept: choices, keys: APPEARANCE_KEYS });
  if (options.accent) html.style.setProperty('--mg-accent', options.accent);
  document.title = `${options.title || template.name} · ${template.name}`;

  const bindings: Binding[] = [];
  const keymapId = `template.${template.id}`;
  const bind = (map: Record<string, string>, context = 'anywhere', { takes }: { takes?: boolean } = {}) => {
    for (const [keys, command] of Object.entries(map)) bindings.push({ keys, command, context, layer: 'package', ...(takes ? { takes } : {}) });
    app.keymaps.add({ id: keymapId, bindings: [...bindings] });
  };
  const kit: Kit = { say: words.say, bind, code: mount.code, kept: choices };
  const parts = template.parts(app, options, kit);

  for (const panel of template.panels) {
    const view = app.views.get(panel.id);
    if (view && panel.stays) app.views.add({ ...view, stays: true });
  }
  const apart = requested && app.views.has(requested) && template.panels.find(panel => panel.id === requested);
  const saveLayout = !apart && mount.keep !== false;
  const alone = () => {
    if (apart && app.views.has(apart.id)) app.setDock(() => dock({ ...group(apart.home, [apart.id]), strip: false }));
  };
  if (apart) {
    document.title = `${apart.title} · ${options.title || template.name}`;
    alone();
  } else if (windows) {
    app.tabLines.add({
      id: 'window',
      items: view => panelIds.includes(view) ? [{
        id: 'apart', label: 'Open in new window',
        run: () => {
          const next = new URL(location.href);
          next.searchParams.set('mg-panel', view);
          if (!window.open(next, '_blank', 'popup')) words.say('Allow pop-ups for this page to open a panel in a new window.');
        },
      }] : [],
    });
  }

  // The panels: each shown or hidden by Alt and its number, and opened from the palette.
  const panelItems: string[] = [];
  const labels = new Map<string, string>();
  template.panels.forEach((panel, i) => {
    const stays = app.stays(panel.id);
    if (mount.panelMenu?.label) labels.set(`panel.${panel.id}`, mount.panelMenu.label(panel));
    app.commands.add({ id: `panel.${panel.id}`, name: stays ? `Go to ${panel.title}` : `Show or hide ${panel.title}`, run: () => app.toggleView(panel.id) });
    app.commands.add({ id: `view.open.${panel.id}`, name: `Open view: ${panel.title}`, shown: () => !stays, run: () => app.openView(panel.id), paletteOnly: true });
    if (i < 9) bind({ [`alt+${i + 1}`]: `panel.${panel.id}` });
    panelItems.push(`panel.${panel.id}`);
  });
  app.commands.add({ id: 'layout.reset', name: 'Reset the layout', shown: () => panelIds.length > 1 || panelIds.some(id => !app.stays(id)), run: () => handle.reset() });
  app.commands.add({
    id: 'look.tier',
    name: 'Next look tier (full, reduced, flat)',
    run: () => {
      const next = TIERS[(TIERS.indexOf(tierNow()) + 1) % TIERS.length]!;
      applyTier(html, next, calm);
      words.say(`Look: ${next}`);
    },
  });
  bind({ 'mod+k': 'palette.open', 'alt+0': 'layout.reset', 'alt+t': 'look.tier' });

  // Commands the agent added as labels: listed and keyed as any other, saying they are labels when used.
  const menus: FrameMenu[] = parts.menus.map((one) => ({ ...one, items: [...one.items] }));
  for (const extra of options.commands ?? []) {
    const id = `label.${slug(extra.name)}`;
    app.commands.add({ id, name: extra.name, run: () => words.say(`${extra.name}: a label in this prototype; it does nothing yet.`), paletteOnly: !extra.key });
    if (extra.key) bind({ [extra.key]: id });
    const into = menus.find((one) => one.name.toLowerCase() === (extra.menu ?? '').toLowerCase()) ?? (extra.menu ? (menus.push({ name: extra.menu, items: [] }), menus.at(-1)!) : menus.at(-1));
    into?.items.push(id);
  }
  // Keep all look commands together, creating View if the template has none.
  const looks = (['dark', 'light', 'system'] as const).map(appearanceCommand);
  looks.push('look.tier');
  const viewMenu = menus.find((one) => one.name === 'View');
  if (viewMenu) viewMenu.items.push('-', ...looks);
  else menus.push({ name: 'View', items: looks });
  menus.push({ name: mount.panelMenu?.name ?? 'Window', items: [...panelItems, '-', 'layout.reset'], labels });
  menus.push({ name: 'Help', items: ['help.shortcuts', 'palette.open'] });

  const heard = new Set<(layout: TemplateLayout) => void>();
  const framed = window.parent !== window;
  let receiving = false;
  const told = () => {
    const now = layoutOf(template.id, app.dock);
    if (saveLayout && !receiving) kept.write(key, JSON.stringify(now));
    for (const one of heard) one(now);
    if (framed) window.parent.postMessage({ type: 'moonglass:layout', template: template.id, layout: now }, '*');
  };
  const handle: TemplateHandle<O> = {
    id: template.id,
    app,
    options,
    problems,
    layout: () => layoutOf(template.id, app.dock),
    apply: (given) => {
      const next = readLayout(given, template.id, template.panels);
      app.setDock(() => next);
    },
    reset: () => app.setDock(() => startingDock(template, options)),
    listen: (one) => (heard.add(one), () => void heard.delete(one)),
    dispose: () => {
      untour();
      unwear();
      unlisten();
      unshare?.();
      unkeys();
      removeEventListener('message', onMessage);
      parts.dispose?.();
      app.frames.stop();
      render(null, root);
    },
  };
  const restore = (startWith: unknown) => {
    try {
      handle.apply(startWith);
    } catch (error) {
      console.warn(`${template.id}: the layout kept was not used: ${(error as Error).message}`);
    }
  };
  const startWith = !apart && (mount.layout ?? (saveLayout ? kept.read(key) : null));
  if (startWith) restore(startWith);
  // Even a panel command that opens another view must leave this window on its own panel.
  const unlisten = app.listen(apart ? () => {
    const { root } = app.dock;
    if (root.kind !== 'group' || root.tabs.length !== 1 || root.active !== apart.id || root.strip !== false)
      alone();
  } : told);
  const unshare = (saveLayout ? mount.shared : undefined)?.listen((changed, value) => {
    if (changed !== key) return;
    receiving = true;
    try {
      restore(value);
    } finally {
      receiving = false;
    }
  });
  // A page that frames the editor may ask for its layout, or put one back.
  const onMessage = (event: MessageEvent) => {
    const said = event.data as { type?: string; layout?: unknown } | null;
    if (!said || typeof said !== 'object') return;
    if (said.type === 'moonglass:layout?') (event.source as Window | null)?.postMessage({ type: 'moonglass:layout', template: template.id, layout: handle.layout() }, '*');
    if (said.type === 'moonglass:apply') {
      try {
        handle.apply(said.layout);
      } catch (error) {
        (event.source as Window | null)?.postMessage({ type: 'moonglass:problem', template: template.id, problem: (error as Error).message }, '*');
      }
    }
  };
  addEventListener('message', onMessage);
  // A guided tour played over the template by the page that frames it, or by this page itself.
  const untour = bridgeTour(TEMPLATE_TOUR_WORD, app);
  const unkeys = hearKeys(app);
  if (apart) render(
    <div class="tpl" data-template={template.id}>
      <div class="tpl-body"><Workbench app={app} density={options.density ?? 'compact'} /></div>
      <Said words={words} />
      <Palette app={app} />
      <ShortcutsSheet app={app} />
    </div>, root);
  else render(<Frame template={template} options={options} parts={parts} menus={menus} app={app} words={words} />, root);
  return handle;
}

function Frame<O extends TemplateOptions>({ template, options, parts, menus, app, words }: { template: Template<O>; options: O; parts: Parts; menus: FrameMenu[]; app: MoonGlass; words: Words }) {
  const { tools: Tools, options: Options, bar: Bar } = parts;
  // One that fills the frame itself (decision 0232) has no bar and so no menus: the palette and the keys say its commands. The
  // desktop window's own buttons stand over its top right corner, where its heads leave them room.
  if (template.chrome.bare)
    return (
      <div class="tpl" data-template={template.id} data-bare="">
        <div class="tpl-body">
          <Workbench app={app} density={options.density ?? 'compact'} />
        </div>
        <div class="tpl-window">
          <DesktopChrome />
        </div>
        <Said words={words} />
        <Palette app={app} />
        <ShortcutsSheet app={app} />
      </div>
    );
  return (
    <div class="tpl" data-template={template.id}>
      <TopBar
        name={options.title || template.name}
        sub={template.name}
        end={
          <>
            {options.label ? (
              <Pill tone="accent" title="A sketch to agree on, not the application">
                {options.label}
              </Pill>
            ) : null}
            <SearchButton app={app} />
          </>
        }
      >
        <MenuBar app={app} menus={menus} />
        {Bar && <Bar />}
      </TopBar>
      {Options && <ToolOptions app={app} Options={Options} />}
      <div class="tpl-body">
        {Tools && (
          <aside class="tpl-tools">
            <Tools />
          </aside>
        )}
        <div class="tpl-dock">
          <Workbench app={app} density={options.density ?? 'compact'} main={template.main} viewport={options.viewport ?? 'over'} />
        </div>
      </div>
      <Said words={words} />
      <Palette app={app} />
      <ShortcutsSheet app={app} />
    </div>
  );
}

function ToolOptions({ app, Options }: { app: MoonGlass; Options: ComponentType }) {
  const row = useRef<HTMLDivElement>(null);
  useHeard(heard => app.listen(heard), () => app.tool);
  useCutEdges(row);
  return <div class="tpl-options" ref={row}><Options /></div>;
}

function Said({ words }: { words: Words }) {
  useHeard(words.listen);
  return (
    <Presence show={words.shown} kind="slide-up" distance="12px">
      <div class="tpl-said" role="status">
        {words.text}
      </div>
    </Presence>
  );
}

type FrameMenu = Menu & { labels?: Map<string, string> };

/** The bar's menus: each opens a list of its commands with their keys; the arrows move in it, Esc closes it. */
function MenuBar({ app, menus }: { app: MoonGlass; menus: FrameMenu[] }) {
  useHeard((heard) => app.commands.listen(heard));
  useHeard((heard) => app.listen(heard));
  useHeard((heard) => app.settingValues.listen(heard));
  const [open, setOpen] = useState<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const [one, setOne] = useState(false);
  const returnFocus = useRef(false);
  useLayoutEffect(() => {
    if (returnFocus.current) bar.current?.querySelector<HTMLButtonElement>('.tpl-menu-name')?.focus();
    returnFocus.current = false;
  }, [one]);
  useLayoutEffect(() => {
    let folded = false;
    return fitBar(bar.current!.closest<HTMLElement>('.mg-topbar')!, {
      names: names.current!,
      fold(next) {
        if (folded === next) return;
        returnFocus.current = !!bar.current?.contains(document.activeElement);
        folded = next;
        setOpen(null);
        setOne(next);
      },
    });
  }, []);
  const before = useRef<Element | null>(null);
  const bindings = app.bindings();
  const shut = (focusBack = true) => {
    setOpen(null);
    if (focusBack) (before.current as HTMLElement | null)?.focus?.();
  };
  const listed = () => bar.current?.querySelector<HTMLElement>('.tpl-menu-list:not([data-presence="leaving"])') ?? null;
  useEffect(hearOpeners, []);
  useLayoutEffect(() => {
    if (open === null) return;
    const away = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) shut(false);
    };
    const list = listed();
    const place = () => {
      if (!list?.offsetParent) return;
      const left = list.offsetParent.getBoundingClientRect().left;
      list.style.left = Math.min(0, innerWidth - left - list.offsetWidth - 8) + 'px';
    };
    const watch = new ResizeObserver(place);
    if (list) watch.observe(list);
    addEventListener('resize', place);
    place();
    addEventListener('pointerdown', away, true);
    focusLater(() => {
      const menu = listed();
      if (!one) return openedStop(menu, '[role^="menuitem"]');
      // A check in a later group is not the starting point of the whole menu.
      return lastPress()?.by === 'enter' ? menu : menu?.querySelector<HTMLElement>('.tpl-menu-item') ?? null;
    }, { still: true });
    return () => {
      watch.disconnect();
      removeEventListener('resize', place);
      removeEventListener('pointerdown', away, true);
    };
  }, [open]);
  const pressed = (event: KeyboardEvent) => {
    if (open === null) return;
    const items = [...(listed()?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (by: number) => items[((at < 0 && by < 0 ? 0 : at) + by + items.length) % items.length]?.focus();
    if (event.key === 'Escape' || pressedAgain(event, listed())) shut();
    else if (event.key === 'ArrowDown') go(1);
    else if (event.key === 'ArrowUp') go(-1);
    else if (event.key === 'Home') items[0]?.focus();
    else if (event.key === 'End') items.at(-1)?.focus();
    else if (!one && event.key === 'ArrowRight') setOpen((open + 1) % menus.length);
    else if (!one && event.key === 'ArrowLeft') setOpen((open - 1 + menus.length) % menus.length);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const listedHere = (id: string) => {
    const command = app.commands.get(id);
    // Show all commands omits itself from the palette, but Help still opens it.
    return id === '-' || (command && isListed(command) && (id === 'palette.open' || command.shown?.() !== false));
  };
  const lines = (menu: FrameMenu) => betweenItems(menu.items.filter(listedHere), id => id === '-').map((id, at) => {
    if (id === '-') return <hr key={`line${at}`} />;
    const command = app.commands.get(id);
    if (!command) return null;
    const chosen = command.checked?.();
    const checked = chosen ?? (id.startsWith('panel.') && !app.stays(id.slice(6)) ? Boolean(groupOf(app.dock.root, id.slice(6))) : undefined);
    return (
      <button
        key={id}
        type="button"
        role={chosen !== undefined ? 'menuitemradio' : checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
        aria-checked={checked}
        class="tpl-menu-item"
        onClick={() => {
          shut();
          app.run(id);
        }}
      >
        <span class="tpl-menu-check">{checked ? '✓' : ''}</span>
        <span class="tpl-menu-label">{menu.labels?.get(id) ?? command.name}</span>
        <kbd>{keysOf(bindings, id, mac)[0] ?? ''}</kbd>
      </button>
    );
  });
  const toggle = (i: number) => {
    if (open === i) return shut();
    if (open === null) before.current = document.activeElement;
    setOpen(i);
  };
  return (
    <div class="tpl-menubar" data-fit-menus="" role={one ? undefined : 'menubar'} ref={bar} onKeyDown={pressed}>
      {one && (
        <div class="tpl-menu">
          <button type="button" class="tpl-menu-name tpl-menu-all" aria-label="Menu" {...tooltip('Menu')}
            aria-haspopup="menu" aria-expanded={open === -1} onClick={() => toggle(-1)}>
            <Glyph name="menu" />
          </button>
          <Presence show={open === -1} kind="pop" origin="top left">
            <div class="tpl-menu-list" role="menu" tabIndex={-1} aria-label="Menu">
              {menus.map(menu => (
                <div key={menu.name} role="group" aria-label={menu.name}>
                  <div class="tpl-menu-heading">{menu.name}</div>
                  {lines(menu)}
                </div>
              ))}
            </div>
          </Presence>
        </div>
      )}
      <div class="tpl-names" ref={names} aria-hidden={one || undefined} role="none">
        {menus.map((menu, i) => (
          <div class="tpl-menu" key={menu.name}>
            <button
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={open === i}
              class="tpl-menu-name"
              onClick={() => toggle(i)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && open !== null && open !== i && setOpen(i)}
            >
              {menu.name}
            </button>
            <Presence show={open === i} kind="pop" origin="top left">
              <div class="tpl-menu-list" role="menu" aria-label={menu.name}>{lines(menu)}</div>
            </Presence>
          </div>
        ))}
      </div>
    </div>
  );
}
