// The page's side of a guided tour (moonglass-122, decision 0165; the protocol is in `tour.ts`): it hears its parent (or
// itself, where it is the top page playing its own tour), says where a target stands in its window, and performs a
// step: a press, words typed, a drag, a wait for a state. It reads only its own document and fetches nothing. Whole in
// itself (it names nothing outside its body), so `tourScript` can write it into a page that cannot bundle it.

/**
 * Wires the page's side in the host's word; returns what stops it. A target is a selector (the first element it finds)
 * or a box; an element out of sight is brought into it first. Events made here are not the person's own, so a page that
 * asks the browser whether an event was trusted will not take them; the kit's parts do not ask.
 */
export function bridgeTour(word: string): () => void {
  const doc = document;
  const view = window;
  const parent = view.parent;
  type Box = { x: number; y: number; width: number; height: number };
  const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
  const elementOf = (target: unknown): Element | null => {
    if (typeof target !== 'string') return null;
    try {
      return doc.querySelector(target);
    } catch {
      return null;
    }
  };
  const boxOf = (target: unknown): Box | null => {
    if (plain(target) && typeof target.x === 'number' && typeof target.y === 'number' && typeof target.width === 'number' && typeof target.height === 'number') return { x: target.x, y: target.y, width: target.width, height: target.height };
    const element = elementOf(target);
    if (!element) return null;
    const first = element.getBoundingClientRect();
    if (first.bottom < 0 || first.top > view.innerHeight || first.right < 0 || first.left > view.innerWidth) element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = element.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    return { x: r.left, y: r.top, width: r.width, height: r.height };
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
    const held = pointer('pointerdown', a, 1);
    for (let i = 1; i <= 8; i += 1) pointer('pointermove', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 }, 1, held);
    pointer('pointerup', b, 0, held);
  };
  const wait = (until: string, ms: number) =>
    new Promise<string | null>((done) => {
      const seen = () => {
        try {
          return doc.querySelector(until) !== null;
        } catch {
          return false;
        }
      };
      if (seen()) return done(null);
      const watch = new MutationObserver(() => {
        if (!seen()) return;
        watch.disconnect();
        clearTimeout(late);
        done(null);
      });
      watch.observe(doc.documentElement, { subtree: true, childList: true, attributes: true });
      const late = setTimeout(() => {
        watch.disconnect();
        done(`The page did not show ${until} within ${Math.round(ms / 1000)} s.`);
      }, ms);
    });
  const act = async (step: Record<string, unknown>): Promise<string | null> => {
    const does = step.do ?? 'point';
    if (does === 'wait') return wait(String(step.until ?? ''), 10000);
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
  const heard = (event: MessageEvent) => {
    const asked = event.data;
    if (event.source !== parent || !plain(asked) || asked[word] !== 'tour' || 'box' in asked || 'done' in asked || 'problem' in asked || 'ready' in asked) return;
    const answer = (said: Record<string, unknown>) => parent.postMessage({ [word]: 'tour', ...said }, '*');
    if (typeof asked.ask !== 'number') return answer({ ready: true });
    if ('find' in asked) return answer({ ask: asked.ask, box: boxOf(asked.find) });
    if (plain(asked.act)) {
      void act(asked.act).then(
        (problem) => answer(problem ? { ask: asked.ask, problem } : { ask: asked.ask, done: true }),
        (error: unknown) => answer({ ask: asked.ask, problem: `The step failed: ${error instanceof Error ? error.message : String(error)}` }),
      );
    }
  };
  view.addEventListener('message', heard);
  return () => view.removeEventListener('message', heard);
}

/** The page's side as a script to write into a page that cannot bundle it, in the word. */
export function tourScript(word: string): string {
  return `<script>(${bridgeTour.toString()})(${JSON.stringify(word).replace(/</g, '\\u003c')});</script>`;
}

/** A page with the page's side written in at its end. */
export function withTourScript(html: string, word: string): string {
  const at = html.toLowerCase().lastIndexOf('</body>');
  const script = tourScript(word);
  return at < 0 ? html + script : html.slice(0, at) + script + html.slice(at);
}
