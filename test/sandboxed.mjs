// Each template exported as one HTML file (scripts/template.mjs), run as ArgoFab runs a prototype: in a frame
// sandboxed to its scripts alone, with no origin of its own, under a policy that lets it fetch nothing. Held to:
// it draws, throws nothing, asks the network for nothing, its keys work inside the frame, it does without the
// storage it is refused, and it answers the page around it with its layout and takes one back. The simulation is
// exported a second time with an app's own model and stage bundled in (`--code`, decision 0124), which draws its stage.
//
//   node test/sandboxed.mjs        no server needed: the pages are handed to the browser as they are asked for

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, reporter } from '../src/check/browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// ArgoFab's policy for a prototype, word for word.
const POLICY = ["default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'", 'img-src data: blob:', 'font-src data:', 'media-src data: blob:', "frame-ancestors 'self' http://host.test", "form-action 'none'", "base-uri 'none'", 'sandbox allow-scripts'].join('; ');
const HOST = `<!doctype html><html><body style="margin:0;background:#000"><iframe id="proto" sandbox="allow-scripts" src="http://proto.test/prototype.html" style="border:0;width:100vw;height:100vh;display:block"></iframe>
<script>window.heard = []; addEventListener('message', (m) => window.heard.push(m.data));</script></body></html>`;

