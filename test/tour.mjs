// A guided tour played over a page in its frame (moonglass-122, decision 0165): the demo's Tour frames the image editor
// in a frame of no origin and plays a tour over it through the frame's messages. Take the tour: the card says its first
// step with its count, the keyboard on it; → and Enter go on, ← back, Space pauses (nothing goes on by itself while
// paused) and plays again, the next step goes on by itself at the pace; a step's target lit over the frame where the
// page says it stands, the pointer on it, a press done in the page (the Lasso chosen, the History tab shown), a step
// that waits for the page holding for the person, a drag of the panels' edge done in the page, words typed into the
// search of commands, Esc leaving it said "Left at step 11"; by the pointer, Next to the end said "Done at step 11"; at full, reduced and flat, and with reduced
// motion the pointer where it goes at once. A page with no answer refused in a sentence. Nothing fetched by the frame
// beyond its own page. The shot `tour-step`.
//
//   node test/tour.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('tour', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-guided';

async function open(tier, motion = 'no-preference') {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const fetched = [];
  page.on('request', (request) => request.frame() !== page.mainFrame() && !request.url().endsWith('/tourpage.html') && !request.url().startsWith('data:') && fetched.push(request.url()));
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('Open view: Tour');
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Tour', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await viewOpened(page);
  await page.waitForSelector(`${view} iframe`);
  const frame = await waitFrame(page);
  await frame.waitForSelector('.ic-host[data-view]', { timeout: 10000 });
  return { page, frame, errors, fetched };
}

async function waitFrame(page) {
  for (let i = 0; i < 100; i += 1) {
    const found = page.frames().find((one) => one.url().endsWith('/tourpage.html'));
    if (found) return found;
    await page.waitForEvent('frameattached', { timeout: 200 }).catch(() => null);
  }
  throw new Error('The Tour never framed its page.');
}

/**
 * The tour at step `n` with the step done and the keyboard on its card (moonglass-128): a key pressed before then could go
 * into the page's frame, where a press the step made gave it, and not be the tour's.
 */
const stepIs = (page, n) =>
  page.waitForFunction(
    (n) => {
      const tour = document.querySelector('.mg-tour');
      return tour?.dataset.tourStep === String(n) && tour.dataset.tourSettled === String(n) && Boolean(tour.querySelector('.mg-tour-card')?.contains(document.activeElement));
    },
    n,
    { timeout: 8000 },
  );
const card = (page) =>
  page.evaluate(() => {
    const one = document.querySelector('.mg-tour-card');
    return one ? { count: one.querySelector('[data-tour-count]').textContent, title: one.querySelector('.mg-tour-title').textContent, focused: one === document.activeElement, problem: one.querySelector('.mg-tour-problem')?.textContent ?? null } : null;
  });
/** The lit box on the page, and where the frame's page says the selector stands, on the page. */
const litAgainst = async (page, frame, selector) => {
  const lit = await page.evaluate(() => {
    const one = document.querySelector('.mg-tour-light')?.getBoundingClientRect();
    return one ? { x: one.left + 4, y: one.top + 4, width: one.width - 8, height: one.height - 8 } : null;
  });
  const inFrame = await frame.evaluate((selector) => {
    const r = document.querySelector(selector).getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }, selector);
  const at = await page.evaluate(() => {
    const f = document.querySelector('.demo-guided-frame');
    const r = f.getBoundingClientRect();
    return { x: r.left + f.clientLeft, y: r.top + f.clientTop };
  });
  return { lit, there: { x: inFrame.x + at.x, y: inFrame.y + at.y, width: inFrame.width, height: inFrame.height } };
};
const near = (a, b) => a && b && ['x', 'y', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) <= 1);
/** The light and the pointer where they were going: no transition or animation of theirs left running. */
const settled = (page) => page.waitForFunction(() => [...document.querySelectorAll('.mg-tour-light, .mg-tour-pointer')].every((one) => one.getAnimations({ subtree: true }).length === 0), null, { timeout: 5000 });

