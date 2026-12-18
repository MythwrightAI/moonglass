// What stands in a list's place while it is still being read, or where it could not be (moonglass-214): faint lines the size
// of what is coming, so that nothing moves as it comes, shown only once reading has taken a moment; or the sentence why not,
// with Try again. Read out as loading once, and only where it took that moment. The rule is `src/core/stands.ts`; every part
// of the kit that shows a list draws this by itself, and an app's own list may.
//
//   const shows = listShows(items.length, source.stands?.());
//   <ListStanding label="Parts" shows={shows} tall={28} again={() => source.again?.()} />

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import type { ListShows } from '../core/stands.ts';
import { READING_AFTER_MS, UNSAID_AFTER_MS } from '../core/stands.ts';
import { tellOnce } from './developing.ts';

/** What is coming: lines of words, cards, messages with their faces, or one word in a line that stands already. */
export type ReadingShape = 'lines' | 'cards' | 'messages' | 'word';

export interface ListStandingProps {
  /** What the list is, said as it loads. */
  label: string;
  /** What is drawn of it (`listShows`); nothing is drawn here of one that is here or empty. */
  shows: ListShows;
  shape?: ReadingShape;
  /** How tall one of those coming is: pixels, or a length in CSS. */
  tall?: number | string;
  /** How many are drawn, how many stand side by side, and the pixels between them. */
  count?: number;
  across?: number;
  gap?: number;
  /** Asks for it again, beside the sentence; with none there is no button. */
  again?: () => void;
  /** Says nothing to a screen reader: another beside it says it for both. */
  silent?: boolean;
}

/** Gives the keyboard to the list that has come: what holds it, or the first in it that the keys stop at. */
const handOn = (home: HTMLElement) => focusLater(() => (home.isConnected ? (home.tabIndex === 0 ? home : home.querySelector<HTMLElement>('[tabindex="0"]')) : null));

/**
 * What stands in a list's place while it is being read, or why it could not be read, with Try again.
 * @helper
 * @also loading, skeleton, placeholder, spinner, waiting for data, could not load, retry
 * @not it does not say a list is empty: those words are the list's own.
 */
export function ListStanding({ label, shows, shape = 'lines', tall = 28, count = 6, across = 1, gap = 0, again, silent = false }: ListStandingProps) {
  const box = useRef<HTMLDivElement>(null);
  const reading = shows.shows === 'reading';
  const unsaid = shows.shows === 'reading' && shows.unsaid;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => setLate(true), READING_AFTER_MS);
    return () => (clearTimeout(timer), setLate(false));
  }, [reading]);
  useEffect(() => {
    if (!unsaid) return;
    const timer = setTimeout(() => tellOnce(`${label}: it holds nothing and its app has not said how it stands, so it is shown as still loading. Say so in its source: stands: () => 'here' once it has been read, 'reading' until then.`), UNSAID_AFTER_MS);
    return () => clearTimeout(timer);
  }, [unsaid, label]);
  // The keyboard was here, on Try again: it goes to the list as it comes. Taken away whole with its list's words, or drawing
  // nothing in a list that keeps it: there the keyboard is gone with the drawing, so whether it was here is read before.
  const gone = !reading && shows.shows !== 'failed';
  const left = useRef<HTMLElement | null>(null);
  if (gone && box.current?.contains(document.activeElement)) left.current = box.current.parentElement;
  useLayoutEffect(() => {
    if (gone) {
      if (left.current) handOn(left.current);
      left.current = null;
      return;
    }
    const element = box.current;
    const home = element?.parentElement;
    return () => void (home && element.contains(document.activeElement) && handOn(home));
  }, [gone]);
  if (gone) return null;
  return (
    <div ref={box} class={`mg-list-stands is-${shows.shows}`} data-shape={shape} data-late={late || undefined} tabIndex={-1} style={{ '--mg-reading-tall': typeof tall === 'number' ? `${tall}px` : tall, '--mg-reading-across': String(across), '--mg-reading-gap': `${gap}px` }}>
      {!silent && (
        <span class="mg-list-voice" role="status">
          {reading && late ? `${label}: loading` : ''}
        </span>
      )}
      {reading &&
        (shape === 'word' ? (
          <span class="mg-list-reading" aria-hidden="true">
            Loading…
          </span>
        ) : (
          <div class="mg-list-reading" aria-hidden="true">
            {Array.from({ length: count }, (_, at) => (
              <i key={at} />
            ))}
          </div>
        ))}
      {shows.shows === 'failed' && (
        <p class="mg-list-failed" role={silent ? undefined : 'alert'}>
          <span>{shows.why}</span>
          {again && (
            <button
              type="button"
              class="mg-button"
              onClick={() => {
                // Kept here while it is read: the button goes, and the keyboard with it.
                box.current?.focus({ preventScroll: true });
                again();
              }}
            >
              Try again
            </button>
          )}
        </p>
      )}
    </div>
  );
}
