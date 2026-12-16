// A number box held to its limits (moonglass-165), on the demo's Small fields: typed and taken by Enter or as it is left, its
// unit after it or not; past its limits it is not taken, the field says why, and the app keeps the number it had; Esc puts
// that back. The arrows step it, ten with Shift, and its − and + too, on and on while one is held, stopping at the limit.
//
//   node test/numberbox.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();
const OVEN = '[data-part="oven"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('small-fields'));
  await page.waitForSelector(`${OVEN} .mg-numberbox`);
  await viewOpened(page, { letGo: true });
  const now = () => page.locator(`${OVEN} [data-said="oven"]`).innerText();
  const box = (label) => page.getByRole('spinbutton', { name: label });
  const wrong = async () => (await page.locator(`${OVEN} .mg-field-problem`).allInnerTexts()).join(' | ');
  const drawn = () => viewOpened(page);
  const heat = box('Temperature');

  await heat.fill('180 °C');
  await heat.press('Enter');
  await drawn();
  const taken = await now();
  await heat.fill('205');
  await page.locator(`${OVEN} [data-said="oven"]`).click();
  await drawn();
  said(taken.startsWith('180 °C') && (await now()).startsWith('205 °C') && (await wrong()) === '', `typed, it is taken by Enter and as it is left (${taken}; ${await now()})`);

  await heat.fill('300');
  await heat.press('Enter');
  await drawn();
  const past = [await now(), await wrong(), await heat.getAttribute('aria-invalid'), await heat.inputValue()];
  await heat.fill('207');
  await heat.press('Enter');
  await drawn();
  const off = await wrong();
  await heat.press('Escape');
  await drawn();
  said(past[0].startsWith('205 °C') && past[1] === 'Between 60 and 220 °C.' && past[2] === 'true' && past[3] === '300' && /steps of 5/.test(off) && (await heat.inputValue()) === '205' && (await wrong()) === '', `past its limits, or off its steps, it is not taken and says why ("${past[1]}", "${off}"), and Esc puts back ${await heat.inputValue()}`);

  await heat.press('ArrowUp');
  await heat.press('Shift+ArrowUp');
  await drawn();
  const top = await now();
  await heat.press('ArrowDown');
  await drawn();
  const name = await heat.evaluate((one) => [one.getAttribute('aria-valuenow'), one.getAttribute('aria-valuemin'), one.getAttribute('aria-valuemax'), one.getAttribute('aria-valuetext')].join());
  said(top.startsWith('220 °C') && (await now()).startsWith('215 °C') && name === '215,60,220,215 °C', `the arrows step it and stop at the limit, and it says so to a screen reader (${top}, then ${name})`);

  // − held goes on and on, and stops at the least.
  const least = page.locator(`${OVEN} .mg-field:has-text("Temperature") .mg-numberbox-step`).first();
  const at = await least.boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.waitForFunction((oven) => Number(document.querySelector(`${oven} [data-said="oven"]`).textContent.split(' ')[0]) <= 60, OVEN, { timeout: 10000 });
  await page.mouse.up();
  await drawn();
  said((await now()).startsWith('60 °C') && (await least.isDisabled()), `its − held goes on and stops at the least (${await now()})`);

  const hours = box('Hours, if known');
  await hours.fill('1.25');
  await hours.press('Tab');
  await drawn();
  const some = await now();
  await hours.fill('');
  await hours.press('Tab');
  await drawn();
  const none = await now();
  const cars = box('Cars at once');
  await cars.fill('');
  await cars.press('Tab');
  await drawn();
  said(/1\.25 h$/.test(some) && /hours not known$/.test(none) && (await cars.inputValue()) === '3', `one that may be empty is emptied, and one that may not goes back to its number (${some}; ${none}; ${await cars.inputValue()})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('numberbox'));
