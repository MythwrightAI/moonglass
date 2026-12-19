// What three fresh writers of an app missed (moonglass-171), on the demo's Recipe: the line being run is marked in its code
// and stays in sight; a name and "are you sure?" are asked in a line of the app's code, the keyboard in the question and
// given back, its Remove plain at rest and in the error ink pointed at or with the keyboard; what is deleted for good asked with
// a red button (moonglass-242); and a legend beside a drawing of the app's own says what its colours are, and puts one away.
//
//   node test/asked.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('asked', said);
const browser = await launch();
const VIEW = '[data-view="recipe"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('recipe'));
  await page.waitForSelector(`${VIEW} .mg-legend`);
  await viewOpened(page, { letGo: true });
  const button = (name) => page.locator(`${VIEW} .demo-recipe-does button`, { hasText: name });
  const held = () => page.evaluate(() => document.activeElement?.textContent.trim() || document.activeElement?.tagName);
  const gone = () => page.waitForFunction(() => !document.querySelector('.mg-asked'), null, { timeout: 5000 });

  // The line being run.
  const marked = () =>
    page.evaluate((view) => {
      const line = document.querySelector(`${view} .mg-code-line[data-marked]`);
      return line && { number: line.querySelector('.mg-code-num').textContent.trim(), tinted: getComputedStyle(line).backgroundColor !== 'rgba(0, 0, 0, 0)', says: document.querySelector(`${view} .mg-code-marks`)?.textContent };
    }, VIEW);
  await button('Next step').click();
  const first = await marked();
  await button('Next step').click();
  await button('Next step').click();
  const third = await marked();
  said(first?.number === '2' && first.tinted && first.says === 'Being run: line 2.' && third?.number === '5', `the line being run is marked, and told in words (${first?.says} then ${third?.number})`);
  await page.mouse.move(1400, 880);
  await pictures.look(page, 'line-marked', { clip: await page.locator(`${VIEW} .mg-code`).boundingBox() });

  // A name.
  await button('Rename').click();
  await page.waitForSelector('.mg-asked [role="dialog"] input:focus');
  const before = await page.evaluate(() => { const box = document.activeElement; return box.value.slice(box.selectionStart, box.selectionEnd); });
  await page.keyboard.press('Delete');
  await page.keyboard.press('Enter');
  const empty = await page.locator('.mg-asked [role="dialog"]').innerText();
  await page.keyboard.type('Harbour blue');
  const cleared = !(await page.locator('.mg-asked [role="dialog"]').innerText()).includes('Write something');
  await page.evaluate(() => Promise.all(document.querySelector('.mg-asked').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => null))));
  await pictures.look(page, 'asked-words', { clip: await page.locator('.mg-asked [role="dialog"]').boundingBox() });
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-run-head`).textContent === 'Harbour blue', VIEW, { timeout: 5000 });
  await gone();
  said(before === 'A paint recipe' && empty.includes('Write something, or Cancel.') && cleared && (await held()) === 'Rename', `a name is asked with the old one chosen, an empty one is not taken, and the keyboard goes back (${before}, ${await held()})`);
  await button('Rename').click();
  await page.waitForSelector('.mg-asked [role="dialog"] input:focus');
  await page.keyboard.type('Never');
  await page.keyboard.press('Escape');
  await gone();
  const kept = await page.locator(`${VIEW} .demo-run-head`).first().innerText();
  said(kept === 'Harbour blue', `called off by Esc, nothing is renamed (${kept})`);

  // Whether it is sure.
  const steps = () => page.locator(`${VIEW} .mg-code textarea`).inputValue();
  await button('Remove the steps').click();
  await page.waitForSelector('.mg-asked .mg-button.danger:focus');
  await page.evaluate(() => Promise.all(document.querySelector('.mg-asked').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => null))));
  await pictures.look(page, 'asked-sure', { clip: await page.locator('.mg-asked [role="dialog"]').boundingBox() });
  // A button that removes is plain at rest, as Cancel beside it, and in the error ink only pointed at or with the keyboard
  // (decision 0190, gap 306).
  const inks = () =>
    page.evaluate(async () => {
      const sure = document.querySelector('.mg-asked .mg-button.danger');
      // What it eases to, once its edge and words have come there.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      await Promise.all(sure.getAnimations().map((one) => one.finished.catch(() => null)));
      const ink = (one) => { const s = getComputedStyle(one); return { edge: s.borderTopColor, ground: s.backgroundColor, words: s.color }; };
      const probe = document.createElement('i');
      probe.style.color = 'var(--mg-error)';
      document.body.append(probe);
      const error = getComputedStyle(probe).color;
      probe.remove();
      const cancel = [...document.querySelectorAll('.mg-asked .mg-button')].find((one) => one.textContent.trim() === 'Cancel');
      return { error, sure: ink(sure), cancel: ink(cancel), visible: sure.matches(':focus-visible') };
    });
  const plain = (at) => at.sure.edge === at.cancel.edge && at.sure.ground === at.cancel.ground && at.sure.words === at.cancel.words && at.sure.edge !== at.error && at.sure.words !== at.error;
  const red = (at) => at.sure.edge === at.error && at.sure.words === at.error;
  const rest = await inks();
  await page.locator('.mg-asked .mg-button.danger').hover();
  const pointed = await inks();
  await page.mouse.move(1400, 880);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.waitForSelector('.mg-asked .mg-button.danger:focus-visible');
  const keyed = await inks();
  said(!rest.visible && plain(rest), `Remove is plain at rest as Cancel is (its edge ${rest.sure.edge}, words ${rest.sure.words}, ground ${rest.sure.ground})`);
  said(red(pointed) && red(keyed) && keyed.sure.ground === rest.sure.ground, `its edge and words are in the error ink (${rest.error}) pointed at (${pointed.sure.edge}, ${pointed.sure.words}) and with the keyboard (${keyed.sure.edge}, ${keyed.sure.words}), on no ground of red`);
  await page.locator('.mg-asked button', { hasText: 'Cancel' }).click();
  await gone();
  const still = await steps();
  await button('Remove the steps').click();
  await page.waitForSelector('.mg-asked .mg-button.danger:focus');
  await page.keyboard.press('Enter');
  await gone();
  said(still.includes('heat 140') && (await steps()) === '', 'Cancel removes nothing, and Enter on the question does');

  // What is deleted for good (moonglass-242): red with white words in every look, the keyboard on Keep it.
  const forever = async () => {
    await page.evaluate(() => {
      window.askedForever = null;
      void window.moonglassParts.kit.askSure({ title: 'Delete this recipe?', says: 'It cannot be brought back.', does: 'Delete for good', forever: true }).then((yes) => (window.askedForever = yes));
    });
    await page.waitForFunction(() => document.activeElement?.closest('.mg-asked') && document.activeElement.textContent.trim() === 'Keep it', null, { timeout: 3000 }).catch(() => {});
    await page.evaluate(() => Promise.all(document.querySelector('.mg-asked').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => null))));
  };
  const answered = async () => (await gone(), page.evaluate(() => window.askedForever));
  const wore = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme ?? null, light: document.documentElement.hasAttribute('data-light') }));
  const wear = (theme, light) => page.evaluate(([theme, light]) => {
    if (theme === null) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    document.documentElement.toggleAttribute('data-light', light);
  }, [theme, light]);
  await forever();
  const on = await held();
  const buttons = await page.evaluate(() => [...document.querySelectorAll('.mg-asked .mg-button')].map((one) => one.textContent.trim()).join());
  const ratios = {};
  for (const theme of [null, 'calm', 'neutral', 'system', 'grid-iron', 'rose-pine', 'tokyo-midnight'])
    for (const light of [false, true]) {
      await wear(theme, light);
      ratios[`${theme ?? 'first'}${light ? ' light' : ''}`] = await page.evaluate(async () => {
        const one = document.querySelector('.mg-asked .mg-button.danger.filled');
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        await Promise.all(one.getAnimations().map((each) => each.finished.catch(() => null)));
        const pen = document.createElement('canvas').getContext('2d');
        const read = (colour) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = colour; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data]; };
        const lit = (of) => of.slice(0, 3).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, at) => sum + c * [0.2126, 0.7152, 0.0722][at], 0);
        const s = getComputedStyle(one);
        const [ground, words] = [read(s.backgroundColor), read(s.color)];
        return { ratio: Math.round(((lit(words) + 0.05) / (lit(ground) + 0.05)) * 100) / 100, red: ground[0] > ground[1] * 1.5 && ground[0] > ground[2] * 1.5, white: words.join() === '255,255,255,255' };
      });
      if (theme === 'grid-iron') await pictures.look(page, `asked-forever${light ? '-light' : ''}`, { clip: await page.locator('.mg-asked [role="dialog"]').boundingBox() });
    }
  await wear(wore.theme, wore.light);
  said(on === 'Keep it' && buttons === 'Keep it,Delete for good', `what is deleted for good is asked with two buttons, the keyboard on Keep it (${buttons}; ${on})`);
  said(Object.values(ratios).every((one) => one.red && one.white && one.ratio >= 4.5), `its button is red with white words that can be read in every look (${Object.entries(ratios).map(([name, one]) => `${name} ${one.ratio}`).join(', ')})`);
  await page.keyboard.press('Enter');
  const tooSoon = await answered();
  await forever();
  await page.keyboard.press('Escape');
  const escaped = await answered();
  await forever();
  await page.keyboard.press('Tab');
  const to = await held();
  await page.keyboard.press('Enter');
  const meant = await answered();
  said(tooSoon === false && escaped === false && to === 'Delete for good' && meant === true, `Enter at once and Esc keep it, Tab and Enter delete it (${tooSoon}, ${escaped}, ${meant})`);

  // What the colours are.
  const strip = () => page.evaluate((view) => [...document.querySelectorAll(`${view} .demo-recipe-strip i`)].map((one) => getComputedStyle(one).backgroundColor), VIEW);
  const colours = await strip();
  const marks = await page.evaluate((view) => Object.fromEntries([...document.querySelectorAll(`${view} .mg-legend-item`)].map((one) => [one.querySelector('.mg-legend-name').textContent, getComputedStyle(one.querySelector('.mg-legend-mark')).backgroundColor])), VIEW);
  said(colours[0] === marks.Warming && colours[2] === marks['Too hot'] && new Set(Object.values(marks)).size === 4, `the legend's marks are the drawing's colours (${Object.keys(marks).join(', ')})`);
  await page.locator(`${VIEW} .mg-legend-item`, { hasText: 'Drying' }).click();
  const put = await strip();
  const pressed = await page.locator(`${VIEW} .mg-legend-item`, { hasText: 'Drying' }).getAttribute('aria-pressed');
  said(pressed === 'false' && put[1] === 'rgba(0, 0, 0, 0)' && put[3] === put[1] && put[0] === colours[0], 'a press on one puts its part of the drawing away, and no other');
  await page.mouse.move(1400, 880);
  await page.evaluate(() => document.activeElement.blur());
  await pictures.look(page, 'legend', { clip: await page.locator(`${VIEW} .mg-legend`).boundingBox() });
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('asked'));
