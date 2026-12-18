// The grounds and quieter inks of Mythwright's looks (decision 0141), on the demo with its main group on the page's
// ground (`?ground=page`) in grid iron: the group of pages on the page's own ground and its panels beside it on the
// panel's (gap 217), a table's head on it too; a board's count in the faint ink and a card's edge in the line's colour, a
// table's heads in the faint ink (gap 218); a bot's name in the ink the app says (gap 219); a side panel's line dim at
// rest and in the words' ink pointed at, chosen or strong (gap 220); code on the third grey in light (gap 221). Its shot
// `page-ground`.
//
//   node test/grounds.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('grounds', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full&ground=page`);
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
  const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  // An ink eases into another: waited for as it is named (decision 0050), and read as it stands where it never comes.
  const inked = (selector, value) =>
    page
      .waitForFunction(
        ([selector, value]) => {
          const probe = document.createElement('span');
          probe.style.color = value;
          document.body.append(probe);
          const wanted = getComputedStyle(probe).color;
          probe.remove();
          const one = document.querySelector(selector);
          return one !== null && getComputedStyle(one).color === wanted;
        },
        [selector, value],
        { timeout: 3000 },
      )
      .catch(() => {});

  // What a colour is, said as the page says it, and the ground an element stands on: the first holder not see-through.
  const read = (selectors) =>
    page.evaluate((selectors) => {
      const ink = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const ground = (one) => {
        for (let at = one; at; at = at.parentElement) {
          const bg = getComputedStyle(at).backgroundColor;
          // A mixed colour is said as `color(srgb r g b)`: said here as the others are.
          const mixed = bg.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)$/);
          if (mixed) return `rgb(${mixed.slice(1).map((one) => Math.round(Number(one) * 255)).join(', ')})`;
          if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
        }
        return null;
      };
      const out = { bg: ink('var(--mg-bg)'), panel: ink('var(--mg-panel-solid)'), glass: ink('var(--mg-glass)'), faint: ink('var(--mg-faint)'), dim: ink('var(--mg-dim)'), text: ink('var(--mg-text)'), line: ink('var(--mg-line)'), info: ink('var(--mg-info)'), raised: ink('var(--mg-raised-solid)') };
      for (const [name, selector] of Object.entries(selectors)) {
        const one = document.querySelector(selector);
        out[name] = one ? { ground: ground(one), ink: getComputedStyle(one).color, edge: getComputedStyle(one).borderTopColor } : null;
      }
      return out;
    }, selectors);

  // The groups' grounds, and a side panel's lines (the Workspace).
  let at = await read({ main: '.mg-group[data-group="main"]', side: '.mg-group[data-group="side"]' });
  said(at.main.ground === at.bg && at.side.ground === at.glass && at.bg !== at.glass, `the group of pages on the page's ground (${at.main.ground}), its panels on the panel's (${at.side.ground})`);
  await page.keyboard.press('Alt+Shift+K');
  const ws = '.mg-view:not([hidden]) .mg-outline[data-label="Workspace"]';
  await page.waitForSelector(`${ws} .mg-outline-line`);
  // The view is given the keyboard a frame after it opens: let go of before then, its line would be read as the keyboard's.
  await viewOpened(page, { letGo: true });
  await page.mouse.move(1590, 990);
  await inked(`${ws} .mg-outline-line.is-strong`, 'var(--mg-dim)');
  at = await read({ line: `${ws} .mg-outline-line:not([aria-selected="true"]):not(.is-strong)`, strong: `${ws} .mg-outline-line.is-strong` });
  said(at.line.ink === at.dim && at.strong?.ink === at.dim, `a side panel's line dim at rest (${at.line.ink}), and a project's name with it (${at.strong?.ink})`);
  await page.hover(`${ws} .mg-outline-line:not([aria-selected="true"]):not(.is-strong) >> nth=1`);
  await inked(`${ws} .mg-outline-line:hover`, 'var(--mg-text)');
  const hovered = await page.evaluate((ws) => getComputedStyle(document.querySelector(`${ws} .mg-outline-line:hover`)).color, ws);
  said(hovered === at.text, `pointed at, in the words' ink (${hovered})`);
  // Its ground begins at its branch (moonglass-200): 2 px before the line's own room at its left ends, 7 past the tree's line; a project's name lights too.
  const begins = await page.evaluate((ws) => {
    const style = getComputedStyle(document.querySelector(`${ws} .mg-outline-line:hover`));
    return { from: parseFloat(style.backgroundPositionX), room: parseFloat(style.paddingLeft), drawn: style.backgroundImage.includes('linear-gradient'), ground: /linear-gradient\((.+?\)), /.exec(style.backgroundImage)?.[1], repeat: [...new Set(style.backgroundRepeat.split(', '))].join() };
  }, ws);
  await page.hover(`${ws} .mg-outline-line.is-strong:not([aria-selected="true"])`);
  await inked(`${ws} .mg-outline-line.is-strong:hover`, 'var(--mg-text)');
  const project = await page.evaluate((ws) => getComputedStyle(document.querySelector(`${ws} .mg-outline-line.is-strong:hover`)).color, ws);
  said(begins.drawn && begins.repeat === 'no-repeat' && begins.from === begins.room - 2 && begins.from > 0 && begins.ground === at.raised && project === at.text, `its ground, the second grey (${begins.ground}), begins at its branch, ${begins.from} px in from the panel's edge; a project's name pointed at is in the words' ink (${project})`);
  await page.mouse.move(1590, 990);

  // The board in the group of pages: its count faint, a card's edge the line's.
  await page.keyboard.press('Control+Alt+B');
  const lanes = '.mg-view:not([hidden]) .mg-board[data-columns="open"]';
  await page.waitForSelector(`${lanes} .mg-board-card`);
  await settle();
  at = await read({ count: `${lanes} .mg-board-count`, card: `${lanes} .mg-board-card` });
  said(at.count.ink === at.faint && at.count.ground === at.bg, `a column's count in the faint ink (${at.count.ink}) on the page's ground`);
  said(at.card.edge === at.line, `a card's edge in the line's colour (${at.card.edge})`);
  // The page under the head has the keyboard as it opens, with no line round it; reached by a key, it has one line inside it,
  // whole, in the look's grey and not its accent.
  const pageHeld = () => page.evaluate(() => {
    const one = document.activeElement;
    const style = getComputedStyle(one);
    const probe = Object.assign(document.createElement('span'), { style: 'color:var(--mg-accent)' });
    document.body.append(probe);
    const accent = getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map(Number);
    probe.remove();
    const drawn = (style.outlineColor.startsWith('color(') ? style.outlineColor.match(/[\d.]+/g).slice(0, 3).map((part) => Math.round(Number(part) * 255)) : style.outlineColor.match(/\d+/g).slice(0, 3).map(Number));
    return { on: one.className, line: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineOffset}`, shadow: style.boxShadow, drawn, grey: Math.max(...drawn) - Math.min(...drawn) <= 12, accent };
  });
  const opened = await pageHeld();
  said(opened.on === 'mg-page-body' && opened.line.startsWith('none') && opened.shadow === 'none', `the page has the keyboard as its view opens (${opened.on}) and no line round it (${opened.line})`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  const held = await pageHeld();
  said(held.on === 'mg-page-body' && held.line === 'solid 1px -1px' && held.shadow === 'none' && held.grey, `reached by the keys, the page has the keyboard (${held.on}) and one whole line inside it (${held.line}), in a grey (${held.drawn.join(', ')}) and not the accent (${held.accent.join(', ')})`);
  const b = await page.locator('.mg-group[data-group="main"]').boundingBox();
  await pictures.look(page, 'page-ground', { clip: { x: Math.floor(b.x) - 240, y: Math.floor(b.y), width: 900, height: 420 } });

  // A table's heads in words, faint, on the page's ground.
  await page.keyboard.press('Alt+Shift+I');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-table[data-heads="words"] .mg-table-head');
  await settle();
  at = await read({ head: '.mg-view:not([hidden]) .mg-table[data-heads="words"] .mg-table-head', row: '.mg-view:not([hidden]) .mg-table[data-heads="words"] .mg-row' });
  said(at.head.ink === at.faint && at.head.ground === at.bg && at.row.ground === at.bg, `a table's heads in the faint ink (${at.head.ink}), the head and rows on the page's ground`);

  // A bot's name in the ink the app says.
  await page.keyboard.press('Alt+Shift+M');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-message-name');
  const names = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-info)';
    document.body.append(probe);
    const info = getComputedStyle(probe).color;
    probe.remove();
    const all = [...document.querySelectorAll('.mg-view:not([hidden]) .mg-message-name')];
    const bot = all.find((one) => one.textContent === 'line-bot');
    const other = all.find((one) => one.textContent !== 'line-bot');
    return { info, bot: bot && getComputedStyle(bot).color, other: other && getComputedStyle(other).color, text: getComputedStyle(document.body).color };
  });
  said(names.bot === names.info && names.other !== names.info, `a bot's name in the ink the app says (${names.bot}), another's in the words' (${names.other})`);

  // Code on the third grey, light and dark, where the app has code on a grey ground (`prose-code-grey`).
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-prose-code-grey', '1'));
  await page.keyboard.press('Alt+d');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-prose-code');
  at = await read({ code: '.mg-view:not([hidden]) .mg-prose-code' });
  const dark = at.code.ground === at.raised;
  await palette('Look: light');
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-light'));
  await settle();
  at = await read({ code: '.mg-view:not([hidden]) .mg-prose-code' });
  said(dark && at.code.ground === at.raised && at.raised === 'rgb(233, 233, 233)', `code on the third grey (${at.code.ground} in light)`);
  await palette('Look: follow the system');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('grounds'));
