// A hint too long for an empty box (moonglass-385), in a composer 360 px wide: where the box is one line tall the hint is
// one line ending in "…", nothing of a second line in the box, the whole of it in a tip; the box no taller, what is written
// wrapping as ever. Where the empty box holds more lines (the bar), the hint wraps.

import { readPng } from '../src/check/png.mjs';

const HINT = 'Say who this is for and what you would like them to do with it';
const SHORT = 'Write here';

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));

/** The pixels of the field as it is seen, from `from` CSS pixels below its top down. */
async function seen(field, from = 0) {
  const { width, data } = readPng(await field.screenshot({ caret: 'hide', animations: 'disabled' }));
  return Buffer.from(data.subarray(Math.ceil(from) * width * 4));
}

const state = (field) =>
  field.evaluate((area) => ({ height: area.getBoundingClientRect().height, tip: area.dataset.tip ?? null, described: area.getAttribute('aria-describedby') }));

/** Where the hint's second line would begin. */
const secondLine = (field) => field.evaluate((area) => parseFloat(getComputedStyle(area).paddingTop) + parseFloat(getComputedStyle(area).lineHeight));

/** Whether the field draws nothing from its second line down that it would not draw with no hint. */
async function nothingBelow(field) {
  const from = await secondLine(field);
  const hinted = await seen(field, from);
  const words = await field.getAttribute('placeholder');
  await field.evaluate((area) => (area.placeholder = ' '));
  const bare = await seen(field, from);
  await field.evaluate((area, words) => (area.placeholder = words), words);
  return hinted.equals(bare);
}

/** `hint(words)` gives the box its hint, as its app does. */
export async function checkHint(page, selector, said, name, hint) {
  const field = page.locator(selector);
  const width = async (px) => {
    await field.evaluate((area, px) => Object.assign(area.closest('.mg-composer').style, { width: px + 'px', boxSizing: 'border-box' }), px);
    await frames(page);
  };
  // The hint the app gives, then the box narrowed by a pixel, as a box whose size changes is.
  const say = async (words) => {
    await hint(words);
    await width(361);
    await width(360);
    await field.evaluate((area) => area.blur());
  };
  // Whether an ellipsis is drawn: the picture changes when the cut is made a bare one.
  const dotted = async () => {
    const drawn = await seen(field);
    const clip = await page.addStyleTag({ content: '.mg-composer-field:placeholder-shown, .mg-composer-field::placeholder { text-overflow: clip !important; }' });
    const clipped = await seen(field);
    await clip.evaluate((style) => style.remove());
    return !drawn.equals(clipped);
  };

  await say(SHORT);
  // A box its panel cuts would hide the "…" and still pass for one that has it.
  const whole = await field.evaluate((area) => {
    const send = area.closest('.mg-composer').querySelector('.mg-composer-send');
    const at = send.getBoundingClientRect();
    return send.contains(document.elementFromPoint(at.right - 2, at.top + at.height / 2));
  });
  said(whole, `${name}: the composer is whole in its panel at 360 px`);
  said((await state(field)).tip === null && !(await dotted()), `${name}: a hint that fits has no "…" and no tip`);

  for (const size of [1, 1.5]) {
    await page.evaluate((size) => document.documentElement.style.setProperty('--mg-size', String(size)), size);
    await say(SHORT);
    const rest = await state(field);
    await say(HINT);
    const long = await state(field);
    said(await nothingBelow(field), `${name} at text size ${size}: the hint's second line is nowhere in the box`);
    said(await dotted(), `${name} at text size ${size}: the hint ends in "…"`);
    said(long.height === rest.height, `${name} at text size ${size}: the empty box is as tall as with a short hint (${long.height} px, ${rest.height} px)`);
    said(long.tip === HINT && long.described === null, `${name} at text size ${size}: the whole hint is the box's tip, and nothing more is read out (${long.tip})`);
  }
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-size'));
  await say(HINT);

  await page.mouse.move(0, 0);
  await field.hover();
  const tipped = await page.getByRole('tooltip').filter({ hasText: HINT }).waitFor({ timeout: 3000 }).then(() => true, () => false);
  said(tipped, `${name}: pointed at, the whole hint is shown`);

  const empty = await state(field);
  await field.click();
  await page.keyboard.type('A');
  await frames(page);
  const one = await state(field);
  await page.keyboard.press('Backspace');
  await frames(page);
  const again = await state(field);
  said(one.height === empty.height && again.height === empty.height && one.tip === null && again.tip === HINT, `${name}: the first letter and taking it away change no height (${empty.height}, ${one.height}, ${again.height} px), and the tip is the empty box's alone`);
  await page.keyboard.type(HINT);
  await frames(page);
  const written = await state(field);
  said(written.height > empty.height, `${name}: words written go on to a second line (${written.height} px)`);
  await field.fill('');
  await field.evaluate((area) => area.blur());

  // A change of the box's width is measured anew, and a change of the text size alone.
  await hint(SHORT);
  await width(900);
  await hint(HINT);
  await width(901);
  const roomy = await state(field);
  await width(360);
  const narrowed = await state(field);
  said(roomy.tip === null && narrowed.tip === HINT, `${name}: a box with room has no tip, and gets one as it is narrowed`);
  // The narrowest box, in steps of 20 px, that holds the whole hint.
  let px = 360;
  while ((await state(field)).tip !== null && px < 900) await width((px += 20));
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-size', '1.5'));
  await frames(page);
  const larger = await state(field);
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-size'));
  await frames(page);
  const back = await state(field);
  said(larger.tip === HINT && back.tip === null, `${name}: in a box of ${px} px larger letters cut the hint and give the tip, and the usual ones take it away`);
}

/** Where the empty box holds two lines, as the bar does: the hint wraps in it, and no tip says it again. */
export async function checkHintWraps(page, selector, said, name) {
  const field = page.locator(selector);
  await field.evaluate((area, words) => {
    area.placeholder = words;
    area.closest('.mg-composer').style.width = '360px';
  }, HINT);
  await frames(page);
  await field.evaluate((area) => area.blur());
  const wraps = !(await nothingBelow(field));
  const { tip } = await state(field);
  said(wraps && tip === null, `${name}: the empty box holds two lines, so the hint wraps and has no tip`);
}
