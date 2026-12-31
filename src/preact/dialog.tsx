// Dialogs in Preact (decision 0023): a sheet over the middle of the page and a scrim, by presence, so it leaves softly
// however it is dismissed; the keyboard taken in as it opens (to what says data-autofocus, else its first section or
// control), kept in it (Tab goes round) and given back as it closes; Esc wherever the keyboard is, its key, its close
// button or a click on the scrim close it. With sections, they are listed down its left (↑ ↓, Home, End move along
// them) and the one chosen drawn beside them, its body scrolling. The rules are the core's (`src/core/dialog.ts`,
// and the drawer's `focusAfter` and `trapStep`).
//
// One opened inside another is drawn on the page's body (moonglass-206): a dialog is set in its place by a `translate` and
// may have glass behind it, and either makes it the box that what is fixed inside it is placed in. It is the same tree
// still, so the app's contexts reach it. Esc is for the one on top.
//
//   <Dialog open={open} onClose={() => setOpen(false)} label="Load project">…</Dialog>      // state the app keeps
//   app.dialogs.add({ id: 'help', title: 'Help and settings', key: 'f1', size: 'large' });   // registered: Workbench draws it
//   app.dialogs.addSection('help', { id: 'about', title: 'About', body: () => <About /> });

import { keptEsc } from './savedtext.ts';
import { focusLater } from '../core/keyboard.ts';
import { markOwnWords } from '../core/ownwords.ts';
import type { ComponentChildren } from 'preact';
import { createContext, createPortal } from 'preact';
import { useContext, useLayoutEffect, useRef } from 'preact/hooks';
import type { DialogDismissal, DialogSection, Dialogs, OpenDialog } from '../core/dialog.ts';
import { heightOver, openedOver, sectionStep } from '../core/dialog.ts';
import type { FocusAt } from '../core/drawer.ts';
import { focusAfter, trapStep } from '../core/drawer.ts';
import { tooltip } from '../core/tooltip.ts';
import { focusablesIn } from './drawer.tsx';
import { keepFocus, usePresence } from './presence.tsx';
import { useHeard } from './workbench.tsx';
import { Glide } from './glide.tsx';

export interface DialogProps {
  open: boolean;
  /** Told why it was asked to close; the app closes it. */
  onClose: (why: DialogDismissal) => void;
  /** Its name, said to a screen reader and drawn at its head. */
  label: string;
  size?: 'small' | 'medium' | 'large';
  /** Its width in pixels where the app sets it (gap 98: Mythwright's forms are 600), within the window; its size's where not. */
  width?: number;
  /**
   * `plain`: as Mythwright's small dialogs (gap 119, decision 0114), no bar at its head and no close button: its title
   * over its words, 22 px in and 14 px between its parts, its foot the last of them, 420 px wide unless `width` says.
   * Esc, a click on the scrim or a Cancel of the app's close it. No sections.
   */
  look?: 'usual' | 'plain';
  /** Whether a click on the scrim closes it (the default). */
  scrimCloses?: boolean;
  /** Sections listed down its left; the one shown is `section`, and `onSection` is told of another chosen. */
  sections?: readonly { id: string; title: string }[];
  section?: string | null;
  onSection?: (id: string) => void;
  /** Drawn at its foot (Cancel and OK). */
  footer?: ComponentChildren;
  class?: string;
  children?: ComponentChildren;
}

/** The dialog a part is drawn in. */
const InDialog = createContext<OpenDialog | null>(null);
/** The dialogs open on the page, the one on top last. */
let opened: OpenDialog[] = [];

function focusAt(sheet: HTMLElement | null): FocusAt {
  const active = document.activeElement;
  if (!active || active === document.body || active === document.documentElement) return 'body';
  return sheet?.contains(active) ? 'inside' : 'elsewhere';
}

/**
 * A dialog over the page for a question or a form, the keyboard kept inside it until it is closed.
 * @also modal, popup, confirm, form, question
 */
