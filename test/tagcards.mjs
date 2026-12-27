import { build } from 'esbuild';
import { launch, reporter } from '../src/check/browser.mjs';

const { said, end } = reporter();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 580 } });
  page.setDefaultTimeout(3000);
  await page.evaluate(() => document.documentElement.dataset.theme = 'grid-iron');
  await page.addStyleTag({ path: 'dist/demo.css' });
  const fixture = await build({ entryPoints: ['test/tagcase.tsx'], bundle: true, write: false });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  const card = n => page.locator('[data-card-at="' + n + '"]');
  const shape = await card(0).evaluate(c => {
    const box = c.getBoundingClientRect();
    const words = c.querySelector('.mg-card-words');
    const foot = c.querySelector('.mg-card-tags');
    if (!words || !foot) return [];
    return [box.width, box.height, parseFloat(getComputedStyle(c).borderRadius), parseFloat(getComputedStyle(words).fontSize),
      parseFloat(getComputedStyle(foot).gap), ...[c.firstElementChild, words, foot].map(el => el.getBoundingClientRect().top - box.top)];
  });
  said(shape.length && shape.every((n,i) => Math.abs(n - [241.6,98,10,12.5,5,13,38.84,63.97][i]) < .2), 'Card, words and tags match the drawing at 1280 px (' + shape.join(', ') + ')');
  const ink = el => {
    const style = getComputedStyle(el);
    return [style.color, style.backgroundColor, style.boxShadow].join(' ');
  };
  said(await card(0).locator('.mg-choice-tag').evaluate(ink) === await page.locator('.mg-table .mg-choice-tag').first().evaluate(ink),
    'The stage has the same text, background and edge colours as in the table');
  const rich = card(5);
  said(await rich.locator('.mg-choice-tag').count() === 3 && await rich.locator('[data-colour="red"] .mg-choice-tag').count() === 1 &&
    await rich.locator('.mg-avatar').count() === 1 && await rich.locator('.mg-linked-row').count() === 1, 'Choices, list tags, people and linked rows use their own parts and keep cell colour');
  said(await page.getByRole('gridcell', {name:/Stage Shipped.*Labels Gold.*Labels Blue.*Owner Eve Green.*Parts Open Wheel/}).count() > 0, 'Every value is heard after its column');
  const wrapped = await rich.evaluate(c => {
    const box = c.getBoundingClientRect();
    const words = c.querySelector('.mg-card-words');
    return box.height === c.nextElementSibling.getBoundingClientRect().height &&
      Math.abs(words.clientHeight - 3 * parseFloat(getComputedStyle(words).lineHeight)) < 1 &&
      words.scrollHeight > words.clientHeight && c.querySelector('.mg-card-tags').offsetHeight > 40 &&
      c.scrollHeight === c.clientHeight;
  });
  said(wrapped, 'Three lines of text and two rows of tags fit, with the next card as tall');
  await rich.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  said(await page.title() === 'p1', 'Tab and Enter open only the linked row');
  await page.setViewportSize({ width: 390, height: 580 });
  await page.waitForFunction(() => document.querySelector('.mg-card').offsetWidth === 366);
  await rich.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  said(await page.title() === 'SO-52007', 'Down and Enter open the following card at 390 px');
  await page.keyboard.press('End');
  await card(2399).waitFor();
  said(await page.locator('.mg-card').count() < 20 && (await card(2399).boundingBox()).y < 580, 'End reaches the last order with only a window drawn');
  // A line just above the viewport expands after a fast scroll. Its neighbour stays put.
  await page.locator('.mg-cards').evaluate(el => el.scrollTop = 108000);
  await page.waitForFunction(() => document.querySelector('[data-card-at="1000"]'));
  const anchored = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const current = document.querySelector('[data-card-at="1000"]');
    const before = current.getBoundingClientRect().top;
    const above = [...document.querySelectorAll(".mg-card")].find(el => el.getBoundingClientRect().bottom < -12);
    above.style.minHeight = '300px';
    const origin = above.parentElement.nextElementSibling.style.top;
    const until = performance.now() + 1500;
    while (above.parentElement.nextElementSibling.style.top === origin) {
      if (performance.now() > until) return false;
      await frame();
    }
    return Math.abs(current.getBoundingClientRect().top - before) <= 1;
  });
  said(anchored, 'Measuring a taller card above the viewport keeps the order being read still');
  const still = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const top = () => document.querySelector('[data-card-at="1000"]')?.getBoundingClientRect().top ?? null;
    const before = top();
    window.again();
    for (let n = 0; n < 6; n += 1) await frame();
    return { before, after: top(), stage: document.querySelector('[data-card-at="1001"] .mg-choice-tag')?.textContent };
  });
  said(still.stage?.includes('Queued') && still.after !== null && Math.abs(still.after - still.before) <= 1, `A row changed leaves the order being read where it is (${still.before} then ${still.after})`);
  process.exitCode = end('tagcards');
} finally { await browser.close(); }
