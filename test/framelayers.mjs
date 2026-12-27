// Layers drawn on the GPU in a FrameCanvas's frames (decisions 0111 and 0193), on the demo's Boards, on WebGPU (offered
// with --enable-unsafe-webgpu, on SwiftShader here) and on the 2D canvas (?gpu=canvas2d): the product's picture drawn at
// the size it is seen, its colours read from a picture of the page; a button of the page's own over it, pressed, dyeing
// it; drawn again at its new size once a zoom has rested; only what is in sight holding pixels, after a pan and with the
// whole board's 201 layers shown; and no frame asked for once all is drawn.
//
//   node test/framelayers.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out, for a browser that cannot offer it.

import { framesAsked, launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const STAGE = '[data-view="boards"] .mg-framecanvas-stage';
const LAYER = `${STAGE} canvas.mg-framecanvas-layer`;
const SHIRT = `${LAYER}[data-layer="shirt"]`;
const SAND = [204, 179, 128];
const SEA = [77, 153, 179];
const RUNS = [
  { title: 'WebGPU', query: '', rung: 'webgpu' },
  { title: 'Canvas 2D', query: '&gpu=canvas2d', rung: 'canvas2d' },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

const near = (got, want, by = 6) => got.every((one, i) => Math.abs(one - want[i]) <= by);
const frames2 = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

/** The page's colour `x`, `y` CSS pixels into an element, as drawn. */
async function colourIn(page, selector, x, y) {
  const box = await page.locator(selector).boundingBox();
  const png = readPng(await page.screenshot({ clip: { x: Math.round(box.x + x) - 1, y: Math.round(box.y + y) - 1, width: 3, height: 3 } }));
  const at = (png.width + 1) * 4;
  return [png.data[at], png.data[at + 1], png.data[at + 2]];
}
/** The same, once it is `want`, looked for a frame or two at a time; what it last was where it never is. */
async function showing(page, want, x, y, timeout = 10_000) {
  const ends = Date.now() + timeout;
  let got = await colourIn(page, SHIRT, x, y);
  while (!near(got, want) && Date.now() < ends) {
    await frames2(page);
    got = await colourIn(page, SHIRT, x, y);
  }
  return got;
}
const widthIs = (page, width) =>
  page.waitForFunction(([shirt, width]) => document.querySelector(shirt)?.width === width, [SHIRT, width], { timeout: 10_000 }).then(() => true, () => false);

/**
 * The layers on the page against what is seen of them: how many there are, hold pixels and are in the stage, and of each
 * fault how many. One in the stage holds a picture of the size it is seen, so a zoom has rested and been drawn; one out of
 * it holds a single pixel, whether it left or was never in sight.
 */
const layersNow = ([stage, layer]) => {
  const room = document.querySelector(stage).getBoundingClientRect();
  const all = [...document.querySelectorAll(layer)].map((one) => {
    const box = one.getBoundingClientRect();
    // One whose edge is on the stage's is taken either way.
    const [x, y] = [Math.min(box.right, room.right) - Math.max(box.left, room.left), Math.min(box.bottom, room.bottom) - Math.max(box.top, room.top)];
    const sized = Math.abs(one.width - box.width * devicePixelRatio) <= 1 && Math.abs(one.height - box.height * devicePixelRatio) <= 1;
    return { seen: x > 1 && y > 1, out: x < -1 || y < -1, held: one.width * one.height > 1, sized };
  });
  const count = (is) => all.filter(is).length;
  return { all: all.length, held: count((one) => one.held), seen: count((one) => one.seen), unsized: count((one) => one.seen && !(one.held && one.sized)), kept: count((one) => one.out && one.held) };
};
/** Until `least` layers or more are in sight and none is at fault; what there was at the end where that never comes. */
async function heldInSight(page, least, timeout = 20_000) {
  const ends = Date.now() + timeout;
  for (;;) {
    const now = await page.evaluate(layersNow, [STAGE, LAYER]);
    const ok = now.seen >= least && !now.unsized && !now.kept;
    if (ok || Date.now() >= ends) return { ...now, ok, words: `${now.held} of ${now.all} on the page hold pixels, ${now.seen} in sight, ${now.unsized} of those not drawn at their size, ${now.kept} out of sight still holding` };
    await frames2(page);
  }
}

for (const run of RUNS) {
  const browser = await launch({ webgpu: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${address}/?still&tier=full${run.query}`);
    await waitForBadge(page, '.line-badge');
    await page.evaluate(() => window.moonglassDemo.app.openView('boards'));
    await page.waitForSelector(SHIRT);
    await viewOpened(page, { letGo: true });

    const drawn = await widthIs(page, 240);
    const rung = await page.locator(SHIRT).evaluate((one) => one.mgContextKind);
    said(drawn && rung === run.rung, `${run.title}: the picture is drawn a pixel for each of the screen's, 240 wide, on ${rung}`);
    // A band is 15 px: light, then a fifth darker.
    const [light, dark] = [await showing(page, SAND, 30, 3), await colourIn(page, SHIRT, 30, 11)];
    said(near(light, SAND) && near(dark, SAND.map((one) => one * 0.8)), `${run.title}: it shows the cloth's two shades (${light.join(' ')}, ${dark.join(' ')})`);

    const dye = page.locator(`${STAGE} .demo-boards-dye`);
    await dye.click();
    const sea = await showing(page, SEA, 30, 3);
    said(near(sea, SEA) && (await dye.innerText()) === 'Sea', `${run.title}: the page's own button over it is pressed, and it is drawn again in its new colour (${sea.join(' ')})`);

    await page.locator(STAGE).focus();
    await page.keyboard.press('=');
    const sharper = await widthIs(page, 288);
    const still = await showing(page, SEA, 36, 3);
    said(sharper && near(still, SEA), `${run.title}: once a zoom to 120% has rested it is drawn again 288 wide (${await page.locator(SHIRT).evaluate((one) => one.width)})`);
    await page.keyboard.press('1');
    await widthIs(page, 240);

    const stage = await page.locator(STAGE).boundingBox();
    await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
    await page.mouse.wheel(3400, 0);
    await page.waitForFunction((shirt) => !document.querySelector(shirt), SHIRT, { timeout: 10_000 }).catch(() => {});
    const panned = await heldInSight(page, 4);
    said(panned.ok && panned.held < panned.all, `${run.title}: after a pan only the layers in sight hold pixels (${panned.words})`);

    await page.keyboard.press('0');
    const whole = await heldInSight(page, 201);
    said(whole.ok && whole.held === 201, `${run.title}: the whole board shown, its 201 layers are drawn by the one device (${whole.words})`);

    await frames2(page);
    const { asked } = await framesAsked(page, 500);
    said(asked === 0, `${run.title}: all drawn, the board asks for no frame (${asked} in half a second)`);
    const trouble = await page.locator('[data-view="boards"] .demo-boards-trouble').allInnerTexts();
    said(!trouble.length && !errors.length, `${run.title}: nothing could not be drawn, and no errors on the page${[...trouble, ...errors].map((one) => `: ${one}`).join('')}`);
  } catch (error) {
    said(false, `${run.title}: the check ran to its end: ${error.message}`);
  } finally {
    await browser.close();
  }
}
process.exit(end('framelayers'));
