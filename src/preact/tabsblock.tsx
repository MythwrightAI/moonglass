// A page's tabs block (gap 309, as Mythwright's page draws one, its cards 1275 and 1529): a row of tabs' names over a rule
// across the block, the one open in the words' ink with a line under it that glides, the rest dim; one tab's words shown
// under the row. Where the app lets it be written, its tabs are renamed, added, moved and removed where they stand: a
// double press or F2 writes a name over its tab (Enter keeps it, Esc leaves it), a + after the last adds one, a right
// press, Shift+F10 or the menu key opens Rename, Move left, Move right, the app's own lines (the block's words whole as
// text) and Remove, each saying its key; Alt and an arrow move one, Delete removes one, and a tab carried lands where its
// line shows. Every change is the app's (the block's words are its own); a tab that holds something is asked of before it
// goes, and the last there is never goes.
//
//   <TabsBlock app={app} label="Plans" tabs={tabs} open={open} onOpen={setOpen} edit={{ rename, add, move, remove }} />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { dragging, dropIndex } from '../core/drag.ts';
import { focusLater } from '../core/keyboard.ts';
import type { MenuItem } from '../core/menu.ts';
import { NEW_TAB, openAfterMove, openAfterRemove, tabName, tabStep } from '../core/tabsblock.ts';
import { tooltip } from '../core/tooltip.ts';
import { useCutEdges } from './cutedges.ts';
import { askSure } from './asked.tsx';
import { Glide } from './glide.tsx';

/** A tab: its name, its words, and whether it holds anything to ask of before it goes. */
export interface TabsBlockTab {
  title: string;
  body: ComponentChildren;
  holds?: boolean;
}

/** What is done to the block's tabs where they stand, each the app's: the names it is handed are kept apart already. */
export interface TabsBlockEdits {
  rename: (nth: number, name: string) => void;
  add: (name: string) => void;
  move: (from: number, to: number) => void;
  remove: (nth: number) => void;
  /** The app's own lines in a tab's menu, after the moves and before Remove: the block's words whole as text, say. */
  lines?: (nth: number) => readonly MenuItem[];
}

export interface TabsBlockProps {
  app: MoonGlass;
  tabs: readonly TabsBlockTab[];
  /** The tab open, by its place: the app's, told by `onOpen`. */
  open: number;
  onOpen: (nth: number) => void;
  /** Its tabs written where they stand; without it, the row only chooses. */
  edit?: TabsBlockEdits;
  /** What the row is called, for those who cannot see it. */
  label?: string;
  /** Beside the row at its right: the open tab's own mark, as a heading's link. */
  beside?: ComponentChildren;
}

let made = 0;

/**
 * A page's tabs: a row of their names over a rule, one tab's words shown under it, renamed, added, moved and removed where
 * they stand where the app lets them be written.
 * @also tabs in a page, tabbed content, tabs block, sections as tabs, rename a tab, add a tab, reorder tabs
 * @not a view's tabs over a table (ViewTabs), nor the window's tabs
 */
