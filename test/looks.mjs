// Mythwright's client's looks (decision 0061), on the demo: grid iron, rosé pine and tokyo midnight chosen from the
// palette, each light where the person says light and never a look with no light variant; the look's words worn
// through the tokens: the size of text, rows laid out by number as tall as the stylesheet draws them and the table's
// window covering what is in sight, the density, corners from square to round and the letters; the Help dialog's look
// settings chosen by pointer. Its shots are held to baselines.
//
//   node test/looks.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { checkStripes } from './stripes.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('looks', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const root = () =>
    page.evaluate(() => {
      const html = document.documentElement;
      const style = getComputedStyle(html);
      const button = [...document.querySelectorAll('.mg-control.mg-button')].find((one) => one.getBoundingClientRect().height > 0);
      const box = button?.getBoundingClientRect();
      // Whether the button's line is centred: its padding the same above and below, and the room between just the line.
      const own = button && getComputedStyle(button);
      const off = own && box ? Math.abs(parseFloat(own.paddingTop) - parseFloat(own.paddingBottom)) + Math.abs(box.height - 2 * parseFloat(own.borderTopWidth) - parseFloat(own.paddingTop) - parseFloat(own.paddingBottom) - parseFloat(own.lineHeight)) : NaN;
      return { theme: html.dataset.theme, light: html.dataset.light ?? null, bg: style.backgroundColor, font: style.fontFamily, size: style.getPropertyValue('--mg-size').trim(), line: style.lineHeight, button: box?.height ?? 0, off };
    });
  // A command from the palette, by its name, as a person runs it.
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 }).catch(() => {});
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 }).catch(() => {});
  };
  const waitTheme = (theme, light) => page.waitForFunction(([theme, light]) => document.documentElement.dataset.theme === theme && (document.documentElement.dataset.light ?? null) === light, [theme, light], { timeout: 5000 }).catch(() => {});

  // The looks from the palette: each its own ground, light where said, and a look with no light variant stays dark.
  await palette('Look: grid-iron');
  await waitTheme('grid-iron', null);
  const iron = await root();
  await palette('Theme: light');
  await waitTheme('grid-iron', 'true');
  const ironLight = await root();
  await palette('Look: moon');
  await waitTheme('moon', 'true');
  const moonLight = await root();
  await palette('Look: rose-pine');
  await waitTheme('rose-pine', 'true');
  const dawn = await root();
  await palette('Theme: dark');
  await waitTheme('rose-pine', null);
  const pine = await root();
  said(iron.bg === 'rgb(12, 12, 12)' && ironLight.bg === 'rgb(241, 241, 241)' && dawn.bg === 'rgb(250, 244, 237)' && pine.bg === 'rgb(25, 23, 36)', `the looks wear Mythwright's grounds, dark and light (${iron.bg}, ${ironLight.bg}, ${dawn.bg}, ${pine.bg})`);
  said(moonLight.light === 'true' && moonLight.bg === 'rgb(238, 242, 251)', `moon glass's own look has its light variant too (${moonLight.bg})`);
  // The look's text and buttons (decision 0072): Mythwright's at 1.45 and 28 px, words centred; the kit's own as before.
  said(iron.line === '18.85px' && iron.button === 28 && Math.abs(iron.off) <= 0.5 && moonLight.line === 'normal' && moonLight.button === 34, `Mythwright's look writes its lines at 1.45 (${iron.line}) and its buttons ${iron.button} px, its line centred (${iron.off.toFixed(2)} px off); the kit's own look ${moonLight.line} and ${moonLight.button} px`);
  // A primary button (gap 40): the look's accent and the ink on it, at the look's control height.
  const primary = () =>
    page.evaluate(() => {
      const button = document.createElement('button');
      button.className = 'mg-control mg-button primary';
      button.textContent = 'Send';
      document.body.append(button);
      const style = getComputedStyle(button);
      const probe = document.createElement('span');
      document.body.append(probe);
      probe.style.color = 'var(--mg-accent)';
      const accent = getComputedStyle(probe).color;
      probe.style.color = 'var(--mg-accent-ink)';
      const onAccent = getComputedStyle(probe).color;
      probe.remove();
      const said = { ground: style.backgroundColor, ink: style.color, height: button.getBoundingClientRect().height, accent, onAccent };
      button.remove();
      return said;
    });
  const ironPrimary = await primary();
  said(ironPrimary.ground === ironPrimary.accent && ironPrimary.ink === ironPrimary.onAccent && ironPrimary.ground !== ironPrimary.ink && ironPrimary.height === 28, `a primary button wears the look's accent and the ink on it (${ironPrimary.ground}, ${ironPrimary.ink}) at its control height (${ironPrimary.height} px)`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ line: 1.3, 'button-height': 30 }));
  const tokened = await root();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ line: 0, 'button-height': 34 }));
  const fontOwn = await root();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'least-words': 0 }, { whole: true }));
  const unsaid = await root();
  said(tokened.line === '16.9px' && tokened.button === 30 && Math.abs(tokened.off) <= 0.5 && fontOwn.line === 'normal' && unsaid.line === '18.85px' && unsaid.button === 28, `an app's tokens lie over the look (${tokened.line}, ${tokened.button} px, then 0 as the font's own: ${fontOwn.line}), and taken off the look's stand again (${unsaid.line}, ${unsaid.button} px)`);
  // As the system says: the system's light followed while the page is open, and its dark.
  await palette('Theme: follow the system');
  await page.emulateMedia({ colorScheme: 'light' });
  await waitTheme('rose-pine', 'true');
  const system = await root();
  await page.emulateMedia({ colorScheme: 'dark' });
  await waitTheme('rose-pine', null);
  said(system.light === 'true' && (await root()).light === null, 'following the system, the page turns light and dark with it while open');

  // The Parts table: rows as tall as the look draws them, laid out by the same number, the window covering the view.
  await page.click('[role="tab"]:has-text("Parts")');
  const table = '[data-view="parts"] .mg-table';
  await page.waitForSelector(`${table} .mg-row`);
  await checkStripes(page, `${table} .mg-row`, said);
  const rows = (expected) =>
    page.waitForFunction(
      ([table, expected]) => {
        const box = document.querySelector(table);
        const all = [...box.querySelectorAll('.mg-row')];
        const one = all.find((row) => row.getAttribute('aria-rowindex') === '3');
        return one && Math.round(one.getBoundingClientRect().height) === expected;
      },
      [table, expected],
      { timeout: 5000 },
    ).catch(() => {});
  const measured = () =>
    page.evaluate((table) => {
      const box = document.querySelector(table);
      const at = (index) => box.querySelector(`.mg-row[aria-rowindex="${index + 2}"]`);
      const top = (index) => at(index)?.getBoundingClientRect().top ?? NaN;
      const drawn = [...box.querySelectorAll('.mg-row')].map((row) => row.getBoundingClientRect());
      const view = box.getBoundingClientRect();
      return {
        height: at(1)?.getBoundingClientRect().height,
        step: top(2) - top(1),
        head: getComputedStyle(box.querySelector('.mg-table-head')).fontSize,
        headHeight: box.querySelector('.mg-table-head').getBoundingClientRect().height,
      };
    }, table);
  const usual = await measured();
  await palette('Look size: largest');
  await palette('Look density: compact');
  await rows(27);
  const scaled = await measured();
  said(usual.height === 28 && usual.step === 28 && usual.head === '11px', `as usual a row is 28 px, laid out 28 apart, its head 11 px (${usual.height}, ${usual.step}, ${usual.head})`);
  said(scaled.height === 27 && scaled.step === 27 && scaled.headHeight === 27 && scaled.head === '13.2px', `largest and compact: a row 27 px tall and 27 apart, the head 13.2 px type and ${scaled.headHeight} px tall (${scaled.height}, ${scaled.step}, ${scaled.head})`);

  // The Ledger, a million rows read a page at a time: scrolled a thousand rows down, the row there is the one at the
  // top under the head, and the rows drawn reach past the foot of the view.
  await page.keyboard.press('Alt+j');
  const ledger = '[aria-label="Ledger"]';
  await page.waitForSelector(`${ledger} .mg-row`);
  // Scrolled once the source has said how many rows there are: before, the table is too short to scroll so far.
  await page.waitForFunction((ledger) => document.querySelector(ledger).scrollHeight > 27 * 2000, ledger, { timeout: 5000 }).catch(() => {});
  await page.evaluate((ledger) => (document.querySelector(ledger).scrollTop = 27 * 1000), ledger);
  await page.waitForFunction((ledger) => document.querySelector(`${ledger} .mg-row[aria-rowindex="1002"]`), ledger, { timeout: 5000 }).catch(() => {});
  await page.waitForSelector(`${ledger} .mg-row[aria-rowindex="1003"]:not(.mg-row-loading)`);
  const stripes = await page.locator(`${ledger} .mg-row:not(.mg-row-loading)`).evaluateAll((rows) =>
    rows.every((row) => row.hasAttribute('data-stripe') === (Number(row.getAttribute('aria-rowindex')) % 2 === 1)));
  said(stripes, 'a thousand rows down, each stripe still follows its place in the Ledger');
  const far = await page.evaluate((ledger) => {
    const box = document.querySelector(ledger);
    const view = box.getBoundingClientRect();
    const head = box.querySelector('.mg-table-head').getBoundingClientRect().bottom;
    const drawn = [...box.querySelectorAll('.mg-row')].map((row) => row.getBoundingClientRect().bottom);
    const indices = [...box.querySelectorAll('.mg-row')].map((row) => Number(row.getAttribute('aria-rowindex')));
    return { top: (box.querySelector('.mg-row[aria-rowindex="1002"]')?.getBoundingClientRect().top ?? NaN) - head, past: Math.max(...drawn) - view.bottom, at: `${box.scrollTop}, rows ${Math.min(...indices)} to ${Math.max(...indices)}` };
  }, ledger);
  said(Math.abs(far.top) < 1 && far.past >= 0, `a thousand rows down the Ledger, the thousandth row stands under the head (${far.top.toFixed(1)} px off) and the rows drawn reach past the view (${far.past.toFixed(0)} px; ${far.at})`);

  // Corners: square, nearly square as usual, and round (Mythwright's own 7 px); the letters as a stack.
  // A box drawn with the kit's radius token.
  const corner = () =>
    page.evaluate(() => {
      const one = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'border-radius: var(--mg-radius); width: 20px; height: 20px' }));
      const radius = getComputedStyle(one).borderTopLeftRadius;
      one.remove();
      return radius;
    });
  await palette('Look corners: square');
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-round').trim() === '0', null, { timeout: 5000 }).catch(() => {});
  const square = await corner();
  await palette('Look corners: round');
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-round').trim() === '3.5', null, { timeout: 5000 }).catch(() => {});
  const round = await corner();
  await palette('Look corners: nearly square');
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-round').trim() === '1', null, { timeout: 5000 }).catch(() => {});
  const usualCorner = await corner();
  await palette('Look letters: monospace');
  await page.waitForFunction(() => getComputedStyle(document.documentElement).fontFamily.includes('monospace'), null, { timeout: 5000 }).catch(() => {});
  const mono = await root();
  await palette('Look letters: the usual');
  await page.waitForFunction(() => !getComputedStyle(document.documentElement).fontFamily.includes('monospace'), null, { timeout: 5000 }).catch(() => {});
  const back = await root();
  said(square === '0px' && round === '7px' && usualCorner === '2px', `corners square, round and nearly square (${square}, ${round}, ${usualCorner})`);
  said(mono.font.includes('monospace') && /^"?Inter/.test(back.font), `the letters worn as a stack and put back (${mono.font.slice(0, 24)}…, then ${back.font.slice(0, 24)}…)`);

  // Back to the top, for the pictures.
  await page.evaluate((ledger) => (document.querySelector(ledger).scrollTop = 0), ledger);
  await page.waitForFunction((ledger) => document.querySelector(`${ledger} .mg-row[aria-rowindex="2"]:not(.mg-row-loading)`), ledger, { timeout: 5000 }).catch(() => {});

  // Help and settings: the look's settings by pointer, roomy rows 35 px tall.
  await page.keyboard.press('F1');
  await page.waitForSelector('.mg-dialog .mg-look-settings');
  const listed = await page.evaluate(() => [...document.querySelectorAll('.mg-dialog .mg-look-settings .mg-look-label')].map((one) => one.textContent));
  await page.click('.mg-dialog .mg-look-settings [role="radiogroup"][aria-label="Density"] [role="radio"]:has-text("Roomy")');
  await page.click('.mg-dialog .mg-look-settings [role="radiogroup"][aria-label="Size"] [role="radio"]:has-text("Balanced")');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached', timeout: 3000 });
  await rows(35);
  const roomy = await measured();
  said(listed.join('|') === 'Light or dark|Letters|Size|Density|Corners' && roomy.height === 35 && roomy.step === 35, `Help lists the look's settings (${listed.join(', ')}), and Roomy makes a row 35 px (${roomy.height})`);

  // The pictures: rosé pine dark and roomy, then grid iron light at a larger size.
  await page.mouse.move(700, 840);
  await pictures.look(page, 'looks-rose-pine', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await palette('Look: grid-iron');
  await palette('Theme: light');
  await palette('Look density: balanced');
  await palette('Look size: larger');
  await waitTheme('grid-iron', 'true');
  await rows(31);
  await page.mouse.move(700, 840);
  await pictures.look(page, 'looks-grid-iron-light', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);

  // A look whose sheet is not on the page (moonglass-164): said once in the console, with the sheet to import, where it
  // was drawn in another's colours with nothing said; one that is there is not spoken of.
  const bare = await browser.newPage({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark' });
  const told = [];
  bare.on('console', (one) => one.type() === 'error' && told.push(one.text()));
  let without = 0;
  await bare.route('**/*.css', async (route) => {
    const answer = await route.fetch();
    const css = await answer.text();
    without += css.split(/--mg-worn:\s*calm/).length - 1;
    await route.fulfill({ response: answer, body: css.replace(/--mg-worn:\s*calm;?/g, '') });
  });
  await bare.goto(`${address}/?still&tier=full`);
  await waitForBadge(bare, '.line-badge');
  const worn = async (look) => {
    await bare.evaluate((look) => window.moonglassDemo.app.run(`theme.${look}`), look);
    await bare.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  };
  await worn('neutral');
  const quiet = told.filter((one) => one.startsWith('The look')).length;
  await worn('calm');
  const loud = told.filter((one) => one.startsWith('The look'));
  said(without === 1 && quiet === 0 && loud.length === 1 && /^The look calm .*looks\/calm\.css/.test(loud[0]), `a look whose sheet is not on the page is said, one that is there is not ("${(loud[0] ?? 'nothing').slice(0, 90)}")`);
  await bare.close();

} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('looks'));
