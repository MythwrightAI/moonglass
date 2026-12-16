// A map of frames that hold things (moonglass-151, decision 0191), on the demo's Build plan: the big blocks first, whole
// in sight and joined by one arrow each way with a count where several wait; the next level each block opened where it
// stood into a frame of its parts, grown out of it, the arrows between frames ending at their edges and a part's own lit
// as it is pointed at; a block opened alone by Enter with the others small beside it and a path back, Esc out; the arrows
// from box to box; a leaf chosen by a press; at once with motion off; three hundred cards laid, drawn, panned and opened
// with the frames they took measured.
//
//   node test/framemap.mjs [address] [--accept] [--measure]   the address defaults to http://127.0.0.1:7791 (./serve first)
//
// The frames the three hundred took are said each time and held to their figures only with `--measure`, in a lane for what
// measures frames: beside other checks on a loaded machine they say what else ran.

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('framemap', said);
const browser = await launch();
const VIEW = '[data-view="build-plan"]';
const MAP = `${VIEW} .mg-framemap`;
const BOXES = `${MAP} .mg-framemap-box:not(.is-going)`;
const measuring = process.argv.includes('--measure');

/** Waits until nothing is going and no box moves: every growing animation done. */
const stands = (page) =>
  page.waitForFunction(
    (map) => !document.querySelector(`${map} .is-going`) && document.querySelector(map)?.getAnimations({ subtree: true }).every((one) => one.playState !== 'running'),
    MAP,
    { timeout: 10_000 },
  );

/** What the map shows: each box's id, how it is drawn, its box on the page, whether it is inside the map's room, and words cut. */
const seen = (page) =>
  page.evaluate((map) => {
    const room = document.querySelector(map).getBoundingClientRect();
    const boxes = [...document.querySelectorAll(`${map} .mg-framemap-box:not(.is-going)`)].map((one) => {
      const box = one.getBoundingClientRect();
      return { id: one.dataset.thing, as: one.className.match(/is-(big|card|small|frame)/)[1], x: box.x, y: box.y, w: box.width, h: box.height, text: one.textContent };
    });
    const whole = boxes.every((one) => one.x >= room.left - 1 && one.x + one.w <= room.right + 1 && one.y >= room.top - 1 && one.y + one.h <= room.bottom + 1);
    const cut = [...document.querySelectorAll(`${map} :is(.demo-plan-card, .demo-plan-big > strong, .demo-plan-head > strong)`)].filter((one) => one.scrollWidth > one.clientWidth + 1 || one.scrollHeight > one.clientHeight + 1).map((one) => one.textContent);
    return { boxes, whole, cut };
  }, MAP);

