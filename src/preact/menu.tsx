// Menus in Preact (decision 0027): the one menu open, drawn on the page's body by presence, for anything that says
// `data-menu` (and `data-menu-context`): a right-click opens it at the pointer, Shift+F10 or the menu key beside what
// has the keyboard, a long press on a touch screen at the finger. The keyboard is in it as it opens: ↑ ↓ Home End move
// (skipping what cannot be chosen), letters jump to what starts with them, → opens a submenu and ← closes it, Enter
// and Space choose, Esc and Tab close it and give the keyboard back. A submenu opens as the pointer rests on its item,
// and stays open while the pointer crosses other items on its way there. A press on the button that opened one, or Enter
// or Space again, closes it (decision 0174). One that only has words to read, where its app says `toRead`, is a dialog
// with the keyboard on its first words, so that they are read out, and the arrows scroll it (moonglass-439). The rules are the core's (`src/core/menu.ts`).
//
//   app.menus.add({ id: 'row', title: 'Row', items: (id) => [{ id: 'open', command: 'row.open' }, { id: 'remove', label: 'Remove', run: () => remove(id) }] });
//   <li data-menu="row" data-menu-context={row.id}>…</li>                    // Workbench draws the menu

import { Avatar } from './avatar.tsx';
import { Glyph } from './glyphs.tsx';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { keysOf } from '../core/commands.ts';
import { focusLater } from '../core/keyboard.ts';
import { markOwnWords } from '../core/ownwords.ts';
import type { Box, MenuHead, MenuItem, MenuLook } from '../core/menu.ts';
import type { ListShows } from '../core/stands.ts';
import { listShows } from '../core/stands.ts';
import { tooltip } from '../core/tooltip.ts';
import { betweenItems, choosable, chosenItem, firstWords, headingFor, labelOf, menuPlace, menuStep, onlyToRead, submenuPlace, typeahead } from '../core/menu.ts';
import { hearHeldPresses } from './heldpress.ts';
import { ListStanding } from './liststanding.tsx';
import { hearOpeners, pressed, usePutAway } from './opener.ts';
import { mac } from './palette.tsx';
import { presenceProps, usePresence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

/** How long a press lasts before it is a long press, and letters typed within it are one word, in milliseconds. */
const LONG_PRESS_MS = 500;
const TYPED_MS = 700;
const OPEN_AFTER_MS = 160;
/** A row menu's least width, as Mythwright's (gap 213): as wide as its lines from this. */
const ROW_LEAST = 168;
/** How wide a list of what a view may be is, so its sentences stand on a line or two (moonglass-224). */
const KINDS_WIDTH = 300;
/** A column menu's width where its spec gives none, as Mythwright's (gap 172). */
const COLUMN_WIDTH = 252;

const boxOf = (element: Element): Box => {
  const at = element.getBoundingClientRect();
  return { left: at.left, top: at.top, width: at.width, height: at.height };
};

/**
 * The open menu of `app.menus`, and what opens one. `Workbench` draws one.
 * @helper
 */
export function AppMenus({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.menus.listen(heard));
  const opener = useRef<HTMLElement | null>(null);
  const pending = useRef<HTMLElement | null>(null);
  const last = useRef(app.menus.open);
  // Each opening is a list of its own, even of the same menu at the same place while the last is still leaving; and the
  // keyboard goes back to what opened it: the element that says `data-menu`, or what had the keyboard as a part of the
  // kit opened it by `app.menus.show` (a line's choices). Drawn anew, it is the same opening and the same list, so a press
  // begun on a line of it ends on that line (moonglass-167).
  const by = useRef<'pointer' | 'enter' | 'arrow' | null>(null);
  if (app.menus.open && app.menus.open.opening !== last.current?.opening) {
    const had = document.activeElement instanceof HTMLElement && !document.activeElement.closest('.mg-menu') ? document.activeElement : null;
    const from = app.menus.open.from;
    opener.current = pending.current ?? (from instanceof HTMLElement ? from : had);
    by.current = from ? (pressed()?.by ?? null) : null;
    pending.current = null;
  }
  if (app.menus.open) last.current = app.menus.open;
  const shown = usePresence(Boolean(app.menus.open), { kind: 'pop', origin: 'top left' });

  useEffect(() => {
    app.menus.pressing = pressed;
    return () => void (app.menus.pressing = null);
  }, [app]);
  useEffect(hearOpeners, []);
  useEffect(hearHeldPresses, []);
  // Closed by a press on the button that opened it, the keyboard is back on that.
  const from = app.menus.open?.from;
  useEffect(() => {
    if (!(from instanceof HTMLElement)) return;
    return () => {
      const at = document.activeElement;
      if (app.menus.again && from.isConnected && (!at || at === document.body || at.closest('.mg-menu'))) from.focus();
    };
  }, [from]);

  useEffect(() => {
    const target = (at: EventTarget | null) => (at instanceof Element ? at.closest<HTMLElement>('[data-menu]') : null);
    const openOn = (element: HTMLElement, at: { x: number; y: number } | Box, byKeys: boolean) => {
      pending.current = element;
      if (app.menus.show(element.dataset.menu ?? '', at, element.dataset.menuContext ?? null, byKeys)) return true;
      pending.current = null;
      return false;
    };
    const onContext = (event: MouseEvent) => {
      const element = target(event.target);
      if (element && openOn(element, { x: event.clientX, y: event.clientY }, false)) event.preventDefault();
    };
    const onKey = (event: KeyboardEvent) => {
      if (!((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu')) return;
      const element = target(document.activeElement);
      if (!element || !openOn(element, boxOf(element), true)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    let pressed: ReturnType<typeof setTimeout> | null = null;
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      const element = target(event.target);
      if (!element) return;
      const at = { x: event.clientX, y: event.clientY };
      pressed = setTimeout(() => openOn(element, at, false), LONG_PRESS_MS);
    };
    const onUp = () => pressed !== null && (clearTimeout(pressed), (pressed = null));
    document.addEventListener('contextmenu', onContext);
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    return () => {
      document.removeEventListener('contextmenu', onContext);
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const now = last.current;
  const spec = now ? app.menus.get(now.id) : undefined;
  // What it holds comes while it is open: drawn anew where it stands.
  const [, redraw] = useState(0);
  useEffect(() => spec?.listen?.(() => redraw((n) => n + 1)), [spec]);
  if (!shown.rendered || !now || !spec) return null;
  const items = spec.items(now.context);
  const toRead = Boolean(spec.toRead) && onlyToRead(items);
  const close = (giveBack: boolean) => {
    const back = opener.current;
    app.menus.hide();
    if (giveBack && back?.isConnected) back.focus();
    // Words read and closed by a press elsewhere: the keyboard is back on the button, unless the press gave it to something.
    else if (toRead) focusLater(() => (back?.isConnected ? back : null), { still: true });
  };
  return (
    <div {...presenceProps(shown, 'mg-menu-layer')}>
      <MenuList key={now.opening} app={app} items={items} toRead={toRead} shows={spec.stands && listShows(items.length, spec.stands(now.context))} again={spec.again && (() => spec.again!(now.context))} label={spec.title} at={now.at} first={now.byKeys && by.current !== 'enter' && by.current !== 'pointer'} resting={by.current === 'enter'} showing={Boolean(app.menus.open)} close={close} level={0} wide={now.wide} width={spec.width ?? (spec.look === 'column' ? COLUMN_WIDTH : spec.look === 'kinds' ? KINDS_WIDTH : undefined)} checks={now.checks ?? (spec.look ? 'end' : undefined)} look={spec.look} initials={spec.initials} head={spec.head?.(now.context) ?? undefined} />
    </div>
  );
}

/** Scrolls a pane of words by a key, as a page is: false for a key that scrolls nothing. */
function scrollsBy(pane: HTMLElement, key: string): boolean {
  const page = pane.clientHeight * 0.9;
  const by = { ArrowDown: 40, ArrowUp: -40, PageDown: page, PageUp: -page, Home: -pane.scrollHeight, End: pane.scrollHeight }[key];
  if (by === undefined) return false;
  pane.scrollTop += by;
  return true;
}

function MenuList({ app, items: given, toRead = false, shows, again, label, at, first, resting = false, showing = false, close, level, back, wide, width, checks = 'start', look, initials, head }: { app: MoonGlass; items: readonly MenuItem[]; /** Only words, so a dialog and no menu (moonglass-439). */ toRead?: boolean; shows?: ListShows; again?: () => void; label: string; at: { x: number; y: number } | Box; first: boolean; resting?: boolean; showing?: boolean; close: (giveBack: boolean) => void; level: number; back?: () => void; wide?: number; width?: number; checks?: 'start' | 'end'; look?: MenuLook; initials?: (name: string) => string; head?: MenuHead }) {
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const items = betweenItems(given, one => one.kind === 'separator');
  const [active, setActive] = useState(first ? (menuStep(items, -1, 'Home') ?? -1) : resting ? chosenItem(items) : -1);
  const [sub, setSub] = useState<{ index: number; byKeys: boolean } | null>(null);
  const typed = useRef({ word: '', at: 0 });
  const placed = useRef(false);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const opening = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bindings = app.bindings();
  const labels = items.map((one) => labelOf(one, (id) => app.commands.get(id)?.name));
  // Where any item has a mark, every item keeps the room for one, so the words begin together.
  const marked = items.some((one) => (one.kind === undefined || one.kind === 'item') && one.mark);
  const fields = () => [...(list.current?.querySelectorAll<HTMLElement>('.mg-menu-head input, .mg-menu-head textarea') ?? [])];

  // With words alone the keyboard is on the first of them, which a screen reader then reads (moonglass-439).
  const wordsAt = toRead ? firstWords(items) : -1;
  const stop = () => list.current?.querySelector<HTMLElement>('.mg-menu-note[tabindex]') ?? list.current;

  // Placed before it is painted, from its own size; the keyboard in it.
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const size = { width: element.offsetWidth, height: element.offsetHeight };
    const view = { width: innerWidth, height: innerHeight };
    const place = level > 0 && !('x' in at) ? submenuPlace(at, size, view) : menuPlace(at, size, view);
    element.style.left = `${place.x}px`;
    element.style.top = `${place.y}px`;
    if (!placed.current) stop()?.focus({ preventScroll: toRead });
    placed.current = true;
    // A line more or less may leave it no room where it stood.
  }, [items.length]);
  // Words that come to be all it holds, or no longer are, while it is open: the keyboard goes along, unless it is elsewhere.
  useLayoutEffect(() => {
    const at = document.activeElement;
    const to = stop();
    if (!showing || !to || at === to || at?.matches('input, textarea')) return;
    if (!at || at === document.body || list.current?.contains(at)) to.focus({ preventScroll: true });
  }, [wordsAt]);
  // Drawn anew with a line come or gone above them, the one lit and the one whose list is open are those they were.
  const ids = items.map((one) => one.id ?? '');
  const had = useRef(ids);
  useLayoutEffect(() => {
    const was = had.current;
    had.current = ids;
    if (was.join('\n') === ids.join('\n')) return;
    const now = (index: number) => (was[index] ? ids.indexOf(was[index]!) : -1);
    if (active >= 0 && now(active) !== active) setActive(now(active));
    if (sub && now(sub.index) !== sub.index) setSub(now(sub.index) < 0 ? null : { ...sub, index: now(sub.index) });
  });
  const cancelOpening = () => {
    if (opening.current !== null) clearTimeout(opening.current);
    opening.current = null;
  };
  useEffect(() => cancelOpening, []);
  // Opened by the keys before what it holds had come: they are on its first line as it comes.
  const none = useRef(!items.length);
  useLayoutEffect(() => {
    if (none.current && items.length && first && active < 0) setActive(menuStep(items, -1, 'Home') ?? -1);
    none.current = !items.length;
  }, [items.length]);
  // Outside it, a press closes every menu (the root's list hears it), and so does one on what opened it.
  usePutAway(showing, () => list.current?.parentElement, () => close(false), undefined, () => app.menus.open?.from);
  useEffect(() => {
    if (active >= 0) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const choose = (index: number, byKeys: boolean) => {
    const item = items[index];
    if (!item || item.kind === 'separator' || item.kind === 'heading' || item.disabled) return;
    cancelOpening();
    if (item.items) return setSub({ index, byKeys });
    close(true);
    if (item.run) item.run();
    else if (item.command) app.run(item.command);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // Ctrl+A marks what the menu has to read, never the page behind it: all of it where it is words alone, else its notes
    // (their lines are not selectable, so a note either side of one is copied alone), and nothing where it has none.
    const notes = list.current?.querySelectorAll('.mg-menu-note');
    if (notes && markOwnWords(event, toRead ? list.current : (notes[0] ?? null), toRead ? list.current : (notes[notes.length - 1] ?? null))) return event.stopPropagation();
    if (sub) return;
    cancelOpening();
    // Every key is the menu's while it has the keyboard: none reaches the app's keymaps.
    event.stopPropagation();
    // In the head's boxes the keys are the box's, but Esc, and Tab out of the last, which goes down into the lines.
    const field = (event.target as Element).closest?.('.mg-menu-head input, .mg-menu-head textarea');
    if (field) {
      if (event.key === 'Escape') {
        event.preventDefault();
        return close(true);
      }
      const all = fields();
      const down = (event.key === 'Tab' && !event.shiftKey && field === all[all.length - 1]) || (event.key === 'ArrowDown' && field.tagName === 'INPUT');
      if (event.key === 'Tab' && event.shiftKey && field === all[0]) event.preventDefault();
      if (!down) return;
      event.preventDefault();
      (field as HTMLElement).blur();
      list.current?.focus();
      return setActive(menuStep(items, -1, 'Home') ?? -1);
    }
    if (event.key === 'Tab' && event.shiftKey && head) {
      const all = fields();
      if (all.length) {
        event.preventDefault();
        setActive(-1);
        return all[all.length - 1]!.focus();
      }
    }
    // With words alone the keys that move scroll them, and never the page under them.
    if (toRead && list.current && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey && scrollsBy(list.current, event.key)) return event.preventDefault();
    const step = menuStep(items, active, event.key);
    if (step !== null) {
      event.preventDefault();
      return setActive(step);
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (shows?.shows === 'failed' && again) return again();
      // With nothing lit, pressed again, it closes.
      return active < 0 ? close(true) : choose(active, true);
    }
    if (event.key === 'ArrowRight' && items[active]?.kind !== 'separator' && (items[active] as { items?: unknown })?.items) {
      event.preventDefault();
      return setSub({ index: active, byKeys: true });
    }
    if (event.key === 'ArrowLeft' && back) {
      event.preventDefault();
      return back();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      return back ? back() : close(true);
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      return close(true);
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const time = performance.now();
      typed.current = { word: time - typed.current.at < TYPED_MS ? typed.current.word + event.key : event.key, at: time };
      const to = typeahead(labels, items, active, typed.current.word);
      if (to !== null) setActive(to);
      event.preventDefault();
    }
  };
  const onPointerMove = (event: PointerEvent) => {
    if (event.buttons) return;
    const was = pointer.current;
    pointer.current = { x: event.clientX, y: event.clientY };
    const row = (event.target as Element).closest<HTMLElement>('[data-index]');
    if (!row) return;
    const index = Number(row.dataset.index);
    const item = items[index] as { items?: unknown };
    if (index === active && (!item.items || sub?.index === index || opening.current !== null)) return;
    // On its way to the submenu open, crossing other items leaves it open.
    const open = sub ? list.current?.parentElement?.querySelector<HTMLElement>(`.mg-menu[data-level="${level + 1}"]`) : null;
    if (open && was) {
      const box = boxOf(open);
      if (headingFor(was, pointer.current, box, box.left >= (list.current?.getBoundingClientRect().right ?? 0) - 4 ? 'right' : 'left')) return;
    }
    if (!choosable(items[index])) return;
    setActive(index);
    cancelOpening();
    if (item.items) opening.current = setTimeout(() => {
      opening.current = null;
      setSub({ index, byKeys: false });
    }, OPEN_AFTER_MS);
    else if (sub) setSub(null);
  };
  const subItem = sub ? (items[sub.index] as { items?: readonly MenuItem[]; label?: string } | undefined) : undefined;
  const subRow = sub ? list.current?.querySelector<HTMLElement>(`[data-index="${sub.index}"]`) : null;
  return (
    <>
      <div
        ref={list}
        class={`mg-menu${checks === 'end' ? ' is-checked-end' : ''}${marked ? ' is-marked' : ''}`}
        data-look={look}
        // A menu with nothing to choose is silent, so words alone are a dialog, holding nothing back. The first are read as
        // the keyboard comes to them, and what else it says is its description, so that nothing is read twice.
        role={toRead ? 'dialog' : 'menu'}
        aria-label={label}
        aria-describedby={(toRead && items.flatMap((one, index) => (one.kind === 'heading' && index !== wordsAt ? [`${id}-${index}`] : [])).join(' ')) || undefined}
        tabIndex={-1}
        data-level={level}
        style={
          width
            ? { width: `${Math.min(width, innerWidth - 12)}px`, minWidth: '0', maxWidth: 'none' }
            : wide
              ? { minWidth: `${Math.min(Math.max(wide, look === 'row' ? ROW_LEAST : 0), innerWidth - 12)}px`, maxWidth: `${Math.min(Math.max(wide, 360), innerWidth - 12)}px` }
              : undefined
        }
        onKeyDown={onKeyDown}
        onPointerMove={onPointerMove}
      >
        {head && <MenuHeadLine head={head} />}
        {head && items.length > 0 && <div class="mg-menu-line" role="separator" />}
        {shows && <ListStanding label={label} shows={shows} count={3} tall="calc(28px * var(--mg-tall))" again={again} />}
        {shows?.shows === 'empty' && <div class="mg-menu-note">Nothing here.</div>}
        {items.map((item, index) =>
          item.kind === 'separator' ? (
            <div key={`sep-${index}`} class="mg-menu-line" role="separator" />
          ) : item.kind === 'heading' ? (
            <div key={`heading-${index}`} id={toRead ? `${id}-${index}` : undefined} class={item.note ? 'mg-menu-note' : 'mg-menu-heading'} role={index === wordsAt ? undefined : 'presentation'} tabIndex={index === wordsAt ? -1 : undefined}>
              {item.label}
            </div>
          ) : (
            <div
              key={item.id}
              class={`mg-menu-item${item.danger ? ' is-danger' : ''}${item.hint ? ' has-hint' : ''}${item.wrap ? ' is-wrapped' : ''}${item.quiet ? ' is-quiet' : ''}`}
              // Beside words alone it is off, and stands in no menu.
              role={toRead ? (item.checked === undefined ? 'button' : 'checkbox') : item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={item.checked === undefined ? undefined : item.checked}
              aria-disabled={item.disabled || undefined}
              aria-haspopup={item.items ? 'menu' : undefined}
              aria-expanded={item.items ? sub?.index === index : undefined}
              data-index={index}
              data-current={index === active || undefined}
              onPointerDown={event => event.button === 0 && choosable(item) && setActive(index)}
              onClick={() => choose(index, false)}
            >
              {item.face ? (
                <span class="mg-menu-face" aria-hidden="true">
                  <Avatar who={item.face} size="small" round initials={initials} />
                </span>
              ) : marked && !item.quiet ? (
                <span class="mg-menu-mark" aria-hidden="true">
                  {item.mark && <Glyph name={item.mark} />}
                </span>
              ) : (
                checks === 'start' && (
                  <span class="mg-menu-check" aria-hidden="true">
                    {item.checked ? '✓' : ''}
                  </span>
                )
              )}
              {item.hint ? (
                <span class="mg-menu-words">
                  <span class="mg-menu-label">{labels[index]}</span>
                  <span class="mg-menu-hint">{item.hint}</span>
                </span>
              ) : (
                <span class="mg-menu-label">{labels[index]}</span>
              )}
              {checks === 'end' && item.checked && (
                <span class="mg-menu-check" aria-hidden="true">
                  ✓
                </span>
              )}
              {item.said && <span class="mg-menu-said">{item.said}</span>}
              {item.items ? (
                <span class="mg-menu-more" aria-hidden="true">
                  ›
                </span>
              ) : (
                (item.key ?? (item.command ? keysOf(bindings, item.command, mac)[0] : undefined)) && <kbd>{item.key ?? keysOf(bindings, item.command!, mac)[0]}</kbd>
              )}
            </div>
          ),
        )}
      </div>
      {sub && subItem?.items && subRow && (
        <MenuList
          key={sub.index}
          app={app}
          items={subItem.items}
          label={subItem.label ?? ''}
          at={boxOf(subRow)}
          first={sub.byKeys}
          close={close}
          level={level + 1}
          checks={look ? 'end' : undefined}
          look={look}
          initials={initials}
          back={() => {
            setSub(null);
            list.current?.focus();
          }}
        />
      )}
    </>
  );
}

/** A menu's head (decision 0135): the thing's mark, its name, a box renaming it, and what it is for. */
function MenuHeadLine({ head }: { head: MenuHead }) {
  const [refused, setRefused] = useState<string | null>(null);
  const name = useRef<HTMLInputElement>(null);
  const words = useRef<HTMLTextAreaElement>(null);
  // What the boxes hold is theirs while the menu is open: the head it was opened with is not drawn over it again.
  const was = useRef(head.name);
  useLayoutEffect(() => {
    if (name.current) name.current.value = head.name;
    if (words.current) words.current.value = head.words ?? '';
  }, []);
  const named = (box: HTMLInputElement): boolean => {
    const called = box.value.trim();
    if (!head.onName || called === was.current) return (setRefused(null), true);
    const answer = called ? head.onName(called) : 'A name cannot be empty: write one, or press Esc to keep it.';
    setRefused(typeof answer === 'string' ? answer : null);
    if (typeof answer === 'string') return false;
    was.current = called;
    return true;
  };
  return (
    <div class="mg-menu-head" role="presentation">
      <div class="mg-menu-head-line">
        {head.onMark ? (
          <button type="button" class="mg-menu-head-mark" aria-label={head.markLabel ?? `Icon of ${head.name}`} {...tooltip(head.markLabel ?? `Icon of ${head.name}`)} onClick={(event) => head.onMark?.(event.currentTarget)}>
            <Glyph name={head.mark ?? 'dot'} />
          </button>
        ) : (
          <span class="mg-menu-head-mark" aria-hidden="true">
            <Glyph name={head.mark ?? 'dot'} />
          </span>
        )}
        {head.onName ? (
          <input
            spellcheck={false}
            ref={name}
            class="mg-menu-head-name"
            aria-label="Name"
            aria-invalid={refused ? true : undefined}
            onChange={(event) => named(event.currentTarget)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              // Taken, the keyboard goes back to the lines; refused, it stays to be written again.
              if (named(event.currentTarget)) event.currentTarget.closest<HTMLElement>('.mg-menu')?.focus();
            }}
          />
        ) : (
          <strong class="mg-menu-head-called">{head.name}</strong>
        )}
      </div>
      {refused && (
        <div class="mg-menu-head-refused" role="alert">
          {refused}
        </div>
      )}
      {head.onWords ? (
        <div class="mg-menu-head-words">
          <textarea spellcheck={false} ref={words} class="mg-menu-head-box" rows={2} placeholder={head.wordsHint ?? 'Add a description…'} aria-label="What it is for" onChange={(event) => head.onWords?.(event.currentTarget.value)} />
        </div>
      ) : (
        head.words && <div class="mg-menu-head-words mg-menu-head-said">{head.words}</div>
      )}
    </div>
  );
}
