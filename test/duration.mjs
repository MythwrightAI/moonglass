// Run node test/duration.mjs against ./serve. The app keeps seconds, including the fraction hidden by the display.
import assert from 'node:assert/strict';
import { launch } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

function fixture() {
  const { preact, jsx, kit } = window.moonglassParts;
  const { app } = window.moonglassDemo;
  app.run('theme.grid-iron');
  const stage = document.createElement('div');
  stage.id = 'lengths';
  stage.style.cssText = 'position:fixed;inset:0;z-index:60;background:var(--mg-panel-solid);display:flex;flex-direction:column;color:var(--mg-text)';
  document.body.append(stage);
  const rows = [{ title: 'Build', delay: 2400, elapsed: 172.9 }, { title: 'Check', elapsed: 160 }, { title: 'Prepare', elapsed: 30 }];
  const listeners = new Set();
  window.writes = [];
  const source = {
    fields: [
      { id: 'title', name: 'Step', width: 140 },
      { id: 'delay', name: 'Delay', kind: 'duration', editable: true, width: 180 },
      { id: 'elapsed', name: 'Elapsed', kind: 'duration', unit: 's', editable: true, width: 180 },
    ],
    count: () => rows.length,
    read: (from, to) => rows.slice(from, to),
    listen(hear) {
      listeners.add(hear);
      return () => listeners.delete(hear);
    },
    change(index, field, value) {
      window.writes.push(value);
      rows[index][field] = value;
      for (const hear of listeners) hear();
    },
  };
  const views = [{ id: 'steps', name: 'Steps', shared: false, sorts: [{ field: 'elapsed', dir: 'up' }], totals: { elapsed: 'sum' } }];
  preact.render(jsx.jsx(kit.TableViews, { app, source, views, onViews: (next) => { window.saved = next[0]; }, label: 'Steps', bar: 'icons', table: { look: 'grid' } }), stage);
}

