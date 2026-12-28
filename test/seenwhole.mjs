// Whether the cell the keys are on in a table is seen whole (moonglass-394), measured from the boxes on the page: clear of
// the + and the tools held at the right edge and, where there is more to the right, of the 28 px fade before them. A cell
// wider than what is free is seen from its left edge. For the checks of the + (openrow) and of a row's tools (workshops).

const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

/** The cell chosen or written in: `{ column, scrolled, ok, told }`, `told` the px it is short on each side. */
export async function seenWhole(page, grid, { fade = 28 } = {}) {
  await frames(page);
  return page.evaluate(
    ([grid, fade]) => {
      const table = document.querySelector(grid);
      const cell = table.querySelector('.mg-cell-edit') ?? table.querySelector('.mg-cell.mg-at');
      const box = cell.getBoundingClientRect();
      const row = cell.parentElement;
      const left = table.getBoundingClientRect().left + table.clientLeft;
      const held = table.querySelector('.mg-table-head > :is(.mg-cell-add, .mg-cell-pinned-head)');
      const edge = held ? held.getBoundingClientRect().left : left + table.clientWidth;
      const free = edge - (table.dataset.more === undefined ? 0 : fade);
      const before = box.left - left;
      const after = free - box.right;
      const ok = before > -0.6 && (after > -0.6 || (box.width > free - left && before < 0.6));
      return { column: [...row.children].indexOf(cell), scrolled: table.scrollLeft, ok, told: `${before.toFixed(0)}/${after.toFixed(0)}` };
    },
    [grid, fade],
  );
}

/** → along a row to its `last` column and ← back, each step measured. */
export async function alongRow(page, grid, last) {
  const steps = [await seenWhole(page, grid)];
  for (const key of [...Array(last).fill('ArrowRight'), ...Array(last).fill('ArrowLeft')]) {
    await page.keyboard.press(key);
    steps.push(await seenWhole(page, grid));
  }
  const columns = steps.map((one) => one.column).join('');
  const short = steps.filter((one) => !one.ok).map((one) => `column ${one.column}: ${one.told}`);
  return { ok: !short.length && steps[last].column === last && steps.at(-1).column === 0, told: short.length ? short.join(', ') : columns };
}
