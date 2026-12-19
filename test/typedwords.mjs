// Words typed in a box of tags and not added are not lost (moonglass-230): on the demo's Columns in grid iron, a name typed and Apply
// pressed, with no Enter, makes the column; one refused is said why under the box and stays in it; the box left by itself adds nothing
// and the words stay. And with the parts alone: a box of tags the same, a word its app refuses kept, by Enter too; a box that tells
// nobody lets its words go as it is left, as ever. The shot `typed-words`, the refusal under the box.
//
//   node test/typedwords.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('typedwords', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-columns';
const dialog = '.mg-dialog[data-look="plain"][data-presence="shown"]';

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    window.moonglassDemo.app.commands.run('view.open.columns');
  });
  await viewOpened(page);
  await page.click(`${view} .demo-columns-arrange`);
  await page.waitForSelector(dialog);
  const input = `${dialog} .mg-pillbox-input`;
  const apply = `${dialog} .mg-button.primary`;
  const waits = await page.locator(apply).isDisabled();
  await page.click(input);
  await page.keyboard.type('Shipped');
  await page.waitForFunction((apply) => !document.querySelector(apply).disabled, apply, { timeout: 5000 });
  // Left by itself it adds nothing, and the words stay.
  await page.click(`${dialog} .mg-dialog-plaintitle`);
  const left = await page.evaluate(([dialog, input]) => ({ tags: document.querySelectorAll(`${dialog} .mg-pillbox-tag`).length, words: document.querySelector(input).value }), [dialog, input]);
  said(waits && left.tags === 5 && left.words === 'Shipped', `a name typed lets Apply be pressed, and the box left by itself adds nothing and keeps it ("${left.words}", ${left.tags} tags)`);
  await page.click(apply);
  await page.waitForSelector('.mg-dialog[data-look="plain"]', { state: 'detached', timeout: 5000 });
  const board = () => page.evaluate((view) => [...document.querySelectorAll(`${view} .demo-columns-column`)].map((one) => one.textContent).join(), view);
  said((await board()) === 'Backlog,Ready,Doing,Review,Done,Shipped', `Apply pressed with a name still in the box takes it with it (${await board()})`);
  await page.click(`${view} .demo-columns-arrange`);
  await page.waitForSelector(dialog);
  const anew = await page.evaluate(([input, apply]) => ({ words: document.querySelector(input).value, waits: document.querySelector(apply).disabled }), [input, apply]);
  said(anew.words === '' && anew.waits, 'opened again the box is empty and Apply waits');

  // The parts alone.
  await page.evaluate(() => {
    const { preact, hooks, jsx, kit } = window.moonglassParts;
    const { jsx: h, jsxs } = jsx;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-typed' }));
    box.style.cssText = 'position:fixed;left:40px;top:40px;width:360px;z-index:2000;box-sizing:border-box;padding:20px;display:grid;gap:16px;background:var(--mg-panel-solid)';
    window.typed = {};
    const no = (next) => (next.includes('Secret') ? 'Nobody may add Secret.' : null);
    const Boxes = () => {
      const [tags, setTags] = hooks.useState(['Wheels']);
      const [pills, setPills] = hooks.useState(['Wheels']);
      const [quiet, setQuiet] = hooks.useState(['Wheels']);
      const [problem, setProblem] = hooks.useState(null);
      const keep = (set) => (next) => no(next) ?? void set(next);
      return jsxs(preact.Fragment, { children: [
        h('div', { id: 'typed-tags', children: h(kit.Field, { label: 'Extras', problem, children: h(kit.TagBox, { label: 'Extras', tags, onTyped: (one) => (window.typed.tags = one), onChange: (next) => (setProblem(no(next)), keep(setTags)(next)) }) }) }),
        h('div', { id: 'typed-pills', children: h(kit.PillBox, { label: 'Parts', chosen: pills, makes: true, onTyped: (one) => (window.typed.pills = one), onChange: keep(setPills) }) }),
        h('div', { id: 'typed-quiet', children: h(kit.PillBox, { label: 'Quiet', chosen: quiet, makes: true, onChange: keep(setQuiet) }) }),
      ] });
    };
    preact.render(h(Boxes, {}), box);
  });
  await page.waitForSelector('#typed-pills .mg-pillbox');
  const has = (id) => page.evaluate((id) => ({ tags: document.querySelectorAll(`#${id} .mg-tag, #${id} .mg-pillbox-tag`).length, words: document.querySelector(`#${id} input`).value }), id);
  for (const [id, name, kind] of [['typed-tags', 'tags', 'a box of tags'], ['typed-pills', 'pills', 'a box of names in order']]) {
    await page.click(`#${id} input`);
    await page.keyboard.type('Lamps');
    await page.waitForFunction((name) => window.typed[name]?.words === 'Lamps', name, { timeout: 5000 });
    const added = await page.evaluate((name) => window.typed[name].add(), name);
    await page.waitForFunction((name) => window.typed[name] === null, name, { timeout: 5000 });
    const then = await has(id);
    await page.click(`#${id} input`);
    await page.keyboard.type('Secret');
    await page.waitForFunction((name) => window.typed[name]?.words === 'Secret', name, { timeout: 5000 });
    const refused = await page.evaluate((name) => window.typed[name].add(), name);
    const kept = await has(id);
    await page.click(`#${id} input`);
    await page.keyboard.press('Enter');
    await page.waitForFunction((id) => document.querySelector(`#${id} input`).value === 'Secret', id, { timeout: 5000 });
    const entered = await has(id);
    said(added.tags.join() === 'Wheels,Lamps' && added.refused === null && then.tags === 2 && then.words === '' && refused.refused === 'Nobody may add Secret.' && refused.tags.join() === 'Wheels,Lamps' && kept.tags === 2 && kept.words === 'Secret' && entered.tags === 2, `${kind} tells what stands in it and adds it when asked (${added.tags.join(', ')}); a word refused is said why and stays, by Enter too`);
  }
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction(() => !document.querySelector('.mg-pillbox-pop, .mg-listbox-pop'), null, { timeout: 5000 });
  await page.waitForSelector('#typed-pills .mg-pillbox-said:text-is("Nobody may add Secret.")');
  await pictures.look(page, 'typed-words', { clip: await page.locator('#check-typed').boundingBox() });
  await page.click('#typed-quiet input');
  await page.keyboard.type('Lamps');
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction(() => document.querySelector('#typed-quiet input').value === '', null, { timeout: 5000 });
  said((await has('typed-quiet')).tags === 1, 'a box that tells nobody lets its words go as it is left, as ever');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('typedwords'));
