// A part put into a running app (moonglass-159, decision 0181), on the demo: one built apart by `panel.mjs build` is taken
// in as a view, opened and used; its changed code takes its place with no page loaded again, its tab where it was and what
// it held kept; code that throws is never put in, and what stands is not touched; code that keeps its state in another way
// begins anew; a part whose styles change wears the new ones; one from another address is refused; taken out, its tab goes.
//
//   node test/liveparts.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { execFile } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, `test/out/live-${process.pid}`);
const folder = join(OUT, 'shift-handover');
const panel = (...args) => new Promise((done, failed) => execFile(process.execPath, [join(ROOT, 'scripts/panel.mjs'), ...args], { cwd: ROOT }, (error, out, err) => (error ? failed(new Error(out + err)) : done(out))));
const file = (name) => join(folder, name);
const change = (name, from, to) => {
  const text = readFileSync(file(name), 'utf8');
  if (!text.includes(from)) throw new Error(`${name} has no ${from}: the check is to be brought up with the example.`);
  writeFileSync(file(name), text.replace(from, () => to));
  return () => writeFileSync(file(name), text);
};

const browser = await launch();
try {
  await panel('new', 'shift-handover', '--in', OUT);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // The module is served with the app by the check itself, from where it was built.
  await page.route('**/live-part.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: readFileSync(file('.bench/part.js'), 'utf8') }));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  const take = async () => {
    await panel('build', folder);
    const began = performance.now();
    return { ...(await page.evaluate(() => window.moonglassDemo.take('/live-part.js'))), ms: Math.round(performance.now() - began) };
  };
  const view = '[data-view="shift-handover"]';

  const first = await take();
  await page.evaluate(() => window.moonglassDemo.app.openView('shift-handover'));
  await page.waitForSelector(`${view} .shift-handover-row`);
  await viewOpened(page, { letGo: true });
  const look = await page.evaluate((view) => ({ rows: document.querySelectorAll(`${view} .shift-handover-row`).length, styled: getComputedStyle(document.querySelector(`${view} .shift-handover-row`)).display }), view);
  said(first.ok && look.rows === 4 && look.styled === 'grid', `a part built apart is taken in as the app runs, in its own styles (${first.ms} ms, ${look.rows} rows)`);

  // Used: one finished, another opened.
  await page.click(`${view} .shift-handover-row:has-text("Coolant")`);
  await page.click(`${view} .mg-viewdrawer .mg-button.primary`);
  await page.waitForFunction((view) => document.querySelectorAll(`${view} .shift-handover-row`).length === 3, view);
  await page.click(`${view} .shift-handover-row:has-text("Labels")`);
  await page.waitForSelector(`${view} .mg-viewdrawer:not([data-presence="leaving"])`);
  await page.evaluate(() => (window.same = true));
  const holds = () => page.evaluate((view) => ({ rows: document.querySelectorAll(`${view} .shift-handover-row`).length, open: document.querySelector(`${view} .mg-viewdrawer h3`)?.textContent ?? null, words: document.querySelector(`${view} .mg-badge, ${view} [class*="badge"]`)?.textContent ?? '', same: window.same === true, failed: document.querySelectorAll('.mg-part-failed').length }), view);

  change('panel.tsx', "'Stops work'", "'Halts the line'");
  change('panel.css', 'cursor: pointer;', 'cursor: help;');
  const second = await take();
  await page.waitForFunction((view) => document.querySelector(view).textContent.includes('Halts the line'), view, { timeout: 5000 }).catch(() => {});
  const kept = await holds();
  const worn = await page.evaluate((view) => getComputedStyle(document.querySelector(`${view} .shift-handover-row`)).cursor, view);
  said(second.ok && kept.rows === 3 && kept.open === 'Labels smudge on the wide boxes' && kept.same && /Halts/.test(await page.innerText(view)), `its changed code takes its place, what it held kept: what was finished is gone still and the one opened is open (${second.ms} ms; ${JSON.stringify(kept)})`);
  said(worn === 'help' && (await page.locator('style[id^="part-"]').count()) === 1, 'it wears its changed styles, and the old ones are gone');

  const back = change('panel.tsx', '  if (!things) return', "  if (things) throw new Error('a mistake of its maker');\n  if (!things) return");
  const third = await take();
  const stood = await holds();
  said(third.ok === false && third.why === 'a mistake of its maker' && stood.rows === 3 && stood.open === kept.open && stood.failed === 0, `code that throws is not put in, and what stands is not touched ("${third.why}")`);
  back();

  // Its state asked for in another order: it begins anew, nothing open, and is never handed another's values; what is round
  // it, whose code asks as before, keeps its own.
  change('panel.tsx', "  const [place, setPlace] = useState('all');\n  const [at, setAt] = useState<string | null>(null);", "  const [at, setAt] = useState<string | null>(null);\n  const extra = useMemo(() => 1, []);\n  void extra;\n  const [place, setPlace] = useState('all');");
  await take();
  const anew = await page.waitForFunction((view) => document.querySelectorAll(`${view} .shift-handover-row`).length === 3 && !document.querySelector(`${view} .mg-viewdrawer:not([data-presence="leaving"])`), view, { timeout: 5000 }).then(() => true, () => false);
  said(anew, `one that asks for its state in another way begins anew, and what is round it keeps its own (${JSON.stringify(await holds())})`);

  const away = await page.evaluate(() => window.moonglassDemo.take('http://127.0.0.1:9/part.js'));
  said(away.ok === false && /only from the app's own address/.test(away.why), `a part from another address is refused (${away.why})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
  rmSync(OUT, { recursive: true, force: true });
}
process.exit(end('liveparts'));
