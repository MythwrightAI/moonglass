// What can be told wrong of a panel by looking at its page (moonglass-159): what stands out of it, what is cut short with
// nothing that says it whole, what is pressed and cannot be reached by the keyboard, and what has no name.

/** What hears a press, as the page's head kept it (`page.html`), before any script of the panel's. */
const hears = () => (window as unknown as { pressed?: Set<Element> }).pressed ?? new Set<Element>();

/** What is worked by the keyboard, by what it says it is. A tab, an option or a menu's line may be reached by its neighbour. */
const WORKED = '[role="button"], [role="link"], [role="slider"], [role="checkbox"], [role="switch"], [role="spinbutton"], [role="textbox"], [role="combobox"]';
const OWN = 'a[href], button, input, select, textarea, summary, [contenteditable="true"]';
/** It may have the keyboard. `[tabindex]` would find an SVG's `tabIndex` too, which the page does not know. */
const reachable = (one: Element) => one.matches(OWN) || one.hasAttribute('tabindex');
const shown = (one: Element) => (one.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true) && one.getClientRects().length > 0 && !one.closest('[inert], [aria-hidden="true"]');

/** An element as a person finds it: its words, or its name, and its class. */
export function called(one: Element): string {
  const words = (one.getAttribute('aria-label') || one.textContent || (one as HTMLInputElement).placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const own = typeof one.className === 'string' ? one.className.split(' ').filter(Boolean).slice(0, 2).join('.') : '';
  return `${one.tagName.toLowerCase()}${own ? `.${own}` : ''}${words ? ` "${words}"` : ''}`;
}

/** Its name as one who cannot see it is told it. */
function nameOf(one: Element): string {
  const by = one.getAttribute('aria-labelledby');
  const said = by?.split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
  const labels = (one as HTMLInputElement).labels;
  const field = /^(INPUT|SELECT|TEXTAREA)$/.test(one.tagName);
  return (said || one.getAttribute('aria-label') || (labels && [...labels].map((label) => label.textContent).join(' ')) || (field ? '' : one.textContent) || one.querySelector('img[alt]')?.getAttribute('alt') || one.getAttribute('title') || '').trim();
}

/** The box what is inside is cut at, or scrolled in: the nearest round it that hides what is past it. */
function heldBy(one: Element, root: Element): Element | null {
  for (let up = one.parentElement; up && up !== root.parentElement; up = up.parentElement) if (getComputedStyle(up).overflowX !== 'visible') return up;
  return null;
}

/** How far an element's own words go past where they can be seen, in pixels: the words', and not a handle's laid over its edge. */
function wordsPast(one: Element): number {
  const box = one.getBoundingClientRect();
  const range = document.createRange();
  let past = 0;
  for (const node of one.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) past = Math.max(past, rect.right - box.right, box.left - rect.left);
  }
  return past;
}

export interface Seen {
  out: string[];
  cut: string[];
  unreached: string[];
  unnamed: string[];
  /** How many things Tab goes to. */
  stops: number;
}

export function examined(root: HTMLElement): Seen {
  const all = [...root.querySelectorAll('*')].filter(shown);
  const seen: Seen = { out: [], cut: [], unreached: [], unnamed: [], stops: 0 };
  const wide = document.documentElement.clientWidth;
  for (const one of all) {
    const style = getComputedStyle(one);
    const box = one.getBoundingClientRect();
    // Past the page, or past the box that hides it: what is scrolled in is there to be come to.
    const held = heldBy(one, root);
    const at = held?.getBoundingClientRect() ?? { left: 0, right: wide };
    const past = Math.max(box.right - at.right, at.left - box.left);
    // A handle dragged to widen something stands over its edge, half on either side.
    if (box.width > 1 && past > 1 && one.getAttribute('role') !== 'separator' && !(held && /auto|scroll/.test(getComputedStyle(held).overflowX))) seen.out.push(`${called(one)}, ${Math.round(past)} px`);
    const words = [...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    const hides = style.overflowX === 'hidden' || style.overflowX === 'clip';
    if (words && hides && wordsPast(one) > 1 && box.width > 1 && !one.closest('[data-tip], [title]')) seen.cut.push(called(one));
    const reached = reachable(one) && (one as HTMLButtonElement).disabled !== true;
    if (reached && (one as HTMLElement).tabIndex >= 0) seen.stops += 1;
    if (reached && !nameOf(one)) seen.unnamed.push(called(one));
    // On an element of an SVG Preact writes `tabIndex` as it stands, and the page does not know it: `tabindex` there.
    if (!reached && one.matches(WORKED) && (one as HTMLElement).tabIndex < 0 && one.getAttribute('aria-disabled') !== 'true') seen.unreached.push(`${called(one)}, a ${one.getAttribute('role')}${[...one.attributes].some((each) => each.name === 'tabIndex') ? ' (write tabindex, all small, on an element of an SVG)' : ''}`);
  }
  for (const one of hears()) {
    if (!root.contains(one) || one === root || !shown(one) || reachable(one) || one.matches('label')) continue;
    // A list that hears its lines' presses, and what stands inside a button, are reached by those.
    if ([...one.querySelectorAll('*')].some(reachable)) continue;
    let up = one.parentElement;
    while (up && up !== root && !(reachable(up) && up.tabIndex >= 0)) up = up.parentElement;
    if (up && up !== root) continue;
    seen.unreached.push(called(one));
  }
  for (const key of ['out', 'cut', 'unreached', 'unnamed'] as const) seen[key] = [...new Set(seen[key])].slice(0, 8);
  return seen;
}
