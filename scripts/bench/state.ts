// What a panel's `states.tsx` is made of (moonglass-159): each state's drawing, what a person would do to come to it, and
// the keys that are pressed in it for real.

import type { MoonGlass } from '../../src/core/app.ts';

export interface State {
  /** What draws it: the panel over its sample. */
  draw: () => unknown;
  /** Does in the page what a person would to come to it, once it is drawn and measured. What it cannot do, it says. */
  then?: (hands: Hands) => void | Promise<void>;
  /** Pressed one after another by a real keyboard in a page of its own, as `Tab`, `Enter`, `Shift+ArrowUp`; or dragged there. */
  keys?: (string | Drag)[];
}

/** What a selector finds, taken by its middle with a real pointer and let go so many pixels along and down. */
export interface Drag {
  drag: string;
  by: [number, number];
}

/**
 * A state of a whole app, for `states.ts` beside it (moonglass-171): what a person would do to come to it from the app as it
 * opens, and the keys then pressed or the things dragged for real.
 */
export type AppState = ((hands: AppHands) => void | Promise<void>) | { then?: (hands: AppHands) => void | Promise<void>; keys?: (string | Drag)[] };

export interface AppHands extends Hands {
  /** The app running: `app.run('item.add')`, `app.openView('levels')`. */
  app: MoonGlass;
}

export interface Hands {
  /** The element the panel is in. */
  root: HTMLElement;
  /** Presses the button these words are on, or are the name of, and waits until what it did is drawn. */
  press: (words: string) => Promise<void>;
  /** The first element a selector finds, once it is there; it fails where there is none in a second. */
  there: <T extends Element = HTMLElement>(selector: string) => Promise<T>;
  /** Waits until what was done is drawn. */
  drawn: () => Promise<void>;
}

const frames = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

/** What was begun is drawn, measured and drawn again, and what slid or faded has come to rest. */
export async function settled(): Promise<void> {
  await frames();
  const moving = document.getAnimations().filter((one) => one.effect?.getComputedTiming().iterations !== Infinity);
  await Promise.race([Promise.all(moving.map((one) => one.finished.catch(() => {}))), new Promise((done) => setTimeout(done, 800))]);
  await frames();
}

export function handsOn(root: HTMLElement): Hands {
  const drawn = async () => {
    await frames();
    await new Promise((done) => setTimeout(done, 30));
  };
  return {
    root,
    drawn,
    there: async (selector) => {
      for (const ending = performance.now() + 1000; performance.now() < ending; await drawn()) if (root.querySelector(selector)) return root.querySelector(selector) as never;
      throw new Error(`there is no ${selector}`);
    },
    press: async (words) => {
      const one = [...document.querySelectorAll<HTMLElement>('button, a[href], [role="button"], [role="tab"], [role="radio"], [role="option"], [role="menuitem"], [role="treeitem"], [role="gridcell"]')].find((each) => each.checkVisibility() && `${each.getAttribute('aria-label') ?? ''} ${each.textContent}`.includes(words));
      if (!one) throw new Error(`nothing to press says "${words}"`);
      one.focus();
      one.click();
      await drawn();
    },
  };
}
