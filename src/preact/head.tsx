// A page's head and what stands under it (decisions 0069 and 0075): the page head, big as a document's or compact as a
// table's or a channel's (where it is above the title, what is said beside the title, quiet words and icon buttons at
// the right, no rule under it); and the row of a thing's views and the row of its tools, which a table's views and a
// board's head share: view tabs each with its layout's icon, a + that adds one, the tools as icons named by their tips,
// a search opened by its magnifier, and the one main action at the right.

import { useTextChange } from './textchange.ts';
import { focusLater } from '../core/keyboard.ts';
import type { AnchorHTMLAttributes, ComponentChildren, RefObject } from 'preact';
import { useCallback, useLayoutEffect, useRef } from 'preact/hooks';
import { tooltip } from '../core/tooltip.ts';
import { useCutEdges } from './cutedges.ts';
import { Glide } from './glide.tsx';
import { Glyph } from './glyphs.tsx';

/** A step of where a page is: its title, and where it goes (an `href`, or `placeLink`'s props); the last is the page. */
export interface PageWhere {
  title: string;
  link?: AnchorHTMLAttributes<HTMLAnchorElement>;
}

export interface PageHeadProps {
  title: ComponentChildren;
  /** Said under a big title; beside a compact one, on its baseline (a table's "3 notes"). */
  said?: ComponentChildren;
  /** The page's buttons at the right of its head. */
  actions?: ComponentChildren;
  /** Quiet words before the buttons (when it was edited), giving way before any button does. */
  quiet?: ComponentChildren;
  children?: ComponentChildren;
  label?: string;
  /**
   * `big` (the usual): a document's head, its title big with a rule under it. `compact`: a table's or a channel's.
   * `top`: a page's top row (decision 0079), where it is then its icon and title on one line that stays in sight.
   * `path`: a file's head (decision 0126, gap 159): where it is and the title at the end of it, on one line at the
   * path's size (`page-path-size`), what is said beside it on its baseline in the faint ink, the body filling under it.
   */
  look?: 'big' | 'compact' | 'top' | 'path';
  /**
   * What follows the title on its line in the path look, before what is said (gap 200: a file's View and Edit, as
   * Mythwright's file head has them after the name), on the same baseline; the actions stay at the right.
   */
  beside?: ComponentChildren;
  /** Where the page is, a path above its head (`shop › Notes`), or before its title in the top row; each step but the
   *  last goes there. */
  where?: readonly PageWhere[];
  /** What stands between the steps of where it is: › by default. */
  sep?: string;
  /** The page's icon or mark, the app's, before its title: in the top row, and in a big or compact head (gap 59). */
  icon?: ComponentChildren;
  /**
   * A big or compact head's buttons go under its title where the title and what is said beside it (a long path) leave
   * them no room, at the line's start, as Mythwright's heads do (gap 89); the usual keeps them on the title's line, what
   * is said giving way.
   */
  wrap?: boolean;
  /**
   * Where a compact head's tools stand: at its end (the usual), or beside its title, 8 px apart and wrapping under it
   * where they run out of room, as Mythwright's graph lays its head (gap 171).
   */
  actionsAt?: 'end' | 'title';
}

