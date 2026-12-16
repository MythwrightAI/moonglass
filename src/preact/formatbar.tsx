// The bar over chosen words, as Mythwright's page editor draws it (road step 9; its `write/barbuilt.ts` and `inks.css`),
// for whatever editor the app writes with: the app's tools (a mark pressed where all the words wear it), rules between
// groups, over the words' first line or under their last (`overWords`), pressed without taking the caret. A tool with a
// `menu` opens it under the bar (over it where the window has no room under it): Text colour and Background with their
// swatches (`inkMenu`), Turn into (`turnMenu`), what the words are checked; a line pressed is told to the app with the
// tool. `link` opens the box that asks where a link leads, under the tools. Alt+F10 takes the keys into the bar, ← →
// Home End along its tools, Enter or ↓ opening a menu and ↑ ↓ Home End in it, Esc closing a menu, then back to the
// words (`onBack`), and Esc on the words puts the bar away.
//
//   <FormatBar words={chosenBox} tools={[bold, 'rule', { id: 'color', label: 'Text colour', face: <InkFace side="text" ink={ink} />,
//     menu: inkMenu('text', ink) }]} onTool={(id, line) => apply(id, line)} onPutAway={() => setChosen(null)} />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { BarMenu, InkSide, WordInk } from '../core/inks.ts';
import { barMenuAt } from '../core/inks.ts';
import type { Boxed } from '../core/writing.ts';
import { overWords } from '../core/writing.ts';
import { tooltip } from '../core/tooltip.ts';
import { OnBody } from './onbody.tsx';
import { focusOpened, hearOpeners, pressedAgain } from './opener.ts';
import { room, useKeysFirst } from './writing.tsx';

/** A tool of the bar over chosen words: its words or its glyph, pressed where the words wear it, its keys said in its tip. */
export interface BarTool {
  id: string;
  label: string;
  /** What it is drawn as, a square button (a glyph, a letter); its words where there is none ("Comment"). */
  face?: ComponentChildren;
  pressed?: boolean;
  keys?: string;
  /** A menu it opens under the bar, a caret after its face: a line pressed is told as `onTool(id, line)`. */
  menu?: BarMenu;
}

export interface FormatBarProps {
  /** The chosen words' box on the screen (their first line's top, their last's foot), or null while nothing is chosen. */
  words: Boxed | null;
  /** The tools, a `'rule'` between groups. */
  tools: readonly (BarTool | 'rule')[];
  /** A tool pressed, or a line of its menu (`line`, the line's id). */
  onTool: (id: string, line?: string) => void;
  /** Esc on the words: the app takes the bar away (and keeps what is chosen). */
  onPutAway: () => void;
  /** Esc in the bar: the keys go back to the words. */
  onBack?: () => void;
  /** Where a link leads now, to open the box that asks for it under the tools; null or unsaid while it is shut. */
  link?: string | null;
  /** The link box sent: where the link is to lead (empty to take it away). */
  onLink?: (href: string) => void;
  /** The link box left by Esc: the app shuts it (`link` null), the words still chosen. */
  onLinkPutAway?: () => void;
  label?: string;
}

/**
 * A colour of words as the bar and its menus draw it: an "A" in the colour, or on it.
 * @helper
 */
export function InkFace({ side, ink, swatch = false }: { side: InkSide; ink: WordInk | null; swatch?: boolean }) {
  return (
    <span class={swatch ? 'mg-ink-swatch' : 'mg-ink-face'} data-side={side} data-ink={ink ?? undefined} aria-hidden="true">
      A
    </span>
  );
}

