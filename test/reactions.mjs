// The demo's Reactions (Alt+Shift+Z), gap 5: chips with their counts, who put each in their tips, the reader's own lit;
// one turned on and off at once, before the app answers; one the app refuses, put back with its sentence in the error
// ink; the picker found by name, ↓ into its grid, the arrows and Enter, the recent first, the app's own emoji drawn as
// its picture, Esc giving the keyboard back to +. Its shot `reactions-picker` is held to a baseline.
//
//   node test/reactions.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('reactions', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+Z');
  const view = '.mg-view:not([hidden]) .demo-reactions';
  await page.waitForSelector(`${view} .mg-reaction`, { timeout: 10000 });
  const line = (id) => `${view} .demo-reacted[data-said="${id}"]`;
  const chips = (id) => page.evaluate((at) => [...document.querySelectorAll(`${at} .mg-reaction`)].map((one) => `${one.dataset.tip?.includes('reacted') ? '' : '?'}${one.querySelector('.mg-reaction-count').textContent}${one.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' '), line(id));

  // The chips: counts, the reader's own lit, who in the tip.
  const first = await chips('morning');
  const tip = await page.locator(`${line('morning')} .mg-reaction`).first().getAttribute('data-tip');
  said(first === '3* 1' && tip === 'You, Ben Ode and Cleo Park reacted 👍', `chips with their counts, the reader's own lit (${first}), who in the tip ("${tip}")`);

  // Turned on at once, before the app has answered, and kept once it has.
  await page.locator(`${line('morning')} .mg-reaction`).nth(1).click();
  const atOnce = await chips('morning');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Reacted')), null, { timeout: 3000 }).catch(() => {});
  const answered = await chips('morning');
  said(atOnce === '3* 2*' && answered === '3* 2*', `a reaction turned on at once (${atOnce}) and kept as the app answers (${answered})`);

  // The picker by +: found by name, ↓ into the grid, Enter.
  const add = (id) => page.locator(`${line(id)} .mg-reaction-add`);
  await add('morning').click();
  const picker = '.mg-emoji-pop .mg-emoji-picker';
  await page.waitForSelector(picker, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-emoji-find'), null, { timeout: 3000 }).catch(() => {});
  // Under its +, inside a group whose backdrop filter holds what is fixed in it (a fault until 0.70.0), read once its pop
  // has come to rest (it rises 4 px as it comes: read mid-way on a loaded machine, it stood 5 px below; read before its
  // rise had begun, when it has no animation yet to wait for, 6 px). So its presence is waited for as shown first.
  await page.waitForSelector('.mg-emoji-pop[data-presence="shown"]', { timeout: 5000 });
  await page.waitForFunction(() => document.querySelector('.mg-emoji-pop')?.getAnimations({ subtree: true }).every((move) => move.playState !== 'running'), null, { timeout: 3000 }).catch(() => {});
  const placed = await page.evaluate((at) => {
    const plus = document.querySelector(`${at} .mg-reaction-add`).getBoundingClientRect();
    const pop = document.querySelector('.mg-emoji-pop').getBoundingClientRect();
    return { left: Math.round(pop.left - plus.left), below: Math.round(pop.top - plus.bottom) };
  }, line('morning'));
  said(placed.left === 0 && placed.below === 2, `the picker opens under its + (${placed.left} px across, ${placed.below} px below), though a group round it holds what is fixed`);
  const recentFirst = await page.evaluate((picker) => [...document.querySelectorAll(`${picker} .mg-emoji-one`)].slice(0, 2).map((one) => one.dataset.emoji).join(' '), picker);
  await page.keyboard.type('rocket');
  const found = await page.evaluate((picker) => [...document.querySelectorAll(`${picker} .mg-emoji-one`)].map((one) => one.getAttribute('aria-label')).join(','), picker);
  await page.keyboard.press('ArrowDown');
  const marked = await page.evaluate((picker) => document.querySelector(`${picker} .mg-emoji-one[aria-selected="true"]`)?.dataset.emoji, picker);
  const foot = await page.locator(`${picker} .mg-emoji-foot`).textContent();
  await page.keyboard.press('Enter');
  const shownAtOnce = await chips('morning');
  await page.waitForSelector(`${line('morning')} .mg-reactions-said`, { timeout: 3000 }).catch(() => {});
  const refused = await page.evaluate((at) => { const one = document.querySelector(`${at} .mg-reactions-said`); return one && { text: one.textContent, ink: getComputedStyle(one).color }; }, line('morning'));
  const errorInk = await page.evaluate(() => { const probe = Object.assign(document.createElement('span'), { style: 'color: var(--mg-error)' }); document.body.append(probe); const ink = getComputedStyle(probe).color; probe.remove(); return ink; });
  const putBack = await chips('morning');
  const focusBack = await page.evaluate(() => document.activeElement?.classList.contains('mg-reaction-add'));
  said(recentFirst === '👍 :shipit:' && found === 'Rocket' && marked === '🚀' && foot.includes('Rocket'), `the picker: the recent first (${recentFirst}), found by name (${found}), ↓ into the grid on ${marked}, named under it`);
  said(shownAtOnce === '3* 2* 1*' && refused?.text === 'A rocket is kept for releases on this line.' && refused.ink === errorInk && putBack === '3* 2*' && focusBack, `chosen by Enter and shown at once (${shownAtOnce}), refused by the app and put back (${putBack}) with its sentence in the error ink, the keyboard on + again`);

  // The arrows about the grid, Esc, and the app's own emoji as its picture.
  await add('paint').click();
  await page.waitForSelector(picker, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-emoji-find'), null, { timeout: 3000 }).catch(() => {});
  const walk = [];
  for (const key of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'End', 'Home']) {
    await page.keyboard.press(key);
    walk.push(await page.evaluate((picker) => [...document.querySelectorAll(`${picker} .mg-emoji-one`)].findIndex((one) => one.getAttribute('aria-selected') === 'true'), picker));
  }
  const count = await page.locator(`${picker} .mg-emoji-one`).count();
  await page.keyboard.press('Escape');
  await page.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  const closed = (await page.locator(picker).count()) === 0 && (await page.evaluate(() => document.activeElement?.classList.contains('mg-reaction-add')));
  said(walk.join(',') === `0,1,9,8,${count - 1},0` && closed, `the arrows, End and Home about the grid (${walk.join(', ')}), Esc closes it and the keyboard is on + again`);

  await add('doors').click();
  await page.waitForSelector(picker, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-emoji-find'), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('ship');
  const own = await page.evaluate((picker) => { const all = [...document.querySelectorAll(`${picker} .mg-emoji-one`)]; const one = all[1]; return one && { first: all[0].dataset.emoji, emoji: one.dataset.emoji, picture: one.querySelector('img.mg-emoji-picture')?.getAttribute('src')?.startsWith('data:image/svg+xml') }; }, picker);
  await page.mouse.move(5, 790);
  // The things said and the picker open over them, as one picture.
  // Measure the whole popup once it has finished rising. Its inner grid leaves the border out.
  await page.waitForSelector('.mg-emoji-pop[data-presence="shown"]', { timeout: 5000 });
  await page.evaluate(() => Promise.all(document.querySelector('.mg-emoji-pop').getAnimations().map((animation) => animation.finished)));
  const list = await page.locator(view).boundingBox();
  const pop = await page.locator('.mg-emoji-pop').boundingBox();
  // Include the same 2 px of space below the popup as above it.
  const [x, y] = [Math.min(list.x, pop.x), Math.min(list.y, pop.y)];
  const clip = { x, y, width: Math.max(list.x + list.width, pop.x + pop.width) - x, height: Math.max(list.y + list.height, pop.y + pop.height + 2) - y };
  await pictures.look(page, 'reactions-picker', { clip, mask: ['.mg-toasts'] });
  // The one called Ship stands first, the app's own, whose words say it, after it.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForFunction((at) => document.querySelector(`${at} .mg-reaction img.mg-emoji-picture`), line('doors'), { timeout: 3000 }).catch(() => {});
  const ownChip = await page.evaluate((at) => document.querySelector(`${at} .mg-reaction`)?.getAttribute('aria-label'), line('doors'));
  said(own?.first === '🚢' && own.emoji === ':shipit:' && own.picture && ownChip === 'shipit: 1, yours', `the app's own emoji found by its words, drawn as its picture, and put as a reaction (${ownChip})`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('reactions'));
