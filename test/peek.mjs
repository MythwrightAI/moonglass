// A tab's side peek (decision 0058), on the demo's Dealers (Alt+R): a dealer peeked at beside the list without leaving
// it; an order opened inside the peek as a step of the peek's own trail, ‹ and › (Alt and the arrows) along it; each
// tab its own peek, kept while another tab is shown; Esc shuts it and gives the keyboard back to what opened it; opened
// by the keys, and opened as a tab of its own by Ctrl+Enter. Its shots `peek-open`, `peek-narrow` and `peek-wide` are held to baselines.
//
//   node test/peek.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('peek', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const hash = () => page.evaluate(() => decodeURIComponent(location.hash));
  const peek = () =>
    page.evaluate(() => {
      const one = document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])');
      const view = document.querySelector('.mg-view[data-view="dealers"]');
      return one
        ? {
            title: one.querySelector('.mg-peek-title')?.textContent,
            back: !one.querySelector('[aria-label="Back"]').disabled,
            forward: !one.querySelector('[aria-label="Forward"]').disabled,
            inside: one.contains(document.activeElement),
            beside: Math.round(view.getBoundingClientRect().right) <= Math.round(one.getBoundingClientRect().left) + 1,
          }
        : null;
    });
  const titled = (title) => page.waitForFunction((title) => document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"]) .mg-peek-title')?.textContent === title, title, { timeout: 5000 }).catch(() => {});

  // Alt+R opens the Dealers; Peek shows a dealer at the right, the list still there and the address the list's.
  await page.keyboard.press('Alt+r');
  await page.waitForSelector('.demo-places-peek');
  await page.click('.demo-places-peek[aria-label="Peek at Lyon Motors"]');
  await titled('Lyon Motors');
  await page.waitForFunction(() => document.querySelector('.mg-peek')?.contains(document.activeElement), null, { timeout: 3000 }).catch(() => {});
  const first = await peek();
  said(first?.title === 'Lyon Motors' && first.beside && first.inside && (await hash()) === '#/dealers' && (await page.locator('.mg-view[data-view="dealers"] .demo-places-line').count()) > 0, `Peek shows a dealer beside the list, the keyboard in it, the address still the list's (${first?.title}; ${await hash()})`);

  // An order opened inside the peek is a step of the peek's trail; Alt and the arrows go along it.
  const order = (await page.locator('.mg-peek .demo-places-line').first().locator('span').first().textContent()).trim();
  await page.locator('.mg-peek .demo-places-line').first().click();
  await titled(order);
  const walked = await peek();
  said(walked?.title === order && walked.back && !walked.forward && (await hash()) === '#/dealers', `an order opened in the peek is a step of its own trail (${walked?.title}), the tab where it was`);
  await page.locator('.mg-peek').focus();
  await page.keyboard.press('Alt+ArrowLeft');
  await titled('Lyon Motors');
  const back = await peek();
  await page.keyboard.press('Alt+ArrowRight');
  await titled(order);
  const on = await peek();
  said(back?.title === 'Lyon Motors' && back.forward && on?.title === order && (await hash()) === '#/dealers', `Alt+← and Alt+→ go along the peek's trail, not the tab's (${back?.title}, then ${on?.title})`);
  // Nothing scrolled to show the peek as it slid in, whatever gave it the keyboard: a group is clipped, never scrolled,
  // and the peek takes the keyboard still (0.71.0; a group scrolled 19 px sideways once in five copies before).
  const scrolled = await page.evaluate(() => {
    const moved = [];
    for (let at = document.querySelector('.mg-peek:not([hidden])'); at; at = at.parentElement) if (at.scrollLeft || at.scrollTop) moved.push(`${at.className || at.tagName} ${at.scrollLeft},${at.scrollTop}`);
    return moved;
  });
  said(scrolled.length === 0, `nothing round the peek scrolled to show it (${scrolled.join('; ') || 'none'})`);
  await page.mouse.move(700, 840);
  await pictures.look(page, 'peek-open', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Each tab its own: another tab has none, and the Dealers' is there again as it was.
  await page.keyboard.press('Alt+8');
  await page.waitForFunction(() => document.querySelector('.mg-view[data-view="orders"]:not([hidden])'), null, { timeout: 5000 });
  const elsewhere = await page.evaluate(() => document.querySelectorAll('.mg-peek:not([hidden])').length);
  await page.keyboard.press('Alt+r');
  await titled(order);
  const again = await peek();
  said(elsewhere === 0 && again?.title === order, `another tab shows no peek, and the Dealers' is kept as it was (${again?.title})`);

  await viewOpened(page);
  await page.focus('.mg-peek .demo-places-notes');
  await page.keyboard.press('Escape');
  await viewOpened(page);
  said((await peek())?.title === order, 'Esc in the notes leaves the side peek open');

  // Esc shuts it, the keyboard back on the Peek that opened it.
  await page.locator('.mg-peek').focus();
  await page.keyboard.press('Escape');
  const shut = await page.waitForSelector('.mg-peek', { state: 'detached', timeout: 3000 }).then(() => true, () => false);
  await page.waitForFunction(() => document.activeElement?.matches('.demo-places-peek'), null, { timeout: 3000 }).catch(() => {});
  const keyboard = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  said(shut && keyboard === 'Peek at Lyon Motors' && (await page.evaluate(() => !document.querySelector('.mg-view[data-view="dealers"][data-peeked]'))), `Esc shuts the peek, the list whole again, the keyboard back on what opened it (${keyboard})`);

  // By the keys: Enter on a Peek opens it; Ctrl+Enter opens what it shows as a tab of its own.
  await page.locator('.demo-places-peek[aria-label="Peek at Oslo Motors"]').focus();
  await page.keyboard.press('Enter');
  await titled('Oslo Motors');
  await page.waitForFunction(() => document.querySelector('.mg-peek')?.contains(document.activeElement), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => location.hash === '#/dealers/oslo', null, { timeout: 3000 }).catch(() => {});
  await page.waitForSelector('.mg-peek', { state: 'detached', timeout: 3000 }).catch(() => {});
  const tabbed = await page.evaluate(() => [...document.querySelectorAll('[data-group="main"] .mg-tab')].map((one) => one.textContent.trim()));
  said((await hash()) === '#/dealers/oslo' && tabbed.includes('Oslo Motors') && tabbed.includes('Dealers') && (await page.locator('.mg-peek').count()) === 0, `Enter on a Peek opens it, and Ctrl+Enter opens what it shows as a tab of its own (${tabbed.join(', ')})`);

  // The peek's measures and controls as tokens (gap 49): Mythwright's width, a head 52 px tall, its title 15 px at 650
  // on 29 px, and a close alone at the left; Esc still shuts it, and the usual comes back.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'peek-width': 400, 'peek-head-height': 52, 'peek-title-size': 15, 'peek-title-weight': 650, 'peek-title-line': 29, 'peek-controls': 'close', 'peek-head-block': 2 }));
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+r');
  await page.waitForSelector('.mg-view[data-view="dealers"]:not([hidden]) .demo-places-peek');
  await page.click('.mg-view[data-view="dealers"]:not([hidden]) .demo-places-peek[aria-label="Peek at Lyon Motors"]');
  await titled('Lyon Motors');
  const tuned = await page.evaluate(() => {
    const one = document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])');
    const head = one.querySelector('.mg-peek-head');
    const title = one.querySelector('.mg-peek-title');
    const room = one.parentElement.getBoundingClientRect().width;
    return {
      width: one.getBoundingClientRect().width,
      wanted: Math.min(400, room * 0.45),
      head: head.getBoundingClientRect().height,
      size: getComputedStyle(title).fontSize,
      weight: getComputedStyle(title).fontWeight,
      line: getComputedStyle(title).lineHeight,
      buttons: [...head.querySelectorAll('button')].map((button) => `${button.textContent.trim()}:${button.getAttribute('aria-label')}`),
      first: head.firstElementChild?.getAttribute('aria-label'),
      block: getComputedStyle(head).paddingTop,
    };
  });
  // With a close alone, a way back before the name once the peek has somewhere to go back to (gap 91).
  await page.locator('.mg-peek:not([hidden]) .demo-places-line').first().click();
  await page.waitForSelector('.mg-peek:not([hidden]) .mg-peek-head .mg-peek-back', { timeout: 3000 }).catch(() => {});
  const stepped = await page.evaluate(() => [...document.querySelectorAll('.mg-peek:not([hidden]) .mg-peek-head > *')].map((one) => one.getAttribute('aria-label') ?? `title:${one.textContent}`));
  await page.locator('.mg-peek:not([hidden]) .mg-peek-back').click().catch(() => {});
  await titled('Lyon Motors');
  const backAgain = await page.evaluate(() => ({ title: document.querySelector('.mg-peek:not([hidden]) .mg-peek-title')?.textContent, back: document.querySelector('.mg-peek:not([hidden]) .mg-peek-back') !== null }));
  said(stepped[0] === 'Close the side peek' && stepped[1] === 'Back' && stepped[2]?.startsWith('title:') && backAgain.title === 'Lyon Motors' && !backAgain.back, `a close-only head shows ‹ before the name where there is somewhere to go back to (${stepped.join(', ')}), back to Lyon Motors and gone there (${backAgain.back ? 'still shown' : 'gone'})`);
  await page.waitForFunction(() => document.querySelector('.mg-peek:not([hidden])')?.contains(document.activeElement), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  const shutTuned = await page.evaluate(() => !document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])'));
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'peek-width': 440, 'peek-head-height': 0, 'peek-title-size': 0, 'peek-title-weight': 600, 'peek-title-line': 0, 'peek-controls': 'trail', 'peek-head-block': 6 }));
  said(Math.abs(tuned.width - tuned.wanted) < 1 && Math.abs(tuned.head - 52) < 0.5 && tuned.size === '15px' && tuned.weight === '650' && tuned.line === '29px' && tuned.block === '2px', `the peek's measures as tokens: ${Math.round(tuned.width)} px wide (400 at most 45%), a head ${tuned.head} px tall with ${tuned.block} above what is in it, its title ${tuned.size} at ${tuned.weight} on ${tuned.line}`);
  said(tuned.buttons.join() === '»:Close the side peek' && tuned.first === 'Close the side peek' && shutTuned, `its controls a token: a close alone at the left (${tuned.buttons.join(', ')}), Esc still shutting it`);

  // A width per opening (gap 95): Lyon opened at 300 px, the list narrowed to meet it; a step inside the peek said no
  // width and is the token's (440 at most 45% of the tab); Back comes to Lyon at 300 again; a width past the token's
  // bounds is held to them.
  const wideNow = () =>
    page.evaluate(() => {
      const one = document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])');
      const view = document.querySelector('.mg-view[data-view="dealers"]');
      return one ? { width: Math.round(one.getBoundingClientRect().width), token: Math.round(Math.min(440, one.parentElement.getBoundingClientRect().width * 0.45)), meets: Math.abs(view.getBoundingClientRect().right - one.getBoundingClientRect().left) < 1.5, title: one.querySelector('.mg-peek-title')?.textContent } : null;
    });
  // Waited for until its slide in has come to rest, so where it stands is where it stays.
  const widthIs = (width) =>
    page.waitForFunction((width) => {
      const one = document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])');
      return one && Math.round(one.getBoundingClientRect().width) === width && one.getAnimations({ subtree: true }).every((move) => move.playState !== 'running');
    }, width, { timeout: 3000 }).catch(() => {});
  await page.evaluate(() => window.moonglassDemo.app.peeks.open('dealers', '/dealers/lyon', { width: 300 }));
  await titled('Lyon Motors');
  await widthIs(300);
  const wideOpened = await wideNow();
  const grip = page.locator('.mg-peek:not([hidden]) .mg-peek-grip');
  await page.locator('.mg-peek:not([hidden])').focus();
  await page.keyboard.press('Tab');
  said(await page.evaluate(() => !!document.activeElement.closest('.mg-peek-head')), 'Tab still reaches the header first');
  await page.evaluate(() => {
    const peeks = window.moonglassDemo.app.peeks;
    window.widths = [];
    window.stopWidths = peeks.listen(() => window.widths.push(peeks.resized()));
  });
  const drag = async (by) => {
    const b = await grip.boundingBox();
    await page.mouse.move(b.x + 3, b.y + 90);
    await page.mouse.down();
    await page.mouse.move(b.x + 3 - by, b.y + 90, { steps: 8 });
  };
  const room = await grip.evaluate((edge) => {
    const { x, y, width, height } = edge.closest('.mg-peek').parentElement.getBoundingClientRect();
    return { x, y, width, height };
  });
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'peek-narrow', { clip: room });
  const quiet = () => grip.evaluate((edge) => getComputedStyle(edge, '::after').content === 'none' && getComputedStyle(edge).cursor === 'col-resize');
  await grip.hover();
  said(await quiet(), 'the resize pointer alone marks the edge on hover');
  await drag(200);
  said(await quiet(), 'dragging draws no line on the edge');
  await widthIs(500);
  const preview = await wideNow();
  said(preview.width === 500 && preview.meets && await page.evaluate(() => !window.widths.length), 'the list meets the dragged edge 200 px on before the app hears');
  await page.mouse.up();
  const widths = await page.evaluate(() => { window.stopWidths(); return window.widths; });
  said(widths.join() === '500', `one width on release (${widths})`);
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'peek-wide', { clip: room });

  await page.keyboard.press('Alt+8');
  await page.waitForSelector('.mg-view[data-view="orders"]:not([hidden])');
  await page.evaluate(() => window.moonglassDemo.app.peeks.open('orders', '/dealers/lyon', { width: 300 }));
  await widthIs(500);
  said(await page.locator('[data-peek="orders"]').evaluate((one) => one.offsetWidth === 500), 'the chosen width stands over another tab’s opening');
  await page.evaluate(() => window.moonglassDemo.app.peeks.close('orders'));
  await page.keyboard.press('Alt+r');
  await widthIs(500);
  await drag(-80);
  await widthIs(420);
  const during = await wideNow();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  said(during.width === 420 && (await wideNow())?.width === 500 && await page.evaluate(() => window.moonglassDemo.app.peeks.resized() === 500), 'Esc cancels the drag and keeps the peek open');
  await grip.press('ArrowLeft');
  await page.waitForSelector('.mg-peek-grip[aria-valuenow="516"]', { timeout: 3000 });
  said((await wideNow()).width === 516 && await grip.getAttribute('aria-valuemin') === '200' && await grip.getAttribute('aria-valuemax') === '1200', 'Left widens by 16 px and the edge reports its width and bounds');
  await grip.press('ArrowRight');
  said((await wideNow()).width === 500, 'Right narrows by 16 px');
  await grip.dblclick();
  await widthIs(300);
  said((await wideNow()).width === 300 && await page.evaluate(() => window.moonglassDemo.app.peeks.resized() === null), 'a double press restores the opening width');


  await page.locator('.mg-peek:not([hidden]) .demo-places-line').first().click();
  await widthIs(wideOpened?.token);
  const wideStep = await wideNow();
  await page.evaluate(() => window.moonglassDemo.app.peeks.step('dealers', -1));
  await titled('Lyon Motors');
  await widthIs(300);
  const wideBack = await wideNow();
  await page.evaluate(() => window.moonglassDemo.app.peeks.open('dealers', '/dealers/lyon', { width: 60 }));
  await widthIs(200);
  const held = await wideNow();
  await page.evaluate(() => window.moonglassDemo.app.peeks.close('dealers'));
  await page.waitForFunction(() => !document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  said(wideOpened?.width === 300 && wideOpened.meets && wideStep?.width === wideStep?.token && wideStep.width !== 300 && wideStep.meets && wideStep.title !== 'Lyon Motors' && wideBack?.width === 300 && wideBack.title === 'Lyon Motors' && held?.width === 200, `a peek's width per opening: ${wideOpened?.width} px as Lyon's said with the list meeting it, ${wideStep?.width} (the token's) for a step that said none, ${wideBack?.width} back at Lyon (meeting ${[wideOpened?.meets, wideStep?.meets, wideBack?.meets]}, ${wideStep?.title}), and 60 held to ${held?.width}`);

  // A peek opened by its address alone, with a way up (gap 91): a close-only head offers ‹ at once, going up to the list.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'peek-controls': 'close' }));
  await page.evaluate(() => window.moonglassDemo.app.peeks.open('dealers', '/dealers/lyon', { up: '/dealers' }));
  await titled('Lyon Motors');
  const upOffered = await page.evaluate(() => document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"]) .mg-peek-back') !== null);
  await page.locator('.mg-peek:not([hidden]) .mg-peek-back').click().catch(() => {});
  await page.waitForFunction(() => document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"]) .mg-peek-title')?.textContent !== 'Lyon Motors', null, { timeout: 3000 }).catch(() => {});
  const wentUp = await page.evaluate(() => ({ title: document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"]) .mg-peek-title')?.textContent, back: document.querySelector('.mg-peek:not([hidden]) .mg-peek-back') !== null }));
  await page.evaluate(() => window.moonglassDemo.app.peeks.close('dealers'));
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'peek-controls': 'trail' }));
  await page.waitForFunction(() => !document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  said(upOffered && wentUp.title === 'Dealers' && !wentUp.back, `a peek opened by its address alone with a way up offers ‹ at once (${upOffered}), going up to ${wentUp.title}`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('peek'));
