// The dock drawn in HTML: splits, tab groups and the views in them, each drawn by the renderer of its kind. A view
// whose tab is not showing stays drawn but hidden, as Mythwright keeps tabs, so a viewport is not built again on
// every switch; its surface is told it is hidden and draws nothing. So are the views of a group that is folded, or put
// away for want of room (decision 0220): built as first shown, and kept until closed.
//
// The dock's main viewport (decision 0164): where the app names it (`main`, a view's id) and its panels lie `over` it
// (the `viewport` token, or the dock's own option), its body is laid over the whole dock under the other panels, so
// resizing, folding, opening or closing a panel never resizes it. The room no panel covers is written on it
// (`data-room` and `--mg-room-*`), and the room it was first fitted into, kept while panels move (`data-room-kept`,
// `--mg-kept-*`).

import { createPortal } from 'preact';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { builtViews, drawnGroups } from '../core/dockways.ts';
import { keptGroup, noneKept, Parking, Placing, restFrom, rests } from './dockkept.tsx';
import type { KeptGroup } from './dockkept.tsx';
import type { MoonGlass } from '../core/app.ts';
import type { DockNode, Group, Split } from '../core/dock.ts';
import { groupOf, groups, resize, stripShown } from '../core/dock.ts';
import type { Moves, Narrowed } from '../core/narrow.ts';
import { afterMove, narrowed, WIDE } from '../core/narrow.ts';
import type { Box, PanelsLie } from '../core/room.ts';
import { insetsOf, keptRoom, roomText, underlay } from '../core/room.ts';
import { Edge, flexOf } from './edge.tsx';
import { TabStrip } from './tabstrip.tsx';
import { Tips } from './tooltip.tsx';
import { tooltip } from '../core/tooltip.ts';
import { AppDialogs } from './dialog.tsx';
import { AppMenus } from './menu.tsx';
import { AppToasts } from './toast.tsx';
import { AppLeaving, ViewFrame } from './places.tsx';
import { ViewBody } from './viewbody.tsx';
import { ViewDrawer } from './viewdrawer.tsx';

/**
 * Draws again whenever `listen` says something changed. It listens as the component is laid out (a layout effect,
 * in the same task as the drawing), not after the browser has painted: a change made in that gap (a saved layout
 * set, a server's first state) was missed, and the component showed what it drew first until the next change,
 * which after a reload could be an empty dock. With `read`, a change made before it began to listen is caught up
 * on: if what `read` gives is not what it gave when drawn, it draws again. (ArgoFab's panel found and fixed this.)
 */
export function useHeard(listen: (heard: () => void) => () => void, read?: () => unknown): void {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const drawn = read?.();
  // What is listened to does not change for a component.
  useLayoutEffect(() => {
    const unlisten = listen(() => again(0));
    if (read && read() !== drawn) again(0);
    return unlisten;
  }, []);
}

/**
 * The app's panels docked side by side: split, resized, dragged, put in tabs, and their arrangement kept.
 * @also dock, panels side by side, split view, resizable panels, tabs of panels, arrange the app's panels, layout
 *   remembered
 */
