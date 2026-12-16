// A block editor's menus at the caret, as Mythwright's page editor draws them (road step 9), for whatever editor the
// app writes with: the app says where the caret or the chosen words are, and is told what was picked.
//
// `BlockMenu` is the `/` menu: the blocks the words typed after `/` find (`blocksMatching`), under the line or over it
// (`atCaret`), a line lit by the keys or the pointer as it moves, ↑ ↓ Home End to choose, Enter or Tab to take, Esc to
// put it away. While it is open its keys are heard before the editor's, so the editor keeps the caret and needs no rule
// of its own for them.
//
// `FormatBar`, the bar over chosen words, is `formatbar.tsx`.
//
//   <BlockMenu typed={asked} caret={caretBox} onPick={(block) => turnInto(block.id)} onPutAway={() => setAsked(null)} />

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { BlockOffer, Boxed } from '../core/writing.ts';
import { atCaret, BLOCK_OFFERS, blocksMatching } from '../core/writing.ts';
import { OnBody } from './onbody.tsx';

export const room = () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight });

/** Hears keys on the window before anything else while `on`, as long as the part is drawn. */
export function useKeysFirst(on: boolean, heard: (event: KeyboardEvent) => boolean) {
  const latest = useRef(heard);
  latest.current = heard;
  useLayoutEffect(() => {
    if (!on) return;
    const listen = (event: KeyboardEvent) => {
      if (!latest.current(event)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', listen, true);
    return () => window.removeEventListener('keydown', listen, true);
  }, [on]);
}

export interface BlockMenuProps {
  /** The words after the `/` (`slashAsked`), or null while the menu is not asked for. */
  typed: string | null;
  /** The caret's box on the screen, the menu standing under or over its line. */
  caret: Boxed | null;
  /** The blocks offered; Mythwright's where none are given. */
  offers?: readonly BlockOffer[];
  onPick: (block: BlockOffer) => void;
  /** Esc: the app leaves the `/…` as written and asks for the menu no more until the line changes. */
  onPutAway: () => void;
  label?: string;
}

/**
 * The menu of blocks at the caret of an editor, opened by `/` and narrowed as it is typed.
 * @helper
 */
export function BlockMenu({ typed, caret, offers = BLOCK_OFFERS, onPick, onPutAway, label = 'Blocks' }: BlockMenuProps) {
  const shown = typed === null || !caret ? [] : blocksMatching(typed, offers);
  const open = shown.length > 0;
  const [chosen, setChosen] = useState(0);
  const at = Math.min(chosen, Math.max(0, shown.length - 1));
  const box = useRef<HTMLDivElement>(null);
  // Back to the first as the words change.
  useLayoutEffect(() => setChosen(0), [typed]);
  useLayoutEffect(() => {
    const menu = box.current;
    if (!menu || !caret) return;
    menu.style.maxHeight = '';
    const held = parseFloat(getComputedStyle(menu).maxHeight) || Infinity;
    const put = atCaret(caret, { width: menu.offsetWidth, height: Math.min(menu.scrollHeight + menu.offsetHeight - menu.clientHeight, held) }, room());
    menu.style.left = `${put.left}px`;
    menu.style.top = `${put.top}px`;
    if (put.most !== null) menu.style.maxHeight = `${put.most}px`;
  });
  // The line chosen always shown whole, the menu scrolling only as far as that takes.
  useLayoutEffect(() => {
    const menu = box.current;
    const item = menu?.children[at] as HTMLElement | undefined;
    if (!menu || !item) return;
    if (item.offsetTop < menu.scrollTop) menu.scrollTop = item.offsetTop - 4;
    else if (item.offsetTop + item.offsetHeight > menu.scrollTop + menu.clientHeight) menu.scrollTop = item.offsetTop + item.offsetHeight + 4 - menu.clientHeight;
  }, [at, open]);
  useKeysFirst(open, (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') return (setChosen((at + (event.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length), true);
    if (event.key === 'Home' || event.key === 'End') return (setChosen(event.key === 'Home' ? 0 : shown.length - 1), true);
    if (event.key === 'Enter' || event.key === 'Tab') return (onPick(shown[at]!), true);
    if (event.key === 'Escape') return (onPutAway(), true);
    return false;
  });
  if (!open) return null;
  return (
    <OnBody>
      <div ref={box} class="mg-block-menu" role="listbox" aria-label={label} id="mg-block-menu">
        {shown.map((block, index) => (
          <div
            key={block.id}
            role="option"
            class="mg-block-offer"
            data-block={block.id}
            aria-selected={index === at}
            onMouseMove={() => index !== at && setChosen(index)}
            // Before the editor loses the caret to the press.
            onMouseDown={(event) => {
              event.preventDefault();
              onPick(block);
            }}
          >
            <strong>{block.label}</strong>
            <span>{block.hint}</span>
          </div>
        ))}
      </div>
    </OnBody>
  );
}
