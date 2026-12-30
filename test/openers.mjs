// What opened a menu, a list or a popover closes it again (moonglass-141, decision 0174), in every part: each of the demo's
// views, its frame, the pages of the backdrops and every editor template are gone through for what says it opens something
// (`aria-haspopup`, or a button's `aria-expanded`), so a part added later is in it by itself. Each is pressed twice and
// must end as it began, saying so in its `aria-expanded`; one that opens a menu or a list is opened by Enter and by ↓
// too, closed by Enter again and by Esc, the keyboard back on it. Then the rest of the rule on a menu of the demo's: a
// double press, opening from another button, a right press elsewhere, and a menu bar's names.
//
//   node test/openers.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();

/** Marks what opens something and is not marked yet, one of each kind where a list has many alike; their count. */
const mark = (page, from) =>
  page.evaluate((from) => {
    const kinds = new Set(window.openersSeen ?? []);
    let n = from;
    for (const one of document.querySelectorAll('[aria-haspopup], button[aria-expanded]')) {
      const box = one.getBoundingClientRect();
      if (one.dataset.opens || one.disabled || one.getAttribute('aria-disabled') === 'true' || box.width < 2 || box.height < 2 || !one.checkVisibility({ visibilityProperty: true })) continue;
      if (one.matches('input, textarea') || one.closest('[inert], [role="menu"], .mg-popup')) continue;
      // Seen under something else, it is not there to be pressed.
      one.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const at = one.getBoundingClientRect();
      const top = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
      if (!top || !(one === top || one.contains(top))) continue;
      const kind = `${one.className}|${one.dataset.menu ?? ''}|${one.dataset.menu ? '' : (one.getAttribute('aria-label') ?? one.textContent ?? '').replace(/[0-9#:].*$/, '').slice(0, 24)}|${one.closest('[data-view], .mg-panel, .tpl')?.className ?? ''}`;
      if (kinds.has(kind)) continue;
      kinds.add(kind);
      one.dataset.opens = String(n);
      n += 1;
    }
    window.openersSeen = [...kinds];
    return n;
  }, from);

/** How an opener stands: what it says, how many menus and popovers are open on the page, and whether it has the keyboard. */
const state = (page, n) =>
  page.evaluate((n) => {
    const one = document.querySelector(`[data-opens="${n}"]`);
    const open = [...document.querySelectorAll('.mg-menu, .mg-popup, [role="menu"], [role="dialog"]')].filter((layer) => !layer.closest('[data-presence="leaving"]') && layer.checkVisibility());
    return { there: Boolean(one), expanded: one?.getAttribute('aria-expanded') ?? null, open: open.length, layers: open.map((layer) => `${layer.tagName.toLowerCase()}.${String(layer.className).split(' ')[0]}`).join(' '), chosen: open.some((layer) => layer.querySelector('[aria-checked="true"], [aria-selected="true"]')), focus: document.activeElement === one, at: `${document.activeElement?.tagName.toLowerCase()}.${String(document.activeElement?.className).split(' ')[0]}`, name: one ? (one.getAttribute('aria-label') || one.textContent || one.className).trim().slice(0, 40) : '' };
  }, n);

