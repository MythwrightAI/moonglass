// What an agent is doing (moonglass-143), on the demo's Doing: the short line beside its name opened by a press, Enter and
// Space and closed by Esc with the keyboard on it; the list's lines told apart by mark and word, a long one folded with
// "more", the one being done in view and how long it has stood; a change sliding in and read out once, several at once as
// one; nothing running at rest; none with motion off; nothing drawn for an empty list; alike at flat; the shot `doing`.
//
//   node test/doing.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { framesAsked, launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('doing', said);
const browser = await launch();
const [short, list] = ['[data-part="short"]', '[data-part="list"]'];

async function opened(query, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark', ...options });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/${query}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('doing'));
  await page.waitForSelector(`${short} .mg-doing-line`);
  await viewOpened(page, { letGo: true });
  // What is read out, as it is put there.
  await page.evaluate((short) => {
    window.readOut = [];
    const voice = document.querySelector(`${short} .mg-doing-voice`);
    new MutationObserver(() => voice.textContent && window.readOut.push(voice.textContent)).observe(voice, { childList: true, characterData: true, subtree: true });
  }, short);
  return { page, errors };
}
const until = async (page, check, ms = 3000) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
  return check();
};

try {
  const { page, errors } = await opened('?still&tier=full');
  const line = `${short} .mg-doing-line`;
  const words = () => page.locator(line).innerText().then((text) => text.replace(/\s+/g, ' ').trim());
  const open = () => page.locator(`${short} .mg-doing-open:not([data-presence="leaving"]) .mg-doing-list`).count().then((n) => n > 0);
  const told = () => page.getAttribute(line, 'aria-expanded');
  said((await words()) === 'Planner Choosing the stack, 2 of 5 for 2 min', `one line beside the name says what is being done, how far and for how long ("${await words()}")`);

  const ways = [];
  await page.click(line);
  ways.push((await until(page, open)) && (await told()) === 'true');
  await page.click(line);
  ways.push((await until(page, async () => !(await open()))) && (await told()) === 'false');
  for (const key of ['Enter', 'Space']) {
    await page.focus(line);
    await page.keyboard.press(key);
    ways.push(await until(page, open));
    await page.keyboard.press('Escape');
    ways.push((await until(page, async () => !(await open()))) && (await page.evaluate((line) => document.activeElement === document.querySelector(line), line)));
  }
  said(ways.every(Boolean), `a press opens it and closes it, Enter and Space open it, and Esc closes it with the keyboard on the line (${ways.join(', ')})`);

  const drawn = await page.evaluate((list) =>
    [...document.querySelectorAll(`${list} .mg-doing-step`)].map((one) => {
      const mark = one.querySelector('.mg-step-mark');
      const inner = getComputedStyle(mark, '::after');
      return { state: one.dataset.state, word: one.querySelector('.mg-doing-state').textContent.trim(), shape: `${getComputedStyle(mark).backgroundColor === 'rgba(0, 0, 0, 0)' ? 'ring' : 'disc'}${inner.content === 'none' ? '' : inner.borderBottomStyle === 'solid' ? ' tick' : ' dot'}`, current: one.getAttribute('aria-current') };
    }), list);
  const shapes = Object.fromEntries(drawn.map((one) => [one.state, one.shape]));
  said(drawn.map((one) => one.word).join('|') === 'Done|Doing for 2 min|Waiting|Waiting|Waiting', `each line says how it stands in a word (${drawn.map((one) => one.word).join(', ')})`);
  said(new Set(Object.values(shapes)).size === 3, `and by a mark of its own shape, not by colour alone (${JSON.stringify(shapes)})`);
  said(drawn.filter((one) => one.current === 'step').length === 1 && drawn[1].current === 'step', 'the one being done is the current step to a screen reader');

  const long = page.locator(`${list} .mg-doing-step`).nth(2);
  const tall = () => long.evaluate((one) => one.getBoundingClientRect().height);
  const folded = await tall();
  const more = long.locator('.mg-more');
  said((await more.count()) === 1 && (await page.locator(`${list} .mg-more`).count()) === 1, 'only the long line is folded, with "more"');
  await more.click();
  said((await until(page, async () => (await tall()) > folded + 10)) && (await more.innerText()) === 'less', `"more" opens it whole (${folded.toFixed(0)} to ${(await tall()).toFixed(0)} px)`);
  await more.click();
  await until(page, async () => Math.abs((await tall()) - folded) < 1);

  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  await page.click(line);
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  // What opening it set going comes to an end, and nothing after it begins.
  await page.waitForFunction(() => [...document.querySelectorAll('.demo-smallparts')].every((one) => one.getAnimations({ subtree: true }).every((each) => each.playState !== 'running')), null, { timeout: 5000 }).catch(() => {});
  const still = await page.evaluate(() => [...document.querySelectorAll('[data-view="doing"], .demo-smallparts')].flatMap((one) => one.getAnimations({ subtree: true })).filter((one) => one.playState === 'running').map((one) => `${one.animationName ?? one.transitionProperty} on ${one.effect.target.className}`));
  const asked = await framesAsked(page, 1500);
  said(still.length === 0, `nothing of it runs at rest (${still.join(', ') || 'no'} animations; the page asked for ${asked.asked} frames in 1.5 s)`);
  await pictures.look(page, 'doing', { clip: await page.evaluate(([short, list]) => { const [a, b] = [short, list].map((one) => document.querySelector(one).getBoundingClientRect()); const left = Math.min(a.left, b.left) - 8; const top = a.top - 8; return { x: left, y: top, width: Math.max(a.right, b.right) - left + 8, height: b.bottom - top + 8 }; }, [short, list]) });

  // Three steps on, one at a time and at once.
  await page.evaluate(() => void (window.readOut.length = 0));
  const next = page.locator('.demo-doing-acts button').nth(0);
  await next.click();
  const slid = await page.evaluate((short) => document.querySelector(`${short} .mg-doing-now`).hasAttribute('data-came'), short);
  await page.waitForTimeout(1500);
  const once = await page.evaluate(() => [...window.readOut]);
  said(slid && once.length === 1 && / 3 of 5$/.test(once[0]), `a change slides in and is read out once ("${once.map((one) => `${one.slice(0, 20)}…${one.slice(-8)}`).join('", "')}")`);
  await next.click();
  await next.click();
  await page.waitForTimeout(1500);
  const both = await page.evaluate(() => window.readOut.slice(1));
  said(both.length === 1 && both[0] === 'Running its checks, 5 of 5', `two at once are read out as one ("${both.join('", "')}")`);
  said((await words()) === 'Planner Running its checks, 5 of 5', `just begun, how long is not said yet ("${await words()}")`);

  await page.locator('.demo-doing-acts button').nth(1).click();
  await page.locator('.demo-doing-acts button').nth(1).click();
  await page.waitForTimeout(100);
  const seen = await page.evaluate((list) => {
    const held = document.querySelector(`${list} .mg-doing-list`);
    const [box, one] = [held.getBoundingClientRect(), held.querySelector('[aria-current="step"]').getBoundingClientRect()];
    return { inside: one.top >= box.top - 1 && one.bottom <= box.bottom + 1, scrolls: held.scrollHeight > held.clientHeight, tab: held.tabIndex };
  }, list);
  said(seen.inside && seen.scrolls && seen.tab === 0, `a list longer than its room scrolls in it, the line being done in view and the list a stop of Tab's (${JSON.stringify(seen)})`);

  await next.click();
  said(await until(page, async () => /^Planner Next: Looking over page 1, 6 of 21$/.test(await words())), `between two, the next to come is said ("${await words()}")`);
  await page.locator('.demo-doing-acts button').nth(2).click();
  said(await until(page, async () => (await page.locator('.mg-doing, .mg-doing-list').count()) === 0), 'an empty list draws nothing');
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors[0]}` : ''}`);
  await page.close();

  // Motion off, and the flat tier.
  const calm = await opened('?still&tier=full', { reducedMotion: 'reduce' });
  await calm.page.locator('.demo-doing-acts button').nth(0).click();
  const moving = await calm.page.evaluate(() => document.querySelector('.demo-smallparts').getAnimations({ subtree: true }).length);
  said(moving === 0, `with motion off a change is there at once (${moving} animations)`);
  await calm.page.close();
  const flat = await opened('?still&tier=flat');
  await flat.page.click(`${short} .mg-doing-line`);
  said(await until(flat.page, async () => (await flat.page.locator(`${short} .mg-doing-step`).count()) === 5), 'at flat it opens alike');
  await flat.page.close();
} finally {
  await browser.close();
}
process.exit(end('doing'));
