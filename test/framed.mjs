// The framed slide stage's room (0.35.1), on the demo's Layout (Alt+T), as ArgoFab's carousel asks of it:
//
// - the first line measured from an element above the stage (a gap under the head), and from a share of the window;
// - the foot held: the field's top stays where it is as a remark under it comes and goes (and moves without it held);
// - the page's margin kept outside ‹ and › on a narrow window (`page-margin`), and as a length written in CSS;
// - ‹ and › at the middle of the first line and the foot's top (`navAt="between"`);
// - the foot as wide as the page (`footWidth="page"`);
// - a slide arriving already fitted: its text a step smaller than its own size, not than 1em (FitText at any level);
// - ← and → answered by a grid in a slide never also go to another slide (`defaultPrevented`);
// - the display type's smallest, constant and growth by tokens (`display-min`, `display-base`, `display-vw`);
// - every command has keys; the shot `framed-stage` held to its baseline.
//
//   node test/framed.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('framed', said);
const browser = await launch();

/** What the framed stage draws, in the window's pixels. */
const frame = (page) =>
  page.evaluate(() => {
    const box = (one) => one?.getBoundingClientRect();
    const upper = document.querySelector('.demo-layout .mg-stage-upper');
    const here = document.querySelector('.demo-layout .mg-stage-slide[data-place="here"] .demo-layout-slide');
    const first = here?.firstElementChild;
    const before = document.querySelector('.demo-layout .mg-stage-nav.is-before');
    const after = document.querySelector('.demo-layout .mg-stage-nav.is-after');
    const nav = after && !after.disabled ? after : before;
    const foot = document.querySelector('.demo-layout .mg-stage-foot');
    const field = foot?.querySelector('.mg-composer');
    return {
      upperTop: box(upper).top,
      upperHeight: box(upper).height,
      firstLine: Math.round(box(first).top),
      head: Math.round(box(document.querySelector('.demo-layout-head')).bottom),
      fieldTop: Math.round(box(field).top),
      footTop: Math.round(box(foot).top),
      footWidth: Math.round(box(foot).width),
      frameWidth: Math.round(box(document.querySelector('.demo-layout .mg-stage-frame')).width),
      frameLeft: Math.round(box(document.querySelector('.demo-layout .mg-stage-frame')).left),
      navMiddle: Math.round(box(nav).top + box(nav).height / 2),
      beforeLeft: Math.round(box(before).left),
    };
  });
