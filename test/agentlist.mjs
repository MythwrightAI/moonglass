// A list of agents in a panel in grid iron (moonglass-248), as wide as the classic client draws it and beside a panel of 400 px:
// the columns closer with every one and the ⋯ in sight and nothing to scroll, words too long ending in three dots; a column pulled
// wider kept as it was made; in less room than they need at their narrowest scrolled, the ⋯ still at the edge over what passes under
// it; wide again as before; how each stands a dot 7 px in its tone 8 px before quiet words; a row 53.4 px with a line of words under
// it. The shots `agents-wide`, `agents-open`, `agents-beside` and `agents-beside-light`.
//
//   node test/agentlist.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('agentlist', said);
const browser = await launch();
const box = '#check-agents';
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, kit } = window.moonglassParts;
    const { jsx: h, jsxs } = jsx;
    const app = window.moonglassDemo.app;
    app.menus.add({ id: 'check.agent', title: 'Agent', items: () => [{ id: 'stop', label: 'Stop it', run: () => {} }] });
    const rows = [['shop-architect-1', 'an architect · team row architect ×1', 'idle · 31m ago', 'warn'], ['shop-worker-1', 'a worker · team row worker ×1', 'working on a card with a long name', 'good']].map(([agent, team, now, tone]) => ({ agent, team, on: 'Built-in assistant', now, tone, may: 'the usual' }));
    const source = { fields: [{ id: 'agent', name: 'Agent', width: 247, compact: 160 }, { id: 'on', name: 'Runs on', width: 200, compact: 129 }, { id: 'now', name: 'Now', width: 271, compact: 175 }, { id: 'may', name: 'Permissions', width: 180 }], count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here' };
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-agents' }));
    box.style.cssText = 'position:fixed;left:40px;top:40px;width:1064px;z-index:60;background:var(--mg-bg)';
    preact.render(h(kit.Panel, { title: 'Agents', children: h('div', { style: 'position:relative;height:160px', children: h(kit.TableView, {
      source, label: 'Agents', look: 'list', app, rowKey: (row) => row.agent, rowMenu: 'check.agent', underLead: 30,
      under: (at) => h('span', { style: 'color:var(--mg-dim);font-size:12px;line-height:17.4px', children: rows[at].team }),
      cell: (field, value, row) => (field.id === 'now' ? h(kit.Badge, { look: 'stands', tone: row.tone, children: value }) : undefined),
    }) }) }), box);
  });
  await page.waitForSelector(`${box} .mg-row-under`);
  const wide = (px) => page.evaluate(([box, px]) => { document.querySelector(box).style.width = `${px}px`; return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))); }, [box, px]);
  const seen = () => page.evaluate((box) => {
    const table = document.querySelector(`${box} .mg-table`);
    const b = table.getBoundingClientRect();
    const row = [...table.querySelectorAll('.mg-row')].find((one) => one.textContent.includes('shop-worker-1'));
    const cells = [...row.querySelectorAll('.mg-cell:not(.mg-cell-fill, .mg-cell-menu)')].map((one) => one.getBoundingClientRect());
    const more = row.querySelector('.mg-cell-menu button').getBoundingClientRect();
    const words = [...row.querySelectorAll('.mg-cell-words, .mg-badge-words')];
    const at = document.elementFromPoint(more.x + more.width / 2, more.y + more.height / 2);
    return { widths: cells.map((one) => Math.round(one.width)), right: cells.at(-1).right, edge: b.right, more: more.right, over: table.scrollWidth - table.clientWidth, pressed: Boolean(at?.closest('.mg-cell-menu')), tall: row.getBoundingClientRect().height, cut: words.filter((one) => one.scrollWidth > one.clientWidth).map((one) => getComputedStyle(one).textOverflow) };
  }, box);
  await wide(1064);
  const full = await seen();
  said(full.widths.join() === '247,200,271,180' && full.over <= 0 && near(full.tall, 53.4) && full.more <= full.edge, `as wide as the classic's the columns are as the app says (${full.widths.join(', ')}) and a row with a line under it ${full.tall.toFixed(1)} px`);
  await pictures.look(page, 'agents-wide', { clip: await page.locator(box).boundingBox() });
  const dot = await page.evaluate((box) => {
    const one = document.querySelector(`${box} .mg-badge[data-tone="warn"]`);
    const words = one.querySelector('.mg-badge-words');
    const s = getComputedStyle(one, '::before');
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'var(--mg-dim)';
    const dim = getComputedStyle(probe).color;
    probe.remove();
    return { width: s.width, height: s.height, apart: words.getBoundingClientRect().x - one.getBoundingClientRect().x - parseFloat(s.width), quiet: getComputedStyle(words).color === dim && getComputedStyle(words).fontWeight === '400', toned: s.backgroundColor !== dim };
  }, box);
  said(dot.width === '7px' && dot.height === '7px' && near(dot.apart, 8) && dot.quiet && dot.toned, `how one stands is a dot ${dot.width} in its tone, ${dot.apart.toFixed(1)} px before quiet words`);

  await wide(704);
  const open = await seen();
  said(open.widths.slice(0, 3).join() === '160,129,175' && open.over <= 0 && open.pressed && open.right <= open.more && open.more <= open.edge,
    `at 704 px the columns before Permissions match the classic (${open.widths.slice(0, 3).join(', ')} px), with the menu in sight`);
  await pictures.look(page, 'agents-open', { clip: await page.locator(box).boundingBox() });

  await wide(664);
  const beside = await seen();
  said(beside.over <= 0 && beside.right <= beside.more && beside.more <= beside.edge && beside.widths.every((one, at) => one < full.widths[at]) && beside.cut.every((one) => one === 'ellipsis'), `beside a panel the columns draw closer (${beside.widths.join(', ')}), every one and the ⋯ in sight, with nothing to scroll, and words too long end in three dots`);
  await pictures.look(page, 'agents-beside', { clip: await page.locator(box).boundingBox() });
  await page.evaluate(() => document.documentElement.toggleAttribute('data-light', true));
  await pictures.look(page, 'agents-beside-light', { clip: await page.locator(box).boundingBox() });
  await page.evaluate(() => document.documentElement.toggleAttribute('data-light', false));

  // One pulled wider stays as it was made, and the others give way for it.
  const edge = await page.locator(`${box} .mg-col-edge`).nth(1).boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 + 30, edge.y + edge.height / 2, { steps: 3 });
  await page.mouse.up();
  await wide(664);
  const pulled = await seen();
  await wide(620);
  const closer = await seen();
  said(near(pulled.widths[1], beside.widths[1] + 30, 1) && closer.widths[1] === pulled.widths[1] && closer.over <= 0 && closer.widths[2] < pulled.widths[2], `a column pulled wider is kept as it was made (${pulled.widths[1]} px, ${closer.widths[1]} in less room) and the others give way for it`);

  await wide(360);
  const small = await seen();
  await page.evaluate((box) => (document.querySelector(`${box} .mg-table`).scrollLeft = 60), box);
  const moved = await seen();
  said(small.over > 0 && small.pressed && moved.pressed && near(moved.more, small.more, 1) && moved.more <= moved.edge, `in less room than they need they are scrolled (${small.over} px more) and the ⋯ stays at the edge to be pressed`);
  await page.evaluate((box) => (document.querySelector(`${box} .mg-table`).scrollLeft = 0), box);
  await page.locator(`${box} .mg-col-edge`).nth(1).dblclick();
  await wide(1064);
  const again = await seen();
  said(again.widths.join() === full.widths.join() && again.over <= 0, 'given its room back and the pulled column put back, it is as it was');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('agentlist'));
