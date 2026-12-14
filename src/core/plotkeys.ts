// A chart's commands and keys (moonglass-19, decision 0095; 0005): every way of working a `Plot` its bar offers, a
// command each in the context `plot` (the keyboard on a chart, not typing in a box of its bar), bound in the built-in
// layer so a person rebinds them as any. Registered while any chart with an app is showing; a press acts on the chart
// the keyboard is in. The keys are Mythwright's (`chartcommands.ts`) but three: Shift and a letter is that letter here
// (`pressOf`), so its Shift+L, Shift+P and Shift+S are L (log), I (a picture) and D (a drawing).

import type { MoonGlass } from './app.ts';
import type { Binding } from './commands.ts';

export const PLOT_CONTEXT = 'plot';

/** Each command of a chart: its id, what it does, and its keys. */
export const PLOT_COMMANDS: readonly { id: string; name: string; keys: string[] }[] = [
  { id: 'plot.zoom-in', name: 'Zoom a chart in', keys: ['=', 'plus'] },
  { id: 'plot.zoom-out', name: 'Zoom a chart out', keys: ['-'] },
  { id: 'plot.reset', name: 'Reset a chart’s zoom', keys: ['0'] },
  { id: 'plot.drag-zoom', name: 'A drag over a chart zooms into the box it draws', keys: ['z'] },
  { id: 'plot.drag-pan', name: 'A drag over a chart pans it', keys: ['p'] },
  { id: 'plot.drag-choose', name: 'A drag over a chart chooses the points in its box', keys: ['s'] },
  { id: 'plot.axis-x', name: 'Zoom a chart along its x axis alone', keys: ['x'] },
  { id: 'plot.axis-y', name: 'Zoom a chart along its y axis alone', keys: ['y'] },
  { id: 'plot.axis-both', name: 'Zoom a chart along both its axes', keys: ['b'] },
  { id: 'plot.pan-left', name: 'Pan a zoomed chart to the left', keys: ['shift+left'] },
  { id: 'plot.pan-right', name: 'Pan a zoomed chart to the right', keys: ['shift+right'] },
  { id: 'plot.log', name: 'Draw a chart’s y axis on a log scale, or back on a straight one', keys: ['l'] },
  { id: 'plot.copy', name: 'Copy the points of a chart in its range as CSV', keys: ['c'] },
  { id: 'plot.png', name: 'Save a chart as a picture (PNG)', keys: ['i'] },
  { id: 'plot.svg', name: 'Save a chart as a drawing (SVG)', keys: ['d'] },
  { id: 'plot.full', name: 'A chart in full screen, or out of it', keys: ['f'] },
];

export const PLOT_BINDINGS: readonly Binding[] = PLOT_COMMANDS.flatMap((one) => one.keys.map((keys) => ({ keys, command: one.id, context: PLOT_CONTEXT, layer: 'builtin' as const })));

interface Held {
  count: number;
  remove: () => void;
  /** The charts showing, each by its element and what does a command on it. */
  showing: Map<Element, (command: string) => boolean>;
}
const held = new WeakMap<MoonGlass, Held>();

/** Says the chart on `element` is showing and does its commands by `act`, until what is handed back is called. */
export function plotKeys(app: MoonGlass, element: Element, act: (command: string) => boolean): () => void {
  let one = held.get(app);
  if (!one) {
    const showing = new Map<Element, (command: string) => boolean>();
    const acting = (command: string) => {
      const at = typeof document === 'undefined' ? null : document.activeElement;
      for (const [element, act] of showing) if (at && element.contains(at)) return act(command);
      return false;
    };
    const undo = [
      app.contexts.add({ id: PLOT_CONTEXT, name: 'On a chart', depth: 2, applies: (at) => Boolean(at?.closest('.mg-plot')) && !at?.closest('input, select, textarea') }),
      ...PLOT_COMMANDS.map((command) => app.commands.add({ id: command.id, name: `Chart: ${command.name}`, context: PLOT_CONTEXT, run: () => acting(command.id) })),
      app.keymaps.add({ id: 'moonglass.plot', bindings: [...PLOT_BINDINGS] }),
    ];
    one = { count: 0, showing, remove: () => undo.forEach((take) => take()) };
    held.set(app, one);
  }
  const mine = one;
  mine.count += 1;
  mine.showing.set(element, act);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (mine.showing.get(element) === act) mine.showing.delete(element);
    mine.count -= 1;
    if (mine.count === 0) {
      mine.remove();
      held.delete(app);
    }
  };
}
