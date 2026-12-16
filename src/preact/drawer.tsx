// Drawers in Preact (decision 0011): a side menu or a sheet that slides in over the page from an edge, by presence,
// so it leaves softly however it is dismissed and the tier and the motion decide whether it moves. The rules (the
// side, where the keyboard goes, Tab kept inside, what dismisses it) are the core's (`src/core/drawer.ts`); this
// draws it, a header, a body that scrolls and a footer, and listens.
//
//   <Drawer open={open} onClose={() => setOpen(false)} label="Menu" header={…} footer={<Settings />}>…</Drawer>
//   <AppDrawer drawers={app.drawers} id="menu" footer={<Settings />}>…</AppDrawer>   // registered, with its key

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Dismissal, DrawerSide, Drawers, FocusAt } from '../core/drawer.ts';
import { closesOn, DRAWER_SIZE, focusAfter, sideFor, trapStep } from '../core/drawer.ts';
import { keepFocus, usePresence } from './presence.tsx';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';

export interface DrawerProps {
  open: boolean;
  /** Told why it was asked to close (Esc, a click on the scrim, the close button); the app closes it. */
  onClose: (why: Dismissal) => void;
  /** Its name, said to a screen reader and on its close button. */
  label: string;
  /** The edge it comes in from (`left` unless given), and the one it takes below `narrowBelow` pixels wide. */
  side?: DrawerSide;
  narrowSide?: DrawerSide;
  narrowBelow?: number;
  /** Its width at a side, its height at the bottom, as CSS writes a length. */
  size?: string;
  /** Modal (the default): a scrim no click goes through, and Tab kept inside. */
  modal?: boolean;
  /** Whether a click on the scrim closes it (the default). */
  scrimCloses?: boolean;
  /** Drawn at its top, beside the close button. */
  header?: ComponentChildren;
  /** Drawn at its foot, below the body (a Settings section). */
  footer?: ComponentChildren;
  /** A close button at the header's end (the default). */
  closer?: boolean;
  /** What that button is drawn as: the × (the usual), or `collapse`, the panel folded to its edge (moonglass-162). */
  closes?: DrawerCloses;
  /** The app's own key that shuts it, as a person reads it (`Alt+C`), said in the button's tip in place of Esc. */
  closeKey?: string;
  /** Where the keyboard goes back to as it closes: what had it as it opened, where none is given. */
  returnFocus?: () => HTMLElement | null;
  /** The element's id, for an opener's `aria-controls`. */
  id?: string;
  class?: string;
  children?: ComponentChildren;
}

/** `collapse` says that it goes to its edge and is there to be had again, where `close` says that it is done with. */
export type DrawerCloses = 'close' | 'collapse';

/** A panel with the edge it folds to, and the way there. */
const COLLAPSES: Readonly<Record<DrawerSide | 'top', string>> = {
  right: 'M4 5h16v14H4zM15 5v14M8 9.5l2.5 2.5L8 14.5',
  left: 'M4 5h16v14H4zM9 5v14M16 9.5L13.5 12l2.5 2.5',
  bottom: 'M4 5h16v14H4zM4 14.5h16M9.5 8.5L12 11l2.5-2.5',
  top: 'M4 5h16v14H4zM4 9.5h16M9.5 15.5L12 13l2.5 2.5',
};

