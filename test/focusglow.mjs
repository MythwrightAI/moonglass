// Keyboard focus as a soft glow (moonglass-117, decision 0162), on the demo: each thing Tab reaches is drawn with the
// focus glow in the accent and no ring, or with a mark of its own; a part with a shadow of its own keeps it with the glow
// added; nothing Tab reaches is left looking as it does at rest. At the flat tier, and in forced colours, a plain ring.
//
//   node test/focusglow.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();
const STOPS = 80;

/** Opens the demo at `query` with the keyboard nowhere. */
async function opened(options, query) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, ...options });
  await page.goto(`${address}/${query}`);
  if (query.startsWith('templates/')) await page.waitForSelector('.tpl');
  else await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  return page;
}

/**
 * What the thing with the keyboard looks like with it and at rest: its ring, its shadow with the keyboard and without
 * (the keyboard taken away and given back, which a page whose last move was a key keeps as the keyboard's).
 */
const drawn = (page) =>
  page.evaluate(async () => {
    const one = document.activeElement;
    if (!one || one === document.body) return null;
    // A control eases into its look: read once what it eases is done.
    const settled = () => Promise.all(one.getAnimations().map((going) => going.finished.catch(() => {})));
    await settled();
    const style = getComputedStyle(one);
    const focused = { ring: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`, shadow: style.boxShadow, ground: style.backgroundColor, ink: style.color, border: style.borderColor, visible: one.matches(':focus-visible') };
    one.blur();
    await settled();
    const rest = getComputedStyle(one);
    const resting = { shadow: rest.boxShadow, ground: rest.backgroundColor, ink: rest.color, border: rest.borderColor };
    one.focus();
    await settled();
    const row = one.parentElement?.hasAttribute('data-glide-focus') && (one.hasAttribute('aria-selected') || one.hasAttribute('aria-checked')) ? one.parentElement : null;
    const mark = row ? getComputedStyle(row.querySelector(':scope > [data-glide]'), '::after').boxShadow : '';
    const name = `${one.tagName.toLowerCase()}.${String(one.className).split(' ')[0] || '?'}${one.textContent?.trim() ? ` "${one.textContent.trim().slice(0, 18)}"` : ''}`;
    return { name, focused, resting, mark };
  });

const GLOW = /0px 0px 10px 0px/;

try {
  // The demo at full: Tab along the page.
  const page = await opened({ colorScheme: 'dark' }, '?still&tier=full');
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const seen = new Map();
  for (let stop = 0; stop < STOPS; stop += 1) {
    await page.keyboard.press('Tab');
    const one = await drawn(page);
    if (one && !seen.has(one.name)) seen.set(one.name, one);
  }
  const all = [...seen.values()].filter((one) => one.focused.visible);
  const glowing = all.filter((one) => GLOW.test(one.focused.shadow) || /inset/.test(one.focused.shadow) || /inset/.test(one.mark));
  const ringed = all.filter((one) => !/rgba\(0, 0, 0, 0\)$/.test(one.focused.ring) && !one.focused.ring.startsWith('none'));
  const lost = all.filter((one) => {
    const same = one.focused.shadow === one.resting.shadow && one.focused.ground === one.resting.ground && one.focused.ink === one.resting.ink && one.focused.border === one.resting.border;
    const ring = !/rgba\(0, 0, 0, 0\)$/.test(one.focused.ring) && !one.focused.ring.startsWith('none') && !one.focused.ring.includes(' 0px ');
    return same && !ring && !/inset/.test(one.mark);
  });
  const accentRings = ringed.filter((one) => /solid 2px/.test(one.focused.ring) && GLOW.test(one.focused.shadow) === false && !/inset/.test(one.focused.shadow));
  said(all.length >= 15, `Tab reaches ${all.length} things on the demo, each read with the keyboard and at rest`);
  said(lost.length === 0, `nothing Tab reaches looks as it does at rest (${lost.map((one) => one.name).join(', ') || 'none'})`);
  said(accentRings.length === 0, `none is drawn with a 2 px ring in place of the glow (${accentRings.map((one) => `${one.name}: ${one.focused.ring}`).join(', ') || 'none'})`);
  said(glowing.length >= all.length / 2, `most are drawn with the focus glow in the accent (${glowing.length} of ${all.length}; the rest with marks of their own)`);
  const button = all.find((one) => one.name.startsWith('button.') && GLOW.test(one.focused.shadow));
  said(Boolean(button) && /rgba\(0, 0, 0, 0\)$/.test(button.focused.ring), `a button with the keyboard: no ring drawn (${button?.focused.ring}), a glow round it (${button?.focused.shadow.slice(0, 70)}…)`);
  const kept = all.filter((one) => one.resting.shadow !== 'none' && !one.mark);
  const dropped = kept.filter((one) => !one.resting.shadow.split(/,(?![^(]*\))/).every((layer) => one.focused.shadow.includes(layer.trim())));
  said(dropped.length === 0, `a part with a shadow of its own keeps it, the glow added (${kept.length} such: ${kept.map((one) => one.name).slice(0, 6).join(', ') || 'none'}; dropped: ${dropped.map((one) => `${one.name} ${one.resting.shadow} → ${one.focused.shadow}`).join('; ') || 'none'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();

  // At the flat tier, and in forced colours: a plain ring.
  for (const [what, options, query] of [
    ['at the flat tier', { colorScheme: 'dark' }, '?still&tier=flat'],
    ['in forced colours', { colorScheme: 'dark', forcedColors: 'active' }, '?still&tier=full'],
    ['in a light look', { colorScheme: 'light' }, 'templates/?t=image-editor&keep=0'],
  ]) {
    const other = await opened(options, query);
    let one = null;
    for (let stop = 0; stop < 12 && !(one?.name.startsWith('button.') && one.focused.visible); stop += 1) {
      await other.keyboard.press('Tab');
      one = await drawn(other);
    }
    const ring = one?.focused.ring ?? '';
    const light = what === 'in a light look' ? await other.evaluate(() => document.documentElement.hasAttribute('data-light')) : false;
    if (what === 'in a light look') said(light && GLOW.test(one?.focused.shadow ?? '') && /rgba\(0, 0, 0, 0\)$/.test(ring), `${what} (a template in the system look, light), the glow is drawn round a button too (${one?.name}: ${one?.focused.shadow.slice(0, 70)})`);
    else said(/^solid 2px /.test(ring) && !/rgba\(0, 0, 0, 0\)$/.test(ring), `${what}, a button with the keyboard has a plain ring (${one?.name}: ${ring})`);
    await other.close();
  }
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('focusglow'));
