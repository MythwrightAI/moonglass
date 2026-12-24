// The demo's window tabs as Mythwright's (from the palette, gap 205): every tab of the dock one width, narrower together
// as more are opened, a + after the last that opens the Start, and a tab's menu pinning it to a channel. Run again, the
// tabs are as they were.

import type { MoonGlass } from '../src/core/app.ts';

export function addWindowTabs(app: MoonGlass): void {
  // The same tabs as a browser's (decision 0208): a band darker than the page, the chosen tab of a piece with the page.
  app.commands.add({
    id: 'demo.browser-tabs',
    name: "Window tabs as a browser's",
    paletteOnly: true,
    run: () => void app.tokens.apply({ 'tab-look': app.tokens.choice('tab-look') === 'browser' ? 'strip' : 'browser' }),
  });
  let undo: (() => void) | null = null;
  app.commands.add({
    id: 'demo.window-tabs',
    name: "Window tabs as Mythwright's",
    paletteOnly: true,
    run: () => {
      if (undo) {
        undo();
        undo = null;
        return;
      }
      const was = { sizing: app.tokens.get('tab-sizing'), width: app.tokens.get('tab-width') };
      app.tokens.apply({ 'tab-sizing': 'even', 'tab-width': 220 });
      const pinned = new Set<string>();
      const gone = [
        app.commands.add({ id: 'tabs.new', name: 'New tab', paletteOnly: true, run: () => app.openView('start') }),
        app.tabLines.add({
          id: 'demo.pin',
          items: (view) => [
            {
              id: 'pin',
              label: pinned.has(view) ? 'Unpin from #yard' : 'Pin to #yard',
              mark: 'pin',
              run: () => {
                if (pinned.has(view)) pinned.delete(view);
                else pinned.add(view);
                app.toasts.add(`${app.views.get(view)?.title ?? view} ${pinned.has(view) ? 'pinned to' : 'unpinned from'} #yard`);
              },
            },
          ],
        }),
      ];
      undo = () => {
        gone.forEach((one) => one());
        app.tokens.apply({ 'tab-sizing': was.sizing, 'tab-width': was.width });
      };
    },
  });
}
