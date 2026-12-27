// The composer's bar as Mythwright's (gap 100), on the demo's Channel (Alt+Shift+M): one line over the words measured
// against Mythwright's channel composer (attaching 30, the emoji 28, the tools 26 with the kind of line 36, rules of
// 16, Widen 28 by 30, Send 32 by 30, 6 px apart (8 either side of the rule before Widen), the words 8 px under it, 48 tall, the box as wide as its bar in the
// middle of a 720 px composer); underline by its key; the kind of line from its menu by a press and by the keys; the
// emoji from the button's picker and by `:` and a name, a whole `:name:` made its emoji; narrowed, the tools dropping
// under "…" in Mythwright's order, "…" offering them in the bar's order by the keys; Widen, where Enter makes a line and
// Ctrl+Enter sends; a second send beside Send where two are named, said short on a narrow bar, sending with its flag.
// Its shot `composer-bar` is held to a baseline.
//
//   node test/composerbar.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { checkFit } from './composerfit.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('composerbar', said);
const browser = await launch();
/** Mythwright's order of dropping (`toolsfold.ts`), the block of code first. */
const DROPS = ['codeblock', 'code', 'quote', 'numbers', 'lines', 'strike', 'underline', 'widen', 'italic', 'emoji', 'discuss'];

// The Channel opens above the foot to show unread messages. Exercise the composer
// where it follows new messages and changes height under the last one.
async function openAtFoot(page) {
  await page.keyboard.press('Alt+Shift+M');
  await viewOpened(page);
  const list = '.demo-channel > .mg-messages > .mg-messages-list';
  await page.locator(list).evaluate((box) => { box.scrollTop = box.scrollHeight; });
  await page.waitForSelector(`${list} [data-key="m1199"]`);
  await page.waitForFunction((list) => {
    const box = document.querySelector(list);
    return Math.abs(box.scrollHeight - box.clientHeight - box.scrollTop) <= 1;
  }, list);
}

