// The parts lifted from ArgoFab (decision 0023), on the demo: the tooltip (after a rest, beside its thing, inside the
// window, never a native title, and open it follows its words as they change, moonglass-241), the gliding Segmented (one mark gliding to the chosen choice, by keys too, at once with
// calm motion), dialogs (F1, the keyboard taken in and kept in, the sections by ↑ ↓, Esc and the scrim, the keyboard
// given back) and the slide stage (a crossfade and drift, a far jump as one move, rapid keys retargeting). The glass
// composer is test/composer.mjs's.
//
//   node test/kit.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first);
//   its shots are held to docs/shots/baseline/ (decision 0024)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('kit', said);
// What moves by itself in the still demo, left out of its pictures besides the canvases: the frame-cost sparkline.
const DEMO_MOVING = ['.mg-topbar .mg-spark'];
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForSelector('.mg-rail-button');
  await page.waitForTimeout(500);

  // The tooltip: nothing before the rest, then the label and the key beside the rail button; Esc puts it away.
  const rail = page.locator('.mg-rail-button[aria-label="Commands"]');
  const box = await rail.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(200);
  const early = await page.locator('.mg-tip').count();
  await page.waitForTimeout(500);
  const tip = await page.evaluate(() => {
    const one = document.querySelector('.mg-tip');
    return one ? { text: one.querySelector('span')?.textContent, key: one.querySelector('kbd')?.textContent ?? '', side: one.dataset.side, box: one.getBoundingClientRect().toJSON() } : null;
  });
  said(early === 0 && tip?.text === 'Commands' && tip.key !== '' && tip.side === 'right' && tip.box.left > box.x + box.width, `a tip shows after a rest, beside a rail button, its key as a chip (${tip ? `${tip.text} ${tip.key}, ${tip.side}` : 'none'}; ${early} before 400 ms)`);
  await pictures.look(page, 'kit-tooltip', { clip: { x: 0, y: Math.max(0, box.y - 60), width: 420, height: 160 } });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  said((await page.locator('.mg-tip').count()) === 0, 'Esc puts the tip away');
  const titles = await page.evaluate(() => document.querySelectorAll('.mg-rail [title], .mg-tool[title], .mg-tab[title], .mg-transport [title], .mg-composer [title], .mg-pill[title]').length);
  said(titles === 0, `the kit's own parts carry no native title (${titles})`);
  const pill = page.locator('.mg-pill[data-tip]').last();
  const pillBox = await pill.boundingBox();
  await page.mouse.move(pillBox.x + pillBox.width - 2, pillBox.y + pillBox.height / 2);
  await page.waitForTimeout(700);
  const edge = await page.evaluate(() => document.querySelector('.mg-tip')?.getBoundingClientRect().toJSON() ?? null);
  said(edge && edge.right <= 1440 - 7 && edge.left >= 7, `a tip by the window's edge is kept inside it (${edge ? Math.round(edge.right) : 'none'} of 1440)`);
  await page.mouse.move(700, 500);

  // Open, it says what its thing says now (moonglass-241): by the window's edge, where longer words need more room.
  await page.evaluate(() => {
    const one = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'check-tip', textContent: 'Save' }));
    one.style.cssText = 'position:fixed;right:20px;top:300px;width:60px;height:30px;z-index:900';
    Object.assign(one.dataset, { tip: 'Saving' });
  });
  const open = '.mg-tip:not([data-presence="leaving"])';
  const says = (words) => page.waitForFunction(([open, words]) => document.querySelector(`${open} span`)?.textContent === words, [open, words], { timeout: 3000 }).then(() => true, () => false);
  const none = () => page.waitForSelector('.mg-tip', { state: 'detached', timeout: 3000 }).then(() => true, () => false);
  const give = (words) => page.evaluate((words) => Object.assign(document.querySelector('#check-tip').dataset, words), words);
  const laid = () => page.evaluate((open) => { const b = document.querySelector(open).getBoundingClientRect(); return { width: b.width, height: b.height, right: b.right, top: b.top }; }, open);
  await page.mouse.move(1390, 315);
  const saving = await says('Saving');
  const before = await laid();
  await give({ tip: 'Saved a moment ago by Ana Moreno' });
  const saved = await says('Saved a moment ago by Ana Moreno');
  const after = await laid();
  said(saving && saved && after.width > before.width + 60 && Math.abs(after.height - before.height) < 1 && after.right <= 1440 - 7 && after.top === before.top, `an open tip shows its new words as they change, on one line and inside the window (${Math.round(before.width)} px wide, then ${Math.round(after.width)})`);
  await give({ tipKey: 'Ctrl+S' });
  await page.waitForSelector(`${open} kbd`, { timeout: 3000 }).catch(() => {});
  const chip = await page.evaluate((open) => document.querySelector(`${open} kbd`)?.textContent, open);
  await give({ tip: '' });
  const emptied = await none();
  await give({ tip: 'Saved' });
  said(chip === 'Ctrl+S' && emptied && (await says('Saved')), `its key too; with no words it goes, and with words again it is back (${chip})`);
  await page.keyboard.press('Escape');
  const put = await none();
  await give({ tip: 'Saved again' });
  await page.waitForTimeout(500);
  said(put && (await page.locator('.mg-tip').count()) === 0, 'put away by Esc, it stays away though its words change');
  await page.mouse.move(700, 500);
  await page.evaluate(() => {
    const one = document.querySelector('#check-tip');
    for (const name of ['data-tip', 'data-tip-key']) one.removeAttribute(name);
    one.textContent = '';
    one.title = 'Saving';
  });
  await page.mouse.move(1390, 315);
  const taken = await says('Saving');
  await page.evaluate(() => (document.querySelector('#check-tip').title = 'Saved'));
  const anew = await says('Saved');
  const left = await page.evaluate(() => { const one = document.querySelector('#check-tip'); return { title: one.getAttribute('title'), name: one.getAttribute('aria-label') }; });
  said(taken && anew && left.title === null && left.name === 'Saved', `a native title written again is taken up again, the browser's own never left (title ${left.title}; named ${left.name})`);
  await page.mouse.move(700, 500);
  await none();
  await page.evaluate(() => document.querySelector('#check-tip').remove());

  // A dialog: F1 opens Help and settings with the keyboard in it; ↓ moves along its sections; Tab stays inside.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('F1');
  // Waited for as it names it (decision 0050): the dialog open with the keyboard on a section.
  await page.waitForFunction(() => document.activeElement?.closest('.mg-dialog[aria-label="Help and settings"]'), null, { timeout: 5000 }).catch(() => {});
  const opened = await page.evaluate(() => ({ open: Boolean(document.querySelector('.mg-dialog[aria-label="Help and settings"]')), inside: Boolean(document.activeElement?.closest('.mg-dialog')), on: document.activeElement?.textContent }));
  said(opened.open && opened.inside && opened.on === 'Settings', `F1 opens Help and settings with the keyboard on its first section (${opened.on})`);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.querySelector('.mg-dialog-section[aria-selected="true"]')?.textContent === 'Keyboard shortcuts' && document.activeElement?.textContent === 'Keyboard shortcuts', null, { timeout: 3000 }).catch(() => {});
  const second = await page.evaluate(() => ({ chosen: document.querySelector('.mg-dialog-section[aria-selected="true"]')?.textContent, focused: document.activeElement?.textContent, title: document.querySelector('.mg-dialog-section-title')?.textContent }));
  said(second.chosen === 'Keyboard shortcuts' && second.focused === 'Keyboard shortcuts' && second.title === 'Keyboard shortcuts', `↓ goes to the next section and shows it (${second.chosen})`);
  let stayed = true;
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press('Tab');
    stayed &&= await page.evaluate(() => Boolean(document.activeElement?.closest('.mg-dialog')));
  }
  said(stayed, 'Tab goes round inside the dialog, never out of it');

  // The gliding Segmented, in Settings: the mark glides to the choice clicked, and follows ← → as well.
  await page.click('.mg-dialog-section:has-text("Settings")');
  await page.waitForTimeout(200);
  const glide = await page.evaluate(async () => {
    const row = document.querySelector('.mg-dialog .mg-segmented');
    const mark = row.querySelector('.mg-segmented-mark');
    const x = () => new DOMMatrixReadOnly(getComputedStyle(mark).transform).m41;
    const from = x();
    row.querySelector('[role="radio"]:nth-of-type(3)').click();
    // Part of the way, by the glide's own clock: under load a frame can come after the whole glide has run, so it is
    // taken as it is made (in the click's render) and seen half way along, then let run to its end.
    const began = performance.now();
    let going = mark.getAnimations()[0];
    while (!going && performance.now() - began < 2000) {
      await new Promise((done) => setTimeout(done, 0));
      going = mark.getAnimations()[0];
    }
    let during = from;
    if (going) {
      going.pause();
      going.currentTime = going.effect.getComputedTiming().duration / 2;
      during = x();
      going.play();
      await going.finished.catch(() => {});
    }
    await new Promise((done) => requestAnimationFrame(done));
    const to = x();
    const chosen = row.querySelector('[aria-checked="true"]');
    const under = chosen.getBoundingClientRect().left - row.getBoundingClientRect().left - row.clientLeft;
    return { from, during, to, under, width: mark.getBoundingClientRect().width, chosenWidth: chosen.getBoundingClientRect().width };
  });
  said(glide.during > glide.from + 1 && glide.during < glide.to - 1 && Math.abs(glide.to - glide.under) < 1 && Math.abs(glide.width - glide.chosenWidth) < 1, `the Segmented's mark glides to the choice clicked (${Math.round(glide.from)}, ${Math.round(glide.during)} on the way, ${Math.round(glide.to)})`);
  // Half way along, the segment it goes to grows (as a mark leaving it would): the glide goes on from where it is.
  const resized = await page.evaluate(async () => {
    const row = document.querySelector('.mg-dialog .mg-segmented');
    const mark = row.querySelector('.mg-segmented-mark');
    const target = row.querySelector('[role="radio"]:nth-of-type(2)');
    const path = [];
    // Each place read with its frame's own time, which the glide is drawn at: the time the script ran is later by
    // whatever ran before it, so under load two places a frame apart could read as a step in a sliver of time.
    const at = (time) => {
      const box = mark.getBoundingClientRect();
      return { left: box.left, right: box.right, t: time };
    };
    target.click();
    const began = performance.now();
    let grown = false;
    await new Promise((done) => {
      const look = (time) => {
        if (!grown && performance.now() - began > 140) {
          target.style.paddingRight = '48px';
          grown = true;
        }
        path.push(at(time));
        if (performance.now() - began < 700) requestAnimationFrame(look);
        else done();
      };
      requestAnimationFrame(look);
    });
    let jump = 0;
    // A step in a frame, as it would be in a frame of 60 a second: a loaded machine's frames come further apart, and a
    // glide covers more between them without jumping (decision 0050).
    for (let i = 1; i < path.length; i += 1) {
      const frames = Math.max(1, (path[i].t - path[i - 1].t) / (1000 / 60));
      jump = Math.max(jump, Math.abs(path[i].left - path[i - 1].left) / frames, Math.abs(path[i].right - path[i - 1].right) / frames);
    }
    const end = target.getBoundingClientRect();
    const last = path.at(-1);
    target.style.paddingRight = '';
    return { jump, steps: path.length, onIt: Math.abs(last.left - end.left) < 1 && Math.abs(last.right - end.right) < 1 };
  });
  said(resized.onIt && resized.jump < 30, `a glide whose segment grows half way goes on from where it is, without a jump (the most in a 60th of a second ${resized.jump.toFixed(1)} px of ${resized.steps} frames), and ends on it`);
  await page.click('.mg-dialog .mg-segmented [role="radio"]:nth-of-type(4)');
  await page.waitForTimeout(400);
  await page.focus('.mg-dialog .mg-segmented [aria-checked="true"]');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(450);
  const keyed = await page.evaluate(() => {
    const row = document.querySelector('.mg-dialog .mg-segmented');
    const chosen = row.querySelector('[aria-checked="true"]');
    const mark = row.querySelector('.mg-segmented-mark');
    return { chosen: chosen.textContent, at: Math.abs(mark.getBoundingClientRect().left - chosen.getBoundingClientRect().left) < 1 };
  });
  said(keyed.chosen === 'Neutral' && keyed.at, `← chooses the one before, and the mark follows (${keyed.chosen})`);
  // Reduced motion, as the system says it (the demo sets the root's motion itself as its look changes).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const calm = await page.evaluate(async () => {
    const row = document.querySelector('.mg-dialog .mg-segmented');
    row.querySelector('[role="radio"]').click();
    await new Promise((done) => setTimeout(done, 40));
    const chosen = row.querySelector('[aria-checked="true"]');
    return Math.abs(row.querySelector('.mg-segmented-mark').getBoundingClientRect().left - chosen.getBoundingClientRect().left);
  });
  said(calm < 1, `with reduced motion the mark is there at once (${calm.toFixed(1)} px off after 40 ms)`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // A Segmented option's height as a token (gap 84): each option as tall as it says, its words centred, the row its
  // padding and border taller, the mark the chosen one's height; 0 again, as tall as its words and room.
  const tall = async (height) => {
    await page.evaluate((height) => window.moonglassDemo.app.tokens.apply({ 'segmented-height': height }), height);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return page.evaluate(() => {
      const row = document.querySelector('.mg-dialog .mg-segmented');
      const chosen = row.querySelector('[aria-checked="true"]');
      const words = document.createRange();
      words.selectNodeContents(chosen);
      const [r, c, w, m] = [row, chosen, words, row.querySelector('.mg-segmented-mark')].map((one) => one.getBoundingClientRect());
      return { row: r.height, option: c.height, centred: Math.abs((w.top + w.bottom) / 2 - (c.top + c.bottom) / 2), mark: Math.abs(m.height - c.height) };
    });
  };
  const usual = await tall(0);
  const set28 = await tall(28);
  const again = await tall(0);
  said(Math.abs(set28.option - 28) < 0.5 && Math.abs(set28.row - 34) < 0.5 && set28.centred < 1 && set28.mark < 1 && Math.abs(again.row - usual.row) < 0.01 && usual.option !== 28, `segmented-height makes each option 28 px (${set28.option.toFixed(1)}) and the row 34 (${set28.row.toFixed(1)}), its words centred and its mark as tall as the chosen; 0 gives it back its own (${usual.option.toFixed(1)} px an option)`);

  // The slides' own moves ended, as a person sees them come to rest: a loaded machine draws a fade's last frames late
  // (0.99 at a fixed 800 ms, three copies at once; a slide left by Home still 0.03 at 700 ms, counted as one between).
  const settledSlides = () => page.waitForFunction(() => [...document.querySelectorAll('.mg-dialog .mg-stage-slide')].every((one) => one.getAnimations().every((move) => move.playState !== 'running')), null, { timeout: 3000 }).catch(() => {});
  // The slide stage, in Tour: a crossfade and drift; a far jump as one move; rapid keys retarget.
  await page.click('.mg-dialog-section:has-text("Tour")');
  await page.waitForTimeout(200);
  await page.focus('.mg-dialog .mg-stage');
  const looks = () => page.evaluate(() => [...document.querySelectorAll('.mg-dialog .mg-stage-slide')].map((one) => Number(getComputedStyle(one).opacity)));
  await page.keyboard.press('ArrowRight');
  // Sampled along the way, so a frame the machine is slow to draw is not taken for no crossfade.
  let crossing = null;
  for (let i = 0; i < 14 && !crossing; i += 1) {
    const now = await looks();
    if (now[0] > 0.02 && now[0] < 0.98 && now[1] > 0.02 && now[1] < 0.98) crossing = now;
    else await page.waitForTimeout(40);
  }
  await page.waitForTimeout(700);
  const crossed = await looks();
  said(crossing && crossed[1] === 1 && crossed[0] === 0, `→ crossfades to the next slide (${crossing ? crossing.map((v) => v.toFixed(2)).join(', ') : 'never both partly shown'} on the way)`);
  await pictures.look(page, 'kit-dialog', { mask: DEMO_MOVING });
  await page.keyboard.press('Home');
  await page.waitForTimeout(200);
  await settledSlides();
  await page.keyboard.press('End');
  let between = 0;
  for (let i = 0; i < 8; i += 1) {
    const now = await looks();
    between = Math.max(between, now[1], now[2], now[3]);
    await page.waitForTimeout(60);
  }
  // The last slide come in whole, however late a loaded machine draws it.
  await page.waitForFunction(() => Number(getComputedStyle([...document.querySelectorAll('.mg-dialog .mg-stage-slide')][4]).opacity) === 1, null, { timeout: 3000 }).catch(() => {});
  said(between < 0.02 && (await looks())[4] === 1, `End is one move: the slides between are never shown (at most ${between.toFixed(2)})`);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(80);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  await settledSlides();
  const settled = await looks();
  said(settled.join() === '0,0,0,1,0', `rapid keys retarget, and it rests on the last asked (${settled.join(', ')})`);

  // A long slide says so on the stage, for fades; a slide put before the others leaves the one in view its own state.
  await page.keyboard.press('End');
  await page.waitForTimeout(700);
  const long = await page.evaluate(() => document.querySelector('.mg-dialog .mg-stage').hasAttribute('data-overflowing'));
  await page.keyboard.press('Home');
  await page.waitForTimeout(700);
  const short = await page.evaluate(() => document.querySelector('.mg-dialog .mg-stage').hasAttribute('data-overflowing'));
  said(long && !short, `the stage says data-overflowing while its slide is taller than it, and not otherwise (${long}, then ${short})`);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(700);
  await page.fill('.mg-stage-slide[data-place="here"] .demo-tour-note', 'Half done');
  await page.click('.demo-tour-insert');
  await page.waitForTimeout(700);
  const kept = await page.evaluate(() => {
    const here = document.querySelector('.mg-dialog .mg-stage-slide[data-place="here"]');
    return { id: here.querySelector('[data-slide-id]')?.dataset.slideId, note: here.querySelector('.demo-tour-note')?.value, count: document.querySelectorAll('.mg-dialog .mg-stage-slide').length };
  });
  said(kept.id === 'keys' && kept.note === 'Half done' && kept.count === 6, `a slide put before the first leaves the one in view in view, with its half-done note (${kept.id}: "${kept.note}", ${kept.count} slides)`);

  // Esc closes it, and the keyboard goes back where it was; the rail's ? opens it and the scrim closes it.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  said((await page.locator('.mg-dialog').count()) === 0, 'Esc closes the dialog');
  await page.click('.mg-rail-button[aria-label="Help and settings"]');
  await page.waitForTimeout(400);
  const byRail = await page.locator('.mg-dialog').count();
  await page.mouse.click(30, 840);
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  said(byRail === 1 && (await page.locator('.mg-dialog').count()) === 0 && back === 'Help and settings', `the rail's button opens it, a click on the scrim closes it, and the keyboard goes back to the button (${back})`);
  await page.keyboard.press('Alt+n');
  const draft = page.locator('.notes .mg-composer-field');
  await draft.waitFor();
  await viewOpened(page);
  await draft.fill('Please send the');
  await draft.evaluate(one => one.setSelectionRange(7, 7));
  await page.keyboard.press('F1');
  await viewOpened(page);
  const helping = await page.locator('.mg-dialog[aria-label="Help and settings"] :focus').count();
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached' });
  await viewOpened(page);
  said(helping === 1 && await draft.evaluate(one => one === document.activeElement && one.value === 'Please send the' &&
    one.selectionStart === 7 && one.selectionEnd === 7), 'F1 opens help from a composer and Esc returns the words, caret and keyboard');
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();

  // A dialog opened inside another (moonglass-206), in a window 1280 by 720: whole in the window though the outer one is
  // short, over it and its scrim, the app's context reaching it; Esc and its scrim close it alone.
  const small = await browser.newPage({ viewport: { width: 1280, height: 720 }, colorScheme: 'dark' });
  await small.goto(`${address}/?still&tier=full`);
  await waitForBadge(small, '.line-badge');
  await small.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const { jsx: h } = jsx;
    const Words = preact.createContext('lost');
    const box = Object.assign(document.createElement('div'), { id: 'check-dialogs' });
    document.body.append(box);
    const said = { outer: true, inner: false, box: true };
    window.dialogsSaid = said;
    const draw = () => {
      const inner = h(kit.Dialog, { open: said.inner, label: 'The inner one', size: 'large', onClose: () => ((said.inner = false), draw()), children: h(Words.Consumer, { children: (words) => h('p', { id: 'check-words', style: 'height:1200px', children: words }) }) });
      const opens = h('button', { type: 'button', id: 'check-opens', class: 'mg-control mg-button', onClick: () => ((said.inner = true), draw()), children: 'Open another' });
      preact.render(h(Words.Provider, { value: 'reached', children: h(kit.Dialog, { open: said.outer, label: 'The outer one', look: 'plain', onClose: () => ((said.outer = false), draw()), children: [said.box && h('input', { id: 'check-box', 'aria-label': 'A box to write in' }), opens, inner] }) }), box);
    };
    window.withoutBox = () => ((said.box = false), draw());
    draw();
  });
  const innerOne = '.mg-dialog[aria-label="The inner one"]';
  const openInner = async () => {
    await small.click('#check-opens');
    await small.waitForSelector(`${innerOne}[data-presence="shown"]`);
  };
  // Written in, a dialog keeps the keyboard; from a button in it F1 opens Help over it, and Esc comes back to it (moonglass-349).
  await small.focus('#check-box');
  await small.keyboard.press('F1');
  await viewOpened(small);
  said(await small.locator('#check-box:focus').count() === 1 && await small.locator('[aria-modal="true"]').count() === 1, 'F1 in a box of another dialog leaves that dialog alone');
  await small.evaluate(() => window.withoutBox());
  await small.focus('#check-opens');
  await small.keyboard.press('F1');
  const help = '.mg-dialog[aria-label="Help and settings"]';
  await small.waitForSelector(`${help} .mg-dialog-section:focus`);
  const over = await small.evaluate((help) => {
    const at = document.querySelector(help).getBoundingClientRect();
    return Boolean(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)?.closest(help));
  }, help);
  await small.keyboard.press('Escape');
  await small.waitForSelector(help, { state: 'detached' });
  await small.waitForSelector('#check-opens:focus');
  said(over && await small.evaluate(() => window.dialogsSaid.outer), 'from a button in it F1 opens Help over it, and Esc closes Help alone and gives the keyboard back');
  await openInner();
  const placed = await small.evaluate((innerOne) => {
    const sheet = document.querySelector(innerOne);
    const box = sheet.getBoundingClientRect();
    const close = sheet.querySelector('.mg-dialog-close');
    const at = close.getBoundingClientRect();
    const outer = document.querySelector('.mg-dialog[aria-label="The outer one"]').getBoundingClientRect();
    const scrim = document.elementFromPoint(4, 4);
    const cover = scrim.getBoundingClientRect();
    return {
      top: Math.round(box.top), bottom: Math.round(box.bottom), left: Math.round(box.left), right: Math.round(box.right),
      middle: Math.abs(box.left + box.width / 2 - innerWidth / 2) < 1,
      reached: close.contains(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)),
      scrim: scrim.className, covers: cover.width === innerWidth && cover.height === innerHeight,
      over: Number(getComputedStyle(scrim).zIndex) > Number(getComputedStyle(document.querySelector('.mg-dialog[aria-label="The outer one"]')).zIndex),
      short: outer.height < box.height, words: document.querySelector('#check-words').textContent, inside: sheet.contains(document.activeElement),
    };
  }, innerOne);
  said(placed.short && placed.top >= 0 && placed.bottom <= 720 && placed.left >= 0 && placed.right <= 1280 && placed.middle && placed.reached, `a dialog opened inside a shorter one stands whole in a window 1280 by 720 (${placed.top} to ${placed.bottom}), its × reached`);
  said(/mg-dialog-scrim/.test(placed.scrim) && placed.covers && placed.over && placed.words === 'reached' && placed.inside, `its scrim covers the window and the outer dialog, the app's context reaches it (${placed.words}) and the keyboard is in it`);
  await pictures.look(small, 'dialog-inside', { mask: DEMO_MOVING });
  await small.keyboard.press('Escape');
  await small.waitForSelector(innerOne, { state: 'detached' });
  const afterEsc = await small.evaluate(() => ({ outer: window.dialogsSaid.outer, on: document.activeElement?.id }));
  await openInner();
  await small.mouse.click(4, 4);
  await small.waitForSelector(innerOne, { state: 'detached' });
  const afterScrim = await small.evaluate(() => window.dialogsSaid.outer);
  await small.keyboard.press('Escape');
  await small.waitForSelector('.mg-dialog[aria-label="The outer one"]', { state: 'detached' });
  said(afterEsc.outer && afterEsc.on === 'check-opens' && afterScrim, `Esc, or a press on its scrim, closes the inner one alone, the keyboard back on what opened it (${afterEsc.on}); Esc again closes the outer`);
  await small.close();
} finally {
  await browser.close();
}
process.exit(end('kit'));
