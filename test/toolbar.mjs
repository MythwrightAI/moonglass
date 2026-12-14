// The composer's formatting toolbar, drawn flush (decision 0080, gap 16), on the demo's Guide (Alt+Shift+G): the tools
// over the words with no box round the composer; Bold by its key and by a press, wrapping and unwrapping what is chosen;
// a list begun on the line; a narrow row keeping Bold, Link and the list and folding the rest under "…", which offers them
// in the bar's order by the keys, Esc giving the keyboard back; a comment sent by Enter. Its shot `composer-tools` is
// held to a baseline.
//
//   node test/toolbar.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('toolbar', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+G');
  const box = '.mg-view:not([hidden]) .demo-guide-comment';
  await page.waitForSelector(`${box} .mg-composer-tools`);
  const field = `${box} .mg-composer-field`;
  const value = () => page.evaluate((field) => document.querySelector(field).value, field);
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

  const laid = await page.evaluate((box) => {
    const composer = document.querySelector(`${box} .mg-composer`);
    const row = composer.querySelector('.mg-composer-row');
    const tools = composer.querySelector('.mg-composer-tools');
    return {
      look: composer.dataset.look,
      ground: getComputedStyle(row).backgroundColor,
      over: tools.getBoundingClientRect().bottom <= composer.querySelector('.mg-composer-field').getBoundingClientRect().top + 1,
      tools: [...tools.querySelectorAll('.mg-composer-tool')].map((one) => one.getAttribute('aria-label')),
      more: tools.querySelector('.mg-composer-more') !== null,
    };
  }, box);
  said(laid.look === 'flush' && laid.ground === 'rgba(0, 0, 0, 0)' && laid.over && laid.tools.length === 9 && !laid.more, `drawn flush with no ground of its own, the tools over the words, all nine with room (${laid.tools.join(', ')})`);

  // Bold by its key and by a press; a list begun on the line.
  await page.locator(field).click();
  await page.keyboard.type('hello');
  await page.keyboard.press(`${mod}+a`);
  await page.keyboard.press(`${mod}+b`);
  const bolded = await value();
  await page.locator(`${box} [data-tool="bold"]`).click();
  const unbolded = await value();
  await page.locator(`${box} [data-tool="bullets"]`).click();
  const listed = await value();
  const kept = await page.evaluate((field) => document.activeElement === document.querySelector(field), field);
  said(bolded === '**hello**' && unbolded === 'hello' && listed === '- hello' && kept, `Bold by its key (${bolded}) and undone by a press (${unbolded}); a list begun on the line (${listed}); the keyboard kept in the words`);

  // A narrow row: Bold, Link and the list stay, the rest under "…", offered in the bar's order by the keys.
  await page.evaluate((box) => (document.querySelector(box).style.width = '190px'), box);
  await page.waitForSelector(`${box} .mg-composer-more`, { timeout: 3000 }).catch(() => {});
  const narrow = await page.evaluate((box) => {
    const tools = document.querySelector(`${box} .mg-composer-tools`);
    const right = Math.max(...[...tools.children].map((one) => one.getBoundingClientRect().right));
    return { kept: [...tools.querySelectorAll('.mg-composer-tool:not(.mg-composer-more)')].map((one) => one.dataset.tool), inside: right <= tools.getBoundingClientRect().right + 0.5 };
  }, box);
  await page.locator(`${box} .mg-composer-more`).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${box} .mg-composer-more-menu [role="menuitem"]`, { timeout: 3000 }).catch(() => {});
  const offered = await page.evaluate((box) => [...document.querySelectorAll(`${box} .mg-composer-more-menu [role="menuitem"]`)].map((one) => one.textContent), box);
  await page.keyboard.press('Escape');
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await page.locator(field).click();
  await page.keyboard.press(`${mod}+a`);
  await page.locator(`${box} .mg-composer-more`).click();
  await page.waitForSelector(`${box} .mg-composer-more-menu [role="menuitem"]`, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForFunction((field) => document.querySelector(field).value.includes('~~'), field, { timeout: 3000 }).catch(() => {});
  const struck = await value();
  said(narrow.kept.includes('bold') && narrow.kept.includes('link') && narrow.kept.includes('bullets') && narrow.kept.length < 9 && narrow.inside, `a narrow row keeps ${narrow.kept.join(', ')} on one line, inside it`);
  said(offered[0] === 'Italic' || offered[0] === 'Struck through', `"…" offers the rest in the bar's order (${offered.join(', ')}), by the keys`);
  said(back === 'More formatting' && struck === '~~- hello~~', `Esc gives the keyboard back to "…"; a tool from it used on the words (${struck})`);

  await page.evaluate((box) => (document.querySelector(box).style.width = ''), box);
  // The tool gives the words the keyboard back a frame after it writes them: waited for, or the blur below comes first
  // and the words take the keyboard (and draw their choice) again before the shot.
  await page.waitForFunction((field) => document.activeElement === document.querySelector(field), field, { timeout: 3000 }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'composer-tools', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Sent by Enter.
  await page.locator(field).click();
  await page.keyboard.press('Enter');
  const sent = await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Commented: ~~- hello~~')), null, { timeout: 3000 }).then(() => true, () => false);
  said(sent && (await value()) === '', 'a comment sent by Enter, the words gone');

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('toolbar'));
