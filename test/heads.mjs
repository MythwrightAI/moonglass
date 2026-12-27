// A page's head as a table's (decision 0075, gaps 35, 36 and 23), on the demo's Inspections (Alt+Shift+I) and Lanes
// (Ctrl+Alt+B): the compact head's title at 20 px and 650 with no rule under it, where it is above it with each step
// but the last going there, its count beside the title on its baseline, quiet words then icon buttons at the right
// (Follow pressed by the keys, the gear's menu by the keys); the views as tabs with their layout's icons and no word of
// sharing, + adding a view of a layout chosen from its menu, a view's layout from its tab's menu, Filter, Sort and the
// magnifier's search as icons, New as the primary button; two tables drawn at once each answering its own menus; and the
// board's head with its tabs and tools narrowing the cards. A lock after the name of a view only its maker sees, gone as it is shared
// and back, and a view's menu measured on the classic client's: 228 px wide, a line of 28 px with its sign, Copy link and Settings the
// app's, who sees it at the foot (moonglass-238). Its shots `head-compact`, `view-kinds` and `view-menu` are held to baselines.
//
//   node test/heads.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('heads', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  const menuItems = () => page.evaluate(() => [...document.querySelectorAll('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]')].map((one) => one.textContent.trim()));
  const waitMenu = () => page.waitForSelector('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]', { timeout: 3000 }).catch(() => {});
  const menuGone = () => page.waitForFunction(() => !document.querySelector('.mg-menu:not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});

  // Orders first, so two tables with views are drawn at once.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+8');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-views .mg-table');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+I');
  const view = '.mg-view:not([hidden]) .mg-page-compact';
  await page.waitForSelector(`${view} .mg-views-icons .mg-table`);
  await page.evaluate(() => document.activeElement?.blur());

  const head = await page.evaluate((view) => {
    const box = document.querySelector(view);
    const title = box.querySelector('.mg-page-title');
    const said = box.querySelector('.mg-page-said');
    const style = getComputedStyle(title);
    const headStyle = getComputedStyle(box.querySelector('.mg-page-head'));
    const baseline = (element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const rect = range.getBoundingClientRect();
      // The baseline of a single line of text sits at the same place within its line box for one font: compare bottoms less the descent.
      return rect.bottom - parseFloat(getComputedStyle(element).fontSize) * 0.24;
    };
    const steps = [...box.querySelectorAll('.mg-page-where .mg-page-crumb')].map((one) => ({ text: one.textContent, link: one.tagName === 'A', here: one.getAttribute('aria-current') }));
    const where = box.querySelector('.mg-page-where').getBoundingClientRect();
    return {
      size: parseFloat(style.fontSize),
      weight: style.fontWeight,
      rule: headStyle.borderBottomWidth,
      said: said.textContent,
      beside: said.getBoundingClientRect().left > title.getBoundingClientRect().right && Math.abs(baseline(said) - baseline(title)) < 3,
      steps,
      above: where.bottom <= title.getBoundingClientRect().top + 1,
      quiet: box.querySelector('.mg-page-quiet')?.textContent,
      icons: [...box.querySelectorAll('.mg-page-actions .mg-icon-button')].map((one) => one.getAttribute('aria-label')),
    };
  }, view);
  said(head.size === 20 && head.weight === '650' && head.rule === '0px', `the compact head's title at ${head.size} px and ${head.weight}, no rule under it (${head.rule})`);
  said(head.steps.map((one) => one.text).join(' › ') === 'Line › Inspections' && head.steps[0].link && head.steps[1].here === 'page' && head.above, `where it is above the title (${head.steps.map((one) => one.text).join(' › ')}), each step but the last going there`);
  said(head.said === '5 inspections' && head.beside, `what is said stands beside the title on its baseline (${head.said})`);
  said(head.quiet === 'Edited 3:01 PM' && head.icons.join(',') === 'Follow,Copy link,Pin,More for this page', `quiet words then icon buttons at the right (${head.quiet}; ${head.icons.join(', ')})`);
  // Its buttons go under the title where a narrow page leaves them no room (`wrap`, gap 89), at the line's start; with
  // room again, beside the title at the right.
  const actionsAt = (width) =>
    page.evaluate(({ view, width }) => {
      const box = document.querySelector(view);
      const holder = box.closest('.mg-page');
      holder.style.right = width ? 'auto' : '';
      holder.style.width = width ? `${width}px` : '';
      const head = box.querySelector('.mg-page-head');
      const css = getComputedStyle(head);
      const [h, t, a] = [head, box.querySelector('.mg-page-titles'), box.querySelector('.mg-page-actions')].map((one) => one.getBoundingClientRect());
      return { under: a.top >= t.bottom - 0.5, start: Math.round(a.left - h.left - parseFloat(css.paddingLeft)), end: Math.round(h.right - parseFloat(css.paddingRight) - a.right) };
    }, { view, width });
  const narrow = await actionsAt(330);
  const wide = await actionsAt(0);
  said(narrow.under && narrow.start === 0 && !wide.under && wide.end === 0, `a narrow head's buttons go under its title at the line's start (${narrow.start} px in); with room, beside it at the right (${wide.end} px from the end)`);

  const teeth = await page.locator('[aria-label="More for this page"]:visible svg path').first().evaluate((path) => {
    // Count the separate arcs outside the root circle, walking the outline once.
    const start = path.getPointAtLength(0);
    let outside = Math.hypot(start.x - 12, start.y - 12) > 8;
    let count = 0;
    for (let i = 0; i < path.getTotalLength(); i += 0.2) {
      const { x, y } = path.getPointAtLength(i);
      const tip = Math.hypot(x - 12, y - 12) > 8;
      if (tip && !outside) count++;
      outside = tip;
    }
    return count;
  });
  said(teeth === 8, `the gear has eight teeth (${teeth})`);

  // Follow by the keys; the gear's menu by the keys.
  await page.focus(`${view} .mg-page-actions .mg-icon-worded`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-icon-worded`)?.getAttribute('aria-pressed') === 'true', view, { timeout: 3000 }).catch(() => {});
  const follow = await page.evaluate((view) => document.querySelector(`${view} .mg-icon-worded`).textContent, view);
  await page.focus(`${view} [aria-label="More for this page"]`);
  await page.keyboard.press('Enter');
  await waitMenu();
  const gear = await menuItems();
  await page.keyboard.press('Escape');
  await menuGone();
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  // On, Follow's bell is filled and its words in the text's ink, with no ground laid (moonglass-197); the keyboard is on the gear.
  const bell = await page.evaluate((view) => {
    const button = document.querySelector(`${view} .mg-icon-worded`);
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-text)';
    button.append(probe);
    const text = getComputedStyle(probe).color;
    probe.remove();
    return { on: button.hasAttribute('data-on'), fill: getComputedStyle(button.querySelector('.mg-icon path')).fill, ground: getComputedStyle(button).backgroundColor, ink: getComputedStyle(button).color, text };
  }, view);
  said(bell.on && bell.fill === bell.text && bell.ground === 'rgba(0, 0, 0, 0)' && bell.ink === bell.text, `Follow on: its bell filled (${bell.fill}) and its words in the text's ink, with no ground (${bell.ground})`);
  said(follow === 'Following' && gear.join(',') === 'Property visibility3 of 3 shown,Filter,Sort,Group,Export as CSV,History' && back === 'More for this page', `Follow pressed by the keys (${follow}); the gear's menu by the keys (${gear.join(', ')}), Esc giving the keyboard back`);

  // The views as tabs with their layout's icons and no word of sharing; New the primary button at the right.
  const bar = await page.evaluate((view) => {
    const box = document.querySelector(view);
    const tabs = [...box.querySelectorAll('.mg-viewtab')];
    const tools = box.querySelector('.mg-viewtools');
    const add = box.querySelector('.mg-viewtools-new');
    return {
      tabs: tabs.map((one) => one.textContent),
      icons: tabs.filter((one) => one.querySelector('.mg-viewtab-icon svg')).length,
      chosen: getComputedStyle(box.querySelector('.mg-viewtab[aria-selected="true"]')).fontWeight,
      shared: box.querySelectorAll('.mg-views-shared').length,
      tools: [...tools.querySelectorAll('.mg-icon-button')].map((one) => one.getAttribute('aria-label')),
      primary: add?.classList.contains('primary') && Math.abs(tools.getBoundingClientRect().right - add.getBoundingClientRect().right) < 1,
      search: box.querySelectorAll('.mg-views-search, .mg-views-filter').length,
    };
  }, view);
  said(bar.tabs.join(',') === 'All,Cards,Due,Ask' && bar.icons === 4 && bar.chosen === '600' && bar.shared === 0, `the views as tabs (${bar.tabs.join(', ')}), each with its layout's icon, the one shown at ${bar.chosen}, no word of sharing`);
  said(bar.tools.join(',') === 'Filter,Sort,Search Inspections' && bar.primary && bar.search === 0, `the tools as icons (${bar.tools.join(', ')}) and New the primary button at the right, no search box or + Filter`);

  const cardsTab = page.locator(`${view} .mg-viewtab`).nth(1);
  const paint = () => cardsTab.evaluate(async (tab) => {
    await Promise.all(tab.getAnimations().map((one) => one.finished.catch(() => {})));
    return [getComputedStyle(tab).color, getComputedStyle(tab).backgroundColor, getComputedStyle(tab, '::before').backgroundColor];
  });
  const resting = await paint();
  await cardsTab.hover();
  const pointed = await paint();
  said(pointed[0] !== resting[0] && pointed.slice(1).every((ink) => ink === 'rgba(0, 0, 0, 0)'), `a tab brightens only its words (${resting} to ${pointed})`);
  const strip = await page.locator(`${view} .mg-viewtabs`).first().boundingBox();
  await pictures.look(page, 'view-pointed', { clip: strip });

  // + adds a view of a layout chosen from its menu; a view's layout from its tab's menu.
  await page.locator(`${view} .mg-viewtabs-add`).click();
  await waitMenu();
  const kinds = await page.evaluate(() => [...document.querySelectorAll('.mg-menu:not([data-presence="leaving"]) .mg-menu-label')].map((one) => one.textContent));
  // Each says what it is under its name (moonglass-224), as the classic's: read out with it, whole, and the menu 300 px wide.
  await page.mouse.move(1430, 850);
  await page.waitForFunction(() => document.querySelector('.mg-menu-layer')?.dataset.presence === 'shown', null, { timeout: 3000 }).catch(() => {});
  const says = await page.evaluate(() => {
    const menu = document.querySelector('.mg-menu-layer .mg-menu');
    const hints = [...menu.querySelectorAll('.mg-menu-item')].map((one) => one.querySelector('.mg-menu-hint'));
    return { wide: menu.getBoundingClientRect().width, said: hints.map((one) => one?.textContent ?? ''), whole: hints.every((one) => one && one.scrollWidth <= one.clientWidth), under: hints.every((one) => one.getBoundingClientRect().top >= one.previousElementSibling.getBoundingClientRect().bottom - 1) };
  });
  said(says.wide === 300 && says.whole && says.under && says.said.join('|') === 'A row a record, a column a field.|A card a record.|A line a record.|On the days one of their dates says.|Questions others answer to add a row.', `each kind says what it is under its name (${says.said.join(' ')})`);
  const kindsBox = await page.locator('.mg-menu-layer .mg-menu').boundingBox();
  await pictures.look(page, 'view-kinds', { clip: { x: Math.floor(kindsBox.x), y: Math.floor(kindsBox.y), width: Math.ceil(kindsBox.width), height: Math.ceil(kindsBox.height) } });
  // Opened by a press no line is lit: the first ↓ is Table, the third List (moonglass-208).
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .mg-views-table[data-layout="list"]`, { timeout: 3000 }).catch(() => {});
  const added = await page.evaluate((view) => ({ tab: document.querySelector(`${view} .mg-viewtab[aria-selected="true"]`)?.textContent, layout: document.querySelector(`${view} .mg-views-table`)?.dataset.layout }), view);
  said(kinds.join(',') === 'Table,Gallery,List,Calendar,Form' && added.tab === 'List 5' && added.layout === 'list', `+ offers the layouts (${kinds.join(', ')}); List added a view (${added.tab}) shown as a ${added.layout}`);
  await page.locator(`${view} .mg-viewtab[aria-selected="true"]`).click({ button: 'right' });
  await waitMenu();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelectorAll('.mg-menu:not([data-presence="leaving"])').length === 2, null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .mg-views-table[data-layout="table"]`, { timeout: 3000 }).catch(() => {});
  await menuGone();
  const relaid = await page.evaluate((view) => ({ layout: document.querySelector(`${view} .mg-views-table`)?.dataset.layout, icon: document.querySelector(`${view} .mg-viewtab[aria-selected="true"] path`)?.getAttribute('d') === document.querySelector(`${view} .mg-viewtab path`)?.getAttribute('d') }), view);
  said(relaid.layout === 'table' && relaid.icon, `the tab's menu changes its layout to a ${relaid.layout}, its icon with it`);
  await page.locator(`${view} .mg-viewtab`).first().click();

  // Sort asks for the column, then which way; Filter the column, then its rule, counted on its icon (moonglass-223).
  const pick = '.mg-view-pick:not([data-presence="leaving"])';
  const first = () => page.evaluate((view) => document.querySelector(`${view} .mg-table .mg-row[aria-rowindex="2"] [role="gridcell"]`)?.textContent, view);
  await page.locator(`${view} .mg-viewtools [aria-label="Sort"]`).click();
  await page.waitForSelector(`${pick} .mg-find-offer`);
  // The box to type in has the keyboard a frame later, and until then the keys are the button's.
  await page.waitForFunction((pick) => document.activeElement === document.querySelector(`${pick} .mg-find-offers-box`), pick, { timeout: 3000 }).catch(() => {});
  const sorts = await page.evaluate((pick) => [...document.querySelectorAll(`${pick} .mg-find-offer-title`)].map((one) => one.textContent), pick);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.matches('.mg-view-picked-ways button'), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-view-pick', { state: 'detached', timeout: 3000 }).catch(() => {});
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-table .mg-row[aria-rowindex="2"] [role="gridcell"]`)?.textContent === 'Weld seams on the sills', view, { timeout: 3000 }).catch(() => {});
  const sortedFirst = await first();
  await page.locator(`${view} .mg-viewtools [aria-label="Filter"]`).click();
  await page.click(`${pick} .mg-find-offer:has-text("Title")`);
  await page.locator(`${pick} .mg-view-picked-value input`).fill('Doors close flush');
  await page.locator(`${pick} .mg-view-picked-value input`).press('Enter');
  await page.waitForFunction((view) => document.querySelectorAll(`${view} .mg-table .mg-row`).length === 1, view, { timeout: 3000 }).catch(() => {});
  const filtered = await page.evaluate((view) => ({ rows: document.querySelectorAll(`${view} .mg-table .mg-row`).length, count: document.querySelector(`${view} [aria-label="Filter"] .mg-icon-count`)?.textContent, chips: document.querySelectorAll(`${view} .mg-views-chips .mg-views-chip`).length }), view);
  said(sorts.join() === 'Title,Station,Result,Due' && sortedFirst === 'Weld seams on the sills', `Sort's columns (${sorts.join(', ')}), then its way, sort (${sortedFirst} first)`);
  said(filtered.rows === 1 && filtered.count === '1' && filtered.chips === 2, `Filter asks for a rule, counted on its icon (${filtered.count}), the rule and the sort as chips under the tools (${filtered.chips}), ${filtered.rows} row left`);
  // The app told the view shown, its draft with the rule, and the foot counts what that view holds (63).
  await page.waitForFunction(() => window.moonglassInspectionsShown === 'All:1', null, { timeout: 3000 }).catch(() => {});
  const told = await page.evaluate((view) => ({ shown: window.moonglassInspectionsShown, foot: document.querySelector(`${view} .mg-table-foot`)?.textContent }), view);
  said(told.shown === 'All:1' && told.foot?.endsWith('1 inspection'), `the app is told the view shown (${told.shown}) and its foot counts what it holds (${told.foot})`);
  await page.locator(`${view} .mg-views-chips button[aria-label^="Remove the rule"]`).click();
  await page.locator(`${view} .mg-views-chips button[aria-label^="Stop sorting"]`).click();
  await page.waitForFunction((view) => !document.querySelector(`${view} .mg-views-chips`), view, { timeout: 3000 }).catch(() => {});

  // The magnifier opens the search: words with no box; Esc empties it, a second Esc closes it.
  await page.locator(`${view} .mg-viewtools [aria-label="Search Inspections"]`).first().click();
  await page.waitForFunction((view) => document.activeElement === document.querySelector(`${view} .mg-find-words`), view, { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('weld');
  await page.waitForFunction((view) => document.querySelectorAll(`${view} .mg-table .mg-row`).length === 1, view, { timeout: 3000 }).catch(() => {});
  const found = await page.evaluate((view) => ({ rows: document.querySelectorAll(`${view} .mg-table .mg-row`).length, border: getComputedStyle(document.querySelector(`${view} .mg-find-words`)).borderTopWidth }), view);
  await page.keyboard.press('Escape');
  const emptied = await page.evaluate((view) => document.querySelector(`${view} .mg-find-words`)?.value, view);
  await page.keyboard.press('Escape');
  await page.waitForFunction((view) => !document.querySelector(`${view} .mg-find-words`), view, { timeout: 3000 }).catch(() => {});
  const closed = await page.evaluate((view) => !document.querySelector(`${view} .mg-find-words`) && document.querySelectorAll(`${view} .mg-table .mg-row`).length, view);
  said(found.rows === 1 && found.border === '0px' && emptied === '' && closed === 5, `the magnifier's search narrows to ${found.rows} as typed, no box round it; Esc empties it, a second closes it (${closed} rows)`);

  // New, a menu of what the app can make (64): by a press, then by the keys.
  await page.locator(`${view} .mg-viewtools-new`).click();
  await waitMenu();
  const offered = await menuItems();
  await page.keyboard.press('Escape');
  await menuGone();
  await page.locator(`${view} .mg-viewtools-new`).focus();
  await page.keyboard.press('Enter');
  await waitMenu();
  await page.waitForFunction(() => document.activeElement?.closest('.mg-menu:not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await menuGone();
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('A new inspection')), null, { timeout: 3000 }).catch(() => {});
  said(offered[0]?.startsWith('New inspection') && offered[1]?.startsWith('From a template') && (await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('A new inspection')))), `New is a menu of what the app can make (${offered.join(', ')}), opened by a press and by the keys, its line answered by the app`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await page.waitForFunction(() => !document.querySelector('.mg-toast'), null, { timeout: 8000 }).catch(() => {});
  await pictures.look(page, 'head-compact', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Gap 62: the quiet words on a line of their own height, by a token.
  const quietLine = () => page.evaluate((view) => getComputedStyle(document.querySelector(`${view} .mg-page-quiet`)).lineHeight, '.mg-view:not([hidden])');
  const usualLine = await quietLine();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-quiet-line': 18 }));
  const tunedLine = await quietLine();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-quiet-line': 0 }));
  said(usualLine === '12px' && tunedLine === '18px' && (await quietLine()) === '12px', `the quiet words on a line as tall as they are (${usualLine}), on 18 px by a token (${tunedLine}), and back`);

  // A view's menu, and who sees the view (moonglass-238).
  const viewTab = (name) => `${view} .mg-viewtab:has(.mg-viewtab-name:text-is("${name}"))`;
  const locks = () => page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-viewtab`)].filter((one) => one.querySelector('.mg-viewtab-after [aria-label="only you see it"] svg')).map((one) => one.querySelector('.mg-viewtab-name').textContent).join(), view);
  const openOn = async (name) => {
    await page.click(viewTab(name), { button: 'right' });
    await waitMenu();
    await page.waitForFunction(() => document.querySelector('.mg-menu-layer')?.dataset.presence === 'shown', null, { timeout: 3000 }).catch(() => {});
  };
  const own = await locks();
  const lock = await page.evaluate((view) => { const b = document.querySelector(`${view} .mg-viewtab-after svg`).getBoundingClientRect(); return [b.width, b.height].join(); }, view);
  await openOn('Due');
  const menuLaid = await page.evaluate(() => {
    const menu = document.querySelector('.mg-menu-layer .mg-menu');
    const lines = [...menu.querySelectorAll('.mg-menu-item')];
    const left = menu.getBoundingClientRect().left;
    return { wide: menu.getBoundingClientRect().width, tall: [...new Set(lines.map((one) => Math.round(one.getBoundingClientRect().height)))].join(), signs: lines.every((one) => one.querySelector('.mg-menu-mark svg')), words: Math.round(lines[0].querySelector('.mg-menu-label').getBoundingClientRect().left - left), foot: menu.querySelector('.mg-menu-note')?.textContent };
  });
  const lines = await menuItems();
  await page.mouse.move(2, 2);
  await pictures.look(page, 'view-menu', { clip: await page.locator('.mg-menu-layer .mg-menu').boundingBox() });
  said(own === 'Due,List 5' && lock === '12,12', `a view only its maker sees has a lock after its name, 12 px, and no other has (${own})`);
  said(menuLaid.wide === 228 && menuLaid.tall === '28' && menuLaid.signs && menuLaid.words === 43 && lines.slice(-6).join() === 'Rename,Duplicate,Copy link,Settings,Share with everyone,Remove' && menuLaid.foot === 'Only you see this view.', `its menu is ${menuLaid.wide} px wide, each line with its sign, and says who sees it (${lines.join(', ')}; ${menuLaid.foot})`);
  await page.click('.mg-menu-item:has-text("Copy link")');
  await menuGone();
  const linked = await page.waitForSelector('.mg-toast-text:text-is("Link to Due copied")', { timeout: 3000 }).then(() => true, () => false);
  await openOn('Due');
  await page.click('.mg-menu-item:has-text("Settings")');
  await menuGone();
  const opened = await page.waitForSelector('.mg-toast-text:text-is("Settings of Due")', { timeout: 3000 }).then(() => true, () => false);
  said(linked && opened, 'Copy link and Settings are told to the app, with the view');
  await openOn('Due');
  await page.click('.mg-menu-item:has-text("Share with everyone")');
  await menuGone();
  const sharedNow = await locks();
  await openOn('Due');
  const foot = await page.locator('.mg-menu-layer .mg-menu-note').textContent();
  await page.click('.mg-menu-item:has-text("Keep it to myself")');
  await menuGone();
  said(sharedNow === 'List 5' && foot === 'Shared: everybody who may read this table sees this view.' && (await locks()) === 'Due,List 5', `shared, its lock goes, and kept to oneself it is back (${foot})`);

  // Two tables drawn at once: the Orders' column menu is the Orders', with Inspections drawn after it.
  await page.keyboard.press('Alt+8');
  const orders = '.mg-view:not([hidden]) .mg-views';
  await page.waitForSelector(`${orders} .mg-table`);
  await page.locator(`${orders} .mg-table-head [role="columnheader"]`).nth(2).click({ button: 'right' });
  await waitMenu();
  const column = await menuItems();
  await page.keyboard.press('Escape');
  await menuGone();
  said(column.includes('Group by Model') && !column.some((one) => one.includes('Station')), `two tables drawn at once each answer their own menus (the Orders' column: ${column.filter((one) => one.startsWith('Group')).join(', ')})`);

  // The board's head: its name and count, its view and +, its tools narrowing the cards.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+Alt+B');
  const lanes = '.mg-view:not([hidden]) .mg-page-compact';
  await page.waitForSelector(`${lanes} .mg-board-card`);
  const board = await page.evaluate((lanes) => {
    const box = document.querySelector(lanes);
    return { title: box.querySelector('.mg-page-title').textContent, said: box.querySelector('.mg-page-said').textContent, tabs: [...box.querySelectorAll('.mg-viewtab')].map((one) => one.textContent), tools: [...box.querySelectorAll('.mg-viewtools .mg-icon-button')].map((one) => one.getAttribute('aria-label')), end: (() => { const row = box.querySelector('.mg-viewtabs-row'); const end = row?.querySelector('.mg-viewtabs-end'); return end && Math.abs(end.getBoundingClientRect().right - row.getBoundingClientRect().right) < 1 ? end.textContent.trim() : null; })() };
  }, lanes);
  await page.locator(`${lanes} .mg-viewtools [aria-label="Filter"]`).click();
  await waitMenu();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForFunction((lanes) => document.querySelector(`${lanes} .mg-page-said`)?.textContent !== '311 cards', lanes, { timeout: 3000 }).catch(() => {});
  const narrowed = await page.evaluate((lanes) => ({ said: document.querySelector(`${lanes} .mg-page-said`).textContent, kinds: [...new Set([...document.querySelectorAll(`${lanes} .mg-board-card .mg-board-kind`)].map((one) => one.textContent))] }), lanes);
  said(board.title === 'Orders' && board.said === '311 cards' && board.tabs.join() === 'Board' && board.tools.join(',') === 'Filter,Sort,Search Orders' && board.end === 'Add card' && narrowed.said !== '311 cards' && narrowed.kinds.length === 1, `the board's head: ${board.title}, ${board.said}, its view (${board.tabs.join()}) with ${board.end} at the row's end, and tools as icons; Filter narrowed it to ${narrowed.said} (${narrowed.kinds.join(', ')})`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('heads'));
