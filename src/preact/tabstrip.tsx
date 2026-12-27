// A group's tab strip, drawn as tabs are in the editors people know: the tab showing takes the panel's own surface
// and joins the panel below it; the others sit on a slightly darker strip. A tab has its view's icon where the app
// draws one, a label that is cut short with the whole of it in its tooltip, and a close button that shows on the tab
// showing or on the tab under the pointer (a middle click closes too). Too many tabs to fit scroll, with the edges
// faded, and a button lists them all. A tab is dragged to another group or an edge (`tabdrag.ts`), with a ghost of
// it and a line where it will land. The arrow keys, Home and End move along the strip; the app's tab keys (Ctrl+Tab,
// Ctrl+W, Ctrl+PgUp/PgDn) are in the built-in keymap.
//
// Its tabs are each as wide as their words, or all one width as Mythwright's window has them (the `tab-sizing` and
// `tab-width` tokens, gap 205); where the app registers the command `tabs.new`, a + right after the last tab runs it. As a
// browser's (`tab-look: browser`, decision 0208), the row is a band darker than the page, the chosen tab cut out of it with
// rounded top corners and shoulders that flare into the band, the cut drawn by the gliding mark itself (`tablook.css`).

import { focusLater } from '../core/keyboard.ts';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { keysOf } from '../core/commands.ts';
import type { MoonGlass } from '../core/app.ts';
import type { Group } from '../core/dock.ts';
import { activate } from '../core/dock.ts';
import { cutEdges } from '../core/cutedges.ts';
import { usePutAway } from './opener.ts';
import type { Presented } from './presence.tsx';
import { presenceProps, usePresence } from './presence.tsx';
import { justDropped, pressTab } from './tabdrag.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glide } from './glide.tsx';

/** Tabs from which the strip offers its list of all of them, whether or not they overflow. */
const MANY = 6;

/** The command whose + stands after the last tab, where the app registers it. */
const NEW_TAB = 'tabs.new';
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Tabs in a row over what they show: chosen, closed, moved by a drag, and scrolled where they do not fit.
 * @also tabs, tab bar
 */
