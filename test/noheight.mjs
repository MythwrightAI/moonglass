// A source larger than the page must still be windowed when its parent has no height.
// node test/noheight.mjs [address]
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const { said, end } = reporter();
const address = await ownPage();
const browser = await launch({ args: ['--js-flags=--max-old-space-size=384'] });
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(address + '/?still&tier=flat');
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const parent = document.body.appendChild(document.createElement('div'));
    parent.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;background:var(--mg-bg)';
    const host = parent.appendChild(document.createElement('div'));
    host.id = 'noheight';
    window.mountPart = (name, count, fit = 'fixed') => {
      preact.render(null, host);
      host.style.cssText = '';
      const rows = Array.from({ length: count }, (_, i) => ({
        id: String(i), title: 'Card ' + i, column: 'A', n: i, text: 'Line ' + i, appId: 'one',
        author: 'a', name: 'Alice', at: 1700000000000 + i * 1000,
      }));
      window.asked = 0;
      window.draws = 0;
      let messages = rows;
      const source = {
        columns: () => ++window.draws > 40 && count === 3 ? [] : [{ id: 'A', name: 'Ready' }, { id: 'B', name: 'Doing' }],
        cards: id => rows.filter(row => row.column === id),
        move: (id, column) => { rows[Number(id)].column = column; window.moved = id; return { ok: true }; },
        appId: 'one', rows, lines: () => rows, messages: () => messages,
        hasOlder: () => window.asked < 3,
        older: () => {
          window.asked++;
          messages = [{ ...rows[0], id: 'old' + window.asked, at: rows[0].at - window.asked }, ...messages];
        },
      };
      const props = { source, label: 'Sample', fit, text: rows.map(row => row.text).join('\n') };
      if (fit === 'face' && count === 3) props.face = card => jsx.jsx('div', { style: { height: '400px' }, children: card.title });
      if (fit === 'unread') Object.assign(props, { lastRead: rows[100].at, opensAt: 'new', newSaid: n => n + ' new' });
      let update;
      source.listen = fn => { update = fn; return () => {}; };
      window.appendLine = () => {
        messages = [...messages, { ...rows.at(-1), id: 'latest', text: 'Latest', at: rows.at(-1).at + 1 }];
        update();
      };
      if (name === 'CodeView') props.look = 'page';
      preact.render(jsx.jsx(kit[name], props), host);
    };
  });
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))));
  const mount = async (name, count, fit) => {
    await page.evaluate(args => window.mountPart(...args), [name, count, fit]);
    await settle();
  };
  const host = page.locator('#noheight');
  for (const count of [200, 2000]) {
    for (const [name, selector] of [
      ['MessageList', '.mg-message'], ['Board', '.mg-board-card'], ['LogView', '.mg-log-line'],
      ['CodeView', '.mg-code-line'], ['SessionList', '[role=option]'],
    ]) {
      await mount(name, count);
      if (name === 'MessageList') said(await page.evaluate(() => !window.asked), 'No requests for older messages with a full box');
      const drawn = await host.locator(selector).count();
      const height = await host.evaluate(el => el.clientHeight);
      said(drawn > 0 && drawn < 100 && height > 0 && height <= 640, name + ' draws ' + drawn + ' of ' + count + ' in ' + height + ' px');
    }
  }
  const resize = async css => {
    await host.evaluate((el, css) => { el.style.cssText = css; }, css);
    await settle();
  };
  const tall = () => host.evaluate(el => el.firstElementChild.offsetHeight);
  await mount('Board', 2);
  said(await tall() < 300, 'A short board only takes the room it needs');
  await mount('Board', 10000, 'face');
  const cards = host.locator('.mg-board-card');
  said(await cards.count() < 60, 'Ten thousand measured faces stay windowed');
  await resize('height:1200px');
  said(await tall() === 1200, 'A real height taller than the window is kept');
  await resize('height:6000px');
  said(await tall() === 640, 'An excessive box is bounded');
  await resize('display:none');
  said(await tall() === 0, 'A hidden tab takes no height');
  await resize('height:380px');
  said(await tall() === 380, 'Shown again with a new height');
  await resize('display:flex;flex-direction:column');
  said(await tall() === 640, 'A flex column without a minimum height rule');
  await host.evaluate(el => {
    el.parentElement.style.display = 'flex';
    el.parentElement.style.flexDirection = 'column';
  });
  await resize('flex:1');
  said(await tall() === 640 && await cards.count() < 60, 'A flex item with an automatic minimum cannot stretch to all its cards');
  await host.locator('.mg-board-cards').first().evaluate(el => { el.scrollTop = 5000; });
  await settle();
  await page.setViewportSize({ width: 1100, height: 760 });
  await settle();
  said(await host.locator('.mg-board-cards').first().evaluate(el => el.scrollTop) === 5000, 'And it stays where it was scrolled to as the window is resized');
  await page.setViewportSize({ width: 1100, height: 800 });
  await settle();
  await host.evaluate(el => { el.parentElement.style.display = ''; });
  await resize('');
  await page.setViewportSize({ width: 1100, height: 600 });
  await settle();
  said(await tall() === 480, 'With the height removed, follows the smaller window');
  const list = host.locator('.mg-board-cards').first();
  await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await settle();
  said(await host.locator('[data-card="9999"]').count() === 1, 'Scroll to the last card');
  await list.evaluate(el => { el.scrollTop = 0; });
  await settle();
  await cards.first().focus();
  await page.keyboard.press('End');
  await settle();
  said(await host.evaluate(el => document.activeElement.dataset.card === '9999' && !el.parentElement.scrollTop),
    'End focuses the last card without moving the page');
  await page.keyboard.press('Home');
  await settle();
  const from = await cards.first().boundingBox();
  const to = await host.locator('.mg-board-cards').last().boundingBox();
  await page.mouse.move(from.x + 8, from.y + 8);
  await page.mouse.down();
  await page.mouse.move(to.x + 30, to.y + 40, { steps: 8 });
  await settle();
  await page.mouse.up();
  await settle();
  said(await host.evaluate(el => window.moved === '0' && !el.parentElement.scrollTop), 'Drag to another column without moving the page');
  said(await host.evaluate(async el => {
    const board = el.firstElementChild;
    const count = board.querySelectorAll('.mg-board-card').length;
    let printed;
    await window.moonglassParts.kit.printElement(board, { print: () => {
      printed = document.querySelectorAll('.mg-printing .mg-board-card').length;
    } });
    return count > 0 && printed === count;
  }), 'Print copies the cards in the current window');
  await mount('MessageList', 200);
  await page.evaluate(() => window.appendLine());
  await settle();
  said(await host.locator('.mg-messages-list').evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop < 2 &&
    el.innerText.includes('Latest')), 'A channel at the foot follows an incoming message');
  await mount('MessageList', 200, 'unread');
  said(await host.locator('.mg-messages-new').evaluate(el => {
    const box = el.parentElement.parentElement.getBoundingClientRect();
    const line = el.getBoundingClientRect();
    return line.top >= box.top && line.bottom <= box.bottom && el.textContent.includes('99');
  }), 'Opening at the first unread message keeps its count in sight');
  // Count renders in the source. On a regression, release the cards after 40
  // so even a synchronous loop can report a failure without hanging this test.
  for (const shape of ['374x0', '0x0', '374x50', 'shrink', 'pixel', 'face']) {
    for (const action of ['idle', 'press', 'Tab']) {
      await mount('Board', 3, shape === 'face' ? 'face' : 'fixed');
      const width = shape === '0x0' ? 0 : 374;
      const height = shape.endsWith('x0') ? 0 : shape === '374x50' ? 50 : shape === 'face' ? 350 : 600;
      await resize(`width:${width}px;height:${height}px`);
      if (shape === 'pixel') await resize(`width:374px;height:${682 - await list.evaluate(el => el.clientHeight)}px`);
      if (action === 'press') {
        // The first card's centre cannot be hit in a zero-height box.
        await cards.first().dispatchEvent('pointerdown', { button: 0 });
        await page.mouse.up();
      } else if (action === 'Tab') {
        await host.evaluate(el => { el.tabIndex = 0; el.focus(); });
        await page.keyboard.press('Tab');
      }
      await settle();
      if (shape === 'shrink') await resize('width:374px;height:50px');
      if (shape === 'pixel') {
        const initial = await tall();
        for (const delta of [1, 0, -1, 0]) await resize(`width:374px;height:${initial + delta}px`);
      }
      const renders = await page.evaluate(() => window.draws);
      await settle();
      const still = await page.evaluate(n => window.draws === n && n < 40, renders);
      const chosen = await host.locator('.mg-board-card.is-picked').count();
      said(still && chosen === (action === 'idle' ? 0 : 1), `${shape}, ${action} settles in ${renders} draws`);
    }
  }
  // The last case left a 400 px face chosen by Tab.
  if (await cards.count()) {
    await list.hover();
    await page.mouse.wheel(0, 190);
    await page.waitForFunction(() => document.querySelector('#noheight .mg-board-cards').scrollTop > 0, null, { timeout: 2000 }).catch(() => {});
    await settle();
    said(await list.evaluate(el => {
      const card = el.querySelector('.is-picked');
      return card && card.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1 && el.scrollTop > 0;
    }), 'A chosen face taller than the column can be read to its foot with the wheel');
  }
  said(!errors.length, 'No page errors ' + errors.join(', '));
} finally {
  await browser.close();
}
process.exit(end('noheight'));
