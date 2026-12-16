// Background work (moonglass-139), on the demo's page of it: no mark with nothing running, one as work begins saying what,
// its dot moving only while something runs and only at full; pressed, the panel of what runs with how much of the computer
// it takes, the keyboard on the choice; the three choices by the keys, each with its line, a pause and its length; Esc
// and a press again with the keyboard back on the mark; the app's way to the details; alike at flat, nothing moving with
// motion off; the shot `background-panel`.
//
//   node test/background.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('background', said);
const browser = await launch();
const work = '[data-part="working"]';
const mark = `${work} .mg-background-mark`;
const panel = '.mg-popup.mg-background:not([data-presence="leaving"])';

async function opened(tier, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', ...options });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('background-work'));
  await page.waitForSelector(work);
  await viewOpened(page, { letGo: true });
  return { page, errors, begin: () => page.click(`${work} button:has-text("Begin one")`), finish: () => page.click(`${work} button:has-text("End one")`) };
}
const until = async (page, check, ms = 4000) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
  return check();
};
const moving = (page) => page.evaluate((mark) => document.querySelector(`${mark} .mg-background-dot`)?.getAnimations().length ?? 0, mark);

try {
  const { page, errors, begin, finish } = await opened('full');
  const there = () => page.locator(mark).count();
  const none = await there();
  await begin();
  const one = [await there(), await page.locator(mark).innerText(), await moving(page)];
  await begin();
  const two = await page.locator(mark).innerText();
  said(none === 0 && one[0] === 1 && one[1] === 'Counting what is kept' && one[2] === 1 && two === '2 things running', `no mark with nothing running; as work begins it says what, its dot moving ("${one[1]}", "${two}")`);

  await page.focus(mark);
  await page.keyboard.press('Enter');
  await page.waitForSelector(panel);
  const on = () => page.evaluate(() => document.activeElement?.dataset.choice ?? null);
  said(await until(page, async () => (await on()) === 'on'), 'pressed, it opens with the keyboard on the choice as it stands');
  const items = await page.locator(`${panel} .mg-background-items > li`).allInnerTexts();
  said(items.map((each) => each.replace(/\s+/g, ' ')).join('|') === 'Counting what is kept the paint shop · 8% of the computer|Making small pictures about 3 minutes left · 21% of the computer', `what runs is named with how much of the computer it takes (${items.map((each) => each.replace(/\s+/g, ' ')).join('; ')})`);
  await page.mouse.move(2, 2);
  await until(page, () => page.evaluate((panel) => document.querySelector(panel).getAnimations().length === 0, panel));
  await pictures.look(page, 'background-panel', { clip: await page.locator(panel).boundingBox() });

  await page.keyboard.press('ArrowDown');
  const quiet = await on();
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector(`${panel} [data-pause]`);
  const lengths = await page.locator(`${panel} .mg-background-pauses label`).allInnerTexts();
  const words = await page.locator(`${panel} .mg-background-none`).innerText();
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  const tomorrow = await page.locator(`${panel} .mg-background-none`).innerText();
  said(quiet === 'quiet' && lengths.length === 3 && /for an hour/.test(words) && /until tomorrow/.test(tomorrow), `the arrows go through the three choices; paused, it asks for how long and says until when ("${words}", "${tomorrow}")`);
  await page.keyboard.press('Escape');
  const back = await until(page, async () => (await page.locator(panel).count()) === 0 && (await page.evaluate((mark) => document.activeElement === document.querySelector(mark), mark)));
  said(back && (await page.locator(mark).innerText()) === 'Background work paused' && (await moving(page)) === 0, 'Esc gives the mark the keyboard, which says it is paused and moves no more');

  await page.click(mark);
  await page.waitForSelector(panel);
  await page.click(mark);
  said(await until(page, async () => (await page.locator(panel).count()) === 0), 'the mark pressed again closes it');
  await page.click(mark);
  await page.click(`${panel} [data-choice="on"]`);
  await page.click(`${panel} .mg-background-details`);
  said(await page.waitForSelector('.mg-toast:has-text("The settings open here")', { timeout: 3000 }).then(() => true, () => false), "the app's way to the details is told");
  await finish();
  await finish();
  said(await until(page, async () => (await there()) === 0), 'with the last of it ended the mark is gone');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();

  for (const [tier, options, how] of [['flat', {}, 'at flat'], ['full', { reducedMotion: 'reduce' }, 'with motion off']]) {
    const still = await opened(tier, options);
    await still.begin();
    await still.page.click(mark);
    said((await moving(still.page)) === 0 && (await still.page.locator(panel).count()) === 1, `${how} nothing moves, and it opens alike`);
    await still.page.close();
  }
} finally {
  await browser.close();
}
process.exit(end('background'));
