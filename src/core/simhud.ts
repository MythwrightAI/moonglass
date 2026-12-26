// A page that is one picture with a few things round it, shown as that picture alone: it has the whole of its window, and what stood over
// and under it lies on it. The page is not rewritten. What is in it is marked, a sheet of ours lays out what is marked, and with the mark
// taken off it is as it was made. One that is more than that, words with pictures among them, is left as it is.

/** Run in the page before anything of it: it is sent there as it is written, so it uses nothing that is outside it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function hud(w: any, word: string): void {
  if (w.parent === w) return;
  const d = w.document;
  const root = d.documentElement;
  const frame = w.requestAnimationFrame.bind(w);
  const wait = w.setTimeout.bind(w);
  const now = w.performance.now.bind(w.performance);
  const PRESSED = 'button,a,input,select,textarea,label,summary,[role=button],[onclick]';
  /** Whether it can be shown so, whether it had to be laid out for it, and whether it is. */
  let able = false;
  let laid = false;
  let on = true;
  let about = '';
  /** What can be done in it, by the buttons its page has for that: they stand with what plays it, and are pressed from there. */
  const its: HTMLButtonElement[] = [];
  const named = (one: Element) => (one.textContent ?? '').replace(/\s+/g, ' ').trim() || (one.getAttribute('aria-label') ?? '').trim();

  const say = () => w.parent.postMessage({ [word]: 'hud', able, laid, on: able && on, about, buttons: its.map((one) => ({ name: named(one), off: one.disabled })) }, '*');
  const clear = (colour: string) => !colour || colour === 'transparent' || /, 0\)$/.test(colour);
  const wear = () => {
    root.toggleAttribute('data-mg-hud', laid && on);
    // It is told that its window is another, and draws for the room it has now.
    w.dispatchEvent(new w.Event('resize'));
  };
  const look = () => {
    if (able || !d.body) return;
    const size = (one: Element) => one.getBoundingClientRect();
    const all = [...d.querySelectorAll('canvas,svg')].filter((one) => !one.parentElement?.closest('svg')).map((one) => ({ one, at: size(one) }));
    all.sort((a, b) => b.at.width * b.at.height - a.at.width * a.at.height);
    const [most, next] = all;
    if (!most || most.at.width < 200 || most.at.height < 120) return;
    // Two pictures to look at, or much to read: a page, and not a picture.
    if (next && next.at.width * next.at.height > 0.25 * most.at.width * most.at.height) return;
    if ((d.body.innerText ?? '').length > 900) return;
    able = true;
    if (most.at.width >= 0.95 * w.innerWidth && most.at.height >= 0.9 * w.innerHeight && root.scrollHeight <= 1.05 * w.innerHeight) return;
    laid = true;
    let ground = '';
    for (let one = most.one; one; one = one.parentElement) ground ||= ((of) => (clear(of) ? '' : of))(one === most.one ? '' : w.getComputedStyle(one).backgroundColor);
    const words: string[] = [];
    const long = (one: Element) => (one.textContent ?? '').trim().length > 70 && !one.querySelector(PRESSED);
    for (let way = most.one; way !== d.body; way = way.parentElement) {
      const round = way.parentElement;
      round.setAttribute('data-mg-way', '');
      let after = false;
      let first = true;
      for (const one of [...round.children]) {
        if (one === way) {
          after = true;
          continue;
        }
        if (/^(SCRIPT|STYLE|LINK|META|TITLE|TEMPLATE|DIALOG)$/.test(one.tagName) || /^(absolute|fixed)$/.test(w.getComputedStyle(one).position)) continue;
        one.setAttribute('data-mg-over', after && first ? 'first' : '');
        if (after) first = false;
        for (const each of one.matches('button,select') ? [one] : [...one.querySelectorAll('button,select')]) {
          // What plays it has these already: to hold it, to begin again, how fast.
          const again = each.tagName === 'SELECT' ? [...each.options].every((of) => /^[\d.]+ ?[×x]$/.test(named(of))) : /^(\W*)(pause|restart|reset|replay|start again|start over|[\d.]+ ?[×x])(\W*)$/i.test(named(each));
          const moved = !again && each.tagName === 'BUTTON' && its.length < 6 && named(each).length > 0 && named(each).length < 24;
          if (moved) its.push(each);
          if (again || moved) each.setAttribute('data-mg-own', '');
        }
        // How it is played is told when it is asked for, and does not lie on the picture.
        for (const each of [one, ...one.querySelectorAll('p,li,small,figcaption')]) if (long(each) && !each.closest('[data-mg-about]') && (each !== one || /^(P|SMALL|FIGCAPTION|UL|OL)$/.test(each.tagName))) each.setAttribute('data-mg-about', ''), words.push((each.textContent ?? '').replace(/\s+/g, ' ').trim());
      }
    }
    about = words.join('\n\n').slice(0, 1500);
    most.one.setAttribute('data-mg-stage', '');
    root.style.setProperty('--mg-wide', String(most.at.width / most.at.height));
    root.style.setProperty('--mg-ground', ground || 'transparent');
    const sheet = d.createElement('style');
    const here = 'html[data-mg-hud]';
    sheet.textContent = `
${here}, ${here} body { height: 100% !important; margin: 0 !important; overflow: hidden !important; background-color: var(--mg-ground) !important; }
${here} [data-mg-way] { position: static !important; display: flex !important; flex: 1 1 0 !important; flex-flow: column nowrap !important; align-items: stretch !important; justify-content: flex-start !important; gap: 6px !important; box-sizing: border-box !important; width: auto !important; min-width: 0 !important; max-width: none !important; height: auto !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; border: 0 !important; box-shadow: none !important; transform: none !important; filter: none !important; backdrop-filter: none !important; contain: none !important; pointer-events: none !important; }
${here} [data-mg-way]:not(body) { background: none !important; }
${here} body[data-mg-way] { height: 100% !important; padding: 12px 16px calc(var(--mg-room, 0px) + 12px) !important; }
${here} [data-mg-stage] { position: fixed !important; inset: 0 !important; z-index: 0 !important; width: min(100vw, calc(100vh * var(--mg-wide))) !important; min-width: 0 !important; max-width: none !important; height: min(100vh, calc(100vw / var(--mg-wide))) !important; min-height: 0 !important; max-height: none !important; margin: auto !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; transform: none !important; pointer-events: auto !important; }
${here} [data-mg-over] { position: relative !important; z-index: 1 !important; flex: none !important; max-width: none !important; margin-block: 0 !important; pointer-events: none !important; }
${here} [data-mg-over='first'] { margin-top: auto !important; }
${here} [data-mg-over]:is(${PRESSED}), ${here} [data-mg-over] :is(${PRESSED}) { pointer-events: auto !important; }
${here} :is([data-mg-about], [data-mg-own]) { display: none !important; }`;
    d.head.append(sheet);
    // A button that says something else now, or may not be pressed for a while, says so there too.
    const heard = new w.MutationObserver(say);
    for (const one of its) heard.observe(one, { attributes: true, attributeFilter: ['disabled', 'aria-label'], childList: true, characterData: true, subtree: true });
    wear();
  };
  const looked = () => {
    look();
    say();
  };
  w.addEventListener('load', () => {
    frame(() => frame(looked));
    // A picture that is made by the page as it runs may come a little after it.
    wait(() => !able && looked(), 700);
  });
  let told = -1000;
  // Games can use H without cancelling it. Leave letters to the game and reserve F8 for layout here.
  w.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!laid || e.key !== 'F8' || e.shiftKey || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented ||
        (e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')) return;
    on = !on;
    wear();
    say();
  });
  const near = () => {
    if (now() - told < 200) return;
    told = now();
    w.parent.postMessage({ [word]: 'near' }, '*');
  };
  w.addEventListener('pointermove', near, { passive: true, capture: true });
  w.addEventListener('pointerdown', near, { passive: true, capture: true });
  w.addEventListener('message', ({ source, data }: { source: unknown; data: Record<string, unknown> | null }) => {
    if (source !== w.parent || !data || data[word] !== 'hud') return;
    if (typeof data.room === 'number') root.style.setProperty('--mg-room', `${data.room}px`);
    if (typeof data.press === 'number') its[data.press]?.click();
    if (typeof data.on === 'boolean' && data.on !== on) {
      on = data.on;
      if (laid) wear();
    }
    say();
  });
}

/** How a page is shown, as it said. */
export interface Hud {
  able: boolean;
  laid: boolean;
  on: boolean;
  about: string;
  buttons: { name: string; off: boolean }[];
}

/** What a page said of how it is shown; null where that is not what it said. */
export function hudHeard(data: unknown, word: string): Hud | null {
  if (!data || typeof data !== 'object') return null;
  const said = data as Record<string, unknown>;
  if (said[word] !== 'hud') return null;
  const buttons = (Array.isArray(said.buttons) ? said.buttons.slice(0, 6) : []).map((one) => ({ name: typeof one?.name === 'string' ? one.name.slice(0, 24) : '', off: one?.off === true }));
  return { buttons, able: said.able === true, laid: said.laid === true, on: said.on === true, about: typeof said.about === 'string' ? said.about.slice(0, 1500) : '' };
}