const same = (a, b) => a.open === b.open && (a.expanded ?? 'false') === (b.expanded ?? 'false');
/** Waits for an opener to stand as `wanted` says; whether it came to. */
const until = async (page, n, wanted, ms = 2500) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (wanted(await state(page, n))) return true;
  return false;
};
const press = async (page, n) => {
  const box = await page.locator(`[data-opens="${n}"]`).boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

const faults = [];
let [pressed, opened, keyed] = [0, 0, 0];

/** Presses each opener on the page now twice, and goes through the keys of those that open a menu or a list. */
async function through(page, where, from) {
  const to = await mark(page, from);
  for (let n = from; n < to; n += 1) {
    const before = await state(page, n);
    if (!before.there) continue;
    const called = `${where}: "${before.name}"`;
    await press(page, n);
    const turned = await until(page, n, (now) => !same(now, before), 700);
    pressed += 1;
    if (turned) {
      opened += 1;
      const during = await state(page, n);
      if (during.there && during.open > before.open && during.expanded !== 'true') faults.push(`${called} does not say it is open (aria-expanded ${during.expanded})`);
    }
    if (!(await state(page, n)).there) continue;
    await press(page, n);
    if (!(await until(page, n, (now) => !now.there || same(now, before)))) {
      faults.push(`${called} stays open pressed again`);
      await page.keyboard.press('Escape');
      await until(page, n, (now) => same(now, before), 800);
    }
    const kind = await page.evaluate((n) => { const one = document.querySelector(`[data-opens="${n}"]`); return one?.matches('button, [role="button"]') && one.tabIndex >= 0 ? one.getAttribute('aria-haspopup') : null; }, n);
    if (!turned || !['menu', 'listbox', 'true'].includes(kind)) continue;
    keyed += 1;
    for (const [open, shut] of [['Enter', 'Enter'], ['Enter', 'Escape'], ['ArrowDown', 'Escape']]) {
      await page.locator(`[data-opens="${n}"]`).focus();
      await page.keyboard.press(open);
      const came = await until(page, n, (now) => !same(now, before), 1500);
      // The keyboard goes into what opened in a frame of its own.
      await viewOpened(page);
      // Enter again on a list with a line checked keeps that line, which may take the keyboard where it leads.
      const { chosen } = await state(page, n);
      await page.keyboard.press(shut);
      const went = await until(page, n, (now) => same(now, before) && (now.focus || (chosen && shut === 'Enter')));
      // A line kept gives the keyboard where it leads a frame later: not while the next press is made.
      await viewOpened(page);
      if (came && went) continue;
      const now = await state(page, n);
      faults.push(`${called}: ${open} ${came ? 'opens it' : 'does not open it'}, ${shut} ${same(now, before) ? `closes it with the keyboard ${now.focus ? 'on it' : `on ${now.at}`}` : `leaves it open (${before.open} ${before.layers || 'none'} before, ${now.open} ${now.layers || 'none'} now, expanded ${before.expanded} then ${now.expanded}, the keyboard on ${now.at})`}`);
      await page.keyboard.press('Escape');
      await until(page, n, (now) => same(now, before), 800);
    }
  }
  return to;
}

try {
  const errors = [];
  const opens = async (path, size = { width: 1440, height: 860 }) => {
    const page = await browser.newPage({ viewport: size, colorScheme: 'dark' });
    page.on('pageerror', (error) => errors.push(`${path}: ${error.message}`));
    await page.goto(`${address}/${path}`);
    return page;
  };
  const demo = await opens('?still');
  await waitForBadge(demo, '.line-badge');
  let n = await through(demo, 'the frame', 0);
  const views = await demo.evaluate(() => window.moonglassDemo.app.views.list().map((one) => one.id));
  for (const id of views) {
    await demo.evaluate((id) => window.moonglassDemo.app.openView(id), id);
    await viewOpened(demo, { letGo: true });
    n = await through(demo, id, n);
  }
  said(views.length > 100 && opened > 40, `${views.length} views of the demo gone through: ${pressed} things that open something pressed twice, ${opened} of them opening at the first press`);

  const before = pressed;
  for (const path of ['bubbles/', 'starter/']) {
    const page = await opens(path);
    await page.waitForSelector('button');
    await through(page, path, 0);
    await page.close();
  }
  const gallery = await opens('templates/');
  await gallery.waitForSelector('a[href*="t="]');
  const templates = await gallery.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="t="]')].map((one) => new URL(one.href).searchParams.get('t')).filter(Boolean))]);
  await gallery.close();
  // The messaging template twice: its first screen, and the app after the first words. It has no bar of menus to wait for.
  for (const id of [...templates, `messaging&options=${encodeURIComponent('{"first":false,"pace":0}')}`]) {
    const page = await opens(`templates/?t=${id}&keep=0`);
    await page.waitForSelector('.tpl-menu-name, [data-messaging]');
    await through(page, id, 0);
    await page.close();
  }
  said(templates.length >= 5 && pressed - before > 30, `the backdrops' page, the starter and ${templates.length} templates too: ${pressed - before} more`);
  said(keyed > 40, `${keyed} that open a menu or a list opened and closed by the keys`);
  said(faults.length === 0, `each ends as it began, pressed again, by Enter again and by Esc${faults.length ? `; not so:\n         ${faults.join('\n         ')}` : ''}`);

  // The rest of the rule, on the demo's menus.
  const page = await opens('?still');
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('menu-looks'));
  await viewOpened(page, { letGo: true });
  const [one, other] = ['[data-menu="demo.menus.lane"]', '[data-menu="demo.menus.people"]'];
  await page.waitForSelector(one);
  const menu = () => page.evaluate(() => document.querySelector('.mg-menu-layer:not([data-presence="leaving"]) .mg-menu')?.getAttribute('aria-label') ?? null);
  const comes = async (wanted) => {
    for (const ending = Date.now() + 2000; Date.now() < ending; await page.waitForTimeout(30)) if (wanted(await menu())) return true;
    return false;
  };
  await page.dblclick(one);
  await viewOpened(page);
  said(await comes((now) => now === null), 'a double press ends as it began, closed');
  await page.click(one);
  await comes((now) => now !== null);
  const first = await menu();
  await page.click(other);
  said(await comes((now) => now !== null && now !== first), `pressed on another button, the menu opens there (${first}, then ${await menu()})`);
  const told = await page.evaluate(([one, other]) => [one, other].map((each) => document.querySelector(each).getAttribute('aria-expanded')), [one, other]);
  said(told.join() === 'false,true', `each button says whether its own is open (${told.join(', ')})`);
  await page.keyboard.press('Escape');
  await comes((now) => now === null);
  // What a menu holds comes while it is open, and the app draws it anew: it stays, and its button closes it still.
  await page.click(one);
  await comes((now) => now !== null);
  await page.keyboard.press('ArrowDown');
  await page.evaluate(() => { const { menus } = window.moonglassDemo.app; const { id, at, context } = menus.open; menus.show(id, at, context); });
  await viewOpened(page);
  const anew = await menu();
  await page.click(one);
  said(anew === first && (await comes((now) => now === null)), `drawn anew by the app while it is open it stays (${anew}), and a press on its button closes it`);
  const tabs = page.locator('[role="tab"][data-menu="mg.tab"]');
  const [tab, beside] = [await tabs.nth(0).boundingBox(), await tabs.nth(1).boundingBox()];
  const place = () => page.evaluate(() => { const at = document.querySelector('.mg-menu-layer:not([data-presence="leaving"]) .mg-menu')?.getBoundingClientRect(); return at ? Math.round(at.left) : null; });
  await page.mouse.click(tab.x + 8, tab.y + 8, { button: 'right' });
  await comes((now) => now !== null);
  const left = await place();
  await page.mouse.click(beside.x + beside.width - 12, beside.y + 4, { button: 'right' });
  await viewOpened(page);
  said((await menu()) !== null && (await place()) !== left, `a right press elsewhere moves the menu it opens (${left} to ${await place()} px)`);
  await page.close();

  const template = await opens('templates/?t=image-editor&keep=0');
  await template.waitForSelector('.tpl-menu-name');
  const names = template.locator('.tpl-menu-name');
  const shown = () => template.evaluate(() => [...document.querySelectorAll('.tpl-menu-name')].findIndex((one) => one.getAttribute('aria-expanded') === 'true'));
  await names.nth(0).click();
  await names.nth(1).hover();
  const glided = await shown();
  await names.nth(1).click();
  said(glided === 1 && (await shown()) === -1, `a menu bar still glides from one name to the next, and a press on the one open closes it (${glided}, then ${await shown()})`);
  said(errors.length === 0, `no page errors (${errors.slice(0, 3).join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('openers'));
