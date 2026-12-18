// The composer's bar as Mythwright's channels draw it (gap 100): one line over the words, in its order: attaching, the
// emoji, the marks and the kind of line, the link and the lists, quote and code, "…" with what is off the bar, a rule,
// Widen, a second send ("Ask them to discuss") and Send. As the bar narrows the least used drop under "…" in Mythwright's
// order (`core/composerbar.ts`), measured as laid out: one more drops while the bar's parts take more than it has. The
// app draws nothing of it but what it gives: the tools, whether there is an emoji, Widen and a second send.

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { BarPart } from '../core/composerbar.ts';
import { barFold, barFolds, barGroups, barMore, barSaid } from '../core/composerbar.ts';
import type { EmojiItem } from '../core/emoji.ts';
import type { FormatTool } from '../core/format.ts';
import { FORMAT_SAID, LINE_KINDS } from '../core/format.ts';
import { tooltip } from '../core/tooltip.ts';
import { formatKeysSaid } from './composertools.tsx';
import { EmojiPicker, type EmojiPickerProps } from './emoji.tsx';
import { Popover } from './fields.tsx';
import { OnBody } from './onbody.tsx';
import { focusOpened, pressedAgain } from './opener.ts';

/** A second way to send beside Send, as Mythwright's Ask them to discuss: its words, shorter words for a narrow bar, its tip. */
export interface SecondSend {
  label: string;
  short?: string;
  tip?: string;
}

/** The emoji the bar offers: the app's own, the recent ones it keeps. */
export interface BarEmoji {
  own?: readonly EmojiItem[];
  recent?: readonly string[];
  onRecent?: (recent: string[]) => void;
  /** The picker's look, its Add emoji, the app's form in its place and Remove at its foot (`EmojiPicker`'s, gap 230). */
  look?: EmojiPickerProps['look'];
  onAdd?: () => void;
  adding?: EmojiPickerProps['adding'];
  onRemove?: EmojiPickerProps['onRemove'];
}