const scratch = mkdtempSync(join(tmpdir(), 'moonglass-sandboxed-'));
const browser = await launch();
const { said, end } = reporter();
try {
  for (const [id, key, code] of [['video-editor', 'j'], ['image-editor', 'v'], ['spreadsheet', 'Alt+3'], ['content-editor', 'Alt+4'], ['simulation', 'Alt+3'], ['simulation', 'Alt+3', 'examples/simulation/code.ts']]) {
    const file = join(scratch, `${id}${code ? '-code' : ''}.html`);
    const began = Date.now();
    execFileSync(process.execPath, [join(root, 'scripts/template.mjs'), id, '--out', file, '--title', 'Sandboxed', '--options', '{"commands":[{"name":"Publish","key":"mod+shift+p","menu":"File"}]}', ...(code ? ['--code', join(root, code)] : [])], { stdio: 'pipe' });
    const took = Date.now() - began;
    const html = readFileSync(file, 'utf8');
    said(took < 3000 && !/<link|<script[^>]+src=|https?:\/\/(?!www\.w3\.org)/.test(html.replace(/<script>[\s\S]*?<\/script>/g, '')), `${id}: exported as one file of ${Math.round(html.length / 1024)} KB in ${took} ms, with nothing outside it`);

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    const asked = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url === 'http://host.test/') return route.fulfill({ contentType: 'text/html', body: HOST });
      if (url === 'http://proto.test/prototype.html') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html, headers: { 'content-security-policy': POLICY, 'cache-control': 'no-store' } });
      asked.push(url);
      return route.abort();
    });
    await page.goto('http://host.test/');
    const frame = page.frameLocator('#proto');
    await frame.locator('.tpl').waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    const inner = page.frames().find((one) => one.url().startsWith('http://proto.test/'));
    const title = await frame.locator('.mg-brand-name').textContent();
    const origin = await inner.evaluate(() => origin);
    said(title === 'Sandboxed' && origin === 'null', `${id}: draws in the sandboxed frame, of no origin (${origin}), titled from its options ("${title}")`);
    const storage = await inner.evaluate(() => {
      try {
        localStorage.getItem('x');
        return 'allowed';
      } catch {
        return 'refused';
      }
    });
    said(storage === 'refused', `${id}: the frame is refused storage (${storage}), and the template does without it`);
    if (code) {
      await frame.locator('.sim-drawn-surface[data-draws]').waitFor({ timeout: 5000 });
      const drawn = await frame.locator('[data-sim-drawn]').getAttribute('aria-label');
      said(/^A wood of 64 by 64 cells/.test(drawn ?? ''), `${id} with ${code}: the app's own model plays in the frame and its stage draws ("${drawn}")`);
    }

    // Its keys work inside the frame: ? opens the sheet, and a key of its own does what it says. (On a spreadsheet's
    // grid ? is typed into the cell, as in any spreadsheet, so the keyboard is given to the bar first.)
    await frame.locator('.mg-topbar').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('?');
    await page.waitForTimeout(250);
    const sheet = await frame.locator('.mg-sheet-group h3').count();
    await page.keyboard.press('Escape');
    said(sheet >= 2, `${id}: ? opens the shortcuts sheet inside the frame`);
    const before = await inner.evaluate(() => JSON.stringify([window.moonglassTemplate.app.tool, window.moonglassTemplate.layout()]));
    await frame.locator('.mg-topbar').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    const after = await inner.evaluate(() => JSON.stringify([window.moonglassTemplate.app.tool, window.moonglassTemplate.layout()]));
    const playing = id === 'video-editor' ? await frame.locator('.mg-tbtn-play[aria-pressed="true"]').count() : 0;
    said(id === 'video-editor' ? playing === 1 : after !== before, `${id}: ${key} works inside the frame`);
    if (id === 'video-editor') await page.keyboard.press('k');
    await page.keyboard.press('Control+Shift+P');
    await page.waitForTimeout(200);
    const word = await frame.locator('.tpl-said').textContent().catch(() => '');
    said(/Publish: a label/.test(word), `${id}: a command the agent added as a label is keyed and says it is a label ("${word}")`);

    // The page around it asks for the layout and is told it; it hands one back and the frame takes it.
    await page.evaluate(() => document.getElementById('proto').contentWindow.postMessage({ type: 'moonglass:layout?' }, '*'));
    await page.waitForTimeout(200);
    const told = await page.evaluate(() => window.heard.filter((one) => one?.type === 'moonglass:layout').at(-1));
    said(told?.template === id && told.layout?.dock?.root, `${id}: answers the page around it with its layout`);
    const first = told.layout.dock.root.kind === 'split' ? told.layout.dock.root.first : told.layout.dock.root;
    const closing = (first.kind === 'group' ? first : first.first).tabs?.[0] ?? null;
    if (closing) {
      const changed = JSON.parse(JSON.stringify(told.layout));
      const drop = (node) => (node.kind === 'group' ? { ...node, tabs: node.tabs.filter((tab) => tab !== closing), active: node.active === closing ? (node.tabs.find((tab) => tab !== closing) ?? null) : node.active } : { ...node, first: drop(node.first), second: drop(node.second) });
      changed.dock.root = drop(changed.dock.root);
      await page.evaluate((layout) => document.getElementById('proto').contentWindow.postMessage({ type: 'moonglass:apply', layout }, '*'), changed);
      await page.waitForTimeout(300);
      const gone = (await frame.locator(`[data-view="${closing}"]`).count()) === 0;
      said(gone, `${id}: takes a layout handed to it by the page around it (${closing} closed)`);
    }
    said(asked.length === 0, `${id}: asked the network for nothing${asked.length ? `: ${asked.join(', ')}` : ''}`);
    said(errors.length === 0, `${id}: threw nothing in the frame${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await page.close();
  }

  // The messaging template has no bar to press: from its first words to a card opened and closed, in a frame that may not
  // write an address.
  {
    const file = join(scratch, 'messaging.html');
    execFileSync(process.execPath, [join(root, 'scripts/template.mjs'), 'messaging', '--out', file, '--options', '{"pace":0}'], { stdio: 'pipe' });
    const html = readFileSync(file, 'utf8');
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    const asked = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url === 'http://host.test/') return route.fulfill({ contentType: 'text/html', body: HOST });
      if (url === 'http://proto.test/prototype.html') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html, headers: { 'content-security-policy': POLICY, 'cache-control': 'no-store' } });
      asked.push(url);
      return route.abort();
    });
    await page.goto('http://host.test/');
    const frame = page.frameLocator('#proto');
    await frame.locator('.msg-room textarea').fill('A shop.');
    await frame.locator('.msg-room textarea').press('Enter');
    await frame.locator('.msg-card[data-thing="plan"]').click();
    const opened = frame.locator('[data-messaging-opened]:not([data-presence="leaving"])');
    await opened.waitFor({ timeout: 5000 });
    const title = await opened.locator('.msg-title').textContent();
    await page.keyboard.press('Escape');
    const gone = await opened.waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false);
    said(title === 'The plan' && gone, `messaging: in the frame the first words make the app, ${title} opens and Esc closes it`);
    said(asked.length === 0 && errors.length === 0, `messaging: asked the network for nothing and threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}${asked.length ? `: ${asked.join(', ')}` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(scratch, { recursive: true, force: true });
}
process.exit(end('sandboxed'));
