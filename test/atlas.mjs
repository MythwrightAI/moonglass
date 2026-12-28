// A graph drawn as Mythwright's graph is (gap 65), on the demo's Atlas (Alt+Shift+A): the page's own head with the kit's
// row of tools hidden, its filter and kinds narrowing what is drawn; the stage a box with room round it and a status
// line at its foot saying how it is moved, then the thing chosen and where it lives; each thing a round dot sized by its
// links with its title under it, laid out tighter than the usual; a click, Enter and Esc; three dimensions through the
// three module, drawn, a title written under each of the few most linked, the arrows choosing, and back to flat; the 3D
// stage as Mythwright's (gap 97): the stage's own ground, no tier said, the app's mark at the right of its foot; its head
// as Mythwright's (gap 171), the tools beside the title, the kinds chips 26 px tall. Its shot `graph-atlas` is held to a
// baseline.
//
//   node test/atlas.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';
import { ownPage } from './ownpage.mjs';
import { wholeUnderBar } from './underbar.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('atlas', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+A');
  const view = '.mg-view:not([hidden]) .demo-atlas';
  const surface = page.locator(`${view} .mg-graph-surface`);
  await page.waitForFunction(() => window.moonglassAtlas?.places, null, { timeout: 15000 }).catch(() => {});
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await frame();
  const status = () => page.locator(`${view} .mg-graph-status`).textContent();
  const shown = async () => Number(await surface.getAttribute('data-shown'));

  // The page's head and the boxed stage, the status line at its foot.
  const laid = await page.evaluate((view) => {
    const root = document.querySelector(view);
    const stage = root.querySelector('.mg-graph-surface');
    const box = stage.getBoundingClientRect();
    const graph = root.querySelector('.mg-graph').getBoundingClientRect();
    const line = root.querySelector('.mg-graph-status').getBoundingClientRect();
    const css = getComputedStyle(stage);
    return { tools: root.querySelector('.mg-graph-tools') !== null, border: css.borderTopWidth, left: box.left - graph.left, right: graph.right - box.right, under: graph.bottom - box.bottom, foot: box.bottom - line.bottom, side: line.left - box.left };
  }, view);
  said(!laid.tools && laid.border === '1px' && Math.abs(laid.left - 20) < 0.5 && Math.abs(laid.right - 20) < 0.5 && Math.abs(laid.under - 20) < 0.5 && laid.foot > 8 && laid.foot < 13 && laid.side > 8 && laid.side < 13, `the kit's tools hidden for the page's head; the stage boxed with 20 px round it (${laid.left}, ${laid.right}, ${laid.under}), its status line at its foot (${laid.foot.toFixed(1)} px up)`);
  said((await status()) === 'Drag to move · scroll to zoom · arrows go from thing to thing', `the status line says how it is moved (${await status()})`);

  // Round dots sized by their links, titles under them, laid out tight.
  const drawn = await page.evaluate((view) => {
    const { places, links } = window.moonglassAtlas;
    const stage = document.querySelector(`${view} .mg-graph-surface`);
    const canvas = stage.querySelector('.mg-graph-canvas');
    const [vx, vy, scale] = stage.dataset.view.split(' ').map(Number);
    const box = stage.getBoundingClientRect();
    const ratio = canvas.width / box.width;
    const g = canvas.getContext('2d');
    const at = (id) => ({ x: (box.width - 2) / 2 + (places[id].x - vx) * scale, y: (box.height - 2) / 2 + (places[id].y - vy) * scale });
    const inked = (x, y) => g.getImageData(Math.round(x * ratio), Math.round(y * ratio), 1, 1).data[3] > 0;
    const count = new Map();
    for (const link of links) for (const end of [link.from, link.to]) count.set(end, (count.get(end) ?? 0) + 1);
    const radius = (id) => Math.min(16, 3.5 + 1.8 * Math.sqrt(count.get(id) ?? 0)) * Math.sqrt(scale);
    const most = [...count].sort((a, b) => b[1] - a[1])[0][0];
    const leaf = [...count].find(([, n]) => n === 1)[0];
    const big = at(most);
    const small = at(leaf);
    const rBig = radius(most);
    const rSmall = radius(leaf);
    // Inked within the dot, along its rim at a slant (a square would ink its corner, a round dot not).
    const round = (p, r) => inked(p.x, p.y) && inked(p.x + r * 0.6, p.y) && !inked(p.x + r * 0.92, p.y - r * 0.92);
    let under = 0;
    for (let y = small.y + rSmall + 3; y < small.y + rSmall + 17; y += 1) for (let x = small.x - 12; x <= small.x + 12; x += 2) under += inked(x, y) ? 1 : 0;
    const lengths = links.map((one) => Math.hypot(places[one.from].x - places[one.to].x, places[one.from].y - places[one.to].y));
    return { round: round(big, rBig) && round(small, rSmall), bigger: rBig > rSmall * 1.3, roundBig: round(big, rBig), roundSmall: round(small, rSmall), rBig, rSmall, under, mean: lengths.reduce((a, b) => a + b, 0) / lengths.length };
  }, view);
  said(drawn.round && drawn.bigger, `things drawn as round dots sized by their links (${drawn.rBig.toFixed(1)} px for the most linked, ${drawn.rSmall.toFixed(1)} for one link; round ${drawn.roundBig}, ${drawn.roundSmall})`);
  said(drawn.under > 6, `a title written under its dot (${drawn.under} points inked under a leaf)`);
  said(drawn.mean < 50, `laid out tighter than the usual 60 apart (links average ${drawn.mean.toFixed(1)})`);

  // A kind's ink may be a look's token (`var(--mg-record)`, the Checks'): drawn in the look's record ink, and following
  // the token as it changes.
  const inkAt = (id) =>
    page.evaluate(({ view, id }) => {
      const { places } = window.moonglassAtlas;
      const stage = document.querySelector(`${view} .mg-graph-surface`);
      const canvas = stage.querySelector('.mg-graph-canvas');
      const [vx, vy, scale] = stage.dataset.view.split(' ').map(Number);
      const box = stage.getBoundingClientRect();
      const ratio = canvas.width / box.width;
      const x = (box.width - 2) / 2 + (places[id].x - vx) * scale;
      const y = (box.height - 2) / 2 + (places[id].y - vy) * scale;
      const [r, g, b] = canvas.getContext('2d').getImageData(Math.round(x * ratio), Math.round(y * ratio), 1, 1).data;
      const probe = document.createElement('span');
      probe.style.color = 'var(--mg-record)';
      stage.append(probe);
      const said = getComputedStyle(probe).color.match(/\d+/g).map(Number);
      probe.remove();
      return { drawn: [r, g, b], said };
    }, { view, id });
  const near = (one) => one.drawn.every((value, i) => Math.abs(value - one.said[i]) <= 3);
  const looked = await inkAt('c-Body');
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-record', '#e0301e'));
  await page.evaluate(() => window.moonglassDemo.app.frames.invalidate());
  await frame();
  const changed = await inkAt('c-Body');
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-record'));
  await page.evaluate(() => window.moonglassDemo.app.frames.invalidate());
  await frame();
  said(near(looked) && near(changed) && changed.said.join() === '224,48,30', `a kind inked by a look's token is drawn in it (${looked.drawn.join(', ')} for ${looked.said.join(', ')}) and follows it (${changed.drawn.join(', ')})`);

  // The page's filter and kinds narrow what is drawn.
  const all = await shown();
  await page.locator(`${view} .demo-atlas-filter`).fill('spec');
  await frame();
  const specs = await shown();
  await page.locator(`${view} .demo-atlas-filter`).fill('');
  await page.locator(`${view} .demo-atlas-kind[data-kind="order"]`).click();
  await frame();
  const noOrders = await shown();
  await page.locator(`${view} .demo-atlas-kind[data-kind="order"]`).click();
  await frame();
  said(all === 25 && specs === 9 && noOrders === 16 && (await shown()) === 25, `the page's filter and kinds narrow the graph (${all}, "spec" ${specs}, no orders ${noOrders}, all again ${await shown()})`);

  // A click on a dot chooses it, said in the status line with where it lives; Enter opens it; Esc lets go.
  const spot = await page.evaluate((view) => {
    const { places } = window.moonglassAtlas;
    const stage = document.querySelector(`${view} .mg-graph-surface`);
    const [vx, vy, scale] = stage.dataset.view.split(' ').map(Number);
    const box = stage.getBoundingClientRect();
    const p = places['g-Paint'];
    return { x: box.left + 1 + (box.width - 2) / 2 + (p.x - vx) * scale, y: box.top + 1 + (box.height - 2) / 2 + (p.y - vy) * scale };
  }, view);
  await page.mouse.click(spot.x, spot.y);
  await frame();
  const picked = await status();
  await page.keyboard.press('Enter');
  const opened = await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'Paint: overview: opened'), null, { timeout: 3000 }).then(() => true, () => false);
  await page.keyboard.press('Escape');
  await frame();
  said(picked === 'Paint: overviewPaint station' && opened && (await status()).startsWith('Drag to move'), `a click chooses a dot, the status line saying it and where it lives (${picked}); Enter opens it, Esc lets go`);
  await page.evaluate(() => document.activeElement?.blur());
  // The app's mark at the right of the foot, 12 px in, quiet (gap 97).
  const markAt = () => page.evaluate((view) => {
    const stage = document.querySelector(`${view} .mg-graph-surface`).getBoundingClientRect();
    const mark = document.querySelector(`${view} .mg-graph-mark`);
    const box = mark?.getBoundingClientRect();
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-faint)';
    document.body.append(probe);
    const faint = getComputedStyle(probe).color;
    probe.remove();
    return mark ? { right: Math.round(stage.right - box.right - 1), bottom: Math.round(stage.bottom - box.bottom - 1), size: `${box.width}x${box.height}`, quiet: getComputedStyle(mark).color === faint } : null;
  }, view);
  const flatMark = await markAt();
  said(flatMark && flatMark.right === 12 && flatMark.bottom === 12 && flatMark.size === '14x14' && flatMark.quiet, `the app's mark stands at the right of the foot, 12 px in and quiet, as Mythwright's graph sign (${JSON.stringify(flatMark)})`);
  /** The colour at a few pixels in from the stage's top left, inside its border, where nothing is drawn. */
  const groundSeen = async () => {
    const stage = await surface.boundingBox();
    const shot = readPng(await page.screenshot({ clip: { x: stage.x + 4, y: stage.y + 4, width: 6, height: 6 } }));
    return [...shot.data.slice(0, 3)].join(',');
  };
  const flatGround = await groundSeen();

  await page.mouse.move(700, 845);
  await pictures.look(page, 'graph-atlas', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Three dimensions: the three module draws it, titles over the most linked, the arrows choosing; back to flat.
  await page.locator(`${view} [role="radio"]`, { hasText: '3D' }).click();
  await page.waitForFunction((view) => {
    const badge = document.querySelector(`${view} .mg-three-badge`);
    return badge && badge.dataset.path && badge.dataset.path !== 'opening';
  }, view, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(300);
  const deep = await page.evaluate((view) => {
    const root = document.querySelector(view);
    return {
      dims: root.querySelector('.mg-graph').dataset.dims,
      path: root.querySelector('.mg-three-badge')?.dataset.path,
      labels: root.querySelectorAll('.mg-three-label').length,
      canvas: root.querySelector('.mg-three-canvas')?.getBoundingClientRect().width ?? 0,
      flat: root.querySelector('.mg-graph-canvas').hidden,
    };
  }, view);
  said(deep.dims === '3' && (deep.path === 'webgpu' || deep.path === 'webgl2') && deep.labels >= 3 && deep.labels <= 11 && deep.canvas > 400 && deep.flat, `3D through the three module (${deep.path}, ${deep.labels} titles over the most linked, the flat canvas hidden)`);
  // As Mythwright's 3D stage (gap 97): its ground the stage's own, no tier said, titles under the dots, the mark kept.
  const stage3d = await page.evaluate((view) => {
    const root = document.querySelector(view);
    const badge = root.querySelector('.mg-three-badge');
    const labels = [...root.querySelectorAll('.mg-three-label')];
    return { badge: badge ? badge.hidden && badge.getBoundingClientRect().width === 0 : true, under: labels.length > 0 && labels.every((one) => one.style.transform.endsWith('translate(-50%, 0px)') || one.style.transform.endsWith('translate(-50%, 0)')) };
  }, view);
  const deepGround = await groundSeen();
  const deepMark = await markAt();
  said(stage3d.badge && stage3d.under && deepGround === flatGround && deepMark?.right === 12 && deepMark?.bottom === 12, `the 3D stage is drawn as Mythwright's: on the stage's own ground (${deepGround}, flat ${flatGround}), no tier said, titles under the dots, the mark at the foot`);
  said((await status()).startsWith('Drag to turn'), `the status line says how it is turned (${await status()})`);
  await surface.focus();
  await page.keyboard.press('ArrowRight');
  await frame();
  const first = await status();
  await page.keyboard.press('Escape');
  await frame();
  said(!first.startsWith('Drag') && first.endsWith('station') && (await status()).startsWith('Drag'), `the arrows choose a thing by where it is seen (${first}); Esc lets go`);
  // A dot still finds its thing: pressed just over the title that stands furthest from the other titles.
  const dot = await page.evaluate((view) => {
    const titles = [...document.querySelectorAll(`${view} .mg-three-label`)].map((one) => ({ said: one.textContent, box: one.getBoundingClientRect() }));
    const apart = (one) => Math.min(...titles.filter((other) => other !== one).map((other) => Math.hypot(one.box.x - other.box.x, one.box.y - other.box.y)));
    const one = titles.sort((a, b) => apart(b) - apart(a))[0];
    return { said: one.said, x: one.box.x + one.box.width / 2, y: one.box.y - 4 };
  }, view);
  await page.mouse.click(dot.x, dot.y);
  await frame();
  const pointed = await status();
  said(pointed.startsWith(dot.said), `a press on a dot in 3D finds its thing (${dot.said}: ${pointed})`);
  await page.keyboard.press('Escape');
  await frame();
  // Whole under an app's solid bar (moonglass-398), once the toast said above has gone. It was before the lean too.
  await page.waitForSelector('.mg-toasts .mg-toast-text', { state: 'detached', timeout: 20000 });
  await wholeUnderBar(page, said, '3D graph', page.locator(`${view} .mg-three-canvas`));
  await page.locator(`${view} [role="radio"]`, { hasText: '2D' }).click();
  await page.waitForFunction((view) => !document.querySelector(`${view} .mg-graph-canvas`).hidden && !document.querySelector(`${view} .mg-three-canvas`), view, { timeout: 5000 }).catch(() => {});
  const back = await page.evaluate((view) => ({ flat: !document.querySelector(`${view} .mg-graph-canvas`).hidden, gone: !document.querySelector(`${view} .mg-three-canvas`) }), view);
  said(back.flat && back.gone, 'back to 2D: the flat canvas again, the scene let go');

  // Its head as Mythwright's graph lays it (gap 171): the tools beside the title 8 px on, 2D and 3D 30 px tall, each kind a
  // chip 26 px tall, the head 54 px, so the canvas begins 55 px down inside the stage's line, where the row has room
  // for them all.
  await page.setViewportSize({ width: 1920, height: 1000 });
  await frame();
  const head = await page.evaluate((view) => {
    const root = document.querySelector(view);
    const top = root.getBoundingClientRect().top;
    const titles = root.querySelector('.mg-page-titles').getBoundingClientRect();
    const tools = root.querySelector('.mg-page-actions > :first-child').getBoundingClientRect();
    const chip = root.querySelector('.demo-atlas-kind');
    const chipCss = getComputedStyle(chip);
    return { head: root.querySelector('.mg-page-head').getBoundingClientRect().height, after: tools.left - titles.right, pair: root.querySelector('.mg-segmented').getBoundingClientRect().height, chip: chip.getBoundingClientRect().height, chipSize: chipCss.fontSize, canvas: root.querySelector('.mg-graph-surface canvas, .mg-graph-surface').getBoundingClientRect().top - top + parseFloat(getComputedStyle(root.querySelector('.mg-graph-surface')).borderTopWidth) };
  }, view);
  said(Math.abs(head.after - 8) < 0.6 && Math.abs(head.pair - 30) < 0.6, `the head's tools beside its title ${head.after.toFixed(1)} px on, 2D and 3D ${head.pair} px tall`);
  said(Math.abs(head.chip - 26) < 0.6 && head.chipSize === '12.5px', `a kind a chip ${head.chip} px tall at ${head.chipSize}`);
  said(Math.abs(head.head - 54) < 0.6 && Math.abs(head.canvas - 55) < 0.6, `the head ${head.head} px tall, the canvas ${head.canvas} px down`);
  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('atlas'));