export function TabsBlock({ app, tabs, open: asked, onOpen, edit, label = 'Tabs', beside }: TabsBlockProps) {
  const titles = tabs.map((one) => one.title);
  const open = Math.max(0, Math.min(asked, tabs.length - 1));
  const id = useMemo(() => `mg-tabsblock-${++made}`, []);
  const menu = `mg.tabsblock-${id}`;
  const top = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  useCutEdges(row);
  const tabAt = (nth: number) => row.current?.querySelectorAll<HTMLElement>(':scope > [role="tab"]')[nth];
  // A name being written over its tab, and where; a tab added that is to be named as it comes.
  const [naming, setNaming] = useState<{ nth: number; was: string; box: { left: number; top: number; width: number; height: number } } | null>(null);
  const [toName, setToName] = useState<number | null>(null);
  // A tab being carried along the row: from where, and where the line stands.
  const carry = useRef<{ nth: number; x: number; y: number; going: boolean; to: number } | null>(null);
  const [drop, setDrop] = useState<number | null>(null);
  const dropped = useRef(false);
  const now = useRef({ tabs, open, edit, titles, onOpen });
  now.current = { tabs, open, edit, titles, onOpen };

  // A frame later, once the app has drawn the tabs, and only where the keyboard has not gone since (0056): a name left a
  // frame ago never takes it back from the box another is already being written in (moonglass-181).
  const focusTab = (nth: number) => focusLater(() => tabAt(nth));
  const rename = (nth: number) => {
    const button = tabAt(nth);
    const over = top.current;
    if (!button || !over || !now.current.edit) return;
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const [at, box] = [button.getBoundingClientRect(), over.getBoundingClientRect()];
    setNaming({ nth, was: now.current.titles[nth] ?? '', box: { left: at.left - box.left, top: at.top - box.top, width: Math.min(box.right - at.left, Math.max(at.width, 96)), height: at.height } });
  };
  const named = (keep: boolean, typed: string, back: boolean) => {
    const was = naming;
    if (!was) return;
    setNaming(null);
    const name = tabName(typed, now.current.titles.filter((_one, at) => at !== was.nth));
    if (keep && name && name !== was.was) now.current.edit?.rename(was.nth, name);
    if (back) focusTab(was.nth);
  };
  const add = () => {
    const { edit: can, titles: names } = now.current;
    if (!can) return;
    can.add(tabName(NEW_TAB, names));
    now.current.onOpen(names.length);
    setToName(names.length);
  };
  // The tab added is named once the app has drawn it.
  useLayoutEffect(() => {
    if (toName === null || toName >= tabs.length) return;
    setToName(null);
    rename(toName);
  }, [toName, tabs.length]);
  const move = (from: number, to: number) => {
    const { edit: can, tabs: all, open: was } = now.current;
    if (!can || from === to || to < 0 || to >= all.length) return;
    can.move(from, to);
    now.current.onOpen(openAfterMove(was, from, to));
    focusTab(to);
  };
  const remove = async (nth: number) => {
    const { edit: can, tabs: all } = now.current;
    const tab = all[nth];
    if (!can || !tab || all.length < 2) return;
    if (tab.holds && !(await askSure({ title: `Remove ${tab.title}?`, says: 'What it holds goes with it.', does: 'Remove', danger: true }))) return focusTab(nth);
    const { open: was, tabs: left } = now.current;
    can.remove(nth);
    now.current.onOpen(openAfterRemove(was, nth, left.length));
    focusTab(Math.min(nth, left.length - 2));
  };

  // A tab's menu, the kit's, opened by a right press, Shift+F10 or the menu key on a tab.
  useEffect(() => {
    if (!edit) return;
    return app.menus.add({
      id: menu,
      title: 'Tab',
      items: (context): readonly MenuItem[] => {
        const nth = Number(context);
        const count = now.current.tabs.length;
        const own = now.current.edit?.lines?.(nth) ?? [];
        return [
          { id: 'rename', label: 'Rename', key: 'F2', run: () => rename(nth) },
          ...(nth > 0 ? [{ id: 'left', label: 'Move left', key: 'Alt+←', run: () => move(nth, nth - 1) }] : []),
          ...(nth < count - 1 ? [{ id: 'right', label: 'Move right', key: 'Alt+→', run: () => move(nth, nth + 1) }] : []),
          ...own,
          ...(count > 1 ? [{ kind: 'separator' as const }, { id: 'remove', label: 'Remove', key: 'Delete', danger: true, run: () => void remove(nth) }] : []),
        ];
      },
    });
  }, [Boolean(edit)]);

  const onKey = (event: KeyboardEvent, nth: number) => {
    if (edit && event.key === 'F2') {
      event.preventDefault();
      return rename(nth);
    }
    if (edit && event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      return move(nth, nth + (event.key === 'ArrowLeft' ? -1 : 1));
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Delete, and Backspace, which a Mac's keyboard calls delete: a tab is a button, never a box written in.
    if (edit && !event.shiftKey && (event.key === 'Delete' || event.key === 'Backspace')) {
      event.preventDefault();
      return void remove(nth);
    }
    const to = tabStep(event.key, nth, tabs.length);
    if (to === null) return;
    event.preventDefault();
    tabAt(to)?.focus();
  };

  const middles = () => [...(row.current?.querySelectorAll<HTMLElement>(':scope > [role="tab"]') ?? [])].map((one) => one.getBoundingClientRect());
  const onDown = (event: PointerEvent, nth: number) => {
    dropped.current = false;
    if (!edit || event.button !== 0 || event.pointerType === 'touch' || tabs.length < 2 || naming) return;
    carry.current = { nth, x: event.clientX, y: event.clientY, going: false, to: nth };
  };
  const onMove = (event: PointerEvent, nth: number) => {
    const held = carry.current;
    if (!held || held.nth !== nth) return;
    if (!held.going) {
      if (!dragging(held, { x: event.clientX, y: event.clientY })) return;
      held.going = true;
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    const boxes = middles();
    held.to = dropIndex(event.clientX, boxes, 'x', nth);
    // The line stands between the two it would land between, of those that stay.
    const stay = boxes.filter((_box, at) => at !== nth);
    const frame = top.current?.getBoundingClientRect().left ?? 0;
    setDrop(held.to === nth ? null : (held.to === 0 ? stay[0]!.left : stay[held.to - 1]!.right) - frame - 1);
  };
  const onUp = (nth: number) => {
    const held = carry.current;
    carry.current = null;
    setDrop(null);
    if (!held?.going) return;
    dropped.current = true;
    if (held.to !== nth) move(nth, held.to);
  };
  const onCancel = () => {
    carry.current = null;
    setDrop(null);
  };
  // Esc lets a tab being carried go where it was.
  useEffect(() => {
    if (drop === null) return;
    const away = (event: KeyboardEvent) => event.key === 'Escape' && (event.preventDefault(), (dropped.current = Boolean(carry.current?.going)), onCancel());
    window.addEventListener('keydown', away, true);
    return () => window.removeEventListener('keydown', away, true);
  }, [drop !== null]);

  return (
    <div class="mg-tabsblock" data-writes={edit ? '' : undefined}>
      <div class="mg-tabsblock-top" ref={top}>
        <div class={`mg-tabsblock-row${drop !== null ? ' is-carrying' : ''}`} role="tablist" aria-label={label} ref={row}>
          {tabs.map((tab, nth) => (
            <button
              key={tab.title}
              type="button"
              role="tab"
              id={`${id}-tab-${nth}`}
              class="mg-tabsblock-tab"
              aria-selected={nth === open}
              aria-controls={`${id}-panel-${nth}`}
              tabIndex={nth === open ? 0 : -1}
              aria-keyshortcuts={edit ? 'F2 Delete Alt+ArrowLeft Alt+ArrowRight' : undefined}
              data-menu={edit ? menu : undefined}
              data-menu-context={edit ? String(nth) : undefined}
              onClick={() => {
                if (dropped.current) return void (dropped.current = false);
                onOpen(nth);
              }}
              onDblClick={(event) => edit && (event.preventDefault(), rename(nth))}
              onKeyDown={(event) => onKey(event, nth)}
              onPointerDown={(event) => onDown(event, nth)}
              onPointerMove={(event) => onMove(event, nth)}
              onPointerUp={() => onUp(nth)}
              onPointerCancel={onCancel}
            >
              {tab.title}
            </button>
          ))}
          <Glide chosen='[aria-selected="true"]' class="mg-tabsblock-mark" axis="x" />
        </div>
        {edit && (
          <button type="button" class="mg-tabsblock-add" aria-label="Add a tab" {...tooltip('Add a tab')} onMouseDown={(event) => event.preventDefault()} onClick={add}>
            +
          </button>
        )}
        {beside}
        {naming && <TabNaming key={naming.nth} was={naming.was} box={naming.box} done={named} />}
        {drop !== null && <div class="mg-tabsblock-drop" style={{ left: `${drop}px` }} aria-hidden="true" />}
      </div>
      {tabs.map((tab, nth) => (
        <section key={tab.title} class="mg-tabsblock-panel" role="tabpanel" id={`${id}-panel-${nth}`} aria-labelledby={`${id}-tab-${nth}`} hidden={nth !== open}>
          <div class="mg-tabsblock-printed">{tab.title}</div>
          {tab.body}
        </section>
      ))}
    </div>
  );
}

/** The box a tab's name is written in, over its tab: Enter keeps it, Esc leaves it, and going elsewhere keeps it. */
function TabNaming({ was, box, done }: { was: string; box: { left: number; top: number; width: number; height: number }; done: (keep: boolean, typed: string, back: boolean) => void }) {
  const field = useRef<HTMLInputElement>(null);
  const over = useRef(false);
  const [width, setWidth] = useState(box.width);
  const end = (keep: boolean, typed: string, back: boolean) => {
    if (over.current) return;
    over.current = true;
    done(keep, typed, back);
  };
  useLayoutEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  return (
    <input
      spellcheck={false}
      ref={field}
      type="text"
      class="mg-tabsblock-rename"
      value={was}
      aria-label={`Name of the tab ${was}`}
      style={{ left: `${box.left}px`, top: `${box.top}px`, height: `${box.height}px`, width: `${width}px` }}
      onInput={(event) => setWidth(Math.max(box.width, event.currentTarget.scrollWidth + 2))}
      onKeyDown={(event) => {
        // What is typed here is the name's, and no key of the page's.
        event.stopPropagation();
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          end(true, event.currentTarget.value, true);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          end(false, '', true);
        }
      }}
      onBlur={(event) => end(true, event.currentTarget.value, false)}
    />
  );
}
