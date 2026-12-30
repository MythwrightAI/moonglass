// Storage (moonglass-138), on the demo's page of it: counted by a press, its bar a meter whose parts stand in the key's
// order with their figures, each in the colour of its place in the demo's list, kept as another is emptied and as a new count
// changes the order (moonglass-431), the room left said; what takes the room under its sorts, the largest first, opened and walked
// by the keys; Free up space ticked, summed as it changes, freed and said, the keyboard back on its button; near full and
// full said in words beside a mark; being counted, not counted, nothing kept, could not be read, refused and nothing to
// free each in words; alike at flat and in a narrow room; the shots `storage-section` and `storage-free`.
//
//   node test/storage.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('storage', said);
const browser = await launch();
const work = '[data-part="working"]';

async function opened(tier, room) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('storage'));
  await page.waitForSelector(`${work} .mg-storage`);
  // A narrow room is the part's own: the demo's side panels would take all of a narrow window.
  if (room) await page.evaluate(([work, room]) => (document.querySelector(work).style.width = `${room}px`), [work, room]);
  await viewOpened(page, { letGo: true });
  return { page, errors };
}
const until = async (page, check, ms = 5000) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
  return check();
};
const words = (page, selector) => page.locator(selector).innerText().then((text) => text.replace(/\s+/g, ' ').trim());