export function Workbench({ app, icon, density = 'comfortable', main, viewport }: { app: MoonGlass; icon?: (glyph: string) => ComponentChildren; density?: 'comfortable' | 'compact'; main?: string; viewport?: PanelsLie }) {
  useHeard((heard) => app.listen(heard), () => app.dock);
  useHeard((heard) => app.views.listen(heard), () => app.views.list().length);
  useHeard((heard) => app.tokens.listen((ids) => ids.includes('viewport') && heard()));
  const under = underGroup(app, main, viewport);
  const box = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(app, box);
  // Each group's element is its own, kept and moved where the tree comes to want it (decision 0218).
  const kept = useRef(noneKept()).current;
  // A group put away that nobody has been shown yet is not drawn at all.
  const drawn = narrow.width > 0 ? drawnGroups(app.dock.root, narrow.away).filter((one) => one.away === undefined || one.away === app.shownAway || kept.groups.has(one.key)) : [];
  // A drawer's slot comes, is shut and goes in its own time: the groups are placed and drawn again then.
  const [, placeAgain] = useReducer((n: number) => n + 1, 0);
  const slots = useRef<Slots>({
    // Drawn again only for a group that found no slot: one placed already would be drawn twice for nothing.
    came: (split) => {
      if ([...kept.groups.values()].some((one) => one.awaits === split)) placeAgain(0);
    },
    shut: () => placeAgain(0),
    goes: (slot) => {
      // A dock that goes takes its panels with it: its box is let go of before what is under it is taken down.
      if (!box.current) return;
      restFrom(kept, box.current, slot);
      placeAgain(0);
    },
  }).current;
  return (
    <div ref={box} class="mg-workbench" data-dock-width={narrow.width} data-density={density} data-viewport={under ? 'over' : undefined}>
      <Parking kept={kept} drawn={drawn} box={box} shown={app.shownAway}>
        {narrow.width > 0 && <NodeView app={app} node={app.dock.root} icon={icon} under={under} narrow={narrow} slots={slots} />}
      </Parking>
      {/* Where what is put away stands while no drawer shows it. */}
      <div class="mg-resting" hidden inert />
      <Placing kept={kept} drawn={drawn} box={box} />
      {drawn.map((one) => (
        <GroupView key={one.key} app={app} group={one.group} icon={icon} under={under === one.group.id} kept={keptGroup(kept, one)} />
      ))}
      {/* The page's one tooltip, for everything that says data-tip (a second Tips anywhere draws nothing). */}
      <Tips />
      {/* The dialog registered with the app that is open (app.dialogs), with its sections. */}
      <AppDialogs dialogs={app.dialogs} />
      {/* The menu open (app.menus, for whatever says data-menu), and the toasts in the corner (app.toasts). */}
      <AppMenus app={app} />
      <AppToasts toasts={app.toasts} />
      {/* The question before unsaved changes are let go of (app.places). */}
      <AppLeaving app={app} />
    </div>
  );
}

/** The id of the group whose body lies under the panels: the one showing the main view, where they lie over it. */
function underGroup(app: MoonGlass, main: string | undefined, viewport: PanelsLie | undefined): string | null {
  if (!main || (viewport ?? app.tokens.choice('viewport')) !== 'over') return null;
  const holder = groupOf(app.dock.root, main);
  return holder && holder.active === main && !holder.folded ? holder.id : null;
}

/** A panel narrower than this beside the middle is put away (its own width, where that is less), to a strip. */
const PANEL_LEAST = 200;

function dockWidth(dock: HTMLElement) {
  const style = getComputedStyle(dock);
  return dock.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
}

