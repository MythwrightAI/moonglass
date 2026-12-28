// A side panel's outline (decision 0044): Pinned and Recents above, then the whole tree. Every branch opened or shut
// at once; a toggle or a mark column beside the names; buttons on a line that fade in as it is pointed at or has the
// keyboard; a line moved by Alt and the arrows, or dragged to land before, inside or after another, the source asked
// and its answer kept; the twist drawn as a chevron, a plus or a triangle. Enter or a click opens a thing. The rules
// are `src/core/outline.ts` and `src/core/tree.ts`.
//
//   <Outline source={pages} label="Pages" onOpen={(node) => open(node.id)} pinned={pinned} onPinned={setPinned} />
//   <Outline source={steps} label="Build" expanded={open} onExpanded={setOpen} show={{ tools: false, pinned: false, recents: false }} current={now} />
//
// Controlled (decision 0053): `expanded` and `onExpanded` keep which branches are open outside it (an app folds a group
// once, at a moment of its own, then keeps the person's choice), and `show` leaves out the tools, Pinned or Recents. A
// line carries its own `mark` (✓, a number), `count` and `state` (a class `is-<state>`); a folded branch holding the
// current thing shows a dot.
//
// As a side panel draws it (decision 0073): a `head` (a title, icon tools and a search box with its keys) in place of
// the tools; `fold="box"` and `guides` (boxed folds with a tree's lines); an `icon` per line from the app; a line
// `strong`, with a `tag` and a `note`. As a step rail: `sideKeys="branches"`, a `cursor` kept by the app or told,
// several states, `action` lines and `section` lines, `current` as where the keyboard lands, `branchClick="toggle"`.
//
// Several lines chosen at once with `several` (decision 0203), as a file manager chooses them: Ctrl or Cmd and a press,
// Shift and a press, Shift and the arrows, Ctrl+Space, Ctrl+A and Esc, each a command of the `outline` context. A plain
// arrow, Home or End ends a choice of several (decision 0216), but not where `several.space` is set. The lines
// chosen are told through `onChosen`, carried together by a drag or Alt and the arrows to the source's `moveSeveral`, and
// a chosen line's menu may be the app's for the whole choice (`several.menu`). The rules are `src/core/outlinechoice.ts`.
//
//   <Outline source={lessons} label="Projects" app={app} several={{ called: ['lesson', 'lessons'], menu: 'lessons.chosen' }} onChosen={setChosen} />
//
// A thing with a `picture` is a tile among the lines (moonglass-217), as many side by side as there is room for.

import type { ComponentChildren } from 'preact';
import type { MoonGlass } from '../core/app.ts';
import { pressOf } from '../core/commands.ts';
import { Fragment } from 'preact';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ask } from '../core/cells.ts';
import { DRAG_FROM } from '../core/drag.ts';
import { sightOf } from './sight.ts';
import type { FoldMark, Loaded, OutlineNode, OutlineSource, Place } from '../core/outline.ts';
import { altMove, branches, currentOf, cursorOf, dropOn, dropPlace, foldedHolding, foldMarkOf, foldsBare, guidesOf, keptInSight, litOf, loadRefusal, nextMark, nodeOf, opened, opens, outlineKey, overLine, statesOf, toggled, toLoad, underShown, withLoaded } from '../core/outline.ts';
import type { Choice, ChoiceCalled, OutlineChoiceKeys } from '../core/outlinechoice.ts';
import { altMoveSeveral, carriedFrom, carriedSaid, chooseAll, chooseClick, chooseStretch, chooseToggle, contextOfChoice, drawnAsSeveral, dropPlaceSeveral, followed, keptChoice, letsGo, lineBeside, NO_CHOICE, OUTLINE_CHOICE_BINDINGS, outlineChoiceAction, outlineChoiceKeys, pinnedChoice, shownChoice } from '../core/outlinechoice.ts';
import { pictureOf, tileDrop, tileStep } from '../core/outlinetiles.ts';
import { OUTLINE_REFUSAL_MS } from '../core/tokens.ts';
import { everywhereWords, foundIn, linesOf, nothingSaid } from '../core/tree.ts';
import { listShows } from '../core/stands.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glyph } from './glyphs.tsx';
import { IconButton } from './head.tsx';
import { ListStanding } from './liststanding.tsx';
import { mac } from './palette.tsx';
import { OutlineTile } from './outlinetile.tsx';
import { OutlineSaid } from './outlinesaid.tsx';
import { useHeard } from './workbench.tsx';
import { growIn, sayWhole, shrinkThen, watchTag } from './outlinemotion.ts';


/** A button on a line, faded in as the line is pointed at or has the keyboard. */
export interface LineButton {
  id: string;
  label: string;
  /** What it shows: a short mark (a letter, a sign). */
  mark: string;
  run: (node: OutlineNode) => void;
}

/** A tool in an outline's head, drawn as an icon named by its tip: Expand all, Collapse all, or the app's own. */
export interface OutlineTool {
  id: string;
  label: string;
  /** The app's icon; else one of the kit's glyphs by name (`expand`, `collapse`, `plus`, `folder-plus`, `fold`). */
  icon?: ComponentChildren;
  glyph?: string;
  /** Its keys, said in its tip. */
  keys?: string;
  run: 'expand' | 'collapse' | (() => void);
}

/** A side panel's head over its outline (decision 0073): its title, icon tools, and a search box that narrows the lines. */
export interface OutlineHead {
  /** Its title; with none (a panel whose tab names it already), its tools stand at the search box's right, in one row. */
  title?: string;
  tools?: readonly OutlineTool[];
  /** A search box under the title; its keys are said at its right (the app binds them to `focusOutlineSearch`). */
  search?: {
    placeholder?: string;
    keys?: string;
    /**
     * The search of everything offered for what is typed (gap 99): a line under the box, "Search everything for “…”",
     * with `offerKeys` at its right, pressed by a press, Enter or Ctrl+K in the box.
     */
    offer?: (words: string) => void;
    offerKeys?: string;
  };
}

/** Puts the keyboard in the search box of the outline labelled `label`, for the app's own command. */
export function focusOutlineSearch(label: string): boolean {
  const box = document.querySelector<HTMLInputElement>(`.mg-outline[data-label="${CSS.escape(label)}"] .mg-outline-search input`);
  box?.focus();
  return Boolean(box);
}

export const foldBox = (open: boolean) => (
  <svg class="mg-outline-box" viewBox="0 0 11 11" aria-hidden="true">
    <rect x="0.5" y="0.5" width="10" height="10" />
    <path d={open ? 'M3 5.5h5' : 'M3 5.5h5M5.5 3v5'} />
  </svg>
);

