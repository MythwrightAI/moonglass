// The backdrop's controls (decision 0179). On the demo's main page: Alt+Shift+B opens them and shuts them, and no list
// says so (the palette, the shortcuts sheet, the Hotkeys page); with no backdrop drawn they say so and turn it on. On the
// backdrop's own page: a change shows at once on the layer, kept across a reload where the app keeps it, and Reset gives
// the app's own again; what is offered goes by the scene; not while a field has the keyboard; moved by the head and by Alt
// and the arrows, never out of the window; with motion off it says so and turns it on; the figures read only while it is
// open; the shot `backdrop-controls`.
//
//   node test/backdropcontrols.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('backdropcontrols', said);
const browser = await launch();
const panel = '.mg-backdrop-controls:not([data-presence="leaving"])';
const until = async (page, check, ms = 5000) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(40)) if (await check()) return true;
  return check();
};
const pick = async (page, which, name) => {
  await page.click(`#mg-backdrop-${which}`);
  await page.click(`[role="option"]:has-text("${name}")`);
};
const count = (page) => page.locator(panel).count();
async function sliders(page, names) {
  for (const name of names) {
    const slider = page.getByRole('slider', { name, exact: true });
    said((await slider.count()) === 1, `one slider has the accessible name “${name}”`);
  }
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');

  await sliders(page, ['speed']);
  await page.getByRole('tab', { name: 'Effect chain' }).click();
  await viewOpened(page);
  await sliders(page, ['exposure', 'blur', 'vignette']);

  // No list says it.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette input');
  await page.keyboard.type('backdrop');
  const inPalette = await page.locator('.mg-palette li').allInnerTexts();
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.moonglassDemo.app.run('help.shortcuts'));
  const sheet = await page.waitForSelector('.mg-sheet').then((one) => one.innerText());
  await page.keyboard.press('Escape');
  await until(page, async () => (await page.locator('.mg-sheet').count()) === 0);
  const known = await page.evaluate(() => window.moonglassDemo.app.commands.has('backdrop.controls'));
  said(known && !inPalette.some((one) => /controls/i.test(one)) && !/backdrop/i.test(sheet), `it is a command neither the palette nor the shortcuts sheet says (${inPalette.join('; ') || 'nothing found'})`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+B');
  await page.waitForSelector(panel);
  // Given a frame later, as it is drawn.
  await until(page, () => page.evaluate((panel) => document.activeElement === document.querySelector(panel), panel));
  const lit = await page.evaluate((panel) => {
    const one = document.activeElement;
    return { on: one === document.querySelector(panel), line: getComputedStyle(one).outlineStyle, within: document.querySelectorAll(`${panel} :focus`).length };
  }, panel);
  said(lit.on && lit.line === 'none' && lit.within === 0, `opened by its keys, the panel has the keyboard and no control of it is lit (${JSON.stringify(lit)})`);
  const none = await page.locator(`${panel} .mg-backdrop-off`).innerText();
  said(/No backdrop is drawn here/.test(none), `with no backdrop drawn it says so ("${none.replace(/\s+/g, ' ')}")`);
  await page.click(`${panel} button:has-text("Turn it on")`);
  said(await until(page, async () => (await page.locator('canvas.mg-backdrop-layer').count()) === 1 && (await page.locator('#mg-backdrop-palette').count()) === 1), 'and turns it on, with what that scene has to change');

  // Kept on this machine, and drawn so again.
  await pick(page, 'palette', 'Autumn');
  await page.locator('[data-knob="density"] input').focus();
  await page.keyboard.press('End');
  const kept = await page.evaluate(() => localStorage.getItem('moonglass-backdrop'));
  await page.keyboard.press('Alt+Shift+B');
  said(await until(page, async () => (await count(page)) === 0), 'the same keys shut it, from a slider of its own');
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.keyboard.press('Alt+Shift+B');
  await page.click(`${panel} button:has-text("Turn it on")`);
  await page.waitForSelector('#mg-backdrop-palette');
  const again = [await page.innerText('#mg-backdrop-palette'), await page.innerText('[data-knob="density"] output')];
  said(again[0].trim() === 'Autumn' && again[1] === '3.0', `what was changed is there after a reload (${again.map((one) => one.trim()).join(', ')}; ${kept})`);
  await page.click(`${panel} .mg-backdrop-reset`);
  const reset = [await page.innerText('#mg-backdrop-palette'), await page.innerText('[data-knob="density"] output'), await page.evaluate(() => localStorage.getItem('moonglass-backdrop')), await page.locator(`${panel} .mg-backdrop-reset`).isDisabled()];
  said(reset[0].trim() === 'Cherry' && reset[1] === '1.0' && reset[2] === null && reset[3], `Reset gives the app's own again and keeps nothing (${reset.map((one) => String(one).trim()).join(', ')})`);
  await page.keyboard.press('Escape');
  said(await until(page, async () => (await count(page)) === 0), 'Esc shuts it');

  // Not while a field has the keyboard.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette input');
  await page.keyboard.press('Alt+Shift+B');
  await page.waitForTimeout(200);
  said((await count(page)) === 0, 'with the keyboard in a field the keys do nothing');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await context.close();

  // On a backdrop: at once on the layer, and by the scene.
  const drawn = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await drawn.goto(`${address}/flowers/?seed=4&restafter=600000`);
  const stats = () => drawn.evaluate(() => window.moonglassBubbles.stats());
  await drawn.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 5, null, { timeout: 30000 });
  const rows = () => drawn.locator(`${panel} [data-knob]`).evaluateAll((all) => all.map((one) => one.dataset.knob).join(' '));
  const apart = await drawn.locator(`${panel} .mg-backdrop-knob`).evaluateAll((all) =>
    all.filter((one) => {
      const [name, slider, figure] = [...one.children].map((each) => each.getBoundingClientRect());
      const middle = (box) => box.top + box.height / 2;
      return !(name.right <= slider.left && slider.right <= figure.left && Math.abs(middle(name) - middle(slider)) < 3 && Math.abs(middle(figure) - middle(slider)) < 3);
    }).length,
  );
  const type = await drawn.evaluate((panel) => [...new Set([...document.querySelectorAll(`${panel}, ${panel} output, ${panel} .mg-backdrop-figures`)].map((one) => getComputedStyle(one).fontFamily))].length, panel);
  said(type === 1, `its figures are in the panel's own type (${type} in all)`);
  said(apart === 0, `each slider stands on one line between its name and its figure (${apart} do not)`);
  const ofFlowers = [await rows(), await drawn.locator('#mg-backdrop-palette').count()];
  await sliders(drawn, ['Density', 'Speed', 'Wind']);
  await drawn.mouse.move(2, 2);
  await pictures.look(drawn, 'backdrop-controls', { clip: await drawn.locator(panel).boundingBox(), mask: ['canvas', '.mg-backdrop-figures'] });
  await pick(drawn, 'scene', 'Bubbles');
  const swapped = await until(drawn, async () => (await stats()).scene === 'bubbles');
  const ofBubbles = [await rows(), await drawn.locator('#mg-backdrop-palette').count()];
  await sliders(drawn, ['Density', 'Speed', 'Hue']);
  said(swapped && ofFlowers.join() === 'density speed wind,1' && ofBubbles.join() === 'density speed hue,0', `another scene is drawn at once, and what is offered goes by it (${ofFlowers[0]} with a palette; ${ofBubbles[0]} with none)`);
  // It is drawn at the app's tier, always: the panel offers none.
  said((await drawn.locator(`${panel} #mg-backdrop-tier`).count()) === 0 && !/tier/i.test(await drawn.locator(panel).innerText()), 'it offers no tier');
  said(await until(drawn, async () => /^\S.* · \d+ fps · [\d.]+ ms · \d+ bubbles$/.test(await drawn.innerText('.mg-backdrop-figures'))), `its figures are at its foot ("${await drawn.innerText('.mg-backdrop-figures')}")`);

  // Moved by its head and by the keys, kept in the window.
  const box = () => drawn.locator(panel).boundingBox();
  const from = await box();
  await drawn.mouse.move(from.x + 60, from.y + 14);
  await drawn.mouse.down();
  await drawn.mouse.move(from.x - 240, from.y - 186, { steps: 4 });
  await drawn.mouse.up();
  const moved = await box();
  await drawn.focus('#mg-backdrop-scene');
  for (let n = 0; n < 12; n += 1) await drawn.keyboard.press('Alt+Shift+ArrowRight');
  const edge = await box();
  said(Math.round(from.x - moved.x) === 300 && Math.round(from.y - moved.y) === 200 && Math.round(edge.x + edge.width) === 1432, `it is moved by its head (${Math.round(moved.x - from.x)}, ${Math.round(moved.y - from.y)}) and by Alt and the arrows, and stays in the window (${Math.round(edge.x + edge.width)} of 1440)`);

  // Shut, nothing is read; with motion off it says so and turns it on.
  await drawn.evaluate(() => {
    window.reads = 0;
    const every = window.setInterval;
    window.setInterval = (run, ms, ...rest) => every((...args) => (ms === 500 && (window.reads += 1), run(...args)), ms, ...rest);
  });
  await drawn.keyboard.press('Escape');
  await until(drawn, async () => (await drawn.locator('.mg-backdrop-controls').count()) === 0);
  await drawn.keyboard.press('Alt+Shift+B');
  await drawn.waitForFunction(() => window.reads > 0, null, { timeout: 5000 });
  await drawn.keyboard.press('Alt+Shift+B');
  await until(drawn, async () => (await drawn.locator('.mg-backdrop-controls').count()) === 0);
  const read = await drawn.evaluate(() => window.reads);
  await drawn.waitForTimeout(1200);
  said((await drawn.evaluate(() => window.reads)) === read, 'shut, its figures are read no more');
  await drawn.close();

  const calm = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await calm.goto(`${address}/flowers/?seed=4&restafter=600000`);
  const off = await calm.waitForSelector(`${panel} .mg-backdrop-off`, { timeout: 30000 }).then((one) => one.innerText());
  await calm.click(`${panel} button:has-text("Turn motion on")`);
  said(/Motion is off, so nothing falls/.test(off) && (await until(calm, async () => (await calm.evaluate(() => window.moonglassBubbles.stats().calm)) === false && (await calm.locator(`${panel} .mg-backdrop-off`).count()) === 0)), `with motion off it says so and turns it on ("${off.replace(/\s+/g, ' ')}")`);
  await calm.close();
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('backdropcontrols'));
