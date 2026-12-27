// The extensions check of the built demo, in a headless Chromium (helpers in src/check/browser.mjs): Google Drive is
// turned on in the Extensions view, connected, and a file is opened from it and saved back, all against the stand-in
// of Drive's API (test/standin-drive.ts) on this machine. The page's requests to www.googleapis.com are answered by
// the stand-in, and accounts.google.com's sign-in library by a stand-in script that hands back the stand-in's token;
// any other request that would leave this machine is refused and fails the check.
//
//   node test/extensions.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, unreachable } from '../src/check/browser.mjs';
import { standInDrive } from './standin-drive.ts';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const drive = await standInDrive();
const browser = await launch();
const { said, end } = reporter();
const leaving = [];
// Google Identity Services, as much of it as the extension calls: a token client that answers with the stand-in's token.
const gis = `window.google = { accounts: { oauth2: {
  initTokenClient: (config) => ({ requestAccessToken: () => setTimeout(() => config.callback({ access_token: ${JSON.stringify(drive.token)}, expires_in: 3599, scope: config.scope })) }),
  revoke: (token, done) => done && done(),
} } };`;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  // Routes registered later are tried first: anything not answered below and not the demo itself is refused.
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(address) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    leaving.push(url);
    return route.abort();
  });
  await page.route('https://accounts.google.com/gsi/client', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: gis }));
  await page.route('https://www.googleapis.com/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const answered = await fetch(drive.url + url.pathname + url.search, { method: request.method(), headers: await request.allHeaders(), body: request.postDataBuffer() ?? undefined });
    await route.fulfill({ status: answered.status, headers: Object.fromEntries(answered.headers), body: Buffer.from(await answered.arrayBuffer()) });
  });

  await page.goto(address);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.mg-dock, [data-view]');

  await page.keyboard.press('Alt+x');
  const card = page.locator('[data-extension="google-drive"]');
  await card.waitFor();
  said((await card.locator('.mg-ext-status').textContent()) === 'off', 'Google Drive is offered, and off until it is turned on');
  await card.locator('button:has-text("Turn on")').click();
  const refused = await card.locator('[role="alert"]').textContent();
  said(/needs an OAuth client id/.test(refused ?? ''), `turned on with nothing given, it says what it needs ("${refused?.slice(0, 60)}…")`);
  await card.locator('input[name="clientId"]').fill('stand-in.apps.googleusercontent.com');
  await card.locator('button:has-text("Turn on")').click();
  await card.locator('.mg-ext-status:has-text("on")').waitFor();
  said(await card.locator('[data-setting="google-drive.scope"]').isVisible(), 'turned on, it shows its setting');

  await page.keyboard.press('Alt+f');
  const files = page.locator('[data-view="files"]');
  await files.locator('[role="radio"]:has-text("Google Drive")').click();
  const first = await files.locator('.mg-files-first p').textContent();
  said(/^Connect Google Drive first/.test(first ?? ''), `Drive asks to be connected first ("${first}")`);
  said(drive.requests.length === 0, 'nothing is sent to Drive before connecting');
  await files.locator('button:has-text("Connect")').click();
  await files.locator('.mg-files-entry:has-text("notes.txt")').waitFor();
  const names = await files.locator('.mg-files-name').allTextContents();
  said(names.join(',') === 'Plans/,Budget,notes.txt', `connected, it lists Drive's top folder from the stand-in (${names.join(', ')})`);

  await files.locator('.mg-files-entry:has-text("notes.txt")').click();
  const box = files.locator('.demo-file-text');
  await box.waitFor();
  const text = await box.inputValue();
  said(text === 'Line 1 needs a second welder.\n', `notes.txt opens through the Drive source (${JSON.stringify(text)})`);
  await box.fill('Line 1 has its second welder.\n');
  await page.keyboard.press('Control+s');
  await files.locator('.demo-file-said:has-text("Saved")').waitFor();
  const kept = [...drive.files.values()].find((one) => one.name === 'notes.txt')?.content.toString();
  said(kept === 'Line 1 has its second welder.\n', `Ctrl+S saves it back to Drive (${JSON.stringify(kept)})`);

  const missing = await unreachable(page);
  said(missing.length === 0, `every command has keys or is palette-only, the extension's included${missing.length ? `: ${missing.join(', ')}` : ''}`);

  await page.keyboard.press('Alt+x');
  await card.locator('button:has-text("Turn off")').click();
  const after = await page.evaluate(() => {
    const { app } = window.moonglassDemo;
    return { sources: app.fileSources.list().map((one) => one.id), commands: app.commands.list().filter((one) => one.id.startsWith('google-drive')).length };
  });
  said(after.sources.join(',') === 'local' && after.commands === 0, `turned off, Drive's source and commands are gone (${after.sources.join(', ')})`);
  await page.evaluate(() => {
    const { available } = window.moonglassDemo.app.extensions;
    for (const one of available.list()) available.remove(one.id);
  });
  const none = await page.locator('.mg-extensions .mg-ext-none').textContent({ timeout: 5000 }).catch(() => null);
  said(none?.includes('docs/extensions.md says how') && (await page.locator('.mg-extensions[role="list"]').count()) === 0, `with none offered, the app's own sentence is said ("${none}")`);
  said(leaving.length === 0, `no request left this machine${leaving.length ? `: ${leaving.join(', ')}` : ''}`);
} finally {
  await browser.close();
  await drive.close();
}
process.exit(end('extensions'));