try {
  for (const ratio of [1, 1.25]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1600 }, deviceScaleFactor: ratio });
    await page.goto(address + '/?still&tier=flat');
    await waitForBadge(page, '.line-badge');
    await page.evaluate(() => document.activeElement?.blur());
    await openAtFoot(page);
    await checkFit(page, '.demo-channel-composer .mg-composer-field', said, 'bar ' + ratio);
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await openAtFoot(page);
  const box = '.mg-view:not([hidden]) .demo-channel-composer';
  const bar = `${box} .mg-composer-bar`;
  const field = `${box} .mg-composer-field`;
  await page.waitForSelector(bar);
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const value = () => page.evaluate((field) => document.querySelector(field).value, field);
  const clear = async () => {
    await page.locator(field).fill('');
    await page.locator(field).focus();
  };
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const onBar = () => page.evaluate((bar) => [...document.querySelectorAll(`${bar} [data-tool]`)].map((one) => one.dataset.tool), bar);

  // Laid out as Mythwright's.
  const laid = await page.evaluate(({ box, bar }) => {
    const size = (selector) => {
      const one = document.querySelector(selector).getBoundingClientRect();
      return [Math.round(one.width * 2) / 2, Math.round(one.height * 2) / 2];
    };
    const composer = document.querySelector(`${box} .mg-composer`).getBoundingClientRect();
    const inner = document.querySelector(`${box} .mg-composer-box`).getBoundingClientRect();
    const row = document.querySelector(bar).getBoundingClientRect();
    const words = document.querySelector(`${box} .mg-composer-field`).getBoundingClientRect();
    const room = document.querySelector(box).getBoundingClientRect();
    const parts = [...document.querySelectorAll(`${bar} > *`)];
    const gaps = parts.slice(1).map((one, at) => Math.round((one.getBoundingClientRect().left - parts[at].getBoundingClientRect().right) * 2) / 2);
    return {
      composer: Math.round(composer.width * 2) / 2,
      centred: Math.abs(composer.left - room.left - (room.right - composer.right)) < 1 && Math.abs(inner.left - composer.left - (composer.right - inner.right)) < 1,
      boxed: Math.round(inner.width - row.width),
      bar: Math.round(row.height * 2) / 2,
      under: Math.round((words.top - row.bottom) * 2) / 2,
      words: Math.round(words.height * 2) / 2,
      gaps,
      attach: size(`${bar} .mg-composer-attach`),
      emoji: size(`${bar} [data-tool="emoji"]`),
      bold: size(`${bar} [data-tool="bold"]`),
      lines: size(`${bar} [data-tool="lines"]`),
      widen: size(`${bar} [data-tool="widen"]`),
      send: size(`${bar} .mg-composer-send`),
      rules: [...document.querySelectorAll(`${bar} .mg-composer-rule`)].map((one) => one.getBoundingClientRect().height),
      row: Math.round(row.width * 2) / 2,
    };
  }, { box, bar });
  const tools = await onBar();
  said(
    laid.composer === 720 && laid.centred && laid.boxed === 20 && laid.bar === 30 && laid.under === 8 && laid.words === 48 && laid.row === 483 && laid.gaps.join() === '6,6,8,8,6',
    `laid out as Mythwright's: a 720 px composer in the middle, its box 10 px round a 483 px bar of 30, 6 px apart (8 either side of the rule before Widen), the words 8 px under it and 48 tall (${JSON.stringify({ ...laid, attach: undefined, emoji: undefined, bold: undefined, lines: undefined, widen: undefined, send: undefined, rules: undefined })})`,
  );
  said(
    String(laid.attach) === '30,30' && String(laid.emoji) === '28,28' && String(laid.bold) === '26,26' && String(laid.lines) === '36,26' && String(laid.widen) === '28,30' && String(laid.send) === '32,30' && laid.rules.length === 3 && laid.rules.every((one) => one === 16),
    `its parts as Mythwright's: attaching ${laid.attach}, the emoji ${laid.emoji}, a tool ${laid.bold}, the kind of line ${laid.lines}, Widen ${laid.widen}, Send ${laid.send}, three rules of 16`,
  );
  said(tools.join(' ') === 'emoji bold italic underline strike lines link numbers bullets quote code codeblock widen', `in Mythwright's order: ${tools.join(', ')}`);
  await pictures.look(page, 'composer-bar', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Underline by its key; the kind of line by a press and by the keys.
  await clear();
  await page.keyboard.type('hello');
  await page.keyboard.press(`${mod}+a`);
  await page.keyboard.press(`${mod}+u`);
  const underlined = await value();
  await page.locator(`${bar} [data-tool="lines"]`).click();
  const menu = '.mg-composer-bar-menu[aria-label="Kind of line"]';
  await page.waitForSelector(`${menu} [data-kind="h2"]`);
  const offeredKinds = await page.evaluate((menu) => [...document.querySelectorAll(`${menu} [role="menuitem"]`)].map((one) => one.textContent), menu);
  await page.locator(`${menu} [data-kind="h2"]`).click();
  const headed = await value();
  await page.waitForSelector(menu, { state: 'detached' });
  await page.locator(`${bar} [data-tool="lines"]`).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((menu) => document.activeElement?.closest(menu), menu);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await frame();
  const byKeys = await value();
  said(underlined === '++hello++' && offeredKinds.join(',') === 'Text,Heading 1,Heading 2,Heading 3' && headed === '## ++hello++' && byKeys === '### ++hello++', `underline by its key (${underlined}); the kind of line offers ${offeredKinds.join(', ')}, a heading by a press (${headed}) and by the keys (${byKeys})`);

  // The emoji: from the button's picker, by `:` and a name, and a whole `:name:`.
  await clear();
  await page.keyboard.type('seen ');
  await page.locator(`${bar} [data-tool="emoji"]`).click();
  await page.waitForSelector('.mg-emoji-pop .mg-emoji-find');
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-emoji-find'));
  await page.keyboard.type('eyes');
  await page.keyboard.press('Enter');
  await page.waitForFunction((field) => document.activeElement === document.querySelector(field), field);
  const picked = await value();
  await page.keyboard.type(' :thu');
  const offers = `${box} .mg-composer-emoji-offers`;
  await page.waitForSelector(`${offers} [role="option"]`);
  const offeredEmoji = await page.evaluate((offers) => [...document.querySelectorAll(`${offers} .mg-composer-offer-label`)].map((one) => one.textContent), offers);
  await page.keyboard.press('Enter');
  await page.waitForSelector(offers, { state: 'detached' });
  const coloned = await value();
  await page.keyboard.type(':eyes:');
  const whole = await value();
  said(picked === 'seen 👀' && offeredEmoji[0] === ':thumbs_up:' && coloned === 'seen 👀 👍 ' && whole === 'seen 👀 👍 👀', `an emoji from the picker at the caret (${picked}); \`:thu\` offers ${offeredEmoji.slice(0, 2).join(' ')}…, Enter takes it (${coloned}); \`:eyes:\` made its emoji at once (${whole})`);

  // Narrowed, the tools drop in Mythwright's order; "…" offers them in the bar's order, by the keys.
  await clear();
  const seen = [];
  for (let width = 700; width >= 160; width -= 20) {
    await page.evaluate((width) => document.documentElement.style.setProperty('--mg-composer-width', `${width}px`), width);
    await frame();
    const left = await onBar();
    const all = ['emoji', 'bold', 'italic', 'underline', 'strike', 'lines', 'link', 'numbers', 'bullets', 'quote', 'code', 'codeblock', 'widen'];
    seen.push({ width, off: all.filter((one) => !left.includes(one)) });
  }
  // What is off at each width is the first of Mythwright's order, as many as are off.
  // A step before any goes, its tools draw closer: there is a width where they are closer and all are there.
  const inOrder = seen.every(({ off }) => DROPS.slice(0, off.length).every((one) => off.includes(one))) && seen.every(({ off }, at) => at === 0 || off.length >= seen[at - 1].off.length) && seen.at(-1).off.length === 10;
  const kept = await onBar();
  said(inOrder && kept.includes('bold') && kept.includes('link') && kept.includes('bullets'), `narrowed, the tools go under "…" in Mythwright's order, Bold, the link and the list kept (${seen.filter((one, at) => at === 0 || one.off.length !== seen[at - 1].off.length).map((one) => `${one.width}: ${one.off.length}`).join(', ')})`);
  const four = seen.find((one) => one.off.length >= 5);
  await page.evaluate((width) => document.documentElement.style.setProperty('--mg-composer-width', `${width}px`), four.width);
  await frame();
  await page.locator(`${bar} .mg-composer-more`).focus();
  await page.keyboard.press('Enter');
  const more = '.mg-composer-bar-menu[aria-label="More tools"]';
  await page.waitForFunction((more) => document.activeElement?.closest(more), more);
  const offeredMore = await page.evaluate((more) => [...document.querySelectorAll(`${more} [role="menuitem"]`)].map((one) => one.dataset.tool), more);
  const expected = ['text', 'h1', 'h2', 'h3', 'numbers', 'quote', 'code', 'codeblock', 'strike', 'underline', 'widen', 'italic', 'emoji'];
  const order = ['emoji', 'italic', 'underline', 'strike', 'text', 'h1', 'h2', 'h3', 'numbers', 'quote', 'code', 'codeblock', 'widen'].filter((one) => offeredMore.includes(one));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  const back = await page.evaluate((bar) => document.activeElement === document.querySelector(`${bar} .mg-composer-more`), bar);
  said(offeredMore.length >= 7 && offeredMore.every((one) => expected.includes(one)) && offeredMore.join() === order.join() && back, `"…" offers what is off the bar in the bar's order, each kind of line its own line (${offeredMore.join(', ')}); Esc gives "…" the keyboard back`);
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-composer-width'));
  await frame();

  // In a thread's width: every tool in sight, closer together, none over another, and no "…" (moonglass-203).
  const thread = await page.evaluate(async () => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = Object.assign(document.createElement('div'), { id: 'check-thread' });
    box.style.cssText = 'position:fixed;left:320px;top:120px;width:387px;height:150px;z-index:9998;background:var(--mg-bg)';
    document.body.append(box);
    preact.render(jsx.jsx(kit.Composer, { layout: 'bar', tools: true, emoji: true, label: 'Reply', placeholder: 'Reply in the thread', onSend: () => {} }), box);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const read = () => {
      const tools = [...box.querySelectorAll('.mg-composer-bar [data-tool]')];
      const parts = [box.querySelector('.mg-composer-attach'), ...tools, box.querySelector('.mg-composer-send')].map((one) => one.getBoundingClientRect());
      return { tools: tools.map((one) => one.dataset.tool).join(' '), names: tools.map((one) => one.getAttribute('aria-label')).join(', '), attach: box.querySelector('.mg-composer-attach').getAttribute('aria-label'), more: box.querySelectorAll('.mg-composer-more').length, over: parts.slice(1).filter((one, at) => one.left < parts[at].right - 0.5).length, inside: parts[0].left >= box.getBoundingClientRect().left && parts.at(-1).right <= box.getBoundingClientRect().right, least: Math.min(...parts.map((one) => one.width)) };
    };
    const wide = read();
    const hint = getComputedStyle(box.querySelector('.mg-composer-field'), '::placeholder').color;
    const probe = Object.assign(document.createElement('span'), { style: 'color:var(--mg-faint)' });
    box.append(probe);
    const faint = getComputedStyle(probe).color;
    probe.remove();
    return { ...wide, hint, faint };
  });
  said(thread.tools === 'emoji bold italic underline strike lines link numbers bullets quote code codeblock' && thread.more === 0 && thread.over === 0 && thread.inside, `in a thread 387 px wide every tool is on the bar (${thread.tools}), none over another, the narrowest ${thread.least} px`);
  said(thread.names === 'Emoji, Bold, Italic, Underline, Strikethrough, Kind of line, Link, Numbered list, Bulleted list, Quotation, Code, Block of code' && thread.attach === 'Attach a file', `called as the classic client calls them (${thread.attach}, ${thread.names})`);
  said(thread.hint === thread.faint, `its hint in the faint ink (${thread.hint})`);
  await pictures.look(page, 'composer-thread', { clip: await page.locator('#check-thread').boundingBox() });
  const narrower = await page.evaluate(async () => {
    const box = document.querySelector('#check-thread');
    box.style.width = '350px';
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
    const left = [...box.querySelectorAll('.mg-composer-bar [data-tool]')].map((one) => one.dataset.tool);
    const more = box.querySelectorAll('.mg-composer-more').length;
    window.moonglassParts.preact.render(null, box);
    box.remove();
    return { more, gone: ['codeblock', 'code', 'quote'].filter((one) => !left.includes(one)), bold: left.includes('bold') };
  });
  said(narrower.more === 1 && narrower.gone[0] === 'codeblock' && narrower.bold, `narrower still, the least used go under "…" (${narrower.gone.join(', ')})`);

  // Widen: the words given room, Enter a new line, Ctrl+Enter sends and puts it back.
  const tall = await page.evaluate((field) => document.querySelector(field).getBoundingClientRect().height, field);
  await page.locator(`${bar} [data-tool="widen"]`).click();
  await page.waitForSelector(`${box} .mg-composer[data-wide]`);
  await page.locator(field).focus();
  await page.keyboard.type('first');
  await page.keyboard.press('Enter');
  await page.keyboard.type('second');
  const widened = await page.evaluate(({ field, bar }) => ({ height: document.querySelector(field).getBoundingClientRect().height, pressed: document.querySelector(`${bar} [data-tool="widen"]`).getAttribute('aria-pressed'), value: document.querySelector(field).value }), { field, bar });
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForSelector(`${box} .mg-composer:not([data-wide])`);
  const sentWide = await page.waitForFunction(() => [...document.querySelectorAll('.mg-view:not([hidden]) .mg-message')].some((one) => one.textContent.includes('first') && one.textContent.includes('second')), null, { timeout: 3000 }).then(() => true, () => false);
  said(widened.height > tall * 3 && widened.pressed === 'true' && widened.value === 'first\nsecond' && sentWide && (await value()) === '', `Widen gives the words room (${Math.round(tall)} → ${Math.round(widened.height)} px), Enter a new line there, Ctrl+Enter sends and the composer is put back`);

  // A second send beside Send where two are named: said short on a narrow bar, sending with its flag.
  await clear();
  await page.keyboard.type('@ana and @ben, the weld cell');
  await page.waitForSelector(`${bar} .mg-composer-second`);
  const second = await page.evaluate((bar) => {
    const one = document.querySelector(`${bar} .mg-composer-second`);
    const send = document.querySelector(`${bar} .mg-composer-send`).getBoundingClientRect();
    const box = one.getBoundingClientRect();
    return { words: one.textContent, beside: Math.round(send.left - box.right) === 6, height: box.height };
  }, bar);
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-composer-width', '300px'));
  await frame();
  const short = await page.textContent(`${bar} .mg-composer-second`);
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-composer-width'));
  await frame();
  await page.locator(`${bar} .mg-composer-second`).click();
  const toast = await page.waitForSelector('.mg-toast-text:text("Asked them to discuss")', { timeout: 3000 }).then(() => true, () => false);
  const gone = await page.waitForSelector(`${bar} .mg-composer-second`, { state: 'detached', timeout: 3000 }).then(() => true, () => false);
  said(second.words === 'Ask them to discuss' && second.beside && second.height === 28 && short === 'Discuss' && toast && gone, `a second send beside Send where two are named ("${second.words}", 28 tall, 6 px from Send), "${short}" on a narrow bar; pressed, it sends with its flag and goes with the words`);

  // Send while nothing is written: in the accent, dimmed, as Mythwright's (gap 108); in the dim ink by the app's token.
  const idle = () => page.evaluate((bar) => {
    const send = document.querySelector(`${bar} .mg-composer-send`);
    const ink = (name) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${name})`;
      send.append(probe);
      const said = getComputedStyle(probe).color;
      probe.remove();
      return said;
    };
    // Each colour as the browser paints it, whatever space it is said in.
    const painted = (color) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const pen = canvas.getContext('2d');
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      return [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(',');
    };
    const style = getComputedStyle(send);
    return { disabled: send.getAttribute('aria-disabled') === 'true' && !send.disabled, color: painted(style.color), opacity: getComputedStyle(send.querySelector('svg')).opacity, accent: painted(ink('--mg-accent')), dim: painted(ink('--mg-dim')) };
  }, bar);
  const lit = await idle();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'send-idle': 'dim' }));
  // Its colour eases over the kit's fast change; read once it has come to rest.
  let dimmed = await idle();
  for (let tries = 0; tries < 30 && dimmed.color !== dimmed.dim; tries++) {
    await frame();
    dimmed = await idle();
  }
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'least-words': 0 }, { whole: true }));
  said(lit.disabled && lit.color === lit.accent && lit.opacity === '0.4' && dimmed.color === dimmed.dim, `Send with nothing written in the accent at 0.4 as Mythwright's (${lit.color}), in the dim ink by \`send-idle\` (${dimmed.color})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('composerbar'));
