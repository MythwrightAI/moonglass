// An icon picker and a page's icon over its title (gap 112, decision 0112), as Mythwright's client draws them. The
// picker: a box that finds by every word typed and has the keyboard, a grid of 32 px cells 2 px apart that scrolls
// between it and the foot, the foot naming the one marked and counting them. A page's picker has two tabs, Emoji and
// Icons, with Remove at their end, the app's own emoji under Custom at 22 px before the kit's, and on Icons a row of
// 18 px round swatches the icons are drawn in as one is pressed. ↑ ↓ from the box move the mark (← → once they have),
// Enter or a press chooses, Esc closes, and Tab goes round inside. A page's icon stands 64 px over its title, a button
// that opens the picker where the app lets it be changed, and Add icon in its place, shown as the head is pointed at.
//
//   <IconPicker open={open} anchor={() => button.current} called="Handbook" icons={ICONS} chosen={page.icon} emoji
//     onChoose={(icon) => save(icon)} onClose={() => setOpen(false)} />
//   <PageIconHead icon={page.icon} called={page.title} icons={ICONS} onChoose={save} />

import { focusLater } from '../core/keyboard.ts';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trapStep } from '../core/drawer.ts';
import type { EmojiItem } from '../core/emoji.ts';
import { EMOJI_SET, emojiFound } from '../core/emoji.ts';
import type { IconEntry, PageIconSaid } from '../core/iconpick.ts';
import { ICON_TINTS, iconCalled, iconsFound, iconWritten, markMoved, pageIconOf, tintCalled, tintTone } from '../core/iconpick.ts';
import { loadableImage } from '../core/inline.ts';
import { tooltip } from '../core/tooltip.ts';
import { Popover } from './fields.tsx';
import { Glide } from './glide.tsx';
import { Glyph } from './glyphs.tsx';
import { OnBody } from './onbody.tsx';

/** How many are drawn to begin with, and how many more each time the end of them is scrolled to. */
const DRAWN = 240;
/** What may take the keyboard inside the panel, for Tab to go round. */
const TAKES = 'input, button:not([tabindex="-1"]):not([disabled])';
let made = 0;

/** How an app's icon is drawn at a size; the kit's glyphs where it gives none. */
export type DrawIcon = (name: string, size: number) => ComponentChildren;

const glyphDrawn: DrawIcon = (name, size) => (
  <span class="mg-iconpick-glyph" style={{ width: `${size}px`, height: `${size}px` }}>
    <Glyph name={name} />
  </span>
);

export interface IconFaceProps {
  /** What an icon field says: an emoji, `:name:` for an app's own, an icon's name with its tint (`book:blue`), or none. */
  icon: string | null | undefined;
  /** How large it is drawn, in pixels. */
  size: number;
  drawIcon?: DrawIcon;
  own?: readonly EmojiItem[];
  tints?: readonly string[];
}

/**
 * A page's icon drawn: an emoji, an app's own as its picture, an icon of the app's in its tint, or the plain
 * page's.
 * @helper
 */
export function IconFace({ icon, size, drawIcon = glyphDrawn, own = [], tints = ICON_TINTS }: IconFaceProps) {
  const said = pageIconOf(icon, tints);
  const box = { width: `${size}px`, height: `${size}px`, '--mg-icon-face': `${size}px` };
  if (said.kind === 'emoji') {
    return (
      <span class="mg-icon-face is-emoji" style={box}>
        {said.emoji}
      </span>
    );
  }
  if (said.kind === 'own') {
    const item = own.find((one) => one.emoji === `:${said.name}:`);
    const src = item?.picture ? loadableImage(item.picture) : null;
    return <span class="mg-icon-face is-own" style={box}>{src ? <img src={src} alt="" draggable={false} /> : `:${said.name}:`}</span>;
  }
  const tone = said.kind === 'icon' ? tintTone(said.tint, tints) : null;
  return (
    <span class={`mg-icon-face ${said.kind === 'icon' ? 'is-drawn' : 'is-page'}`} style={box} data-tone={tone ?? undefined}>
      {drawIcon(said.kind === 'icon' ? said.name : 'page', size)}
    </span>
  );
}

/** What an icon is said to be to a screen reader. */
export function iconSaid(said: PageIconSaid): string {
  if (said.kind === 'emoji') return said.emoji;
  if (said.kind === 'own') return `:${said.name}:`;
  if (said.kind === 'icon') return iconCalled(said.name) + (said.tint ? `, ${said.tint}` : '');
  return 'a plain page';
}

