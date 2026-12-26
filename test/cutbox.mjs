// Follow a cut from one edge to the other, then give the box room for everything.
export async function cutBox(page, box, name, said, shots) {
  const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const check = async (left, right) => {
    await frames();
    const ok = await box.evaluate((el, [l, r]) => {
      const words = el.querySelector('.mg-code-text');
      const masked = node => getComputedStyle(node).maskImage !== 'none';
      return el.hasAttribute('data-fade-left') === l && el.hasAttribute('data-fade-right') === r &&
        masked(words ?? el) === (l || r) && (!words || (!masked(el) && !masked(el.querySelector('.mg-code-num')) &&
          (l || !masked(el.querySelectorAll('.mg-code-text')[1]))));
    }, [left, right]);
    said(ok, `${name} fades at ${left && right ? 'both edges' : left ? 'the left' : right ? 'the right' : 'neither edge'}`);
  };
  await box.evaluate(el => { el.scrollLeft = 0; });
  await check(false, true);
  if (shots) {
    await page.evaluate(() => document.activeElement?.blur());
    await box.screenshot({ path: `test/out/${name}-cut.png` });
    await page.keyboard.press('Control+k');
    await page.locator('.mg-palette-field').fill('Theme: light');
    await page.waitForFunction(() => document.querySelector('.mg-palette-list [aria-selected="true"] span')?.textContent === 'Theme: light');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.documentElement.dataset.light === 'true' && !document.querySelector('.mg-palette'));
    await box.screenshot({ path: `test/out/${name}-cut-light.png` });
  }
  await box.evaluate(el => { el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; });
  await check(true, true);
  await box.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await check(true, false);
  await page.evaluate(() => document.documentElement.dataset.motion = 'calm');
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await check(true, false);
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'no-preference' });
  await box.evaluate(el => {
    el.style.maxWidth = 'none';
    el.style.width = el.scrollWidth + 10 + 'px';
  });
  await check(false, false);
}
