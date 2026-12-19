// Run after ./build. See layouts-0202/README.md for the offline capture.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from '../src/check/browser.mjs';

const cases = [
  ['video-editor', 'meters', 'effects', { secondPx: 285 }],
  ['image-editor', 'history', 'properties', { secondPx: 370 }],
  ['spreadsheet', 'chart', null, { secondPx: 345 }],
  ['content-editor', 'changes', null, { firstPx: 305 }],
  ['simulation', 'parameters', null, { secondPx: 260 }],
];
const file = (id) => join(import.meta.dirname, 'layouts-0202', id + '.json');
const read = (id) => readFileSync(file(id), 'utf8');
const layout = (page) => page.evaluate(() => window.moonglassTemplate.layout());
const apply = (page, json) => page.evaluate((text) => window.moonglassTemplate.apply(text), json);

async function rendered(page, dock) {
  const groups = [];
  const splits = [];
  function walk(node) {
    if (node.kind === 'group') return groups.push(node);
    splits.push(node);
    walk(node.first);
    walk(node.second);
  }
  walk(dock.root);
  for (const { id, active, tabs } of groups) {
    const group = page.locator(`[data-group="${id}"]`);
    await group.locator(`#view-${active}:visible`).waitFor();
    assert.deepEqual(await group.locator('.mg-tab').evaluateAll((els) => els.map(el => el.id)), tabs.map(t => 'tab-' + t));
    assert.equal(await group.locator('.mg-tab[aria-selected=true]').getAttribute('id'), 'tab-' + active);
  }
  assert.deepEqual(await page.locator('.mg-view:visible').evaluateAll(els => els.map(el => el.dataset.view).sort()), groups.map(g => g.active).sort());
  for (const { view } of dock.closed) assert.equal(await page.locator(`#view-${view}, #tab-${view}`).count(), 0);
  const sizes = [];
  for (const { id, dir, sizing } of splits) {
    const parts = page.locator(`.mg-split-${dir}[data-split="${id}"] > .mg-part`);
    const [a, b] = await parts.evaluateAll((els, axis) => els.map(el => el.getBoundingClientRect()[axis]), dir === 'row' ? 'width' : 'height');
    const actual = 'secondPx' in sizing ? b : a;
    const wanted = sizing.firstPx ?? sizing.secondPx ?? sizing.ratio * (a + b);
    assert.ok(Math.abs(actual - wanted) <= 1, `${id} measured ${actual}, expected ${wanted}`);
    sizes.push(`${id} ${Math.round(a)}/${Math.round(b)}px`);
  }
  const inactive = groups.flatMap(g => g.tabs.filter(t => t !== g.active));
  return [
    'active ' + groups.map(g => g.active).join(', '),
    'inactive ' + (inactive.join(', ') || 'none'),
    'closed ' + dock.closed.map(c => c.view).join(', '),
    sizes.join(', '),
  ].join(' | ');
}

async function reopen(page, [id, closed, active, sizing], other) {
  const json = read(id);
  const expected = JSON.parse(json);
  assert.equal(expected.template, id);
  assert.deepEqual(expected.dock.closed.map(c => c.view), [closed]);
  assert.deepEqual(expected.dock.root.sizing, sizing);
  assert.notDeepEqual(await layout(page), expected);
  await apply(page, json);
  const report = await rendered(page, expected.dock);
  // The old reader already dropped previous-tab history. Pin just those two differences.
  const history = id === 'video-editor' ? expected.dock.root.first.first : id === 'image-editor' ? expected.dock.root.second.first : null;
  if (history) {
    assert.equal(history.active, active);
    assert.deepEqual(history.shown, [id === 'video-editor' ? 'media' : 'adjustments']);
    console.log(id, 'reader dropped shown', history.shown);
    delete history.shown;
  }
  assert.deepEqual(await layout(page), expected);
  const exported = JSON.stringify(await layout(page));
  await page.evaluate(() => window.moonglassTemplate.reset());
  assert.notDeepEqual(await layout(page), expected);
  await apply(page, exported);
  assert.deepEqual(await layout(page), expected);
  await assert.rejects(apply(page, read(other)), new RegExp('template "' + other + '"'));
  assert.deepEqual(await layout(page), expected);
  assert.equal(await rendered(page, expected.dock), report);
  await page.reload();
  await page.waitForSelector('.tpl');
  assert.deepEqual(await layout(page), expected);
  assert.equal(await rendered(page, expected.dock), report);
  if (!old) {
    const home = expected.dock.closed[0].group;
    await page.evaluate(view => window.moonglassTemplate.app.toggleView(view), closed);
    await page.locator(`[data-group="${home}"] #view-${closed}:visible`).waitFor();
    const back = await layout(page);
    assert.deepEqual(back.dock.closed, []);
    await rendered(page, back.dock);
    console.log(id, closed, 'reopened in', home);
  }
  console.log(id, report, '| refused', other, '| reload passed');
}

const capture = process.argv.includes('--capture');
const old = capture || process.argv.includes('--old');
async function save(page, [id, closed, active, sizing]) {
  await page.evaluate(({ closed, active, sizing }) => {
    const { app } = window.moonglassTemplate;
    app.toggleView(closed);
    if (active) app.openView(active);
    app.setDock(dock => ({ ...dock, root: { ...dock.root, sizing } }));
  }, { closed, active, sizing });
  const saved = await layout(page);
  assert.equal(saved.dock.closed[0].view, closed);
  console.log(id, await rendered(page, saved.dock));
  writeFileSync(file(id), JSON.stringify(saved, null, 2) + '\n');
}

const browser = await launch();
try {
  console.log('Chromium', browser.version(), old ? '0.202.0 abca0ac' : JSON.parse(readFileSync('package.json', 'utf8')).version, capture ? 'capture' : 'apply, re-export, reset, reapply, mismatch and reload');
  for (const [index, [id]] of cases.entries()) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://127.0.0.1' || !/^\/templates\/(gallery\.(js|css))?$/.test(url.pathname)) return route.abort();
      return route.fulfill({ path: join(old ? 'test/out/old261/dist' : 'dist', url.pathname, url.pathname.endsWith('/') ? 'index.html' : '') });
    });
    await page.goto('http://127.0.0.1/templates/?t=' + id);
    await page.waitForSelector('.tpl');
    if (capture) await save(page, cases[index]);
    else await reopen(page, cases[index], cases[(index + 1) % cases.length][0]);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
