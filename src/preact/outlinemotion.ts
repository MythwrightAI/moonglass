// An outline's lines as a branch folds and unfolds (decision 0207, `foldMotion`): the lines under a branch grow from nothing
// as it opens and shrink to nothing before it shuts, so the lines below move with them rather than jump. In the motion
// tokens' durations and curves, and at once with calm motion or at the flat tier, as everything that moves in the kit is.
// And a line's name cut short with three dots says itself whole in the kit's tip as it is pointed at or reached.

import { durationsOf } from '../core/presence.ts';
import { motionNow } from './presence.tsx';

const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Whether nothing moves now: calm motion, or the flat tier. */
export const foldsStill = (): boolean => {
  const motion = motionNow();
  return motion.calm || motion.tier === 'flat';
};

/**
 * The lines drawn under a branch's line in `tree`: those after it that are deeper than it, with what is drawn under one of
 * them (its `underOf` words), up to the first line that is not deeper.
 */
export function linesUnder(tree: Element, id: string): HTMLElement[] {
  const line = tree.querySelector<HTMLElement>(`:scope > [data-line="${CSS.escape(id)}"]`);
  if (!line) return [];
  const level = Number(line.getAttribute('aria-level') ?? 0);
  const under: HTMLElement[] = [];
  for (let next = line.nextElementSibling; next instanceof HTMLElement; next = next.nextElementSibling) {
    const at = next.getAttribute('aria-level');
    if (at !== null && Number(at) <= level) break;
    // What stands under a line of the branch's own (its words) is not a line of the branch's children.
    if (at === null && !under.length) continue;
    under.push(next);
  }
  return under;
}

/** Each line from nothing to its height, or the other way, clipped as it goes; settled when every one is. */
function moved(lines: readonly HTMLElement[], coming: boolean): Promise<unknown> {
  // The tokens as the kit reads them: a browser may give a time in seconds as well as in milliseconds.
  const durations = durationsOf(token('--mg-motion-enter'), token('--mg-motion-leave'));
  const duration = coming ? durations.enter : durations.leave;
  const easing = token(coming ? '--mg-motion-ease-enter' : '--mg-motion-ease-leave') || 'ease';
  return Promise.all(
    lines.map((line) => {
      if (typeof line.animate !== 'function') return undefined;
      const height = `${line.getBoundingClientRect().height || line.offsetHeight}px`;
      const frames = [
        { height: '0px', minHeight: '0px', opacity: 0, overflow: 'hidden' },
        { height, minHeight: '0px', opacity: 1, overflow: 'hidden' },
      ];
      return line.animate(coming ? frames : [...frames].reverse(), { duration, easing, fill: coming ? 'none' : 'forwards' }).finished.catch(() => undefined);
    }),
  );
}

/** Shuts the branches after their lines have shrunk away; at once where nothing moves or nothing is drawn under them. */
export function shrinkThen(tree: Element | null, ids: readonly string[], shut: () => void): void {
  const lines = tree ? [...new Set(ids.flatMap((id) => linesUnder(tree, id)))] : [];
  if (foldsStill() || !lines.length) return shut();
  void moved(lines, false).then(shut);
}

/** The lines just drawn under branches opened grow in; called before the browser paints them. */
export function growIn(tree: Element | null, ids: readonly string[]): void {
  if (!tree || foldsStill()) return;
  const lines = [...new Set(ids.flatMap((id) => linesUnder(tree, id)))];
  if (lines.length) void moved(lines, true);
}

let tags: ResizeObserver | undefined;

/** Watch the space including the gap, even after the tag itself reaches zero width. */
export function watchTag(room: HTMLElement | null): void | (() => void) {
  if (!room || typeof ResizeObserver === 'undefined') return;
  tags ??= new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      const tag = target.firstElementChild;
      if (!tag) continue;
      const style = getComputedStyle(tag);
      const width = tag.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const clipped = width < 1.7 * parseFloat(style.fontSize) && tag.scrollWidth > tag.clientWidth;
      tag.toggleAttribute('data-clipped', clipped);
      target.parentElement?.style.setProperty('--mg-tag-unused', clipped ? `${contentRect.width}px` : null);
    }
  });
  tags.observe(room);
  return () => tags?.unobserve(room);
}

/**
 * A line pointed at or reached by the keys: where its name or tag is cut short, the tip says both, its note for a screen
 * reader left out; where it fits, it has none. Measured as it is reached, so a panel made narrower is measured anew.
 */
export function sayWhole(event: Event): void {
  const line = (event.target as Element | null)?.closest?.<HTMLElement>('.mg-outline-line');
  const name = line?.querySelector<HTMLElement>('.mg-outline-name');
  if (!line || !name) return;
  const tag = line.querySelector<HTMLElement>('.mg-outline-tag');
  if (name.scrollWidth > name.clientWidth || (tag && tag.scrollWidth > tag.clientWidth)) {
    const words = [...name.childNodes]
      .filter((one) => !(one instanceof HTMLElement && one.classList.contains('mg-outline-note')))
      .map((one) => one.textContent ?? '')
      .join('')
      .trim();
    line.setAttribute('data-tip', tag ? `${words} · ${tag.textContent}` : words);
  } else line.removeAttribute('data-tip');
}