export interface IconPickerProps {
  open: boolean;
  /** What opened it, which it is put under. */
  anchor: () => HTMLElement | null;
  /** What the icon is chosen for, said in the panel's name and its box's. */
  called: string;
  /** The app's icons, each by its name and the words it is found by. */
  icons: readonly IconEntry[];
  drawIcon?: DrawIcon;
  /** What is chosen now, as the field says it (`book:blue`, an emoji), or none. */
  chosen: string | null;
  /** Emoji beside the icons, each on a tab of its own, and the tints on Icons: a page's icon is either. */
  emoji?: boolean;
  /** The app's own emoji, `ownEmoji(name, picture)` each, offered under Custom before the kit's on the Emoji tab. */
  own?: readonly EmojiItem[];
  /** The tints an icon may be drawn in, each the tag tone of its place; the kit's nine by default. */
  tints?: readonly string[];
  /** What Remove says of itself where it is pointed at: what is drawn once the choice is gone. */
  removeSays?: string;
  /** What is chosen, as the field keeps it (an icon with its tint, an emoji, `:name:`); or none, to take it away. */
  onChoose: (icon: string | null) => void;
  onClose: () => void;
}

type Shelf = 'emoji' | 'icons';
type Offered = { id: string; called: string; face: ComponentChildren; own?: boolean };

