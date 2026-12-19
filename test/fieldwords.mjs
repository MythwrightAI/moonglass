// A field's name and its hint in more than one ink (moonglass-228), in grid iron, dark and light: "(needed)" fainter and lighter than
// the name in each look of a label; the name read out whole and once; a press on the name or the note giving its box the keyboard; a
// link in a hint followed; a refusal in the hint's place; a field of plain words as it was. The shots `field-words` and
// `field-words-light`.
//
//   node test/fieldwords.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('fieldwords', said);
const browser = await launch();
const box = '#check-fields';

try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, kit } = window.moonglassParts;
    const { jsx: h, jsxs } = jsx;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-fields' }));
    box.style.cssText = 'position:fixed;left:40px;top:40px;width:360px;z-index:60;box-sizing:border-box;padding:20px;display:grid;gap:14px;background:var(--mg-panel-solid)';
    const named = (name) => jsxs(preact.Fragment, { children: [`${name} `, h('span', { class: 'mg-field-aside', children: '(needed)' })] });
    const input = () => h('input', { class: 'mg-input' });
    window.followed = 0;
    const hint = jsxs(preact.Fragment, { children: ['Any model the factory knows. ', h('a', { href: '#models', onClick: (event) => (event.preventDefault(), (window.followed += 1)), children: 'See them' })] });
    window.drawFields = (problem) => preact.render(jsxs(preact.Fragment, { children: [
      h(kit.Field, { label: named('Model'), hint, problem, children: input() }),
      h(kit.Field, { label: named('Role'), look: 'form', children: input() }),
      h(kit.Field, { label: named('Team'), look: 'caps', children: input() }),
      h(kit.Field, { label: 'Plain', hint: 'As it was', children: input() }),
    ] }), box);
    window.drawFields();
  });
  await page.waitForSelector(`${box} .mg-field-aside`);
  for (const light of [false, true]) {
    await page.evaluate((light) => document.documentElement.toggleAttribute('data-light', light), light);
    const inks = await page.evaluate((box) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = 'var(--mg-faint)';
      const faint = getComputedStyle(probe).color;
      probe.remove();
      return [...document.querySelectorAll(`${box} .mg-field-aside`)].map((one) => ({ name: getComputedStyle(one.parentElement).color, note: getComputedStyle(one).color, faint, weight: getComputedStyle(one).fontWeight, shown: getComputedStyle(one).textTransform }));
    }, box);
    said(inks.length === 3 && inks.every((one) => one.note === one.faint && one.weight === '400' && one.shown === 'none') && inks.slice(0, 2).every((one) => one.name !== one.note), `${light ? 'light' : 'dark'}: the note beside a name is fainter than the name (${inks.map((one) => `${one.name} and ${one.note}`).join('; ')})`);
    await pictures.look(page, `field-words${light ? '-light' : ''}`, { clip: await page.locator(box).boundingBox() });
  }
  await page.evaluate(() => document.documentElement.toggleAttribute('data-light', false));
  const read = [];
  for (const name of ['Model (needed)', 'Role (needed)', 'Team (needed)', 'Plain']) read.push(await page.locator(box).getByRole('textbox', { name, exact: true }).count());
  said(read.join() === '1,1,1,1', `each name is read out whole and once (${read.join(', ')})`);
  const on = () => page.evaluate((box) => [...document.querySelectorAll(`${box} input`)].indexOf(document.activeElement), box);
  await page.locator(`${box} .mg-field-aside`).nth(1).click();
  const byNote = await on();
  await page.locator(`${box} .mg-field-label`).first().click({ position: { x: 6, y: 6 } });
  const byName = await on();
  said(byNote === 1 && byName === 0, 'a press on the name, or on the note beside it, gives its box the keyboard');
  await page.click(`${box} .mg-field-hint a`);
  const followed = await page.evaluate(() => window.followed);
  await page.evaluate(() => window.drawFields('No model is called that.'));
  await page.waitForSelector(`${box} .mg-field-problem`);
  const under = await page.evaluate((box) => { const one = document.querySelector(`${box} .mg-field`); return { hints: one.querySelectorAll('.mg-field-hint').length, said: one.querySelector('.mg-field-problem').textContent, told: one.querySelector('input').getAttribute('aria-describedby') === one.querySelector('.mg-field-problem').id }; }, box);
  said(followed === 1 && under.hints === 0 && under.said === 'No model is called that.' && under.told, `a link in a hint is followed, and a refusal stands in the hint's place ("${under.said}")`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('fieldwords'));
