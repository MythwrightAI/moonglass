// A chart's own bar (moonglass-19, decision 0095), as Mythwright's (`views/chartbar.tsx`): a row over its panels,
// shown while the pointer is over the chart or the keyboard is in it, so it never covers a point. Zoom in and out, the
// zoom as a percentage typed or turned with the wheel, and Reset; then what a drag does (zoom into a box, pan, choose
// points), which axes are zoomed, a log scale where the app keeps one, the points in range as CSV, the chart saved as a
// picture or a drawing, full screen, and each series shown or hidden. Narrower than 560 px, all but zooming fold into
// a menu under More. Each is a command with keys (`src/core/plotkeys.ts`), its tip saying them.

import type { ComponentChildren } from 'preact';
import { Fragment } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { keysOf } from '../core/commands.ts';
import { levelSaid, levelTurned, levelTyped } from '../core/plotzoom.ts';
import { tooltip } from '../core/tooltip.ts';
import { usePutAway } from './opener.ts';

/** How wide a chart is, in pixels, under which its bar folds all but zooming into a menu. */
export const FOLDS = 560;

export type Dragging = 'zoom' | 'pan' | 'choose';
export type Axes = 'x' | 'y' | 'xy';

/** The small drawings of the bar's buttons, 16 pixels square, in the button's colour. */
const ICONS: Record<string, ComponentChildren> = {
  zoom: <><rect x="2" y="2" width="9" height="9" stroke-dasharray="2 1.6" /><path d="M10 10l4 4" /></>,
  pan: <path d="M8 1.5v13M1.5 8h13M8 1.5l-2 2M8 1.5l2 2M8 14.5l-2-2M8 14.5l2-2M1.5 8l2-2M1.5 8l2 2M14.5 8l-2-2M14.5 8l-2 2" />,
  choose: <><rect x="1.5" y="1.5" width="13" height="13" stroke-dasharray="2 1.8" /><circle cx="6" cy="9" r="1.2" fill="currentColor" /><circle cx="10" cy="6" r="1.2" fill="currentColor" /></>,
  x: <path d="M1.5 8h13M1.5 8l3-3M1.5 8l3 3M14.5 8l-3-3M14.5 8l-3 3" />,
  y: <path d="M8 1.5v13M8 1.5l-3 3M8 1.5l3 3M8 14.5l-3-3M8 14.5l3-3" />,
  xy: <path d="M2 14V2M2 14h12M5 11l7-7M12 4H8.5M12 4v3.5" />,
  in: <><circle cx="7" cy="7" r="4.8" /><path d="M10.5 10.5L14.5 14.5M5 7h4M7 5v4" /></>,
  out: <><circle cx="7" cy="7" r="4.8" /><path d="M10.5 10.5L14.5 14.5M5 7h4" /></>,
  reset: <><path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9" /><path d="M2.2 2.2v3.4h3.4" /></>,
  log: <path d="M2 14h12M2 14V2M4 12.5c2-.5 3.2-2.6 4.2-5.2C9.2 4.8 11 3 14 2.5" />,
  series: <><circle cx="4" cy="4" r="1.6" /><circle cx="4" cy="8" r="1.6" fill="currentColor" /><circle cx="4" cy="12" r="1.6" /><path d="M8 4h6M8 8h6M8 12h6" /></>,
  copy: <><rect x="5" y="5" width="9" height="9" /><path d="M11 5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2" /></>,
  png: <><rect x="1.5" y="2.5" width="13" height="11" /><circle cx="5.5" cy="6.5" r="1.3" /><path d="M14.5 11l-4-4-7 6.5" /></>,
  svg: <><path d="M3 13l3-9 4 6 3-7" /><circle cx="3" cy="13" r="1.3" /><circle cx="13" cy="3" r="1.3" /></>,
  full: <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />,
  more: <><circle cx="3.5" cy="8" r="1.2" fill="currentColor" /><circle cx="8" cy="8" r="1.2" fill="currentColor" /><circle cx="12.5" cy="8" r="1.2" fill="currentColor" /></>,
};

