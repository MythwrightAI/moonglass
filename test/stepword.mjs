// The example simulation and the demo's notices, with and without the app's words.
import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
try {
  const page = await browser.newPage();
  for (const stepWord of [undefined, 'minute', '  ', 42]) {
    const custom = stepWord === 'minute';
    const unit = custom ? 'Minute' : 'Step';
    const action = custom ? 'One minute' : 'Step';
    await page.goto(`${address}/templates/?t=simulation&keep=0&options=${encodeURIComponent(JSON.stringify({ stepWord }))}`);
    await page.waitForSelector('[data-sim-step]');
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('.');
    await page.waitForSelector('[data-step="121"]');
    const text = await page.locator('body').innerText();
    if (custom) said(!/\bsteps?\b/i.test(text), "the example also uses the unit in parameter notes and measures");
    said(text.includes(unit + ' 121 of 400') && text.includes('Measures by ' + unit.toLowerCase()) &&
      text.includes(custom ? 'Run length' : 'Steps') && await page.locator('.mg-scrub input').getAttribute('aria-valuetext') === unit + ' 121',
      `the stage, length, chart and timeline say ${unit} for ${JSON.stringify(stepWord)}`);
    await page.keyboard.press(',');
    await page.waitForSelector('[data-step="120"]');
    await page.click('.tpl-menu-name:has-text("Run")');
    const menu = await page.locator('.tpl-menu-list').innerText();
    for (const direction of ['back', 'forward']) {
      const label = action + ' ' + direction;
      said(menu.includes(label) && await page.locator(`.mg-transport [aria-label="${label}"][data-tip="${label}"]`).count() === 1, label + ' in menu, button and tip');
    }
    await page.keyboard.press('Escape');
    for (const [key, at, words] of [['End', 400, unit + ' 400.'], ['Home', 0, 'Back to ' + unit.toLowerCase() + ' 0.']]) {
      await page.keyboard.press(key);
      await page.waitForSelector(`[data-step="${at}"]`);
      said(await page.locator('.tpl-said').textContent() === words, words);
    }
  }
  await page.goto(address + '/?still');
  await page.waitForSelector('.mg-tab');
  const whole = 'Body line station, afternoon shift';
  await page.evaluate(tip => {
    const stack = window.moonglassDemo.app.toasts;
    stack.add('Saved', { ms: 0 });
    stack.add('Body line…', { tip, ms: 10000 });
  }, whole);
  const words = page.locator('.mg-toast-text').last();
  said(await page.locator('.mg-toast-text[tabindex]').count() === 1 && await words.getAttribute('data-tip') === whole, 'only words with a tip take Tab');
  const heard = await page.locator('.mg-toasts').ariaSnapshot();
  said(!heard.includes('Body line…') && heard.split(whole).length === 2, 'the live region has only the full name, once');
  await words.hover();
  const tip = page.locator('.mg-tip').filter({ hasText: whole });
  for (const how of ['pointer', 'Tab']) {
    if (how === 'Tab') {
      await page.mouse.move(1, 1);
      await tip.waitFor({ state: 'hidden' });
      await page.locator('.mg-toast-close').first().focus();
      await page.keyboard.press('Tab');
    }
    const box = await tip.boundingBox({ timeout: 2000 }).catch(() => null);
    said(box && box.y >= 0 && box.y + box.height <= (await words.boundingBox()).y && box.x >= 0 &&
      box.x + box.width <= page.viewportSize().width, how + ' shows the whole name above the notice');
  }
  await words.hover();
  await page.mouse.move(1, 1);
  said(await words.evaluate(el => el === document.activeElement && window.moonglassDemo.app.toasts.nextIn() === null), 'focus holds the notice');
  await words.hover();
  await tip.waitFor();
  await page.evaluate(() => window.moonglassDemo.app.toasts.dismiss(window.moonglassDemo.app.toasts.list.at(-1).id));
  await tip.waitFor({ state: 'hidden' });
} finally {
  await browser.close();
}
process.exit(end('stepword'));
