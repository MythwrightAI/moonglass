// An app handing the Simulation template its own model and stage (decision 0124), on the example page of the wood: the
// wood's model played (its measures and parameters, a choice among them), its 2D stage drawing the field in the look's
// green and orange at the stage's size and pixel ratio, drawn only as the step, the size or the look changes and never at
// rest; a step on and back drawing the same pixels (a replay is exact); Reach chosen beginning the run again; the field
// redrawn in another look; the stage said in words; and with `?stage=3d`, the same run as a three scene, drawn as it
// steps and still at rest. Its shot `template-simulation-wood`, the field kept in it.
//
//   node test/simwood.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter, unreachable } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
import { wholeUnderBar } from './underbar.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('simwood', said);
const surface = '[data-sim-drawn] .sim-drawn-surface';
const stepOf = (page) => page.evaluate(() => Number(document.querySelector('[data-sim-stage]').dataset.step));
const atStep = (page, step) => page.waitForFunction((step) => document.querySelector('[data-sim-stage]')?.dataset.step === String(step), step, { timeout: 5000 });
const drawnAt = (page, step) => page.waitForFunction(({ surface, step }) => document.querySelector(surface)?.dataset.drawn === String(step), { surface, step }, { timeout: 5000 });
const draws = (page) => page.evaluate((surface) => Number(document.querySelector(surface).dataset.draws ?? 0), surface);
const figure = (page, name) => page.evaluate((name) => document.querySelector(`[data-sim-measures] [data-measure="${name}"] .sim-figure-value`).firstChild.textContent, name);

/** The field's pixels: how many are the look's green and its orange, and a hash of them all. */
const pixels = (page) =>
  page.evaluate((surface) => {
    const canvas = document.querySelector(`${surface} canvas.sim-canvas`);
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const css = getComputedStyle(document.documentElement);
    const rgb = (name) => {
      const probe = document.createElement('span');
      probe.style.color = css.getPropertyValue(name);
      document.body.append(probe);
      const said = getComputedStyle(probe).color.match(/\d+/g).map(Number);
      probe.remove();
      return said;
    };
    const [green, orange] = [rgb('--mg-tint-green'), rgb('--mg-tint-orange')];
    const near = (at, c) => Math.abs(data[at] - c[0]) < 3 && Math.abs(data[at + 1] - c[1]) < 3 && Math.abs(data[at + 2] - c[2]) < 3 && data[at + 3] > 250;
    let greens = 0;
    let oranges = 0;
    let hash = 0;
    for (let at = 0; at < data.length; at += 4) {
      if (near(at, green)) greens += 1;
      else if (near(at, orange)) oranges += 1;
      hash = (Math.imul(hash, 31) + data[at] + data[at + 1] * 3 + data[at + 2] * 7 + data[at + 3] * 11) | 0;
    }
    const box = canvas.getBoundingClientRect();
    return { greens, oranges, hash, width: canvas.width, height: canvas.height, boxWidth: box.width, boxHeight: box.height, ratio: devicePixelRatio };
  }, surface);