/** A small drawing on the bar, on a 16 px square, as Mythwright's composer draws each. */
const Mark = ({ d, size = 16, width = 1.4 }: { d: string; size?: number; width?: number }) => (
  <svg class="mg-composer-mark" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width={width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const SMILE = 'M8 2.4a5.6 5.6 0 1 0 0 11.2a5.6 5.6 0 1 0 0-11.2zM5.6 9.3c1.3 1.5 3.5 1.5 4.8 0M6 6.3v.4M10 6.3v.4';
const OPEN_OUT = 'M7 3.5H3.5v9h9V9M9.5 3.5h3v3M12.5 3.5L8 8';
const CLIP = 'M10.6 4.2 5.5 9.3a1.6 1.6 0 0 0 2.3 2.3l5.4-5.4a3 3 0 0 0-4.3-4.3L3.4 7.4a4.4 4.4 0 0 0 6.2 6.2l4.1-4.1';

/** The clip that attaches, drawn as Mythwright's (14 px). */
export const ClipMark = () => <Mark d={CLIP} size={14} width={1.3} />;

/** Each tool on the bar: a letter, or a drawing. */
const DRAWN: Partial<Record<FormatTool, ComponentChildren>> = {
  bold: <b>B</b>,
  italic: <i>I</i>,
  underline: <u>U</u>,
  strike: <s>S</s>,
  link: <Mark d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.7.7M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.7-.7" />,
  numbers: <Mark d="M7 4h6.5M7 8h6.5M7 12h6.5M2.6 3.2l1-.6v3M2.4 10.4c.3-.5 1.7-.6 1.7.3 0 .7-1.7 1.3-1.7 2.1h1.8" />,
  bullets: <Mark d="M7 4h6.5M7 8h6.5M7 12h6.5M3.3 4h.01M3.3 8h.01M3.3 12h.01" />,
  quote: <Mark d="M3 3v10M6.5 4.5h7M6.5 8h7M6.5 11.5h4.5" />,
  code: <Mark d="m5.2 4.5-3.4 3.5 3.4 3.5M10.8 4.5l3.4 3.5-3.4 3.5M9 3l-2 10" />,
  codeblock: <Mark d="M3.8 2.5h8.4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H3.8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM6.4 6.2l-1.9 1.8 1.9 1.8M9.6 6.2l1.9 1.8-1.9 1.8" />,
};

/** Whether the bar's parts, on its one line, take more than it has: the tools inside the formatting row counted one by one. */
function spills(bar: HTMLElement): boolean {
  let left = Infinity;
  let right = -Infinity;
  for (const part of bar.querySelectorAll<HTMLElement>(':scope > *, :scope > .mg-composer-format > *')) {
    const box = part.getBoundingClientRect();
    if (box.width === 0) continue;
    left = Math.min(left, box.left);
    right = Math.max(right, box.right);
  }
  return right - left > bar.clientWidth + 0.5;
}

/**
 * How many steps the bar has narrowed by, laid in `room` (`barFold`): one more each time the bar spills, measured as soon as
 * it is drawn a step narrower; all tried again where the room grew or what the bar has changed.
 */
function useFolded(bar: RefObject<HTMLElement | null>, room: RefObject<HTMLElement | null>, has: readonly BarPart[]): number {
  const most = barFolds(has);
  const [count, setCount] = useState(0);
  const [tried, setTried] = useState(0);
  const said = has.join(' ');
  const measured = useRef<string | null>(null);
  useLayoutEffect(() => {
    setCount(0);
    setTried((was) => was + 1);
  }, [said]);
  useLayoutEffect(() => {
    const at = bar.current;
    const now = `${count} ${tried} ${said}`;
    if (!at || count >= most || measured.current === now) return;
    measured.current = now;
    if (spills(at)) setCount(count + 1);
  });
  useLayoutEffect(() => {
    const at = room.current;
    if (!at || typeof ResizeObserver === 'undefined') return;
    let width = at.clientWidth;
    const watch = new ResizeObserver(() => {
      if (Math.abs(at.clientWidth - width) < 1) return;
      const grew = at.clientWidth > width;
      width = at.clientWidth;
      if (grew) setCount(0);
      setTried((was) => was + 1);
    });
    watch.observe(at);
    return () => watch.disconnect();
  }, []);
  return Math.min(count, most);
}

/**
 * A menu of lines under (or over) the button that opened it, on the page's body: ↑ ↓ Home End, Enter, Esc back to the
 * button. With `checked` its lines are a choice of one, the one checked marked ✓ at its end and the keyboard on it.
 */
export function BarMenu({ open, opener, label, lines, choose, close, checked }: { open: boolean; opener: RefObject<HTMLButtonElement | null>; label: string; lines: { id: string; name: string; keys?: string | null; kind?: string }[]; choose: (id: string) => void; close: () => void; checked?: string | null }) {
  const list = useRef<HTMLDivElement>(null);
  const choice = checked !== undefined;
  useEffect(() => {
    if (open) requestAnimationFrame(() => focusOpened(list.current, '[role^="menuitem"]'));
  }, [open]);
  const onKeyDown = (event: KeyboardEvent) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: Math.max(at, 0) - 1, Home: 0, End: all.length - 1 }[event.key];
    if (event.key === 'Escape' || pressedAgain(event, list.current)) {
      event.preventDefault();
      event.stopPropagation();
      close();
      opener.current?.focus();
    } else if (to !== undefined) {
      event.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    }
  };
  return (
    <OnBody>
      <Popover open={open} anchor={() => opener.current} close={close} label={label} role="presentation" class="mg-composer-bar-pop">
        <div ref={list} class="mg-composer-bar-menu" role="menu" aria-label={label} onKeyDown={onKeyDown}>
          {lines.map((line) => (
            <button
              key={line.id}
              type="button"
              role={choice ? 'menuitemradio' : 'menuitem'}
              aria-checked={choice ? line.id === checked : undefined}
              tabIndex={-1}
              class="mg-composer-bar-line"
              data-tool={line.id}
              data-kind={line.kind}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(line.id)}
            >
              <span class="mg-composer-bar-line-name">{line.name}</span>
              {line.keys && <span class="mg-composer-bar-line-keys">{line.keys}</span>}
              {choice && (
                <span class="mg-composer-bar-line-check" aria-hidden="true">
                  {line.id === checked ? '✓' : ''}
                </span>
              )}
            </button>
          ))}
        </div>
      </Popover>
    </OnBody>
  );
}

export interface ComposerBarProps {
  /** What the bar is laid in: as it narrows, things drop. */
  room: RefObject<HTMLElement | null>;
  /** What the bar has, in its order (`barHas`). */
  has: readonly BarPart[];
  tools: readonly FormatTool[];
  use: (tool: FormatTool) => void;
  /** Attaching, drawn first. */
  attach: ComponentChildren;
  /** Send, drawn last. */
  send: ComponentChildren;
  emoji?: BarEmoji;
  /** An emoji chosen, put where the caret is. */
  onEmoji: (emoji: string) => void;
  wide?: boolean;
  onWide?: () => void;
  /** What Widen says it does, in the app's words. */
  wideLabel?: string;
  second?: SecondSend | null;
  onSecond: () => void;
  secondReady: boolean;
  /** Nothing is written to send yet: it is faint, says so, and gives the field the keyboard when pressed. */
  secondIdle?: boolean;
  disabled?: boolean;
}

/**
 * A composer's bar of buttons under its words, the least used going into a menu where it is narrow.
 * @helper
 */