/** The button that shuts a drawer, the same on every one. */
export function DrawerCloser({ closes = 'close', closeKey, name, edge, onPress }: { closes?: DrawerCloses; closeKey?: string; /** What it shuts, as it reads after the verb: "the menu". */ name: string; edge: DrawerSide | 'top'; onPress: () => void }) {
  const says = closes === 'collapse' ? 'Collapse' : 'Close';
  return (
    <button type="button" class="mg-drawer-close" data-closes={closes === 'collapse' ? 'collapse' : undefined} aria-label={`${says} ${name}`} {...tooltip(says, closeKey ?? 'Esc')} onClick={onPress}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={closes === 'collapse' ? COLLAPSES[edge] : 'M6 6l12 12M18 6L6 18'} />
      </svg>
    </button>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** What takes the keyboard inside an element, in order, those not shown left out. */
export function focusablesIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((one) => one.getClientRects().length > 0 && !one.closest('[inert]'));
}

/** Where the keyboard goes as it opens: what asks for it (`data-autofocus`), the body's first, any first, the drawer. */
function firstIn(panel: HTMLElement): HTMLElement {
  const asked = panel.querySelector<HTMLElement>('[data-autofocus], [autofocus]');
  const body = panel.querySelector<HTMLElement>('.mg-drawer-body');
  return asked ?? (body && focusablesIn(body)[0]) ?? focusablesIn(panel)[0] ?? panel;
}

function focusAt(panel: HTMLElement | null): FocusAt {
  const active = document.activeElement;
  if (!active || active === document.body || active === document.documentElement) return 'body';
  return panel?.contains(active) ? 'inside' : 'elsewhere';
}

/**
 * A side menu or a sheet that slides in over the page from an edge.
 * @also side menu, sheet, sidebar, hamburger menu
 */
export function Drawer(props: DrawerProps) {
  const { open, onClose, label, modal = true, scrimCloses = true, closer = true } = props;
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  // The side is chosen as it opens, from the screen's width then, and kept until it has left.
  const side = useRef<DrawerSide>(props.side ?? 'left');
  if (open && !wasOpen.current) side.current = sideFor(props, typeof innerWidth === 'number' ? innerWidth : 1024, props.narrowBelow);
  const shown = usePresence(open, { kind: 'drawer', edge: side.current });
  const scrim = usePresence(open && modal, { kind: 'fade' });

  // The keyboard goes in as it opens and back as it closes, before the page is painted; only after it was open.
  useLayoutEffect(() => {
    const step = focusAfter({ open, wasOpen: wasOpen.current, at: focusAt(panel.current) });
    if (step === 'into') {
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
      if (panel.current) firstIn(panel.current).focus();
    } else if (step === 'back') {
      const target = props.returnFocus?.() ?? opener.current;
      if (target?.isConnected) target.focus();
    }
    wasOpen.current = open;
  }, [open]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose('escape');
      return;
    }
    if (event.key !== 'Tab' || !modal || !panel.current) return;
    const all = focusablesIn(panel.current);
    const to = trapStep(all.length, all.indexOf(document.activeElement as HTMLElement), event.shiftKey);
    if (to === null) return;
    event.preventDefault();
    (all[to] ?? panel.current).focus();
  };

  const size = props.size ?? DRAWER_SIZE[side.current];
  return (
    <>
      {scrim.rendered && (
        <div
          class={`mg-drawer-scrim ${scrim.class}`}
          style={scrim.style}
          data-presence={scrim.phase}
          aria-hidden="true"
          // The press keeps the keyboard where it is, and the whole click lands here: nothing beneath is clicked.
          onMouseDown={keepFocus}
          onClick={(event) => {
            event.stopPropagation();
            if (closesOn('scrim', { modal, scrimCloses })) onClose('scrim');
          }}
        />
      )}
      {shown.rendered && (
        <div
          ref={panel}
          id={props.id}
          class={`mg-drawer mg-drawer-${side.current}${props.class ? ` ${props.class}` : ''} ${shown.class}`}
          style={{ ...shown.style, '--mg-drawer-size': size }}
          data-presence={shown.phase}
          data-side={side.current}
          role="dialog"
          aria-modal={modal ? 'true' : undefined}
          aria-label={label}
          tabIndex={-1}
          inert={shown.inert}
          onKeyDown={onKeyDown}
        >
          {(props.header || closer) && (
            <header class="mg-drawer-head">
              <div class="mg-drawer-heading">{props.header}</div>
              {closer && <DrawerCloser closes={props.closes} closeKey={props.closeKey} name={`the ${label}`} edge={side.current} onPress={() => onClose('toggle')} />}
            </header>
          )}
          <div class="mg-drawer-body">{props.children}</div>
          {props.footer && <footer class="mg-drawer-foot">{props.footer}</footer>}
        </div>
      )}
    </>
  );
}

export type AppDrawerProps = Omit<DrawerProps, 'open' | 'onClose' | 'label' | 'side' | 'narrowSide' | 'size' | 'modal' | 'scrimCloses' | 'id'> & {
  drawers: Drawers;
  /** The registered drawer's name: its title, side, size, key and modality come from what was registered. */
  id: string;
};

/**
 * A drawer registered with the app (`app.drawers.add`), open while the registry says, closed through it.
 * @helper
 */
export function AppDrawer({ drawers, id, ...rest }: AppDrawerProps) {
  useHeard((heard) => drawers.listen(heard));
  const spec = drawers.get(id);
  if (!spec) return null;
  return (
    <Drawer
      {...rest}
      id={drawerElementId(id)}
      open={drawers.isOpen(id)}
      onClose={(why) => drawers.hide(id, why)}
      label={spec.title}
      side={spec.side}
      narrowSide={spec.narrowSide}
      size={spec.size}
      modal={spec.modal}
      scrimCloses={spec.scrimCloses}
    />
  );
}

/** The element id an `AppDrawer` is drawn with, for its opener's `aria-controls`. */
export function drawerElementId(id: string): string {
  return `mg-drawer-${id}`;
}

/** What to put on a button that opens and closes a registered drawer: `<button {...drawerToggle(app.drawers, 'menu')}>`. */
export function drawerToggle(drawers: Drawers, id: string): { 'aria-expanded': boolean; 'aria-controls': string; onClick: () => void } {
  return { 'aria-expanded': drawers.isOpen(id), 'aria-controls': drawerElementId(id), onClick: () => void drawers.toggle(id) };
}
