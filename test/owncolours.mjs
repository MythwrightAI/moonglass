// Colours of one's own over grid iron (gap 146): Moss's eight colours worn as Mythwright's client wears a theme somebody
// made, its grounds, lines and inks worked out from them and said on the root; the page's ground, a panel's, the words'
// ink, a line, a chosen row's ground in its accent and a record's ink each Moss's; one whose text is too near its ground
// refused in its sentence with Moss kept; the look's own colours again once taken off. The shot `own-colours`.
//
//   node test/owncolours.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('owncolours', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-stones';

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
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
  await palette('Open view: Stones');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-row`);

  const read = () =>
    page.evaluate((view) => {
      const rgb = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const root = getComputedStyle(document.documentElement);
      // A chosen row's ground as the look draws one: a row of its own, chosen, put in the page to be read.
      const chosen = document.createElement('div');
      chosen.className = 'mg-row';
      chosen.setAttribute('aria-selected', 'true');
      document.querySelector(view).append(chosen);
      const chosenGround = getComputedStyle(chosen).backgroundColor;
      chosen.remove();
      return {
        own: document.documentElement.hasAttribute('data-own-colours'),
        vars: Object.fromEntries(['--mg-bg', '--mg-panel', '--mg-text', '--mg-line', '--mg-record', '--mg-accent'].map((one) => [one, root.getPropertyValue(one).trim()])),
        body: getComputedStyle(document.body).backgroundColor,
        bodyInk: getComputedStyle(document.body).color,
        chosen: chosenGround,
        moss: { ground: rgb('#101a14'), text: rgb('#dfeadf'), chosen: 'rgba(127, 191, 106, 0.13)' },
        scheme: root.colorScheme,
      };
    }, view);

  const before = await read();
  said(!before.own && before.vars['--mg-bg'] === '#0c0c0c', `grid iron's own colours at first (${before.vars['--mg-bg']})`);

  await palette('Look: colours of my own, Moss');
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-own-colours'), null, { timeout: 3000 }).catch(() => {});
  const moss = await read();
  said(moss.own && moss.vars['--mg-bg'] === '#101a14' && moss.vars['--mg-text'] === '#dfeadf' && moss.vars['--mg-accent'] === '#7fbf6a' && moss.vars['--mg-record'] === '#a3b8a0', `Moss worn on the root (${JSON.stringify(moss.vars)})`);
  said(moss.vars['--mg-panel'] === '#18221c' && moss.vars['--mg-line'] === '#27312a', `its panel and line worked out from its ground and words (${moss.vars['--mg-panel']}, ${moss.vars['--mg-line']})`);
  said(moss.bodyInk === moss.moss.text, `the words in its ink (${moss.bodyInk})`);
  said(moss.chosen === moss.moss.chosen, `a chosen row on its accent's soft ground (${moss.chosen})`);
  said(moss.scheme === 'dark', `the page's scheme dark, as its ground is (${moss.scheme})`);
  await page.mouse.move(10, 890);
  // The palette gives the keyboard back to the view's tab a frame or more after it leaves: the shot puts it there itself,
  // glow and all, rather than racing it.
  await page.waitForFunction((view) => document.activeElement?.matches(`${view} [role="tab"][aria-selected="true"]`), view, { timeout: 1000 }).catch(() => {});
  await page.focus(`${view} [role="tab"][aria-selected="true"]`);
  await page.waitForFunction((view) => document.activeElement?.matches(`${view} [role="tab"][aria-selected="true"]:focus-visible`), view, { timeout: 3000 }).catch(() => {});
  const box = await page.locator(`${view}`).boundingBox();
  await pictures.look(page, 'own-colours', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: 700, height: 200 } });

  await palette('Look: colours of my own, Murk');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('too near the ground')), null, { timeout: 3000 }).catch(() => {});
  const murk = await read();
  said((await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('The text is too near the ground to be read on it')))) && murk.vars['--mg-bg'] === '#101a14', 'a theme whose text is too near its ground refused in its sentence, Moss kept');

  await palette('Look: the look’s own colours');
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-own-colours'), null, { timeout: 3000 }).catch(() => {});
  const after = await read();
  said(!after.own && after.vars['--mg-bg'] === '#0c0c0c' && after.vars['--mg-panel'] === '#141414' && after.chosen === 'color(srgb 0.647059 0.647059 0.647059 / 0.13)', `the look's own colours again once taken off (${after.vars['--mg-bg']}, ${after.chosen})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('owncolours'));
