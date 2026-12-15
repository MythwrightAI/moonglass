// A design token's value drawn by its kind, as Mythwright's tokens table draws it (gap 130), on the demo's Design tokens
// in its grid iron look: each value a line 28 px tall at least, 2 by 6 px in, its sample 8 px before its words in the
// monospace at 12 px; a colour's 16 px swatch, a length's bar 6 px tall as long as the length, none for a page's width,
// a radius's 14 px corner, a family and a weight in themselves, a type style's sample over what it comes to, a shadow on
// a 16 px square, a curve of 18; a reference a chip naming the token; Dark said only where it differs; a Light value
// pressed and by the keys. Its shot `token-values`.
//
//   node test/designtokens.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('designtokens', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .demo-tokens';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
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
  await palette('Open view: Design tokens');
  await viewOpened(page);
  await page.waitForSelector(`${body} .mg-token-value`);

  const read = (token, mode = 1) =>
    page.evaluate(
      ({ body, token, mode }) => {
        const row = [...document.querySelectorAll(`${body} tbody tr`)].find((one) => one.cells[0].textContent === token);
        const value = row.cells[mode].querySelector('.mg-token-value');
        if (!value) return { none: row.cells[mode].textContent };
        const box = value.getBoundingClientRect();
        const at = getComputedStyle(value);
        const first = value.firstElementChild;
        const words = value.querySelector('.mg-token-text, .mg-token-ref');
        const part = (selector) => {
          const one = value.querySelector(selector);
          if (!one) return null;
          const b = one.getBoundingClientRect();
          const s = getComputedStyle(one);
          return { width: b.width, height: b.height, background: s.backgroundColor, shadow: s.boxShadow, corner: s.borderTopLeftRadius, border: s.borderTopWidth, size: s.fontSize, family: s.fontFamily, weight: s.fontWeight, padding: s.padding, text: one.textContent };
        };
        return {
          tag: value.tagName,
          height: box.height,
          padding: at.padding,
          gap: words && first !== words ? words.getBoundingClientRect().x - first.getBoundingClientRect().right : null,
          text: part('.mg-token-text'),
          ref: part('.mg-token-ref'),
          swatch: part('.mg-token-swatch'),
          bar: part('.mg-token-bar'),
          corner: part('.mg-token-corner'),
          shadow: part('.mg-token-shadow'),
          curve: part('.mg-token-curve'),
          path: value.querySelector('.mg-token-curve path')?.getAttribute('d') ?? null,
          sample: part('.mg-token-sample'),
          says: part('.mg-token-says'),
        };
      },
      { body, token, mode },
    );

  const accent = await read('color.accent');
  said(accent.tag === 'BUTTON' && near(accent.height, 28) && accent.padding === '2px 6px' && near(accent.swatch.width, 16) && near(accent.swatch.height, 16) && accent.swatch.background === 'rgb(217, 72, 15)' && near(accent.gap, 8) && accent.text.size === '12px' && /mono|Consolas|Cascadia/i.test(accent.text.family), `a colour is a ${accent.swatch.width} px swatch in it ${accent.gap} px before its words at ${accent.text.size} in the monospace, the value ${accent.height} px tall, ${accent.padding} in`);
  const button = await read('color.button');
  said(button.ref?.text === 'accent' && button.ref.size === '12px' && button.ref.padding === '1px 7px' && !button.text && button.swatch, `a value pointing at another token is a chip naming it (${button.ref?.text}), ${button.ref?.padding} in, its swatch kept`);
  const [two, six, wide] = [await read('space.2'), await read('space.6'), await read('width.page')];
  said(near(two.bar.width, 8) && near(six.bar.width, 24) && near(two.bar.height, 6) && wide.bar === null && wide.text.text === '1200px', `a length is a bar 6 px tall as long as it (${two.bar.width} and ${six.bar.width} px), and a page's width only its words`);
  const corner = await read('radius.small');
  const large = await read('radius.card');
  said(near(corner.corner.width, 14) && corner.corner.corner === '4px' && corner.corner.border === '2px' && large.ref?.text === 'large' && large.corner.corner === '12px', `a radius is a 14 px corner rounded by it (${corner.corner.corner}), a reference's corner its own (${large.corner.corner})`);
  const [font, bold] = [await read('font.body'), await read('font.bold')];
  said(/Georgia/.test(font.text.family) && bold.text.weight === '700', `a family is written in itself (${font.text.family}) and a weight at itself (${bold.text.weight})`);
  const type = await read('type.heading');
  said(type.sample.size === '20px' && type.sample.weight === '650' && type.sample.text === 'Heading' && type.says.size === '11px' && type.says.text === 'Georgia 20/28 650', `a type style is its sample at ${type.sample.size} and ${type.sample.weight} over what it comes to at ${type.says.size}`);
  const shadow = await read('shadow.raised');
  said(near(shadow.shadow.width, 16) && shadow.shadow.shadow.includes('6px') && shadow.text.text === '0 2 6 · black 35%', `a shadow is cast by a ${shadow.shadow.width} px square (${shadow.shadow.shadow}) beside its words`);
  const curve = await read('motion.ease');
  said(near(curve.curve.width, 18) && curve.path === 'M0 1C0.2 1 0 0 1 0', `a curve is drawn ${curve.curve.width} px wide (${curve.path})`);
  const same = await read('space.2', 2);
  const darker = await read('color.accent', 2);
  said(same.none === '—' && darker.tag === 'SPAN' && darker.swatch.background === 'rgb(255, 138, 61)', 'Dark says only where it differs, the rest a dash, and is read only here');

  await page.mouse.move(1590, 990);
  await pictures.look(page, 'token-values', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  await page.click(`${body} .mg-token-value[aria-label="color.ink in Light"]`);
  await page.waitForSelector('.mg-toast:has-text("color.ink in Light: written in place")');
  await page.focus(`${body} .mg-token-value[aria-label="space.6 in Light"]`);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-toast:has-text("space.6 in Light: written in place")');
  said(true, 'a Light value is pressed, and by Enter, to be written in place');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('designtokens'));
