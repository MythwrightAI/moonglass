// The drawer's browser check (decision 0011), on the demo's menu and the starter's, in a headless Chromium (helpers in
// src/check/browser.mjs):
//
// - opened by its key and by its button, closed by Esc, by its close button and by a click on the scrim, and that
//   click never reaching what is beneath;
// - the keyboard: into it as it opens, back to its button as it closes, Tab kept inside, and after a reload with it
//   shut, on nothing (no ring on its button);
// - it slides by default at full, is instant with reduced motion asked of the system, is frosted glass at full and
//   solid at flat, and comes up from the bottom on a phone's width.
//
//   node test/drawer.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, unreachable } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();

const drawer = (page) =>
  page.evaluate(() => {
    const one = document.querySelector('.mg-drawer');
    if (!one) return null;
    const style = getComputedStyle(one);
    const active = document.activeElement;
    return {
      phase: one.dataset.presence,
      side: one.dataset.side,
      classes: one.className,
      role: one.getAttribute('role'),
      modal: one.getAttribute('aria-modal'),
      label: one.getAttribute('aria-label'),
      inside: one.contains(active),
      filter: style.backdropFilter,
      background: style.backgroundColor,
    };
  });
const activeIs = (page, selector) => page.evaluate((selector) => document.activeElement === document.querySelector(selector), selector);
const shut = async (page) => {
  await page.waitForFunction(() => !document.querySelector('.mg-drawer') && !document.querySelector('.mg-drawer-scrim'), null, { timeout: 3000 });
  return true;
};
const opened = (page) => page.waitForFunction(() => document.querySelector('.mg-drawer')?.dataset.presence === 'shown', null, { timeout: 3000 });
const opaque = (colour) => /^rgb\(/.test(colour) || /,\s*1\)$/.test(colour);

async function fresh(browser, path) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', (error) => said(false, `${path}: the page threw: ${error.message}`));
  await page.goto(address + path);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.mg-rail');
  return page;
}