export function TabStrip({ app, group, icon }: { app: MoonGlass; group: Group; icon?: (glyph: string) => ComponentChildren }) {
  const strip = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ left: false, right: false });
  const [listing, setListing] = useState(false);
  // The list of all tabs pops from the button at the strip's right end, and leaves the same way.
  const listed = usePresence(listing, { kind: 'pop', origin: 'top right' });
  // The tokens that size the tabs, and the command a + runs, heard as they change.
  const [, again] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    const unheard = [app.tokens.listen((ids) => (ids.includes('tab-sizing') || ids.includes('tab-width') || ids.includes('tab-look')) && again(0)), app.commands.listen(() => again(0))];
    return () => unheard.forEach((one) => one());
  }, []);
  const sizing = app.tokens.choice('tab-sizing');
  const look = app.tokens.choice('tab-look');
  const adding = app.commands.get(NEW_TAB);

  // The edges fade where there is more to scroll to, and the tab showing is kept in sight.
  useLayoutEffect(() => {
    const el = strip.current!;
    const measure = () => {
      const { left, right } = cutEdges({ left: el.scrollLeft, width: el.clientWidth, whole: el.scrollWidth });
      setFade((was) => (was.left === left && was.right === right ? was : { left, right }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, []);
  useLayoutEffect(() => {
    strip.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [group.active, group.tabs.length]);

  const show = (id: string, focus: boolean) => {
    app.setDock((was) => activate(was, id));
    if (focus) focusLater(() => document.querySelector<HTMLElement>(`[data-group="${CSS.escape(group.id)}"] [role="tab"][aria-selected="true"]`));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const at = group.tabs.indexOf(group.active ?? '');
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: group.tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = group.tabs[(to + group.tabs.length) % group.tabs.length];
    if (next) show(next, true);
  };
  const overflow = fade.left || fade.right || group.tabs.length >= MANY;

  return (
    <div class="mg-tabbar" data-look={look === 'browser' ? 'browser' : undefined} data-fade-left={fade.left || undefined} data-fade-right={fade.right || undefined}>
      <div class="mg-tabs" data-sizing={sizing === 'words' ? undefined : sizing} role="tablist" aria-label="Views" ref={strip} onKeyDown={onKeyDown}>
        {/* The tab showing's surface glides to the tab shown next (decision 0047). */}
        <Glide chosen='[aria-selected="true"]' class="mg-tab-mark" focus />
        {group.tabs.map((id) => {
          const view = app.views.get(id);
          const title = view?.title ?? id;
          const showing = id === group.active;
          return (
            <div
              key={id}
              class="mg-tab"
              role="tab"
              id={`tab-${id}`}
              data-menu="mg.tab"
              data-menu-context={id}
              aria-selected={showing}
              aria-controls={`view-${id}`}
              tabIndex={showing ? 0 : -1}
              {...tooltip(title)}
              onPointerDown={(event) => !(event.target as Element).closest('.mg-tab-close') && pressTab(app, id, title, event)}
              onClick={() => !justDropped() && show(id, false)}
              onAuxClick={(event) => event.button === 1 && app.closeTab(id)}
              onMouseDown={(event) => event.button === 1 && event.preventDefault()}
            >
              {view?.glyph && icon && (
                <span class="mg-tab-icon" aria-hidden="true">
                  {icon(view.glyph)}
                </span>
              )}
              <span class="mg-tab-title">{title}</span>
              {!app.stays(id) && <button type="button" class="mg-tab-close" aria-label={`Close ${title}`} {...tooltip(`Close ${title}`)} tabIndex={-1} onClick={() => app.closeTab(id)}>
                <svg viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 3l6 6M9 3l-6 6" />
                </svg>
              </button>}
            </div>
          );
        })}
        {/* Snug after the last tab, a + for a new one, as a browser's (gap 205). */}
        {adding && (
          <button
            type="button"
            class="mg-tabs-new"
            aria-label={adding.name}
            {...tooltip(adding.name, keysOf(app.bindings(), NEW_TAB, mac)[0])}
            onClick={() => app.run(NEW_TAB)}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M6 2v8M2 6h8" />
            </svg>
          </button>
        )}
      </div>
      {overflow && (
        <div class="mg-tabs-all">
          <button type="button" class="mg-tabs-all-button" aria-haspopup="menu" aria-expanded={listing} aria-label="All tabs" {...tooltip('All tabs')} onClick={() => setListing(!listing)}>
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 4.5l3 3 3-3" />
            </svg>
          </button>
          {listed.rendered && <TabList app={app} group={group} icon={icon} shown={listed} done={() => setListing(false)} pick={(id) => show(id, true)} />}
        </div>
      )}
    </div>
  );
}

function TabList({ app, group, icon, shown, done, pick }: { app: MoonGlass; group: Group; icon?: (glyph: string) => ComponentChildren; shown: Presented; done: () => void; pick: (id: string) => void }) {
  const menu = useRef<HTMLUListElement>(null);
  // Leaving, it is no longer there to be clicked away from; opened again while it leaves, it takes the keyboard again.
  const there = shown.phase !== 'leaving';
  useLayoutEffect(() => {
    if (there) menu.current?.querySelector<HTMLElement>('[aria-checked="true"], [role="menuitemradio"]')?.focus();
  }, [there]);
  usePutAway(there, () => menu.current, done);
  const onKeyDown = (event: KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      done();
      menu.current?.parentElement?.querySelector<HTMLElement>('.mg-tabs-all-button')?.focus();
    } else if (to !== undefined) {
      event.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    }
  };
  return (
    <ul {...presenceProps(shown, 'mg-tabs-menu')} role="menu" aria-label="All tabs" ref={menu} onKeyDown={onKeyDown}>
      {group.tabs.map((id) => {
        const view = app.views.get(id);
        return (
          <li
            key={id}
            role="menuitemradio"
            aria-checked={id === group.active}
            tabIndex={-1}
            onClick={() => {
              pick(id);
              done();
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              pick(id);
              done();
            }}
          >
            <span class="mg-tab-icon" aria-hidden="true">
              {view?.glyph && icon ? icon(view.glyph) : null}
            </span>
            {view?.title ?? id}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * One of two to five choices side by side in one control. A segmented control: two to five views of one thing (Map,
 * List, Chart of the same data), not documents, so none closes, moves or overflows. A radio group to a screen
 * reader; ← and → (and ↑ ↓) choose. Its one mark glides from the choice before to the one now (decision 0023), at
 * once with calm motion or at flat.
 * @also toggle between views, choose one of a few, a row of choices with one pressed, radio buttons, yes no maybe, switch, today or the week
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  names,
  counts,
  height,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  names?: Partial<Record<T, string>>;
  /** A count beside an option's name, in faint ink; the chosen option is then bold (gap 74). */
  counts?: Partial<Record<T, number | string>>;
  /** Each option's height in pixels for this one, over the `segmented-height` token; the row 6 px taller (gap 160). */
  height?: number;
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = options[(options.indexOf(value) + step + options.length) % options.length]!;
    onChange(next);
    const group = (event.currentTarget as HTMLElement).parentElement;
    focusLater(() => group?.querySelector<HTMLElement>('[aria-checked="true"]'));
  };
  return (
    <div class={`mg-segmented${counts ? ' has-counts' : ''}`} role="radiogroup" aria-label={label} style={height ? { '--mg-segmented-height': `${height}px` } : undefined}>
      <Glide chosen='[aria-checked="true"]' class="mg-segmented-mark" focus />
      {options.map((one) => (
        <button key={one} type="button" role="radio" aria-checked={one === value} tabIndex={one === value ? 0 : -1} onClick={() => onChange(one)} onKeyDown={onKeyDown}>
          {names?.[one] ?? one}
          {counts?.[one] !== undefined && <span class="mg-segmented-count">{counts[one]}</span>}
        </button>
      ))}
    </div>
  );
}
