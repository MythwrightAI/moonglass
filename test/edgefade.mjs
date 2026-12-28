// Whether a table's columns fade out before what is held at its right edge (moonglass-392), read from screenshots and not
// from styles: a long word is put in every cell of a line, the table scrolled so that one passes under the edge at three
// places, and its ink read column of pixels by column of pixels: as strong as ever further off, weaker nearer, gone at
// the edge. Scrolled to its end, nothing fades. For the checks of the + (openrow) and of a row's tools (workshops).

import { readPng } from '../src/check/png.mjs';

const WORD = 'M'.repeat(40);

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

/** The strongest ink between `from` and `to` px of a strip of one line, each column of pixels against its own top. */
function ink({ width, height, data }, from, to) {
  let most = 0;
  for (let x = from; x < to; x += 1) {
    for (let y = 4; y < height - 4; y += 1) {
      let apart = 0;
      for (let c = 0; c < 3; c += 1) apart += Math.abs(data[(y * width + x) * 4 + c] - data[(3 * width + x) * 4 + c]);
      most = Math.max(most, apart);
    }
  }
  return most;
}

async function strip(page, left, top, width, height) {
  return readPng(await page.screenshot({ clip: { x: Math.round(left), y: Math.round(top), width, height: Math.floor(height) }, animations: 'disabled', caret: 'hide' }));
}

/** A long word in each cell of each of `lines` that has words. */
const lengthen = (page, grid, lines) =>
  page.evaluate(
    ([grid, lines, word]) => {
      for (const line of lines) {
        for (const cell of document.querySelector(`${grid} ${line}`).children) {
          if (cell.matches('.mg-cell-add, .mg-cell-tools, .mg-cell-menu, .mg-cell-pinned-head, .mg-frozen')) continue;
          const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          for (let text = walk.nextNode(); text; text = walk.nextNode()) {
            if (!text.nodeValue.trim()) continue;
            text.nodeValue = word;
            // Cut where the room ends and not at three dots, so that there is ink right up to it.
            text.parentElement.style.textOverflow = 'clip';
            break;
          }
        }
      }
    },
    [grid, lines, WORD],
  );

/**
 * `edge` is the selector, in the table `grid`, of the leftmost thing held at its right; `lines` the selectors of the
 * lines to read, the first of them the one the places of the scroll are chosen by. Answers `{ ok, told }`.
 */
export async function fadesBefore(page, grid, { edge, lines }) {
  await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 0), grid);
  await frames(page);
  const places = await page.evaluate(
    ([grid, edge, line]) => {
      const table = document.querySelector(grid);
      const at = table.querySelector(`${grid} ${edge}`).getBoundingClientRect().left;
      const max = table.scrollWidth - table.clientWidth;
      const found = new Set();
      for (const cell of document.querySelector(`${grid} ${line}`).children) {
        const box = cell.getBoundingClientRect();
        if (cell.matches('.mg-cell-add, .mg-cell-tools, .mg-cell-menu, .mg-frozen') || box.width < 90 || !cell.textContent.trim()) continue;
        for (const into of [70, 95, box.width - 30]) {
          const to = Math.round(box.left + into - at);
          if (to >= 0 && to < max - 1) found.add(to);
        }
      }
      const all = [...found].sort((a, b) => a - b);
      return { three: all.length < 3 ? all : [all[0], all[Math.floor(all.length / 2)], all.at(-1)], max };
    },
    [grid, edge, lines[0]],
  );
  const told = [];
  let ok = places.three.length === 3;
  for (const to of places.three) {
    await page.evaluate(([grid, to]) => (document.querySelector(grid).scrollLeft = to), [grid, to]);
    await frames(page);
    await lengthen(page, grid, lines);
    for (const line of lines) {
      const box = await page.evaluate(([grid, edge, line]) => {
        const row = document.querySelector(`${grid} ${line}`).getBoundingClientRect();
        return { at: document.querySelector(`${grid} ${edge}`).getBoundingClientRect().left, top: row.top, height: Math.min(row.height, 28) };
      }, [grid, edge, line]);
      const shot = await strip(page, box.at - 60, box.top, 60, box.height);
      const [far, mid, near] = [ink(shot, 4, 28), ink(shot, 43, 49), ink(shot, 57, 60)];
      const faded = far > 60 && near < far * 0.2 && mid > far * 0.15 && mid < far * 0.85;
      ok &&= faded;
      if (!faded) told.push(`at ${to} px ${line}: ${far}, ${mid}, ${near}`);
    }
  }
  // At the end: the last column's words are as strong up to where they stop as further in.
  await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 1e6), grid);
  await frames(page);
  await page.waitForFunction((grid) => document.querySelector(grid).dataset.more === undefined, grid, { timeout: 3000 }).catch(() => {});
  await lengthen(page, grid, lines);
  for (const line of lines) {
    const box = await page.evaluate(([grid, line]) => {
      const cells = [...document.querySelector(`${grid} ${line}`).children].filter((one) => !one.matches('.mg-cell-add, .mg-cell-tools, .mg-cell-menu, .mg-cell-pinned-head, .mg-frozen') && one.textContent.trim());
      const last = cells.at(-1).getBoundingClientRect();
      return { at: last.right, top: last.top, height: Math.min(last.height, 28) };
    }, [grid, line]);
    const shot = await strip(page, box.at - 60, box.top, 60, box.height);
    // The words stop 9 px short of the column's end: a fade would leave under six tenths of them there.
    const [far, near] = [ink(shot, 4, 28), ink(shot, 43, 51)];
    const whole = far > 60 && near > far * 0.7;
    ok &&= whole;
    if (!whole) told.push(`at the end ${line}: ${far}, ${near}`);
  }
  await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 0), grid);
  return { ok, told: `${places.three.join(', ')} of ${places.max} px${told.length ? `; not so ${told.join('; ')}` : ''}` };
}