/** Icons and emoji to choose one from for a page or a thing, found by a word, in a colour. */
export function IconPicker({ open, anchor, called, icons, drawIcon = glyphDrawn, chosen, emoji = false, own = [], tints = ICON_TINTS, removeSays = 'Remove the icon', onChoose, onClose }: IconPickerProps) {
  const id = useRef(`mg-iconpick-${++made}`).current;
  const was = emoji ? pageIconOf(chosen, tints) : null;
  const [shelf, setShelf] = useState<Shelf>(emoji && was?.kind !== 'icon' ? 'emoji' : 'icons');
  const [tint, setTint] = useState<string | null>(was?.kind === 'icon' ? was.tint : null);
  const [typed, setTyped] = useState('');
  const [marked, setMarked] = useState(0);
  // Whether the mark was moved since something was typed: until then ← and → are the caret's.
  const [aimed, setAimed] = useState(false);
  const [drawn, setDrawn] = useState(DRAWN);
  const panel = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const offering = emoji && shelf === 'emoji';
  const tinting = emoji && shelf === 'icons';
  const chosenId = was?.kind === 'icon' ? was.name : chosen;

  // Each time it opens it begins afresh, on the shelf what is chosen is on.
  useLayoutEffect(() => {
    if (!open) return;
    setShelf(emoji && was?.kind !== 'icon' ? 'emoji' : 'icons');
    setTint(was?.kind === 'icon' ? was.tint : null);
    setTyped('');
    setMarked(0);
    setAimed(false);
    setDrawn(DRAWN);
    focusLater(() => box.current, { still: true, over: true });
  }, [open]);

  const ownFound = useMemo(() => (offering ? emojiFound(own, typed) : []), [offering, own, typed]);
  const offered: Offered[] = useMemo(() => {
    if (offering) {
      const mine = ownFound.map((one) => ({ id: one.emoji, called: `:${one.name}:`, own: true, face: <OwnFace item={one} /> }));
      const kits = emojiFound(EMOJI_SET, typed).map((one) => ({ id: one.emoji, called: one.name, face: one.emoji }));
      return [...mine, ...kits];
    }
    return iconsFound(icons, typed).map((name) => ({ id: name, called: iconCalled(name), face: drawIcon(name, 18) }));
  }, [offering, ownFound, icons, typed, drawIcon]);
  const at = Math.min(marked, Math.max(0, offered.length - 1));
  const sections = offering && own.length > 0;
  const take = (one: Offered) => onChoose(tinting ? iconWritten(one.id, tint) : one.id);

  // The one marked is kept in sight as the mark moves.
  useEffect(() => {
    const into = grid.current;
    const one = into?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!into || !one) return;
    const top = one.offsetTop - into.offsetTop;
    if (top < into.scrollTop) into.scrollTop = top - 4;
    else if (top + one.offsetHeight > into.scrollTop + into.clientHeight) into.scrollTop = top + one.offsetHeight - into.clientHeight + 4;
  }, [at, drawn, open]);

  const restart = () => {
    setMarked(0);
    setAimed(false);
    setDrawn(DRAWN);
    if (grid.current) grid.current.scrollTop = 0;
  };
  const show = (next: Shelf) => {
    setShelf(next);
    restart();
    box.current?.focus({ preventScroll: true });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return void (event.preventDefault(), event.stopPropagation(), onClose());
    if (event.key === 'Tab') {
      const takes = [...(panel.current?.querySelectorAll<HTMLElement>(TAKES) ?? [])];
      const next = trapStep(takes.length, takes.indexOf(document.activeElement as HTMLElement), event.shiftKey);
      if (next !== null && takes[next]) (event.preventDefault(), takes[next].focus());
      return;
    }
    if (event.target !== box.current) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      const one = offered[at];
      if (one) take(one);
      return;
    }
    const upOrDown = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    if (!upOrDown && !(aimed && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))) return;
    event.preventDefault();
    const boxes = [...(grid.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])].map((one) => ({ top: one.offsetTop, left: one.offsetLeft }));
    // Past what is drawn, End draws them all first.
    const next = event.key === 'End' ? offered.length - 1 : markMoved(boxes, at, event.key);
    setAimed(true);
    setMarked(next);
    if (next >= drawn) setDrawn((Math.floor(next / DRAWN) + 1) * DRAWN);
  };

  const option = (one: Offered, index: number) => (
    <button
      key={one.id}
      id={`${id}-${index}`}
      type="button"
      role="option"
      class={`mg-iconpick-one${offering ? ' is-emoji' : ''}${one.own ? ' is-own' : ''}${one.id === chosenId ? ' is-chosen' : ''}`}
      aria-selected={index === at}
      aria-label={one.called}
      data-icon={one.id}
      tabIndex={-1}
      {...tooltip(one.called)}
      // The caret stays where one types: a press chooses and takes it nowhere.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => take(one)}
    >
      {one.face}
    </button>
  );
  const shown = offered.slice(0, drawn);
  const mine = sections ? shown.filter((one) => one.own) : [];
  const theirs = sections ? shown.filter((one) => !one.own) : shown;
  const word = offering ? 'emoji' : 'icon';
  const count = offering ? `${offered.length} emoji` : offered.length === 1 ? '1 icon' : `${offered.length} icons`;

  return (
    <OnBody>
      <Popover open={open} anchor={anchor} close={onClose} label={`Icon of ${called}`} class={`mg-iconpick${emoji ? ' is-shelved' : ''}${tinting ? ' is-tinting' : ''}`}>
        <div ref={panel} class="mg-iconpick-in" onKeyDown={onKeyDown}>
          {emoji && (
            <div class="mg-iconpick-shelves" role="tablist" aria-label="What to choose from">
              {(['emoji', 'icons'] as const).map((one) => (
                <button key={one} type="button" role="tab" class="mg-iconpick-shelf" aria-selected={shelf === one} tabIndex={shelf === one ? 0 : -1} onMouseDown={(event) => event.preventDefault()} onClick={() => show(one)}>
                  {one === 'emoji' ? 'Emoji' : 'Icons'}
                </button>
              ))}
              <span class="mg-iconpick-grow" />
              {chosen && (
                <button type="button" class="mg-control mg-button ghost mg-iconpick-remove" {...tooltip(removeSays)} onClick={() => onChoose(null)}>
                  Remove
                </button>
              )}
              <Glide chosen='[aria-selected="true"]' class="mg-iconpick-mark" axis="x" />
            </div>
          )}
          <input
            ref={box}
            class="mg-input mg-iconpick-find"
            type="text"
            role="combobox"
            aria-label={offering ? `Find an emoji for ${called}` : `Find an icon for ${called}`}
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={`${id}-grid`}
            aria-activedescendant={offered[at] ? `${id}-${at}` : undefined}
            placeholder={offering ? 'Find an emoji' : 'Find an icon'}
            autocomplete="off"
            spellcheck={false}
            value={typed}
            onInput={(event) => (setTyped(event.currentTarget.value), restart())}
          />
          {tinting && (
            <div class="mg-iconpick-tints" role="radiogroup" aria-label="Colour">
              {[null, ...tints].map((one) => (
                <button
                  key={one ?? 'text'}
                  type="button"
                  role="radio"
                  class="mg-iconpick-tint"
                  aria-checked={tint === one}
                  aria-label={tintCalled(one)}
                  data-tone={tintTone(one, tints) ?? undefined}
                  data-tint={one ?? 'text'}
                  tabIndex={tint === one ? 0 : -1}
                  {...tooltip(tintCalled(one))}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setTint(one)}
                />
              ))}
            </div>
          )}
          <div
            ref={grid}
            id={`${id}-grid`}
            class="mg-iconpick-grid"
            role="listbox"
            // Walked from the find box (its active descendant); a grid that scrolls is no stop of Tab of its own.
            tabIndex={-1}
            aria-label={offering ? 'Emoji' : 'Icons'}
            data-tone={tinting ? (tintTone(tint, tints) ?? undefined) : undefined}
            onScroll={(event) => {
              const into = event.currentTarget;
              if (drawn < offered.length && into.scrollTop + into.clientHeight > into.scrollHeight - 160) setDrawn(drawn + DRAWN);
            }}
          >
            {sections && (
              <div class="mg-iconpick-head" role="presentation">
                Custom
              </div>
            )}
            {mine.map((one, index) => option(one, index))}
            {sections && mine.length === 0 && <div class="mg-iconpick-none is-few">None of yours is called that.</div>}
            {sections && (
              <div class="mg-iconpick-head" role="presentation">
                Emoji
              </div>
            )}
            {theirs.map((one, index) => option(one, index + mine.length))}
            {offered.length === 0 && <div class="mg-iconpick-none">{`No ${word} is called that, or found by it.`}</div>}
          </div>
          <div class="mg-iconpick-foot">
            <span class="mg-iconpick-named" aria-live="polite">
              {offered[at]?.called ?? ''}
            </span>
            <span class="mg-iconpick-count">{count}</span>
            {chosen && !emoji && (
              <button type="button" class="mg-control mg-button ghost mg-iconpick-remove" {...tooltip(removeSays)} onClick={() => onChoose(null)}>
                Remove
              </button>
            )}
          </div>
        </div>
      </Popover>
    </OnBody>
  );
}

