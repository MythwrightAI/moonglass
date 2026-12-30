// ./serve then node test/narrowroom.mjs [address]. A first fit must see the panels already narrowed.
import { launch, reporter, viewOpened } from '../src/check/browser.mjs';
import { isDeepStrictEqual } from 'node:util';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
const viewport = width => ({ width, height: 730 });

async function open(id, width) {
  const page = await browser.newPage({ viewport: viewport(width), reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const first = () => {
      const groups = [...document.querySelectorAll('.mg-workbench [data-group]')];
      if (groups.length) window.firstDock = groups.map(el => [el.dataset.group, el.clientWidth]);
      else requestAnimationFrame(first);
    };
    requestAnimationFrame(first);
  });
  await page.goto(address + (id === 'starter' ? '/starter/' : '/templates/?keep=0&t=' + id));
  await page.waitForSelector('.mg-workbench [data-group]');
  if (id === 'image-editor') await page.waitForSelector('.ic-host[data-view]');
  if (id === 'video-editor') await page.waitForSelector('.vp-frame canvas[data-picture]');
  await viewOpened(page);
  return page;
}

async function read(page) {
  return page.evaluate(() => ({
    // A panel put away and kept at rest, hidden, is not on the screen (decision 0220).
    groups: [...document.querySelectorAll('.mg-workbench [data-group]:not(.mg-resting > *)')].map(el => [el.dataset.group, el.clientWidth]),
    rooms: [...document.querySelectorAll('[data-room]')].map(el => [el.dataset.room, el.dataset.roomKept]),
    image: document.querySelector('.ic-host')?.dataset.view,
    video: document.querySelector('.vp-frame canvas')?.dataset.picture,
  }));
}

try {
  for (const id of ['simulation', 'image-editor', 'video-editor', 'content-editor', 'spreadsheet', 'messaging', 'starter']) {
    for (const width of [400, 600, 700, 900]) {
      const wide = await open(id, 1440);
      const initial = await read(wide);
      await wide.setViewportSize(viewport(width));
      if (initial.video) await wide.waitForFunction(was => document.querySelector('.vp-frame canvas')?.dataset.picture !== was, initial.video);
      await viewOpened(wide);
      const resized = await read(wide);
      await wide.close();
      const fresh = await open(id, width);
      const opened = await read(fresh);
      const first = await fresh.evaluate(() => window.firstDock);
      said(isDeepStrictEqual(first, opened.groups), `${id} at ${width} px has its final panel widths on the first frame`);
      await fresh.close();
      const under = ['simulation', 'image-editor', 'video-editor'].includes(id);
      const fitted = !under || (opened.rooms.length === 1 && opened.rooms[0][0] === opened.rooms[0][1]);
      const same = fitted && isDeepStrictEqual(opened, resized);
      said(same, `${id} at ${width} px opened ${JSON.stringify(opened)}${same ? '' : ' resized ' + JSON.stringify(resized)}`);
    }
  }
} finally {
  await browser.close();
}
process.exit(end('narrowroom'));