async function open(query = '', ratio = 1) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: ratio });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/examples/simulation/${query}`);
  await page.waitForSelector('[data-sim-stage]');
  await page.evaluate(() => document.activeElement?.blur());
  return { page, errors };
}

try {
  const { page, errors } = await open('', 1.25);
  await drawnAt(page, 120);
  const begun = await page.evaluate(() => ({
    step: document.querySelector('[data-sim-step]').textContent,
    kind: document.querySelector('[data-sim-drawn]').dataset.simDrawn,
    figures: [...document.querySelectorAll('[data-sim-measures] .sim-figure')].map((one) => one.dataset.measure).join(','),
    params: [...document.querySelectorAll('[data-sim-params] [data-field]')].map((one) => one.dataset.field).join(','),
    reach: document.querySelector('[data-sim-params] [data-field="Reach"] select')?.value ?? null,
    label: document.querySelector('[data-sim-drawn]').getAttribute('aria-label'),
    title: document.title,
  }));
  said(begun.step === 'Step 120 of 400' && begun.kind === '2d' && begun.figures === 'Trees,Burning,Burnt,Strikes' && begun.params === 'Growth,Lightning,Size,Reach,seed,length' && begun.reach === 'Four', `the app's own model plays (${begun.title}): ${begun.step}, its measures ${begun.figures} and its parameters ${begun.params}, Reach a choice`);
  const first = await pixels(page);
  said(first.greens > 500 && first.width === Math.round(first.boxWidth * 1.25) && first.height === Math.round(first.boxHeight * 1.25), `its 2D stage draws the field at the stage's size and a pixel ratio of ${first.ratio} (${first.width} by ${first.height}), ${first.greens} pixels of trees in the look's green and ${first.oranges} of fire in its orange`);
  said(/^A wood of 64 by 64 cells at step 120: \d+% trees, \d+ burning\.$/.test(begun.label), `the stage is said in words for whoever cannot see it ("${begun.label}")`);
  await look(page);

  // Still at rest; drawn once a step.
  const before = await draws(page);
  const still = await framesAsked(page, 600);
  said(still.asked === 0 && (await draws(page)) === before, `at rest it asks for no frame and draws nothing (${still.asked} frames, ${before} draws so far)`);
  await page.keyboard.press('.');
  await drawnAt(page, 121);
  const on = await pixels(page);
  const onDraws = await draws(page);
  await page.keyboard.press(',');
  await drawnAt(page, 120);
  const back = await pixels(page);
  await page.keyboard.press('.');
  await drawnAt(page, 121);
  const again = await pixels(page);
  said(back.hash === first.hash && again.hash === on.hash && on.hash !== first.hash && onDraws === before + 1, `a step on draws once and a step back replays from the start to the same pixels (step 120 and 121 alike each time)`);

  // Played, and paused.
  await page.keyboard.press('Space');
  await page.waitForFunction(() => Number(document.querySelector('[data-sim-stage]').dataset.step) >= 140, null, { timeout: 8000 });
  await page.keyboard.press('Space');
  const paused = await stepOf(page);
  await drawnAt(page, paused);
  const pausedDraws = await draws(page);
  const rest = await framesAsked(page, 600);
  said(rest.asked === 0 && (await draws(page)) === pausedDraws && (await stepOf(page)) === paused, `Space plays it to step ${paused} and pauses it, the stage drawn as it went (${pausedDraws} draws) and still after`);

  // Reach chosen: the run begins again with it.
  const burnt = await figure(page, 'Burnt');
  await page.selectOption('[data-sim-params] [data-field="Reach"] select', 'Eight');
  await atStep(page, 0);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('End');
  await atStep(page, 400);
  const eight = await figure(page, 'Burnt');
  said(eight !== burnt, `Reach of Eight begins the run again (step 0), its fires taking more (${eight} trees burnt by step 400)`);

  // Another look: the field drawn again in its colours.
  const flatDraws = await draws(page);
  await page.keyboard.press('Alt+t');
  await page.waitForFunction(() => document.documentElement.dataset.tier === 'flat');
  await page.waitForFunction(({ surface, n }) => Number(document.querySelector(surface).dataset.draws) > n, { surface, n: flatDraws }, { timeout: 5000 });
  said(true, 'the look changed, the field is drawn again in it');
  const missing = await unreachable(page);
  said(missing.length === 0, `every command has keys (${missing.join(', ') || 'none missing'})`);
  said(errors.length === 0, `the page threw nothing (${errors.join(' | ') || 'none'})`);
  await page.close();

  // Three dimensions: the same run as a three scene.
  const deep = await open('?stage=3d&options=' + encodeURIComponent(JSON.stringify({ at: 10 })));
  await deep.page.waitForSelector(`${surface} canvas.mg-three-canvas`, { timeout: 15000 });
  await drawnAt(deep.page, 10);
  const deepBegun = await deep.page.evaluate((surface) => ({ kind: document.querySelector('[data-sim-drawn]').dataset.simDrawn, label: document.querySelector('[data-sim-drawn]').getAttribute('aria-label'), canvas: document.querySelector(`${surface} canvas.mg-three-canvas`).getBoundingClientRect().width }), surface);
  await deep.page.keyboard.press('.');
  await drawnAt(deep.page, 11);
  const settled = await framesAsked(deep.page, 1500);
  const quiet = await framesAsked(deep.page, 600);
  said(deepBegun.kind === 'mounted' && deepBegun.canvas > 300 && /in three dimensions at step 10\./.test(deepBegun.label) && quiet.asked === 0, `with ?stage=3d the run is a three scene ${Math.round(deepBegun.canvas)} px wide, drawn as it steps, and asks for no frame once still (${settled.asked} while it settled, then ${quiet.asked})`);
  await wholeUnderBar(deep.page, said, '3D wood', deep.page.locator(`${surface} canvas.mg-three-canvas`));
  said(deep.errors.length === 0, `the three page threw nothing (${deep.errors.join(' | ') || 'none'})`);
  await deep.page.close();
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('simwood'));

async function look(page) {
  await page.mouse.move(1430, 890);
  await pictures.look(page, 'template-simulation-wood', { canvases: false, mask: ['.tpl-said'] });
}
