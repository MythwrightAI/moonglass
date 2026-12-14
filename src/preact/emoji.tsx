// An emoji picker and reactions (gap 5). The picker: a box that finds emoji by name, the recent first while nothing is
// typed, the app's own (a name and a picture each) among them; ↓ goes from the box into the grid, the arrows, Home and
// End about it, Enter or a press chooses, Esc closes, and what the keys are on is named under it. Reactions: a chip for
// each emoji with how many put it, its tip saying who, the reader's own lit; a press turns one's own on or off at once,
// and where the app refuses, it is put back and the sentence said under the chips; + opens the picker beside them.
//
//   <EmojiPicker label="Add a reaction" own={ownEmoji} recent={recent} onRecent={setRecent} onChoose={react} onClose={close} />
//   <Reactions label="Reactions" reactions={message.reactions} me={me} onToggle={(emoji, on) => api.react(id, emoji, on)} />

import type { ComponentChildren } from 'preact';
import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { EmojiItem, Reaction } from '../core/emoji.ts';
import { chosenRecent, EMOJI_SET, emojiFound, gridStep, reactedSaid, toggled } from '../core/emoji.ts';
import { tooltip } from '../core/tooltip.ts';
import { Popover } from './fields.tsx';
import { Glyph } from './glyphs.tsx';
import { loadableImage } from './prose.tsx';

/** The emoji in a row of the grid; its CSS (`--mg-emoji-columns`) says the same. */
const COLUMNS = 8;
let made = 0;

/** An emoji drawn: the characters, or an app's own as its picture (where its address is one the page may load). */
export function EmojiFace({ item, emoji }: { item?: EmojiItem; emoji: string }) {
  const src = item?.picture ? loadableImage(item.picture) : null;
  if (src) return <img class="mg-emoji-picture" src={src} alt="" draggable={false} />;
  return <span class="mg-emoji-chars">{item?.picture ? `:${item.name}:` : emoji}</span>;
}

export interface EmojiPickerProps {
  label: string;
  /** The app's own emoji, `ownEmoji(name, picture)` each, offered before the kit's. */
  own?: readonly EmojiItem[];
  /** The emoji chosen lately, newest first, kept by the app; the picker keeps its own while it is open where none is given. */
  recent?: readonly string[];
  onRecent?: (recent: string[]) => void;
  onChoose: (emoji: string) => void;
  onClose: () => void;
}

export function EmojiPicker({ label, own = [], recent: given, onRecent, onChoose, onClose }: EmojiPickerProps) {
  const id = useRef(`mg-emoji-${++made}`).current;
  const [typed, setTyped] = useState('');
  const [kept, setKept] = useState<readonly string[]>([]);
  const recent = given ?? kept;
  const items = useMemo(() => [...own, ...EMOJI_SET], [own]);
  const found = useMemo(() => emojiFound(items, typed, recent), [items, typed, recent]);
  const [at, setAt] = useState(0);
  const [inGrid, setInGrid] = useState(false);
  const here = Math.min(at, Math.max(0, found.length - 1));
  const box = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => void requestAnimationFrame(() => box.current?.focus({ preventScroll: true })), []);
  useEffect(() => void grid.current?.querySelector<HTMLElement>(`#${id}-${here}`)?.scrollIntoView({ block: 'nearest' }), [here]);
  const choose = (emoji: string) => {
    const next = chosenRecent(recent, emoji);
    if (!given) setKept(next);
    onRecent?.(next);
    onChoose(emoji);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return void (event.preventDefault(), event.stopPropagation(), onClose());
    if (event.key === 'Enter') {
      event.preventDefault();
      const one = found[here];
      if (one) choose(one.emoji);
      return;
    }
    const keys: Record<string, 'left' | 'right' | 'up' | 'down' | 'home' | 'end'> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end' };
    const key = keys[event.key];
    // In the box, ← → Home and End are the caret's until ↓ has gone into the grid.
    if (!key || (!inGrid && key !== 'down')) return;
    event.preventDefault();
    if (!inGrid) return void (setInGrid(true), setAt(0));
    if (key === 'up' && here < COLUMNS) return void setInGrid(false);
    setAt(gridStep(here, key, COLUMNS, found.length));
  };
  const named = inGrid ? found[here] : undefined;
  return (
    <div class="mg-emoji-picker" role="dialog" aria-label={label} onKeyDown={onKeyDown}>
      <input
        ref={box}
        class="mg-input mg-emoji-find"
        role="combobox"
        aria-label="Find an emoji"
        aria-expanded="true"
        aria-controls={`${id}-grid`}
        aria-activedescendant={inGrid && found[here] ? `${id}-${here}` : undefined}
        placeholder="Find an emoji"
        value={typed}
        onInput={(event) => (setTyped(event.currentTarget.value), setAt(0), setInGrid(false))}
      />
      <div ref={grid} id={`${id}-grid`} class="mg-emoji-grid" role="listbox" aria-label="Emoji">
        {found.length === 0 && <p class="mg-emoji-none">No emoji is called that.</p>}
        {found.map((one, index) => (
          <button
            key={one.emoji}
            id={`${id}-${index}`}
            type="button"
            role="option"
            class={`mg-emoji-one${!typed.trim() && recent.includes(one.emoji) ? ' is-recent' : ''}`}
            aria-selected={inGrid && index === here}
            aria-label={one.name}
            data-emoji={one.emoji}
            tabIndex={-1}
            {...tooltip(one.picture ? `:${one.name}:` : one.name)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(one.emoji)}
          >
            <EmojiFace item={one} emoji={one.emoji} />
          </button>
        ))}
      </div>
      <p class="mg-emoji-foot" aria-live="polite">
        {named ? (
          <>
            <EmojiFace item={named} emoji={named.emoji} /> {named.name}
          </>
        ) : (
          <span class="mg-emoji-hint">↓ into the emoji, Enter to choose</span>
        )}
      </p>
    </div>
  );
}

