// Comments on a text (decision 0037), on the demo's Spec (Alt+K): the words commented on marked and their threads in a
// margin beside them, none covering another; a thread of six folded to three until asked; words chosen offering
// Comment, and Ctrl+Alt+M; a comment written with an `@` offer, drawn faint while it is sent, then the thread's own;
// a mention of someone not on the project refused, its words back with the sentence; resolved and shown again. Its shot
// is held to a baseline.
//
//   node test/comments.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('comments', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+k');
  await page.waitForSelector('.mg-commented-mark');
  await page.waitForTimeout(300);
  const thread = (quote) => page.locator(`.mg-thread:has(.mg-thread-quote:text-is("${quote}"))`);
  // Each thread's top against its words' top, and whether any two threads overlap.
  const margin = () => page.evaluate(() => {
    const cards = [...document.querySelectorAll('.mg-commented-threads > .mg-thread')].map((card) => {
      const mark = document.querySelector(`[data-threads~="${card.dataset.thread}"]`);
      const box = card.getBoundingClientRect();
      return { id: card.dataset.thread, top: box.top, bottom: box.bottom, words: mark?.getBoundingClientRect().top ?? null };
    });
    const overlap = cards.some((a, i) => cards.some((b, j) => i < j && a.top < b.bottom && b.top < a.bottom));
    return { cards, overlap };
  });

  // The words commented on are marked; the threads stand beside them; the resolved one is not shown.
  const marks = await page.locator('.mg-commented-mark').count();
  const first = await margin();
  // Each stands level with its words, or just under the one above where that one is in the way.
  const sorted = [...first.cards].sort((a, b) => a.top - b.top);
  const beside = sorted.every((one, i) => one.words !== null && Math.abs(one.top - Math.max(one.words, i ? sorted[i - 1].bottom + 8 : -Infinity)) < 3);
  said(marks === 2 && first.cards.length === 2 && !first.overlap && beside, `the words commented on are marked, their threads beside them and none covering another (${first.cards.map((one) => `${one.id} ${Math.round(one.top - one.words)} px from its words`).join(', ')})`);

  // A thread of six shows three, the rest folded until asked.
  const seven = thread('one car every seven minutes');
  const before = await seven.locator('.mg-said').count();
  const fold = await seven.locator('.mg-thread-fold').textContent();
  await pictures.look(page, 'comments-margin', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await seven.locator('.mg-thread-fold').click();
  const after = await seven.locator('.mg-said').count();
  said(before === 3 && fold === 'Show 3 more replies' && after === 6, `a thread of six shows three and folds the rest (${fold}), all six once asked`);

  // A mention is drawn as one.
  const mentions = await seven.locator('.mg-mention').allTextContents();
  said(mentions.includes('@Planner'), `a mention of someone on the project is drawn as one (${mentions.join(', ')})`);

  // Words chosen offer Comment; a comment with an @ offer, faint while sent, then the thread's own.
  await page.evaluate(() => {
    const text = document.querySelector('.mg-commented-text');
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const at = node.textContent.indexOf('bright light');
      if (at >= 0) {
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + 'bright light'.length);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        break;
      }
    }
    text.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  await page.waitForSelector('.mg-commented-ask');
  await page.click('.mg-commented-ask');
  await page.waitForSelector('[data-thread="new"] .mg-composer-field');
  const field = page.locator('[data-thread="new"] .mg-composer-field');
  await field.focus();
  await page.keyboard.type('Which light, @Sa');
  await page.waitForSelector('.mg-composer-offers li');
  const offered = await page.locator('.mg-composer-offers li').first().textContent();
  await page.keyboard.press('Enter');
  await page.keyboard.type('?');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  const faint = await page.locator('[data-thread="new"] .mg-sending[data-state="sending"]').count();
  await page.waitForSelector('[data-thread="new"]', { state: 'detached', timeout: 5000 });
  await page.waitForTimeout(100);
  const made = await thread('bright light').locator('.mg-said-text').textContent();
  said(/^Sam/.test(offered ?? '') && faint === 1 && made === 'Which light, @Sam ?', `words chosen take a comment with an @ offer (${offered}), faint while sent (${faint}), then the thread's own (${made})`);

  // A mention of someone not on the project is refused: the words come back with the sentence.
  await thread('bright light').click();
  const reply = thread('bright light').locator('.mg-composer-field');
  await reply.focus();
  await page.keyboard.type('@Zed should look');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-thread .mg-composer-note[role="alert"], .mg-thread [role="alert"]', { timeout: 5000 });
  const refusal = await thread('bright light').locator('[role="alert"]').textContent();
  const back = await reply.inputValue().catch(() => reply.textContent());
  said(/@Zed is not on this project/.test(refusal ?? '') && back === '@Zed should look', `a mention of someone not on the project is refused, the words back with why (${refusal})`);

  // Resolved, it leaves the margin and its mark; Show resolved brings them back.
  await thread('bright light').locator('.mg-thread-quiet:has-text("Resolve")').click();
  await page.waitForTimeout(500);
  const resolvedGone = (await thread('bright light').count()) === 0;
  await page.check('.mg-commented-resolved input');
  await page.waitForTimeout(200);
  const shownAgain = await page.locator('.mg-thread-resolved').count();
  said(resolvedGone && shownAgain === 2, `resolved, a thread leaves the margin; Show resolved brings it back with the other (${shownAgain} resolved)`);

  // Ctrl+Alt+M on words chosen by the keys.
  await page.uncheck('.mg-commented-resolved input');
  await page.locator('.mg-commented-text').focus();
  await page.evaluate(() => {
    const text = document.querySelector('.mg-commented-text');
    const node = [...text.childNodes].find((one) => one.nodeType === 3 && one.textContent.includes('Wheels are fitted'));
    const at = node.textContent.indexOf('Wheels are fitted');
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + 6);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await page.keyboard.press('Control+Alt+m');
  await page.waitForTimeout(200);
  said((await page.locator('[data-thread="new"] .mg-thread-quote').textContent()) === 'Wheels', 'Ctrl+Alt+M comments on the words chosen');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('comments'));