export interface PlotBarProps {
  app?: MoonGlass;
  width: number;
  level: number;
  dragging: Dragging;
  axes: Axes;
  log: boolean;
  /** Whether the app keeps a log scale (`onLog`): else the bar offers none. */
  logs: boolean;
  full: boolean;
  /** Whether the browser lets a chart be put in full screen. */
  fulls: boolean;
  series: readonly { name: string; on: boolean }[];
  told: string | null;
  /** Words at the start of the row: what the chart is zoomed or held to, where it has no head of its own. */
  start?: ComponentChildren;
  act: (command: string) => void;
  onLevel: (level: number) => void;
  onToggle: (series: number) => void;
}

/**
 * A plot's bar of tools: zoom, pan, a log scale, its series, its points as CSV and the plot saved as a picture.
 * @helper
 */
export function PlotBar({ app, width, level, dragging, axes, log, logs, full, fulls, series, told, start, act, onLevel, onToggle }: PlotBarProps) {
  const [menu, setMenu] = useState<'series' | 'more' | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const folded = width > 0 && width < FOLDS;
  const keys = (id: string) => (app ? keysOf(app.bindings(), id)[0] ?? null : null);
  // An open menu closes on a press anywhere else, as any menu does.
  usePutAway(menu !== null, () => row.current?.querySelector('.mg-plot-menu'), () => setMenu(null), () => row.current?.querySelector('.mg-plot-toolbar'));
  const press = (id: string) => () => {
    act(id);
    setMenu(null);
  };
  const tool = (icon: string, words: string, id: string | null, pressed?: boolean, onPress?: () => void, opens?: boolean) => (
    <button
      type="button"
      class="mg-plot-tool"
      aria-label={words}
      aria-pressed={pressed}
      aria-haspopup={opens === undefined ? undefined : 'menu'}
      aria-expanded={opens}
      data-tool={icon}
      onClick={onPress ?? (id ? press(id) : undefined)}
      {...tooltip(words, id ? keys(id) : null)}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        {ICONS[icon]}
      </svg>
    </button>
  );
  const rest: { icon: string; words: string; id: string; pressed?: boolean; group: string }[] = [
    { icon: 'zoom', words: 'Drag to zoom into a box', id: 'plot.drag-zoom', pressed: dragging === 'zoom', group: 'drag' },
    { icon: 'pan', words: 'Drag to pan', id: 'plot.drag-pan', pressed: dragging === 'pan', group: 'drag' },
    { icon: 'choose', words: 'Drag to choose points', id: 'plot.drag-choose', pressed: dragging === 'choose', group: 'drag' },
    { icon: 'x', words: 'Zoom the x axis alone', id: 'plot.axis-x', pressed: axes === 'x', group: 'axes' },
    { icon: 'y', words: 'Zoom the y axis alone', id: 'plot.axis-y', pressed: axes === 'y', group: 'axes' },
    { icon: 'xy', words: 'Zoom both axes', id: 'plot.axis-both', pressed: axes === 'xy', group: 'axes' },
    ...(logs ? [{ icon: 'log', words: 'Logarithmic y axis', id: 'plot.log', pressed: log, group: 'scale' }] : []),
    { icon: 'copy', words: 'Copy the points in range as CSV', id: 'plot.copy', group: 'out' },
    { icon: 'png', words: 'Save as a picture (PNG)', id: 'plot.png', group: 'out' },
    { icon: 'svg', words: 'Save as a drawing (SVG)', id: 'plot.svg', group: 'out' },
    ...(fulls ? [{ icon: 'full', words: full ? 'Leave full screen' : 'Full screen', id: 'plot.full', pressed: full, group: 'full' }] : []),
  ];
  const seriesMenu = series.length >= 2 && (
    <div class="mg-plot-menu" role="menu" aria-label="Series shown">
      {series.map((one, i) => (
        <button key={one.name} type="button" role="menuitemcheckbox" class="mg-plot-line" aria-checked={one.on} onClick={() => onToggle(i)}>
          <span class="mg-plot-tick-mark" aria-hidden="true">{one.on && '✓'}</span>
          {one.name}
        </button>
      ))}
    </div>
  );
  return (
    <div ref={row} class="mg-plot-bar-row" onKeyDown={(event) => event.key === 'Escape' && menu && (event.stopPropagation(), setMenu(null))}>
      {start && <span class="mg-plot-bar-start">{start}</span>}
      <div class={`mg-plot-toolbar${menu ? ' is-open' : ''}`} role="toolbar" aria-label="Chart tools">
        {tool('in', 'Zoom in', 'plot.zoom-in')}
        {tool('out', 'Zoom out', 'plot.zoom-out')}
        <ZoomLevel level={level} onLevel={onLevel} onPress={(zoomIn) => act(zoomIn ? 'plot.zoom-in' : 'plot.zoom-out')} />
        {tool('reset', 'Reset', 'plot.reset')}
        {folded ? (
          <span class="mg-plot-more">
            {tool('more', 'More ways to work the chart', null, undefined, () => setMenu(menu === 'more' ? null : 'more'), menu === 'more')}
            {menu === 'more' && (
              <div class="mg-plot-menu" role="menu" aria-label="More ways to work the chart">
                {rest.map((one) => (
                  <button key={one.id} type="button" role={one.pressed === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={one.pressed} class="mg-plot-line" onClick={press(one.id)} {...tooltip(one.words, keys(one.id))}>
                    <span class="mg-plot-tick-mark" aria-hidden="true">{one.pressed && '✓'}</span>
                    {one.words}
                  </button>
                ))}
                {series.length >= 2 && <div class="mg-plot-menu-head">Series</div>}
                {seriesMenu}
              </div>
            )}
          </span>
        ) : (
          rest.map((one, nth) => (
            <Fragment key={one.id}>
              {(nth === 0 || rest[nth - 1]!.group !== one.group) && <span class="mg-plot-gap" aria-hidden="true" />}
              {tool(one.icon, one.words, one.id, one.pressed)}
            </Fragment>
          ))
        )}
        {!folded && series.length >= 2 && (
          <span class="mg-plot-more">
            <span class="mg-plot-gap" aria-hidden="true" />
            {tool('series', 'Show or hide series', null, undefined, () => setMenu(menu === 'series' ? null : 'series'), menu === 'series')}
            {menu === 'series' && seriesMenu}
          </span>
        )}
      </div>
      {told && (
        <span class="mg-plot-told" role="status">
          {told}
        </span>
      )}
    </div>
  );
}

/** The zoom said and set: typed (with or without %) and Enter, Escape putting back what was there; the wheel over it a press a notch. */
function ZoomLevel({ level, onLevel, onPress }: { level: number; onLevel: (level: number) => void; onPress: (zoomIn: boolean) => void }) {
  const [typing, setTyping] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const turned = useRef(0);
  const said = levelSaid(level);
  return (
    <input
      spellcheck={false}
      type="text"
      inputMode="decimal"
      class="mg-plot-level"
      data-wrong={wrong ? '' : undefined}
      aria-label={`Zoom, ${Math.round(level)} percent`}
      value={typing ?? said}
      {...tooltip(wrong ? 'A zoom is a percentage: a number more than nothing, as 150 or 150%' : 'Zoom: type a percentage and Enter, or turn the wheel over it')}
      onFocus={(event) => {
        setTyping(said);
        event.currentTarget.select();
      }}
      onInput={(event) => {
        setTyping(event.currentTarget.value);
        setWrong(false);
      }}
      onBlur={() => {
        setTyping(null);
        setWrong(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          setTyping(said);
          setWrong(false);
          event.currentTarget.select();
        } else if (event.key === 'Enter') {
          event.preventDefault();
          const wanted = levelTyped(event.currentTarget.value);
          if (wanted === null) return setWrong(true);
          onLevel(wanted);
          setTyping(null);
          setWrong(false);
          event.currentTarget.blur();
        }
      }}
      onWheel={(event) => {
        event.preventDefault();
        const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 800 : event.deltaY;
        const { presses, kept } = levelTurned(turned.current, pixels);
        turned.current = kept;
        for (let one = 0; one < Math.abs(presses); one++) onPress(presses > 0);
        if (presses !== 0) setTyping(null);
      }}
    />
  );
}