const address = await ownPage();
const browser = await launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', console.error);
  await page.goto(address);
  await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);
  await page.evaluate(fixture);
  const table = page.locator('#lengths');
  const build = table.locator('.mg-row').filter({ hasText: 'Build' }).getByRole('gridcell').last();
  const input = table.locator('.mg-cell-input');
  const writes = () => page.evaluate(() => window.writes);
  const delay = table.locator('.mg-row').filter({ hasText: 'Build' }).getByRole('gridcell').nth(1);
  await delay.dblclick();
  assert.equal(await input.inputValue(), '2.4s');
  await input.press('End');
  await input.press('Backspace');
  await input.press('Enter');
  await table.getByRole('alert').filter({ hasText: '2.4 what? Write 2.4s or 2.4ms.' }).waitFor();
  assert.deepEqual(await writes(), []);
  await input.fill('2.4s');
  await input.press('Enter');
  await input.waitFor({ state: 'detached' });
  assert.equal(await delay.innerText(), '2.4s');
  assert.deepEqual(await writes(), []);
  console.log('Passed: deleting s asks which unit was meant and restoring it leaves 2400 milliseconds intact.');
  await build.dblclick();
  assert.equal(await input.inputValue(), '2m 53s');
  await input.press('Enter');
  await input.waitFor({ state: 'detached' });
  assert.deepEqual(await writes(), []);
  await build.dblclick();
  await input.fill('');
  await input.pressSequentially('2m 30s');
  await input.press('Enter');
  await table.locator('.mg-total-said', { hasText: '5m 40s' }).waitFor();
  assert.equal(await build.innerText(), '2m 30s');
  assert.deepEqual(await table.locator('.mg-row [role=gridcell]:first-child').allInnerTexts(), ['Prepare', 'Build', 'Check']);
  assert.deepEqual(await writes(), [150]);
  await build.dblclick();
  await input.fill('later');
  await input.press('Enter');
  await table.getByRole('alert').filter({ hasText: '2m 30s' }).waitFor();
  await input.press('Escape');
  assert.equal(await build.innerText(), '2m 30s');
  assert.deepEqual(await writes(), [150]);
  await delay.click();
  await page.keyboard.type('7');
  await input.press('Enter');
  await input.waitFor({ state: 'detached' });
  assert.equal(await delay.innerText(), '7ms');
  assert.deepEqual(await writes(), [150, 7]);
  console.log('Passed: typing directly over 2.4s starts a fresh edit in milliseconds.');
  console.log('Passed: 172.9 seconds left untouched, 2m 30s saved as 150, sorted and summed to 5m 40s, invalid edit refused.');
  const pane = page.locator('.mg-view-pick[data-presence="shown"]');
  const choose = async (label, name) => {
    await pane.locator(`[aria-label="${label}"]`).click();
    await page.getByRole('option', { name, exact: true }).click();
  };
  const filter = table.locator('.mg-viewtools [aria-label="Filter"]');
  await filter.click();
  await pane.locator('.mg-find-offer', { hasText: 'Elapsed' }).click();
  await choose('How', '>');
  const value = pane.getByLabel('Value', { exact: true });
  await value.fill('2m 30s');
  await value.press('Enter');
  await pane.waitFor({ state: 'hidden' });
  assert.deepEqual(await table.locator('.mg-row [role=gridcell]:first-child').allInnerTexts(), ['Check']);
  assert.equal(await table.locator('.mg-views-chip-group').innerText(), 'Elapsed > 2m 30s');
  assert.equal(await page.evaluate(() => window.saved.filter.rules[0].value), '150');
  await table.locator('button.mg-views-chip-group').click();
  assert.equal(await value.inputValue(), '2m 30s');
  const chip = table.locator('button.mg-views-chip-group');
  await value.fill('3m 1s');
  await page.evaluate(() => document.addEventListener('keydown', event => {
    if (event.key === 'Escape') window.escaped = true;
  }, { once: true }));
  await value.press('Escape');
  await pane.waitFor({ state: 'hidden', timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.matches('button.mg-views-chip-group'));
  assert.equal(await page.evaluate(() => !!window.escaped), false);
  assert.equal(await page.evaluate(() => window.saved.filter.rules[0].value), '181');
  await chip.press('Enter');
  assert.equal(await value.inputValue(), '3m 1s');
  console.log('Passed: Escape applies the pending edit, stays inside the picker and returns focus to the chip.');
  await value.fill('149.95');
  await value.press('Enter');
  await table.locator('button.mg-views-chip-group', { hasText: 'Elapsed > 2m 30s' }).click();
  assert.equal(await value.inputValue(), '2m 30s');
  await value.press('Enter');
  await pane.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.saved.filter.rules[0].value), '149.95');
  await table.locator('[aria-label^="Remove the rule"]').click();

  await filter.click();
  await pane.locator('.mg-find-offer', { hasText: 'Elapsed' }).click();
  await value.fill('later');
  await value.press('Enter');
  await pane.getByRole('alert').filter({ hasText: '2m 30s' }).waitFor();
  assert.ok(await pane.locator('[type="submit"]').isDisabled());
  await value.press('Escape');
  await pane.locator('.mg-find-offer', { hasText: 'Add a filter group' }).click();
  await choose('Field of rule 1', 'Elapsed');
  const groupValue = pane.getByLabel('Value of rule 1');
  const save = pane.locator('.mg-view-group-foot button');
  await groupValue.fill('-1');
  await pane.locator('.mg-rule-wrong', { hasText: '2m 30s' }).waitFor();
  assert.ok(await save.isDisabled());
  await groupValue.fill('172.9');
  await save.click();
  await table.locator('button.mg-views-chip-group', { hasText: 'Elapsed is 2m 53s' }).click();
  assert.equal(await groupValue.inputValue(), '2m 53s');
  await save.click();
  assert.equal(await page.evaluate(() => window.saved.filter.rules[0].rules[0].value), '172.9');
  console.log('Passed: a duration filter keeps Check alone, refuses invalid lengths, and a reopened group keeps its exact limit.');

  await table.locator('.mg-viewtab[aria-selected="true"]').click({ button: 'right' });
  await page.locator('.mg-menu [role^="menuitem"]', { hasText: 'Colour by a rule' }).click();
  const colour = page.locator('.mg-views-rule-form');
  await colour.getByLabel('Column').click();
  await page.getByRole('option', { name: 'Elapsed' }).click();
  await colour.getByLabel('Value').fill('2:60');
  await colour.getByRole('alert').waitFor();
  assert.ok(await colour.locator('[type="submit"]').isDisabled());
  await colour.getByLabel('Value').fill('02:30');
  await colour.locator('[type="submit"]').click();
  await table.locator('.mg-views-colour', { hasText: 'Elapsed is 2m 30s' }).waitFor();
  assert.equal(await page.evaluate(() => window.saved.colours[0].rule.value), '150');
  console.log('Passed: a colour rule refuses 2:60 and saves 02:30 as 150 seconds.');
} finally {
  await browser.close();
}
