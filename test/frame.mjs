// A frame as a browser in place draws it (decision 0070), on the demo asked `?rail=more&strip=none`: the main group with
// no tab strip, one view at a time, gone to by the rail and the keys; Search among the rail's places running its command;
// the Inbox's count on its rail item, said, and gone once its lines are read; the rail's width and a thin edge between
// panels as tokens, grabbed wider than its room (gap 61). Its shot `frame-bare` is held to a baseline.
//
//   node test/frame.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('frame', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full&rail=more&strip=none`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const main = '[data-group="main"]';

  // The main group: no strip, the view showing in place; the others keep theirs.
  const bare = await page.evaluate((main) => ({ strip: document.querySelector(main)?.dataset.strip, tabs: document.querySelectorAll(`${main} .mg-tab`).length, others: document.querySelectorAll('[data-group="bottom"] .mg-tab').length }), main);
  await page.keyboard.press('Alt+8');
  await page.waitForFunction((main) => document.querySelector(`${main} .mg-view:not([hidden]) .mg-views-tab`), main, { timeout: 5000 }).catch(() => {});
  const orders = await page.evaluate((main) => Boolean(document.querySelector(`${main} .mg-view:not([hidden]) .mg-views-tab`)), main);
  said(bare.strip === 'none' && bare.tabs === 0 && bare.others > 0 && orders, `the main group has no tab strip (${bare.tabs} tabs; the bottom keeps ${bare.others}), and Alt+8 shows the Orders in place`);

  // The rail: Search among the places, running its command.
  const rail = await page.evaluate(() => [...document.querySelectorAll('.mg-rail > .mg-rail-button')].slice(0, 3).map((one) => one.getAttribute('aria-label')));
  await page.click('.mg-rail-button[aria-label="Search"]');
  await page.waitForSelector('.mg-search, [role="dialog"] input', { timeout: 3000 }).catch(() => {});
  const searching = await page.evaluate(() => Boolean(document.querySelector('.mg-search')));
  await page.keyboard.press('Escape');
  said(rail[1] === 'Search' && searching, `Search stands among the rail's places (${rail.join(', ')}) and runs its command`);

  // The Inbox's count: said, drawn, and gone once its lines are read on sight.
  const inbox = '.mg-rail-button[aria-label^="Inbox"]';
  const before = await page.evaluate((inbox) => ({ said: document.querySelector(inbox)?.getAttribute('aria-label'), count: document.querySelector(`${inbox} .mg-rail-badge-count`)?.textContent }), inbox);
  await page.mouse.move(700, 845);
  await pictures.look(page, 'frame-bare', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.click(inbox);
  await page.waitForFunction((inbox) => !document.querySelector(`${inbox} .mg-rail-badge`), inbox, { timeout: 8000 }).catch(() => {});
  const after = await page.evaluate((inbox) => ({ said: document.querySelector(inbox)?.getAttribute('aria-label'), badge: Boolean(document.querySelector(`${inbox} .mg-rail-badge`)) }), inbox);
  said(before.said === 'Inbox, 3 new' && before.count === '3' && after.said === 'Inbox' && !after.badge, `the Inbox's count on the rail (${before.said}), gone once its lines are read (${after.said})`);

  // Gap 61: the rail's width and the room an edge between panels takes as tokens, the edge still grabbed over its grab
  // width where it takes a pixel; the main group starting and ending as far in as the room given back.
  const frameOf = () =>
    page.evaluate((main) => {
      const edge = [...document.querySelectorAll('.mg-edge-row')].find((one) => one.getBoundingClientRect().height > 200);
      const box = edge.getBoundingClientRect();
      return { rail: document.querySelector('.mg-rail').getBoundingClientRect().width, edge: box.width, at: box.left + box.width / 2, y: box.top + box.height / 2, main: document.querySelector(main).getBoundingClientRect().left };
    }, main);
  const usual = await frameOf();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'rail-width': 44, 'dock-edge': 1, 'dock-grab': 9 }));
  await page.waitForFunction(() => document.querySelector('.mg-rail').getBoundingClientRect().width === 44, null, { timeout: 3000 }).catch(() => {});
  const thin = await frameOf();
  const grabbed = await page.evaluate(({ at, y }) => [at - 4, at + 4].map((x) => document.elementFromPoint(x, y)?.classList.contains('mg-edge') ?? false), thin);
  await page.mouse.move(thin.at - 3, thin.y);
  await page.mouse.down();
  await page.mouse.move(thin.at + 37, thin.y, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction(({ main, was }) => Math.abs(document.querySelector(main).getBoundingClientRect().left - was) > 20, { main, was: thin.main }, { timeout: 3000 }).catch(() => {});
  const dragged = await frameOf();
  // Meeting with no edge, two panels draw one line: the main group laid over the side group's border.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'dock-edge': 0 }));
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-edge-row')].every((one) => one.getBoundingClientRect().width === 0), null, { timeout: 3000 }).catch(() => {});
  const met = await page.evaluate((main) => {
    const group = document.querySelector(main).closest('.mg-group');
    // Up from the main group to the part that stands after a row's edge; the side group is the last before that edge.
    let part = group.closest('.mg-part');
    while (part && !part.previousElementSibling?.classList.contains('mg-edge-row')) part = part.parentElement.closest('.mg-part');
    const side = part ? [...part.previousElementSibling.previousElementSibling.querySelectorAll('.mg-group')].at(-1) : null;
    return { main: group.getBoundingClientRect().left, side: side?.getBoundingClientRect().right };
  }, main);
  // Gap 227: with no rim, a page runs to the dock's edges; the side group alone draws the line where they meet.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'dock-rim': 0, 'dock-padding': 0 }));
  await page.waitForFunction((main) => getComputedStyle(document.querySelector(main).closest('.mg-group')).borderTopWidth === '0px', main, { timeout: 3000 }).catch(() => {});
  const rimless = await page.evaluate((main) => {
    const group = document.querySelector(main).closest('.mg-group');
    let part = group.closest('.mg-part');
    while (part && !part.previousElementSibling?.classList.contains('mg-edge-row')) part = part.parentElement.closest('.mg-part');
    const side = part ? [...part.previousElementSibling.previousElementSibling.querySelectorAll('.mg-group')].at(-1) : null;
    const dock = document.querySelector('.mg-workbench').getBoundingClientRect();
    const box = group.getBoundingClientRect();
    const widths = (one) => { const said = getComputedStyle(one); return [said.borderTopWidth, said.borderRightWidth, said.borderBottomWidth, said.borderLeftWidth].join(' '); };
    // The group at the dock's foot and right: the last one drawn.
    const corner = [...document.querySelectorAll('.mg-workbench .mg-group')].at(-1).getBoundingClientRect();
    return {
      gap: side ? box.left - side.getBoundingClientRect().right : null,
      line: side ? widths(side) : '',
      own: widths(group),
      top: box.top - dock.top, right: dock.right - corner.right, foot: dock.bottom - corner.bottom,
    };
  }, main);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'dock-rim': 1, 'dock-padding': 8 }));
  said(rimless.gap === 0 && rimless.line === '0px 1px 0px 0px' && rimless.own === '0px 1px 1px 0px' && Math.abs(rimless.top) < 0.5 && Math.abs(rimless.right) < 0.5 && Math.abs(rimless.foot) < 0.5, `with no rim, the main group's border only where a group follows it (${rimless.own}), meeting the dock's top (${rimless.top}) and the last group its right and foot (${rimless.right}, ${rimless.foot}); the side group draws the one line at its right (${rimless.line}), the main group ${rimless.gap} px after it`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'rail-width': 52, 'dock-edge': 8, 'dock-grab': 8 }));
  said(met.side !== undefined && Math.round(met.side - met.main) === 1, `with no edge, the main group stands over the side group's border (${met.side === undefined ? 'no side group' : Math.round(met.side - met.main)} px), one line where they meet`);
  said(usual.rail === 52 && usual.edge === 8 && thin.rail === 44 && thin.edge === 1 && Math.round(usual.main - thin.main) === 15 && grabbed.every(Boolean) && Math.round(dragged.main - thin.main) === 40, `the rail ${usual.rail} then ${thin.rail} px wide, an edge ${usual.edge} then ${thin.edge} px of room, the main group ${Math.round(usual.main - thin.main)} px further left; the thin edge grabbed 4 px either side and dragged (${Math.round(dragged.main - thin.main)} px)`);

  // One group with two views, in a rail narrower than usual.
  const glided = await page.evaluate(async () => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;display:flex;top:0;left:0;--mg-rail-width:44px';
    document.body.append(box);
    const items = ['one', 'two'].map((view) => ({ view, name: view, icon: 'dot' }));
    const draw = (active, folded = false, away = false, shownAway = null) => {
      const app = { listen: () => () => {}, bindings: () => [], away: new Map(away ? [[active, 'side']] : []), shownAway, dock: { root: { kind: 'group', folded, id: 'views', tabs: ['one', 'two'], active } } };
      preact.render(jsx.jsx(kit.Rail, { app, items }), box);
    };
    const pressed = () => box.querySelector('[aria-pressed="true"]') !== null;
    draw('one', true);
    const folded = pressed();
    draw('one', false, true);
    const away = pressed();
    draw('one', false, true, 'side');
    const restored = pressed();
    draw('one');
    const mark = box.querySelector('.mg-rail-glide');
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const first = mark?.getBoundingClientRect();
    draw('two');
    await new Promise(requestAnimationFrame);
    const move = mark?.getAnimations()[0];
    const frames = move?.effect.getKeyframes();
    await move?.finished.catch(() => {});
    const end = mark?.getBoundingClientRect();
    const [one, two] = box.querySelectorAll('button');
    const ok = frames?.length === 2 && frames[0].transform !== frames[1].transform && first.top === one.getBoundingClientRect().top && end.top === two.getBoundingClientRect().top &&
      end.left === box.getBoundingClientRect().left && box.querySelectorAll('.mg-rail-glide').length === 1;
    preact.render(null, box);
    box.remove();
    return { ok: Boolean(ok), folded, away, restored };
  });
  said(!glided.folded && !glided.away && glided.restored, 'only a visible group presses a rail button, including a panel shown over the middle');
  said(glided.ok, 'one bar glides between the chosen views at the rail’s edge');

  // The rail's places as near as the app says, a dot's ink a look's, and somebody's face at its foot (moonglass-200).
  const places = await page.evaluate(async () => {
    const { app } = window.moonglassDemo;
    const { preact, jsx, kit } = window.moonglassParts;
    const box = Object.assign(document.createElement('div'), { id: 'check-rail' });
    box.style.cssText = 'position:fixed;left:300px;top:100px;height:400px;display:flex;z-index:9998;background:var(--mg-bg)';
    document.body.append(box);
    preact.render(jsx.jsx(kit.Rail, { app, mark: false, items: [{ view: 'one', icon: 'dot', name: 'One', badge: true }, { view: 'two', icon: 'dot', name: 'Two' }], end: [{ command: 'palette.open', icon: 'dot', name: 'You', face: { id: 'ana', name: 'Ana Lima' } }] }), box);
    const apart = () => {
      const [one, two] = box.querySelectorAll('.mg-rail-button');
      return two.getBoundingClientRect().top - one.getBoundingClientRect().top;
    };
    const shown = (value) => {
      const probe = Object.assign(document.createElement('span'), { style: `background:${value}` });
      box.append(probe);
      const said = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return said;
    };
    const before = apart();
    app.tokens.apply({ 'rail-gap': 0 });
    const after = apart();
    app.tokens.apply({ 'rail-gap': 6 });
    const face = box.querySelector('.mg-rail-face .mg-avatar');
    const at = face.getBoundingClientRect();
    const said = {
      before, after, face: `${at.width}x${at.height}`, ground: getComputedStyle(face).backgroundColor, raised: shown('var(--mg-switch-off, color-mix(in srgb, var(--mg-text) 13%, var(--mg-bg)))'), round: parseFloat(getComputedStyle(face).borderTopLeftRadius) >= 13 || getComputedStyle(face).borderTopLeftRadius === '50%',
      pressed: document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)?.getAttribute('aria-label'),
      dot: getComputedStyle(box.querySelector('.mg-rail-badge-dot')).backgroundColor, ember: shown('var(--mg-ember)'),
    };
    box.style.setProperty('--mg-rail-dot', 'var(--mg-dim)');
    said.grey = getComputedStyle(box.querySelector('.mg-rail-badge-dot')).backgroundColor === shown('var(--mg-dim)');
    return said;
  });
  // As Mythwright's look draws it: the dot quiet, the face round at the foot.
  const was = await page.evaluate(() => {
    const now = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = 'grid-iron';
    document.querySelector('#check-rail').style.removeProperty('--mg-rail-dot');
    return now ?? null;
  });
  await pictures.look(page, 'rail-foot', { clip: await page.locator('#check-rail').boundingBox() });
  await page.evaluate((was) => {
    if (was === null) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = was;
    const box = document.querySelector('#check-rail');
    window.moonglassParts.preact.render(null, box);
    box.remove();
  }, was);
  said(places.before === 42 && places.after === 36, `the rail's places ${places.before} px apart, then ${places.after} by its token`);
  said(places.face === '26x26' && places.ground === places.raised && places.round && places.pressed === 'You' && places.dot === places.ember && places.grey, `a face at the rail's foot ${places.face} px on a raised ground (${places.ground}), its button what is pressed (${places.pressed}); a place's dot in the ember ink, or as a look says`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('frame'));