function OwnFace({ item }: { item: EmojiItem }) {
  const src = item.picture ? loadableImage(item.picture) : null;
  return src ? <img class="mg-iconpick-own" src={src} alt="" draggable={false} /> : <span>{item.emoji}</span>;
}

export interface PageIconHeadProps {
  /** The page's icon as its field says it, or none. */
  icon: string | null | undefined;
  /** The page's title, said in the picker's name. */
  called: string;
  icons: readonly IconEntry[];
  drawIcon?: DrawIcon;
  own?: readonly EmojiItem[];
  tints?: readonly string[];
  /** Without it the icon is drawn and nothing more, and a page with none has nothing here. */
  onChoose?: (icon: string | null) => void;
  /** What else is offered beside Add icon as the head is pointed at (Add cover). */
  beside?: ComponentChildren;
}

/** How large a page's icon is drawn over its title, in its 64 px square. */
const HEAD_SIZE = 52;

/**
 * A page's icon over its title, a press on it choosing another. A page's icon over its title: 64 px, a button that
 * opens the picker where it may be changed, else Add icon.
 */
export function PageIconHead({ icon, called, icons, drawIcon = glyphDrawn, own = [], tints = ICON_TINTS, onChoose, beside }: PageIconHeadProps) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const said = pageIconOf(icon, tints);
  const has = said.kind !== 'page';
  if (!has && !onChoose) return null;
  const close = () => {
    setOpen(false);
    opener.current?.focus({ preventScroll: true });
  };
  const face = <IconFace icon={icon} size={HEAD_SIZE} drawIcon={drawIcon} own={own} tints={tints} />;
  return (
    <div class={`mg-page-iconhead${has ? ' has-icon' : ''}`}>
      {has && !onChoose && (
        <span class="mg-page-iconbig" role="img" aria-label={`Icon: ${iconSaid(said)}`}>
          {face}
        </span>
      )}
      {has && onChoose && (
        <button ref={opener} type="button" class="mg-page-iconbig" aria-label={`Change icon (${iconSaid(said)})`} aria-expanded={open} aria-haspopup="dialog" {...tooltip('Change icon')} onClick={() => setOpen(!open)}>
          {face}
        </button>
      )}
      {!has && onChoose && (
        <button ref={opener} type="button" class="mg-page-iconadd" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
          <IconFace icon={null} size={14} drawIcon={drawIcon} />
          Add icon
        </button>
      )}
      {beside}
      {onChoose && (
        <IconPicker
          open={open}
          anchor={() => opener.current}
          called={called}
          icons={icons}
          drawIcon={drawIcon}
          chosen={icon ?? null}
          emoji
          own={own}
          tints={tints}
          removeSays="Remove the icon: the page is drawn as a plain page"
          onChoose={(chosen) => (close(), onChoose(chosen))}
          onClose={close}
        />
      )}
    </div>
  );
}
