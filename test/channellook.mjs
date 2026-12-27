// The Channel look in grid iron (moonglass-202), measured as Mythwright's classic client: each message 7 px over and under
// what it holds and 6 px from the next, whoever said them, in the channel and in the thread; faces 30 px; no Today over the
// first; "3 replies" in the words' ink over a line; a table as wide as the message, a dim line over it, under its head and
// under it, no uprights; code in one box and one ink with Copy only as it is pointed at; what may be done with a message
// beside its time, Reply first and only where there are no replies; nothing moving as a message without reactions is pointed
// at; Save filled while it is on; the emoji picker opened at its own button by a press and by Enter, the tools in sight with
// the pointer elsewhere, an emoji put on that message, Esc and the keyboard back; a reaction's tip with the emoji and You.
// The shot `channel-look`.
//
//   node test/channellook.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('channellook', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-channellook';
const channel = `${view} [data-part="channel"]`;
const thread = `${view} [data-part="thread"]`;
const message = (id) => `${view} .mg-message[data-key="${id}"]`;
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Channel look');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(message('plain'));
  await page.mouse.move(2, 2);
  await viewOpened(page);

  const read = () =>
    page.evaluate((view) => {
      const root = document.querySelector(view);
      const ink = (value) => {
        const probe = Object.assign(document.createElement('span'), { style: `color:${value}` });
        root.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const lines = (part) =>
        [...root.querySelectorAll(`[data-part="${part}"] .mg-message`)].map((one) => {
          const box = one.getBoundingClientRect();
          const style = getComputedStyle(one);
          const main = one.querySelector('.mg-message-main').getBoundingClientRect();
          const gap = parseFloat(style.borderBottomWidth);
          const face = one.querySelector('.mg-avatar')?.getBoundingClientRect();
          return { id: one.dataset.key, carried: one.classList.contains('is-carried'), top: box.top, ground: box.bottom - gap, over: main.top - box.top, pad: parseFloat(style.paddingBottom), face: face ? `${face.width}x${face.height}` : null };
        });
      return { channel: lines('channel'), thread: lines('thread'), days: root.querySelectorAll('.mg-messages-day').length, text: ink('var(--mg-text)'), dim: ink('var(--mg-dim)'), line: ink('var(--mg-line)'), raised: ink('var(--mg-raised-solid)') };
    }, view);
  const rest = await read();
  const plainNew = await page.locator(thread).evaluate(el => {
    const marker = el.querySelector(".mg-messages-new");
    const probe = document.createElement("span");
    probe.style.color = "var(--mg-error)";
    el.append(probe);
    const matches = marker?.textContent === "New" && getComputedStyle(marker).color === getComputedStyle(probe).color && marker.nextElementSibling.dataset.key === "about";
    probe.remove();
    return matches;
  });
  said(plainNew, "lastRead alone shows New in the error ink before the thread root");
  const even = (lines) => lines.every((one, at) => near(one.over, 7) && near(one.pad, 7) && (at === 0 || near(one.top - lines[at - 1].ground, 6, 1)));
  said(rest.channel.length === 6 && even(rest.channel) && rest.thread.length === 4 && even(rest.thread) && rest.channel.some((one) => one.carried) && rest.thread.some((one) => one.carried), `each message 7 px over and under what it holds and 6 from the next, one person's or two people's, in the channel (${rest.channel.slice(1).map((one, at) => (one.top - rest.channel[at].ground).toFixed(1)).join(', ')}) and the thread alike`);
  said([...rest.channel, ...rest.thread].every((one) => one.carried || one.face === '30x30') && rest.days === 0, `faces 30 px, and no Today over the first message or the thread (${rest.days})`);

  const parts = await page.evaluate(
    ([replies, table, code]) => {
      const button = document.querySelector(`${replies} .mg-message-replies`);
      const s = getComputedStyle(button);
      const grid = document.querySelector(`${table} table`);
      const cells = (selector) => [...grid.querySelectorAll(selector)].map((one) => getComputedStyle(one));
      const [head, first, second] = [cells('th'), cells('tbody tr:nth-child(1) td'), cells('tbody tr:nth-child(2) td')];
      const rows = [...grid.querySelectorAll('tr')].map((one) => one.getBoundingClientRect().top);
      const box = document.querySelector(`${code} .mg-prose-code`);
      return {
        replies: { words: button.textContent, ink: s.color, under: `${s.borderBottomWidth} ${s.borderBottomStyle}`, wide: button.getBoundingClientRect().width < 80 },
        table: { width: grid.getBoundingClientRect().width, room: document.querySelector(`${table} .mg-message-words`).getBoundingClientRect().width, over: head[0].borderTopColor, underHead: first[0].borderTopColor, between: second[0].borderTopColor, foot: getComputedStyle(grid).borderBottomColor, sides: [...head, ...first, ...second].every((one) => one.borderLeftWidth === '0px' && one.borderRightWidth === '0px'), bare: head.every((one) => one.backgroundColor === 'rgba(0, 0, 0, 0)'), apart: rows.slice(1).map((top, at) => top - rows[at]) },
        code: { ground: getComputedStyle(box).backgroundColor, edge: getComputedStyle(box).borderTopWidth, inks: [...new Set([box.querySelector('code'), ...box.querySelectorAll('[class^="mg-tok-"]')].map((one) => getComputedStyle(one).color))].length, marked: box.querySelectorAll('[class^="mg-tok-"]').length, copy: getComputedStyle(box.querySelector('.mg-prose-copy')).opacity, lang: getComputedStyle(box.querySelector('.mg-prose-code-lang')).display },
      };
    },
    [message('bracket'), message('state'), message('code')],
  );
  said(parts.replies.words === '3 replies' && parts.replies.ink === rest.text && parts.replies.under === '1px solid' && parts.replies.wide, `"${parts.replies.words}" in the words' ink (${parts.replies.ink}) over a line as wide as its words`);
  const t = parts.table;
  said(near(t.width, t.room, 1) && t.over === rest.dim && t.underHead === rest.dim && t.foot === rest.dim && t.between === rest.line && t.sides && t.bare && t.apart.every((one) => near(one, 28.4, 1)), `a table as wide as the message (${t.width.toFixed(0)} of ${t.room.toFixed(0)} px), dim lines over it, under its head and under it, the line's between rows ${t.apart.map((one) => one.toFixed(1)).join(' and ')} px apart, no uprights`);
  const c = parts.code;
  await page.hover(`${message('code')} .mg-prose-code`);
  const copy = await page.evaluate((at) => getComputedStyle(document.querySelector(`${at} .mg-prose-copy`)).opacity, message('code'));
  said(c.ground === rest.raised && c.edge === '0px' && c.inks === 1 && c.marked > 0 && c.lang === 'none' && c.copy === '0' && copy === '1', `code in one box on the second grey with no edge, its ${c.marked} marked words in one ink, Copy seen only as it is pointed at (${c.copy}, then ${copy})`);

  // Pointed at: nothing moves, and what may be done stands beside the time.
  await page.mouse.move(2, 2);
  const places = () => page.evaluate((channel) => [...document.querySelectorAll(`${channel} .mg-messages-line`)].map((one) => { const box = one.getBoundingClientRect(); return `${one.dataset.key} ${box.top.toFixed(2)} ${box.height.toFixed(2)}`; }).join('; '), channel);
  const still = await places();
  await page.hover(`${message('plain')} .mg-message-words`);
  await viewOpened(page);
  const moved = await places();
  const tools = (id) =>
    page.evaluate((at) => {
      const box = document.querySelector(`${at} .mg-message-actions`);
      const b = box.getBoundingClientRect();
      const time = [...document.querySelectorAll(`${at} .mg-message-head .mg-message-quiet`)].at(-1).getBoundingClientRect();
      return { labels: [...box.querySelectorAll('button')].map((one) => one.getAttribute('aria-label')).join(', '), seen: getComputedStyle(box).visibility, after: b.left - time.right, height: b.height };
    }, message(id));
  const plain = await tools('plain');
  const replied = await tools('bracket');
  said(still === moved, 'nothing moves as a message without reactions is pointed at');
  said(plain.seen === 'visible' && near(plain.after, 8, 1) && near(plain.height, 22, 1) && plain.labels === 'Reply in a thread, Add a reaction, Save, Pin', `what may be done with it ${plain.after.toFixed(1)} px after its time, ${plain.height.toFixed(0)} px tall, Reply first (${plain.labels})`);
  said(replied.labels === 'Add a reaction, Save, Pin', `a message with replies has no Reply, its count opens them (${replied.labels})`);

  // Save stays filled while it is on.
  const save = `${message('plain')} button[aria-label="Save"]`;
  await page.click(save);
  await page.waitForFunction((save) => document.querySelector(save).getAttribute('aria-pressed') === 'true', save, { timeout: 3000 }).catch(() => {});
  const filled = await page.evaluate((save) => ({ pressed: document.querySelector(save).getAttribute('aria-pressed'), fill: getComputedStyle(document.querySelector(`${save} .mg-icon path`)).fill }), save);
  said(filled.pressed === 'true' && filled.fill !== 'none', `Save is filled while it is on (${filled.fill})`);

  // The picker at its own button: the tools stay with the pointer elsewhere, the emoji goes on that message.
  const add = `${message('plain')} button[aria-label="Add a reaction"]`;
  const picker = '.mg-message-pop[data-presence="shown"] .mg-emoji-picker';
  await page.click(add);
  await page.waitForSelector(picker, { timeout: 5000 });
  await page.mouse.move(2, 2);
  await viewOpened(page);
  const open = await page.evaluate(
    ([add, at]) => {
      const button = document.querySelector(add).getBoundingClientRect();
      const pop = document.querySelector('.mg-message-pop').getBoundingClientRect();
      return { seen: getComputedStyle(document.querySelector(`${at} .mg-message-actions`)).visibility, expanded: document.querySelector(add).getAttribute('aria-expanded'), across: Math.abs(pop.left - button.left), beside: Math.min(Math.abs(pop.top - button.bottom), Math.abs(button.top - pop.bottom)), inside: pop.top >= 0 && pop.bottom <= innerHeight };
    },
    [add, message('plain')],
  );
  said(open.seen === 'visible' && open.expanded === 'true' && open.across < 8 && open.beside < 8 && open.inside, `the picker opens at its own button (${open.beside.toFixed(0)} px from it), and the message's tools stay in sight with the pointer elsewhere`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-emoji-find'), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('rocket');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${message('plain')} .mg-reaction`, { timeout: 3000 }).catch(() => {});
  const put = await page.evaluate(([at, add]) => ({ chips: [...document.querySelectorAll(`${at} .mg-reaction`)].map((one) => one.textContent).join(' '), face: Boolean(document.querySelector(`${at} .mg-reaction-add`)), back: document.activeElement === document.querySelector(add) }), [message('plain'), add]);
  said(put.chips === '🚀1' && put.face && put.back, `the emoji chosen is put on that message (${put.chips}) with the smiling face beside it, and the keyboard is back on the button`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(picker, { timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-message-pop', { state: 'detached', timeout: 5000 }).catch(() => {});
  said((await page.locator('.mg-message-pop').count()) === 0 && (await page.evaluate((add) => document.activeElement === document.querySelector(add), add)), 'by Enter it opens, and Esc closes it with the keyboard back');

  const tip = await page.getAttribute(`${message('arch')} .mg-reaction >> nth=1`, 'data-tip');
  said(tip === 'You and Ben Okafor reacted 👀', `a reaction's tip shows the emoji itself and says You for the reader ("${tip}")`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.hover(`${message('plain')} .mg-message-words`);
  await viewOpened(page);
  const b = await page.locator(view).boundingBox();
  await pictures.look(page, 'channel-look', { clip: { x: b.x, y: b.y, width: Math.min(b.width, 1100), height: Math.min(b.height, 640) } });
  said((await unreachable(page)).length === 0, 'every command of the demo has a key or the palette');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('channellook'));