const choose = async (page, group, name) => {
  await page.click(`.demo-layout-frame [role="radiogroup"][aria-label="${group}"] [role="radio"]:has-text("${name}")`);
  await page.waitForFunction(([group, name]) => document.querySelector(`.demo-layout-frame [role="radiogroup"][aria-label="${group}"] [aria-checked="true"]`)?.textContent === name, [group, name]);
};
const frames = (page, n = 2) => page.evaluate((n) => new Promise((done) => { let left = n; const one = () => (--left ? requestAnimationFrame(one) : done()); requestAnimationFrame(one); }), n);

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+t');
  await page.waitForSelector('.demo-layout [data-slide="start"]');

  // The first line from the head above the stage: its gap under it; then from a share of the window, the lower.
  await choose(page, 'First line from', 'Under the head');
  await frames(page);
  const underHead = await frame(page);
  said(Math.abs(underHead.firstLine - (underHead.head + 48)) <= 1, `the first line stands its gap under the head above the stage (${underHead.firstLine - underHead.head} px under it)`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'stage-first-share': 40 }));
  await choose(page, 'First line from', 'From the stage');
  await frames(page);
  const shared = await frame(page);
  const share = Math.round(shared.upperTop + 0.4 * shared.upperHeight);
  said(Math.abs(shared.firstLine - share) <= 1, `from the stage again, a share of its height (${shared.firstLine} px, ${share} wanted)`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'stage-first-share': 0 }));

  // The foot held: the field stays where it is as a remark under it comes and goes; not held, it moves.
  const remark = async () => {
    const was = (await frame(page)).fieldTop;
    await page.click('.demo-layout-check input');
    await page.waitForSelector('.demo-layout-under');
    await frames(page);
    const now = (await frame(page)).fieldTop;
    await page.click('.demo-layout-check input');
    await page.waitForSelector('.demo-layout-under', { state: 'detached' });
    return now - was;
  };
  const moved = await remark();
  await choose(page, 'The foot', 'Foot held');
  await frames(page);
  const stayed = await remark();
  said(moved < 0 && stayed === 0, `the foot held keeps the field where it is as a remark under it comes (${stayed} px; ${moved} px not held)`);

  // A menu opened upward from the held foot (0.46.1): whole in sight, over the slide, and a press on it reaching it.
  await page.click('.demo-agent-pick');
  await page.waitForSelector('.demo-agent-menu');
  const upward = await page.evaluate(() => {
    const menu = document.querySelector('.demo-agent-menu');
    const box = menu.getBoundingClientRect();
    const foot = document.querySelector('.demo-layout .mg-stage-foot').getBoundingClientRect();
    const hit = (x, y) => menu.contains(document.elementFromPoint(x, y));
    const middle = box.left + box.width / 2;
    return { above: box.top < foot.top, whole: hit(middle, box.top + 2) && hit(middle, box.bottom - 2) && hit(box.left + 2, box.top + box.height / 2), top: Math.round(foot.top - box.top) };
  });
  const last = await page.$('.demo-agent-menu li:nth-child(2) button');
  const lastBox = await last.boundingBox();
  await page.mouse.click(lastBox.x + lastBox.width / 2, lastBox.y + 4);
  await page.waitForSelector('.demo-agent-menu', { state: 'detached', timeout: 3000 }).catch(() => {});
  const picked = await page.textContent('.demo-agent-pick');
  said(upward.above && upward.whole && picked.trim() === 'Agent: Writer', `a menu opened upward from the held foot stands whole over the slide (${upward.top} px above the foot's top, every edge reached) and a press on an item reaches it (${picked.trim()})`);

  // ‹ and › at the middle of the first line and the foot's top.
  await choose(page, '‹ and ›', 'Nav between');
  await frames(page);
  const between = await frame(page);
  said(Math.abs(between.navMiddle - (between.firstLine + between.footTop) / 2) <= 1, `‹ and › stand at the middle of the first line and the foot's top (${between.navMiddle} of ${between.firstLine} and ${between.footTop})`);

  // The foot as wide as the page; the page's margin outside ‹ and ›, and either side of that foot.
  await choose(page, "The foot's width", 'Foot: page');
  await frames(page);
  const wide = await frame(page);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-margin': 40 }));
  await frames(page);
  const margined = await frame(page);
  said(wide.footWidth === wide.frameWidth && margined.footWidth === margined.frameWidth - 80, `the foot as wide as the page (${wide.footWidth} of ${wide.frameWidth} px), inside the page's margin (${margined.footWidth})`);
  await page.setViewportSize({ width: 900, height: 900 });
  await frames(page, 3);
  const narrow = await frame(page);
  said(narrow.beforeLeft - narrow.frameLeft >= 40, `on a narrow window ‹ keeps the page's margin outside it (${narrow.beforeLeft - narrow.frameLeft} px in)`);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.mouse.move(700, 890);
  await frames(page, 3);
  await pictures.look(page, 'framed-stage', { clip: await page.locator('.demo-layout-stage').boundingBox() });
  // A length written in CSS: 3vw of 1440 px is 43.2, held between 18 and 40; one reaching beyond its variable refused.
  const lengthSaid = await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-margin': 'clamp(18px, 3vw, 40px)' }).refused);
  await frames(page);
  const clamped = await frame(page);
  const beyond = await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-margin': '10px; color: red' }).refused[0] ?? '');
  const lengthKept = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-stage-page-margin').trim());
  said(lengthSaid.length === 0 && clamped.footWidth === clamped.frameWidth - 80 && /is not one of them\.$/.test(beyond) && lengthKept === 'clamp(18px, 3vw, 40px)', `the page's margin as a length written in CSS (clamp(18px, 3vw, 40px): the foot ${clamped.footWidth} of ${clamped.frameWidth} px), one reaching beyond it refused (${beyond.split(': ').at(-1)}) and the last good one kept`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-margin': 0 }));
  await choose(page, 'The foot', 'Foot moves');
  await choose(page, '‹ and ›', 'Nav in the room');
  await choose(page, "The foot's width", 'Foot: column');

  // A slide arriving already fitted: its text a step smaller than its own size, at any level.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'stage-first-gap': 400, 'display-max': 32, 'fit-cramped': 0.75 }));
  await page.locator('.demo-layout .mg-stage').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.demo-layout .mg-stage-slide[data-place="here"]')?.dataset.fit === '2', null, { timeout: 5000 }).catch(() => {});
  const fitted = () =>
    page.evaluate(() => {
      const text = document.querySelector('[data-slide="long"] .mg-fit');
      const display = document.createElement('h2');
      display.className = 'mg-display';
      text.parentElement.append(display);
      const own = parseFloat(getComputedStyle(display).fontSize);
      display.remove();
      return { size: parseFloat(getComputedStyle(text).fontSize), own };
    });
  const first = await fitted();
  await page.click('.demo-layout-again');
  await frames(page);
  const again = await fitted();
  said(Math.abs(first.size - first.own * 0.75) < 0.5 && Math.abs(again.size - again.own * 0.75) < 0.5, `a fitted question is a step smaller than its own ${again.own} px, drawn anew on a fitted slide too (${first.size}, then ${again.size} px)`);

  // Words placed into a slide already fitted (0.46.2) end as they would have, had they been there when it was first
  // fitted: the slide is fitted afresh. At two window sizes, as ArgoFab found it.
  const question = () =>
    page.evaluate(() => {
      const text = document.querySelector('[data-slide="long"] .mg-fit');
      const slide = text.closest('.mg-stage-slide');
      return { size: parseFloat(getComputedStyle(text).fontSize), height: Math.round(text.getBoundingClientRect().height), level: slide.dataset.fit ?? '0' };
    });
  const placed = [];
  for (const [width, height] of [[1920, 1080], [1000, 605]]) {
    await page.setViewportSize({ width, height });
    await frames(page, 3);
    await page.evaluate(() => document.querySelector('.demo-layout-shorter').click());
    await frames(page, 3);
    const late = await question();
    // Away and back: the same words there as the slide is first fitted.
    await page.locator('.demo-layout .mg-stage').focus();
    await page.keyboard.press('ArrowLeft');
    await frames(page, 2);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.demo-layout .mg-stage-slide[data-place="here"]')?.dataset.slide === 'long', null, { timeout: 5000 }).catch(() => {});
    await frames(page, 3);
    const there = await question();
    await page.evaluate(() => document.querySelector('.demo-layout-shorter').click());
    await frames(page, 3);
    placed.push({ width, late, there });
  }
  await page.setViewportSize({ width: 1440, height: 860 });
  said(placed.every(({ late, there }) => late.size === there.size && late.height === there.height && late.level === there.level), `words placed into a fitted slide end as if there from the first (${placed.map(({ width, late, there }) => `${width}: ${late.size} px, ${late.height} tall, level ${late.level}; ${there.size}, ${there.height}, ${there.level}`).join('; ')})`);

  // A grid in a slide answers ← and → itself; the stage does not also go along.
  await page.locator('[data-slide="long"] [role="radio"][aria-checked="true"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.activeElement?.textContent === 'The body line', null, { timeout: 3000 }).catch(() => {});
  await frames(page);
  const kept = await page.evaluate(() => ({ slide: document.querySelector('.demo-layout .mg-stage-slide[data-place="here"] [data-slide]')?.dataset.slide, on: document.activeElement?.textContent }));
  said(kept.slide === 'long' && kept.on === 'The body line', `→ in a grid of a slide moves along the grid, the slide staying (${kept.slide}, on ${kept.on})`);

  // The display type's smallest and its growth with the window, by tokens.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'display-max': 64, 'display-min': 20, 'display-vw': 0 }));
  await frames(page);
  const flat = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.mg-display')).fontSize));
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'display-vw': 3 }));
  await frames(page);
  const grown = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.mg-display')).fontSize));
  // ArgoFab's question, 16 px and 0.9 hundredths of the window's width: the constant is a token too.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'display-base': 16, 'display-vw': 0.9 }));
  await frames(page);
  const based = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.mg-display')).fontSize));
  said(flat === 20 && Math.abs(grown - (0.03 * 1440 + 12)) < 0.5 && Math.abs(based - (16 + 0.009 * 1440)) < 0.5, `the display type's smallest, growth and constant are tokens (${flat} px at 0 vw, ${grown} px at 3, ${based} px at 16 px and 0.9)`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('framed'));
