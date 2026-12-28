// A picture is whole under an app's solid bar (moonglass-396, 398): a fixed, opaque bar right across the window, and
// every pixel not under it compared with a screenshot taken without it, none more than 1 apart in a channel. Where
// Chromium draws WebGL2 without a graphics card, launched with no flag, what lies mirrored to the bar was left undrawn.

import { mkdir, writeFile } from 'node:fs/promises';
import { readPng } from '../src/check/png.mjs';

/** Where two screenshots differ by more than 1 in a channel, leaving out `under` (boxes in the page's pixels). */
export function differs(one, other, under, ratio) {
  const found = { count: 0, worst: 0, x0: Infinity, y0: Infinity, x1: -1, y1: -1 };
  const boxes = under.map((box) => [Math.floor(box.x * ratio), Math.floor(box.y * ratio), Math.ceil((box.x + box.width) * ratio), Math.ceil((box.y + box.height) * ratio)]);
  for (let y = 0; y < one.height; y += 1) {
    for (let x = 0; x < one.width; x += 1) {
      if (boxes.some(([a, b, c, d]) => x >= a && x < c && y >= b && y < d)) continue;
      const at = 4 * (y * one.width + x);
      let by = 0;
      for (let i = 0; i < 4; i += 1) by = Math.max(by, Math.abs(one.data[at + i] - other.data[at + i]));
      if (by <= 1) continue;
      found.count += 1;
      found.worst = Math.max(found.worst, by);
      [found.x0, found.y0, found.x1, found.y1] = [Math.min(found.x0, x), Math.min(found.y0, y), Math.max(found.x1, x), Math.max(found.y1, y)];
    }
  }
  return found;
}

export const where = (found) => (found.count ? `${found.count} pixels differ, by up to ${found.worst}, in x ${found.x0}–${found.x1}, y ${found.y0}–${found.y1}` : 'no pixel differs');

/** A screenshot once two frames have passed and the compositor has had a moment. */
async function shoot(page) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.waitForTimeout(200);
  return page.screenshot();
}

/**
 * The page is as it was without the bar, everywhere but under it. The bar lies over the lower (`foot`) or upper
 * (`head`) 120 px of `picture`, a locator. Two shots with no bar first show that the picture holds still. The shot
 * with each bar is left in test/out/under-<name>-<place>.png, to be looked at.
 */
export async function wholeUnderBar(page, said, name, picture, places = ['foot']) {
  const box = await picture.boundingBox();
  const ratio = await page.evaluate(() => devicePixelRatio);
  const first = await shoot(page);
  const bare = readPng(first);
  const again = differs(bare, readPng(await shoot(page)), [], ratio);
  said(!again.count, `${name}: two shots with no bar agree (${where(again)})`);
  await mkdir('test/out', { recursive: true });
  await writeFile(`test/out/under-${name.replace(/\W+/g, '-')}-bare.png`, first);
  for (const place of places) {
    const top = place === 'foot' ? box.y + box.height - 120 : box.y;
    const under = await page.evaluate((top) => {
      const bar = document.body.appendChild(document.createElement('div'));
      bar.className = 'check-bar';
      bar.style.cssText = `position:fixed;z-index:2147483647;left:0;right:0;top:${top}px;height:120px;background:#282c34`;
      return bar.getBoundingClientRect().toJSON();
    }, top);
    const shot = await shoot(page);
    await writeFile(`test/out/under-${name.replace(/\W+/g, '-')}-${place}.png`, shot);
    const found = differs(bare, readPng(shot), [under], ratio);
    said(!found.count, `${name}: whole with a solid bar over the ${place === 'foot' ? 'lower' : 'upper'} 120 px (${where(found)})`);
    await page.evaluate(() => document.querySelector('.check-bar').remove());
  }
}