const browser = await launch();
try {
  // The demo's menu.
  const page = await fresh(browser, '/');
  const button = '.mg-rail-button[aria-label="Menu"]';

  await page.keyboard.press('Alt+g');
  await opened(page);
  let now = await drawer(page);
  said(now?.role === 'dialog' && now.modal === 'true' && now.label === 'Menu', `Alt+G opens it, a modal dialog named Menu (${now?.role}, aria-modal ${now?.modal})`);
  said(now.inside && (await activeIs(page, '.mg-drawer-body .mg-drawer-item')), 'the keyboard goes into it, to its first item');
  await page.keyboard.press('Escape');
  said(await shut(page), 'Esc closes it');

  await page.click(button);
  await opened(page);
  said((await drawer(page)).inside, 'its rail button opens it, and the keyboard goes in');
  const count = await page.evaluate(() => document.querySelectorAll('.mg-drawer button').length);
  for (let i = 0; i < count + 2; i += 1) await page.keyboard.press('Tab');
  said((await drawer(page)).inside, `Tab is kept inside: ${count + 2} presses and the keyboard is still in it`);
  await page.focus('.mg-drawer-close');
  await page.keyboard.press('Shift+Tab');
  const last = await page.evaluate(() => { const all = [...document.querySelectorAll('.mg-drawer button')]; return document.activeElement === all.at(-1); });
  said(last, 'Shift+Tab from the first (its close button) goes round to the last');
  await page.keyboard.press('Escape');
  await shut(page);
  said(await activeIs(page, button), 'closed, the keyboard goes back to the button that opened it');

  // A click on the scrim closes it, and what is beneath is not clicked.
  await page.click(button);
  await opened(page);
  const point = await page.evaluate(() => {
    const tab = [...document.querySelectorAll('[role="tab"]')].find((one) => one.textContent?.includes('Floor plan'));
    const box = tab.getBoundingClientRect();
    window.clickedBeneath = 0;
    tab.addEventListener('click', () => (window.clickedBeneath += 1));
    tab.addEventListener('pointerdown', () => (window.clickedBeneath += 1));
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, selected: tab.getAttribute('aria-selected') };
  });
  await page.mouse.click(point.x, point.y);
  await shut(page);
  const beneath = await page.evaluate(() => window.clickedBeneath);
  said(beneath === 0, `a click on the scrim closes it, and nothing beneath is clicked (${beneath} events reached the tab beneath)`);

  await page.click(button);
  await opened(page);
  await page.click('.mg-drawer-close');
  said(await shut(page), 'its close button closes it');

  // After a reload with it shut, the keyboard is on nothing.
  await page.click(button);
  await opened(page);
  await page.reload();
  await page.waitForSelector('.mg-rail');
  const resting = await page.evaluate((button) => ({ body: document.activeElement === document.body, button: document.activeElement === document.querySelector(button), drawer: Boolean(document.querySelector('.mg-drawer')) }), button);
  said(resting.body && !resting.button && !resting.drawer, 'after a reload it is shut and its button has no focus (no ring)');

  // At full it slides from its edge by default; reduced motion makes it instant; flat is solid.
  const tierTo = async (tier) => {
    await page.click(`.mg-segments button:has-text("${tier}")`);
    return page.evaluate(() => document.documentElement.dataset.tier);
  };
  said((await tierTo('full')) === 'full', 'the tier set to full');
  await page.keyboard.press('Alt+g');
  now = await drawer(page);
  said(now?.phase === 'entering' && /mg-presence-drawer mg-presence-at-left/.test(now.classes), `at full it slides in from the left by default (${now?.phase}, ${now?.classes.match(/mg-presence-[a-z-]+/g)?.join(' ')})`);
  await opened(page);
  now = await drawer(page);
  said(/blur/.test(now.filter) && !opaque(now.background), `at full it is frosted glass (${now.filter}, ${now.background})`);
  await page.keyboard.press('Escape');
  now = await drawer(page);
  said(now?.phase === 'leaving', `and slides out, kept in the page while it leaves (${now?.phase})`);
  await shut(page);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  await page.keyboard.press('Alt+g');
  now = await drawer(page);
  said(now?.phase === 'shown', `with reduced motion it opens at once (${now?.phase})`);
  await page.keyboard.press('Escape');
  said(!(await drawer(page)), 'and closes at once');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  said((await tierTo('flat')) === 'flat', 'the tier set to flat');
  await page.keyboard.press('Alt+g');
  now = await drawer(page);
  said(now?.phase === 'shown' && now.filter === 'none' && opaque(now.background), `at flat it is instant and solid (${now?.phase}, ${now?.filter}, ${now?.background})`);
  await page.keyboard.press('Escape');
  await shut(page);
  await tierTo('full');

  await page.setViewportSize({ width: 390, height: 800 });
  await page.keyboard.press('Alt+g');
  now = await drawer(page);
  said(now?.side === 'bottom' && /mg-presence-drawer mg-presence-at-bottom/.test(now.classes), `on a phone's width it comes up from the bottom (${now?.side})`);
  await page.keyboard.press('Escape');
  await shut(page);

  const missing = await unreachable(page);
  said(missing.length === 0, `every command has keys or is palette-only${missing.length ? `: ${missing.join(', ')}` : ''}`);
  await page.close();

  // The starter's menu.
  const starter = await fresh(browser, '/starter/');
  await starter.keyboard.press('Alt+m');
  await opened(starter);
  said((await drawer(starter)).inside, 'the starter: Alt+M opens its menu, and the keyboard goes in');
  await starter.keyboard.press('Escape');
  await shut(starter);
  await starter.click(button);
  await opened(starter);
  await starter.keyboard.press('Escape');
  await shut(starter);
  said(await activeIs(starter, button), 'the starter: its rail button opens it, and Esc gives the keyboard back to the button');
  await starter.click(button);
  await opened(starter);
  await starter.mouse.click(900, 400);
  said(await shut(starter), 'the starter: a click on the scrim closes it');
  const starterMissing = await unreachable(starter);
  said(starterMissing.length === 0, `the starter: every command has keys${starterMissing.length ? `: ${starterMissing.join(', ')}` : ''}`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('drawer'));