try {
  const { page, errors } = await opened('full');
  const before = await words(page, `${work} .mg-storage`);
  await page.click(`${work} button:has-text("Count")`);
  await page.waitForSelector(`${work} .mg-storage-when[data-state="counting"]`);
  const counting = await words(page, `${work} .mg-storage`);
  await page.waitForSelector(`${work} .mg-storage-when[data-state="counted"]`);
  const when = await words(page, `${work} .mg-storage-when`);
  said(/^Not counted yet\. Count$/.test(before) && /Counting/.test(counting) && when === 'Counted just now', `it says it is not counted, counts by a press, and says when it was ("${before}", "${counting}", "${when}")`);

  const drawn = () => page.evaluate((work) => {
    const one = document.querySelector(`${work} .mg-amount-bar`);
    const parts = [...one.children].map((each) => ({ hue: each.dataset.hue ?? null, ink: getComputedStyle(each).backgroundColor, wide: each.getBoundingClientRect().width }));
    const key = [...document.querySelectorAll(`${work} .mg-amount-key > li`)].map((each) => { const swatch = each.querySelector('.mg-amount-swatch'); return { name: each.querySelector('.mg-amount-name').textContent, hue: swatch.dataset.hue ?? null, ink: getComputedStyle(swatch).backgroundColor, said: each.innerText.replace(/\s+/g, ' ') }; });
    return { role: one.getAttribute('role'), text: one.getAttribute('aria-valuetext'), parts, key };
  }, work);
  // Each part's colour is its place in the demo's own list, whatever its size.
  const HUES = { Projects: '1', Builds: '2', 'Pictures and models': '3', Logs: '4', 'Everything else here': null };
  /** The parts are those named, in that order, the largest first, each in its own colour in the bar and beside its name. */
  const stands = ({ parts, key }, names) =>
    key.map((one) => one.name).join() === [...names, 'Free'].join() && parts.length === names.length && parts.every((one, i) => one.hue === HUES[names[i]] && one.hue === key[i].hue && one.ink === key[i].ink && one.wide >= 1 && (i === 0 || one.hue === null || one.wide <= parts[i - 1].wide));
  const coloured = (of) => of.key.map((one) => `${one.said}${one.hue ? ` in ${one.hue}` : ''}`).join(', ');
  const bar = await drawn();
  said(bar.role === 'meter' && /^273 GB of 512 GB used, 239 GB left$/.test(bar.text), `the bar is a meter that says itself ("${bar.text}")`);
  said(stands(bar, ['Builds', 'Projects', 'Pictures and models', 'Logs', 'Everything else here']) && bar.key[4].said === 'Everything else here 210 GB' && bar.key.at(-1).said === 'Free 239 GB', `the parts stand the largest first, the app's own in the colours of their places in its list and what is not the app's in none, in the order of the names under them (${coloured(bar)})`);

  const lines = () => page.evaluate((work) => [...document.querySelectorAll(`${work} .mg-breakdown-line`)].map((one) => `${'  '.repeat(Number(one.getAttribute('aria-level')) - 1)}${one.querySelector('.mg-breakdown-name').firstChild.textContent} ${one.querySelector('.mg-amount-figure').textContent}`), work);
  const heads = await page.locator(`${work} .mg-breakdown-head`).allInnerTexts();
  said(heads.length === 3 && /^YOURS|^Yours/.test(heads[0]), `what takes the room stands under its three sorts, each summed (${heads.map((one) => one.replace(/\s+/g, ' ')).join('; ')})`);
  await page.focus(`${work} [data-line="paint"]`);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const open = await lines();
  const at = await page.evaluate(() => document.activeElement?.dataset.line);
  said(open.slice(0, 6).join('|') === 'Paint shop 8.5 GB|  Its files 6.1 GB|  History 2.4 GB|    2026 1.9 GB|    2025 512 MB|  What was said 40 MB' && at === 'paint-history', `by the keys a line opens to what it is made of, the largest first (${open.slice(0, 6).map((one) => one.trim()).join(', ')})`);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  said((await lines())[1] === 'Body line 5.6 GB', 'and ← shuts it and goes back up');
  const right = await page.evaluate((work) => new Set([...document.querySelectorAll(`${work} .mg-breakdown-line .mg-amount-figure`)].map((one) => Math.round(one.getBoundingClientRect().right))).size, work);
  said(right === 1, 'every figure ends at one edge');
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'storage-section', { clip: await page.locator(`${work} .mg-storage`).boundingBox() });

  await page.focus(`${work} button:has-text("Free up space")`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${work} .mg-freeup`);
  const sum = () => words(page, `${work} .mg-freeup-sum`);
  const first = await sum();
  await page.locator(`${work} .mg-freeup-offer input`).nth(2).focus();
  await page.keyboard.press('Space');
  const more = await sum();
  for (const n of [0, 1, 2]) await page.locator(`${work} .mg-freeup-offer input`).nth(n).uncheck();
  const none = [await sum(), await page.locator(`${work} .mg-freeup .mg-button.primary`).isDisabled()];
  await page.locator(`${work} .mg-freeup-offer input`).nth(0).check();
  said(first === '38.8 GB will be freed' && more === '39.9 GB will be freed' && none[0] === 'Nothing ticked' && none[1], `what is ticked is summed as it changes ("${first}", "${more}", "${none[0]}")`);
  await page.mouse.move(2, 2);
  await page.evaluate(() => Promise.all(document.querySelector('.mg-storage-free').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => {}))));
  await page.evaluate((work) => document.querySelector(`${work} .mg-storage-free`).scrollIntoView({ block: 'center' }), work);
  await pictures.look(page, 'storage-free', { clip: await page.locator(`${work} .mg-storage-free`).boundingBox() });
  await page.click(`${work} .mg-freeup .mg-button.primary`);
  const going = await page.waitForSelector(`${work} .mg-freeup-going`).then((one) => one.getAttribute('aria-valuenow'));
  const done = await until(page, async () => /38\.5 GB freed\./.test(await words(page, `${work} .mg-freeup-how`)));
  await page.click(`${work} .mg-freeup button:has-text("Done")`);
  const back = await until(page, () => page.evaluate((work) => document.activeElement === [...document.querySelectorAll(`${work} button`)].find((one) => one.textContent.startsWith('Free up space')), work));
  said(Number(going) > 0 && done && back && !(await page.locator(`${work} [data-line="kept-builds"]`).count()), `freed, it says how far it is, then what came back, the line is gone and the keyboard is on the button again (${going} in a hundred first)`);

  const emptied = await drawn();
  said(stands(emptied, ['Projects', 'Pictures and models', 'Logs', 'Everything else here']), `a part that is emptied is neither in the bar nor among the names, and the others keep their colours (${coloured(emptied)})`);
  await page.click(`${work} button:has-text("Count again")`);
  await page.waitForSelector(`${work} .mg-storage-when[data-state="counting"]`);
  await page.waitForSelector(`${work} .mg-storage-when[data-state="counted"]`);
  const recounted = await drawn();
  said(stands(recounted, ['Pictures and models', 'Projects', 'Builds', 'Logs', 'Everything else here']), `counted again with other sizes, the order changes and each keeps its colour, the emptied one back in its own (${coloured(recounted)})`);

  const state = (id) => words(page, `[data-state-of="${id}"]`);
  const near = await page.evaluate(() => ['near', 'full'].map((id) => { const one = document.querySelector(`[data-state-of="${id}"] .mg-amount-warn`); return `${one.textContent}${one.querySelector('svg') ? ' with a mark' : ''}`; }));
  said(near.join('|') === 'Nearly full: 17 GB left. with a mark|Full: nothing more can be saved. with a mark', `near full and full are said in words beside a mark (${near.join(', ')})`);
  const states = {};
  for (const id of ['never', 'counting', 'empty', 'failed', 'unknown', 'refused', 'none', 'memory', 'plan']) states[id] = await state(id);
  said(/Not counted yet\. Count/.test(states.never) && /Counting what is kept here/.test(states.counting) && /Nothing is kept here yet/.test(states.empty) && /could not be counted: the folder cannot be read by this program\. Try again/.test(states.failed) && /A build is running.*310 MB was freed before that/.test(states.refused) && /Nothing here can be freed/.test(states.none), 'each state is said in words: not counted, counting, nothing kept, could not be read, refused with what was freed, nothing to free');
  said(/17\.4 GB of 32 GB used/.test(states.memory) && /1,850 runs of 2,000 runs used/.test(states.plan) && /Checks 1,240 runs/.test(states.plan), `the same bar says memory, and a plan's limit in its own units ("${states.plan.slice(0, 80)}…")`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();

  const flat = await opened('flat', 340);
  await flat.page.click(`${work} button:has-text("Count")`);
  await flat.page.waitForSelector(`${work} .mg-breakdown-line`);
  const past = await flat.page.evaluate((work) => { const box = document.querySelector(`${work} .mg-storage`).getBoundingClientRect(); return [...document.querySelectorAll(`${work} .mg-storage *`)].filter((one) => one.getBoundingClientRect().right > box.right + 1).length; }, work);
  said(past === 0, `at flat in a narrow room nothing goes past its edge (${past} things)`);
  // At every width, what is said after a name is whole: beside it, or on a line of its own under it.
  const cut = [];
  for (const width of [300, 340, 380, 400, 420, 460, 520, 620]) {
    cut.push(...(await flat.page.evaluate(([work, width]) => {
      document.querySelector(work).style.width = `${width}px`;
      return [...document.querySelectorAll(`${work} .mg-breakdown-name, ${work} .mg-breakdown-name > *`)].filter((one) => one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== 'inline').map((one) => `${width}: ${one.textContent}`);
    }, [work, width])));
  }
  said(cut.length === 0, `no name and no words after one are cut at any width (${cut.join('; ') || 'none'})`);
  await flat.page.close();
} finally {
  await browser.close();
}
process.exit(end('storage'));
