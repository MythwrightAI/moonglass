// Run against ./serve. The editor keeps the keyboard and the browser's undo.
import assert from 'node:assert/strict';
import { launch, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(address + '/?still&tier=full');
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('lamps'));
  const root = page.locator('[data-view="lamps"]');
  const area = root.locator('textarea');
  await area.waitFor();
  await viewOpened(page, { letGo: true });
  const press = key => page.keyboard.press(key);
  const position = () => area.evaluate(el => el.selectionStart);
  const original = await area.inputValue();
  await area.focus();
  await press('Control+End');
  await page.keyboard.type('li');
  const selected = root.locator('[role=option][aria-selected=true]');
  assert.match(await selected.innerText(), /^light /);
  await press('ArrowDown');
  assert.match(await selected.innerText(), /^linger /);
  assert.ok(await area.evaluate(el => document.activeElement === el && el.getAttribute('aria-activedescendant') === document.querySelector('.mg-code-help [aria-selected=true]').id));
  await page.screenshot({ path: 'test/out/lamp-offers.png' });
  await press('Enter');
  assert.equal(await area.inputValue(), original + 'linger');
  await press('Control+z');
  assert.equal(await area.inputValue(), original + 'li');
  await press('Control+Space');
  await selected.click();
  assert.equal(await area.inputValue(), original + 'light');
  await press('Control+z');
  assert.equal(await area.inputValue(), original + 'li');
  await press('Control+Space');
  await press('Escape');
  assert.equal(await selected.count(), 0);
  await press('Control+Space');
  await press('Tab');
  assert.equal(await area.inputValue(), original + 'light');
  await press('Control+z');

  const jump = root.locator('.mg-code .mg-tok-jump');
  const point = async token => {
    const rect = await token.boundingBox();
    return [rect.x + rect.width / 2, rect.y + rect.height / 2];
  };
  await page.mouse.move(...await point(jump));
  assert.match(await root.locator('[role=tooltip]').innerText(), /Continue/);
  const reference = root.locator('.mg-code .mg-tok-name').filter({ hasText: 'dawn' });
  await page.keyboard.down('Control');
  await page.mouse.click(...await point(reference));
  await page.keyboard.up('Control');
  assert.equal(await position(), 0);
  await press('Alt+ArrowLeft');
  const from = await position();
  assert.ok(from >= original.lastIndexOf('dawn') && from < original.length - 1);
  await press('F1');
  assert.match(await root.locator('[role=tooltip]').innerText(), /label/);
  await press('F12');
  assert.equal(await position(), 0);
  await press('Alt+ArrowLeft');
  assert.equal(await position(), from);

  await press('Control+End');
  await page.keyboard.type(' ');
  await press('Control+Space');
  await press('Enter');
  assert.equal(await area.inputValue(), original + 'li light');
  await press('Control+z');
  assert.equal(await area.inputValue(), original + 'li ');

  for (const light of [false, true]) {
    const ratios = await root.evaluate((root, light) => {
      document.documentElement.toggleAttribute('data-light', light);
      const pixel = document.createElement('canvas').getContext('2d');
      function luminance(css) {
        pixel.fillStyle = css;
        pixel.fillRect(0, 0, 1, 1);
        const [r,g,b] = Array.from(pixel.getImageData(0, 0, 1, 1).data).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
        return .2126 * r + .7152 * g + .0722 * b + .05;
      }
      return ['instruction', 'register', 'jump', 'label', 'name'].map(kind => {
        const ink = selector => getComputedStyle(root.querySelector(selector + ' .mg-tok-' + kind)).color;
        const colour = ink('.mg-code');
        if (colour !== ink('.mg-prose-code')) throw Error(kind);
        return Math.min(...['.mg-code-box', '.mg-prose-code'].map(selector => {
          const ratio = luminance(colour) / luminance(getComputedStyle(root.querySelector(selector)).backgroundColor);
          return Math.max(ratio, 1 / ratio);
        }));
      });
    }, light);
    console.log(light ? 'light' : 'dark', ratios);
    assert.ok(ratios.every(n => n >= 4.5));
  }
  await area.focus();
  await area.evaluate(el => {
    el.value = 'light r1 amber\n'.repeat(10000) + 'jump dawn';
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
  });
  await root.locator('.mg-code-where').filter({ hasText: '10,001' }).waitFor();
  await root.locator('.mg-code .mg-tok-jump').waitFor();
  const count = await root.locator('.mg-code-line').count();
  assert.ok(count > 0 && count < 30, `Visible rows: ${count}`);
  console.log(`${count} rows drawn at the end of 10,001 lines.`);
  assert.deepEqual(errors, []);
  console.log('Lamp suggestions, undo, explanations, definitions and fence colours passed.');
} finally {
  await browser.close();
}
