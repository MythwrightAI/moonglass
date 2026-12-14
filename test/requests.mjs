// The demo's Requests (Alt+Shift+Q), measured against what another client draws: a title renamed in place at the head's
// own size (gap 92); a method's mark in a state's ink on the quiet ground, 15 px tall in the code's type (86); a box's
// height, room and ground, a button's words' weight and a quiet button, by tokens and a class (87); a label beside its
// box in the code's dim type and a group's room by tokens (88); a group with no box, its legend a heading (96); a
// compact head's room above its title, and a top row's
// title's size and weight (85, on the Guide). Its shot `requests-page` is held to a baseline.
//
//   node test/requests.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('requests', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+Q');
  const view = '.mg-view:not([hidden]) .mg-page[aria-label="Requests"]';
  await page.waitForSelector(`${view} .demo-requests`, { timeout: 10000 });
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const ink = (css) =>
    page.evaluate((css) => {
      const probe = Object.assign(document.createElement('span'), { style: `color: ${css}` });
      document.body.append(probe);
      const got = getComputedStyle(probe).color;
      probe.remove();
      return got;
    }, css);

  // The title renamed in place at the head's own size and weight, before and while it has the keyboard.
  const titleLook = () => page.evaluate((view) => {
    const words = getComputedStyle(document.querySelector(`${view} .mg-titlefield-words`));
    const head = getComputedStyle(document.querySelector(`${view} .mg-page-title`));
    return { words: `${words.fontSize}/${words.fontWeight}`, head: `${head.fontSize}/${head.fontWeight}` };
  }, view);
  const resting = await titleLook();
  await page.locator(`${view} .mg-titlefield-words`).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' v2');
  const renaming = await titleLook();
  await page.keyboard.press('Enter');
  const renamed = await page.locator(`${view} .mg-titlefield-words`).inputValue();
  said(resting.words === resting.head && resting.words === '20px/650' && renaming.words === '20px/650' && renamed === 'Orders API v2', `a title renamed in place at the head's size (${resting.words}, while renamed ${renaming.words}), kept as "${renamed}"`);

  // A method's mark: the code's type at 11 px and 600, 15 px tall, in its state's ink on a quiet ground.
  const marks = await page.evaluate((view) =>
    [...document.querySelectorAll(`${view} .mg-pill-mark`)].map((one) => {
      const css = getComputedStyle(one);
      return { text: one.textContent, tall: one.getBoundingClientRect().height, font: `${css.fontSize}/${css.fontWeight}`, mono: css.fontFamily.includes('mono') || css.fontFamily.includes('Mono'), ink: css.color, ground: css.backgroundColor };
    }), view);
  const inks = [await ink('var(--mg-good, var(--mg-go))'), await ink('var(--mg-info, var(--mg-cat-7))'), await ink('var(--mg-error)')];
  said(marks.length === 3 && marks.every((one, at) => Math.abs(one.tall - 15) < 0.6 && one.font === '11px/600' && one.mono && one.ink === inks[at] && one.ground !== 'rgba(0, 0, 0, 0)'), `methods as marks (${marks.map((one) => `${one.text} ${one.tall} px`).join(', ')}) at 11 px and 600 in the code's type, each in its state's ink on a quiet ground`);

  // A label beside its box, in the code's dim type.
  const beside = await page.evaluate((view) => {
    const label = document.querySelector(`${view} .mg-field-beside .mg-field-label`);
    const box = document.querySelector(`${view} .mg-field-beside .mg-input`);
    const [l, b] = [label.getBoundingClientRect(), box.getBoundingClientRect()];
    return { before: l.right <= b.left, sameRow: Math.abs((l.top + l.bottom) / 2 - (b.top + b.bottom) / 2) < 2, font: getComputedStyle(label).fontFamily, size: getComputedStyle(label).fontSize };
  }, view);
  said(beside.before && beside.sameRow && /mono/i.test(beside.font) && beside.size === '12px', `a label beside its box at its left, on its middle, in the code's type at ${beside.size}`);

  // A group with no box, its legend a heading over its fields (gap 96): 12 px at 600 in the dim ink, 8 px over its
  // first field, flush with it; its heading by tokens.
  const headed = () =>
    page.evaluate((view) => {
      const group = document.querySelector(`${view} .mg-fieldset[data-look="heading"]`);
      const legend = group.querySelector('legend');
      const label = group.querySelector('.mg-field-label');
      const css = getComputedStyle(group);
      const said = getComputedStyle(legend);
      const [g, l, f] = [group, legend, label].map((one) => one.getBoundingClientRect());
      const dim = getComputedStyle(document.documentElement).getPropertyValue('--mg-dim').trim();
      return { box: `${css.borderTopWidth} ${css.paddingTop} ${css.paddingLeft}`, font: `${said.fontSize}/${said.fontWeight}`, under: Math.round((f.top - l.bottom) * 10) / 10, flush: Math.abs(l.left - f.left) < 0.5 && Math.abs(l.left - g.left) < 0.5, top: Math.abs(l.top - g.top) < 0.5, ink: said.color, dim };
    }, view);
  const plain = await headed();
  const named = await page.getByRole('group', { name: 'Headers' }).count();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'field-heading-size': 13, 'field-heading-weight': 700, 'field-heading-under': 4 }));
  await frame();
  const headTuned = await headed();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'field-heading-size': 12, 'field-heading-weight': 600, 'field-heading-under': 8 }));
  said(plain.box === '0px 0px 0px' && plain.font === '12px/600' && plain.under === 8 && plain.flush && plain.top && named === 1 && headTuned.font === '13px/700' && headTuned.under === 4, `a group with no box (${plain.box}), its heading ${plain.font} at its top, ${plain.under} px over its first field and flush with it, named by it; by tokens ${headTuned.font}, ${headTuned.under} px over`);

  // The box, the buttons and the group by tokens, as another client draws them.
  const usualWeight = await page.evaluate((view) => getComputedStyle(document.querySelector(`${view} .mg-button.primary`)).fontWeight, view);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'input-height': 32.8, 'input-pad-block': 6, 'input-pad-inline': 9, 'input-ground': 'page', 'button-weight': 400, 'field-group-top': 8, 'field-group-side': 10, 'field-group-bottom': 10 }));
  await frame();
  const tuned = await page.evaluate((view) => {
    const box = document.querySelector(`${view} .mg-input`);
    const css = getComputedStyle(box);
    const group = getComputedStyle(document.querySelector(`${view} .mg-fieldset`));
    const quiet = getComputedStyle(document.querySelector(`${view} .mg-button.ghost`));
    return {
      tall: box.getBoundingClientRect().height,
      pad: `${css.paddingTop} ${css.paddingLeft}`,
      ground: css.backgroundColor,
      weight: getComputedStyle(document.querySelector(`${view} .mg-button.primary`)).fontWeight,
      quietWeight: quiet.fontWeight,
      group: `${group.paddingTop} ${group.paddingRight} ${group.paddingBottom}`,
      quiet: `${quiet.backgroundColor} ${quiet.borderTopColor}`,
    };
  }, view);
  const pageGround = await page.evaluate(() => {
    // Said the way the box's is (a mix), so both are written in one colour space.
    const probe = Object.assign(document.createElement('span'), { style: 'background: color-mix(in srgb, var(--mg-bg) 100%, transparent)' });
    document.body.append(probe);
    const got = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return got;
  });
  await page.locator(`${view} .mg-button.ghost`).first().hover();
  // Waited for: a control's ground may ease in.
  await page.waitForFunction((view) => getComputedStyle(document.querySelector(`${view} .mg-button.ghost`)).backgroundColor !== 'rgba(0, 0, 0, 0)', view, { timeout: 2000 }).catch(() => {});
  const pointed = await page.evaluate((view) => getComputedStyle(document.querySelector(`${view} .mg-button.ghost`)).backgroundColor, view);
  said(Math.abs(tuned.tall - 32.8) < 0.3 && tuned.pad === '6px 9px' && tuned.ground === pageGround && usualWeight === '600' && tuned.quietWeight === '400' && tuned.group === '8px 10px 10px', `a box ${tuned.tall} px tall, ${tuned.pad} in, on the page's ground; a button's words at ${tuned.quietWeight}; a group ${tuned.group} in, by tokens`);
  said(tuned.quiet === 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)' && pointed !== 'rgba(0, 0, 0, 0)', `a quiet button with no ground or line (${tuned.quiet}) until pointed at (${pointed})`);

  // A compact head's room above its title.
  const titleTop = () => page.evaluate((view) => Math.round(document.querySelector(`${view} .mg-page-title`).getBoundingClientRect().top - document.querySelector(view).getBoundingClientRect().top), view);
  const before = await titleTop();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-head-top': 7 }));
  await frame();
  const higher = await titleTop();
  said(before - higher === 7, `a compact head's room above its title by its token: the title ${before} px down, then ${higher}`);

  await page.mouse.move(5, 890);
  await pictures.look(page, 'requests-page', { clip: await page.locator(view).boundingBox(), mask: ['.mg-toasts'] });
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'input-height': 32, 'input-pad-block': 5, 'input-pad-inline': 8, 'input-ground': 'tint', 'button-weight': 500, 'field-group-top': 10, 'field-group-side': 12, 'field-group-bottom': 0, 'page-head-top': 14 }));

  // A top row's title at a page's own size and weight (the Guide).
  await page.keyboard.press('Alt+Shift+G');
  const top = '.mg-view:not([hidden]) .mg-page-top .mg-page-title';
  await page.waitForSelector(top, { timeout: 5000 });
  const topUsual = await page.evaluate((top) => `${getComputedStyle(document.querySelector(top)).fontSize}/${getComputedStyle(document.querySelector(top)).fontWeight}`, top);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-top-title-size': 20, 'page-top-title-weight': 650 }));
  await frame();
  const topTuned = await page.evaluate((top) => ({ font: `${getComputedStyle(document.querySelector(top)).fontSize}/${getComputedStyle(document.querySelector(top)).fontWeight}`, row: Math.round(document.querySelector(top).closest('.mg-page-head').getBoundingClientRect().height) }), top);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-top-title-size': 13, 'page-top-title-weight': 600 }));
  said(topUsual === '13px/600' && topTuned.font === '20px/650' && topTuned.row === 44, `a top row's title by its tokens (${topUsual}, then ${topTuned.font}), the row still ${topTuned.row} px`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('requests'));
