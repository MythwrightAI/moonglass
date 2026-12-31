// What a conversation or a board is for, in the line beside its name (moonglass-437). Where it fits it is words alone, over
// which the desktop window is moved. Where it is cut short it is a button named by all of its words: pointed at or reached by
// the keys it says them whole in the tip, and pressed it opens them whole under it, to be read, marked and copied.

import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../../core/keyboard.ts';
import { tooltip } from '../../core/tooltip.ts';
import { markOwnWords, Popover } from '../../preact/index.ts';

/** Whether the browser cuts it: by its words' own width, since whole pixels call one that lacks less than one whole. */
function cutShort(one: HTMLElement | null): boolean {
  if (!one) return false;
  if (one.scrollWidth > one.clientWidth) return true;
  const words = document.createRange();
  words.selectNodeContents(one);
  return words.getBoundingClientRect().width > one.getBoundingClientRect().width + 0.02;
}

/** `name` is the title it stands beside, and `next` what has the keyboard once there is nothing here to press any more. */
export function About({ says, title, shown, name, next }: { says?: string; title: string; shown: boolean; name: RefObject<HTMLElement | null>; next: RefObject<HTMLElement | null> }) {
  const [fit, setFit] = useState({ cut: false, name: false, room: 0 });
  const [asked, setAsked] = useState(false);
  const line = useRef<HTMLElement | null>(null);
  const words = useRef<HTMLElement | null>(null);
  const whole = useRef<HTMLDivElement>(null);
  const open = asked && shown && fit.cut;

  // Measured and never told by the window's width: a thread beside it or a long sentence cuts it on a wide window too.
  const measure = () => {
    const one = words.current;
    // Out of sight it stays as it was, and is measured as it comes back.
    if (!one?.getClientRects().length) return;
    const now = { cut: cutShort(one), name: cutShort(name.current), room: one.clientWidth };
    if (now.cut === fit.cut && now.name === fit.name && now.room === fit.room) return;
    if (fit.cut && !now.cut) {
      setAsked(false);
      const at = document.activeElement;
      if (line.current?.contains(at) || whole.current?.parentElement?.contains(at)) focusLater(() => next.current);
    }
    setFit(now);
  };
  const latest = useRef(measure);
  latest.current = measure;
  useLayoutEffect(measure);
  // Its room, the size of its text and its coming into sight each change its box.
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const sizes = new ResizeObserver(() => latest.current());
    for (const one of [words.current, name.current]) if (one) sizes.observe(one);
    return () => sizes.disconnect();
  }, [fit.cut]);

  useLayoutEffect(() => {
    if (!shown) setAsked(false);
  }, [shown]);

  // Esc closes this alone, wherever the keyboard is, unless in what was opened over it: the template's own would close what is
  // opened beside the conversation.
  useLayoutEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
      const over = document.activeElement?.closest('[role="dialog"], [role="menu"], .mg-palette');
      if (over && !over.contains(whole.current)) return;
      event.preventDefault();
      event.stopPropagation();
      setAsked(false);
      line.current?.focus();
    };
    document.addEventListener('keydown', escape, true);
    return () => document.removeEventListener('keydown', escape, true);
  }, [open]);

  return (
    <>
      {fit.cut ? (
        <button key="cut" ref={(one) => void (line.current = one)} type="button" class="msg-about" aria-haspopup="dialog" aria-expanded={open} {...(open || !says ? {} : tooltip(says))} onClick={() => setAsked(!open)} onKeyDown={(event) => open && markOwnWords(event, whole.current)}>
          <span ref={words} class="msg-about-words">
            {says}
          </span>
        </button>
      ) : (
        <p key="whole" ref={(one) => void (line.current = words.current = one)} class="msg-about">
          {says}
        </p>
      )}
      <Popover open={open} anchor={() => line.current} close={() => setAsked(false)} label={title} class="msg-about-whole">
        <div ref={whole} class="msg-about-in" data-no-drag="">
          {fit.name && <p class="msg-about-name">{title}</p>}
          <p class="msg-about-said">{says}</p>
        </div>
      </Popover>
    </>
  );
}
