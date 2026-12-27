// ./serve then node test/templateframe.mjs [address]
import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
const page = await browser.newPage({ reducedMotion: 'reduce' });
const resize = async (width, size) => {
  await page.setViewportSize({ width, height: 640 });
  await page.evaluate(async size => {
    document.documentElement.style.setProperty('--mg-size', size);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, size);
};
const menu = page.locator('button[aria-label="Menu"][aria-haspopup="menu"]');
const names = page.locator('.tpl-menu-name:visible');
const press = key => page.keyboard.press(key);
const open = async id => {
  await page.goto(address + '/templates/?keep=0&t=' + id);
  await page.waitForSelector('.tpl-menubar');
};

try {
  await open('image-editor');
  const row = page.locator('.tpl-options');
  const fades = () => row.evaluate(async el => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    return left === el.hasAttribute('data-fade-left') && right === el.hasAttribute('data-fade-right')
      && (left || right) === (getComputedStyle(el).maskImage !== 'none');
  });
  for (const size of [1, 1.1, 1.2, 1.5]) {
    for (const width of [1280, 800, 400]) {
      await resize(width, size);
      const problems = [];
      for (const tool of await page.locator('.tpl-tools .mg-tool').all()) {
        await tool.click();
        const height = await row.evaluate(el => el.getBoundingClientRect().height);
        if (Math.abs(height - 36 * size) > .1 || !await fades()) problems.push(await tool.getAttribute('aria-label'));
      }
      await page.click('.tpl-tools [aria-label="Brush"]');
      await row.evaluate(el => el.scrollLeft = 0);
      const first = await fades();
      await row.locator('button').last().focus();
      await press('Tab');
      const reached = await row.evaluate(el => {
        const box = document.activeElement.getBoundingClientRect();
        return document.activeElement.matches('input[type=color]') && box.right <= el.getBoundingClientRect().right;
      });
      await row.evaluate(el => el.scrollLeft = el.scrollWidth);
      said(!problems.length && first && reached && await fades(), width + ' at ' + size + ' one options line, cut edges and Tab ' + problems);
    }
  }
  for (const opened of [false, true]) {
    await resize(1280, 1);
    await names.first().focus();
    if (opened) {
      await press('ArrowDown');
      await page.waitForSelector('.tpl-menu-item:focus');
    }
    await resize(400, 1);
    said(await menu.evaluate(el => document.activeElement === el), 'folding keeps focus, open ' + opened);
    await menu.focus();
    if (opened) {
      await press('ArrowDown');
      await page.waitForSelector('.tpl-menu-item:focus');
    }
    await resize(1280, 1);
    said(await names.first().evaluate(el => document.activeElement === el), 'unfolding keeps focus, open ' + opened);
  }
  await page.locator('.mg-search').focus();
  for (const width of [400, 1280]) {
    await resize(width, 1);
    said(await page.locator('.mg-search').evaluate(el => document.activeElement === el), 'Search keeps focus at ' + width);
  }
  for (const size of [1, 1.1, 1.2, 1.5]) {
    for (const width of [1280, 800, 400]) {
      await resize(width, size);
      await page.evaluate(() => window.moonglassTemplate.app.run('look.tier'));
      await names.first().click();
      await page.waitForSelector('.tpl-menu-item:focus');
      const problems = await page.evaluate(size => {
        const bad = [];
        const check = (selector, px, height) => {
          const el = document.querySelector(selector);
          if (!el) return bad.push(selector + ' missing');
          if (!el.offsetWidth) return;
          if (Math.abs(parseFloat(getComputedStyle(el).fontSize) - px * size) > .01) bad.push(selector + ' size');
          if (height && size === 1 && innerWidth === 1280 && el.offsetHeight !== height) bad.push(selector + ' height');
        };
        check('.mg-topbar', 13, 48);
        check('.mg-brand-name', 15);
        check('.mg-brand-sub', 12);
        check('.tpl-menu-name', 13, 28);
        check('.tpl-menu-item', 12.5, 28);
        check('.tpl-menu-item kbd', 12);
        check('.tpl-options', 12, 36);
        check('.mg-topbar .mg-pill', 12);
        check('.tpl-said', 13);
        check('.mg-search', 13, 32);
        check('.mg-search kbd', 12);
        if (innerWidth === 1280 && !document.querySelector('.mg-search kbd').offsetWidth) bad.push('missing keys');
        for (const el of document.querySelectorAll('.mg-topbar,.mg-search,.mg-search span,.mg-search kbd,.tpl-menu-name,.tpl-menu-item,.tpl-menu-item kbd,.tpl-options > *,.tpl-said')) {
          if (!el.clientWidth) continue;
          if (el.scrollWidth > el.clientWidth) bad.push(el.className + ' overflow');
          for (const node of el.childNodes) if (node.nodeType === 3) {
            const range = document.createRange();
            range.selectNodeContents(node);
            if (range.getClientRects().length > 1) bad.push(el.className + ' wraps');
          }
        }
        return bad;
      }, size);
      said(!problems.length, width + ' at ' + size + ' fits and scales ' + problems.join(', '));
      await press('Escape');
    }
  }

  for (const id of ['image-editor', 'video-editor', 'spreadsheet', 'content-editor', 'simulation']) {
    await resize(1280, 1);
    await open(id);
    if (id === 'video-editor') {
      for (const size of [1, 1.1, 1.2, 1.5]) {
        await resize(1280, size);
        const chip = await page.locator('.vt-chip').evaluate(el => [parseFloat(getComputedStyle(el).fontSize), el.offsetHeight]);
        said(Math.abs(chip[0] - 12 * size) < .01 && chip[1] === Math.round(24 * size), 'Snapping chip at ' + size);
      }
      await resize(1280, 1);
    }
    const titles = await names.allTextContents();
    const lines = [];
    for (const name of await names.all()) {
      await name.click();
      await page.waitForSelector('.tpl-menu-item:focus');
      lines.push(...await page.locator('.tpl-menu-label').allTextContents());
      await press('Escape');
    }
    for (const size of [1, 1.2, 1.5]) {
      await resize(400, size);
      const one = await menu.isVisible();
      const fit = await page.evaluate(() => {
        const bar = document.querySelector('.mg-topbar');
        const row = document.querySelector('.tpl-names');
        const room = bar.clientWidth - 24 - 12 - document.querySelector('.mg-search').offsetWidth;
        return { fits: row.getBoundingClientRect().width <= room, whole: bar.scrollWidth <= bar.clientWidth };
      });
      said(fit.whole && one !== fit.fits && await names.count() === (one ? 1 : titles.length),
        id + ' at ' + size + (one ? ' has one Menu' : ' has room for every name'));
      if (!one) continue;
      await menu.focus();
      await press('ArrowDown');
      await page.waitForSelector('.tpl-menu-item:focus');
      const groups = await page.locator('.tpl-menu-list [role=group]').evaluateAll(groups => groups.map(g => g.ariaLabel));
      const box = await page.locator('.tpl-menu-list').boundingBox();
      said(groups.join('|') === titles.join('|') && box.x >= 0 && box.x + box.width <= 400 && box.y + box.height <= 640, id + ' groups fit');
      const overflow = await page.locator('.tpl-menu-list, .tpl-menu-item, .tpl-menu-item kbd').evaluateAll(items =>
        items.filter(el => el.scrollWidth > el.clientWidth).map(el => el.textContent));
      said(!overflow.length, 'no horizontal scrolling ' + overflow.join(', '));
      const reached = await page.evaluate(() => {
        const label = () => document.activeElement.querySelector('.tpl-menu-label')?.textContent;
        const go = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        const seen = [];
        for (const item of document.querySelectorAll('.tpl-menu-item')) {
          if (document.activeElement !== item) break;
          seen.push(label());
          go('ArrowDown');
        }
        go('End');
        if (label() !== seen.at(-1)) return [];
        go('Home');
        if (label() !== seen[0]) return [];
        go('ArrowUp');
        return label() === seen.at(-1) ? seen : [];
      });
      said(reached.join('|') === lines.join('|'), id + ' arrows, Home and End reach all ' + lines.length + ' lines');
      await press('Escape');
      said(await menu.evaluate((el, size) => el === document.activeElement && el.ariaExpanded === 'false' && el.dataset.tip === 'Menu' && el.offsetWidth >= 28 * size, size), 'Esc returns to Menu');
      await menu.click();
      await menu.click();
      said(await menu.evaluate(el => el === document.activeElement && el.ariaExpanded === 'false'), 'a second press closes Menu');
    }
  }

  await resize(1280, 1);
  await open('image-editor');
  await names.first().click();
  const { steps: changes, order } = await page.evaluate(async () => {
    const bar = document.querySelector('.mg-topbar');
    const steps = [];
    const priorities = new Set();
    let last = false;
    for (const direction of [-1, 1]) {
      for (let width = direction < 0 ? 1280 : 360; width >= 360 && width <= 1280; width += direction) {
        bar.style.width = width + 'px';
        await new Promise(requestAnimationFrame);
        const one = !!bar.querySelector('[aria-label="Menu"][aria-haspopup]')?.offsetWidth;
        const shown = selector => Number(!!bar.querySelector(selector)?.offsetWidth);
        priorities.add(['.mg-search kbd', '.mg-search span', '.mg-brand', '.mg-pill'].map(shown).join('') + Number(!one));
        if (one !== last) steps.push(width);
        last = one;
      }
    }
    bar.style.width = '';
    return { steps, order: [...priorities] };
  });
  said(order.join() === '11111,01111,00111,00011,00001,00000', 'controls give way in order ' + order);
  said(changes.length === 2 && Math.abs(changes[0] - changes[1]) === 1 && !await page.locator('.tpl-menu-list').count(), 'one change each way closes the menu ' + changes);
  said(await page.locator('.mg-search').evaluate(el => el.ariaLabel === 'Search commands' && el.dataset.tip === el.ariaLabel), 'Search keeps its name and tip');
  await page.locator('.mg-search span').evaluate(el => el.textContent = 'Find a command '.repeat(40));
  await resize(1279, 1);
  said(!await page.locator('.mg-search span').isVisible() && !await page.locator('.mg-search kbd').isVisible(), 'a long search label leaves just the icon');
  await open('image-editor');
  await resize(400, 1);
  await menu.focus();
  await press('Enter');
  await page.waitForSelector('.tpl-menu-list:focus');
  await press('Enter');
  said(await menu.evaluate(el => el === document.activeElement && el.ariaExpanded === 'false'), 'Enter again closes Menu');
  await menu.click();
  await resize(1280, 1);
  said(!await page.locator('.tpl-menu-list').count(), 'unfolding closes Menu');
  const touch = await browser.newPage({ hasTouch: true, viewport: { width: 400, height: 480 } });
  await touch.goto(address + '/templates/?keep=0&t=image-editor');
  await touch.waitForSelector('.tpl-menubar');
  const button = await touch.locator('.tpl-menu-name:visible').first().boundingBox();
  said(button.width >= 44 && button.height >= 44, 'Menu is at least 44 px under a finger');
  await touch.close();
  await page.goto(address + '/templates/?keep=0&t=image-editor&options=' + encodeURIComponent(JSON.stringify({ title: 'Long name '.repeat(50) })));
  await page.waitForSelector('.tpl-menubar');
  said(!await page.locator('.mg-brand').isVisible(), 'a long application name gives way whole');
} finally {
  await browser.close();
}
process.exitCode = end('Template frame');