/** What of the dock gives way at the width it has (decision 0186), and the views in what is put away told to the app. */
function useNarrow(app: MoonGlass, box: { current: HTMLElement | null }) {
  const [width, setWidth] = useState(0);
  useHeard((heard) => app.tokens.listen((ids) => (ids.includes('dock-middle') || ids.includes('dock-edge')) && heard()));
  useLayoutEffect(() => {
    // The room inside its own padding, which is what its parts share.
    const measure = () => {
      // Mount once there is room. Hiding a mounted dock must not unmount its views.
      const available = dockWidth(box.current!);
      if (available > 0) setWidth(available);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const moves = useMemo<{ current: Moves }>(() => ({ current: new Map() }), [app, app.layoutRevision]);
  const leasts = { middle: app.tokens.number('dock-middle'), panel: PANEL_LEAST, strip: FOLDED, edge: app.tokens.number('dock-edge') };
  const narrow = width ? narrowed(app.dock.root, width, leasts, moves.current) : WIDE;
  const moved = (root: DockNode, id: string) => {
    moves.current = afterMove(root, width, leasts, narrow, moves.current, id);
  };
  const away = new Map<string, string>();
  const tell = (node: DockNode): void => {
    if (node.kind === 'group') return;
    const at = narrow.away.get(node.id);
    if (at) for (const one of groups(node[at])) for (const view of one.tabs) away.set(view, node.id);
    tell(node.first);
    tell(node.second);
  };
  tell(app.dock.root);
  useLayoutEffect(() => { if (width > 0) app.setAway(away); });
  return { ...narrow, moved, width };
}

/** A panel put away for want of room: the marks of its views, each showing it over the middle, and away again. */
function Away({ app, split, part, icon }: { app: MoonGlass; split: Split; part: DockNode; icon?: (glyph: string) => ComponentChildren }) {
  const shown = app.shownAway === split.id;
  const all = groups(part);
  return (
    <section class="mg-group mg-group-folded" data-group={`away-${split.id}`} data-away aria-label="A panel put away for want of room">
      <div class="mg-fold-strip" role="toolbar" aria-orientation="vertical" aria-label="A panel put away: choose a view to show it">
        {all.flatMap((one) =>
          one.tabs.map((id) => {
            const view = app.views.get(id);
            const on = shown && one.active === id;
            return (
              <button key={id} type="button" class="mg-fold-tab" aria-label={view?.title ?? id} aria-expanded={on} {...tooltip(view?.title ?? id)} onClick={() => app.showAway(on ? null : split.id, id)}>
                {icon && view?.glyph ? icon(view.glyph) : (view?.title ?? id).slice(0, 1)}
              </button>
            );
          }),
        )}
      </div>
    </section>
  );
}

/** What a drawer's slot says as it comes into the page and before it goes. */
interface Slots {
  came: (split: string) => void;
  /** Its drawer is shut, and stays. */
  shut: () => void;
  goes: (slot: HTMLElement) => void;
}

/** Where the groups of a part put away stand while its drawer shows them over the middle. */
function AwaySlot({ split, slots, children }: { split: string; slots: Slots; children: ComponentChildren }) {
  const slot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const at = slot.current!;
    slots.came(split);
    return () => slots.goes(at);
  }, []);
  return (
    <div ref={slot} class="mg-away-slot" data-away-slot={split}>
      {children}
    </div>
  );
}

function NodeView({ app, node, icon, under, narrow, slots }: { app: MoonGlass; node: DockNode; icon?: (glyph: string) => ComponentChildren; under: string | null; narrow: Narrowed & { moved?: (root: DockNode, id: string) => void }; slots: Slots }) {
  // A group's place is left empty, for its own element to be put there.
  if (node.kind === 'group') return null;
  // A part that holds the group under the panels lets it out: its body is laid over the whole dock.
  const holds = (one: DockNode) => (under !== null && groups(one).some((g) => g.id === under)) || undefined;
  const [sized1, sized2] = flexOf(node.sizing);
  // A folded group stands as a strip at its edge; the other part takes the room, and the sizes are kept for unfolding.
  const folded = (one: DockNode) => one.kind === 'group' && one.folded === true;
  const first = folded(node.first) ? `0 0 ${FOLDED}px` : folded(node.second) ? '1 1 0' : sized1;
  const second = folded(node.second) ? `0 0 ${FOLDED}px` : folded(node.first) ? '1 1 0' : sized2;
  // In a narrow window a part sized in pixels gives way, or is put away to a strip and shown over the middle (0186).
  const away = narrow.away.get(node.id);
  const given = narrow.widths.get(node.id);
  const side = 'firstPx' in node.sizing ? 'first' : 'second';
  const flexed = (at: 'first' | 'second', usual: string) => (away ? (at === away ? `0 0 ${FOLDED}px` : '1 1 0') : given !== undefined && at === side ? `0 1 ${given}px` : usual);
  const put = (at: 'first' | 'second') => at === away || folded(node[at]);
  const within = (at: 'first' | 'second') => (at === away ? <Away app={app} split={node} part={node[at]} icon={icon} /> : <NodeView app={app} node={node[at]} icon={icon} under={under} narrow={narrow} slots={slots} />);
  return (
    <div class={`mg-split mg-split-${node.dir}`} data-split={node.id} data-narrow={away ? 'away' : undefined} style={away ? { '--mg-away-strip': `${FOLDED}px` } : undefined}>
      <div class={`mg-part${put('first') ? ' mg-part-folded' : ''}`} style={{ flex: flexed('first', first) }} data-holds-under={holds(node.first)}>
        {within('first')}
      </div>
      <Edge app={app} split={node} moved={narrow.moved} />
      <div class={`mg-part${put('second') ? ' mg-part-folded' : ''}`} style={{ flex: flexed('second', second) }} data-holds-under={holds(node.second)}>
        {within('second')}
      </div>
      {away && (
        <ViewDrawer
          // Another split's panel is another drawer: what one has been is not the other's.
          key={node.id}
          bare
          sheetBelow={0}
          keptShut={slots.shut}
          at={app.shownAway === node.id ? node.id : null}
          edge={away === 'first' ? 'left' : 'right'}
          size={'firstPx' in node.sizing ? node.sizing.firstPx : 'secondPx' in node.sizing ? node.sizing.secondPx : undefined}
          onSize={(size) => app.setDock((was) => resize(was, node.id, away === 'first' ? { firstPx: size } : { secondPx: size }))}
          label="A panel shown over the middle"
          class="mg-part-over"
          onClose={() => app.showAway(null)}
        >
          <AwaySlot split={node.id} slots={slots}>
            <NodeView app={app} node={node[away]} icon={icon} under={under} narrow={WIDE} slots={slots} />
          </AwaySlot>
        </ViewDrawer>
      )}
    </div>
  );
}

/** How wide a folded group's strip is. */
const FOLDED = 34;

const boxOf = (rect: DOMRect): Box => ({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
const ROOM_VARIABLES = ['left', 'top', 'right', 'bottom'] as const;

/**
 * Lays the group's body over the whole dock while `on`, and writes the room on it: measured as the group or the dock
 * changes size (a panel's edge held writes the parts' sizes straight on, and the group's size changes with them, in the
 * same frame), and on every drawing. Off, the body goes back to its place in the group.
 */
function useUnderlay(on: boolean, section: { current: HTMLElement | null }, body: { current: HTMLElement | null }) {
  const place = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const group = section.current;
    const into = body.current;
    const dock = group?.closest<HTMLElement>('.mg-workbench');
    if (!on || !group || !into || !dock) return;
    let kept: ReturnType<typeof keptRoom> | null = null;
    let said = '';
    place.current = () => {
      // A resize observer can see the new window with the previous panel widths.
      // The layout effect places the body once this width has been rendered.
      if (dockWidth(dock) !== Number(dock.dataset.dockWidth)) return;
      const strip = group.querySelector<HTMLElement>(':scope > .mg-tabbar');
      const placed = underlay(boxOf(dock.getBoundingClientRect()), boxOf(group.getBoundingClientRect()), strip ? strip.getBoundingClientRect().bottom : undefined);
      const { body: at, room } = placed;
      kept = keptRoom(kept, room, at.width, at.height);
      const now = `${roomText(at)}|${roomText(room)}|${roomText(kept.room)}`;
      if (now === said) return;
      said = now;
      // Placed from inside the group's rim, where a body positioned in it is measured from.
      Object.assign(into.style, { left: `${at.x - group.clientLeft}px`, top: `${at.y - group.clientTop}px`, width: `${at.width}px`, height: `${at.height}px` });
      into.dataset.room = roomText(room);
      into.dataset.roomKept = roomText(kept.room);
      const insets = insetsOf(room, at.width, at.height);
      const keptInsets = insetsOf(kept.room, at.width, at.height);
      for (const side of ROOM_VARIABLES) {
        into.style.setProperty(`--mg-room-${side}`, `${insets[side]}px`);
        into.style.setProperty(`--mg-kept-${side}`, `${keptInsets[side]}px`);
      }
    };
    place.current();
    const watch = new ResizeObserver(() => place.current?.());
    watch.observe(group);
    watch.observe(dock);
    return () => {
      watch.disconnect();
      place.current = null;
      for (const key of ['left', 'top', 'width', 'height'] as const) into.style[key] = '';
      for (const side of ROOM_VARIABLES) {
        into.style.removeProperty(`--mg-room-${side}`);
        into.style.removeProperty(`--mg-kept-${side}`);
      }
      delete into.dataset.room;
      delete into.dataset.roomKept;
    };
  }, [on]);
  useLayoutEffect(() => place.current?.());
}

/** A group, drawn into its kept element. Folded, or at rest, its views stay drawn, hidden. */
function GroupView({ app, group, icon, under, kept }: { app: MoonGlass; group: Group; icon?: (glyph: string) => ComponentChildren; under: boolean; kept: KeptGroup }) {
  const into = kept.element;
  const section = useRef<HTMLElement | null>(into);
  section.current = into;
  const body = useRef<HTMLDivElement>(null);
  const folded = group.folded === true;
  const seen = !folded && !rests(into);
  kept.built = builtViews(group.tabs, kept.built, seen, (id) => app.views.get(id)?.putAway === 'down');
  useUnderlay(under && seen, section, body);
  const said = {
    'data-group': group.id,
    'data-ground': group.ground,
    'data-strip': folded || stripShown(group) ? undefined : 'none',
    'data-under': (seen && under) || undefined,
    'aria-label': folded ? 'A folded panel' : undefined,
  };
  // What stays hidden is not drawn again at each change of the dock: the elements drawn as it was hidden are handed on,
  // which Preact passes over, and each view still draws what it hears of itself.
  const which = group.tabs.filter((id) => kept.built.has(id)).map((id) => `${id} ${app.views.get(id) ? 'here' : 'gone'}`).join('\u0000');
  if (seen || !kept.drawn || kept.drawn.seen || kept.drawn.which !== which) {
    const views = group.tabs.filter((id) => kept.built.has(id)).map((id) => {
      const view = app.views.get(id);
      const showing = seen && id === group.active;
      return (
        <ViewFrame key={id} app={app} tab={id} shown={showing}>
          {view && <ViewBody app={app} view={view} shown={showing} />}
        </ViewFrame>
      );
    });
    kept.drawn = { seen, which, views };
  }
  // Each of the three keeps its place, so that the body stays the same element as the group is folded and unfolded.
  const inside = (
    <>
      {folded && (
        <div class="mg-fold-strip" role="toolbar" aria-orientation="vertical" aria-label="A folded panel: choose a view to unfold it">
          {group.tabs.map((id) => {
            const view = app.views.get(id);
            return (
              <button key={id} type="button" class="mg-fold-tab" aria-label={`Unfold to ${view?.title ?? id}`} {...tooltip(view?.title ?? id)} onClick={() => app.foldGroup(group.id, false, id)}>
                {icon && view?.glyph ? icon(view.glyph) : (view?.title ?? id).slice(0, 1)}
              </button>
            );
          })}
        </div>
      )}
      {seen && stripShown(group) && <TabStrip app={app} group={group} icon={icon} />}
      {(seen || kept.built.size > 0) && (
        <div class="mg-body" ref={body} hidden={!seen}>
          {kept.drawn.views}
        </div>
      )}
    </>
  );
  into.classList.toggle('mg-group-folded', folded);
  for (const [name, value] of Object.entries(said)) {
    if (value === undefined) into.removeAttribute(name);
    else into.setAttribute(name, String(value));
  }
  return createPortal(inside, into);
}

