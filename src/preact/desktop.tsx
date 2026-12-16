// The frame's desktop chrome in the Preact binding: the window's buttons where this is drawn, and the rest of the
// chrome (drag regions, edges, the claim of the window's top) while it is mounted. In a browser it draws nothing.
// `TopBar` draws one at its end, so an app with the kit's bar has the chrome with nothing more.

import { useEffect, useRef } from 'preact/hooks';
import { isDesktop } from '../core/desktop.ts';
import { desktopChrome } from '../desktop/chrome.ts';

/**
 * The window's own buttons and edges drawn by the page, where the app runs in the desktop window.
 * @helper
 */
export function DesktopChrome({ claim = true }: { claim?: boolean }) {
  const slot = useRef<HTMLDivElement>(null);
  const desktop = isDesktop();
  useEffect(() => {
    if (!desktop || !slot.current) return;
    const chrome = desktopChrome({ buttons: slot.current, claim });
    return () => chrome.dispose();
  }, [desktop, claim]);
  // Preact draws the slot and never its children, which are the chrome's.
  return desktop ? <div class="mg-window-slot" ref={slot} /> : null;
}
