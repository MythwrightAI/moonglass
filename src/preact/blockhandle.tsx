// A block's handle and the carets of others, as Mythwright's page editor draws them (road step 9), for whatever editor
// the app writes with. Both lie over the page in the editor's own positioned box (drawn inside it, after the editor),
// so nothing of the text moves as they come and go; the app says where its blocks and the others' carets are, in that
// box's own measure (`boxWithin`).
//
// `BlockHandle`: a `+` and a grip at the left of the block pointed at (or `at`, the block the caret is in where nothing
// points); where the app says the margin has room for the grip alone (`room`), the grip alone, nearer the words the less
// room there is, and nothing where it has room for neither. The `+` adds a block under it (`onAdd`); the grip carried moves the block, a line saying where it lands, and
// pressed opens the app's menu for it (`onMenu`); on the grip, Alt and ↑ or ↓ moves it a place, Enter or Space opens its
// menu.
//
// `LiveCarets`: each other writer's caret in their colour with a flag naming them over it, and their chosen words
// tinted in it.
//
//   <div class="page" style="position: relative">
//     <Editor … />
//     <BlockHandle blocks={spans} at={caretBlock} onAdd={addUnder} onMenu={openMenu} onMove={move} />
//     <LiveCarets others={others} />
//   </div>

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Span } from '../core/writing.ts';
import { blockAtY, dropLineAt, handleClear, handleFit, landedIndex, landingAt } from '../core/writing.ts';
import { tooltip } from '../core/tooltip.ts';
import { initialsOf } from '../core/avatar.ts';

/** A block of the app's editor, in the measure of the box the handle lies in: its id, its span, its left and right, and its first line where it is not the block's top. */
export interface HandleBlock extends Span {
  id: string;
  left: number;
  right: number;
  /** Its first line's span, the handle standing at its middle; its first 24 px where none is said. */
  line?: Span;
}

/** A box on the screen in the measure of `holder`, a positioned box that scrolls: what the parts here are placed by. */
export function boxWithin(rect: { left: number; top: number; right: number; bottom: number }, holder: HTMLElement): { left: number; top: number; right: number; bottom: number } {
  const at = holder.getBoundingClientRect();
  const dx = holder.scrollLeft - at.left - holder.clientLeft;
  const dy = holder.scrollTop - at.top - holder.clientTop;
  return { left: rect.left + dx, top: rect.top + dy, right: rect.right + dx, bottom: rect.bottom + dy };
}

export interface BlockHandleProps {
  blocks: readonly HandleBlock[];
  /** The block the caret is in: its handle shown where nothing is pointed at. */
  at?: string | null;
  onAdd: (id: string) => void;
  /** The grip pressed: the app opens its menu for the block under it. */
  onMenu: (id: string, grip: HTMLElement) => void;
  /** A block carried or stepped to `to`, its index in the list without it. */
  onMove: (id: string, to: number) => void;
  /**
   * The room the margin left of the words has, in px (moonglass-94, gap 253): the `+` and the grip where it holds both,
   * the grip alone from 18 px up, against the words where there is no more, nothing where it holds neither (`handleFit`,
   * `handleClear`). Unsaid, both.
   */
  room?: number;
}

const GRIP = (
  <svg viewBox="0 0 10 16" aria-hidden="true">
    {[3, 8, 13].flatMap((y) => [<circle key={`a${y}`} cx="2.5" cy={y} r="1.3" />, <circle key={`b${y}`} cx="7.5" cy={y} r="1.3" />])}
  </svg>
);

