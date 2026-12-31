// Comments given another store while they stay drawn (moonglass-438), on a page of its own: as for another text, or once
// somebody else is signed in. Nothing written or on its way for the last store is shown under the new one or written into
// it, and the first store given back has its words.
//
//   node test/commentstores.mjs      it needs ./build's node_modules and no server
import { build } from 'esbuild';
import { launch, reporter } from '../src/check/browser.mjs';

const contents = `
import './src/styles/moonglass.css';
import { h, render } from 'preact';
import { CommentedText, commentDrafts } from './src/preact/index.ts';

const text = 'Kale by the gate, beans along the fence.';
const waiting = [];
const source = {
  threads: () => [{ id: 't', anchor: { start: 0, end: 4, quote: 'Kale' }, resolved: false, said: [{ id: 's', who: 'Mina', text: 'Which?' }] }],
  start: () => new Promise((done) => waiting.push(done)),
  reply: () => new Promise((done) => waiting.push(done)),
  resolve: () => true,
};
const stores = { first: commentDrafts(), next: commentDrafts() };
stores.first.set({ replies: { t: 'Mine' }, begun: { words: 'My new one', anchor: { start: 8, end: 16, quote: 'the gate' } }, open: 't' });
stores.next.set({ replies: {}, begun: { words: 'Theirs', anchor: { start: 18, end: 23, quote: 'beans' } } });
window.show = (name) => render(h(CommentedText, { text, source, label: 'Beds', people: [], me: 'Sol', drafts: stores[name] }), document.getElementById('stage'));
window.refuse = () => waiting.splice(0).forEach((done) => done('Not now.'));
window.kept = (name) => stores[name].get();
`;
const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'js', contents }, bundle: true, write: false, outdir: 'out', jsx: 'automatic', jsxImportSource: 'preact' });
const file = (ending) => bundle.outputFiles.find((one) => one.path.endsWith(ending)).text;
const { said, end } = reporter();
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setContent('<!doctype html><html data-tier="flat"><body style="background:var(--mg-panel-solid);color:var(--mg-text)"><div id="stage"></div></body></html>');
  await page.addStyleTag({ content: file('.css') });
  await page.addScriptTag({ content: file('.js') });
  const boxes = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.mg-thread')].map((one) => [one.dataset.thread, one.querySelector('textarea')?.value ?? null])));
  const show = async (name) => {
    await page.evaluate((name) => window.show(name), name);
    await page.waitForTimeout(100);
  };

  await show('first');
  const mine = await boxes();
  said(mine.new === 'My new one' && mine.t === 'Mine', `what a store keeps is in the boxes as they are drawn (${JSON.stringify(mine)})`);
  await show('next');
  const theirs = await boxes();
  said(theirs.new === 'Theirs' && theirs.t === null, `another store in its place shows its own words and none of the last’s (${JSON.stringify(theirs)})`);

  await show('first');
  await page.focus('[data-thread="t"] textarea');
  await page.keyboard.press('Enter');
  await page.focus('[data-thread="new"] textarea');
  await page.keyboard.press('Enter');
  await show('next');
  await page.evaluate(() => window.refuse());
  await page.waitForTimeout(100);
  const after = await boxes();
  const next = await page.evaluate(() => window.kept('next'));
  said(after.new === 'Theirs' && next.begun.words === 'Theirs' && Object.keys(next.replies).length === 0, `refused after the change, nothing of it is shown or kept under the new one (${JSON.stringify(after)})`);
  await show('first');
  const back = await boxes();
  said(back.new === 'My new one' && (await page.evaluate(() => window.kept('first').replies.t)) === 'Mine', `and the first store has its words back (${JSON.stringify(back)})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('commentstores'));