/**
 * What it holds drawn on the page's body, above every group (a group's backdrop filter holds what is fixed in it under
 * the group beside it): a tree of its own, so nothing of the part round it reaches it but what it is given. Not
 * `preact/compat`'s portal, which changes how every input in the page hears its events.
 */
function OnBody({ children }: { children: ComponentChildren }) {
  const host = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const element = document.createElement('div');
    document.body.append(element);
    host.current = element;
    return () => {
      render(null, element);
      element.remove();
    };
  }, []);
  useLayoutEffect(() => {
    if (host.current) render(<>{children}</>, host.current);
  });
  return null;
}

export interface ReactionsProps {
  label: string;
  reactions: readonly Reaction[];
  /** The reader, as `who` names them. */
  me: string;
  /** Asked to turn the reader's reaction on or off; a sentence (or a promise of one) refuses it. */
  onToggle: (emoji: string, on: boolean) => void | string | null | Promise<void | string | null>;
  own?: readonly EmojiItem[];
  recent?: readonly string[];
  onRecent?: (recent: string[]) => void;
  /** Without it, no + to add one: the chips alone. */
  adding?: boolean;
}

export function Reactions({ label, reactions, me, onToggle, own = [], recent, onRecent, adding = true }: ReactionsProps) {
  // Drawn at once as the reader turns one; the app's reactions again once it has answered, or put back where refused.
  const [shown, setShown] = useState<readonly Reaction[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const plus = useRef<HTMLButtonElement>(null);
  const now = shown ?? reactions;
  useEffect(() => setShown(null), [reactions]);
  const items = useMemo(() => [...own, ...EMOJI_SET], [own]);
  const itemOf = (emoji: string) => items.find((one) => one.emoji === emoji);
  const turn = async (emoji: string) => {
    const was = now.find((one) => one.emoji === emoji);
    const on = !was?.mine;
    setShown(toggled(now, emoji, me));
    setSaid(null);
    const answer = await onToggle(emoji, on);
    if (typeof answer === 'string' && answer) {
      setShown(null);
      setSaid(answer);
    }
  };
  return (
    <div class="mg-reactions" role="group" aria-label={label}>
      {now.map((one) => {
        const name = itemOf(one.emoji)?.name ?? one.emoji;
        return (
          <button key={one.emoji} type="button" class="mg-reaction" aria-pressed={one.mine} aria-label={`${name}: ${one.count}${one.mine ? ', yours' : ''}`} {...tooltip(reactedSaid(one, name))} onClick={() => void turn(one.emoji)}>
            <EmojiFace item={itemOf(one.emoji)} emoji={one.emoji} />
            <span class="mg-reaction-count">{one.count}</span>
          </button>
        );
      })}
      {adding && (
        <button ref={plus} type="button" class="mg-reaction-add" aria-label="Add a reaction" aria-expanded={open} aria-haspopup="dialog" {...tooltip('Add a reaction')} onClick={() => setOpen(!open)}>
          <Glyph name="plus" />
        </button>
      )}
      {said && (
        <p class="mg-reactions-said" role="alert">
          {said}
        </p>
      )}
      {/* On the page's body, so no group round the chips holds it under a group beside it. */}
      <OnBody>
      <Popover open={open} anchor={() => plus.current} close={() => setOpen(false)} label="Add a reaction" role="presentation" class="mg-emoji-pop">
        <EmojiPicker
          label="Add a reaction"
          own={own}
          recent={recent}
          onRecent={onRecent}
          onChoose={(emoji) => {
            setOpen(false);
            plus.current?.focus();
            if (!now.find((one) => one.emoji === emoji)?.mine) void turn(emoji);
          }}
          onClose={() => (setOpen(false), plus.current?.focus())}
        />
      </Popover>
      </OnBody>
    </div>
  );
}