/** The grip and + beside a block of a page: dragged to move it, pressed for its menu or a new one. */
export function BlockHandle({ blocks, at = null, onAdd, onMenu, onMove, room }: BlockHandleProps) {
  const box = useRef<HTMLDivElement>(null);
  const tall = room === undefined ? 1 : tallOf(box.current);
  const fit = room === undefined ? 'both' : handleFit(room, tall);
  // The grip alone with less than its usual room before the words: what is left over; else the stylesheet's own.
  const clear = room === undefined || fit !== 'grip' ? Infinity : handleClear(room, tall);
  const tight = clear < handleClear(Infinity, tall) ? { paddingRight: `${clear}px` } : {};
  const [pointed, setPointed] = useState<string | null>(null);
  const [carry, setCarry] = useState<{ id: string; gap: number } | null>(null);
  const latest = useRef(blocks);
  latest.current = blocks;
  const shownId = carry?.id ?? pointed ?? at;
  const shown = fit === 'none' ? null : (blocks.find((one) => one.id === shownId) ?? null);

  // The block pointed at, heard on the box the handle lies in, the handle itself counted as its block's.
  useLayoutEffect(() => {
    const holder = box.current?.parentElement;
    if (!holder) return;
    const move = (event: PointerEvent) => {
      if (box.current?.contains(event.target as Node)) return;
      const y = event.clientY - holder.getBoundingClientRect().top + holder.scrollTop - holder.clientTop;
      const index = blockAtY(latest.current, y);
      setPointed(index === null ? null : latest.current[index]!.id);
    };
    const leave = () => setPointed(null);
    holder.addEventListener('pointermove', move);
    holder.addEventListener('pointerleave', leave);
    return () => {
      holder.removeEventListener('pointermove', move);
      holder.removeEventListener('pointerleave', leave);
    };
  }, []);

  const carryFrom = (event: PointerEvent, id: string) => {
    const grip = event.currentTarget as HTMLElement;
    const holder = box.current?.parentElement;
    if (!holder || event.button !== 0) return;
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    const from = { x: event.clientX, y: event.clientY };
    let going = false;
    let gap = 0;
    const onMoveTo = (now: PointerEvent) => {
      if (!going && Math.hypot(now.clientX - from.x, now.clientY - from.y) < 4) return;
      going = true;
      gap = landingAt(latest.current, now.clientY - holder.getBoundingClientRect().top + holder.scrollTop - holder.clientTop);
      setCarry({ id, gap });
    };
    const onUp = () => {
      grip.removeEventListener('pointermove', onMoveTo);
      grip.removeEventListener('pointerup', onUp);
      grip.removeEventListener('pointercancel', onUp);
      setCarry(null);
      const index = latest.current.findIndex((one) => one.id === id);
      if (!going) return onMenu(id, grip);
      const to = landedIndex(index, gap);
      if (to !== index) onMove(id, to);
    };
    grip.addEventListener('pointermove', onMoveTo);
    grip.addEventListener('pointerup', onUp);
    grip.addEventListener('pointercancel', onUp);
  };

  const line = shown ? (shown.line ?? { top: shown.top, bottom: shown.top + 24 }) : null;
  const index = shown ? blocks.indexOf(shown) : -1;
  return (
    <>
      <div ref={box} class="mg-block-handle" data-shown={shown ? 'true' : 'false'} data-room={fit} data-block={shown?.id} style={shown && line ? { right: `calc(100% - ${shown.left}px)`, top: `${(line.top + line.bottom) / 2}px`, ...tight } : undefined}>
        <button type="button" class="mg-block-add" aria-label="Add a block below" {...tooltip('Add a block below')} tabIndex={shown && fit === 'both' ? 0 : -1} onMouseDown={(event) => event.preventDefault()} onClick={() => shown && onAdd(shown.id)}>
          +
        </button>
        <button
          type="button"
          class="mg-block-grip"
          aria-label="Drag to move, or open the menu"
          aria-haspopup="menu"
          {...tooltip('Drag to move · Click to open the menu')}
          tabIndex={shown ? 0 : -1}
          onPointerDown={(event) => shown && carryFrom(event, shown.id)}
          onKeyDown={(event) => {
            if (!shown) return;
            if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
              event.preventDefault();
              const to = index + (event.key === 'ArrowUp' ? -1 : 1);
              if (to >= 0 && to < blocks.length) onMove(shown.id, to);
            } else if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onMenu(shown.id, event.currentTarget);
            }
          }}
        >
          {GRIP}
        </button>
      </div>
      {carry && shown && <div class="mg-block-drop" style={{ top: `${dropLineAt(blocks, carry.gap)}px`, left: `${shown.left}px`, width: `${shown.right - shown.left}px` }} />}
    </>
  );
}

