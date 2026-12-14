// A choice's options and lines chosen by a box (gaps 104 and 107), on the demo's Properties (from the palette): each
// option a row as Mythwright's Edit properties draws it (a grip, the tag in its colour, its colour, Rename and Remove,
// rows 29 px), moved by Alt and the arrows on its grip and by a drag, renamed with Enter and let be with Esc, coloured
// with what it means said, added from the foot, a removal refused in a sentence; the History's lines each with a box at
// their left chosen by a press and the keys (← to the box, Space, → back), the line itself still opened, two chosen to
// compare. Its shot `options-list` is held to a baseline.
//
//   node test/properties.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('properties', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-properties';
const list = `${view} .mg-options`;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('open view: properties');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} .mg-option`);
  const order = () => page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-option`)].map((one) => one.dataset.option), list);
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  // Each row as Mythwright's.
  const row = await page.evaluate((list) => {
    const one = document.querySelector(`${list} .mg-option`);
    const size = (selector) => {
      const box = one.querySelector(selector).getBoundingClientRect();
      return `${Math.round(box.width)}x${Math.round(box.height)}`;
    };
    return {
      height: Math.round(one.getBoundingClientRect().height),
      grip: size('.mg-option-grip'),
      acts: [...one.querySelectorAll('.mg-option-act')].map((act) => act.getAttribute('aria-label')),
      act: size('.mg-option-act'),
      tone: one.querySelector('.mg-pill').dataset.tone,
      add: Math.round(document.querySelector(`${list} .mg-options-add`).getBoundingClientRect().height),
    };
  }, list);
  said(row.height === 29 && row.grip === '20x24' && row.act === '24x24' && row.acts.join() === 'Colour of Open,Rename Open,Remove Open' && row.tone === '4' && row.add === 26, `a row as Mythwright's: 29 px, a 20 by 24 grip, the tag in its colour's tone (${row.tone}), 24 px buttons (${row.acts.join(', ')}), a 26 px box to add`);
  // Nothing has the keys or is pointed at as it is taken: a tip would be in the shot. The view gives the keyboard to
  // what it holds a frame or so after it opens (a grip, whose tip showed in a shot once): let that come, then let it go.
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await frame();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(1300, 800);
  await page.waitForFunction(() => !document.querySelector('.mg-tip'), null, { timeout: 3000 }).catch(() => {});
  await frame();
  await pictures.look(page, 'options-list', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Moved by Alt and the arrows on its grip, and by a drag.
  await page.focus(`${list} [data-option="Open"] .mg-option-grip`);
  await page.keyboard.press('Alt+ArrowDown');
  await frame();
  const byKeys = await order();
  const stillThere = await page.evaluate((list) => document.activeElement === document.querySelector(`${list} [data-option="Open"] .mg-option-grip`), list);
  const from = await page.locator(`${list} [data-option="Shipped"] .mg-option-grip`).boundingBox();
  const to = await page.locator(`${list} [data-option="Building"]`).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + 4, { steps: 6 });
  await page.mouse.up();
  await frame();
  const byDrag = await order();
  said(byKeys.join() === 'Building,Open,Painted,Shipped' && stillThere && byDrag.join() === 'Shipped,Building,Open,Painted', `moved by Alt and an arrow on its grip, the grip keeping the keys (${byKeys.join(', ')}); by a drag (${byDrag.join(', ')})`);

  // Renamed with Enter, let be with Esc; added from the foot; a removal refused in a sentence.
  await page.click(`${list} [data-option="Painted"] .mg-option-rename`);
  await page.waitForSelector(`${list} .mg-option-word`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Inspected');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} [data-option="Inspected"]`);
  // The keys go back to Rename a frame later, as the row is drawn again.
  const backOnRename = await page.waitForFunction((list) => document.activeElement === document.querySelector(`${list} [data-option="Inspected"] .mg-option-rename`), list, { timeout: 3000 }).then(() => true, () => false);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} .mg-option-word`);
  await page.keyboard.type('Nope');
  await page.keyboard.press('Escape');
  await frame();
  const unchanged = await order();
  await page.fill(`${list} .mg-options-add`, '  Held  ');
  await page.press(`${list} .mg-options-add`, 'Enter');
  await page.fill(`${list} .mg-options-add`, 'held');
  await page.press(`${list} .mg-options-add`, 'Enter');
  await page.click(`${list} [data-option="Shipped"] .mg-option-remove`);
  const refused = await page.waitForSelector(`${list} .mg-options-refused`, { timeout: 3000 }).then((one) => one.textContent(), () => null);
  const ink = await page.evaluate((list) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-error)';
    document.body.append(probe);
    const error = getComputedStyle(probe).color;
    probe.remove();
    return getComputedStyle(document.querySelector(`${list} .mg-options-refused`)).color === error;
  }, list);
  const afterAll = await order();
  said(backOnRename && unchanged.includes('Inspected') && !unchanged.includes('Nope') && afterAll.join() === 'Shipped,Building,Open,Inspected,Held' && refused?.startsWith('Shipped is chosen by 12 orders') && ink, `renamed by Enter, the keys back on Rename, let be by Esc; added trimmed and once (${afterAll.join(', ')}); a removal refused in a sentence (${refused})`);

  // Its colour, and what it means.
  await page.click(`${list} [data-option="Open"] .mg-option-colour`);
  await page.waitForSelector(`${list} .mg-options-colours`);
  const checked = await page.waitForFunction(() => document.activeElement?.dataset.colour, null, { timeout: 3000 }).then((one) => one.jsonValue(), () => null);
  const colours = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-options-colour`)].map((one) => one.textContent.trim()), list);
  await page.fill(`${list} .mg-options-means`, 'Taken, waiting for a slot');
  await page.locator(`${list} .mg-options-means`).blur();
  await page.click(`${list} .mg-options-colour[data-colour="purple"]`);
  await page.waitForSelector(`${list} [data-option="Open"]`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-option-colour'), null, { timeout: 3000 }).catch(() => {});
  const recoloured = await page.evaluate((list) => ({ tone: document.querySelector(`${list} [data-option="Open"] .mg-pill`).dataset.tone, keys: document.activeElement?.classList.contains('mg-option-colour') }), list);
  said(checked === 'blue' && colours.join() === 'Grey,Brown,Green,Blue,Red,Purple,Pink' && recoloured.tone === '6' && recoloured.keys, `its colour from a swatch beside it: the app's colours (${colours.join(', ')}), the one it wears checked and given the keys, one chosen worn at once (tone ${recoloured.tone}), the keys back on its swatch (${checked}, ${recoloured.keys})`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} .mg-options-means`);
  const means = await page.inputValue(`${list} .mg-options-means`);
  await page.waitForFunction(() => document.activeElement?.dataset.colour, null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Escape');
  await page.waitForSelector(`${list} .mg-options-list`);
  said(means === 'Taken, waiting for a slot', `what it means kept beside its colour (${means}); Esc back to the list`);

  // The History's lines chosen by a box at their left.
  const history = `${view} [aria-label="History"] .mg-lines`;
  const laid = await page.evaluate((history) => {
    const row = document.querySelector(`${history} .mg-line-picking`);
    const box = row.querySelector('.mg-line-pick').getBoundingClientRect();
    const line = row.querySelector('.mg-line').getBoundingClientRect();
    return { inset: Math.round(box.left - row.getBoundingClientRect().left), gap: Math.round(line.left - box.right) };
  }, history);
  await page.click(`${history} [data-pick="r4"]`);
  await page.focus(`${history} [data-line="r2"]`);
  await page.keyboard.press('ArrowLeft');
  const onBox = await page.evaluate(() => document.activeElement?.dataset.pick);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  const backOnLine = await page.evaluate(() => document.activeElement?.dataset.line);
  const chosen = await page.evaluate((history) => [...document.querySelectorAll(`${history} .mg-line-picking[data-picked]`)].map((one) => one.querySelector('.mg-line-pick').dataset.pick), history);
  const compare = await page.isEnabled(`${view} .demo-properties-compare`);
  await page.click(`${history} [data-line="r3"]`);
  const opened = await page.waitForSelector('.mg-toast-text:text("Opened revision 3")', { timeout: 3000 }).then(() => true, () => false);
  const stillTwo = await page.evaluate((history) => document.querySelectorAll(`${history} .mg-line-picking[data-picked]`).length, history);
  said(laid.inset === 6 && laid.gap === 8 && onBox === 'r2' && backOnLine === 'r2' && chosen.join() === 'r4,r2' && compare && opened && stillTwo === 2, `lines chosen by a box at their left, 6 px in and 8 from the line: by a press and by ← Space →, two chosen to compare (${chosen.join(', ')}), the line itself still opening its revision`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
}
process.exit(end('properties'));
