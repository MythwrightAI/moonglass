// A source larger than the page must still be windowed when its parent has no height.
// node test/noheight.mjs [address]
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const { said, end } = reporter();
const address = await ownPage();
// With scroll bars that take room, as a person's browser has them.
const browser = await launch({ scrollbars: true, args: ['--js-flags=--max-old-space-size=384'] });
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
      // Cards with a picture 4 by 3: as tall as they are wide, so a scroll bar makes them shorter.
      window.without = new Set();
      if (fit === 'picture') Object.assign(props, { fit: 'face', face: card => jsx.jsx('div', { children: window.without.has(card.id)
        ? card.title : [card.title, jsx.jsx('div', { style: { width: '100%', aspectRatio: '4 / 3', background: 'var(--mg-line)' } })] }) });
      // A channel of one message with a picture, or a link card, wider than the list: each drawn counted.
      if (fit === 'image' || fit === 'link') {
        const picture = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"/>');
        const text = fit === 'image' ? '![Plan](plan.png)' : '@[Prices](https://kestrel.example/prices)';
        const one = [0, 1, 2].map(i => ({ ...rows[0], id: 'm' + i, at: rows[0].at + i * 1000, text }));
        Object.assign(props, {
          source: { messages: () => ++window.draws > 40 ? [] : one },
          resolveImage: () => picture,
          links: link => jsx.jsx(kit.LinkCard, { href: link.href, title: 'Kestrel Drives, prices for 2027', site: 'kestrel.example', picture }),
        });
        delete props.fit;
      }
      window.takePicture =id => { window.without.add(id); update(); };
      window.dropCard = id => { rows.splice(rows.findIndex(row => row.id === id), 1); update(); };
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
  for (const shape of ['374x0', '0x0', '374x50', '0x600', '0x50', 'shrink', 'pixel', 'face']) {
    for (const action of ['idle', 'press', 'Tab']) {
      await mount('Board', 3, shape === 'face' ? 'face' : 'fixed');
      const width = shape.startsWith('0x') ? 0 : 374;
      const height = shape.endsWith('x0') ? 0 : shape.endsWith('x50') ? 50 : shape === 'face' ? 350 : 600;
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
  // A column whose cards are too tall without its scroll bar and fit with it (moonglass-381).
  const frames = n => page.evaluate(async n => { while (n--) await new Promise(requestAnimationFrame); }, n);
  // A column that went round past 40 draws has been let go of by the source, and has no bar to read.
  const column = async () => !await list.count() ? { bar: NaN, over: NaN } : list.evaluate(el => ({ bar: el.offsetWidth - el.clientWidth, over: el.scrollHeight - el.clientHeight,
    stack: el.querySelector('.mg-board-space').offsetHeight, room: el.clientHeight,
    padding: parseFloat(getComputedStyle(el).paddingTop) + parseFloat(getComputedStyle(el).paddingBottom) }));
  // The two heights, read off the page, and the box's height that leaves the list's room between them.
  const between = async () => {
    await mount('Board', 3, 'picture');
    await resize('width:374px;height:1000px');
    await frames(10);
    const wide = await column();
    // A sheet of the check's own, which the board's own say over its bar does not undo.
    const barred = await page.addStyleTag({ content: '#noheight .mg-board-cards { overflow-y: scroll !important }' });
    await frames(10);
    const narrow = await column();
    await barred.evaluate(el => el.remove());
    // Put up again, with nothing kept from the look at it with a bar.
    await mount('Board', 3, 'picture');
    await resize('width:374px;height:1000px');
    await frames(10);
    const [tall, short] = [wide.stack + wide.padding, narrow.stack + narrow.padding];
    return { tall, short, height: await host.evaluate(el => el.clientHeight) - wide.room + Math.floor((tall + short) / 2) };
  };
  const draws = () => page.evaluate(() => window.draws);
  const drawsOver = async n => {
    const from = await draws();
    await frames(n);
    return await draws() - from;
  };
  const { tall: without, short: withBar, height } = await between();
  said(without > withBar, `Three cards with pictures are ${without} px tall without the bar and ${withBar} px with it`);
  for (const action of ['idle', 'press', 'Tab']) {
    await between();
    const from = await draws();
    await resize(`width:374px;height:${height}px`);
    if (action === 'press') {
      await cards.first().dispatchEvent('pointerdown', { button: 0 });
      await page.mouse.up();
    } else if (action === 'Tab') {
      await host.evaluate(el => { el.tabIndex = 0; el.focus(); });
      await page.keyboard.press('Tab');
    }
    await frames(60);
    const drawn = await draws() - from;
    const after = await drawsOver(30);
    const now = await column();
    said(!after && drawn < 12 && now.bar > 0,
      `pictures, ${action}: ${drawn} draws in the first 60 frames, ${after} in the next 30, a bar of ${now.bar} px`);
  }
  // Every height from where neither fits to where both do, one after another.
  const restless = [];
  await between();
  for (let h = height - 20; h <= height + 20; h++) {
    // A column that went round was let go of after 40 draws: put up again.
    await page.evaluate(() => { window.draws = 0; });
    if (!await list.count()) await between();
    await resize(`width:374px;height:${h}px`);
    await frames(12);
    if (await drawsOver(8)) restless.push(h);
  }
  said(!restless.length, `pictures, 41 heights one after another: ${restless.length} never rest ${restless.slice(0, 5)}`);
  await resize('width:374px;height:1000px');
  await frames(20);
  said((await column()).bar === 0, 'Given room again, the column lets its bar go');
  for (const [what, change] of [['loses its picture', 'takePicture'], ['leaves', 'dropCard']]) {
    await between();
    await resize(`width:374px;height:${height}px`);
    await frames(30);
    await page.evaluate(change => window[change]('1'), change);
    await frames(30);
    const now = await column();
    said(!(await drawsOver(20)) && now.bar === 0 && now.over <= 0, `A card ${what}: the column has room and lets its bar go (${now.bar} px)`);
  }
  // A channel's lines are measured too: the same is tried with a picture and with a link card.
  const messages = host.locator('.mg-messages-list');
  const tallLines = () => messages.evaluate(el => [...el.querySelectorAll('.mg-messages-line')].reduce((sum, line) => sum + line.offsetHeight, 0));
  for (const kind of ['image', 'link']) {
    for (const width of [374, 600]) {
      await mount('MessageList', 1, kind);
      await resize(`width:${width}px;height:1000px`);
      await frames(20);
      const wide = await tallLines();
      await messages.evaluate(el => { el.style.overflowY = 'scroll'; });
      await frames(20);
      const narrow = await tallLines();
      await messages.evaluate(el => { el.style.overflowY = ''; });
      const around = await host.evaluate(el => el.clientHeight) - await messages.evaluate(el => el.clientHeight);
      const restless = [];
      for (let room = narrow - 3; room <= wide + 3; room++) {
        // Each room is come to from one where there is no bar.
        await resize(`width:${width}px;height:1000px`);
        await frames(6);
        await page.evaluate(() => { window.draws = 0; });
        await resize(`width:${width}px;height:${around + room}px`);
        await frames(12);
        if (await drawsOver(8)) restless.push(room);
        if (await page.evaluate(() => window.draws > 40)) await mount('MessageList', 1, kind);
      }
      said(!restless.length, `A channel with a ${kind === 'link' ? 'link card' : 'picture'}, ${width} px wide: ${wide} px tall without the bar, ${narrow} with it; ${restless.length} rooms never rest ${restless.slice(0, 5)}`);
    }
  }
  said(!errors.length, 'No page errors ' + errors.join(', '));
} finally {
  await browser.close();
}
process.exit(end('noheight'));