export function Dialog(props: DialogProps) {
  const { open, onClose, label, size = 'medium', scrimCloses = true, sections = [], section, look = 'usual' } = props;
  const plain = look === 'plain';
  const sheet = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  const inside = useContext(InDialog);
  const me = useRef<OpenDialog>({ inside, over: 0 }).current;
  if (open && !wasOpen.current) me.over = heightOver(opened, inside);
  const height = me.over ? { '--mg-dialog-over': String(me.over * 2) } : undefined;
  const shown = usePresence(open, { kind: 'pop', origin: 'center' });
  const scrim = usePresence(open, { kind: 'fade' });
  const listed = !plain && sections.length > 1;
  const chosen = sections.find((one) => one.id === section) ?? sections[0];

  // In as it opens, back as it closes, before the page is painted; and Esc wherever the keyboard is while it is open.
  useLayoutEffect(() => {
    const step = focusAfter({ open, wasOpen: wasOpen.current, at: focusAt(sheet.current) });
    if (step === 'into' && sheet.current) {
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
      const first = sheet.current.querySelector<HTMLElement>('[data-autofocus], [autofocus]') ?? sheet.current.querySelector<HTMLElement>('.mg-dialog-section[aria-selected="true"]') ?? focusablesIn(sheet.current)[0] ?? sheet.current;
      first.focus();
    } else if (step === 'back' && opener.current?.isConnected) opener.current.focus();
    wasOpen.current = open;
    if (!open) return;
    opened = openedOver(opened, me);
    const away = (event: KeyboardEvent) => {
      if (opened.at(-1) !== me) return;
      // A menu or a field's popup open over it closes first (by its own Esc).
      if (event.key !== 'Escape' || event.defaultPrevented || keptEsc(event.target) || document.querySelector('.mg-menu-layer:not([data-presence="leaving"]), .mg-popup:not([data-presence="leaving"])')) return;
      event.preventDefault();
      event.stopPropagation();
      onClose('escape');
    };
    window.addEventListener('keydown', away, true);
    return () => {
      opened = opened.filter((one) => one !== me);
      window.removeEventListener('keydown', away, true);
    };
  }, [open]);

  const onKeyDown = (event: KeyboardEvent) => {
    // What the dialog says, and nothing behind it; a part in it that has words of its own has answered already.
    if (sheet.current && markOwnWords(event, sheet.current)) return;
    if (event.key !== 'Tab' || !sheet.current) return;
    const all = focusablesIn(sheet.current);
    const to = trapStep(all.length, all.indexOf(document.activeElement as HTMLElement), event.shiftKey);
    if (to === null) return;
    event.preventDefault();
    (all[to] ?? sheet.current).focus();
  };
  const onListKey = (event: KeyboardEvent) => {
    const at = sections.findIndex((one) => one.id === chosen?.id);
    const to = sectionStep(sections.length, at, event.key);
    if (to === null) return;
    event.preventDefault();
    const next = sections[to]!;
    props.onSection?.(next.id);
    focusLater(() => sheet.current?.querySelector<HTMLElement>(`[data-section="${CSS.escape(next.id)}"]`));
  };

  const drawn = (
    <InDialog.Provider value={me}>
      {scrim.rendered && (
        <div
          class={`mg-dialog-scrim ${scrim.class}`}
          style={{ ...scrim.style, ...height }}
          data-presence={scrim.phase}
          aria-hidden="true"
          onMouseDown={keepFocus}
          onClick={(event) => {
            event.stopPropagation();
            if (scrimCloses) onClose('scrim');
          }}
        />
      )}
      {shown.rendered && (
        <div
          ref={sheet}
          class={`mg-dialog mg-dialog-${size}${listed ? ' has-sections' : ''}${props.class ? ` ${props.class}` : ''} ${shown.class}`}
          style={{ ...shown.style, ...height, ...(props.width ? { '--mg-dialog-width': `min(${props.width}px, calc(100vw - 32px))` } : {}) }}
          data-presence={shown.phase}
          data-look={plain ? 'plain' : undefined}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          tabIndex={-1}
          inert={shown.inert}
          onKeyDown={onKeyDown}
        >
          {!plain && (
          <header class="mg-dialog-head">
            <h2 class="mg-dialog-title">{label}</h2>
            <button type="button" class="mg-dialog-close" aria-label={`Close ${label}`} {...tooltip('Close', 'Esc')} onClick={() => onClose('toggle')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          )}
          <div class="mg-dialog-main">
            {listed && (
              <div class="mg-dialog-sections" role="tablist" aria-orientation="vertical" aria-label={label} onKeyDown={onListKey}>
                {/* The chosen section's surface and bar glide to the next chosen (decision 0047). */}
                <Glide chosen='[aria-selected="true"]' class="mg-section-mark" focus />
                {sections.map((one) => (
                  <button
                    key={one.id}
                    type="button"
                    role="tab"
                    class="mg-dialog-section"
                    data-section={one.id}
                    id={`mg-dialog-tab-${one.id}`}
                    aria-selected={one.id === chosen?.id}
                    aria-controls="mg-dialog-panel"
                    tabIndex={one.id === chosen?.id ? 0 : -1}
                    onClick={() => props.onSection?.(one.id)}
                  >
                    {one.title}
                  </button>
                ))}
              </div>
            )}
            <section id="mg-dialog-panel" class="mg-dialog-body" role={listed ? 'tabpanel' : undefined} aria-labelledby={listed && chosen ? `mg-dialog-tab-${chosen.id}` : undefined}>
              {plain && <h2 class="mg-dialog-title mg-dialog-plaintitle">{label}</h2>}
              {listed && chosen && <h3 class="mg-dialog-section-title">{chosen.title}</h3>}
              {props.children}
              {plain && props.footer && <footer class="mg-dialog-foot">{props.footer}</footer>}
            </section>
          </div>
          {!plain && props.footer && <footer class="mg-dialog-foot">{props.footer}</footer>}
        </div>
      )}
    </InDialog.Provider>
  );
  return inside ? createPortal(drawn, document.body) : drawn;
}

/**
 * The registered dialog open (`app.dialogs`), with its sections; `Workbench` draws one.
 * @helper
 */
export function AppDialogs({ dialogs }: { dialogs: Dialogs }) {
  useHeard((heard) => dialogs.listen(heard));
  // Kept while it leaves: the dialog last open, so it leaves as it was.
  const last = useRef<string | null>(null);
  if (dialogs.open) last.current = dialogs.open;
  const id = last.current;
  const spec = id ? dialogs.get(id) : undefined;
  if (!id || !spec) return null;
  const sections: DialogSection[] = dialogs.sectionsOf(id);
  const at = dialogs.isOpen(id) ? dialogs.section : (sections[0]?.id ?? null);
  const section = sections.find((one) => one.id === at);
  return (
    <Dialog
      open={dialogs.isOpen(id)}
      onClose={(why) => dialogs.hide(id, why)}
      label={spec.title}
      size={spec.size ?? (sections.length > 1 ? 'large' : 'medium')}
      width={spec.width}
      scrimCloses={spec.scrimCloses}
      sections={sections}
      section={at}
      onSection={(one) => dialogs.choose(one)}
    >
      {section?.body() as ComponentChildren}
    </Dialog>
  );
}
