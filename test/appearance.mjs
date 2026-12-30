// The look switch and the system look (moonglass-104, decision 0158): a template opened fresh is in the system look
// following the system, turning light and dark with it while open; its View menu offers Dark, Light and Follow the
// system, the one chosen checked; Alt+Shift+L goes round them; the choice is kept across a reload and for the other
// templates; every template has the three; every look the kit ships is drawn dark and light, its ground read; the
// starter's menu has the switch at its foot, in the kit's words and in an app's own (Automatic, Light, Dark), and the
// demo's palette the three. The shot `system-light`.
//
//   node test/appearance.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('appearance', said);
const browser = await launch();
const TEMPLATES = ['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation'];
const THEMES = ['system', 'moon', 'neutral', 'calm', 'grid-iron', 'rose-pine', 'tokyo-midnight'];

/** The root's look: its theme, whether it is light, and its ground's lightness from 0 to 1. */
const rootOf = (page) =>
  page.evaluate(() => {
    const html = document.documentElement;
    const [r, g, b] = getComputedStyle(html).backgroundColor.match(/[\d.]+/g).map(Number);
    return { theme: html.dataset.theme, light: html.hasAttribute('data-light'), ground: (Math.max(r, g, b) + Math.min(r, g, b)) / 510 };
  });
