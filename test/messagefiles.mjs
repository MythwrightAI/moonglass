// A message's files as Mythwright's channels draw them (gap 203), on the demo's Message files in its grid iron look:
// a picture drawn as itself (240 by 160 inside a 1 px line, so 242 by 162), a file a chip 30 px tall at 12.5 px with its
// paper clip, name and size, 8 px apart, Add to project… beside it; the picture pressed opens the viewer's plain look,
// 620 px wide 12vh down, the picture over a line 28 px tall of its name in bold, its size in the faint ink at 13 px,
// Add to project… and Save a copy of it; Esc gives the keyboard back; the chip opened by Enter; Add to project… in the
// line. Its shot `message-files`.
//
//   node test/messagefiles.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
import { tabRound } from './tabround.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('messagefiles', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-smallparts';
const part = `${view} [data-part="message-files"]`;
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
  await palette('Open view: Message files');
  await viewOpened(page);
  await page.waitForFunction((part) => {
    const img = document.querySelector(`${part} .mg-attachment-picture img`);
    return img?.complete && img.naturalWidth > 0;
  }, part);
  // The view gives the keyboard to what it holds a frame or so after it opens: let that come, then let it go.
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());

  const at = await page.evaluate((part) => {
    const box = (el) => el.getBoundingClientRect();
    const type = (el) => {
      const s = getComputedStyle(el);
      return { size: s.fontSize, line: s.lineHeight, colour: s.color, weight: s.fontWeight };
    };
    const probe = (colour) => {
      const one = document.createElement('span');
      one.style.color = colour;
      document.body.append(one);
      const got = getComputedStyle(one).color;
      one.remove();
      return got;
    };
    const picture = document.querySelector(`${part} .mg-attachment-picture`);
    const chip = document.querySelector(`${part} .mg-attachment-copy .mg-attachment`);
    const act = document.querySelector(`${part} .mg-attachment-copy .mg-attachment-act`);
    const clip = chip.querySelector('.mg-icon');
    return {
      picture: { width: box(picture).width, height: box(picture).height, words: picture.textContent.trim() },
      chip: { width: box(chip).width, height: box(chip).height, left: box(chip).left, top: box(chip).top },
      gap: box(chip).left - box(picture).right,
      act: { text: act?.textContent, left: act ? box(act).left - box(chip).right : -1 },
      clip: clip ? { width: box(clip).width, colour: getComputedStyle(clip).color } : null,
      name: type(chip.querySelector('.mg-attachment-name')),
      size: type(chip.querySelector('.mg-attachment-size')),
      faint: probe('var(--mg-faint)'),
      line: probe('var(--mg-line)'),
      edge: getComputedStyle(chip).borderTopColor,
    };
  }, part);
  said(near(at.picture.width, 242, 0.1) && near(at.picture.height, 162, 0.1) && at.picture.words === '', `a picture is drawn as itself, ${at.picture.width} by ${at.picture.height} px with no words`);
  said(near(at.chip.height, 30, 0.1) && near(at.gap, 8, 0.1), `a file is a chip ${at.chip.height} px tall, ${at.gap} px after the picture`);
  said(at.name.size === '12.5px' && at.name.line === '18.125px' && at.size.size === '12.5px' && at.size.colour === at.faint, `its name at ${at.name.size} on ${at.name.line}, its size at ${at.size.size} in the faint ink`);
  said(at.clip && near(at.clip.width, 14, 0.1) && at.clip.colour === at.faint && at.edge === at.line, `a paper clip ${at.clip?.width} px before them, faint, the chip edged in the line's colour`);
  said(at.act.text === 'Add to project…' && near(at.act.left, 6, 0.1), `Add to project… ${at.act.left} px beside the chip`);

  const b = await page.locator(part).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'message-files', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(700, Math.ceil(b.width)), height: Math.ceil(b.height) } });

  // The picture pressed: the viewer's plain look near the top.
  await page.click(`${part} .mg-attachment-picture .mg-attachment-open`);
  await page.waitForSelector('.mg-viewer.is-plain .mg-viewer-picture-plain');
  await page.waitForFunction(() => document.querySelector('.mg-viewer.is-plain')?.contains(document.activeElement));
  const plain = await page.evaluate(() => {
    const viewer = document.querySelector('.mg-viewer.is-plain');
    const line = viewer.querySelector('.mg-viewer-line');
    const said = getComputedStyle(viewer.querySelector('.mg-viewer-said'));
    const name = getComputedStyle(viewer.querySelector('.mg-viewer-name'));
    const box = viewer.getBoundingClientRect();
    return {
      width: box.width,
      top: box.top,
      height: innerHeight,
      line: line.getBoundingClientRect().height,
      said: { size: said.fontSize, line: said.lineHeight },
      name: name.fontWeight,
      words: [...line.querySelectorAll('button, a')].map((one) => one.textContent),
      head: Boolean(viewer.querySelector('.mg-viewer-head, .mg-viewer-strip')),
    };
  });
  said(near(plain.width, 620, 0.1) && near(plain.top, plain.height * 0.12, 1), `the picture opens in a plain viewer ${plain.width} px wide, ${plain.top} px down (12vh)`);
  said(near(plain.line, 28, 0.1) && plain.said.size === '13px' && plain.said.line === '18.85px' && plain.name === '700', `under it a line ${plain.line} px tall, the name bold and the size at ${plain.said.size} on ${plain.said.line}`);
  said(plain.words.join(' | ') === 'Add to project… | Save a copy of it' && !plain.head, `the line offers ${plain.words.join(' and ')}, with no head or strip`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-viewer', { state: 'detached' });
  // By the keys: the picture given the keyboard, Enter, then Esc gives it back.
  await page.focus(`${part} .mg-attachment-open[aria-label="View paint-booth.png"]`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.mg-viewer.is-plain')?.contains(document.activeElement));
  const round = await tabRound(page, '.mg-viewer.is-plain', 8);
  said(round.out.length === 0, `Tab and Shift+Tab go round inside the plain look (${round.left})`);
  await page.focus('.mg-viewer.is-plain');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-viewer', { state: 'detached' });
  // The keyboard is given back as the viewer's effect is let go, a frame after it leaves the page.
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'View paint-booth.png', null, { timeout: 2000 }).catch(() => {});
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? `${document.activeElement?.tagName}.${document.activeElement?.className}`);
  said(back === 'View paint-booth.png', `Esc closes it, and opened by Enter the keyboard goes back to the picture (${back})`);

  // The chip by Enter, and Add to project… in the plain line.
  await page.focus(`${part} .mg-attachment-open[aria-label="View booth-notes.txt"]`);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-viewer.is-plain .mg-viewer-text');
  await page.click('.mg-viewer.is-plain .mg-viewer-act');
  await page.waitForSelector('.mg-viewer', { state: 'detached' });
  await page.waitForSelector('.mg-toast:has-text("booth-notes.txt added to body-line")');
  const note = await page.evaluate((part) => document.querySelector(`${part} .mg-attachment-open[aria-label="View booth-notes.txt"] .mg-attachment-size`)?.textContent, part);
  said(note === 'body-line/files/booth-notes.txt', `the chip opened by Enter, Add to project… in its line adds it, and the chip says where it is (${note})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('messagefiles'));
