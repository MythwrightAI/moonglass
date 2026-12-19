// An emoji picker and reactions (gap 5). The picker: a box that finds emoji by name, the recent first while nothing is
// typed, the app's own (a name and a picture each) among them; ↓ goes from the box into the grid, the arrows, Home and
// End about it, Enter or a press chooses, Esc closes, and what the keys are on is named under it. Reactions: a chip for
// each emoji with how many put it, its tip saying who, the reader's own lit; a press turns one's own on or off at once,
// and where the app refuses, it is put back and the sentence said under the chips; a smiling face opens the picker beside them.
//
//   <EmojiPicker label="Add a reaction" own={ownEmoji} recent={recent} onRecent={setRecent} onChoose={react} onClose={close} />
//   <Reactions label="Reactions" reactions={message.reactions} me={me} onToggle={(emoji, on) => api.react(id, emoji, on)} />

import { focusLater } from '../core/keyboard.ts';
import type { ComponentChildren } from 'preact';
import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { EmojiItem, Reaction } from '../core/emoji.ts';
import { chosenRecent, EMOJI_SET, emojiFound, gridStep, groupedStep, reactedSaid, shortcodeOf, toggled } from '../core/emoji.ts';
import { loadableImage } from '../core/inline.ts';
import { tooltip } from '../core/tooltip.ts';
import { Popover } from './fields.tsx';
import { Glyph } from './glyphs.tsx';

/** The emoji in a row of the grid; its CSS (`--mg-emoji-columns`) says the same. */
const COLUMNS = 8;
let made = 0;

/**
 * An emoji drawn: the characters, or an app's own as its picture (where its address is one the page may load).
 * @helper
 */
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
  /**
   * `grouped` (decision 0136, gap 156): as Mythwright's picker, 320 px wide and 10 px in, its cells as wide as the row
   * shares among eight, the app's own under Custom and the rest under Emoji, each beginning its own row, and the count of
   * what is offered at the foot. The kit's own picker where none is said.
   */
  look?: 'grouped';
  /** Add emoji at Custom's head, as the app adds one (`grouped`): under it, while there are none, "None yet: add the first." */
  onAdd?: () => void;
  /**
   * The app's form for a new emoji, drawn in the picker's place as Add emoji is pressed (`grouped`, gap 230): `back`
   * brings the emoji back, with the name of the one added typed in its box so it is found and marked first, or as they
   * were where none is given; Esc in the form is `back()`. Where it is given, Add emoji opens it rather than `onAdd`.
   */
  adding?: (back: (name?: string) => void) => ComponentChildren;
  /** Remove at the foot while the keys are at one of the app's own it says `mayRemove` (`grouped`); the app removes it. */
  onRemove?: (item: EmojiItem) => void;
}

/**
 * Emoji to choose from, found by a word, the recent ones first, in groups, with the app's own.
 * @also emoticon, icon
 */
