// The composer's formatting toolbar (gap 16): a row of tools over the words, each named by its tip with its keys, on
// one line at any width: where there is no room for them all, the least used go under "…", which offers them in the
// bar's order by the keys as by a press. The rules (what each does, which stay) are `src/core/format.ts`.
//
// As Mythwright's row over a page being written (moonglass-90, gap 249): the tools in runs (`groups`) with a rule
// between, 1 px in the line's colour and 6 px either side; the kind of line the app offers (`kinds`) as ¶ and a small
// ▾ at the end of the first run, opening a menu with the one the caret is in (`kind`) checked; a to-do list drawn as a
// ticked box.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FormatTool } from '../core/format.ts';
import { FORMAT_DROPS, FORMAT_SAID, foldTools } from '../core/format.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glyph } from './glyphs.tsx';
import { BarMenu } from './composerbar.tsx';
import { focusOpened, pressedAgain, usePutAway } from './opener.ts';
import { mac } from './palette.tsx';
import { presenceProps, usePresence } from './presence.tsx';

/** A kind of line the app offers in the ¶ menu: its value, its name and its keys as said. */
export interface LineKindOffer {
  value: string;
  label: string;
  keys?: string;
}

/** A to-do list's mark: a box ticked, beside two lines. */
const TODO = (
  <svg class="mg-icon mg-composer-todo" viewBox="0 0 16 16" aria-hidden="true">
    <rect x="1.8" y="2.3" width="4" height="4" rx="0.5" />
    <path d="m2.6 11.1 1 1 1.7-2M8 4.3h5.5M8 11.3h5.5" />
  </svg>
);

/** What each tool is drawn as: a letter or a sign of the kit's. */
const DRAWN: Record<FormatTool, { letter?: string; glyph?: string; style?: string }> = {
  bold: { letter: 'B', style: 'font-weight: 700' },
  italic: { letter: 'I', style: 'font-style: italic; font-family: serif' },
  underline: { letter: 'U', style: 'text-decoration: underline' },
  strike: { letter: 'S', style: 'text-decoration: line-through' },
  code: { letter: '</>', style: 'font-family: var(--mg-mono); font-size: max(var(--mg-least, 12px), 0.8em)' },
  link: { glyph: 'link' },
  bullets: { glyph: 'list' },
  numbers: { letter: '1.', style: 'font-size: max(var(--mg-least, 12px), 0.85em)' },
  todo: {},
  quote: { letter: '“', style: 'font-size: 1.3em' },
  codeblock: { letter: '{ }', style: 'font-family: var(--mg-mono); font-size: max(var(--mg-least, 12px), 0.8em)' },
  text: { letter: '¶' },
  h1: { letter: 'H1', style: 'font-size: max(var(--mg-least, 12px), 0.8em); font-weight: 700' },
  h2: { letter: 'H2', style: 'font-size: max(var(--mg-least, 12px), 0.8em); font-weight: 700' },
  h3: { letter: 'H3', style: 'font-size: max(var(--mg-least, 12px), 0.8em); font-weight: 700' },
};

/** A tool's keys as a person reads them on this machine. */
export const formatKeysSaid = (keys: string | undefined) => (keys ? keys.replace('mod', mac ? '⌘' : 'Ctrl').split('+').map((one) => (one.length === 1 ? one.toUpperCase() : one[0]!.toUpperCase() + one.slice(1))).join('+') : null);

/** The tool a press asks for in the field, where it is one of `tools`: Ctrl or ⌘ with B, I, U, E, or Shift+X. */
export function toolOfPress(event: KeyboardEvent, tools: readonly FormatTool[]): FormatTool | null {
  if (!(mac ? event.metaKey : event.ctrlKey) || event.altKey) return null;
  const key = event.key.toLowerCase();
  const tool: FormatTool | null = event.shiftKey ? (key === 'x' ? 'strike' : null) : key === 'b' ? 'bold' : key === 'i' ? 'italic' : key === 'u' ? 'underline' : key === 'e' ? 'code' : null;
  return tool && tools.includes(tool) ? tool : null;
}

export interface ComposerToolsProps {
  /** The tools, in the bar's order (all of `groups` where runs are given). */
  tools?: readonly FormatTool[];
  /** The tools in runs, a rule between each run and the next. */
  groups?: readonly (readonly FormatTool[])[];
  use: (tool: FormatTool) => void;
  disabled?: boolean;
  /** The kinds of line offered under ¶, at the end of the first run. */
  kinds?: readonly LineKindOffer[];
  /** The kind the caret is in, checked in the menu. */
  kind?: string | null;
  onKind?: (value: string) => void;
}

/** A rule's room on the row: 1 px and 6 either side. */
const RULE = 13;
/** ¶ and its ▾. */
const KINDS_WIDTH = 36;

/**
 * The row of formatting buttons over a composer: bold, italic, a link, code, a quote and lists.
 * @helper
 */
