// The layout tokens (decision 0052), on the demo's Layout (Alt+T) and the bubbles page: values applied while the page
// runs change the layout at once, with no reload.
//
// - applied by the app (`app.tokens.apply`): the content column's width, the first line's inset, ‹ and ›'s distance
//   from the column, the room between the stage and its field, the largest display type, the slide's duration, a long
//   text's lines and the fitted text's lines, each read from the page before and after, the page never loaded again;
// - a refused value said in a sentence, and its last good value kept;
// - applied from the demo's box by the keys (Ctrl+Enter), whole: a token it does not name goes back to its default, and
//   a bad value is said under the box;
// - ‹ and › go one slide along, are put away at an end and never move as the slides change; a slide too tall is fitted;
// - the backdrop's density applied over the bubbles page's knobs, taken in place;
// - every command has keys; the shot `tokens-layout` held to its baseline.
//
//   node test/tokens.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('tokens', said);
const browser = await launch({ webgpu: true });

/** The layout as the page draws it: each figure a token moves, in CSS pixels (and the slide's duration in ms). */
const layout = (page) =>
  page.evaluate(() => {
    const frame = document.querySelector('.demo-layout .mg-stage-frame');
    const stage = frame.querySelector('.mg-stage');
    const here = stage.querySelector(':scope > [data-place="here"]');
    const content = here.querySelector('.demo-layout-slide');
    const first = content.firstElementChild;
    const before = frame.querySelector('.mg-stage-nav.is-before').getBoundingClientRect();
    const after = frame.querySelector('.mg-stage-nav.is-after').getBoundingClientRect();
    const box = (one) => one.getBoundingClientRect();
    const remark = document.querySelector('[data-slide="start"] .mg-clamped');
    const lineHeight = remark ? parseFloat(getComputedStyle(remark).lineHeight) : 0;
    return {
      column: Math.round(box(content).width),
      firstLine: Math.round(box(first).top - box(stage).top),
      navGap: Math.round(box(content).left - before.right),
      navGapAfter: Math.round(after.left - box(content).right),
      fieldGap: Math.round(box(frame.querySelector('.mg-stage-foot')).top - box(stage).bottom),
      display: parseFloat(getComputedStyle(first).fontSize),
      slideMs: parseFloat(getComputedStyle(here).transitionDuration) * 1000,
      remarkLines: remark && lineHeight ? Math.round(box(remark).height / lineHeight) : null,
      // Where ‹ stands in the stage's frame (its own box, as the frame lays it out).
      navBefore: { x: frame.querySelector('.mg-stage-nav.is-before').offsetLeft, y: frame.querySelector('.mg-stage-nav.is-before').offsetTop },
      loaded: window.loadedOnce,
    };
  });

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  // A mark only this load of the page has: still there after, the page was never loaded again.
  await page.evaluate(() => (window.loadedOnce = Math.random()));
  const once = await page.evaluate(() => window.loadedOnce);

  // Opened by its key.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+t');
  await page.waitForSelector('.demo-layout .mg-stage-frame');
  await page.waitForFunction(() => document.querySelector('.demo-layout [data-slide="start"]'));
  const start = await layout(page);
  said(start.column === 1080 || start.column < 1080, `the Layout opens by Alt+T, its column ${start.column} px, its first line ${start.firstLine} px down`);

  // Applied by the app: each figure follows, in the next frame, the page not loaded again.
  const applied = await page.evaluate(() =>
    window.moonglassDemo.app.tokens.apply({ 'content-width': 520, 'stage-first-gap': 90, 'nav-gap': 40, 'stage-field-gap': 30, 'display-max': 20, 'slide-ms': 200, 'clamp-lines': 4 }),
  );
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const now = await layout(page);
  said(applied.refused.length === 0 && applied.changed.length === 7, `the app applies seven tokens, none refused (${applied.changed.join(', ')})`);
  said(now.column === 520, `the content column is the width applied (${start.column} → ${now.column} px)`);
  said(now.firstLine === 90, `the first line stands at the gap applied (${start.firstLine} → ${now.firstLine} px)`);
  said(now.navGap === 40 && now.navGapAfter === 40, `‹ and › stand the gap applied outside the column (${start.navGap} → ${now.navGap} and ${now.navGapAfter} px)`);
  said(now.fieldGap === 30, `the field stands the gap applied under the stage (${start.fieldGap} → ${now.fieldGap} px)`);
  said(now.display === 20, `the display type is at most the size applied (${start.display} → ${now.display} px)`);
  said(now.slideMs === 200, `a slide goes in the time applied (${start.slideMs} → ${now.slideMs} ms)`);
  said(start.remarkLines === 2 && now.remarkLines > 2, `a long text stands as the lines applied (${start.remarkLines} → ${now.remarkLines})`);
  said(now.loaded === once, 'and the page was never loaded again');

  // Refused: said, and the last good value kept.
  const refused = await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'content-width': 9000 }));
  const kept = await layout(page);
  said(refused.refused[0] === '"content-width" is a number of pixels from 320 to 2400 or a length written in CSS (by default 1080); 9000 is outside that.' && kept.column === 520, `a value refused is said, and the last good one kept (${refused.refused[0]}; ${kept.column} px)`);

  // From the demo's box, by the keys, whole: what it does not name goes back to its default; a bad value is said.
  await page.locator('.demo-layout-text').fill(JSON.stringify({ 'content-width': 640, 'fit-lines': 2 }));
  await page.locator('.demo-layout-text').focus();
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => window.moonglassDemo.app.tokens.get('content-width') === 640);
  const whole = await layout(page);
  const set = await page.evaluate(() => window.moonglassDemo.app.tokens.set());
  said(whole.column === 640 && whole.firstLine === start.firstLine && JSON.stringify(set) === '{"content-width":640,"fit-lines":2}', `a look applied whole by Ctrl+Enter: its values taken, the others back to their defaults (${JSON.stringify(set)}; first line ${whole.firstLine} px)`);
  await page.locator('.demo-layout-text').fill(JSON.stringify({ 'content-width': 640, 'fit-lines': 2, 'nav-gap': 'far' }));
  await page.keyboard.press('Control+Enter');
  const problem = await page.locator('.demo-layout-file .mg-field-problem, .demo-layout-file [role="alert"]').first().textContent({ timeout: 3000 }).catch(() => '');
  said(/"nav-gap" is a number of pixels from 0 to 200 \(by default 14\), not "far"/.test(problem ?? ''), `a bad value in the box is said under it (${problem})`);

  // ‹ and ›: one slide along, put away at an end, still in their places; the long question fitted, the first line set
  // low enough that it is too tall for the stage.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'stage-first-gap': 400 }));
  const navAt = (await layout(page)).navBefore;
  const beforeHidden = await page.locator('.mg-stage-nav.is-before').isDisabled();
  await page.click('.mg-stage-nav.is-after');
  await page.waitForFunction(() => document.querySelector('.demo-layout .mg-stage-slide[data-place="here"] [data-slide="long"]'));
  await page.waitForFunction(() => document.querySelector('.demo-layout .mg-stage-slide[data-place="here"]')?.dataset.fit === '2', null, { timeout: 3000 }).catch(() => {});
  const fitted = await page.evaluate(() => {
    const text = document.querySelector('[data-slide="long"] .mg-fit');
    const lines = Math.round(text.getBoundingClientRect().height / parseFloat(getComputedStyle(text).lineHeight));
    return { level: text.dataset.fit, lines, more: Boolean(document.querySelector('[data-slide="long"] .mg-more')) };
  });
  said(fitted.level === '2' && fitted.lines === 2 && fitted.more, `a question too long for the stage is a step smaller, then cut to the lines applied with "more" (level ${fitted.level}, ${fitted.lines} lines)`);
  await page.click('[data-slide="long"] .mg-more');
  const opened = await page.evaluate(() => document.querySelector('[data-slide="long"] .mg-fit').dataset.opened === 'true' && !document.querySelector('[data-slide="long"] .mg-more'));
  said(opened, '"more" opens it whole, and the slide scrolls in the stage');
  await page.locator('.demo-layout .mg-stage').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.demo-layout .mg-stage-slide[data-place="here"] [data-slide="done"]'));
  const atEnd = await page.locator('.mg-stage-nav.is-after').isDisabled();
  const navStill = (await layout(page)).navBefore;
  said(beforeHidden && atEnd && navStill.x === navAt.x && navStill.y === navAt.y, `‹ and › go one along (→ too), are put away at an end, and stay where they are (${navAt.x}, ${navAt.y} → ${navStill.x}, ${navStill.y}; at the start ${beforeHidden ? 'none before' : 'one before'}, at the end ${atEnd ? 'none after' : 'one after'})`);
  await page.keyboard.press('Home');
  await page.mouse.move(700, 1060);
  // The shot once the slide has come in: nothing of the stage still moving.
  await page.waitForFunction(() => document.querySelector('.demo-layout .mg-stage-slide[data-place="here"] [data-slide="start"]') && document.querySelector('.demo-layout .mg-stage').getAnimations({ subtree: true }).length === 0, null, { timeout: 5000 });
  const sideways = await page.evaluate(() => document.querySelector('.demo-layout .mg-stage').scrollLeft);
  said(sideways === 0, `the stage is never scrolled sideways by what is focused or clicked in it as a slide drifts in (${sideways} px)`);
  await pictures.look(page, 'tokens-layout', { clip: await page.locator('.demo-layout').boundingBox() });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();

  // The backdrop's density applied over the bubbles page's knobs: more bubbles, in place (the layer not put up again).
  const bubbles = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await bubbles.goto(`${address}/bubbles/?seed=5&restafter=60000&gpu=webgl2`);
  await bubbles.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  const was = await bubbles.evaluate(() => ({ target: window.moonglassBubbles.stats().sceneStats.target, canvas: document.querySelector('canvas.mg-backdrop-layer') }));
  await bubbles.evaluate(() => window.moonglassBubbles.tokens.apply({ 'backdrop-density': 2 }));
  await bubbles.waitForFunction((target) => window.moonglassBubbles.stats().sceneStats.target > target * 1.5, was.target, { timeout: 3000 }).catch(() => {});
  const more = await bubbles.evaluate(() => ({ target: window.moonglassBubbles.stats().sceneStats.target, same: window.moonglassBubbles.stats().drawn > 10 }));
  said(more.target > was.target * 1.5 && more.same, `the backdrop's density applied: ${was.target} → ${more.target} bubbles wanted, taken in place`);
  await bubbles.close();
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('tokens'));