/** The look's `--mg-tall` where the handle is drawn: what its widths are times. */
function tallOf(at: HTMLElement | null): number {
  const said = Number.parseFloat(getComputedStyle(at ?? document.documentElement).getPropertyValue('--mg-tall'));
  return Number.isFinite(said) && said > 0 ? said : 1;
}

/** Another writer: their name, their colour, their caret's box (its line's span at its place) and their chosen words' boxes, in the measure of the box the carets lie in. */
export interface OtherWriter {
  id: string;
  name: string;
  /** A colour of the look (`var(--mg-cat-3)`) or any colour. */
  colour: string;
  caret?: { left: number; top: number; bottom: number } | null;
  chosen?: readonly { left: number; top: number; right: number; bottom: number }[];
}

/** Where other people's carets and choices are in a text written together, each with a name. */
export function LiveCarets({ others }: { others: readonly OtherWriter[] }) {
  return (
    <div class="mg-live-carets" aria-hidden="true">
      {others.map((one) => (
        <div key={one.id} class="mg-live-writer" data-writer={one.id} style={{ '--mg-who': one.colour }}>
          {(one.chosen ?? []).map((box, at) => (
            <span key={at} class="mg-live-chosen" style={{ left: `${box.left}px`, top: `${box.top}px`, width: `${box.right - box.left}px`, height: `${box.bottom - box.top}px` }} />
          ))}
          {one.caret && (
            <span class="mg-live-caret" style={{ left: `${one.caret.left}px`, top: `${one.caret.top}px`, height: `${one.caret.bottom - one.caret.top}px` }}>
              <span class="mg-live-flag">{one.name}</span>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** Somebody else on the page: their id, name, colour (a colour of the look), whether an agent, and what a tip says of them. */
export interface LiveFace {
  id: string;
  name: string;
  colour: string;
  agent?: boolean;
  /** Who they are and what they are doing, said when pointed at. */
  said?: string;
}

/**
 * Who else is on a page now: their faces at its head, each in their colour. The faces of everybody else on a page,
 * at its head, each in their colour (Mythwright's `LiveFaces`): the first said stands in front. Where a face does
 * something when pressed (`onFace`: a canvas follows them), it is a button, pressed while `pressed` names them.
 * @also presence, online, collaborators, who is here
 */
export function LiveFaces({ faces, onFace, pressed = null, label = 'Who is here' }: { faces: readonly LiveFace[]; onFace?: (id: string) => void; pressed?: string | null; label?: string }) {
  if (!faces.length) return null;
  return (
    <div class="mg-live-faces" role="list" aria-label={label}>
      {faces.map((face) => (
        <span key={face.id} class="mg-live-face-item" role="listitem">
          {onFace ? (
            <button type="button" class="mg-live-face" data-face={face.id} data-agent={face.agent ? '' : undefined} aria-label={face.said ?? face.name} aria-pressed={pressed === face.id} {...tooltip(face.said ?? face.name)} style={{ '--mg-who': face.colour }} onClick={() => onFace(face.id)}>
              {initialsOf(face.name)}
            </button>
          ) : (
            <span class="mg-live-face" data-face={face.id} data-agent={face.agent ? '' : undefined} aria-label={face.said ?? face.name} {...tooltip(face.said ?? face.name)} style={{ '--mg-who': face.colour }}>
              {initialsOf(face.name)}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
