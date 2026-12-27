// Keyboard focus as a soft glow (moonglass-117, decision 0162), on the demo: each thing Tab reaches is drawn with the
// focus glow in the accent and no ring, or with a mark of its own; a part with a shadow of its own keeps it with the glow
// added; nothing Tab reaches is left looking as it does at rest. At the flat tier, and in forced colours, a plain ring;
// round a canvas that draws, a plain ring and no blur (decision 0189). A panel's edge is the same with the keyboard in it,
// and a composer's field is marked by its caret alone (moonglass-201).
//
//   node test/focusglow.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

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
    const canvas = one.matches(':is(canvas:not([data-still]), :has(canvas:not([data-still])))');
    const caret = one.matches('.mg-composer-field'); // marked by its caret alone (moonglass-201)
    return { name, focused, resting, mark, canvas, caret };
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
    return same && !ring && !one.caret && !/inset/.test(one.mark);
  });
  // What holds a canvas that draws has its plain ring (decision 0189), held below.
  const accentRings = ringed.filter((one) => !one.canvas && /solid 2px/.test(one.focused.ring) && GLOW.test(one.focused.shadow) === false && !/inset/.test(one.focused.shadow));
  said(all.length >= 15, `Tab reaches ${all.length} things on the demo, each read with the keyboard and at rest`);
  said(lost.length === 0, `nothing Tab reaches looks as it does at rest (${lost.map((one) => one.name).join(', ') || 'none'})`);
  said(accentRings.length === 0, `none but what holds a canvas that draws is drawn with a 2 px ring in place of the glow (${accentRings.map((one) => `${one.name}: ${one.focused.ring}`).join(', ') || 'none'})`);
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

  // Round a canvas (decision 0189): a plain ring and no blur, whatever the part says of its own focus, on the kit's own
  // surfaces and on an app's plain holder; a canvas that is a picture leaves what holds it its glow.
  const canvases = await opened({ colorScheme: 'dark' }, '?still&tier=full');
  const round = [];
  for (const view of ['viewport', 'viewport3d', 'graph', 'model', 'atlas']) {
    await canvases.evaluate((view) => window.moonglassDemo.app.openView(view), view);
    await canvases.waitForFunction((view) => document.querySelector(`[data-view="${view}"] canvas`), view);
    await viewOpened(canvases);
    round.push(
      ...(await canvases.evaluate((view) => {
        const all = [...document.querySelectorAll(`[data-view="${view}"] :is([tabindex="0"], [data-navigable])`)].filter((one) => one.querySelector('canvas') && one.checkVisibility());
        return all.map((one) => {
          one.focus({ focusVisible: true });
          const style = getComputedStyle(one);
          return { view, name: String(one.className).split(' ')[0] || one.tagName, has: document.activeElement === one, ring: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`, shadow: style.boxShadow };
        });
      }, view)),
    );
  }
  const own = await canvases.evaluate(() => {
    const made = (still) => {
      const holder = Object.assign(document.createElement('div'), { tabIndex: 0 });
      const canvas = document.createElement('canvas');
      if (still) canvas.dataset.still = '';
      holder.append(canvas);
      document.body.append(holder);
      holder.focus({ focusVisible: true });
      const { outlineStyle, outlineWidth, boxShadow } = getComputedStyle(holder);
      holder.remove();
      return { ring: `${outlineStyle} ${outlineWidth}`, shadow: boxShadow };
    };
    return { live: made(false), still: made(true) };
  });
  const blurred = (shadow) => shadow.split(/,(?![^(]*\))/).some((one) => !/rgba\(0, 0, 0, 0\)/.test(one) && Number(/(?:-?[\d.]+px ){2}([\d.]+)px/.exec(one)?.[1] ?? 0) > 0);
  const wrong = round.filter((one) => !one.has || !/^solid 2px/.test(one.ring) || /rgba\(0, 0, 0, 0\)$/.test(one.ring) || blurred(one.shadow));
  said(round.length >= 5 && wrong.length === 0, `what holds a canvas has a plain ring and no blur (${round.map((one) => `${one.view}: ${one.name}`).join(', ')}${wrong.length ? `; not ${JSON.stringify(wrong)}` : ''})`);
  said(own.live.ring === 'solid 2px' && !blurred(own.live.shadow) && blurred(own.still.shadow), `so has an app's own holder, and one of a picture keeps the glow (${own.live.ring}; ${own.still.shadow.slice(0, 60)})`);
  await canvases.close();

  // A panel with the keyboard in it, and a flush composer's field (moonglass-201): no edge round the one, no frame or glow
  // round the other, its caret there.
  const quiet = await opened({ colorScheme: 'dark' }, '?still&tier=full');
  await quiet.evaluate(() => window.moonglassDemo.app.openView('guide'));
  const flush = '.mg-composer[data-look="flush"] .mg-composer-field';
  await quiet.waitForSelector(flush);
  await viewOpened(quiet);
  const edges = () =>
    quiet.evaluate(async (flush) => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const field = document.querySelector(flush);
      const group = field.closest('.mg-group');
      await Promise.all([field, group].flatMap((one) => one.getAnimations().map((going) => going.finished.catch(() => {}))));
      const [box, panel] = [getComputedStyle(field), getComputedStyle(group)];
      return { has: document.activeElement === field, ring: box.outlineStyle, glow: box.boxShadow, caret: box.caretColor, edge: panel.borderColor };
    }, flush);
  await quiet.evaluate(() => document.activeElement?.blur());
  const away = await edges();
  await quiet.keyboard.press('Shift');
  await quiet.focus(flush);
  const within = await edges();
  said(!away.has && within.has && within.edge === away.edge, `a panel's edge is the same with the keyboard in it (${away.edge}; ${within.edge})`);
  said(within.ring === 'none' && within.glow === 'none' && !/rgba\(0, 0, 0, 0\)/.test(within.caret), `a flush composer's field draws no ring (${within.ring}) and no glow (${within.glow}), its caret there`);
  await quiet.close();

  // Pointed at (moonglass-150), in an app with an accent of its own: a soft light outside a button in that accent, with no
  // line at its edge; a primary one's ground brighter and nothing more; the keyboard's glow told apart from both.
  const pointed = await opened({ colorScheme: 'dark' }, '?still&tier=full');
  await pointed.evaluate(() => {
    document.documentElement.style.setProperty('--mg-accent', 'rgb(255, 138, 61)');
    window.moonglassDemo.app.openView('tour');
  });
  await pointed.waitForSelector('[data-take-tour]');
  const look = async (selector, how) => {
    await pointed.mouse.move(2, 2);
    await pointed.evaluate(() => document.activeElement?.blur());
    if (how === 'hover') await pointed.hover(selector);
    if (how === 'focus') {
      await pointed.keyboard.press('Shift');
      await pointed.focus(selector);
    }
    return pointed.evaluate(async (selector) => {
      const one = document.querySelector(selector);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      await Promise.all(one.getAnimations().map((going) => going.finished.catch(() => {})));
      const style = getComputedStyle(one);
      return { shadow: style.boxShadow, border: style.borderColor, ground: style.backgroundColor, filter: style.filter };
    }, selector);
  };
  const LINE = /0px 0px 0px 1px/;
  const [plain, plainFocus] = [await look('[data-take-lights]', 'hover'), await look('[data-take-lights]', 'focus')];
  const orange = (shadow) => /(255,? 138,? 61|color\(srgb 1 0\.54)/.test(shadow);
  said(orange(plain.shadow) && !LINE.test(plain.shadow) && !/inset/.test(plain.shadow) && LINE.test(plainFocus.shadow), `a button pointed at has a soft light in the app's own accent and no line at its edge, where the keyboard's has one (${plain.shadow}; ${plainFocus.shadow.slice(0, 60)})`);
  const [rest, primary, primaryFocus] = [await look('[data-take-tour]', 'rest'), await look('[data-take-tour]', 'hover'), await look('[data-take-tour]', 'focus')];
  const bare = (shadow) => shadow === 'none' || /^rgba\(0, 0, 0, 0\)/.test(shadow);
  said(bare(primary.shadow) && primary.border === primary.ground && primary.ground === rest.ground && /brightness/.test(primary.filter) && !bare(primaryFocus.shadow), `a primary one brightens and nothing more (${primary.filter}, ${primary.shadow}), its edge in its own ground`);
  await pointed.close();

  const peek = await opened({ colorScheme: 'dark' }, '?still&tier=full');
  await peek.keyboard.press('Alt+r');
  await peek.click('.demo-places-peek[aria-label="Peek at Lyon Motors"]');
  const grip = peek.locator('.mg-peek-grip');
  await grip.evaluate((one) => one.style.setProperty('--mg-focus-ink', 'rgb(23, 145, 212)'));
  await peek.keyboard.press('Tab');
  await grip.focus();
  const marked = await grip.evaluate((one) => {
    const line = getComputedStyle(one, '::after');
    return one.matches(':focus-visible') && getComputedStyle(one).boxShadow === 'none' && line.width === '1px' && line.backgroundColor === 'rgb(23, 145, 212)';
  });
  said(marked, 'the peek edge has its own mark in the look’s focus ink');
  await peek.close();
  for (const tier of ['full', 'reduced']) {
    const search = await opened({}, '?still&tier=' + tier);
    await search.keyboard.press('Control+Shift+f');
    await search.locator('.mg-search-all input').fill('kind:order state:Painting gear');
    for (const key of ['Tab', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Tab', 'Tab']) {
      await search.keyboard.press(key);
      const { focused, resting, name } = await drawn(search);
      said(focused.visible && focused.shadow !== resting.shadow && (name.includes('×') || focused.shadow.includes('inset')), tier + ' search marks ' + name);
    }
    await search.close();
  }
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('focusglow'));
