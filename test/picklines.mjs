// Two or three ways to go on (moonglass-246) in a plain dialog in grid iron, measured as the classic client's "Add or invite an
// agent": lines 73.4 px tall with a sentence of two lines, 2 px apart, a sign's box 30 px, 12 px before a title at 13.5 px over
// its sentence at 12; nothing drawn at rest and a ground as one is pointed at; ↑ ↓ Home and End along them, Enter and a press
// picking one; one that cannot be picked faint, saying why and picking nothing; whole in a narrow room. The shots `pick-lines`
// and `pick-lines-light`.
//
//   node test/picklines.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('picklines', said);
const browser = await launch();
const dialog = '.mg-dialog[data-look="plain"][data-presence="shown"]';
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, kit } = window.moonglassParts;
    const h = jsx.jsx;
    const box = document.body.appendChild(document.createElement('div'));
    window.picked = [];
    window.drawWays = (refused, width) => preact.render(h(kit.Dialog, { open: true, label: 'Add or invite an agent', look: 'plain', width, onClose: () => {}, children: h(kit.PickLines, {
      label: 'How to add an agent',
      onPick: (id) => window.picked.push(id),
      lines: [
        { id: 'here', title: 'An agent run here', says: 'One this factory runs, on a model of your choosing.', icon: h(kit.Glyph, { name: 'robot' }) },
        { id: 'outside', title: 'An agent from outside', says: 'Somebody runs it themselves, and it joins with an invitation.', icon: h(kit.Glyph, { name: 'globe' }), refused },
      ],
    }) }), box);
    window.drawWays();
  });
  await page.waitForSelector(`${dialog} .mg-pickline`);
  const seen = () => page.evaluate((dialog) => {
    const at = (one, n = 0) => { const el = document.querySelectorAll(`${dialog} ${one}`)[n]; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, right: b.right, bottom: b.bottom, size: getComputedStyle(el).fontSize, ground: getComputedStyle(el).backgroundColor, cut: el.scrollWidth > el.clientWidth + 1 }; };
    return { title: at('.mg-dialog-title'), first: at('.mg-pickline'), second: at('.mg-pickline', 1), sign: at('.mg-pickline-sign'), name: at('.mg-pickline-title'), says: at('.mg-pickline-says'), on: at('.mg-pickline-on') };
  }, dialog);
  await page.mouse.move(5, 5);
  const rest = await seen();
  said(near(rest.first.height, 73.4) && near(rest.second.y - rest.first.bottom, 2) && near(rest.sign.width, 30) && near(rest.sign.height, 30) && near(rest.sign.x - rest.title.x, 3) && near(rest.name.x - rest.sign.right, 12) && rest.name.size === '13.5px' && rest.says.size === '12px' && near(rest.says.height, 34.8), `a line is ${rest.first.height} px tall with its sentence on two lines, ${(rest.second.y - rest.first.bottom).toFixed(1)} px from the next, its sign ${rest.sign.width} px ${(rest.sign.x - rest.title.x).toFixed(1)} px in from the title, its words at ${rest.name.size} and ${rest.says.size}`);
  await pictures.look(page, 'pick-lines', { clip: await page.locator(dialog).boundingBox() });
  await page.hover(`${dialog} .mg-pickline`);
  await page.waitForFunction((dialog) => !document.querySelector(`${dialog} .mg-pickline`).getAnimations().length, dialog);
  const pointed = await seen();
  said(rest.first.ground === 'rgba(0, 0, 0, 0)' && pointed.first.ground !== rest.first.ground && pointed.sign.ground !== pointed.first.ground && pointed.second.ground === rest.second.ground, `nothing is drawn behind a line at rest, and the one pointed at has a ground (${pointed.first.ground}) with its sign's box still told from it`);
  await page.mouse.move(5, 5);

  // The keys.
  const on = () => page.evaluate((dialog) => [...document.querySelectorAll(`${dialog} .mg-pickline`)].indexOf(document.activeElement), dialog);
  await page.focus(`${dialog} .mg-pickline`);
  const went = [];
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home']) {
    await page.keyboard.press(key);
    went.push(await on());
  }
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.click(`${dialog} .mg-pickline-says`);
  const picked = await page.evaluate(() => window.picked.join());
  said(went.join() === '1,1,0,1,0' && picked === 'outside,here', `↑ ↓ Home and End go along the lines (${went.join()}), Enter and a press on the sentence pick one (${picked})`);

  // One that cannot be picked.
  await page.evaluate(() => window.drawWays('Only an owner may invite one.'));
  await page.waitForSelector(`${dialog} .mg-pickline[aria-disabled="true"]`);
  const inks = await page.evaluate((dialog) => [...document.querySelectorAll(`${dialog} .mg-pickline-title`)].map((one) => getComputedStyle(one).color), dialog);
  await page.locator(`${dialog} .mg-pickline`).nth(1).click({ force: true });
  await page.keyboard.press('Enter');
  const refused = await page.evaluate((dialog) => ({ picked: window.picked.join(), says: document.querySelectorAll(`${dialog} .mg-pickline-says`)[1].textContent, on: document.activeElement?.getAttribute('aria-disabled') }), dialog);
  said(refused.picked === picked && refused.says === 'Only an owner may invite one.' && inks[0] !== inks[1] && refused.on === 'true', `one that cannot be picked is faint, says why, keeps the keyboard and picks nothing ("${refused.says}")`);

  // A narrow room, and light.
  await page.evaluate(() => { document.documentElement.toggleAttribute('data-light', true); window.drawWays(undefined, 240); });
  await page.waitForFunction((dialog) => document.querySelector(dialog)?.getBoundingClientRect().width < 260, dialog, { timeout: 5000 });
  const narrow = await seen();
  said(!narrow.first.cut && narrow.says.height > 35 && narrow.says.bottom <= narrow.first.bottom && narrow.on.right <= narrow.first.right, `in a room ${Math.round(narrow.first.width)} px wide the sentence goes on over ${Math.round(narrow.says.height / 17.4)} lines and nothing is cut`);
  await page.evaluate(() => window.drawWays());
  await page.waitForFunction((dialog) => document.querySelector(dialog)?.getBoundingClientRect().width > 400, dialog, { timeout: 5000 });
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(5, 5);
  await pictures.look(page, 'pick-lines-light', { clip: await page.locator(dialog).boundingBox() });
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('picklines'));
