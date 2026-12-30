// The page's side of a guided tour (moonglass-122, decision 0165; the protocol is in `tour.ts`): it hears its parent (or
// itself, where it is the top page playing its own tour), says where a target stands in its window, and performs a
// step: a press, words typed, a drag, a wait for a state. Asked to open, it first brings what hides a target into sight
// (decision 0229): its panel, a closed section round it, a list it is far down. It reads only its own document and
// fetches nothing. Whole in itself (it names nothing outside its body), so `tourScript` can write it into a page that
// cannot bundle it, also one made with an older moon glass: of such a page's app it counts only on what is there.

import type { MoonGlass } from './app.ts';
import type { Dock, DockNode, Group } from './dock.ts';
import { atPageStart } from './framed.ts';

/**
 * Wires the page's side in the host's word; returns what stops it. A target is a selector (the first element it finds
 * that can be seen, else the first) or a box. `app` is the page's app, whose panels it opens; without it, the one a
 * template keeps on `window.moonglassTemplate`, and with neither it opens none. Events made here are not the person's
 * own, so a page that asks the browser whether an event was trusted will not take them; the kit's parts do not ask.
 */
export function bridgeTour(word: string, app?: MoonGlass): () => void {
  const doc = document;
  const view = window;
  const parent = view.parent;
  type Box = { x: number; y: number; width: number; height: number };
  type Sides = { left: number; top: number; right: number; bottom: number };
  type Shows = Partial<Pick<MoonGlass, 'views' | 'dock' | 'setDock' | 'openView' | 'foldGroup' | 'places' | 'shownAway' | 'showAway'>>;
  /** The longest the panels are tried for one target: the player gives up at 12 s. */
  const SEARCH_MS = 5000;
  /** How long a panel opened is given to be drawn, and what was moved to stand still. */
  const DRAWN_MS = 300;
  const STILL_MS = 2000;
  const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
  // Read at each ask: a page may set its app after this side is wired.
  const appNow = (): Shows | undefined => app ?? (view as unknown as { moonglassTemplate?: { app?: Shows } }).moonglassTemplate?.app;

  // What is on the page, and what of it can be seen.
  const all = (selector: unknown): Element[] => {
    if (typeof selector !== 'string') return [];
    try {
      return [...doc.querySelectorAll(selector)];
    } catch {
      return [];
    }
  };
  const drawn = (element: Element): boolean =>
    element.checkVisibility ? element.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true }) : element.getClientRects().length > 0 && view.getComputedStyle(element).visibility !== 'hidden';
  const seen = (element: Element): boolean => {
    const r = element.getBoundingClientRect();
    return (r.width > 0 || r.height > 0) && drawn(element);
  };
  const elementOf = (target: unknown): Element | null => {
    const found = all(target);
    return found.find(seen) ?? found[0] ?? null;
  };

  // The boxes round an element that cut what goes past them, the inner first, as its position has it.
  const holders = (element: Element) => {
    const out: { box: Element; scrolls: { x: boolean; y: boolean }; scale: { x: number; y: number }; inner: Sides }[] = [];
    let position = view.getComputedStyle(element).position;
    for (let at = element.parentElement; at && at !== doc.body && at !== doc.documentElement; at = at.parentElement) {
      const style = view.getComputedStyle(at);
      const moved = style.transform !== 'none';
      const holds = position === 'fixed' ? moved : position !== 'absolute' || style.position !== 'static' || moved;
      if (!holds || style.display === 'inline' || style.display === 'contents') continue;
      position = style.position;
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const r = at.getBoundingClientRect();
      // A page drawn larger or smaller (a stage fitted to its window) has its boxes so on the screen, their own sizes not.
      const sized = at instanceof HTMLElement && at.offsetWidth > 0 && at.offsetHeight > 0;
      const scale = sized ? { x: r.width / at.offsetWidth, y: r.height / at.offsetHeight } : { x: 1, y: 1 };
      const [left, top] = [r.left + at.clientLeft * scale.x, r.top + at.clientTop * scale.y];
      out.push({ box: at, scrolls: { x: /auto|scroll/.test(style.overflowX), y: /auto|scroll/.test(style.overflowY) }, scale, inner: { left, top, right: left + at.clientWidth * scale.x, bottom: top + at.clientHeight * scale.y } });
    }
    return out;
  };
  const past = (r: DOMRect, box: Sides) => Math.min(r.right, box.right) - Math.max(r.left, box.left) < Math.min(1, r.width) || Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) < Math.min(1, r.height);
  const cutOff = (element: Element): boolean => {
    const r = element.getBoundingClientRect();
    return past(r, { left: 0, top: 0, right: view.innerWidth, bottom: view.innerHeight }) || holders(element).some((one) => past(r, one.inner));
  };
  // How far a box scrolls along one side: what fits in it is brought whole into it; what is larger moves only where none
  // of it is in it.
  const along = (from: number, to: number, low: number, high: number): number => {
    if (to - from <= high - low) return from < low - 1 ? from - low : to > high + 1 ? to - high : 0;
    return to <= low || from >= high ? from - low : 0;
  };
  /** Scrolls each box round an element that hides some of it; whether anything moved. */
  const bring = (element: Element): boolean => {
    let moved = false;
    for (let n = 0; ; n += 1) {
      const one = holders(element)[n];
      if (!one) break;
      const r = element.getBoundingClientRect();
      const left = one.scrolls.x ? along(r.left, r.right, one.inner.left, one.inner.right) : 0;
      const top = one.scrolls.y ? along(r.top, r.bottom, one.inner.top, one.inner.bottom) : 0;
      if (!left && !top) continue;
      const [x, y] = [one.box.scrollLeft, one.box.scrollTop];
      one.box.scrollBy({ left: left / one.scale.x, top: top / one.scale.y, behavior: 'instant' });
      moved ||= one.box.scrollLeft !== x || one.box.scrollTop !== y;
    }
    const r = element.getBoundingClientRect();
    if (r.bottom < 0 || r.top > view.innerHeight || r.right < 0 || r.left > view.innerWidth) {
      element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      moved = true;
    }
    return moved;
  };
  const boxOf = (target: unknown): Box | null => {
    if (plain(target) && typeof target.x === 'number' && typeof target.y === 'number' && typeof target.width === 'number' && typeof target.height === 'number') return { x: target.x, y: target.y, width: target.width, height: target.height };
    const element = elementOf(target);
    if (!element || !seen(element)) return null;
    bring(element);
    if (cutOff(element)) return null;
    const r = element.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  };

  // Waiting for the page to draw.
  const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
  const frame = () =>
    new Promise<void>((done) => {
      view.requestAnimationFrame(() => done());
      setTimeout(done, 50);
    });
  const within = async (ms: number, check: () => boolean): Promise<boolean> => {
    const began = performance.now();
    do {
      await frame();
      if (check()) return true;
    } while (performance.now() - began < ms);
    return false;
  };
  const still = async (target: unknown) => {
    let was = '';
    for (const began = performance.now(); performance.now() - began < STILL_MS; ) {
      await sleep(80);
      const element = elementOf(target);
      const r = element?.getBoundingClientRect();
      const now = r ? [r.left, r.top, r.width, r.height].map(Math.round).join(' ') : '';
      if (now === was) return;
      was = now;
    }
  };

  // The app's panels.
  const holderOf = (node: DockNode, id: string): Group | null => (node.kind === 'group' ? (node.tabs.includes(id) ? node : null) : (holderOf(node.first, id) ?? holderOf(node.second, id)));
  const panelSeen = (id: string) => [...doc.querySelectorAll<HTMLElement>('.mg-view[data-view]')].some((one) => one.dataset.view === id && drawn(one));
  // Shown one thing at a time, opening a view that is not open would go to another page: that is never done.
  const mayOpen = (now: Shows, id: string): boolean =>
    Boolean(now.views?.list().some((one) => one.id === id)) && (now.places?.mode !== 'in-place' || Boolean(now.dock && holderOf(now.dock.root, id)));
  /** Shows a view's panel, unfolded and at its tab; whether there was anything to do. One that is shown is left alone. */
  const openPanel = async (id: string): Promise<boolean> => {
    const now = appNow();
    if (!now?.openView || !mayOpen(now, id) || panelSeen(id)) return false;
    now.openView(id);
    // Until a later moon glass than some pages have, openView did not unfold a folded group.
    const holder = now.dock && holderOf(now.dock.root, id);
    if (holder?.folded) now.foldGroup?.(holder.id, false, id);
    await within(DRAWN_MS, () => panelSeen(id));
    return true;
  };
  const panelRound = (element: Element) => element.closest<HTMLElement>('.mg-view[data-view]')?.dataset.view;
  const openSections = (element: Element): boolean => {
    let changed = false;
    for (let at = element; at.parentElement; at = at.parentElement) {
      const round = at.parentElement;
      if (round instanceof HTMLDetailsElement && !round.open && at.tagName !== 'SUMMARY') {
        round.open = true;
        changed = true;
      }
    }
    return changed;
  };
  /** A panel put away and shown over the middle goes again where what is pointed at lies under it. */
  const uncover = async (element: Element): Promise<boolean> => {
    const now = appNow();
    const over = doc.querySelector('.mg-part-over:not([hidden])');
    if (!now?.showAway || !now.shownAway || !over || over.contains(element)) return false;
    const r = element.getBoundingClientRect();
    const o = over.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (x < o.left || x > o.right || y < o.top || y > o.bottom) return false;
    now.showAway(null);
    await within(DRAWN_MS, () => !doc.querySelector('.mg-part-over:not([hidden])'));
    return true;
  };

  // Which view held what a selector found by trying them, for when it is asked for again.
  const held = new Map<string, string>();
  // Each ask to open is a turn; a search begun for an earlier one gives up.
  let turn = 0;
  /** Tries the views in turn for a selector that finds nothing, putting everything back after each that was not it. */
  const search = async (selector: string, mine: number): Promise<boolean> => {
    const now = appNow();
    if (!now?.views || !now.openView || !now.setDock || !now.dock) return false;
    const open = (id: string) => (holderOf(now.dock!.root, id) ? 1 : 0);
    const ids = now.views
      .list()
      .map((one) => one.id)
      // An id that begins with "/" is a place's address: opening it would go to another page.
      .filter((id) => !id.startsWith('/') && mayOpen(now, id) && !panelSeen(id))
      .sort((a, b) => Number(held.get(selector) === b) - Number(held.get(selector) === a) || open(b) - open(a));
    for (const began = performance.now(); ids.length && mine === turn && performance.now() - began < SEARCH_MS; ) {
      const id = ids.shift()!;
      const before = now.dock;
      const over = now.shownAway ?? null;
      await openPanel(id);
      if (await within(100, () => all(selector).length > 0)) {
        held.set(selector, id);
        return true;
      }
      // Written into the copy handed over, whose mark says this is a change of the dock and not another layout.
      now.setDock((was) => {
        const back = { ...was } as unknown as Record<string, unknown>;
        for (const key of Object.keys(back)) delete back[key];
        return Object.assign(back, before) as unknown as Dock;
      });
      if (now.showAway && (now.shownAway ?? null) !== over) now.showAway(over);
      await frame();
    }
    return false;
  };
  /** Brings what a target names into sight, opening what hides it. */
  const reveal = async (target: unknown, named: string | undefined, mine: number): Promise<void> => {
    if (typeof target !== 'string') return;
    let changed = false;
    let element = elementOf(target);
    if (!element || !seen(element)) {
      if (named) changed = await openPanel(named);
      element = elementOf(target);
      if (element && !seen(element)) {
        const id = panelRound(element);
        if (id) changed = (await openPanel(id)) || changed;
      }
      if (!element && !named) changed = await search(target, mine);
      element = elementOf(target);
      if (element) changed = openSections(element) || changed;
      if (changed) await within(DRAWN_MS, () => all(target).some(seen));
      element = elementOf(target);
    }
    if (!element || !seen(element)) return;
    if (await uncover(element)) changed = true;
    if (bring(element) || changed) await still(target);
  };

  const middle = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  // Moves and the release go to what was pressed, as a captured pointer's do.
  const pointer = (type: string, at: { x: number; y: number }, buttons: number, onto?: Element) => {
    const under = onto ?? doc.elementFromPoint(at.x, at.y) ?? doc.body;
    const init = { bubbles: true, cancelable: true, composed: true, clientX: at.x, clientY: at.y, button: 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    under.dispatchEvent(new PointerEvent(type, init));
    const mouse = { pointerdown: 'mousedown', pointermove: 'mousemove', pointerup: 'mouseup' }[type];
    if (mouse) under.dispatchEvent(new MouseEvent(mouse, init));
    return under;
  };
  const press = (box: Box) => {
    const at = middle(box);
    const under = pointer('pointerdown', at, 1);
    if (under instanceof HTMLElement) under.focus({ preventScroll: true });
    pointer('pointerup', at, 0, under);
    under.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: at.x, clientY: at.y, button: 0 }));
  };
  const type = (element: Element | null, words: string) => {
    const into = (element ?? doc.activeElement) as HTMLElement | null;
    if (!into) return 'There is nothing to type into.';
    into.focus({ preventScroll: true });
    if (into instanceof HTMLInputElement || into instanceof HTMLTextAreaElement) {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(into), 'value')?.set;
      for (const letter of words) {
        setter?.call(into, into.value + letter);
        into.dispatchEvent(new InputEvent('input', { bubbles: true, data: letter, inputType: 'insertText' }));
      }
      into.dispatchEvent(new Event('change', { bubbles: true }));
      return null;
    }
    if (into.isContentEditable) {
      into.textContent = (into.textContent ?? '') + words;
      into.dispatchEvent(new InputEvent('input', { bubbles: true, data: words, inputType: 'insertText' }));
      return null;
    }
    return 'The target takes no words: it is not a box to write in.';
  };
  const drag = (from: Box, to: Box) => {
    const a = middle(from);
    const b = middle(to);
    const down = pointer('pointerdown', a, 1);
    for (let i = 1; i <= 8; i += 1) pointer('pointermove', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 }, 1, down);
    pointer('pointerup', b, 0, down);
  };
  // A state is waited for until it can be seen: drawn, of any size. Its panel is opened first only where the step names
  // one, since the step may be waiting for the person to open it; when the time is up, what hides it is opened.
  const wait = async (until: string, ms: number, named: string | undefined): Promise<string | null> => {
    const mine = turn;
    const shown = () => all(until).some(drawn);
    const uncovered = async () => {
      const element = all(until)[0];
      const id = element && panelRound(element);
      if (id) await openPanel(id);
      if (element) openSections(element);
    };
    if (named) {
      await openPanel(named);
      await uncovered();
    }
    const came = await new Promise<boolean>((done) => {
      if (shown()) return done(true);
      const end = (how: boolean) => {
        watch.disconnect();
        clearInterval(looking);
        clearTimeout(late);
        done(how);
      };
      const look = () => shown() && end(true);
      const watch = new MutationObserver(look);
      watch.observe(doc.documentElement, { subtree: true, childList: true, attributes: true });
      // What a sheet shows by itself (a slide, a size the window gave it) changes nothing in the page to be heard.
      const looking = setInterval(look, 100);
      const late = setTimeout(() => end(false), ms);
    });
    if (came) return null;
    // The tour may have gone on meanwhile: then nothing is opened for it.
    if (mine === turn && all(until).length) {
      await uncovered();
      if (await within(DRAWN_MS * 2, shown)) return null;
    }
    const panel = named ? ` It is said to be in the panel “${titleOf(named)}”.` : '';
    return `The page did not show ${until} within ${Math.round(ms / 1000)} s.${panel}`;
  };
  const titleOf = (id: string) => appNow()?.views?.list().find((one) => one.id === id)?.title ?? id;
  const act = async (step: Record<string, unknown>): Promise<string | null> => {
    const does = step.do ?? 'point';
    if (does === 'wait') return wait(String(step.until ?? ''), 10000, typeof step.within === 'string' ? step.within : undefined);
    if (does === 'point') return null;
    const box = boxOf(step.target);
    if (!box) return `It could not find ${typeof step.target === 'string' ? step.target : 'its target'} on the page.`;
    if (does === 'press') press(box);
    else if (does === 'type') return type(elementOf(step.target), String(step.words ?? ''));
    else if (does === 'drag') {
      const to = boxOf(step.to);
      if (!to) return `It could not find where to drag to (${typeof step.to === 'string' ? step.to : 'a box'}).`;
      drag(box, to);
    }
    return null;
  };
  // Asks that open are done one after another, so that no search puts back what another has opened.
  let opening: Promise<void> = Promise.resolve();
  const heard = (event: MessageEvent) => {
    const asked = event.data;
    if (event.source !== parent || !plain(asked) || asked[word] !== 'tour' || 'box' in asked || 'done' in asked || 'problem' in asked || 'ready' in asked) return;
    // By this side alone: a page made with an older moon glass may have a side of its own in this word. That holds for
    // sides wired after this one, which is why `withTourScript` writes it ahead of the page's own scripts.
    event.stopImmediatePropagation();
    const answer = (said: Record<string, unknown>) => parent.postMessage({ [word]: 'tour', ...said }, '*');
    if (typeof asked.ask !== 'number') {
      // Written at the page's start, this side is there before the page is: it is ready once the page has been read.
      const ready = () => answer({ ready: true });
      if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ready, { once: true });
      else ready();
      return;
    }
    if ('find' in asked) {
      if (!plain(asked.open)) return answer({ ask: asked.ask, box: boxOf(asked.find) });
      const named = typeof asked.open.within === 'string' ? asked.open.within : undefined;
      turn += 1;
      const mine = turn;
      const found = () => {
        const box = boxOf(asked.find);
        answer({ ask: asked.ask, box, ...(!box && named ? { panel: titleOf(named) } : {}) });
      };
      // An app that throws as its panel is opened still has its target looked for.
      opening = opening.then(() => reveal(asked.find, named, mine)).then(found, found);
      return;
    }
    if (plain(asked.act)) {
      void act(asked.act).then(
        (problem) => answer(problem ? { ask: asked.ask, problem } : { ask: asked.ask, done: true }),
        (error: unknown) => answer({ ask: asked.ask, problem: `The step failed: ${error instanceof Error ? error.message : String(error)}` }),
      );
    }
  };
  view.addEventListener('message', heard, true);
  return () => view.removeEventListener('message', heard, true);
}

/** The page's side as a script to write into a page that cannot bundle it, in the word. */
export function tourScript(word: string): string {
  return `<script>(${bridgeTour.toString()})(${JSON.stringify(word).replace(/</g, '\\u003c')});</script>`;
}

/**
 * A page with the page's side written in at its start, ahead of its own scripts: of two sides in one word, the one wired
 * first answers, and a page made with an older moon glass carries an older one.
 */
export function withTourScript(html: string, word: string): string {
  return atPageStart(html, tourScript(word));
}
