// The Motion view: every kind of presence (src/core/presence.ts) side by side, each toggled by its button, and a
// dialog and a drawer made with one `<Presence>` each, dismissed by Esc, a click outside or their × as they would be
// in an app. Its line under the title says what plays at the tier and motion now: the kind at full, a shorter fade at
// reduced, nothing moving at flat or with reduced motion.

import { render } from 'preact';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PresenceKind } from '../src/core/presence.ts';
import { planOf, PRESENCE_KINDS } from '../src/core/presence.ts';
import { keepFocus, motionNow, Presence } from '../src/preact/index.ts';

/** Where each kind's sample stands in its box, and where a pop grows from there. */
const PLACES: Record<PresenceKind, { place: string; origin?: string; said: string }> = {
  drawer: { place: 'right', said: 'what stands at an edge' },
  pop: { place: 'top-right', origin: 'top right', said: 'a popover from its button' },
  fade: { place: 'middle', said: 'a hint' },
  scale: { place: 'middle', said: 'a dialog' },
  'slide-left': { place: 'right', said: 'a drawer on the right' },
  'slide-right': { place: 'left', said: 'a drawer on the left' },
  'slide-up': { place: 'bottom', said: 'a toast or sheet from below' },
  'slide-down': { place: 'top', said: 'a banner from above' },
};

function said(): string {
  const motion = motionNow();
  const plan = planOf('pop', motion);
  if (!plan.animate) return `${motion.calm ? 'Reduced motion' : 'The flat tier'}: everything appears and leaves at once.`;
  if (motion.tier === 'reduced') return `The reduced tier: every kind is a fade, ${plan.enter} ms in and ${plan.leave} ms out.`;
  return `Full: each kind plays, ${plan.enter} ms in and ${plan.leave} ms out.`;
}

/**
 * Draws its children at the end of the page, over everything: an overlay drawn in a panel would be held to the panel,
 * since the panel's glass (a backdrop filter) is what `position: fixed` is placed against inside it.
 */
function OnTop({ children }: { children: ComponentChildren }) {
  const host = useMemo(() => document.createElement('div'), []);
  useLayoutEffect(() => {
    document.body.appendChild(host);
    return () => {
      render(null, host);
      host.remove();
    };
  }, []);
  useLayoutEffect(() => render(<>{children}</>, host));
  return null;
}

export function Motion() {
  const [shown, setShown] = useState<Partial<Record<PresenceKind, boolean>>>({});
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const drawerCloser = useRef<HTMLButtonElement>(null);
  // The line under the title follows the tier and the motion on the root.
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const watch = new MutationObserver(() => redraw((n) => n + 1));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tier', 'data-motion'] });
    return () => watch.disconnect();
  }, []);
  const open = (set: (on: boolean) => void) => (event: MouseEvent) => {
    opener.current = event.currentTarget as HTMLElement;
    set(true);
  };
  // Focus goes in as it appears, and back to what opened it as it leaves.
  const shut = (set: (on: boolean) => void) => () => {
    set(false);
    opener.current?.focus();
  };
  useLayoutEffect(() => {
    if (dialog) closer.current?.focus();
  }, [dialog]);
  useLayoutEffect(() => {
    if (drawer) drawerCloser.current?.focus();
  }, [drawer]);
  const escape = (close: () => void) => (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  return (
    <div class="motion">
      <p class="motion-said">{said()}</p>
      <div class="motion-kinds">
        {PRESENCE_KINDS.map((kind) => (
          <div key={kind} class="motion-cell">
            <div class="motion-box">
              <Presence show={Boolean(shown[kind])} kind={kind} origin={PLACES[kind].origin}>
                <div class={`motion-sample at-${PLACES[kind].place}`} data-sample={kind}>
                  {PLACES[kind].said}
                </div>
              </Presence>
            </div>
            <button class="mg-control motion-toggle" data-kind={kind} aria-pressed={Boolean(shown[kind])} onClick={() => setShown({ ...shown, [kind]: !shown[kind] })}>
              {kind}
            </button>
          </div>
        ))}
      </div>
      <div class="motion-row">
        <button class="mg-control" data-open="dialog" onClick={open(setDialog)}>
          Open a dialog
        </button>
        <button class="mg-control" data-open="drawer" onClick={open(setDrawer)}>
          Open a drawer
        </button>
      </div>
      <pre class="motion-code">{'<Presence show={open} kind="drawer" edge="right">\n  <aside class="drawer">…</aside>\n</Presence>'}</pre>

      <OnTop>
        <Presence show={dialog} kind="fade">
          <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut(setDialog)()} onMouseDown={keepFocus}>
            <Presence show={dialog} kind="scale">
              <div class="motion-dialog" role="dialog" aria-modal="true" aria-label="A dialog" onKeyDown={escape(shut(setDialog))}>
                <h3>A dialog</h3>
                <p>It grows in from its middle, and leaves the same way: Esc, a click outside, or Close.</p>
                <button ref={closer} class="mg-control" onClick={shut(setDialog)}>
                  Close
                </button>
              </div>
            </Presence>
          </div>
        </Presence>
        <Presence show={drawer} kind="fade">
          <div class="motion-drawer-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut(setDrawer)()} onMouseDown={keepFocus}>
            <Presence show={drawer} kind="drawer">
              <div class="motion-drawer" role="dialog" aria-modal="true" aria-label="A drawer" onKeyDown={escape(shut(setDrawer))}>
                <header>
                  <h3>A drawer</h3>
                  <button ref={drawerCloser} class="mg-control" aria-label="Close the drawer" onClick={shut(setDrawer)}>
                    ×
                  </button>
                </header>
                <p>It slides in from the right, all of its width, and back out as it leaves.</p>
              </div>
            </Presence>
          </div>
        </Presence>
      </OnTop>
    </div>
  );
}