const lightIs = (page, light) => page.waitForFunction((light) => document.documentElement.hasAttribute('data-light') === light, light, { timeout: 3000 }).then(() => true, () => false);
const menuOf = async (page, name) => {
  await page.locator('.tpl-menu-name', { hasText: new RegExp(`^${name}$`) }).click();
  await page.waitForSelector('.tpl-menu-list:not([data-presence="leaving"])');
  const items = await page.locator('.tpl-menu-list:not([data-presence="leaving"]) [role^="menuitem"]').evaluateAll((all) => all.map((one) => ({ name: one.querySelector('.tpl-menu-label')?.textContent, checked: one.getAttribute('aria-checked'), role: one.getAttribute('role') })));
  return items;
};
const shut = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForSelector('.tpl-menu-list', { state: 'detached', timeout: 3000 }).catch(() => {});
};

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/templates/?t=image-editor&keep=0`);
  await page.waitForSelector('.tpl');

  // Fresh: the system look, following the system, live.
  const panels = await menuOf(page, 'Window');
  said(panels[0].name.startsWith('Show or hide ') && panels.at(-1).name === 'Reset the layout', 'Window keeps descriptive panel lines and ends with Reset the layout');
  await shut(page);
  const fresh = await rootOf(page);
  said(fresh.theme === 'system' && fresh.light && fresh.ground > 0.9, `a template opened fresh is in the system look, light as the system is (${JSON.stringify(fresh)})`);
  await page.emulateMedia({ colorScheme: 'dark' });
  const darkened = await lightIs(page, false);
  const dark = await rootOf(page);
  await page.emulateMedia({ colorScheme: 'light' });
  said(darkened && dark.ground < 0.15 && (await lightIs(page, true)), `the system turned dark and back, it follows while open (ground ${dark.ground.toFixed(2)} dark)`);

  // The View menu: Dark, Light, Follow the system, the one chosen checked.
  const view = await menuOf(page, 'View');
  said(view.some((one) => one.name.startsWith('Next look tier')), 'View offers Next look tier beside the look choices');
  const looks = view.filter((one) => one.role === 'menuitemradio');
  said(looks.map((one) => one.name).join(', ') === 'Theme: dark, Theme: light, Theme: follow the system' && looks.map((one) => one.checked).join(',') === 'false,false,true', `the View menu offers the three, Follow the system checked (${JSON.stringify(looks)})`);
  await page.click('.tpl-menu-item:has-text("Theme: dark")');
  said(await lightIs(page, false), 'Dark pressed: dark with the system light');
  const chosen = (await menuOf(page, 'View')).filter((one) => one.role === 'menuitemradio').map((one) => one.checked).join(',');
  await shut(page);
  said(chosen === 'true,false,false', `and Dark is the one checked (${chosen})`);

  // Kept across a reload, and for another template of the page's origin.
  await page.reload();
  await page.waitForSelector('.tpl');
  said(!(await rootOf(page)).light, 'the choice is kept across a reload');
  await page.goto(`${address}/templates/?t=spreadsheet&keep=0`);
  await page.waitForSelector('.tpl');
  said(!(await rootOf(page)).light, 'and for another template');

  // Alt+Shift+L goes round them: light, following the system, dark.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+L');
  const toLight = await lightIs(page, true);
  await page.keyboard.press('Alt+Shift+L');
  await page.emulateMedia({ colorScheme: 'dark' });
  const following = await lightIs(page, false);
  await page.emulateMedia({ colorScheme: 'light' });
  const followingLight = await lightIs(page, true);
  await page.keyboard.press('Alt+Shift+L');
  said(toLight && following && followingLight && (await lightIs(page, false)), 'Alt+Shift+L goes round them: light, following the system, dark');
  await page.keyboard.press('Alt+Shift+L');
  await page.keyboard.press('Alt+Shift+L');
  said((await page.evaluate(() => localStorage.getItem('moonglass.look.appearance'))) === 'system', 'back to following the system, which is kept');

  // Every template has the three in its View menu, each changing its look.
  for (const id of TEMPLATES) {
    await page.goto(`${address}/templates/?t=${id}&keep=0`);
    await page.waitForSelector('.tpl');
    const names = (await menuOf(page, 'View')).filter((one) => one.role === 'menuitemradio').map((one) => one.name);
    await page.click('.tpl-menu-item:has-text("Theme: dark")');
    const darkOne = await lightIs(page, false);
    const ground = (await rootOf(page)).ground;
    await menuOf(page, 'View');
    await page.click('.tpl-menu-item:has-text("Theme: light")');
    const lightOne = await lightIs(page, true);
    const lit = (await rootOf(page)).ground;
    await menuOf(page, 'View');
    await page.click('.tpl-menu-item:has-text("Theme: follow the system")');
    const missing = await unreachable(page);
    said(names.length === 3 && darkOne && lightOne && ground < 0.15 && lit > 0.9 && missing.length === 0, `${id}: the three in its View menu, dark (${ground.toFixed(2)}) and light (${lit.toFixed(2)}), every command reached (${missing.join(', ') || 'none left'})`);
  }

  // The messaging template has no bar and no View menu: the same three stand in its space's menu.
  {
    await page.goto(`${address}/templates/?t=messaging&keep=0&options=${encodeURIComponent('{"first":false,"pace":0}')}`);
    await page.waitForSelector('[data-messaging="app"]');
    const choose = async (name) => {
      await page.keyboard.press('Alt+s');
      await page.waitForSelector('[role="menu"] [role="menuitemradio"], [role="menu"] [role="menuitemcheckbox"]');
      const names = await page.locator('[role="menu"] [aria-checked]').allTextContents();
      await page.click(`[role="menu"] [aria-checked]:has-text("${name}")`);
      return names;
    };
    const names = await choose('dark');
    const darkOne = await lightIs(page, false);
    const ground = (await rootOf(page)).ground;
    await choose('light');
    const lightOne = await lightIs(page, true);
    const lit = (await rootOf(page)).ground;
    await choose('follow the system');
    const missing = await unreachable(page);
    said(names.length === 3 && darkOne && lightOne && ground < 0.15 && lit > 0.9 && missing.length === 0, `messaging: the three in its space's menu, dark (${ground.toFixed(2)}) and light (${lit.toFixed(2)}), every command reached (${missing.join(', ') || 'none left'})`);
  }

  // Every look the kit ships, dark and light, its ground read.
  for (const theme of THEMES) {
    const options = encodeURIComponent(JSON.stringify({ theme }));
    await page.goto(`${address}/templates/?t=spreadsheet&keep=0&options=${options}`);
    await page.waitForSelector('.tpl');
    await page.emulateMedia({ colorScheme: 'dark' });
    await lightIs(page, false);
    const darkLook = await rootOf(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await lightIs(page, true);
    const lightLook = await rootOf(page);
    const ink = await page.evaluate(() => getComputedStyle(document.querySelector('.tpl')).color);
    said(darkLook.theme === theme && !darkLook.light && darkLook.ground < 0.15 && lightLook.light && lightLook.ground > 0.85, `${theme}: dark (ground ${darkLook.ground.toFixed(2)}) and light (ground ${lightLook.ground.toFixed(2)}, words ${ink})`);
  }

  await page.goto(`${address}/templates/?t=image-editor&keep=0`);
  await page.waitForSelector('.tpl [data-view="canvas"] canvas');
  await page.mouse.move(1270, 790);
  await page.waitForTimeout(300);
  await pictures.look(page, 'system-light', { canvases: false, mask: ['.tpl-said'] });
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await context.close();

  // The starter: the switch at its menu's foot, Alt+Shift+L.
  const starter = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await starter.goto(`${address}/starter/`);
  await starter.waitForSelector('.starter');
  const startDark = await rootOf(starter);
  await starter.keyboard.press('Alt+m');
  const segment = await starter.waitForSelector('.mg-drawer [role="radio"]:has-text("Light")', { timeout: 3000 }).then(() => true, () => false);
  if (segment) await starter.click('.mg-drawer [role="radio"]:has-text("Light")');
  const startLight = await lightIs(starter, true);
  await starter.keyboard.press('Escape');
  await starter.evaluate(() => document.activeElement?.blur());
  await starter.keyboard.press('Alt+Shift+L');
  const startNext = await lightIs(starter, false);
  const startKept = await starter.evaluate(() => localStorage.getItem('moonglass.look.appearance'));
  said(startDark.theme === 'system' && !startDark.light && segment && startLight && startNext && startKept === 'system' && (await unreachable(starter)).length === 0, `the starter is in the system look, its menu's foot the switch (${segment}), Light pressed turning it light, Alt+Shift+L on to following the system (${startKept})`);
  await starter.close();

  // The starter in an app's own words and order: Automatic, Light, Dark, Alt+Shift+L going round them in that order.
  const own = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await own.goto(`${address}/starter/?appearance=app`);
  await own.waitForSelector('.starter');
  await own.evaluate(() => localStorage.removeItem('moonglass.look.appearance'));
  await own.keyboard.press('Alt+m');
  await own.waitForSelector('.mg-drawer [role="radio"]');
  const words = await own.locator('.mg-drawer [role="radio"]').allTextContents();
  const ownNames = await own.evaluate(() => ['look.appearance.system', 'look.appearance.light', 'look.appearance.dark'].map((id) => window.moonglassDemo.app.commands.get(id)?.name ?? ''));
  await own.keyboard.press('Escape');
  await own.evaluate(() => document.activeElement?.blur());
  await own.keyboard.press('Alt+Shift+L');
  const ownNext = await own.waitForFunction(() => localStorage.getItem('moonglass.look.appearance') === 'light', null, { timeout: 3000 }).then(() => true, () => false);
  said(words.map((one) => one.trim()).join(', ') === 'Automatic, Light, Dark' && ownNames.join(', ') === 'Theme: automatic, Theme: light, Theme: dark' && ownNext, `an app's own words and order: the switch offers ${words.join(', ')}, the palette ${ownNames.join(', ')}, and Alt+Shift+L goes from Automatic to Light`);
  await own.close();

  // The demo: its palette's three.
  const demo = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  await demo.goto(`${address}/?still&tier=full`);
  await waitForBadge(demo, '.line-badge');
  // The demo starts dark, whatever the system says, until the person says otherwise; its palette has the three.
  const startsDark = !(await rootOf(demo)).light;
  const named = await demo.evaluate(() => ['look.appearance.dark', 'look.appearance.light', 'look.appearance.system'].map((id) => window.moonglassDemo.app.commands.get(id)?.name ?? ''));
  const run = (id) => demo.evaluate((id) => window.moonglassDemo.app.run(id), id);
  await run('theme.system');
  await run('look.appearance.light');
  const demoLight = await lightIs(demo, true).then(() => rootOf(demo));
  await demo.emulateMedia({ colorScheme: 'dark' });
  await run('look.appearance.system');
  const demoFollow = await lightIs(demo, false).then(() => rootOf(demo));
  said(startsDark && named.join(', ') === 'Theme: dark, Theme: light, Theme: follow the system' && demoLight.theme === 'system' && demoLight.light && demoLight.ground > 0.9 && !demoFollow.light, `the demo starts dark, its palette offering ${named.join(', ')}; light and following the system worn (${JSON.stringify(demoLight)})`);
  await demo.close();
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('appearance'));
