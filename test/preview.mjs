// A choice with a live preview beside it, and the preview box alone (moonglass-142, decision 0177), on the demo's Previews:
// the first choice's page previewed and not chosen; a page that draws its lines late inside a part that hides them laid
// out whole and scaled into the box, one wider than it too; each page loaded once and kept, hidden until it has loaded,
// in a frame of no origin with nothing fetched; the pointer previewing what it rests on and not what it crosses, and
// going into the preview; chosen by a press, the numbers and the keys, one or several, marked apart from what is
// previewed; a page's colours in the bar, changed and kept; one that cannot be loaded said so with Try again; a picture;
// seen large with its choices at hand, the same frame going on, and Esc; above its choices in a narrow room; the box
// alone with none, being made and a next version; alike at flat; the shot `preview-choice`.
//
//   node test/preview.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('preview', said);
const browser = await launch();
const choice = '[data-part="choice"]';
const option = (id) => `${choice} [data-option="${id}"]`;
const frame = (id) => `${choice} iframe[data-page="${id}"]`;

async function opened(tier, room) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  const asked = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => request.frame() !== page.mainFrame() && !/^(data|about|blob):/.test(request.url()) && asked.push(request.url()));
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('previews'));
  await page.waitForSelector(option('list'));
  // A narrow room is the part's own: the demo's side panels would take all of a narrow window.
  if (room) await page.evaluate(([choice, room]) => (document.querySelector(choice).style.width = `${room}px`), [choice, room]);
  await viewOpened(page, { letGo: true });
  return { page, errors, asked };
}
const until = async (page, check, ms = 5000) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(40)) if (await check()) return true;
  return check();
};
const shows = (page) => page.evaluate((choice) => {
  const one = document.querySelector(`${choice} .mg-preview-page:not([data-away])`);
  return { page: one?.dataset.page ?? null, of: document.querySelector(`${choice} [data-previewed]`)?.dataset.option ?? null, chosen: [...document.querySelectorAll(`${choice} [aria-checked="true"]`)].map((one) => one.dataset.option).join() };
}, choice);
/** Whether a page is whole inside its box: how large it is laid out, how it is scaled, and how far it goes past the box. */
const whole = (page, id) => page.evaluate(([frame]) => {
  const one = document.querySelector(frame);
  const [at, box] = [one.getBoundingClientRect(), one.closest('.mg-preview-stage').getBoundingClientRect()];
  return { w: one.offsetWidth, h: one.offsetHeight, by: Math.round((at.width / one.offsetWidth) * 100) / 100, past: Math.max(box.left - at.left, box.top - at.top, at.right - box.right, at.bottom - box.bottom) };
}, [frame(id)]);