/** A page's head (decision 0069): its title, its buttons at the right; the body scrolls under it. */
export function PageHead({ title, said, actions, quiet, children, label, look = 'big', where, sep = '›', icon, wrap = false, actionsAt = 'end', beside }: PageHeadProps) {
  const path = (steps: readonly PageWhere[], lastIsPage: boolean) =>
    steps.map((step, at) => {
      const last = lastIsPage && at === steps.length - 1;
      return (
        <span key={`${at}-${step.title}`} class="mg-page-step">
          {last || !step.link ? (
            <span class={last ? 'mg-page-crumb mg-page-here' : 'mg-page-crumb'} aria-current={last ? 'page' : undefined}>
              {step.title}
            </span>
          ) : (
            <a class="mg-page-crumb" {...step.link}>
              {step.title}
            </a>
          )}
          {!last && (
            <span class="mg-page-sep" aria-hidden="true">
              {sep}
            </span>
          )}
        </span>
      );
    });
  if (look === 'top') {
    // One row that stays in sight: the way to the page, then its icon and its title; what it offers at the right.
    return (
      <section class="mg-page mg-page-top" aria-label={label}>
        <header class="mg-page-head">
          <nav class="mg-page-where" aria-label="Where this is">
            {path(where ?? [], false)}
            {icon && <span class="mg-page-icon">{icon}</span>}
            <h1 class="mg-page-title">{title}</h1>
            {said && <span class="mg-page-said">{said}</span>}
          </nav>
          {(actions || quiet) && (
            <div class="mg-page-actions">
              {quiet && <span class="mg-page-quiet">{quiet}</span>}
              {actions}
            </div>
          )}
        </header>
        <div class="mg-page-body" tabIndex={0}>
          {children}
        </div>
      </section>
    );
  }
  if (look === 'path') {
    // A compact head whose title stands at the end of where it is, as a file's head reads `shop / tools / prices.txt`.
    return (
      <section class="mg-page mg-page-compact mg-page-path" aria-label={label}>
        <header class="mg-page-head" data-wrap={wrap || undefined}>
          <div class="mg-page-titles">
            <span class="mg-page-line">
              {where && where.length > 0 && (
                <nav class="mg-page-where" aria-label="Where this is">
                  {path(where, false)}
                </nav>
              )}
              <h1 class="mg-page-title">
                {icon && (
                  <span class="mg-page-icon mg-page-mark" aria-hidden="true">
                    {icon}
                  </span>
                )}
                {title}
              </h1>
            </span>
            {beside && <span class="mg-page-beside">{beside}</span>}
            {said && <span class="mg-page-said">{said}</span>}
          </div>
          {wrap && (actions || quiet) && <span class="mg-page-grow" aria-hidden="true" />}
          {(actions || quiet) && (
            <div class="mg-page-actions">
              {quiet && <span class="mg-page-quiet">{quiet}</span>}
              {actions}
            </div>
          )}
        </header>
        <div class="mg-page-body" tabIndex={0}>
          {children}
        </div>
      </section>
    );
  }
  return (
    <section class={look === 'compact' ? 'mg-page mg-page-compact' : 'mg-page'} aria-label={label}>
      {where && where.length > 0 && (
        <nav class="mg-page-where" aria-label="Where this is">
          {path(where, true)}
        </nav>
      )}
      <header class="mg-page-head" data-wrap={wrap || undefined} data-actions={actionsAt === 'title' ? 'title' : undefined}>
        <div class="mg-page-titles">
          <h1 class="mg-page-title">
            {icon && (
              <span class="mg-page-icon mg-page-mark" aria-hidden="true">
                {icon}
              </span>
            )}
            {title}
          </h1>
          {said && <p class="mg-page-said">{said}</p>}
        </div>
        {wrap && (actions || quiet) && <span class="mg-page-grow" aria-hidden="true" />}
        {(actions || quiet) && (
          <div class="mg-page-actions">
            {quiet && <span class="mg-page-quiet">{quiet}</span>}
            {actions}
          </div>
        )}
      </header>
      <div class="mg-page-body" tabIndex={0}>
        {children}
      </div>
    </section>
  );
}

