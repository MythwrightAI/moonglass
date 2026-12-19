// ./serve then node test/templatekeys.mjs [local address]. Expectations always describe next.
// To compare an older build, pass its address. All mismatches are reported before exit.
import { launch } from '../src/check/browser.mjs';

const address = process.argv[2] ?? 'http://127.0.0.1:7791';
const browser = await launch();
console.log('Chromium', browser.version(), address);
const fields = {
  simulation: '[aria-label="Seed"]',
  'video-editor': '.vm-filter',
  'image-editor': '.il-name-edit',
  spreadsheet: '.sg-formula',
  'content-editor': '[data-content-fields] [data-field="title"] input',
};

async function exercise(page, id) {
  const sim = id === 'simulation';
  const video = id === 'video-editor';
  const image = id === 'image-editor';
  const find = (selector) => page.locator(selector).first();
  const press = (key) => page.keyboard.press(key);
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await page.goto(address + '/templates/?keep=0&t=' + id);
  await page.waitForSelector('.tpl');
  await frame();
  const total = await page.evaluate(() => {
    const commands = window.moonglassTemplate.app.commands.list();
    window.calls = [];
    for (const command of commands) {
      const run = command.run;
      command.run = function (...args) {
        window.calls.push(command.id);
        return run.apply(this, args);
      };
    }
    window.clicks = 0;
    document.addEventListener('click', e => {
      if (e.target.closest('button')) window.clicks++;
    }, true);
    return commands.length;
  });
  console.log('\n' + id, total, 'registered');
  async function record(action, state, ok, expected = '', clicks = 0) {
    const result = await page.evaluate(() => {
      const e = document.activeElement;
      const result = { focus: e === document.body ? "body" : e.ariaLabel || e.querySelector('.tpl-menu-label')?.textContent || e.textContent.slice(0, 24) || e.className,
        tag: e.localName, count: window.calls.length, calls: window.calls.splice(0), clicks: window.clicks };
      window.clicks = 0;
      return result;
    });
    const pass = ok && result.calls.join() === expected && result.clicks === clicks;
    if (!pass) process.exitCode = 1;
    console.log(pass ? 'ok' : 'DIFF', action, JSON.stringify({ ...result, state }));
  }
  const focused = locator => locator.evaluate(e => e === document.activeElement);
  const edit = find('.tpl-menu-name:text-is("Edit")');
  const item = find('.tpl-menu-item');
  await edit.click();
  await frame();
  await record('open Edit', await item.innerText(), await focused(item), '', 1);
  await press('Escape');
  await page.waitForSelector('.tpl-menu-list', { state: 'detached' });
  await record('Escape', 'closed', await focused(edit));

  await press('Enter');
  await frame();
  const menu = find('.tpl-menu-list');
  await record('Enter on Edit', await menu.isVisible(), await focused(menu), '', 1);
  await press('Escape');
  await menu.waitFor({ state: 'detached' });
  await record('Escape after Enter', 'closed', await focused(edit));

  if (image) await find('.il-row[aria-selected=true] .il-name').dblclick();
  const field = find(fields[id]);
  await field.click();
  const original = await field.inputValue();
  await press('Control+a');
  const typed = sim ? '7' : 's';
  await press(typed);
  await record('type', await field.inputValue(), await focused(field) && await field.inputValue() === typed);
  await press('Control+z');
  await record('undo (was ' + original + ')', await field.inputValue(), await focused(field) && await field.inputValue() === original);

  const timeline = find('input[aria-label="Timeline"]');
  const step = () => find('[data-sim-stage]').getAttribute('data-step');
  const playing = () => find('.mg-tbtn-play').getAttribute('aria-pressed');
  if (sim) {
    await find('.sim-stage-step').click();
    for (const play of [true, false]) {
      await press('Space');
      if (play) await page.waitForFunction(() => Number(document.querySelector('[data-sim-stage]').dataset.step) > 120);
      await frame();
      await record('Space', { playing: await playing(), step: await step() }, await playing() === String(play), 'sim.play');
    }
  }
  const timelineFocused = () => page.evaluate(() => document.activeElement.ariaLabel === 'Timeline' && document.activeElement.localName === 'div');
  const inspector = find('[data-view="inspector"] input');
  if (video) {
    const box = await find('.vt-clip:has-text("Harbour wide")').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await frame();
    await record('select clip', await inspector.inputValue(), await timelineFocused() && await inspector.inputValue() === 'Harbour wide');
    await press(']');
    await frame();
    await record('next clip', await inspector.inputValue(), await timelineFocused() && await inspector.inputValue() === 'Lower third', 'video.next-clip');
  }
  if (sim || video || image) {
    const slider = image ? find('input[aria-label="Size"]') : timeline;
    await slider.focus();
    if (!await focused(slider)) throw Error('Slider did not take focus');
    await press('Home');
    await press('ArrowRight');
    await frame();
    const before = Number(await slider.inputValue());
    await record('slider Home Right', before, await focused(slider) && before === (sim ? 1 : video ? 0.04 : 2));
    await press(sim ? '.' : ']');
    await frame();
    const after = video ? await inspector.inputValue() : Number(await slider.inputValue());
    await record('slider ' + (sim ? '.' : ']'), after, await focused(slider) && (video ? after === 'Aurora drift' : after === before + 1),
      sim ? 'sim.step' : video ? 'video.next-clip' : 'image.brush.bigger');
  }

  const button = find(sim || video ? 'button[aria-label="Step forward"]' : image ? '.il-row[aria-selected=true] .il-eye' :
    id === 'spreadsheet' ? '.sg-tool-bold' : 'button:text-is("As live")');
  const state = async () => {
    if (sim || video) return [await playing(), sim ? await step() : await timeline.inputValue()];
    if (id === 'spreadsheet') return page.locator('.sg-cell[style*="font-weight: 700"]').count();
    return button.evaluate(e => e.getAttribute('aria-pressed') ?? e.getAttribute('aria-checked') ?? e.className);
  };
  await button.focus();
  if (!await focused(button)) throw Error('Button did not take focus');
  const before = await state();
  await press('Space');
  await frame();
  const after = await state();
  const changed = sim || video
    ? after[0] === 'false' && Math.abs(Number(after[1]) - Number(before[1]) - (sim ? 1 : 0.04)) < 1e-6
    : id === 'spreadsheet' ? after === before + 6 : after === String(!image) && before === String(image);
  await record('focused button Space', { before, after }, await focused(button) && changed,
    id === 'spreadsheet' ? 'sheet.bold' : '', 1);

  if (image) {
    // Both versions intercept Enter at the containing Layers list. Capture this separately.
    await press('Enter');
    await frame();
    const renamed = await field.isVisible();
    await record(renamed ? 'visibility Enter (existing limitation)' : 'visibility Enter', await state(),
      renamed ? await focused(field) && await state() === after : await focused(button) && await state() === before,
      '', renamed ? 0 : 1);
  }

  // Move focus after the menu mounts but before its deferred focus runs (moonglass-182).
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.tpl-menu-list')) return;
      observer.disconnect();
      document.querySelectorAll('.tpl-menu-name')[2].focus();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await edit.click();
  await frame();
  await record('move before frame', await menu.isVisible(), await menu.isVisible() && await focused(page.locator('.tpl-menu-name').nth(2)), '', 1);
}

try {
  for (const id of Object.keys(fields)) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(3500);
    page.on('pageerror', error => { console.error(error); process.exitCode = 1; });
    try { await exercise(page, id); }
    catch (error) { console.error(id, error); process.exitCode = 1; }
    finally { await page.close(); }
  }
} finally { await browser.close(); }