async function keysRound(tier, motion) {
  const at = `at ${tier}${motion === 'reduce' ? ' with reduced motion' : ''}`;
  const { page, frame, errors, fetched } = await open(tier, motion);
  await page.click('[data-take-tour]');
  await stepIs(page, 0);
  const first = await card(page);
  said(first?.count === '1 of 11' && first.title === 'The image editor' && first.focused, `${at}, Take the tour says its first step (${first?.count}, ${first?.title}) with the keyboard on its card`);

  // Space pauses: nothing goes on by itself; Space again plays.
  await page.keyboard.press('Space');
  await page.waitForSelector('.mg-tour-paused');
  const paused = await page.evaluate(() => document.querySelector('.mg-tour-paused')?.textContent);
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 1);
  await page.waitForSelector('.mg-tour-light');
  await settled(page);
  const tools = await litAgainst(page, frame, '.tpl-tools');
  if (tier === 'full' && motion !== 'reduce') await pictures.look(page, 'tour-step');
  said(paused === 'Paused' && near(tools.lit, tools.there), `${at}, Space pauses it, and → goes on to the tools, lit where the page says they stand (${Math.round(tools.lit?.x)}, ${Math.round(tools.lit?.y)})`);
  await page.keyboard.press('ArrowLeft');
  await stepIs(page, 0);
  await page.keyboard.press('Enter');
  await stepIs(page, 1);
  said(true, `${at}, ← goes back a step and Enter on again`);

  // A press done in the page: the Lasso chosen.
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 2);
  await frame.waitForFunction(() => document.querySelector('.mg-tool[aria-pressed="true"]')?.getAttribute('aria-label') === 'Lasso', null, { timeout: 5000 });
  const pointer = await page.evaluate(() => {
    const one = document.querySelector('.mg-tour-pointer');
    return one ? one.style.transform : '';
  });
  said(pointer.includes('translate('), `${at}, the pointer goes to the Lasso and presses it: the page's tool is the Lasso`);
  if (motion === 'reduce' || tier !== 'full') {
    const glides = await page.evaluate(() => document.querySelector('.mg-tour')?.dataset.glides === undefined && getComputedStyle(document.querySelector('.mg-tour-pointer')).transitionDuration.split(',').every((one) => parseFloat(one) === 0));
    said(glides, `${at}, the pointer and the light are where they go at once`);
  }

  // Played again with Space, the next step goes on by itself at the pace.
  await page.keyboard.press('Space');
  await stepIs(page, 3);
  said(true, `${at}, played again, it goes on by itself to the tool's options`);
  await page.keyboard.press('Space');

  // A press on a tab, then a step that waits for the page and holds for the person.
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 4);
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 5);
  await frame.waitForSelector('#view-history:not([hidden])', { timeout: 5000 });
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 6);
  const holding = await card(page);
  said(holding.title === 'Every change is a step' && !holding.problem, `${at}, the History tab pressed in the page, and the next step waits for it to show, holding for the person`);

  // The drag: the panels' edge carried in the page.
  const widthWas = await frame.evaluate(() => document.querySelector('[data-group="main"]').getBoundingClientRect().width);
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 7);
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 8);
  await frame.waitForFunction((was) => document.querySelector('[data-group="main"]').getBoundingClientRect().width < was - 100, widthWas, { timeout: 5000 });
  said(true, `${at}, the drag step carries the panels' edge in the page, over the canvas`);

  // A press on Search commands, then words typed into its field, in the page.
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 9);
  await frame.waitForSelector('.mg-palette-field', { timeout: 5000 });
  await page.keyboard.press('ArrowRight');
  await stepIs(page, 10);
  await frame.waitForFunction(() => document.querySelector('.mg-palette-field')?.value === 'zoom', null, { timeout: 5000 });
  said(true, `${at}, Search commands pressed in the page and "zoom" typed into its field`);

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('[data-tour-said]')?.textContent !== '', null, { timeout: 5000 });
  const left = await page.locator('[data-tour-said]').textContent();
  said(left === 'Left at step 11', `${at}, Esc leaves it, and the app is told where (${left})`);
  said(errors.length === 0 && fetched.length === 0, `${at}, no error, and the frame fetched nothing beyond its page${errors.length ? `: ${errors.join('; ')}` : ''}${fetched.length ? `: ${fetched.join(', ')}` : ''}`);
  await page.close();
}

try {
  await keysRound('full', 'no-preference');
  await keysRound('reduced', 'no-preference');
  await keysRound('flat', 'reduce');

  // By the pointer, to the end.
  {
    const { page, errors } = await open('full');
    await page.click('[data-take-tour]');
    await stepIs(page, 0);
    for (let n = 0; n < 11; n += 1) {
      await stepIs(page, n);
      await page.click('.mg-tour-card .mg-button.primary');
    }
    await page.waitForFunction(() => document.querySelector('[data-tour-said]')?.textContent !== '', null, { timeout: 5000 });
    const done = await page.locator('[data-tour-said]').textContent();
    said(done === 'Done at step 11', `by the pointer, Next to the last and Done ends it, the app told (${done})`);
    said(errors.length === 0, 'by the pointer, no error');

    // A page that does not answer is refused in a sentence.
    await page.evaluate(() => {
      const frame = document.querySelector('.demo-guided-frame');
      frame.removeAttribute('src');
      frame.srcdoc = '<!doctype html><p>No tour here</p>';
    });
    await page.waitForFunction(() => document.querySelector('.demo-guided-frame').contentWindow && true);
    await page.click('[data-take-tour]');
    await page.waitForFunction(() => document.querySelector('[data-tour-said]')?.textContent.includes('did not answer'), null, { timeout: 8000 });
    const refused = await page.locator('[data-tour-said]').textContent();
    said(/did not answer the tour's hello .* no tour can be played over it\./.test(refused), `a page with no answer is refused in a sentence ("${refused}")`);
    await page.close();
  }
} catch (error) {
  said(false, `the check ran to its end: ${error.stack ?? error}`);
} finally {
  await browser.close();
}
process.exit(end('tour'));