/** How several lines are chosen at once (decision 0203); each said is the kit's own where the app says none. */
export interface OutlineSeveral {
  /** What the lines are, one and several, as a drag's ghost says them ("3 lessons"); "things" where none is said. */
  called?: ChoiceCalled;
  /** Space alone toggles the line with the keyboard too, beside Ctrl+Space, where no column or line takes it. */
  space?: boolean;
  /**
   * A menu registered in `app.menus` that a chosen line opens while several are chosen, in place of its own: its context
   * the lines chosen in their drawn order (`choiceOfContext` reads it). Without it, a line's own menu with its own id.
   */
  menu?: string;
}

export interface OutlineProps {
  source: OutlineSource;
  label: string;
  onOpen?: (node: OutlineNode) => void;
  /** The things pinned above the tree, kept by the app; with `onPinned`, each line has Pin. */
  pinned?: readonly string[];
  onPinned?: (pinned: string[]) => void;
  /** The things opened lately; kept by the outline where the app keeps none. */
  recent?: readonly string[];
  onRecent?: (recent: string[]) => void;
  /** How a branch's twist is drawn; with none said, boxed where the outline has sections, else an arrow (`foldMarkOf`). */
  fold?: FoldMark;
  buttons?: readonly LineButton[];
  /** Told a sentence a move or a change was refused with. */
  onRefused?: (said: string) => void;
  /** The branches open, kept by the app (with `onExpanded`); the outline keeps its own where none is given. */
  expanded?: readonly string[];
  /** Told the branches open after each change, whoever keeps them. */
  onExpanded?: (ids: string[]) => void;
  /**
   * What is drawn above the tree: Expand all and Collapse all (`tools`), Pinned, Recents and the sentence a move or a
   * change was refused with (`refusal`; false where `onRefused` shows a notice). Each shown by default. The sentence goes
   * at the next press or key in the tree, at a press on it, as a drag begins, or `outline-refusal-ms` after the pointer left it and the tree.
   */
  show?: { tools?: boolean; pinned?: boolean; recents?: boolean; refusal?: boolean };
  /**
   * The current thing (`aria-current`, a dot on a folded branch holding it, and where the keyboard lands while nothing
   * else has had it); else the first whose state is `now`.
   */
  current?: string | null;
  /**
   * The current thing's line with a ground of its own, whether or not the keyboard is there, its words as the others' are
   * (moonglass-196): how a person sees where they are. Without it, its words are bold and it has no ground.
   */
  currentFill?: boolean;
  /** A head over the tree in place of the tools: a title, icon tools, a search box (decision 0073). */
  head?: OutlineHead;
  /** An icon of the app's before a line's name, in place of the kind's square; nothing gives the square. */
  icon?: (node: OutlineNode) => ComponentChildren;
  /** A tree's lines drawn from each branch down to its children. */
  guides?: boolean;
  /** Whether ← and → on a leaf are the outline's (`all`, the usual) or left to the page (`branches`). */
  sideKeys?: 'all' | 'branches';
  /** The line with the keyboard, kept by the app; the outline keeps its own where none is given. */
  cursor?: string | null;
  /** Told the line with the keyboard as it moves, by the keys, a click or the focus. */
  onCursor?: (id: string | null) => void;
  /** What a click on a branch's line does: open the thing (the usual) or open and shut the branch. */
  branchClick?: 'open' | 'toggle';
  /** Told an action line run (by Enter or a click). */
  onAction?: (node: OutlineNode) => void;
  /** A line's `tag` as a quiet boxed word at its right (the usual), or as faint words straight after its name (gap 43). */
  tags?: 'box' | 'words';
  /**
   * The line with the keyboard marked always (the usual), only while the outline has the keyboard (gap 43), or never
   * filled, the focus ring alone showing where the keyboard is (`ring`, ArgoFab's ask).
   */
  cursorMark?: 'always' | 'focus' | 'ring';
  /** A line's `mark` read out with its name (the usual), or drawn alone, its `note` saying what it means (`drawn`). */
  marks?: 'read' | 'drawn';
  /** Lines stepped in by their depth (the usual), or every line on one left edge (`none`). */
  indent?: 'depth' | 'none';
  /** What the dot on a folded branch holding the current thing says; the kit's words where the app gives none. */
  insideSaid?: string | ((node: OutlineNode) => string);
  /** A tag in the quiet ink (the usual) or the accent. */
  tagInk?: 'quiet' | 'accent';
  /** What stands at a line's end, always shown (an Install button, gap 114): the app's, by its node; nothing for none. */
  endOf?: (node: OutlineNode) => ComponentChildren;
  /**
   * The app's words under a section's head, a line or two at 12 px in the faint ink (moonglass-195): what the section is
   * for, read out with its head, put away as it is folded; nothing for none.
   */
  underOf?: (node: OutlineNode) => ComponentChildren;
  /**
   * A line's icon as a button of its own beside its name (gap 124), told with the button pressed (or the line's, by `i`)
   * for the app to open its picker under it: a press on it neither opens the line nor carries it.
   */
  onIcon?: (node: OutlineNode, button: HTMLElement) => void;
  /** Whether a line's icon may be changed, where `onIcon` is given (whoever may change the page); every line's by default. */
  iconChanges?: (node: OutlineNode) => boolean;
  /** The line whose icon's picker is open, said on its button. */
  iconOpen?: string | null;
  /**
   * A `section` line as a line of the panel (the usual), or as Mythwright's Docs head a group (`group`, gap 125): a boxed
   * fold 26 px tall, its name in 11 px capitals with its count after it, and what `endOf` gives at its right.
   */
  sections?: 'line' | 'group';
  /** A line of two rows with its name strong (the usual, gap 114), or plain as Mythwright's Docs lines are (`plain`, gap 126). */
  two?: 'strong' | 'plain';
  /**
   * A menu registered in `app.menus` each thing's line opens (gap 173), its context the line's id: from a ⋯ at the
   * line's end shown as the line is pointed at or holds the keyboard, by a right press and by Shift+F10 on the line.
   * Pinned's lines open it too. Given as a function, the menu each line has, none where it answers none: a ⋯ only where
   * a line has a menu (gap 211).
   */
  lineMenu?: string | ((node: OutlineNode) => string | null | undefined);
  /**
   * Things pinned that are no line of the tree (gap 184: a file, a page shown live, the newest row), kept by the app,
   * listed in Pinned after those that are; opened by `onOpen`.
   */
  pinnedOthers?: readonly OutlineNode[];
  /** Its lines' height here alone, where it differs from the `outline-height` token (gap 214: a picker's lines are 30). */
  lineHeight?: number;
  /** Said where the tree is known to hold nothing (its source `stands` here, moonglass-214). */
  empty?: ComponentChildren;
  /**
   * Several lines chosen at once, by Ctrl or Cmd, Shift and their keys, and carried together (decision 0203); off by default,
   * a press choosing the one alone as it always has.
   */
  several?: boolean | OutlineSeveral;
  /** Told the lines chosen, in the order they are drawn, each time the choice changes (`several`). */
  onChosen?: (ids: string[]) => void;
  /** The app, whose keymaps the choice's keys are bound in: listed, in the palette and rebound in a person's layer. */
  app?: MoonGlass;
  /**
   * A branch's lines grow in as it opens and shrink away before it shuts (decision 0207), so the lines below it move with
   * them, in the motion tokens' durations; at once with calm motion or at the flat tier. Off by default.
   */
  foldMotion?: boolean;
}

