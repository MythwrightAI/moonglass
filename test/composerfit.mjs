// The same draft in glass, Notes and Channel. Count the lines independently with a one-row copy.
export async function checkFit(page, selector, said, name) {
  await page.waitForSelector(selector);
  await page.evaluate(() => document.fonts.ready);
  const results = await page.locator(selector).evaluate(async (area) => {
    const checks = [];
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const settle = async () => { await frame(); await frame(); await frame(); };

    const box = area.closest('.mg-composer');
    box.style.fontSize = 'calc(13px * var(--mg-size))';
    box.style.setProperty('--mg-tall', 'calc(var(--mg-size) * var(--mg-density))');
    const list = box.closest('.demo-channel')?.querySelector('.mg-messages-list');
    const errors = [];
    window.addEventListener('error', (event) => errors.push(event.message));
    const width = (px) => {
      area.style.flex = 'none';
      area.style.width = px + 'px';
    };
    const write = async (words) => {
      area.value = words;
      area.dispatchEvent(new InputEvent('input', { bubbles: true }));
      await settle();
    };
    const copy = area.cloneNode();
    copy.removeAttribute('data-full');
    copy.style.cssText = 'position:absolute;visibility:hidden;height:auto;min-height:0;max-height:none';
    area.after(copy);
    const needed = () => {
      copy.value = area.value;
      copy.style.width = getComputedStyle(area).width;
      return copy.scrollHeight;
    };
    const fits = (label) => {
      const want = Math.max(parseFloat(getComputedStyle(area).minHeight), needed());
      checks.push([Math.abs(area.clientHeight - want) <= 1 && area.clientHeight === area.scrollHeight && !area.hasAttribute('data-full'),
        label + ' (' + area.clientHeight + ' px, need ' + want + ')']);
    };
    const words = 'Please bring the sketches to the meeting so we can choose a colour together.';
    const unit = parseFloat(getComputedStyle(area).fontSize);
    const wide = Math.round(unit * 24);
    const narrow = Math.round(unit * 15);
    width(narrow);
    await settle();
    checks.push([area.clientHeight === parseFloat(getComputedStyle(area).minHeight), 'empty field stays one row']);
    width(wide);
    await write(words);
    fits('two lines');
    area.focus();
    area.setSelectionRange(3, 12, 'backward');
    const heights = [];
    for (let i = 1; i <= 40; i++) {
      width(wide - (wide - narrow) * i / 40);
      await frame();
      heights.push(area.clientHeight);
    }
    await settle();
    fits('narrowed to three');
    checks.push([new Set(heights).size === 2 && heights.every((h, i) => !i || h >= heights[i - 1]), 'one rise in 40 frames (' + [...new Set(heights)] + ')']);
    if (list) checks.push([Math.abs(list.scrollHeight - list.clientHeight - list.scrollTop) <= 1, 'messages still at the foot']);
    width(wide);
    await settle();
    fits('wide again');
    if (list) checks.push([Math.abs(list.scrollHeight - list.clientHeight - list.scrollTop) <= 1, 'still at the foot after shrinking']);
    box.style.setProperty('--mg-size', '1.25');
    await settle();
    fits('larger letters');
    box.style.setProperty('--mg-size', '1');
    await settle();
    fits('letters back');
    // A look that changes only the face, with the same line height.
    document.documentElement.dataset.theme = 'grid-iron';
    box.style.fontFamily = 'monospace';
    await settle();
    fits('monospace');
    document.documentElement.dataset.theme = 'moon';
    box.style.fontFamily = '';
    await settle();
    fits('original face');
    checks.push([area.selectionStart === 3 && area.selectionEnd === 12 && area.selectionDirection === 'backward' && document.activeElement === area, 'backward selection and focus kept']);
    box.style.display = 'none';
    await write('a\nb\nc\nd');
    box.style.display = '';
    await settle();
    fits('draft written out of sight');
    await write('line\n'.repeat(30));
    area.scrollTop = 57;
    box.style.setProperty('--mg-tall', '1.25');
    width(narrow);
    await settle();
    checks.push([area.scrollTop === 57 && area.hasAttribute('data-full') && area.scrollHeight > area.clientHeight, 'full and scrolled to ' + area.scrollTop]);
    if (box.dataset.look === 'glass') checks.push([area.clientHeight === 272, 'eight taller glass lines (' + area.clientHeight + ' px)']);
    await write(words);
    width(wide);
    await settle();
    fits('short again');
    copy.remove();
    if (list) {
      area.style.flex = area.style.width = '';
      const widen = box.querySelector('[data-tool="widen"]');
      await write('line\n'.repeat(14));
      widen.click();
      await settle();
      checks.push([box.hasAttribute('data-wide') && area.clientHeight === area.scrollHeight && !area.hasAttribute('data-full'), 'Widen clears full']);
      await write(words.repeat(6));
      area.style.width = '150px';
      await settle();
      checks.push([area.scrollHeight > area.clientHeight && area.hasAttribute('data-full'), 'narrow in Widen']);
      area.style.width = '';
      await settle();
      checks.push([area.scrollHeight === area.clientHeight && !area.hasAttribute('data-full'), 'room again in Widen']);
      await write('line\n'.repeat(14));
      widen.click();
      await settle();
      checks.push([area.hasAttribute('data-full'), 'back from Widen']);
    }
    checks.push([!errors.length, 'window errors ' + JSON.stringify(errors)]);
    return checks;
  });
  for (const [pass, words] of results) said(pass, name + ' ' + words);
}
