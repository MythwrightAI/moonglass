// The Model (moonglass-126, M8), measured as Mythwright's client draws a model's stage (`views/modelview.tsx`,
// `files.css`): a bar 6 by 10 px in over a 1 px line with Reset view, Fit and Floor (pressed while it shows) and how large
// the model is and how many triangles it has at 12 px; the room under it on the page's ground, the model drawn by the
// three module's surface and asking for no frame while nothing moves; = by the keys drawing it nearer, 0 seeing it again
// as first seen; Floor by Space; a stage still reading and one that cannot draw saying so, its buttons not to be pressed.
// At flat the same. The shot `model-stage`.
//
//   node test/model.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('model', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-model';
const main = `${view} .demo-model-main`;

async function open(tier) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Model');
  await page.waitForSelector(`${main} .mg-model-stage[data-state="drawn"]`);
  // The view is given the keyboard a frame after it is drawn: waited for and let go, so the shot is the stage at rest.
  await page.waitForFunction((view) => Boolean(document.querySelector(view)?.closest('[data-view]')?.contains(document.activeElement)), view, { timeout: 5000 });
  await page.evaluate(() => document.activeElement?.blur());
  return { page, errors };
}

/** Waits for the model to come to rest: no frame asked for over half a second, after three's warm-up; the frames seen. */
async function rested(page) {
  for (let tries = 0; tries < 20; tries += 1) {
    const seen = await framesAsked(page, 500);
    if (seen.asked === 0) return true;
  }
  return false;
}

/** Where the model is seen from, as the demo's stage says it, to a centimetre. */
const picture = (page) => page.evaluate(() => (window.moonglassModel?.seenFrom() ?? []).map((one) => one.toFixed(2)).join(','));

for (const tier of ['full', 'flat']) {
  const { page, errors } = await open(tier);
  try {
    const path = await waitForBadge(page, `${main} .mg-three-badge`);
    const still = await rested(page);
    const at = await page.evaluate(([main, view]) => {
      const style = (one) => getComputedStyle(one);
      const bar = document.querySelector(`${main} .mg-model-bar`);
      const room = document.querySelector(`${main} .mg-model-room`);
      const size = bar.querySelector('.mg-model-size');
      const floor = [...bar.querySelectorAll('button')].find((one) => one.textContent === 'Floor');
      const small = [...document.querySelectorAll(`${view} .demo-model-small`)].map((one) => ({ said: one.querySelector('.mg-model-said')?.textContent, held: [...one.querySelectorAll('.mg-model-bar button')].every((button) => button.disabled), line: one.querySelector('.mg-model-size').textContent }));
      return {
        pad: `${style(bar).paddingTop} ${style(bar).paddingLeft}`,
        rule: `${style(bar).borderBottomWidth} ${style(bar).borderBottomStyle}`,
        buttons: [...bar.querySelectorAll('button')].map((one) => one.textContent),
        size: size.textContent,
        sizeAt: style(size).fontSize,
        floor: floor.getAttribute('aria-pressed'),
        room: room.getBoundingClientRect().height,
        canvas: Boolean(room.querySelector('canvas')),
        small,
      };
    }, [main, view]);
    said(at.pad === '6px 10px' && at.rule === '1px solid' && at.buttons.join() === 'Reset view,Fit,Floor' && at.floor === 'true', `${tier}: a bar ${at.pad} in over a ${at.rule} line with ${at.buttons.join(', ')}, the floor shown`);
    said(at.size === '4.2 × 1.65 × 2.06 m · 408 triangles' && at.sizeAt === '12px', `${tier}: how large it is and its triangles at ${at.sizeAt}: ${at.size}`);
    said(at.canvas && at.room > 300, `${tier}: the model drawn on ${path} in a room ${at.room} px tall`);
    said(still, `${tier}: at rest it asks for no frame`);
    said(at.small[0]?.said === 'Reading truck.glb' && at.small[0].held && at.small[0].line === 'glTF', `${tier}: a stage still reading says so, its buttons not to be pressed and its kind on its line`);
    said(at.small[1]?.said?.startsWith('tractor.glb cannot be drawn here') && at.small[1].held, `${tier}: a stage that cannot draw its model says why`);
    if (tier === 'full') await pictures.look(page, 'model-stage', { clip: await page.locator(`${main} .mg-model-bar`).boundingBox() });

    // By the keys: = draws it nearer, 0 sees it again as first seen; then it rests again.
    const first = await picture(page);
    await page.focus(`${main} .mg-model-canvas`);
    await page.keyboard.press('=');
    await rested(page);
    const nearer = await picture(page);
    await page.keyboard.press('0');
    await rested(page);
    const back = await picture(page);
    said(first !== '' && nearer !== first && back === first, `${tier}: = draws it nearer and 0 sees it again as first seen (${first} → ${nearer} → ${back})`);
    // Floor by Space, and back.
    await page.locator(`${main} .mg-model-bar button:text-is("Floor")`).focus();
    await page.keyboard.press('Space');
    const unpressed = await page.locator(`${main} .mg-model-bar button:text-is("Floor")`).getAttribute('aria-pressed');
    await page.keyboard.press('Space');
    const pressed = await page.locator(`${main} .mg-model-bar button:text-is("Floor")`).getAttribute('aria-pressed');
    said(unpressed === 'false' && pressed === 'true' && (await rested(page)), `${tier}: Floor by Space hides the floor and shows it again, and it rests after`);
    said(errors.length === 0, `${tier}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${tier}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('model'));