/**
 * A side panel's tree of pages and places: opened, moved by a drag, pinned, with each line's menu.
 * @panel
 * @also sidebar, navigation, pages, folders, nested list
 */
export function Outline({ source, label, onOpen, pinned = [], onPinned, recent: given, onRecent, fold: foldSaid, buttons = [], onRefused, expanded, onExpanded, show = {}, current: currentGiven, currentFill, head, icon, guides, sideKeys = 'all', cursor: cursorGiven, onCursor, branchClick = 'open', onAction, tags = 'box', cursorMark = 'always', marks = 'read', indent = 'depth', insideSaid, tagInk = 'quiet', endOf, underOf, onIcon, iconChanges, iconOpen, sections = 'line', two = 'strong', lineMenu, pinnedOthers = [], lineHeight, empty, several, onChosen, app, foldMotion }: OutlineProps) {
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const had = source.nodes();
  const shows = listShows(had.length, source.stands?.());
  // Lazy things' children as they are fetched (decision 0067): a loading line, then the children or the refusal.
  const [loads, setLoads] = useState<ReadonlyMap<string, Loaded>>(() => new Map());
  const nodes = useMemo(() => withLoaded(had, loads), [had, loads]);
  const columns = source.columns ?? [];
  const fold = foldMarkOf(foldSaid, sections, nodes);
  // Groups with nothing in them yet that were folded: open until they are, since no app counts them among its open branches.
  const [shutBare, setShutBare] = useState<ReadonlySet<string>>(() => new Set());
  const bare = (node: OutlineNode) => foldsBare(node, sections, Boolean(underOf?.(node)));
  const turnBare = (id: string, to: boolean) => setShutBare((was) => new Set(to ? [...was].filter((one) => one !== id) : [...was, id]));
  const [own, setOwn] = useState<Set<string>>(() => new Set(expanded ?? []));
  // Kept by the app where it gives them, else by the outline; either way the app is told each change.
  const open = useMemo(() => (expanded ? new Set(expanded) : own), [expanded, own]);
  // With fold motion (decision 0207) the lines of a branch shut here shrink away first; those of any branch opened, here or
  // by the app, grow in as they are first drawn.
  const setOpen = (change: (was: ReadonlySet<string>) => Set<string>) => {
    const next = change(open);
    const commit = () => {
      if (!expanded) setOwn(next);
      onExpanded?.([...next]);
    };
    if (!foldMotion) return commit();
    shrinkThen(box.current, [...open].filter((one) => !next.has(one)), commit);
  };
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    const was = wasOpen.current;
    wasOpen.current = open;
    if (foldMotion && was !== open) growIn(box.current, [...open].filter((one) => !was.has(one)));
  });
  const current = currentOf(nodes, currentGiven);
  const dotted = foldedHolding(nodes, current, open);
  // Every line on one left edge where the app says so; the tree's levels are still said to a screen reader.
  const depthOf = (depth: number) => (indent === 'none' ? 0 : depth);
  // The room the columns take at a line's right, which its buttons stand before.
  const colsRoom = columns.reduce((room, column) => room + (column.kind === 'words' ? (column.width ?? 72) + 6 : 26), 0);
  const [cursorOwn, setCursorOwn] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [kept, setKept] = useState<readonly string[]>([]);
  const [drag, setDrag] = useState<{ id: string; ids: readonly string[]; drop: { line: string; where: 'before' | 'inside' | 'after' } | null; x: number; y: number } | null>(null);
  const box = useRef<HTMLUListElement>(null);
  // The sentence a move or a change was refused with. It has a room over the tree, so the lines move up as it goes: its
  // time runs only while the pointer is on neither it nor the tree. A finger lifted leaves them, as a mouse moved off does.
  const [said, setSaid] = useState<{ why: string } | null>(null);
  const [pointed, setPointed] = useState(false);
  const pointedAt = useRef({ tree: false, said: false });
  const byKeys = useRef(false);
  const point = (part: 'tree' | 'said', on: boolean) => {
    pointedAt.current[part] = on;
    setPointed(pointedAt.current.tree || pointedAt.current.said);
  };
  const clearRefusal = () => {
    setSaid(null);
    // A sentence taken away under the pointer is not heard to be left.
    point('said', false);
  };
  const refused = (why: string) => {
    if (show.refusal !== false) setSaid({ why });
    onRefused?.(why);
  };
  useEffect(() => {
    if (!said || pointed) return;
    const ms = parseFloat(getComputedStyle(box.current!).getPropertyValue('--mg-outline-refusal-ms'));
    if (ms === 0) return;
    const timer = setTimeout(clearRefusal, Number.isFinite(ms) ? ms : OUTLINE_REFUSAL_MS);
    return () => clearTimeout(timer);
  }, [said, pointed]);
  const uid = useId();
  const moving = useRef(false);
  const recent = (given ?? kept).filter((id) => nodeOf(nodes, id));
  const lines = useMemo(() => linesOf(nodes, open, filter), [nodes, open, filter]);
  // The pictures that did not come: each thing is then a line by its name.
  const [lost, setLost] = useState<ReadonlySet<string>>(() => new Set());
  const tileOf = (node: OutlineNode): string | null => {
    const picture = pictureOf(node);
    return picture !== null && !lost.has(picture) ? picture : null;
  };
  const tiles = lines.some((line) => tileOf(line.node) !== null);
  const drawnGuides = useMemo(() => (guides ? guidesOf(lines) : null), [guides, lines]);
  const asked = cursorGiven !== undefined ? cursorGiven : cursorOwn;
  // A press takes the keyboard, but only a click or a key can tell the app.
  const [pressedId, setDown] = useState<string | null>(null);
  const down = litOf(lines, pressedId, null);
  const at = down ?? cursorOf(lines, asked, current);
  // The first line has the keyboard's way in, and is lit only once somebody is there.
  const lit = litOf(lines, asked, current);
  const setCursor = (id: string | null) => {
    setDown(null);
    setCursorOwn(id);
    if (id !== asked) onCursor?.(id);
  };
  // Several chosen (decision 0203): kept by the lines' ids, laid on the tree as it stands each time it is drawn.
  const choosing = Boolean(several);
  const severalSaid: OutlineSeveral = typeof several === 'object' ? several : {};
  const [choiceOwn, setChoice] = useState<Choice>(NO_CHOICE);
  const choice = useMemo(() => keptChoice(nodes, choiceOwn), [nodes, choiceOwn]);
  const base = pinnedChoice(choice, lit);
  const shown = choosing ? shownChoice(choice, lit) : [];
  const chosen = new Set(shown);
  const asSeveral = choosing && drawnAsSeveral(choice, lit);
  const told = useRef('');
  useEffect(() => {
    if (!choosing) return;
    const now = shown.join('\n');
    if (now === told.current) return;
    told.current = now;
    onChosen?.([...shown]);
  });
  // What a drag or Alt carries from a line: the lines chosen where it is one of several and the source moves several.
  const carried = (id: string) => (choosing && source.moveSeveral ? carriedFrom(nodes, base, id) : [id]);

  useLayoutEffect(() => {
    if (!moving.current || !at) return;
    box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(at)}"]`)?.focus();
    moving.current = false;
  });

  const go = (id: string) => {
    // The line that already has the cursor is given the keyboard now: setting the cursor again draws nothing.
    if (id === at) return void box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(id)}"]`)?.focus();
    moving.current = true;
    setCursor(id);
  };
  // A lazy thing opened whose children were never asked for: asked now, once.
  useEffect(() => {
    if (!source.load) return;
    for (const id of toLoad(had, open, loads)) {
      setLoads((was) => new Map(was).set(id, { state: 'loading' }));
      const settle = (loaded: Loaded) => setLoads((was) => (was.get(id)?.state === 'loading' ? new Map(was).set(id, loaded) : was));
      Promise.resolve()
        .then(() => source.load!(id))
        .then((children) => settle({ state: 'done', children }), (failed: unknown) => settle({ state: 'refused', why: loadRefusal(failed) }));
    }
  }, [had, open, loads]);
  /** A refused line asked again: its refusal let go, so the thing open asks for its children once more. */
  const askAgain = (node: OutlineNode) => {
    const parent = lines.find((line) => line.node.id === node.id)?.parent;
    if (parent) setLoads((was) => {
      const next = new Map(was);
      next.delete(parent);
      return next;
    });
  };
  const toggle = (id: string, to: boolean) => setOpen((was) => toggled(was, id, to));
  const openThing = (node: OutlineNode) => {
    if (node.line === 'action') return onAction?.(node);
    if (!opens(node)) return;
    const next = opened(recent, node.id);
    setKept(next);
    onRecent?.(next);
    onOpen?.(node);
  };
  const reveal = (id: string) => {
    // The way to a thing opened, so its line shows, and the keyboard on it.
    const way: string[] = [];
    const walk = (list: readonly OutlineNode[], trail: string[]): boolean => list.some((one) => (one.id === id ? (way.push(...trail), true) : walk(one.children ?? [], [...trail, one.id])));
    walk(nodes, []);
    setOpen((was) => new Set([...was, ...way]));
    go(id);
  };
  const moveSeveral = async (ids: readonly string[], place: Place | null, keep: string) => {
    if (!place || !source.moveSeveral || (place.parent && nodeOf(nodes, place.parent)?.placeholder)) return;
    const answer = await ask(() => source.moveSeveral!(ids, place.parent, place.index));
    if (!answer.ok) return refused(answer.why!);
    clearRefusal();
    if (place.parent) setOpen((was) => new Set([...was, place.parent!]));
    go(keep);
  };
  const move = async (id: string, place: Place | null) => {
    // A line in place of children is nothing to move, nor a place to move to.
    if (!place || !source.move || nodeOf(nodes, id)?.placeholder || (place.parent && nodeOf(nodes, place.parent)?.placeholder)) return;
    const answer = await ask(() => source.move!(id, place.parent, place.index));
    if (!answer.ok) return refused(answer.why!);
    clearRefusal();
    if (place.parent) setOpen((was) => new Set([...was, place.parent!]));
    go(id);
  };
  const setColumn = async (node: OutlineNode, column: (typeof columns)[number]) => {
    if (!source.set) return;
    const now = node.values?.[column.id];
    const answer = await ask(() => source.set!(node.id, column.id, column.kind === 'toggle' ? !now : nextMark(column, now)));
    if (!answer.ok) refused(answer.why!);
  };

  // The choice's commands, by the keys here or the app's palette: whether each did anything, so a press that does nothing
  // (Esc with nothing of several) goes on to what it did before.
  const act = (command: string): boolean => {
    if (!choosing || !at) return false;
    const way = command.endsWith('-up') ? 'up' : 'down';
    switch (command) {
      case 'outline.choose-up':
      case 'outline.choose-down': {
        // Nobody has come to the outline yet: the first press lights the line the keyboard is given.
        if (!down && lit === null) {
          setCursor(at);
          return true;
        }
        const to = lineBeside(lines, at, way);
        if (to) {
          setChoice(chooseStretch(base, lines, at, to));
          go(to);
        }
        return true;
      }
      case 'outline.keys-up':
      case 'outline.keys-down': {
        const to = lineBeside(lines, at, way);
        setChoice(base);
        if (to) go(to);
        return true;
      }
      case 'outline.choose':
        setChoice(chooseToggle(base, lines, at));
        return true;
      case 'outline.choose-all':
        setChoice(chooseAll(lines, at));
        return true;
      case 'outline.choose-none':
        // A drag is called off by Esc first, as it always was.
        if (drag || !letsGo(base, lit)) return false;
        setChoice(NO_CHOICE);
        return true;
    }
    return false;
  };
  const acting = useRef(act);
  acting.current = act;
  const keys = useRef<OutlineChoiceKeys | null>(null);
  useEffect(() => {
    if (!app || !choosing) return;
    keys.current = outlineChoiceKeys(app);
    return () => {
      keys.current?.release();
      keys.current = null;
    };
  }, [app, choosing]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!at) return;
    // A button owns its activation keys. Navigation still belongs to its line.
    if ((event.key === 'Enter' || event.key === ' ') && (event.target as Element).closest('button')) return;
    const node = nodeOf(nodes, at);
    if (choosing && !event.defaultPrevented) {
      const press = pressOf(event);
      const command = press && outlineChoiceAction(app ? app.bindings() : OUTLINE_CHOICE_BINDINGS, press, mac, severalSaid.space);
      if (command && act(command)) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (event.altKey && /^Arrow/.test(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      const going = carried(at);
      if (going.length > 1) return void moveSeveral(going, altMoveSeveral(nodes, going, event.key), at);
      // Pictures stand side by side: Alt and ← or → carries one past the next, as ↑ and ↓ do a line.
      const key = node && tileOf(node) ? ({ ArrowLeft: 'ArrowUp', ArrowRight: 'ArrowDown' }[event.key] ?? event.key) : event.key;
      return void move(at, altMove(nodes, at, key));
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // A plain arrow, Home or End ends a choice of several (decision 0216); with Shift, or where Space chooses, it stays.
    const keep = event.shiftKey || severalSaid.space;
    // Nowhere to go up or down: the choice ends all the same, on the line with the keyboard.
    const stays = () => {
      if (choosing && !keep && /^(Arrow(Up|Down)|Home|End)$/.test(event.key)) setChoice(followed(base, at));
    };
    const arrive = (to: string) => {
      if (choosing) setChoice(followed(base, to, keep));
      go(to);
    };
    if (!down && lit === null && /^(Arrow(Up|Down)|Home)$/.test(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return setCursor(at);
    }
    if (event.key === 'Enter' && node) {
      if (down) setCursor(at);
      event.preventDefault();
      if (node.placeholder) return node.placeholder === 'refused' ? askAgain(node) : undefined;
      if (bare(node)) return turnBare(node.id, shutBare.has(node.id));
      const fold = sections === 'group' && node.line === 'section' ? lines.find((one) => (one as { node: OutlineNode }).node.id === node.id) : undefined;
      if (fold?.branch) return toggle(node.id, !fold.open);
      return openThing(node);
    }
    // i opens the line's icon, where it may be changed.
    if (event.key === 'i' && node && onIcon && icon?.(node) && iconChanges?.(node) !== false) {
      const button = box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(node.id)}"] > .mg-outline-icon`);
      if (button) {
        event.preventDefault();
        return onIcon(node, button);
      }
    }
    // x ticks the first toggle column, m turns the first mark column.
    const column = event.key === 'x' ? columns.find((one) => one.kind === 'toggle') : event.key === 'm' ? columns.find((one) => one.kind === 'mark') : undefined;
    if (column && node) {
      event.preventDefault();
      return void setColumn(node, column);
    }
    if (node && bare(node) && (event.key === 'ArrowRight' || event.key === 'ArrowLeft') && shutBare.has(node.id) === (event.key === 'ArrowRight')) {
      event.preventDefault();
      event.stopPropagation();
      return turnBare(node.id, event.key === 'ArrowRight');
    }
    if (tiles && !(sideKeys === 'branches' && /^Arrow(Left|Right)$/.test(event.key))) {
      const across = getComputedStyle(box.current!).gridTemplateColumns.split(' ').length;
      const to = tileStep(lines, (one) => tileOf(one) !== null, at, event.key, across);
      if (to !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        return to === null ? stays() : arrive(to);
      }
    }
    const step = outlineKey(lines, at, event.key, sideKeys);
    if (!step) return stays();
    event.preventDefault();
    event.stopPropagation();
    if ('focus' in step) arrive(step.focus);
    else if ('toggle' in step) toggle(step.toggle, step.to);
  };

  // The sentence that stood as a line was taken up goes as it is let go; one that came since is still to be read.
  const carriedOver = useRef(said);
  const putAway = () => {
    setSaid((now) => (now === carriedOver.current ? null : now));
    point('said', false);
  };
  // A drag: once the pointer has gone a few pixels, a ghost follows it and a line shows where it would land.
  const pressed = useRef<{ id: string; x: number; y: number } | null>(null);
  const onPointerDown = (event: PointerEvent, id: string) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button') || nodeOf(nodes, id)?.placeholder) return;
    setDown(id);
    pressed.current = { id, x: event.clientX, y: event.clientY };
  };
  // Where what is carried would land with the pointer at `x`, `y`: on the line there by that line's own place, however the
  // list is scrolled and however tall its lines are; over or under what is in sight, on the nearest line in sight.
  const landing = (x: number, y: number, id: string, ids: readonly string[]) => {
    const list = box.current!;
    const seen = keptInSight(y, sightOf(list));
    const rows = list.querySelectorAll('.mg-outline-line');
    const tile = tiles ? [...list.querySelectorAll<HTMLElement>('.mg-outline-tile')].find((one) => {
      const b = one.getBoundingClientRect();
      return x >= b.left && x < b.right && seen >= b.top && seen < b.bottom;
    }) : undefined;
    const over = tile ? null : overLine(rows.length, (at) => rows[at]!.getBoundingClientRect(), seen);
    const onLine = tile ? tileDrop(tile.dataset.line!, tile.getBoundingClientRect(), x) : dropOn(lines, over!.index, over!.fraction);
    return onLine && (ids.length > 1 ? dropPlaceSeveral(nodes, ids, onLine) : dropPlace(nodes, id, onLine)) ? onLine : null;
  };
  // Where the pointer was last, for a list scrolled under a pointer that stays still.
  const pointer = useRef({ x: 0, y: 0 });
  const follow = useRef(() => {});
  follow.current = () => {
    if (drag) setDrag({ ...drag, drop: landing(pointer.current.x, pointer.current.y, drag.id, drag.ids) });
  };
  const carrying = drag !== null;
  useLayoutEffect(() => {
    if (!carrying) return;
    const scrolled = () => follow.current();
    window.addEventListener('scroll', scrolled, true);
    return () => window.removeEventListener('scroll', scrolled, true);
  }, [carrying]);
  const onPointerMove = (event: PointerEvent) => {
    const from = pressed.current;
    if (!from) return;
    // Let go where the tree did not hear it: nothing is held, and nothing is carried.
    if ((event.buttons & 1) === 0) {
      pressed.current = null;
      if (drag) (setDrag(null), putAway());
      return;
    }
    if (!drag && Math.hypot(event.clientX - from.x, event.clientY - from.y) < DRAG_FROM) return;
    if (!drag) carriedOver.current = said;
    pointer.current = { x: event.clientX, y: event.clientY };
    const ids = drag?.ids ?? carried(from.id);
    const drop = landing(event.clientX, event.clientY, from.id, ids);
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    setDrag({ id: from.id, ids, drop, x: event.clientX, y: event.clientY });
  };
  // Pointer capture sends the drop's click to the tree, even where the move has already been refused.
  const dropped = useRef(false);
  const onPointerUp = (event: PointerEvent) => {
    const was = drag;
    dropped.current = !!was;
    pressed.current = null;
    setDrag(null);
    if (!was) return;
    putAway();
    // Worked out once more: the list may have scrolled since the pointer last moved.
    const drop = landing(event.clientX, event.clientY, was.id, was.ids);
    if (drop) void (was.ids.length > 1 ? moveSeveral(was.ids, dropPlaceSeveral(nodes, was.ids, drop), was.id) : move(was.id, dropPlace(nodes, was.id, drop)));
  };
  const twist = (branch: boolean, isOpen: boolean) => (!branch ? '' : fold === 'box' ? foldBox(isOpen) : fold === 'plus' ? (isOpen ? '−' : '+') : fold === 'triangle' ? (isOpen ? '▾' : '▸') : '');
  const turnAll = (to: boolean) => {
    setOpen(() => new Set(to ? branches(nodes) : []));
    setShutBare(new Set(to ? [] : nodes.filter(bare).map((one) => one.id)));
  };
  const runTool = (tool: OutlineTool) => (tool.run === 'expand' ? turnAll(true) : tool.run === 'collapse' ? turnAll(false) : tool.run());
  const searchKeys = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' && lines[0]) {
      event.preventDefault();
      go(lines[0].node.id);
    } else if (filter.trim() && head?.search?.offer && (event.key === 'Enter' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'))) {
      event.preventDefault();
      event.stopPropagation();
      head.search.offer(filter.trim());
    } else if (event.key === 'Escape' && filter) {
      event.preventDefault();
      event.stopPropagation();
      setFilter('');
    }
  };

  // What a search found in a line's name is marked, so a person sees why each line stands while the others are away.
  const named = (node: OutlineNode): ComponentChildren =>
    filter.trim() ? foundIn(node.name, filter).map((piece, at) => (piece.found ? <mark key={at} class="mg-outline-found">{piece.text}</mark> : piece.text)) : node.name;
  const headTools = (head?.tools ?? []).map((tool) => (
    <button key={tool.id} type="button" class="mg-outline-head-tool" aria-label={tool.label} data-tool={tool.id} onClick={() => runTool(tool)} {...tooltip(tool.label, tool.keys)}>
      {tool.icon ?? <Glyph name={tool.glyph ?? (tool.run === 'expand' ? 'expand' : tool.run === 'collapse' ? 'collapse' : 'dot')} />}
    </button>
  ));
  const searchBox = head?.search && (
    <label class="mg-outline-search">
      <input spellcheck={false} type="search" value={filter} placeholder={head.search.placeholder ?? `Search ${label}`} aria-label={head.search.placeholder ?? `Search ${label}`} onInput={(event) => setFilter((event.currentTarget as HTMLInputElement).value)} onKeyDown={searchKeys} />
      {head.search.keys && <kbd class="mg-outline-search-keys">{head.search.keys}</kbd>}
    </label>
  );
  const menuOf = (node: OutlineNode) => (node.placeholder || node.line === 'action' || node.line === 'section' ? undefined : typeof lineMenu === 'function' ? (lineMenu(node) ?? undefined) : lineMenu);
  const section = (title: string, ids: readonly string[], others: readonly OutlineNode[] = []) =>
    ids.length + others.length > 0 && (
      <div class="mg-outline-section" role="group" aria-label={title}>
        <p class="mg-outline-heading">{title}</p>
        {[...ids.map((id) => nodeOf(nodes, id)!), ...others].map((node) => {
          const inTree = !others.includes(node);
          const menu = menuOf(node);
          return (
            <div key={node.id} class="mg-outline-quick-line" data-more-row data-menu={menu} data-menu-context={menu ? node.id : undefined} data-quick={node.id}>
              <button type="button" class="mg-outline-quick" onClick={() => (inTree ? (reveal(node.id), openThing(node)) : onOpen?.(node))}>
                {node.kind && <span class={`mg-kind mg-kind-${node.kind}`} aria-hidden="true" />}
                {node.name}
              </button>
              {menu && (
                <span class="mg-outline-more" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
                  <IconButton look="more" skip label={`More for ${node.name}`} icon="more" menu={menu} menuContext={node.id} />
                </span>
              )}
            </div>
          );
        })}
      </div>
    );

  return (
    <div class="mg-outline" data-fold={fold} data-label={label} data-guides={guides || undefined} data-tags={tags === 'words' ? 'words' : undefined} data-cursor={cursorMark === 'always' ? undefined : cursorMark} data-current={currentFill ? 'filled' : undefined} data-indent={indent === 'none' ? 'none' : undefined} data-tag-ink={tagInk === 'accent' ? 'accent' : undefined} data-sections={sections === 'group' ? 'group' : undefined} data-two={two === 'plain' ? 'plain' : undefined} data-several={choosing || undefined} style={lineHeight ? { '--mg-outline-height': `${lineHeight}px` } : undefined} onKeyDown={(event) => event.key === 'Escape' && drag && (event.preventDefault(), (pressed.current = null), setDrag(null))}>
      {head && (
        <div class="mg-outline-head">
          {head.title !== undefined || !head.search ? (
            <>
              <div class="mg-outline-head-row">
                <span class="mg-outline-head-title">{head.title}</span>
                {headTools}
              </div>
              {searchBox}
            </>
          ) : (
            <div class="mg-outline-head-row is-search">
              {searchBox}
              {headTools}
            </div>
          )}
          {head.search?.offer && filter.trim() && (
            <button type="button" class="mg-outline-everywhere" onClick={() => head.search!.offer!(filter.trim())}>
              <span class="mg-outline-everywhere-mark" aria-hidden="true">
                <Glyph name="search" />
              </span>
              <span class="mg-outline-everywhere-says">
                Search everything for <span class="mg-outline-everywhere-words">{everywhereWords(filter)}</span>
              </span>
              {head.search.offerKeys && <kbd class="mg-outline-everywhere-keys">{head.search.offerKeys}</kbd>}
            </button>
          )}
          {head.search && filter.trim() && lines.length === 0 && shows.shows === 'lines' && (
            <p class="mg-outline-none" role="status">
              {nothingSaid(filter)}
            </p>
          )}
        </div>
      )}
      {!head && show.tools !== false && (
        <div class="mg-outline-tools">
          <span class="mg-outline-title">{label}</span>
          <button type="button" class="mg-outline-tool" onClick={() => turnAll(true)}>
            Expand all
          </button>
          <button type="button" class="mg-outline-tool" onClick={() => turnAll(false)}>
            Collapse all
          </button>
        </div>
      )}
      {show.pinned !== false && section('Pinned', pinned.filter((id) => nodeOf(nodes, id)), pinnedOthers)}
      {show.recents !== false && section('Recents', recent)}
      {show.refusal !== false && said && <OutlineSaid said={said} carrying={drag !== null} tree={box} byKeys={byKeys} onPress={clearRefusal} onPointed={(on) => point('said', on)} />}
      <ul
        class="mg-outline-tree"
        data-tiles={tiles || undefined}
        role="tree"
        aria-label={label}
        aria-multiselectable={choosing || undefined}
        ref={box}
        onPointerEnter={() => point('tree', true)}
        onPointerLeave={() => point('tree', false)}
        onPointerDownCapture={() => (dropped.current = byKeys.current = false)}
        // A click and not the press down: the lines move up only once the press has found its line.
        onClickCapture={(event) => {
          if (!dropped.current || !event.detail) clearRefusal();
          dropped.current = false;
        }}
        // A modifier alone is half of a press or a chord: cleared by it, the lines would move before the press landed.
        onKeyDownCapture={(event) => /^(Shift|Control|Alt|Meta)$/.test(event.key) || ((byKeys.current = true), clearRefusal())}
        onKeyDown={onKeyDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onFocusOut={event => {
          if (drag || event.currentTarget.contains(event.relatedTarget as Node | null)) return;
          pressed.current = null;
          setDown(null);
        }}
        onPointerOver={sayWhole}
        onFocusIn={(event) => {
          sayWhole(event);
          keys.current?.activate((command) => (box.current?.contains(document.activeElement) ? acting.current(command) : false));
          // The cursor follows the keyboard wherever it lands on a line, and the app is told.
          const target = event.target as HTMLElement;
          const id = target.closest<HTMLElement>('.mg-outline-line')?.dataset.line;
          if (id && target.closest('button')) return setCursor(id);
          // Given the keyboard as a panel is opened by the pointer, it is there unseen until a key is pressed.
          if (id && id !== asked && pressed.current?.id !== id && (lit !== null || target.matches(':focus-visible'))) setCursor(id);
        }}
      >
        {lines.map((line, index) => {
          const { node } = line as { node: OutlineNode } & typeof line;
          const target = drag?.drop?.line === node.id ? drag.drop.where : undefined;
          const states = statesOf(node);
          const drawn = icon?.(node);
          const guide = drawnGuides?.[index];
          // A chosen line among several opens the app's menu for them all, where it names one.
          const onChoice = asSeveral && chosen.has(node.id) && severalSaid.menu && !node.placeholder;
          const menu = onChoice ? severalSaid.menu : menuOf(node);
          const menuContext = menu ? (onChoice ? contextOfChoice(shown) : node.id) : undefined;
          const picture = tileOf(node);
          if (picture !== null) {
            return (
              <OutlineTile
                key={node.id}
                node={node}
                picture={picture}
                level={line.depth + 1}
                lit={node.id === lit}
                carried={drag?.ids.includes(node.id) ?? false}
                end={endOf?.(node)}
                onLost={(one) => setLost((was) => new Set([...was, one]))}
                aria-current={node.id === current ? 'true' : undefined}
                tabIndex={node.id === at ? 0 : -1}
                data-drop={target}
                data-menu={menu}
                data-menu-context={menuContext}
                onPointerDown={(event) => onPointerDown(event, node.id)}
                onClick={() => {
                  if (drag) return;
                  setCursor(node.id);
                  openThing(node);
                }}
              />
            );
          }
          const name = (
            <span class="mg-outline-name">
              {named(node)}
              {node.note && <span class="mg-outline-note">, {node.note}</span>}
            </span>
          );
          const labelled = node.said ? (
            <span class="mg-outline-two">
              {name}
              <span class="mg-outline-quiet">{node.said}</span>
            </span>
          ) : name;
          // What folds, and whether it is open: a branch, or a group with only its words to put away.
          const isBare = bare(node);
          const folds = line.branch || isBare;
          const isOpen = isBare ? !shutBare.has(node.id) : line.open;
          const under = underOf && underShown({ node, branch: folds, open: isOpen }) ? underOf(node) : null;
          const underId = under ? `${uid}-under-${index}` : undefined;
          return (
            <Fragment key={node.id}>
            <li
              role="treeitem"
              class={`mg-outline-line${drag?.ids.includes(node.id) ? ' mg-outline-dragged' : ''}${states.map((one) => ` is-${one}`).join('')}${node.placeholder ? ` mg-outline-placeholder is-${node.placeholder}` : ''}${node.line && node.line !== 'thing' ? ` mg-outline-line-${node.line}` : ''}${node.strong ? ' is-strong' : ''}${node.small ? ' is-small' : ''}${node.said ? ' is-two' : ''}`}
              aria-busy={node.placeholder === 'loading' || undefined}
              data-line={node.id}
              data-kind={node.line && node.line !== 'thing' ? node.line : undefined}
              data-state={states.length ? states.join(' ') : undefined}
              data-holds-current={dotted.has(node.id) || undefined}
              aria-current={node.id === current ? 'true' : undefined}
              data-drop={target}
              data-menu={menu}
              data-menu-context={menuContext}
              data-chosen={(asSeveral && chosen.has(node.id)) || undefined}
              aria-level={line.depth + 1}
              aria-expanded={folds ? isOpen : undefined}
              aria-selected={choosing ? chosen.has(node.id) : node.id === lit}
              aria-describedby={underId}
              tabIndex={node.id === at ? 0 : -1}
              style={{ '--mg-outline-depth': String(depthOf(line.depth)), '--mg-outline-cols': String(columns.length), '--mg-outline-cols-room': `${colsRoom}px` }}
              onPointerDown={(event) => onPointerDown(event, node.id)}
              onClick={(event) => {
                if (drag) return;
                // Ctrl or Cmd adds or takes one away, Shift the lines between (decision 0203): neither opens the line.
                if (choosing && !node.placeholder && (event.shiftKey || event.ctrlKey || event.metaKey)) {
                  setChoice(chooseClick(base, lines, node.id, event.shiftKey ? (event.ctrlKey || event.metaKey ? 'add-range' : 'range') : 'toggle'));
                  return setCursor(node.id);
                }
                if (choosing) setChoice(chooseClick(base, lines, node.id, 'only'));
                setCursor(node.id);
                if (node.placeholder) return node.placeholder === 'refused' ? askAgain(node) : undefined;
                if (isBare) return turnBare(node.id, !isOpen);
                // A group's head (`sections="group"`) is its fold, pressed anywhere but on what the app put at its end.
                if (line.branch && ((event.target as HTMLElement).closest('.mg-outline-twist') || branchClick === 'toggle' || (sections === 'group' && node.line === 'section'))) return toggle(node.id, !line.open);
                openThing(node);
              }}
            >
              {guide && (
                <span class="mg-outline-guides" aria-hidden="true">
                  {guide.guides.map((one, step) => one === 'through' && <span key={step} class="mg-outline-guide" style={{ '--mg-outline-at': String(depthOf(step)) }} />)}
                  {guide.joint && <span class={`mg-outline-joint is-${guide.joint}`} style={{ '--mg-outline-at': String(depthOf(line.depth - 1)) }} />}
                </span>
              )}
              <span class={`mg-outline-twist${folds ? '' : ' mg-outline-leaf'}${isOpen ? ' mg-outline-open' : ''}`} aria-hidden="true">
                {twist(folds, isOpen)}
              </span>
              {drawn && onIcon && iconChanges?.(node) !== false ? (
                // A button of its own (gap 124): pressed, the app opens the picker under it; the line is neither opened nor carried.
                <button
                  type="button"
                  tabIndex={-1}
                  class="mg-outline-icon is-button"
                  aria-label={`Change the icon of ${node.name}`}
                  aria-haspopup="dialog"
                  aria-expanded={iconOpen === node.id}
                  {...tooltip(`Change the icon of ${node.name}`, 'I')}
                  onClick={(event) => (event.stopPropagation(), onIcon(node, event.currentTarget))}
                >
                  {drawn}
                </button>
              ) : drawn ? (
                <span class="mg-outline-icon" aria-hidden="true">
                  {drawn}
                </span>
              ) : (
                node.kind && <span class={`mg-kind mg-kind-${node.kind}`} aria-hidden="true" />
              )}
              {node.mark !== undefined && (
                <span class="mg-outline-mark" aria-hidden={marks === 'drawn' || undefined}>
                  {node.mark}
                </span>
              )}
              {node.tag ? (
                <span class="mg-outline-tagged">
                  <span class="mg-outline-label">{labelled}</span>
                  <span class="mg-outline-tag-room" key={node.tag} ref={watchTag}>
                    <span class="mg-outline-tag">{node.tag}</span>
                  </span>
                </span>
              ) : labelled}
              {node.line === 'action' && node.keys && <kbd class="mg-outline-keys">{node.keys}</kbd>}
              {dotted.has(node.id) && <span class="mg-outline-dot" role="img" aria-label={(typeof insideSaid === 'function' ? insideSaid(node) : insideSaid) || 'The current one is inside'} />}
              {node.count !== undefined && <span class="mg-outline-count">{node.count}</span>}
              {node.dot && <span class="mg-outline-end-dot" data-dot={node.dot} aria-hidden="true" />}
              {endOf && (
                // A press on what the app put there is its own: the line is neither opened nor carried by it.
                <span class="mg-outline-end" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
                  {endOf(node)}
                </span>
              )}
              {menu && (
                // A press on the ⋯ opens the line's menu under it, never the line, and the keyboard comes back to it.
                <span class="mg-outline-more" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
                  <IconButton look="more" skip label={onChoice ? `More for the ${carriedSaid(shown.length, severalSaid.called)} chosen` : `More for ${node.name}`} icon="more" menu={menu} menuContext={menuContext} />
                </span>
              )}
              <span class="mg-outline-buttons">
                {onPinned && node.line !== 'action' && (
                  <button type="button" tabIndex={-1} aria-label={`${pinned.includes(node.id) ? 'Unpin' : 'Pin'} ${node.name}`} onClick={(event) => (event.stopPropagation(), onPinned(pinned.includes(node.id) ? pinned.filter((one) => one !== node.id) : [...pinned, node.id]))}>
                    {pinned.includes(node.id) ? '★' : '☆'}
                  </button>
                )}
                {buttons.map((one) => (
                  <button key={one.id} type="button" tabIndex={-1} aria-label={`${one.label}: ${node.name}`} onClick={(event) => (event.stopPropagation(), one.run(node))}>
                    {one.mark}
                  </button>
                ))}
              </span>
              {columns.map((column) => {
                const value = node.values?.[column.id];
                if (column.kind === 'words') {
                  return (
                    <span key={column.id} class="mg-outline-words" style={{ width: `${column.width ?? 72}px` }} aria-label={value ? `${column.name}: ${value}` : undefined}>
                      {typeof value === 'string' ? value : ''}
                    </span>
                  );
                }
                return (
                  <button
                    key={column.id}
                    type="button"
                    tabIndex={-1}
                    class={`mg-outline-cell mg-outline-${column.kind}`}
                    data-on={column.kind === 'toggle' ? (value ? 'true' : 'false') : undefined}
                    aria-label={`${column.name}: ${column.kind === 'toggle' ? (value ? 'on' : 'off') : value || 'none'}`}
                    onClick={(event) => (event.stopPropagation(), void setColumn(node, column))}
                  >
                    {column.kind === 'mark' ? value || '' : ''}
                  </button>
                );
              })}
            </li>
            {under && (
              <li id={underId} role="none" class="mg-outline-under">
                {under}
              </li>
            )}
            </Fragment>
          );
        })}
      </ul>
      <ListStanding label={label} shows={shows} tall="calc(var(--mg-outline-height, 28px) * var(--mg-tall))" again={source.again && (() => source.again!())} />
      {shows.shows === 'empty' && empty && <p class="mg-list-empty">{empty}</p>}
      {drag && (
        <div class="mg-outline-ghost" style={{ transform: `translate(${drag.x + 12}px, ${drag.y + 8}px)` }} aria-hidden="true">
          {drag.ids.length > 1 ? carriedSaid(drag.ids.length, severalSaid.called) : nodeOf(nodes, drag.id)?.name}
        </div>
      )}
    </div>
  );
}