export interface IconButtonProps {
  /** What it is called, said by its tip and to a screen reader. */
  label: string;
  /** The app's drawing, or a kit glyph by name. */
  icon: ComponentChildren | string;
  onPress?: (event: MouseEvent) => void;
  /** A button that stays pressed while what it opens is open (a panel, a search), a ground laid under it. */
  pressed?: boolean;
  /**
   * Something the app keeps on or off (Follow, moonglass-197): on, the same drawing filled and its words in the text's ink,
   * with no ground laid, as Mythwright's bell; said to be pressed either way.
   */
  on?: boolean;
  /** A count beside its drawing (the rules a filter has). */
  count?: number;
  /** A mark on it where the app says something is so (a rule paused, a filter on): its words, said with its name (gap 75). */
  marked?: string | null;
  /** Words beside its drawing, where a head says it (Follow). */
  words?: string;
  /** The key that presses it, said in its tip. */
  keys?: string;
  /** The menu it opens (`app.menus`), as a press opens a menu by the keys. */
  menu?: string;
  menuContext?: string;
  /** Whether what it opens beside it, no menu but the app's own (a picker), is open: said on it. */
  open?: boolean;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  class?: string;
  /**
   * `more`: a line's ⋯ as Mythwright draws one (gaps 166 and 173): 22 px, quiet, no tip, not seen until the line or
   * row holding it (a table's row, an outline's line, or what says `data-more-row`) is pointed at or holds the keyboard.
   * `worded`: an icon and its `words` as Mythwright's Comment on the row over a page being written (moonglass-92, gap
   * 251): 30 px tall, the words at 12.5 px on the look's line, 8 px in, 6 apart, in the dim ink.
   */
  look?: 'more' | 'worded';
  /** Left out of Tab's order, where the keys reach what it does another way (a tree's line by Shift+F10). */
  skip?: boolean;
  /**
   * It cannot be pressed as things stand (gap 165): why not, said by its tip with its name. It is still reached by Tab,
   * so the reason can be read, and drawn faint.
   */
  disabled?: string;
}

/** Opens the menu an element names (`data-menu`) under it, as the keys open one, so the keyboard goes in and back. */
export function openMenuOf(element: HTMLElement): void {
  element.focus();
  element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }));
}

/**
 * A square button drawn as an icon, named by its tip: a head's link, pin and gear, a view's filter, sort and
 * search.
 * @also button, toolbar button, icon, quick add
 */
export function IconButton({ label, icon, onPress, pressed, on, count, marked, words, keys, menu, menuContext, open, buttonRef, class: own, look, skip, disabled }: IconButtonProps) {
  const named = disabled ? `${label}: ${disabled}` : marked ? `${label} (${marked})` : label;
  return (
    <button
      ref={buttonRef}
      type="button"
      class={`mg-icon-button${look === 'more' ? ' mg-more' : ''}${count ? ' mg-icon-counted' : ''}${words ? ' mg-icon-worded' : ''}${own ? ` ${own}` : ''}`}
      data-look={look === 'worded' ? 'worded' : undefined}
      tabIndex={skip ? -1 : undefined}
      aria-label={named}
      aria-pressed={on ?? pressed}
      data-on={on ? '' : undefined}
      aria-disabled={disabled ? true : undefined}
      aria-haspopup={menu ? 'menu' : open === undefined ? undefined : 'dialog'}
      // Open, the menu says so on it itself.
      aria-expanded={menu ? false : open}
      data-menu={disabled ? undefined : menu}
      data-menu-context={menu ? menuContext : undefined}
      // A line's ⋯ says nothing pointed at: a tip at a line's end would lie over what is beside it.
      {...(look === 'more' ? {} : tooltip(named, keys))}
      onClick={(event) => {
        if (disabled) return;
        if (menu) return openMenuOf(event.currentTarget as HTMLElement);
        onPress?.(event);
      }}
    >
      {typeof icon === 'string' ? <Glyph name={icon} /> : icon}
      {count ? <span class="mg-icon-count">{count}</span> : null}
      {marked ? <span class="mg-icon-mark" aria-hidden="true" /> : null}
      {words && <span class="mg-icon-words">{words}</span>}
    </button>
  );
}

/** A view among a thing's views: its name, and its layout's icon. */
export interface ViewTabItem {
  id: string;
  name: string;
  icon?: ComponentChildren;
  /**
   * A mark after its name (gap 149, Mythwright's pin on a tab pinned for everyone), in the faint ink; the app says what
   * it means in the mark's own label.
   */
  after?: ComponentChildren;
  /** A count after its name in the faint ink (Mythwright's Pinned 3). */
  count?: number | string;
  /** What its × says, where it may be taken away (`onDrop`): drawn on the tab shown and one pointed at, and Delete on it. */
  drop?: string;
}

