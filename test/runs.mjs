// A run's views (decision 0085), on the demo's Run (Alt+Shift+R): the row of boxes with arrows between them, each lit
// by its step's state, ← → Home End along it and Enter choosing; the graph laid out left to right in the order the run
// ran, steps run side by side in one column, what never ran dashed; a node pressed and a line of the list chosen, each
// choosing in the others; the canvas fitted, its start shown where it cannot be whole, panned and fitted again; a run
// laid out by what its steps need; a choice over the row with counts beside its names (gap 74). Its shot `run-views` is
// held to a baseline.
//
//   node test/runs.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('runs', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+R');
  const run = '.mg-view:not([hidden]) .demo-run';
  const row = `${run} > .mg-step-row`;
  const nightly = `${run} .demo-run-nightly`;
  await page.waitForSelector(`${nightly} .mg-run-node`);
  await page.waitForSelector(`${nightly} .mg-run-canvas[data-fitted]`, { timeout: 3000 }).catch(() => {});
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await frames();
  const inkOf = (value) => page.evaluate((value) => { const probe = document.createElement('span'); probe.style.color = value; document.body.append(probe); const ink = getComputedStyle(probe).color; probe.remove(); return ink; }, value);
  const chosenIn = () => page.evaluate(({ run, row, nightly }) => ({ row: document.querySelector(`${row} .mg-step-press.is-chosen`)?.dataset.step ?? null, list: document.querySelector(`${nightly} .mg-run-list-line.is-chosen`)?.dataset.step ?? null, node: document.querySelector(`${nightly} .mg-run-node.is-chosen`)?.dataset.node ?? null, said: document.querySelector(`${run} .demo-run-chosen`)?.textContent }), { run, row, nightly });

  // The row: a box a step, arrows between, each lit by its state.
  const boxes = await page.evaluate((row) => {
    const all = [...document.querySelectorAll(`${row} .mg-step-box`)];
    const mark = (state) => { const one = document.querySelector(`${row} .mg-step-box[data-state="${state}"] .mg-step-mark`); const style = one && getComputedStyle(one); return style && { fill: style.backgroundColor, line: style.borderTopStyle }; };
    return { count: all.length, arrows: document.querySelectorAll(`${row} .mg-step-arrow`).length, failed: mark('failed'), done: mark('done'), never: mark('not-run'), neverPress: getComputedStyle(document.querySelector(`${row} .mg-step-box[data-state="not-run"] .mg-step-press`)).borderTopStyle };
  }, row);
  said(boxes.count === 8 && boxes.arrows === 7 && boxes.failed.fill === (await inkOf('var(--mg-error)')) && boxes.done.fill === (await inkOf('var(--mg-go)')) && boxes.never.line === 'dashed' && boxes.neverPress === 'dashed', `a box a step (${boxes.count}) with arrows between (${boxes.arrows}); done and failed filled in their inks, what never ran dashed`);

  // ← → Home End along the row, Enter choosing, which chooses in the list and the graph too.
  await page.locator(`${row} .mg-step-press[tabindex="0"]`).focus();
  const start = await page.evaluate(() => document.activeElement?.dataset.step);
  await page.keyboard.press('ArrowRight');
  const right = await page.evaluate(() => document.activeElement?.dataset.step);
  await page.keyboard.press('End');
  const last = await page.evaluate(() => document.activeElement?.dataset.step);
  await page.keyboard.press('Home');
  const first = await page.evaluate(() => document.activeElement?.dataset.step);
  await page.keyboard.press('Enter');
  await page.waitForFunction((row) => document.querySelector(`${row} .mg-step-press.is-chosen`)?.dataset.step === 'fetch', row, { timeout: 3000 }).catch(() => {});
  const byRow = await chosenIn();
  const order = ['fetch', 'plan', 'frame', 'paint', 'wheels', 'report', 'notify', 'archive'];
  said(order.indexOf(right) === order.indexOf(start) + 1 && last === 'archive' && first === 'fetch' && byRow.row === 'fetch' && byRow.list === 'fetch' && byRow.node === 'fetch' && byRow.said === 'Chosen: Fetch the orders', `the keyboard comes in on one box (${start}), → ${right}, End ${last}, Home ${first}; Enter chooses it in the row, the list and the graph`);

  // The graph: left to right in the order it ran, the three checks one column, what never ran dashed.
  const laid = await page.evaluate((nightly) => {
    const at = Object.fromEntries([...document.querySelectorAll(`${nightly} .mg-run-node`)].map((one) => { const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(one.style.transform); return [one.dataset.node, { x: Number(m[1]), y: Number(m[2]), dashed: getComputedStyle(one).borderTopStyle === 'dashed' }]; }));
    return { at, edges: document.querySelectorAll(`${nightly} .mg-run-edge`).length, never: document.querySelectorAll(`${nightly} .mg-run-edge.is-never`).length };
  }, nightly);
  const { at } = laid;
  const inOrder = ['fetch', 'plan', 'frame', 'report', 'notify', 'archive'].every((id, k, all) => k === 0 || at[id].x > at[all[k - 1]].x);
  const side = at.frame.x === at.paint.x && at.paint.x === at.wheels.x && new Set([at.frame.y, at.paint.y, at.wheels.y]).size === 3;
  said(inOrder && side && at.notify.dashed && !at.fetch.dashed && laid.edges === 9 && laid.never === 2, `laid out left to right in the order it ran, the three checks one column (x ${at.frame.x}), what never ran dashed, ${laid.edges} edges, ${laid.never} dashed into what never ran`);

  // Fitted, its start shown where it cannot be whole; panned, and fitted again.
  const canvas = `${nightly} .mg-run-canvas`;
  const fitted = await page.evaluate((canvas) => { const room = document.querySelector(canvas).getBoundingClientRect(); const node = document.querySelector(`${canvas} .mg-run-node[data-node="fetch"]`).getBoundingClientRect(); return { fitted: document.querySelector(canvas).hasAttribute('data-fitted'), left: Math.round(node.left - room.left), zoom: document.querySelector(`${canvas} .mg-run-canvas-zoom`).textContent }; }, canvas);
  const box = await page.locator(canvas).boundingBox();
  await page.mouse.move(box.x + box.width - 60, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 200, box.y + 60, { steps: 5 });
  await page.mouse.up();
  await frames();
  const panned = await page.evaluate((canvas) => document.querySelector(canvas).hasAttribute('data-fitted'), canvas);
  await page.click(`${canvas} .mg-icon-button[aria-label="Fit the graph"]`);
  await frames();
  const again = await page.evaluate((canvas) => document.querySelector(canvas).hasAttribute('data-fitted'), canvas);
  said(fitted.fitted && fitted.left >= 0 && fitted.left <= 30 && !panned && again, `fitted as it opens (${fitted.zoom}), its first step at its left (${fitted.left} px in); a drag pans it, Fit fits it again`);

  // A node pressed, then a line of the list by the keys: each chosen in the others.
  await page.click(`${canvas} .mg-run-node[data-node="paint"]`);
  await page.waitForFunction((row) => document.querySelector(`${row} .mg-step-press.is-chosen`)?.dataset.step === 'paint', row, { timeout: 3000 }).catch(() => {});
  const byNode = await chosenIn();
  await page.locator(`${nightly} .mg-run-list-line[data-step="paint"]`).focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((row) => document.querySelector(`${row} .mg-step-press.is-chosen`)?.dataset.step === 'wheels', row, { timeout: 3000 }).catch(() => {});
  const byList = await chosenIn();
  const focused = await page.evaluate(() => document.activeElement?.dataset.step);
  said(byNode.row === 'paint' && byNode.list === 'paint' && byNode.node === 'paint' && byList.row === 'wheels' && byList.node === 'wheels' && focused === 'wheels', `a node pressed is chosen in the row and the list (${byNode.row}); ↓ along the list chooses the next in the row and the graph (${byList.node})`);

  // A choice over the row with counts beside its names, the chosen bold; Failed shows the one that failed.
  const choice = `${run} > .mg-segmented`;
  const counted = await page.evaluate((choice) => [...document.querySelectorAll(`${choice} [role="radio"]`)].map((one) => `${one.firstChild.textContent}=${one.querySelector('.mg-segmented-count')?.textContent}:${getComputedStyle(one).fontWeight}`), choice);
  const faint = await page.evaluate((choice) => getComputedStyle(document.querySelector(`${choice} .mg-segmented-count`)).color, choice);
  await page.click(`${choice} [role="radio"]:has-text("Failed")`);
  await page.waitForFunction((row) => document.querySelectorAll(`${row} .mg-step-box`).length === 1, row, { timeout: 3000 }).catch(() => {});
  const failedOnly = await page.evaluate((row) => [...document.querySelectorAll(`${row} .mg-step-box`)].map((one) => one.dataset.state), row);
  await page.click(`${choice} [role="radio"]:has-text("All")`);
  said(counted.join() === 'All=8:600,Failed=1:400,Not run=2:400' && faint === (await inkOf('var(--mg-faint)')) && failedOnly.join() === 'failed', `a choice with its counts in the faint ink, the chosen bold (${counted.join(', ')}); Failed shows ${failedOnly.join()}`);

  // A run laid out by what its steps need.
  const build = await page.evaluate((run) => Object.fromEntries([...document.querySelectorAll(`${run} .demo-run-build .mg-run-node`)].map((one) => [one.dataset.node, Number(/translate\(([-\d.]+)px/.exec(one.style.transform)[1])])), run);
  said(build.lint === build.unit && build.checkout < build.lint && build.browser > build.unit && build.package > build.lint, `a run laid out by what its steps need: lint and unit after checkout, browser after unit, package after lint (${Object.entries(build).map(([id, x]) => `${id} ${x}`).join(', ')})`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await frames();
  await pictures.look(page, 'run-views', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('runs'));