/** The bar of formatting over words chosen in an editor: bold, a link, colours, and what kind of block it is. */
export function FormatBar({ words, tools, onTool, onPutAway, onBack, link = null, onLink, onLinkPutAway, label = 'Chosen words' }: FormatBarProps) {
  const bar = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<{ id: string; byKeys: boolean } | null>(null);
  const open = words !== null;
  const menuTool = opened && open ? (tools.find((one) => one !== 'rule' && one.id === opened.id) as BarTool | undefined) : undefined;
  // The bar put away shuts its menu: opened again, it is shut.
  useLayoutEffect(() => {
    if (!open) setOpened(null);
  }, [open]);
  useLayoutEffect(() => {
    const held = bar.current;
    if (!held || !words) return;
    held.style.maxWidth = `${window.innerWidth - 16}px`;
    const put = overWords(words, { width: held.offsetWidth, height: held.offsetHeight || 34 }, room());
    held.style.left = `${put.left}px`;
    held.style.top = `${put.top}px`;
    const menu = held.querySelector<HTMLElement>('.mg-format-menu');
    const opener = menu && held.querySelector<HTMLElement>(`.mg-format-tool[data-tool="${CSS.escape(menu.dataset.menu ?? '')}"]`);
    if (menu && opener) {
      const box = held.getBoundingClientRect();
      const at = barMenuAt(box, opener.getBoundingClientRect(), { width: menu.offsetWidth, height: menu.offsetHeight }, room());
      menu.style.left = `${at.left}px`;
      menu.toggleAttribute('data-above', at.above);
    }
  });
  // A menu opened by the keys takes them, on what the words are or its first line.
  useLayoutEffect(() => {
    if (!opened?.byKeys) return;
    focusOpened(bar.current?.querySelector<HTMLElement>('.mg-format-menu'), 'button');
  }, [opened]);
  // The link box, opened, takes the keys with where the link leads chosen.
  useLayoutEffect(() => {
    if (link === null) return;
    const box = bar.current?.querySelector<HTMLInputElement>('.mg-format-link input');
    box?.focus();
    box?.select();
  }, [link !== null]);
  const shut = (focusOpener: boolean) => {
    const id = opened?.id;
    setOpened(null);
    if (focusOpener && id) bar.current?.querySelector<HTMLElement>(`.mg-format-tool[data-tool="${CSS.escape(id)}"]`)?.focus();
  };
  useEffect(hearOpeners, []);
  useKeysFirst(open, (event) => {
    const held = bar.current;
    const inBar = held?.contains(document.activeElement) ?? false;
    const inMenu = held?.querySelector('.mg-format-menu')?.contains(document.activeElement) ?? false;
    const inLink = held?.querySelector('.mg-format-link')?.contains(document.activeElement) ?? false;
    if (pressedAgain(event, held?.querySelector<HTMLElement>('.mg-format-menu'))) return (shut(true), true);
    if (event.key === 'F10' && event.altKey) return (held?.querySelector<HTMLElement>('.mg-format-tool')?.focus(), true);
    if (event.key === 'Escape') {
      if (menuTool?.menu) shut(inBar);
      else if (inLink) {
        onLinkPutAway?.();
        onBack?.();
      } else if (inBar) onBack?.();
      else onPutAway();
      return true;
    }
    if (inMenu && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      const lines = [...(held?.querySelectorAll<HTMLElement>('.mg-format-menu button') ?? [])];
      const here = lines.indexOf(document.activeElement as HTMLElement);
      const to = event.key === 'Home' ? 0 : event.key === 'End' ? lines.length - 1 : (event.key === 'ArrowDown' ? here + 1 : Math.max(here, 0) + lines.length - 1) % lines.length;
      lines[to]?.focus();
      return true;
    }
    if (inBar && !inMenu && !inLink && event.key === 'ArrowDown') {
      const id = (document.activeElement as HTMLElement).dataset.tool;
      const tool = tools.find((one) => one !== 'rule' && one.id === id) as BarTool | undefined;
      if (!tool?.menu) return false;
      setOpened({ id: tool.id, byKeys: true });
      return true;
    }
    if (inBar && !inMenu && !inLink && (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'Home' || event.key === 'End')) {
      const buttons = [...(held?.querySelectorAll<HTMLElement>('.mg-format-tool') ?? [])];
      const here = buttons.indexOf(document.activeElement as HTMLElement);
      const to = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (here + (event.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length;
      buttons[to]?.focus();
      return true;
    }
    return false;
  });
  if (!open) return null;
  const menu = menuTool?.menu;
  return (
    <OnBody>
      <div ref={bar} class="mg-format-bar" role="toolbar" aria-label={label}>
        {tools.map((tool, index) =>
          tool === 'rule' ? (
            <span key={`rule-${index}`} class="mg-format-rule" aria-hidden="true" />
          ) : (
            <button
              key={tool.id}
              type="button"
              class={`mg-format-tool${tool.face && !tool.menu ? ' mg-format-icon' : ''}`}
              data-tool={tool.id}
              aria-label={tool.label}
              aria-pressed={tool.pressed === undefined || tool.menu ? undefined : tool.pressed}
              aria-haspopup={tool.menu ? 'menu' : undefined}
              aria-expanded={tool.menu ? opened?.id === tool.id : undefined}
              {...tooltip(tool.label, tool.keys)}
              onMouseDown={(event) => event.preventDefault()}
              // A press by the keys (Enter, Space) has no pointer's detail: its menu takes the keys.
              onClick={(event) => (tool.menu ? setOpened(opened?.id === tool.id ? null : { id: tool.id, byKeys: event.detail === 0 }) : onTool(tool.id))}
            >
              {tool.face ?? tool.label}
              {tool.menu && (
                <span class="mg-format-caret" aria-hidden="true">
                  ▾
                </span>
              )}
            </button>
          ),
        )}
        {link !== null && (
          <form
            class="mg-format-link"
            onSubmit={(event) => {
              event.preventDefault();
              onLink?.((event.currentTarget.querySelector('input') as HTMLInputElement).value);
            }}
          >
            <input type="text" aria-label="Link address" placeholder="Paste or type a link" autocomplete="off" spellcheck={false} defaultValue={link} />
            <button type="submit" class="mg-format-link-send">
              Link
            </button>
          </form>
        )}
        {menu && menuTool && (
          <div class="mg-format-menu" role="menu" aria-label={menu.label} data-menu={menuTool.id}>
            {menu.heading && (
              <div class="mg-format-menu-said" aria-hidden="true">
                {menu.heading}
              </div>
            )}
            {menu.lines.map((line) => (
              <button
                key={line.id}
                type="button"
                role="menuitemradio"
                aria-checked={line.checked === true}
                data-line={line.id}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  // Chosen by the keys, they go back to the tool that opened it, once the app has done it (which may
                  // choose the words again, and with them take the keys).
                  onTool(menuTool.id, line.id);
                  shut(event.detail === 0);
                }}
              >
                {line.ink && <InkFace side={line.ink.side} ink={line.ink.colour} swatch />}
                {line.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </OnBody>
  );
}
