// Text that is fitted or cut short (decision 0052), each by a layout token an app may change while it runs:
//
//   <FitText as="h2" class="question">{question}</FitText>   in a fitting SlideStage: a step smaller, then cut short
//   <Clamped>{remark}</Clamped>                             a long text as `--mg-clamp-lines` lines, with more and less
//
// `FitText` is drawn as it is until its slide is over the stage; then at `--mg-fit-cramped` of its own size, and then
// cut to `--mg-fit-lines` lines with "more", which opens it whole (the slide then scrolls in the stage). `Clamped` shows
// "more" only where it was cut short, and "less" once opened. Both are measured again as their size changes.

import type { ComponentChildren } from 'preact';
import { useContext, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FitContext } from './stage.tsx';

type Tag = 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'h4';

/** Whether an element shows less than it holds (its lines cut short by a clamp). */
const cutShort = (element: HTMLElement | null) => Boolean(element && element.scrollHeight > element.clientHeight + 1);

export function FitText({ as = 'div', class: own, id, children }: { as?: Tag; class?: string; id?: string; children: ComponentChildren }) {
  const { level, opened, open } = useContext(FitContext);
  const text = useRef<HTMLElement>(null);
  // Its own size as the app's style sheet sets it, read while it is as it is: a step smaller is a share of that.
  const natural = useRef('');
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    if (!text.current) return;
    if (level === 0) natural.current = getComputedStyle(text.current).fontSize;
    setCut(level === 2 && !opened && cutShort(text.current));
  });
  const Element = as;
  return (
    <>
      <Element
        ref={text as never}
        id={id}
        class={`mg-fit${own ? ` ${own}` : ''}`}
        data-fit={level || undefined}
        data-opened={opened || undefined}
        style={level && natural.current ? { '--mg-fit-natural': natural.current } : undefined}
      >
        {children}
      </Element>
      {cut && (
        <button type="button" class="mg-more" onClick={open}>
          more
        </button>
      )}
    </>
  );
}

export function Clamped({ as = 'p', class: own, more = 'more', less = 'less', children }: { as?: Tag; class?: string; more?: string; less?: string; children: ComponentChildren }) {
  const text = useRef<HTMLElement>(null);
  const [opened, setOpened] = useState(false);
  const [cut, setCut] = useState(false);
  // Measured as it is drawn, and again as its size changes (a window narrowed, `--mg-clamp-lines` applied).
  useLayoutEffect(() => {
    const element = text.current;
    if (!element) return;
    const measure = () => setCut(!opened && cutShort(element));
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [opened]);
  const Element = as;
  return (
    <>
      <Element ref={text as never} class={`mg-clamped${own ? ` ${own}` : ''}`} data-opened={opened || undefined}>
        {children}
      </Element>
      {(cut || opened) && (
        <button type="button" class="mg-more" aria-expanded={opened} onClick={() => setOpened(!opened)}>
          {opened ? less : more}
        </button>
      )}
    </>
  );
}