/** Gaps between the frames drawn while `act` runs and for `ms` after: the mean and the worst, in ms. */
const framed = async (page, act, ms) => {
  await page.evaluate(() => {
    window.framemapTimes = [];
    const tick = (t) => {
      window.framemapTimes.push(t);
      if (window.framemapTimes) window.framemapTicking = requestAnimationFrame(tick);
    };
    window.framemapTicking = requestAnimationFrame(tick);
  });
  await act();
  await page.waitForTimeout(ms);
  return page.evaluate(() => {
    cancelAnimationFrame(window.framemapTicking);
    const times = window.framemapTimes;
    const gaps = times.slice(2).map((t, at) => t - times[at + 1]);
    return { frames: gaps.length, mean: Math.round((10 * gaps.reduce((a, b) => a + b, 0)) / Math.max(1, gaps.length)) / 10, worst: Math.round(Math.max(0, ...gaps)) };
  });
};

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('build-plan'));
  await page.waitForSelector(BOXES);
  await viewOpened(page, { letGo: true });
  await stands(page);

  // The top level: the big blocks alone.
  const top = await seen(page);
  const sums = await page.locator(`${MAP} .mg-framemap-link.is-sum`).count();
  const count = await page.locator(`${MAP} .mg-framemap-count`).allInnerTexts();
  said(top.boxes.length === 6 && top.boxes.every((one) => one.as === 'big') && top.whole && !top.cut.length, `it opens on the six big blocks alone, whole in sight, no title cut (${top.boxes.map((one) => one.id).join(' ')})`);
  said(sums >= 5 && count.includes('2 wait'), `one arrow for all that waits between two blocks, a count on it where several do (${sums} arrows, counts ${JSON.stringify(count)})`);

  // Level 2: each opened where it stood, grown out of it.
  const before = Object.fromEntries(top.boxes.map((one) => [one.id, one]));
  await page.locator(`${VIEW} [role="radio"]:has-text("Level 2")`).click();
  await page.waitForFunction((map) => document.querySelectorAll(`${map} .mg-framemap-box.is-frame`).length === 6, MAP);
  const grew = await page.evaluate((map) => [...document.querySelectorAll(`${map} .mg-framemap-box`)].filter((one) => one.getAnimations().length).length, MAP);
  await stands(page);
  const two = await seen(page);
  const frames = two.boxes.filter((one) => one.as === 'frame');
  const parts = two.boxes.filter((one) => one.as === 'card');
  const inside = parts.every((part) => frames.some((frame) => part.x >= frame.x - 0.5 && part.y >= frame.y - 0.5 && part.x + part.w <= frame.x + frame.w + 0.5 && part.y + part.h <= frame.y + frame.h + 0.5));
  // In the order they are read: by rows, a row those whose heights overlap, each left to right.
  const order = (all) => {
    const rows = [];
    for (const one of all.filter((each) => each.as === 'big' || each.as === 'frame').sort((a, b) => a.y - b.y)) {
      const row = rows.at(-1);
      if (row && one.y < Math.max(...row.map((each) => each.y + each.h))) row.push(one);
      else rows.push([one]);
    }
    return rows.map((row) => row.sort((a, b) => a.x - b.x).map((one) => one.id).join(' ')).join(' / ');
  };
  said(grew > 10 && frames.length === 6 && parts.length === 19 && inside && two.whole && !two.cut.length, `Level 2 grows each block into a frame of its parts, every part inside its frame and the whole in sight (${grew} boxes moving, ${frames.length} frames, ${parts.length} parts)`);
  said(order(two.boxes) === order(Object.values(before)), `the frames stand in the order the blocks stood (${order(two.boxes)})`);
  // The arrows between frames end at their edges.
  const ends = await page.evaluate((map) => {
    const room = document.querySelector(`${map} .mg-framemap-world`);
    const at = (id) => { const one = room.querySelector(`[data-thing="${id}"]`); return { x: one.offsetLeft, y: one.offsetTop, w: one.offsetWidth, h: one.offsetHeight }; };
    const near = (box, x, y) => Math.min(Math.abs(x - box.x), Math.abs(x - box.x - box.w), Math.abs(y - box.y), Math.abs(y - box.y - box.h)) <= 2.5 && x >= box.x - 3 && x <= box.x + box.w + 3 && y >= box.y - 3 && y <= box.y + box.h + 3;
    // Where a path begins and ends, followed through each of its commands.
    const ends = (d) => {
      let at = [0, 0];
      let first = null;
      for (const [, way, said] of d.matchAll(/([MLCQHV])([^A-Z]*)/g)) {
        const n = said.trim().split(/[\s,]+/).map(Number);
        at = way === 'H' ? [n.at(-1), at[1]] : way === 'V' ? [at[0], n.at(-1)] : [n.at(-2), n.at(-1)];
        first ??= at;
      }
      return [first, at];
    };
    return [...room.querySelectorAll('.mg-framemap-link.is-sum')].map((one) => {
      const [[x0, y0], [x1, y1]] = ends(one.getAttribute('d'));
      return { key: `${one.dataset.from}>${one.dataset.to}`, begins: near(at(one.dataset.from), x0, y0), ends: near(at(one.dataset.to), x1, y1) };
    });
  }, MAP);
  said(ends.length >= 5 && ends.every((one) => one.begins && one.ends), `the arrows between frames begin and end at the frames' edges (${ends.filter((one) => !one.begins || !one.ends).map((one) => one.key).join(' ') || 'all of them'})`);
  // A part pointed at lights its own to the other frames; at rest they are not drawn.
  const across = { rest: await page.locator(`${MAP} .mg-framemap-link.is-across`).count() };
  const marry = page.locator(`${MAP} [data-thing="marry"]`);
  await marry.hover();
  across.lit = await page.locator(`${MAP} .mg-framemap-link.is-across.is-lit`).count();
  await page.mouse.move(4, 990);
  await page.waitForFunction((map) => !document.querySelector(`${map} .mg-framemap-link.is-across`), MAP);
  said(across.rest === 0 && across.lit >= 2, `a part pointed at lights its own arrows to the other frames, none drawn at rest (${JSON.stringify(across)})`);
  await pictures.look(page, 'frame-map', { clip: await page.locator(`${VIEW} .demo-plan`).boundingBox() });

  // A leaf pressed is chosen.
  await page.locator(`${MAP} [data-thing="coat"]`).click();
  said((await page.locator(`${VIEW} .demo-plan-chosen`).innerText()) === 'Base coat chosen' && (await page.locator(`${MAP} [data-thing="coat"].is-chosen`).count()) === 1, 'a part pressed is chosen, and the app told');

  // Back to the blocks; one opened alone by Enter, the others small beside it; the arrows; Esc out.
  await page.locator(`${VIEW} [role="radio"]:has-text("Level 1")`).click();
  await stands(page);
  await page.locator(`${MAP} [data-thing="final"]`).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${VIEW} .demo-plan-path [aria-current="page"]:has-text("Final assembly")`);
  await stands(page);
  const alone = await seen(page);
  const small = alone.boxes.filter((one) => one.as === 'small');
  const frame = alone.boxes.find((one) => one.id === 'final');
  said(frame.as === 'frame' && alone.boxes.filter((one) => one.as === 'card').length === 4 && small.length === 5 && small.some((one) => one.x < frame.x) && small.some((one) => one.x > frame.x + frame.w) && alone.whole, `Enter opens a block alone, its four parts in it and the five others small beside it, before it what it waits on (${small.map((one) => one.id).join(' ')})`);
  await page.locator(`${MAP} [data-thing="marry"]`).focus();
  await page.keyboard.press('ArrowRight');
  const moved = await page.evaluate(() => document.activeElement?.dataset.thing);
  said(moved && moved !== 'marry', `the arrows go from box to box (to ${moved})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(`${VIEW} .demo-plan-path [aria-current="page"]:has-text("The build")`);
  await stands(page);
  said((await page.locator(BOXES).count()) === 6, 'Esc goes back out to the blocks');

  // Zoomed by = and fitted again by 0, as every surface.
  const world = () => page.locator(`${MAP} .mg-framemap-world`).evaluate((one) => one.style.transform);
  const fitted = await world();
  await page.locator(`${MAP} [data-thing="paint"]`).focus();
  await page.keyboard.press('=');
  const nearer = await world();
  await page.keyboard.press('0');
  said(nearer !== fitted && (await world()) === fitted, `= zooms in and 0 fits it again (${nearer})`);

  // With motion off a change is drawn at once.
  await page.evaluate(() => window.moonglassDemo.app.setMotion('off'));
  await page.locator(`${VIEW} [role="radio"]:has-text("Level 2")`).click();
  await page.waitForFunction((map) => document.querySelectorAll(`${map} .mg-framemap-box.is-frame`).length === 6, MAP);
  const plain = await page.evaluate((map) => document.querySelector(map).getAnimations({ subtree: true }).length + document.querySelectorAll(`${map} .is-going`).length, MAP);
  said(plain === 0, `with motion off a level opens at once, nothing growing or going (${plain})`);
  await page.evaluate(() => window.moonglassDemo.app.setMotion('system'));
  await page.locator(`${VIEW} [role="radio"]:has-text("Level 1")`).click();
  await stands(page);
  const build = await framed(page, () => page.locator(`${VIEW} [role="radio"]:has-text("Level 2")`).click(), 700);
  await stands(page);

  // Three hundred cards.
  await page.locator(`${VIEW} [role="radio"]:has-text("Three hundred cards")`).click();
  await page.waitForFunction((map) => document.querySelectorAll(`${map} .mg-framemap-box`).length === 12, MAP);
  await stands(page);
  const opening = await framed(page, () => page.locator(`${VIEW} [role="radio"]:has-text("Level 2")`).click(), 700);
  await stands(page);
  const boxes = await page.locator(BOXES).count();
  await page.locator(`${MAP} [data-thing="c40"]`).focus();
  const panning = await framed(page, async () => {
    for (let at = 0; at < 20; at += 1) await page.keyboard.press(at < 10 ? 'Alt+ArrowRight' : 'Alt+ArrowDown');
  }, 400);
  await page.keyboard.press('0');
  const closing = await framed(page, () => page.locator(`${VIEW} [role="radio"]:has-text("Level 1")`).click(), 700);
  await stands(page);
  const figures = `opened in ${opening.mean} ms a frame (the worst ${opening.worst}, laying and drawing them), panned at ${panning.mean} (${panning.worst}), gone back into their blocks at ${closing.mean} (${closing.worst})`;
  console.log(`       frames: ${JSON.stringify({ build, opening, panning, closing })}`);
  // A headless browser draws what grows on the processor, where twenty-five boxes growing already take more than a
  // frame: three hundred are held to the build's own figure, and panning to sixty frames a second.
  const like = (one) => one.mean <= Math.max(18, build.mean * 1.6 + 4);
  said(boxes === 300 && (!measuring || (panning.mean <= 20 && like(opening) && like(closing))), `three hundred cards in twelve frames ${figures}; the build's twenty-five opened at ${build.mean} (${build.worst})${measuring ? '' : ' (held to them with --measure)'}`);

  said((await unreachable(page)).length === 0, 'every command has a key or is palette-only');
  said(errors.length === 0, `no errors on the page${errors.length ? `: ${errors.join('; ')}` : ''}`);
} finally {
  await browser.close();
}
process.exit(end('framemap'));
