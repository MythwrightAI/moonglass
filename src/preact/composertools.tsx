// The composer's formatting toolbar (gap 16): a row of tools over the words, each named by its tip with its keys, on
// one line at any width: where there is no room for them all, the least used go under "…", which offers them in the
// bar's order by the keys as by a press. The rules (what each does, which stay) are `src/core/format.ts`.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FormatTool } from '../core/format.ts';
import { FORMAT_DROPS, FORMAT_SAID, foldTools } from '../core/format.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glyph } from './glyphs.tsx';
import { mac } from './palette.tsx';
import { presenceProps, usePresence } from './presence.tsx';

/** What each tool is drawn as: a letter or a sign of the kit's. */
const DRAWN: Record<FormatTool, { letter?: string; glyph?: string; style?: string }> = {
  bold: { letter: 'B', style: 'font-weight: 700' },
  italic: { letter: 'I', style: 'font-style: italic; font-family: serif' },
  underline: { letter: 'U', style: 'text-decoration: underline' },
  strike: { letter: 'S', style: 'text-decoration: line-through' },
  code: { letter: '</>', style: 'font-family: var(--mg-mono); font-size: 0.8em' },
  link: { glyph: 'link' },
  bullets: { glyph: 'list' },
  numbers: { letter: '1.', style: 'font-size: 0.85em' },
  quote: { letter: '“', style: 'font-size: 1.3em' },
  codeblock: { letter: '{ }', style: 'font-family: var(--mg-mono); font-size: 0.8em' },
  text: { letter: '¶' },
  h1: { letter: 'H1', style: 'font-size: 0.8em; font-weight: 700' },
  h2: { letter: 'H2', style: 'font-size: 0.8em; font-weight: 700' },
  h3: { letter: 'H3', style: 'font-size: 0.8em; font-weight: 700' },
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

export function ComposerTools({ tools, use, disabled }: { tools: readonly FormatTool[]; use: (tool: FormatTool) => void; disabled?: boolean }) {
  const row = useRef<HTMLDivElement>(null);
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
  const { kept, dropped } = foldTools(tools, FORMAT_DROPS, room, width, width);
  useLayoutEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const away = (event: PointerEvent) => !row.current?.contains(event.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  const onMenuKey = (event: KeyboardEvent) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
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
        {drawn.glyph ? <Glyph name={drawn.glyph} /> : <span style={drawn.style}>{drawn.letter}</span>}
      </button>
    );
  };
  return (
    <div ref={row} class="mg-composer-tools" role="toolbar" aria-label="Formatting">
      {kept.map(button)}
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