export function ComposerTools({ tools: given, groups, use, disabled, kinds, kind = null, onKind }: ComposerToolsProps) {
  const tools = groups ? groups.flat() : (given ?? []);
  const row = useRef<HTMLDivElement>(null);
  const kindsButton = useRef<HTMLButtonElement>(null);
  const [kindsOpen, setKindsOpen] = useState(false);
  const [room, setRoom] = useState(Infinity);
  const [width, setWidth] = useState(26);
  const [open, setOpen] = useState(false);
  const shown = usePresence(open, { kind: 'pop', origin: 'top left' });
  const list = useRef<HTMLUListElement>(null);
  // The row's room and a tool's width, as they are laid out and as the row is resized.
  useLayoutEffect(() => {
    const element = row.current;
    if (!element) return;
    const measure = () => {
      const tool = element.querySelector<HTMLElement>('.mg-composer-tool');
      if (tool) setWidth(tool.getBoundingClientRect().width + 1);
      setRoom(element.clientWidth);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  const runs = groups ?? [tools];
  const extra = (kinds?.length ? KINDS_WIDTH + 1 : 0) + Math.max(0, runs.filter((one) => one.length).length - 1) * RULE;
  const { kept, dropped } = foldTools(tools, FORMAT_DROPS, room - extra, width, width);
  useLayoutEffect(() => {
    if (open) focusOpened(list.current, '[role="menuitem"]');
  }, [open]);
  usePutAway(open, () => list.current, () => setOpen(false), () => row.current);
  const onMenuKey = (event: KeyboardEvent) => {
    if (pressedAgain(event, list.current)) {
      event.preventDefault();
      setOpen(false);
      row.current?.querySelector<HTMLElement>('.mg-composer-more')?.focus();
      return;
    }
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: Math.max(at, 0) - 1, Home: 0, End: all.length - 1 }[event.key];
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      row.current?.querySelector<HTMLElement>('.mg-composer-more')?.focus();
    } else if (to !== undefined) {
      event.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    }
  };
  const button = (tool: FormatTool) => {
    const drawn = DRAWN[tool];
    const said = FORMAT_SAID[tool];
    return (
      <button key={tool} type="button" class="mg-composer-tool" data-tool={tool} aria-label={said.name} disabled={disabled} {...tooltip(said.name, formatKeysSaid(said.keys))} onMouseDown={(event) => event.preventDefault()} onClick={() => use(tool)}>
        {tool === 'todo' ? TODO : drawn.glyph ? <Glyph name={drawn.glyph} /> : <span style={drawn.style}>{drawn.letter}</span>}
      </button>
    );
  };
  return (
    <div ref={row} class="mg-composer-tools" role="toolbar" aria-label="Formatting">
      {runs.map((run, at) => {
        const shown = run.filter((tool) => kept.includes(tool));
        const before = runs.slice(0, at).some((one) => one.some((tool) => kept.includes(tool))) || (at > 0 && !!kinds?.length);
        return [
          before && shown.length > 0 ? <span key={`rule-${at}`} class="mg-composer-tools-rule" aria-hidden="true" /> : null,
          ...shown.map(button),
          at === 0 && kinds?.length ? (
            <button
              key="kinds"
              ref={kindsButton}
              type="button"
              class="mg-composer-tool mg-composer-lines"
              data-tool="lines"
              aria-label="Kind of line"
              aria-haspopup="menu"
              aria-expanded={kindsOpen}
              disabled={disabled}
              {...tooltip(kinds.find((one) => one.value === kind)?.label ?? 'Kind of line')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setKindsOpen(!kindsOpen)}
            >
              ¶<span class="mg-composer-lines-down">▾</span>
            </button>
          ) : null,
        ];
      })}
      {kinds?.length ? (
        <BarMenu
          open={kindsOpen}
          opener={kindsButton}
          label="Kind of line"
          lines={kinds.map((one) => ({ id: one.value, name: one.label, keys: one.keys ?? null, kind: one.value }))}
          checked={kind}
          choose={(value) => (setKindsOpen(false), onKind?.(value))}
          close={() => setKindsOpen(false)}
        />
      ) : null}
      {dropped.length > 0 && (
        <span class="mg-composer-more-wrap">
          <button type="button" class="mg-composer-tool mg-composer-more" aria-label="More formatting" aria-haspopup="menu" aria-expanded={open} disabled={disabled} {...tooltip('More formatting')} onClick={() => setOpen(!open)}>
            <Glyph name="more" />
          </button>
          {shown.rendered && (
            <ul {...presenceProps(shown, 'mg-composer-menu mg-composer-more-menu')} role="menu" aria-label="More formatting" ref={list} onKeyDown={onMenuKey}>
              {dropped.map((tool) => (
                <li
                  key={tool}
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => (setOpen(false), use(tool))}
                  onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), setOpen(false), use(tool))}
                >
                  {FORMAT_SAID[tool].name}
                </li>
              ))}
            </ul>
          )}
        </span>
      )}
    </div>
  );
}
