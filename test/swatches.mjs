// The Swatches page and the image template (moonglass-100 and 103, decision 0159): a colour field taking a colour's
// transparency, its strip over a checkerboard, written as eight digits or rgba and a solid one as it came; a swatch
// whose single press is the app's, whose double press, Enter or Space opens the picker beside it with the colour
// changing live, Enter keeping it and Esc putting it back; one that only shows; a pair with its swap and reset; the
// image template's brush and background colours the same, X and D still theirs; and no swatch in a template drawn
// outside the part. The shot `swatch-picker`.
//
//   node test/swatches.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('swatches', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-swatches';
/** Waits until the keyboard is on what `test` says (a focus given a frame later). */
const focusOn = (page, test) => page.waitForFunction(test, null, { timeout: 3000 }).catch(() => {});
const onSquare = () => document.activeElement?.classList.contains('mg-colour-square');
const onSwatch = () => document.activeElement?.classList.contains('mg-swatch');
const TEMPLATES = ['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation'];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('Open view: Swatches');
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Swatches', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await viewOpened(page);
  await page.waitForSelector(`${view} [data-said="fields"]`);
  const told = (which) => page.locator(`${view} [data-said="${which}"]`).textContent().then((text) => text.split(' · '));
  const until = async (check, ms = 3000) => {
    for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
    return check();
  };
  const fields = `${view} [data-part="alpha"] .mg-colourfield`;
  const picker = '.mg-colourpicker:not([data-presence="leaving"])';
  // A picker gives its square the keyboard in a frame after it opens; a strip focused before that would lose it.
  const squareHeld = () => page.waitForFunction(() => document.activeElement?.classList.contains('mg-colour-square'), null, { timeout: 3000 }).catch(() => {});

  // The overlay: see-through, a checkerboard under its swatch; the strip moves its transparency.
  const ground = await page.locator(fields).first().locator('.mg-colour-swatch').evaluate((one) => getComputedStyle(one).backgroundImage);
  said(/conic-gradient/.test(ground) && /linear-gradient/.test(ground), `a see-through colour's swatch is drawn over a checkerboard (${ground.slice(0, 60)}…)`);
  await page.locator(fields).first().locator('.mg-colour-swatch').click();
  const strip = `${picker} .mg-colour-alpha`;
  const hasStrip = await page.waitForSelector(strip, { timeout: 3000 }).then(() => true, () => false);
  said(hasStrip, 'the picker has a transparency strip under the hue');
  const stripGround = hasStrip ? await page.locator(strip).evaluate((one) => getComputedStyle(one).backgroundImage) : '';
  await squareHeld();
  await page.locator(strip).focus();
  await page.keyboard.press('ArrowLeft');
  const lowered = await until(async () => (await told('fields'))[0] === '#1e90ff7f');
  await page.keyboard.press('End');
  const solid = await until(async () => (await told('fields'))[0] === '#1e90ff');
  await page.keyboard.press('Home');
  const clear = await until(async () => (await told('fields'))[0] === '#1e90ff00');
  said(/conic-gradient/.test(stripGround) && lowered && solid && clear, `moving the strip gives #rrggbbaa (#1e90ff7f), solid as six digits (#1e90ff), and see-through (${(await told('fields'))[0]})`);
  await page.keyboard.press('Escape');
  await page.locator(fields).first().locator('.mg-input').fill('#1e90ff80');

  // Rgba stays rgba; a solid hex stays as it was written.
  await page.locator(fields).nth(1).locator('.mg-colour-swatch').click();
  await page.waitForSelector(strip);
  await squareHeld();
  await page.locator(strip).focus();
  await page.keyboard.press('ArrowLeft');
  const shade = await until(async () => (await told('fields'))[1] === 'rgba(220, 80, 60, 0.498)');
  await page.keyboard.press('Escape');
  await page.locator(fields).nth(2).locator('.mg-input').fill('#C8641E');
  const typed = (await told('fields'))[2];
  await page.locator(fields).nth(2).locator('.mg-colour-swatch').click();
  await page.waitForSelector(`${picker} .mg-colour-square`);
  await squareHeld();
  await page.keyboard.press('Shift+ArrowDown');
  const moved = (await told('fields'))[2];
  await page.keyboard.press('Escape');
  await page.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  said(shade && typed === '#c8641e' && /^#[0-9a-f]{6}$/.test(moved) && moved !== '#c8641e', `rgba is given back as rgba (${(await told('fields'))[1]}); a hex with no alpha is read and given back as it was (${typed}), and moved stays six digits (${moved})`);

  // A swatch: a single press is the app's; a double press opens the picker, live; Esc puts it back.
  const accent = `${view} .mg-swatch[aria-label^="Accent"]`;
  await page.click(accent);
  const toast = await page.waitForSelector('.mg-toast:has-text("Accent pressed once")', { timeout: 3000 }).then(() => true, () => false);
  said(toast && (await page.locator(picker).count()) === 0, 'a single press on a swatch is the app’s, and opens nothing');
  await page.dblclick(accent);
  const opened = await page.waitForSelector(`${picker}.mg-swatch-picker .mg-colour-square`, { timeout: 3000 }).then(() => true, () => false);
  await focusOn(page, onSquare);
  const focused = await page.evaluate(() => document.activeElement?.classList.contains('mg-colour-square'));
  const near = await page.evaluate(([accent, picker]) => {
    const a = document.querySelector(accent).getBoundingClientRect();
    const p = document.querySelector(picker).getBoundingClientRect();
    return Math.max(0, p.top - a.bottom, a.top - p.bottom) < 12 && Math.abs(p.left - a.left) < 240;
  }, [accent, picker]);
  const square = await page.locator(`${picker} .mg-colour-square`).boundingBox();
  await page.mouse.move(square.x + square.width * 0.9, square.y + square.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(square.x + square.width * 0.6, square.y + square.height * 0.4, { steps: 3 });
  const live = await until(async () => (await told('swatches'))[0] !== '#4f8f6a');
  await page.mouse.up();
  await page.keyboard.press('Escape');
  const put = await until(async () => (await told('swatches'))[0] === '#4f8f6a' && (await page.locator(picker).count()) === 0);
  await focusOn(page, onSwatch);
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  said(opened && focused && near && live && put && back.startsWith('Accent'), `a double press opens the picker beside it with the keyboard (${opened}, ${near}), the colour changing as it moves, Esc putting it back and the keyboard on the swatch (${back})`);
  await page.keyboard.press('Enter');
  const byEnter = await page.waitForSelector(`${picker} .mg-colour-square`, { timeout: 3000 }).then(() => true, () => false);
  await focusOn(page, onSquare);
  await page.keyboard.press('Shift+ArrowUp');
  await page.keyboard.press('Enter');
  const kept = await until(async () => (await told('swatches'))[0] !== '#4f8f6a' && (await page.locator(picker).count()) === 0);
  await focusOn(page, onSwatch);
  await page.keyboard.press(' ');
  const bySpace = await page.waitForSelector(`${picker} .mg-colour-square`, { timeout: 3000 }).then(() => true, () => false);
  await focusOn(page, onSquare);
  await page.keyboard.press('Escape');
  await page.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  said(byEnter && kept && bySpace, `Enter opens it and Enter in it keeps the colour (${(await told('swatches'))[0]}); Space opens it too`);
  await page.dblclick(`${view} .mg-swatch[aria-label^="Shown only"]`);
  await page.waitForTimeout(250);
  said((await page.locator(picker).count()) === 0, 'a swatch that only shows opens nothing');

  // moonglass-395: left by Tab, the picker closes, the colour is kept and the keyboard stays where it went.
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  const held = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  const changed = async () => {
    await page.focus(accent);
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${picker} .mg-colour-square`);
    await focusOn(page, onSquare);
    const was = (await told('swatches'))[0];
    await page.keyboard.press('Shift+ArrowDown');
    await until(async () => (await told('swatches'))[0] !== was);
    return (await told('swatches'))[0];
  };
  for (const way of ['Tab', 'Shift+Tab']) {
    const colour = await changed();
    // From the last of the picker's stops, or from its first.
    await page.evaluate(([picker, last]) => {
      const stops = [...document.querySelectorAll(`${picker} :is(input, button, [tabindex="0"])`)];
      stops[last ? stops.length - 1 : 0].focus();
    }, [picker, way === 'Tab']);
    await page.keyboard.press(way);
    const went = await held();
    await frames();
    const closed = await until(async () => (await page.locator(picker).count()) === 0);
    const still = await held();
    const after = (await told('swatches'))[0];
    const onIt = went.startsWith('Accent:');
    said(closed && after === colour && still === went && (way === 'Tab' ? !onIt : onIt), `${way} out of the picker closes it, keeps the colour (${after}) and leaves the keyboard where it went (${went}, then ${still})`);
    await page.keyboard.press('Escape');
  }
  // With the keyboard on the square and its picker open, Esc still puts the old colour back.
  const had = (await told('swatches'))[0];
  await changed();
  await page.focus(accent);
  const stayed = (await page.locator(picker).count()) === 1;
  await page.keyboard.press('Escape');
  const undone = await until(async () => (await told('swatches'))[0] === had && (await page.locator(picker).count()) === 0);
  said(stayed && undone, `the keyboard on the square leaves its picker open, and Esc there puts the colour back (${(await told('swatches'))[0]})`);

  // Two in a row, as a bar of a page's colours draws them: Tab from one to the next leaves none open.
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const holder = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-bar' }));
    holder.style.cssText = 'position:fixed;left:20px;top:20px;z-index:100;background:var(--mg-panel-solid)';
    preact.render(jsx.jsx(kit.PaletteBar, { palette: [{ name: 'One', value: '#2f6fd6' }, { name: 'Two', value: '#c8641e' }], colours: {}, onChange: () => {}, onReset: () => {} }), holder);
  });
  const open = () => page.evaluate((picker) => [...document.querySelectorAll(picker)].map((one) => one.getAttribute('aria-label')).join(), picker);
  await page.click('#check-bar [data-name="One"]');
  await page.waitForSelector(`${picker} .mg-colour-square`);
  await focusOn(page, onSquare);
  for (let i = 0; i < 20 && (await held()).startsWith('Two:') === false; i += 1) await page.keyboard.press('Tab');
  await frames();
  await until(async () => (await open()) === '');
  const onTwo = await held();
  const leftOpen = await open();
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${picker} .mg-colour-square`);
  await focusOn(page, onSquare);
  const second = await open();
  said(onTwo.startsWith('Two:') && leftOpen === '' && second === 'Two: a picker', `Tab from one colour of a bar to the next leaves none open (${leftOpen || 'none'}; then ${second})`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.getElementById('check-bar').remove());

  // The pair: the one in use by a press, a colour typed in its picker, the swap and the reset.
  await page.click(`${view} .mg-swatch[aria-label^="Paper"]`);
  const choseBack = await until(async () => (await told('swatches'))[3] === 'back');
  await page.dblclick(`${view} .mg-swatch[aria-label^="Ink"]`);
  await page.waitForSelector(`${picker} .mg-swatch-head .mg-input`);
  await page.locator(`${picker} .mg-swatch-head .mg-input`).fill('#ff0000');
  await page.keyboard.press('Enter');
  const inked = await until(async () => (await told('swatches'))[1] === '#ff0000');
  await page.click(`${view} .mg-swatchpair-swap`);
  const swapped = await until(async () => (await told('swatches')).slice(1, 3).join() === '#f4f4f4,#ff0000');
  await page.click(`${view} .mg-swatchpair-reset`);
  const reset = await until(async () => (await told('swatches')).slice(1, 3).join() === '#000000,#ffffff');
  said(choseBack && inked && swapped && reset, `a pair: a press chooses the one in use, a colour typed and kept by Enter, the swap and the reset (${(await told('swatches')).join(', ')})`);

  // The shot: the overlay's picker open, its strip over the checkerboard.
  await page.locator(fields).first().locator('.mg-colour-swatch').click();
  await page.waitForSelector(`.mg-colourpicker[data-presence="shown"] .mg-colour-alpha`);
  await focusOn(page, onSquare);
  await page.mouse.move(1270, 850);
  const box = await page.evaluate(([view, picker]) => {
    const a = document.querySelector(`${view} [data-part="alpha"]`).getBoundingClientRect();
    const b = document.querySelector(picker).getBoundingClientRect();
    const x = Math.min(a.left, b.left) - 8;
    const y = Math.min(a.top, b.top) - 8;
    return { x: Math.floor(x), y: Math.floor(y), width: Math.ceil(Math.max(a.right, b.right) - x + 8), height: Math.ceil(Math.max(a.bottom, b.bottom) - y + 8) };
  }, [view, picker]);
  await pictures.look(page, 'swatch-picker', { clip: box });
  await page.keyboard.press('Escape');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();

  // The image template: its brush and background colours a pair of the part.
  const image = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const imageErrors = [];
  image.on('pageerror', (error) => imageErrors.push(error.message));
  await image.goto(`${address}/templates/?t=image-editor&keep=0`);
  await image.waitForSelector('.it-colours .mg-swatchpair');
  const brush = '.it-colours .mg-swatch[aria-label^="Brush colour"]';
  const colourOf = (label) => image.locator(`.it-colours .mg-swatch[aria-label^="${label}"]`).getAttribute('aria-label').then((one) => one.split(': ')[1]);
  const first = await colourOf('Brush colour');
  await image.dblclick(brush);
  await image.waitForSelector(`${picker} .mg-colour-square`);
  await focusOn(image, onSquare);
  for (let i = 0; i < 3; i += 1) await image.keyboard.press('Shift+ArrowLeft');
  const recoloured = await colourOf('Brush colour');
  await image.keyboard.press('Escape');
  await image.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  const restored = await colourOf('Brush colour');
  said(recoloured !== first && restored === first, `the image template: a double press on the brush colour opens the picker, the colour moving at once (${first} → ${recoloured}), Esc putting it back (${restored})`);
  await image.focus(brush);
  await image.keyboard.press('Enter');
  const imageEnter = await image.waitForSelector(`${picker} .mg-colour-square`, { timeout: 3000 }).then(() => true, () => false);
  await focusOn(image, onSquare);
  await image.keyboard.press('Escape');
  await image.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  await image.evaluate(() => document.activeElement?.blur());
  const backBefore = await colourOf('Background colour');
  await image.keyboard.press('x');
  const swappedX = (await colourOf('Brush colour')) === backBefore;
  await image.keyboard.press('d');
  const resetD = [await colourOf('Brush colour'), await colourOf('Background colour')].join();
  said(imageEnter && swappedX && resetD === '#f4efe6,#1b1f2a', `Enter on it opens the picker; X still swaps and D still resets (${resetD})`);
  said((await unreachable(image)).length === 0 && imageErrors.length === 0, `the image template: every command reached, no page errors (${imageErrors.join('; ') || 'none'})`);
  await image.close();

  // No swatch in a template drawn outside the part: a colour shown as a block's ground is a `.mg-swatch`, or among the
  // colours offered to choose from.
  for (const id of TEMPLATES) {
    const one = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await one.goto(`${address}/templates/?t=${id}&keep=0`);
    await one.waitForSelector('.tpl');
    await one.waitForTimeout(300);
    const outside = await one.evaluate(() =>
      [...document.querySelectorAll('.tpl [style*="background"]')]
        .filter((el) => /swatch|colour|chip/i.test(el.className?.baseVal ?? el.className ?? '') || el.tagName === 'BUTTON')
        .filter((el) => /^(#|rgb)/.test(el.style.background || el.style.backgroundColor))
        .filter((el) => !el.closest('.mg-swatch, .mg-colourpicker, [data-offered]'))
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`),
    );
    said(outside.length === 0, `${id}: no swatch drawn outside the part (${outside.join(', ') || 'none'})`);
    await one.close();
  }
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('swatches'));
