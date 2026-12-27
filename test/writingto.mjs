// Whom a new conversation is to, as Mythwright's To draws it (gap 192), on the demo's Writing to in its grid iron look:
// the box 5 by 6 px in, a chip 24 px tall at 12.5 px on 18.125, everyone who may be chosen listed under the box with no
// popover, each line 28 px with what it is at 11 px on 15.95 in the faint ink; ↓ and Enter choose one, a press another,
// Backspace takes the last off, its × another; the shot `writing-to`.
//
//   node test/writingto.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('writingto', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="writing-to"]';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark', reducedMotion: 'reduce' });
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
  await palette('Open view: Writing to');
  await viewOpened(page);
  await page.waitForSelector(`${part} .mg-tagbox.is-people`);
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());

  const measure = () =>
    page.evaluate((part) => {
      const type = (el) => {
        const s = getComputedStyle(el);
        return { size: s.fontSize, line: s.lineHeight, colour: s.color };
      };
      const probe = document.createElement('span');
      probe.style.color = 'var(--mg-faint)';
      document.body.append(probe);
      const faint = getComputedStyle(probe).color;
      probe.remove();
      const box = document.querySelector(`${part} .mg-tagbox`);
      const chip = box.querySelector('.mg-tag');
      const lines = [...document.querySelectorAll(`${part} .mg-tagbox-offered > li`)];
      return {
        pad: getComputedStyle(box).padding,
        chips: [...box.querySelectorAll('.mg-tag')].map((one) => one.firstChild.textContent),
        chip: chip ? { height: chip.getBoundingClientRect().height, ...type(chip) } : null,
        offered: lines.map((one) => one.querySelector('.mg-tagbox-name').textContent),
        line: lines[0] ? { height: lines[0].getBoundingClientRect().height, size: getComputedStyle(lines[0]).fontSize } : null,
        kind: lines[0] ? { text: lines[0].querySelector('.mg-tagbox-kind')?.textContent, ...type(lines[0].querySelector('.mg-tagbox-kind')) } : null,
        faint,
        popover: Boolean(document.querySelector('.mg-listbox-pop')),
      };
    }, part);
  const at = await measure();
  said(at.pad === '5px 6px' && at.chips.join() === 'Rowan Hale', `the box ${at.pad} in, ${at.chips.join(', ')} chosen`);
  said(near(at.chip.height, 24, 0.1) && at.chip.size === '12.5px' && at.chip.line === '18.125px', `a chip ${at.chip.height} px tall at ${at.chip.size} on ${at.chip.line}`);
  said(at.offered.length === 5 && !at.popover && near(at.line.height, 28, 0.1) && at.line.size === '13px', `the ${at.offered.length} others listed under it with no popover, each line ${at.line.height} px at ${at.line.size}`);
  said(at.kind.text === 'agent' && at.kind.size === '11px' && at.kind.line === '15.95px' && at.kind.colour === at.faint, `what each is beside its name, "${at.kind.text}" at ${at.kind.size} on ${at.kind.line} in the faint ink`);

  const b = await page.locator(part).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'writing-to', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(640, Math.ceil(b.width)), height: Math.ceil(b.height) } });

  // ↓ and Enter, a press, Backspace and a ×.
  said(await page.locator(`${part} .mg-tag`).count() > 0 && !await page.locator(`${part} .mg-tag[data-tone]`).count(), 'a person’s tag stays plain');
  await page.focus(`${part} .mg-tagbox-input`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction((part) => document.querySelectorAll(`${part} .mg-tag`).length === 2, part);
  await page.click(`${part} .mg-tagbox-offered > li:has-text("Tess Arden")`);
  await page.waitForFunction((part) => document.querySelectorAll(`${part} .mg-tag`).length === 3, part);
  const chosen = (await measure()).chips.join(', ');
  said(chosen === 'Rowan Hale, Line Bot, Tess Arden', `↓ ↓ Enter chose the second offered and a press another (${chosen})`);
  await page.keyboard.press('Backspace');
  await page.click(`${part} .mg-tag button[aria-label="Remove Rowan Hale"]`);
  await page.waitForFunction((part) => document.querySelectorAll(`${part} .mg-tag`).length === 1, part);
  const left = await measure();
  said(left.chips.join() === 'Line Bot' && left.offered.length === 5, `Backspace took the last off and a × another, each listed again (${left.chips.join(', ')}; ${left.offered.length} offered)`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('writingto'));