export function EmojiPicker({ label, own = [], recent: given, onRecent, onChoose, onClose, look, onAdd, adding, onRemove }: EmojiPickerProps) {
  const id = useRef(`mg-emoji-${++made}`).current;
  const [typed, setTyped] = useState('');
  const [kept, setKept] = useState<readonly string[]>([]);
  const recent = given ?? kept;
  const items = useMemo(() => [...own, ...EMOJI_SET], [own]);
  const grouped = look === 'grouped';
  // Grouped, the app's own first under Custom, the rest after them under Emoji.
  const found = useMemo(() => {
    const all = emojiFound(items, typed, recent);
    if (!grouped) return all;
    const mine = new Set(own.map((one) => one.emoji));
    return [...all.filter((one) => mine.has(one.emoji)), ...all.filter((one) => !mine.has(one.emoji))];
  }, [items, typed, recent, grouped]);
  const mineFound = grouped ? found.filter((one) => own.some((mine) => mine.emoji === one.emoji)).length : 0;
  const custom = grouped && (own.length > 0 || onAdd !== undefined || adding !== undefined);
  const [at, setAt] = useState(0);
  const [inGrid, setInGrid] = useState(false);
  const [forming, setForming] = useState(false);
  const back = (name?: string) => {
    setForming(false);
    if (name !== undefined) (setTyped(name), setAt(0), setInGrid(false));
    focusLater(() => box.current, { still: true, over: true });
  };
  const here = Math.min(at, Math.max(0, found.length - 1));
  const box = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  // At once, not a frame later: a name typed as the picker opens began in the box it was opened from.
  useLayoutEffect(() => box.current?.focus({ preventScroll: true }), []);
  useEffect(() => void grid.current?.querySelector<HTMLElement>(`#${id}-${here}`)?.scrollIntoView({ block: 'nearest' }), [here]);
  const choose = (emoji: string) => {
    const next = chosenRecent(recent, emoji);
    if (!given) setKept(next);
    onRecent?.(next);
    onChoose(emoji);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (forming) return void (event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), back()));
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
    if (grouped) {
      // As many to a row as the grid lays: its cells share the row's width.
      const columns = grid.current ? getComputedStyle(grid.current).gridTemplateColumns.split(' ').filter(Boolean).length || COLUMNS : COLUMNS;
      const next = groupedStep(here, key, columns, [mineFound, found.length - mineFound]);
      return void (next === null ? setInGrid(false) : setAt(next));
    }
    if (key === 'up' && here < COLUMNS) return void setInGrid(false);
    setAt(gridStep(here, key, COLUMNS, found.length));
  };
  // Grouped, the one Enter would choose is named at the foot from the first, as Mythwright's picker names it.
  const named = inGrid || grouped ? found[here] : undefined;
  const mine = grouped && named ? own.find((one) => one.emoji === named.emoji) : undefined;
  if (forming && adding)
    return (
      <div class="mg-emoji-picker" role="dialog" aria-label={label} data-look={look} data-adding onKeyDown={onKeyDown}>
        {adding(back)}
      </div>
    );
  return (
    <div class="mg-emoji-picker" role="dialog" aria-label={label} data-look={look} onKeyDown={onKeyDown}>
      <input
        spellcheck={false}
        ref={box}
        class="mg-input mg-emoji-find"
        role="combobox"
        aria-label="Find an emoji"
        aria-expanded="true"
        aria-controls={`${id}-grid`}
        aria-activedescendant={named ? `${id}-${here}` : undefined}
        placeholder="Find an emoji"
        value={typed}
        onInput={(event) => (setTyped(event.currentTarget.value), setAt(0), setInGrid(false))}
      />
      <div ref={grid} id={`${id}-grid`} class="mg-emoji-grid" role="listbox" aria-label="Emoji">
        {custom && (
          <div class="mg-emoji-head" role="presentation">
            <span>Custom</span>
            {(onAdd || adding) && (
              <button type="button" class="mg-button ghost mg-emoji-add" onMouseDown={(event) => event.preventDefault()} onClick={adding ? () => setForming(true) : onAdd}>
                Add emoji
              </button>
            )}
          </div>
        )}
        {custom && own.length === 0 && !typed.trim() && <p class="mg-emoji-none is-few">None yet: add the first.</p>}
        {found.length === 0 && <p class="mg-emoji-none">No emoji is called that.</p>}
        {found.map((one, index) => [
          custom && index === mineFound && (
            <div key="emoji-head" class="mg-emoji-head" role="presentation">
              <span>Emoji</span>
            </div>
          ),
          <button
            key={one.emoji}
            id={`${id}-${index}`}
            type="button"
            role="option"
            class={`mg-emoji-one${!typed.trim() && recent.includes(one.emoji) ? ' is-recent' : ''}`}
            aria-selected={Boolean(named) && index === here}
            aria-label={one.name}
            data-emoji={one.emoji}
            tabIndex={-1}
            {...tooltip(one.picture ? `:${one.name}:` : one.name)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(one.emoji)}
          >
            <EmojiFace item={one} emoji={one.emoji} />
          </button>,
        ])}
      </div>
      <p class="mg-emoji-foot" aria-live="polite">
        {named ? (
          <span class="mg-emoji-named">
            {grouped && !mine ? null : <EmojiFace item={named} emoji={named.emoji} />} {mine?.by ? `${named.emoji} added by ${mine.by}` : `${named.name} :${shortcodeOf(named)}:`}
          </span>
        ) : (
          <span class="mg-emoji-hint">{grouped ? '' : '↓ into the emoji, Enter to choose'}</span>
        )}
        {grouped && mine?.mayRemove && onRemove ? (
          <button type="button" class="mg-button ghost mg-emoji-remove" onMouseDown={(event) => event.preventDefault()} onClick={() => onRemove(mine)} {...tooltip(`Remove ${mine.emoji}`)}>
            Remove
          </button>
        ) : (
          grouped && <span class="mg-emoji-count">{found.length === 1 ? '1 emoji' : `${found.length} emoji`}</span>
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
  /**
   * The smiling face that adds one, after the chips (the usual). `false`: the chips alone. `beside`: only where there are
   * chips, nothing at all drawn where there are none, for a message whose own tools add the first (moonglass-202).
   */
  adding?: boolean | 'beside';
  /** The picker's look and its Add emoji (`EmojiPicker`'s, decision 0136). */
  pickerLook?: 'grouped';
  onAddEmoji?: () => void;
  /** The app's form for a new emoji in the picker's place, and Remove at its foot (`EmojiPicker`'s `adding`, `onRemove`). */
  pickerAdding?: EmojiPickerProps['adding'];
  onRemoveEmoji?: EmojiPickerProps['onRemove'];
}

/**
 * Emoji put on what somebody said: how many and who, pressed to add or take back one's own.
 * @also likes, votes, emoticon
 */
export function Reactions({ label, reactions, me, onToggle, own = [], recent, onRecent, adding = true, pickerLook, onAddEmoji, pickerAdding, onRemoveEmoji }: ReactionsProps) {
  // Drawn at once as the reader turns one; the app's reactions again once it has answered, or put back where refused.
  const [shown, setShown] = useState<readonly Reaction[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const plus = useRef<HTMLButtonElement>(null);
  const now = shown ?? reactions;
  useEffect(() => setShown(null), [reactions]);
  const items = useMemo(() => [...own, ...EMOJI_SET], [own]);
  const itemOf = (emoji: string) => items.find((one) => one.emoji === emoji);
  const shownAs = (emoji: string) => {
    const item = itemOf(emoji);
    return item?.picture ? `:${item.name}:` : emoji;
  };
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
  if (adding === 'beside' && !now.length && !said && !open) return null;
  return (
    <div class="mg-reactions" role="group" aria-label={label}>
      {now.map((one) => {
        const name = itemOf(one.emoji)?.name ?? one.emoji;
        return (
          <button key={one.emoji} type="button" class="mg-reaction" aria-pressed={one.mine} aria-label={`${name}: ${one.count}${one.mine ? ', yours' : ''}`} {...tooltip(reactedSaid(one, shownAs(one.emoji), me))} onClick={() => void turn(one.emoji)}>
            <EmojiFace item={itemOf(one.emoji)} emoji={one.emoji} />
            <span class="mg-reaction-count">{one.count}</span>
          </button>
        );
      })}
      {adding && (
        <button ref={plus} type="button" class="mg-reaction-add" aria-label="Add a reaction" aria-expanded={open} aria-haspopup="dialog" {...tooltip('Add a reaction')} onClick={() => setOpen(!open)}>
          <Glyph name="smile" />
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
          look={pickerLook}
          onAdd={onAddEmoji && (() => (setOpen(false), onAddEmoji()))}
          adding={pickerAdding}
          onRemove={onRemoveEmoji}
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