try {
  const { page, errors, asked } = await opened('full');
  said(await until(page, async () => (await shows(page)).page === 'list'), 'the first choice with a page is previewed');
  const first = await shows(page);
  said(first.of === 'list' && first.chosen === '', `and is marked previewed, not chosen (${JSON.stringify(first)})`);
  const list = await (await page.waitForSelector(frame('list'))).contentFrame();
  said((await until(page, async () => { const { scroll, room } = await list.evaluate(() => ({ scroll: document.querySelector('main').scrollHeight, room: innerHeight })); return scroll <= room + 2; })), 'a page that draws its lines late inside a part that hides the rest is laid out so that it hides none');
  // Laid out again once its late lines are there: read as it stands then.
  await until(page, async () => (await whole(page, 'list')).h > 600);
  const laid = await whole(page, 'list');
  said(laid.past <= 1 && laid.by < 1 && laid.h > 600, `and is whole in the box (${laid.w} by ${laid.h} px at ${laid.by})`);
  said((await list.evaluate(() => origin)) === 'null', 'its frame has no origin');

  // The pointer: what it rests on, not what it crosses.
  await page.evaluate((frame) => void (document.querySelector(frame).kept = true), frame('list'));
  const at = async (id) => { const box = await page.locator(option(id)).boundingBox(); return [box.x + 40, box.y + box.height / 2]; };
  await page.mouse.move(...(await at('wide')));
  said(await until(page, async () => (await shows(page)).page === 'wide'), 'the choice the pointer rests on is previewed');
  said(await until(page, async () => { const one = await whole(page, 'wide'); return one.w >= 1400 && one.past <= 1; }), `a page wider than the box is whole in it too (${JSON.stringify(await whole(page, 'wide'))})`);
  const [x, y] = await at('coloured');
  await page.mouse.move(x, y);
  const stage = await page.locator(`${choice} .mg-preview-stage`).boundingBox();
  for (let k = 1; k <= 8; k += 1) await page.mouse.move(x + ((stage.x + stage.width - 60 - x) * k) / 8, y, { steps: 1 });
  await page.waitForTimeout(400);
  said((await shows(page)).page === 'wide', 'a choice crossed on the way into the preview changes nothing, and it stays as the pointer goes in');

  await page.click(option('coloured'));
  said(await until(page, async () => { const now = await shows(page); return now.page === 'coloured' && now.chosen === 'coloured'; }), 'a press chooses one and previews it');
  await page.click(option('list'));
  await until(page, async () => (await shows(page)).page === 'list');
  said(await page.evaluate((frame) => document.querySelector(frame).kept === true, frame('list')), 'a page looked at again is the one that was loaded, not loaded anew');
  await page.mouse.move(...(await at('wide')));
  await until(page, async () => (await shows(page)).page === 'wide');
  const apart = await page.evaluate(([a, b]) => [a, b].map((one) => { const style = getComputedStyle(document.querySelector(one)); return `${style.borderColor} ${style.boxShadow}`; }), [option('wide'), option('list')]);
  said(apart[0] !== apart[1] && (await shows(page)).chosen === 'list', `the one previewed is marked apart from the one chosen (${JSON.stringify(await shows(page))})`);

  // The keys.
  await page.mouse.move(2, 2);
  await page.focus(option('list'));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  said((await until(page, async () => (await shows(page)).page === 'coloured')) && (await shows(page)).chosen === 'list', 'the arrows go along the choices, previewing each and choosing none');
  await page.keyboard.press('Enter');
  said(await until(page, async () => (await shows(page)).chosen === 'coloured'), 'Enter chooses the one they are on');
  await page.keyboard.press('2');
  said(await until(page, async () => { const now = await shows(page); return now.chosen === 'wide' && now.page === 'wide'; }), 'a number chooses its choice and previews it');
  await page.click(`${choice} .demo-preview-several`);
  await page.focus(option('wide'));
  await page.keyboard.press('3');
  said(await until(page, async () => (await shows(page)).chosen === 'wide,coloured'), 'where any apply, a number adds to what is chosen');

  // The colours of the page shown.
  const bar = `${choice} .mg-preview-bar`;
  said((await page.waitForSelector(`${bar} [data-name="mark"]`, { timeout: 5000 }).then(() => true, () => false)), 'a page that says its colours has them in the bar over it');
  await page.click(`${bar} [data-name="mark"]`);
  await page.locator('.mg-swatch-picker .mg-swatch-head .mg-input').fill('#ff8844');
  const coloured = await (await page.waitForSelector(frame('coloured'))).contentFrame();
  const ink = () => coloured.evaluate(() => getComputedStyle(document.querySelector('h1')).color);
  said(await until(page, async () => (await ink()) === 'rgb(255, 136, 68)'), `a colour changed there changes the page as it is typed (${await ink()})`);
  await page.keyboard.press('Enter');
  await page.focus(option('wide'));
  await until(page, async () => (await shows(page)).page === 'wide');
  said((await page.locator(bar).count()) === 0, 'a page that says none has no bar');
  await page.focus(option('coloured'));
  await until(page, async () => (await shows(page)).page === 'coloured');
  await page.waitForSelector(`${bar} [data-name="mark"]`);
  said(await until(page, async () => (await ink()) === 'rgb(255, 136, 68)'), 'and looked at again, the page is in the colours it was left in');
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(250);
  await pictures.look(page, 'preview-choice', { clip: await page.locator(`${choice} .mg-previewchoice`).boundingBox() });

  // Large, with the choices at hand, and the same page going on.
  await page.evaluate((frame) => void (document.querySelector(frame).kept = true), frame('coloured'));
  await page.click(`${choice} .mg-preview-larger`);
  const large = await page.evaluate((choice) => { const box = document.querySelector(`${choice} .mg-previewchoice`).getBoundingClientRect(); return { w: Math.round(box.width), h: Math.round(box.height), options: document.querySelector(`${choice} .mg-preview-options`).getBoundingClientRect().width > 0 }; }, choice);
  said(large.w === 1440 && large.h === 900 && large.options, `seen large it is over the whole window with its choices at hand (${large.w} by ${large.h})`);
  await page.keyboard.press('1');
  said(await until(page, async () => (await shows(page)).page === 'list'), 'a number chooses there too');
  await page.keyboard.press('Escape');
  said((await until(page, async () => (await page.locator(`${choice} .mg-previewchoice[data-large]`).count()) === 0)) && (await page.evaluate((frame) => document.querySelector(frame).kept === true, frame('coloured'))), 'Esc brings it back, and no page was loaded anew');

  await page.focus(option('picture'));
  said(await until(page, async () => (await shows(page)).page === 'picture'), 'a picture is previewed as one');
  await page.focus(option('broken'));
  said(await page.waitForSelector(`${choice} .mg-preview-none[role="alert"] button`, { timeout: 25_000 }).then(() => true, () => false), 'a page that cannot be loaded is said so in words, with Try again');
  const tries = asked.filter((one) => one.includes('no-such-page')).length;
  await page.click(`${choice} .mg-preview-none[role="alert"] button`);
  said(tries === 2 && (await until(page, async () => asked.filter((one) => one.includes('no-such-page')).length === 3)), `it was asked for once more by itself, and again by the press (${tries} before it)`);
  await page.focus(option('none'));
  await page.waitForTimeout(100);
  const last = await shows(page);
  said(last.of !== null && last.of !== 'none', `a choice with no page of its own leaves what was resting (${JSON.stringify(last)})`);

  // The box alone.
  const box = '[data-part="box"]';
  const state = () => page.evaluate((box) => ({ words: document.querySelector(`${box} .mg-preview-stage`).innerText.trim().replace(/\s+/g, ' '), bar: document.querySelector(`${box} .mg-preview-name`)?.innerText.replace(/\s+/g, ' ') ?? null, page: document.querySelector(`${box} .mg-preview-page:not([data-away])`)?.dataset.page ?? null }), box);
  const none = await state();
  const act = (n) => page.locator(`${box} .demo-doing-acts button`).nth(n).click();
  await act(0);
  const making = await state();
  await act(1);
  await until(page, async () => (await state()).page === 'made-1');
  const made = await state();
  await act(0);
  const next = await state();
  said(none.words === 'Nothing to preview yet.' && /Making version 1/.test(making.words) && made.page === 'made-1' && /Paint shop.*Version 1/.test(made.bar) && next.page === 'made-1' && /Making version 2/.test(next.words), `the box alone says there is none, that one is being made, then shows it with its version, and the next being made over it (${[none, making, made, next].map((one) => `"${one.words}"`).join(', ')})`);
  said(asked.every((one) => one.includes('no-such-page')), `nothing else was fetched by a framed page (${asked.length} requests)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();

  const narrow = await opened('flat', 480);
  const order = await narrow.page.evaluate((choice) => { const [a, b] = ['.mg-preview-stage', '.mg-preview-options'].map((one) => document.querySelector(`${choice} ${one}`).getBoundingClientRect()); return { over: a.bottom <= b.top, wide: Math.round(a.width - b.width) }; }, choice);
  said(order.over && Math.abs(order.wide) <= 2, `at flat in a narrow room the preview is over its choices, as wide as they are (${JSON.stringify(order)})`);
  said(await until(narrow.page, async () => (await shows(narrow.page)).page === 'list'), 'and shows its page alike');
  await narrow.page.close();
} finally {
  await browser.close();
}
process.exit(end('preview'));