export interface ViewTabsProps {
  /** What they are the views of, said as "<label>: views". */
  label: string;
  tabs: readonly ViewTabItem[];
  /** The view shown. */
  at: string;
  onPick: (id: string) => void;
  /** The menu each tab opens (`app.menus`, its context the view's id): rename, duplicate, remove. */
  menu?: string;
  /** The view being renamed in its tab, and what is told the name written (nothing on Esc). */
  renaming?: string | null;
  onRenamed?: (id: string, name: string | null) => void;
  /** The + at the end: a press, or the menu it opens (the layouts a view may have). */
  onAdd?: () => void;
  addMenu?: string;
  addLabel?: string;
  /** What stands at the right end of the tabs' row (gap 50): an action of the thing's own, as a board's Add card. */
  end?: ComponentChildren;
  /** Told a tab taken away by its × or by Delete on it (gap 127). */
  onDrop?: (id: string) => void;
  /** What stands at the row's start, before the tabs (a tools panel's » that folds it away). */
  start?: ComponentChildren;
  /**
   * A thing's views (the usual), or the row of a tools panel beside a channel as Mythwright's (`tools`, gap 127): 14 px
   * over it and 10 at its sides, the tabs as tall as the row down to its foot, the one pointed at told by its words alone.
   * Or a drawer's row of tabs as Mythwright's beside a page (`drawer`, gap 182, its `DrawerTabs`): close together, 6 px
   * in, each as wide chosen as not, a count said "(3)" in the faint ink, nothing drawn behind the one pointed at.
   */
  look?: 'views' | 'tools' | 'drawer';
}

/** A drawer's tab's count as Mythwright says it, " (3)", and nothing for none. */
const drawerCount = (count: number | string | undefined): string => (count === undefined || count === '' || count === 0 ? '' : ` (${count})`);