export function ComposerBar({ room, has, tools, use, attach, send, emoji, onEmoji, wide, onWide, wideLabel = 'Write with more room', second, onSecond, secondReady, secondIdle = false, disabled }: ComposerBarProps) {
  const bar = useRef<HTMLDivElement>(null);
  const { snug, dropped } = barFold(useFolded(bar, room, has), has);
  const on = (part: BarPart) => has.includes(part) && !dropped.includes(part);
  const [menu, setMenu] = useState<'lines' | 'more' | null>(null);
  const [picking, setPicking] = useState<'button' | 'more' | null>(null);
  const linesButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const emojiButton = useRef<HTMLButtonElement>(null);
  const stay = (event: Event) => event.preventDefault();
  const used = (tool: FormatTool) => {
    setMenu(null);
    use(tool);
  };
  const widenSaid = wide ? 'Write under the conversation again' : wideLabel;
  const tool = (one: FormatTool) => {
    const said = FORMAT_SAID[one];
    return (
      <button key={one} type="button" class="mg-composer-tool" data-tool={one} aria-label={barSaid(one)} disabled={disabled} {...tooltip(barSaid(one), formatKeysSaid(said.keys))} onMouseDown={stay} onClick={() => used(one)}>
        {DRAWN[one]}
      </button>
    );
  };
  const groups = barGroups(has, dropped);
  const kinds = LINE_KINDS.filter((kind) => tools.includes(kind));
  const more = barMore(dropped, tools);
  const pressMore = (id: string) => {
    setMenu(null);
    if (id === 'widen') return onWide?.();
    if (id === 'emoji') return setPicking('more');
    use(id as FormatTool);
  };
  return (
    <div ref={bar} class="mg-composer-bar" data-dropped={dropped.length} data-snug={snug || undefined}>
      {attach}
      {on('emoji') && (
        <button ref={emojiButton} type="button" class="mg-composer-tool mg-composer-emoji" data-tool="emoji" aria-label="Emoji" aria-haspopup="dialog" aria-expanded={picking === 'button'} disabled={disabled} {...tooltip('Put an emoji in: or type : and its name')} onMouseDown={stay} onClick={() => setPicking(picking ? null : 'button')}>
          <Mark d={SMILE} size={15} width={1.3} />
        </button>
      )}
      <div class="mg-composer-format" role="toolbar" aria-label="Formatting">
        {groups.map((group, at) => [
          at > 0 && <span key={`rule-${at}`} class="mg-composer-rule" />,
          ...group.map((part) =>
            part === 'lines' ? (
              <button key="lines" ref={linesButton} type="button" class="mg-composer-tool mg-composer-lines" data-tool="lines" aria-label="Kind of line" aria-haspopup="menu" aria-expanded={menu === 'lines'} disabled={disabled} {...tooltip('Text, or a heading')} onMouseDown={stay} onClick={() => setMenu(menu === 'lines' ? null : 'lines')}>
                ¶<span class="mg-composer-lines-down">▾</span>
              </button>
            ) : (
              tool(part as FormatTool)
            ),
          ),
        ])}
      </div>
      {dropped.length > 0 && more.length > 0 && (
        <button ref={moreButton} type="button" class="mg-composer-tool mg-composer-more" aria-label="More tools" aria-haspopup="menu" aria-expanded={menu === 'more'} disabled={disabled} {...tooltip('More tools')} onMouseDown={stay} onClick={() => setMenu(menu === 'more' ? null : 'more')}>
          …
        </button>
      )}
      <span class="mg-composer-rule mg-composer-bar-rule" />
      {onWide && on('widen') && (
        <button type="button" class="mg-composer-tool mg-composer-widen" data-tool="widen" aria-label={widenSaid} aria-pressed={Boolean(wide)} {...tooltip(widenSaid)} onClick={onWide}>
          <Mark d={OPEN_OUT} size={16} width={1.3} />
        </button>
      )}
      {second && (
        <button type="button" class="mg-composer-second" aria-label={second.label} disabled={disabled} aria-disabled={!secondReady || undefined} {...tooltip(secondIdle ? `${second.label} · write something first` : (second.tip ?? second.label))} onClick={onSecond}>
          {dropped.includes('discuss') ? (second.short ?? second.label) : second.label}
        </button>
      )}
      {send}
      <BarMenu open={menu === 'lines'} opener={linesButton} label="Kind of line" lines={kinds.map((kind) => ({ id: kind, name: FORMAT_SAID[kind].name, kind }))} choose={(id) => used(id as FormatTool)} close={() => setMenu(null)} />
      <BarMenu
        open={menu === 'more'}
        opener={moreButton}
        label="More tools"
        lines={more.map((id) => ({ id, name: id === 'emoji' ? 'Emoji' : id === 'widen' ? widenSaid : barSaid(id), keys: id === 'emoji' || id === 'widen' ? null : formatKeysSaid(FORMAT_SAID[id].keys) }))}
        choose={pressMore}
        close={() => setMenu(null)}
      />
      <OnBody>
        <Popover open={picking !== null} anchor={() => (picking === 'more' ? moreButton.current : emojiButton.current)} close={() => setPicking(null)} label="Emoji" role="presentation" class="mg-emoji-pop">
          <EmojiPicker
            label="Emoji"
            own={emoji?.own}
            recent={emoji?.recent}
            onRecent={emoji?.onRecent}
            look={emoji?.look}
            onAdd={emoji?.onAdd && (() => (setPicking(null), emoji.onAdd?.()))}
            adding={emoji?.adding}
            onRemove={emoji?.onRemove}
            onChoose={(chosen) => {
              setPicking(null);
              onEmoji(chosen);
            }}
            onClose={() => {
              const back = picking === 'more' ? moreButton.current : emojiButton.current;
              setPicking(null);
              back?.focus();
            }}
          />
        </Popover>
      </OnBody>
    </div>
  );
}