/** Turns a row of tabs wider than it is along with the wheel. */
const sideways = (event: WheelEvent) => {
  const row = event.currentTarget as HTMLElement;
  if (row.scrollWidth <= row.clientWidth || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  row.scrollLeft += event.deltaY;
  event.preventDefault();
};

/**
 * A thing's views as tabs, each with its icon. A thing's views as tabs, each with its layout's icon, the one shown
 * in the text's ink with a line under it.
 * @also tabs, tab bar, views
 */
export function ViewTabs({ label, tabs, at, onPick, menu, renaming, onRenamed, onAdd, addMenu, addLabel = 'New view', end, onDrop, start, look = 'views' }: ViewTabsProps) {
  const row = useRef<HTMLDivElement>(null);
  useCutEdges(row);
  const list = (
    <div ref={row} class="mg-viewtabs" data-look={look === 'views' ? undefined : look} role="tablist" aria-label={look === 'views' ? `${label}: views` : label} onWheel={sideways}>
      <Glide chosen='[aria-selected="true"]' class="mg-viewtabs-mark" axis="x" />
      {tabs.map((one) =>
        renaming === one.id ? (
          <span key={one.id} role="tab" class="mg-viewtab mg-viewtab-naming" aria-selected={one.id === at}>
            {one.icon && <span class="mg-viewtab-icon">{one.icon}</span>}
            <Renamed name={one.name} onDone={(name) => onRenamed?.(one.id, name)} />
          </span>
        ) : (
          <button
            key={one.id}
            type="button"
            role="tab"
            class="mg-viewtab"
            data-tab={one.id}
            aria-selected={one.id === at}
            aria-keyshortcuts={one.drop && onDrop ? 'Delete' : undefined}
            data-menu={menu}
            data-menu-context={menu ? one.id : undefined}
            onClick={() => onPick(one.id)}
            onKeyDown={one.drop && onDrop ? (event) => event.key === 'Delete' && (event.preventDefault(), onDrop(one.id)) : undefined}
          >
            {one.icon && <span class="mg-viewtab-icon">{one.icon}</span>}
            {look === 'drawer' ? (
              // Its words held at their width in bold (unseen, under them), so a tab is as wide chosen as not.
              <span class="mg-viewtab-held" data-words={`${one.name}${drawerCount(one.count)}`}>
                <span class="mg-viewtab-name">
                  {one.name}
                  {drawerCount(one.count) && <span class="mg-viewtab-count">{drawerCount(one.count)}</span>}
                </span>
              </span>
            ) : (
              <span class="mg-viewtab-name">{one.name}</span>
            )}
            {look !== 'drawer' && one.count !== undefined && <span class="mg-viewtab-count">{one.count}</span>}
            {one.after && <span class="mg-viewtab-after">{one.after}</span>}
            {one.drop && onDrop && (
              <span
                class="mg-viewtab-drop"
                role="button"
                aria-label={one.drop}
                {...tooltip(one.drop, 'Delete')}
                onClick={(event) => (event.stopPropagation(), onDrop(one.id))}
              >
                ×
              </span>
            )}
          </button>
        ),
      )}
      {(onAdd || addMenu) && <IconButton label={addLabel} icon="plus" class="mg-viewtabs-add" menu={addMenu} onPress={onAdd} />}
    </div>
  );
  if (!end && !start && look !== 'tools') return list;
  return (
    <div class={`mg-viewtabs-row${look === 'tools' ? ' is-tools' : ''}`}>
      {start && <span class="mg-viewtabs-start">{start}</span>}
      {list}
      {end && <span class="mg-viewtabs-end">{end}</span>}
    </div>
  );
}

/** A view's name written in its tab: Enter keeps it, Esc leaves it as it was, as does the caret leaving with nothing. */
function Renamed({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const box = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useLayoutEffect(() => {
    const element = box.current;
    if (element) focusLater(() => element, { then: () => element.select() });
  }, []);
  const finish = (name: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(name);
  };
  return (
    <input
      spellcheck={false}
      ref={box}
      class="mg-viewtab-field"
      aria-label="The view's name"
      defaultValue={name}
      size={Math.max(2, name.length)}
      onInput={(event) => (event.currentTarget.size = Math.max(2, event.currentTarget.value.length))}
      onKeyDown={(event) => {
        if (event.key === 'Enter') (event.preventDefault(), finish(event.currentTarget.value.trim() || null));
        if (event.key === 'Escape') (event.preventDefault(), event.stopPropagation(), finish(null));
      }}
      onBlur={(event) => finish(event.currentTarget.value.trim() || null)}
    />
  );
}

/** A row of a view's tools: icons at the left, what the app adds after them, and its one main action at the right. */
export function ViewTools({ label, children, end }: { label: string; children?: ComponentChildren; end?: ComponentChildren }) {
  return (
    <div class="mg-viewtools" role="toolbar" aria-label={`${label}: tools`}>
      {children}
      {end && <span class="mg-viewtools-end">{end}</span>}
    </div>
  );
}

/**
 * A search opened by its magnifier: words beside it with no box round them, narrowing what is shown as they are
 * typed. Esc empties it, and a second Esc (or the magnifier) closes it; it stays open while it has words.
 * @also search box, filter a list, find a row
 */
export function FindWords({ label, words, onWords, open, onOpen }: { label: string; words: string; onWords: (words: string) => void; open: boolean; onOpen: (open: boolean) => void }) {
  const search = useTextChange<HTMLInputElement>(words);
  const box = search.ref;
  const shown = open || words !== '';
  // Opened (by its magnifier, or by the app): the keyboard goes to the words as they are drawn, before a key typed next
  // can miss them.
  const opening = useRef(open);
  opening.current = open;
  const words$ = useCallback((element: HTMLInputElement | null) => {
    box.current = element;
    if (element && opening.current) element.focus();
  }, []);
  return (
    <span class={`mg-find${shown ? ' mg-find-open' : ''}`}>
      <IconButton label={`Search ${label}`} icon="search" pressed={shown} onPress={() => (shown ? (onWords(''), onOpen(false)) : onOpen(true))} />
      {shown && (
        <input
          spellcheck={false}
          {...search}
          ref={words$}
          class="mg-find-words"
          type="search"
          placeholder="Search"
          aria-label={`Search ${label}`}
          onInput={(event) => onWords(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.isComposing || event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            if (words) onWords('');
            else onOpen(false);
          }}
          onBlur={() => !words && onOpen(false)}
        />
      )}
    </span>
  );
}
