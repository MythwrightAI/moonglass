// A whole app of one's own (moonglass-166): built into one page with everything in it, which opens by itself from a disk
// or in a sandboxed frame, and looked at: whether it builds, its types, its tests, what it says wrong as it runs, which
// commands no key reaches, and a picture of it dark and light. `scripts/panel.mjs` asks for both.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, modules } from '../../src/check/browser.mjs';
import { played } from './played.mjs';
import { typesOf } from './types.mjs';
import { run } from './run.mjs';

/**
 * Writes the app of `folder` (its index.html, main.tsx and app.css) to `out` as one page; why it cannot be, or null. One for
 * `working` on is built as such, so that the kit says what an app is better with.
 */
export async function paged(folder, out, { working = false } = {}) {
  const esbuild = await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href);
  try {
    const { outputFiles } = await esbuild.build({ entryPoints: [join(folder, 'main.tsx'), join(folder, 'app.css')], bundle: true, minify: !working, format: 'esm', target: 'es2022', jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [modules], outdir: '/app', entryNames: '[name]', write: false, logLevel: 'silent', loader: { '.svg': 'dataurl', '.png': 'dataurl', '.woff2': 'dataurl' } });
    const of = (end) => outputFiles.find((one) => one.path.endsWith(end)).text;
    const page = readFileSync(join(folder, 'index.html'), 'utf8');
    const [sheet, script] = [/<link rel="stylesheet"[^>]*>/, /<script type="module" src="[^"]*"><\/script>/];
    if (!sheet.test(page) || !script.test(page)) return 'index.html has no <link rel="stylesheet" …> or no <script type="module" src="…"></script>: its styles and its script are put in their place.';
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, page.replace(sheet, () => `<style>${of('app.css')}</style>`).replace(script, () => `<script type="module">${of('main.js').replace(/<\/(script)/gi, '<\\/$1')}</script>`));
    return null;
  } catch (error) {
    return (error.errors ?? []).map((one) => `${one.location ? `${relative(folder, resolve(one.location.file))}:${one.location.line}: ` : ''}${one.text}`).join('\n') || error.message;
  }
}

const HERE = dirname(fileURLToPath(import.meta.url));

/** The states an app names in `states.ts`, as a script for its page (`window.appStates`); null where it names none, or why not. */
async function statesOf(folder) {
  if (!existsSync(join(folder, 'states.ts'))) return { script: null };
  const esbuild = await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href);
  try {
    const { outputFiles } = await esbuild.build({ stdin: { contents: `import { states } from './states.ts'; import { handsOn, settled } from ${JSON.stringify(join(HERE, 'state.ts'))};
      window.appStates = { names: Object.keys(states), go: async (name) => { const one = states[name]; await settled(); await (typeof one === 'function' ? one : one.then)?.({ ...handsOn(document.body), app: window.app }); await settled(); return one.keys ?? []; }, settled };`, resolveDir: folder, loader: 'ts' }, bundle: true, format: 'iife', target: 'es2022', nodePaths: [modules], write: false, logLevel: 'silent' });
    return { script: outputFiles[0].text };
  } catch (error) {
    return { script: null, why: (error.errors ?? []).map((one) => `${one.location ? `${one.location.file}:${one.location.line}: ` : ''}${one.text}`).join('\n') || error.message };
  }
}

/** Each state in a page of its own, as the app opens and then brought to it: its picture, and what went wrong in it. */
async function brought(browser, out, kept, script, wrong) {
  const pictures = [];
  const opened = async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(pathToFileURL(out).href);
    await page.waitForFunction(() => document.querySelector('.mg-view, .mg-workbench'), undefined, { timeout: 8000 });
    await page.addScriptTag({ content: script });
    return page;
  };
  const first = await opened();
  const names = await first.evaluate(() => window.appStates.names);
  await first.context().close();
  const shots = [];
  for (const name of names) {
    const page = await opened();
    page.on('pageerror', (error) => wrong.push(`in the state “${name}” it threw: ${error.message}`));
    page.on('console', (one) => one.type() === 'error' && wrong.push(`in the state “${name}” it logged: ${one.text().slice(0, 300)}`));
    const before = await page.screenshot();
    try {
      for (const key of await page.evaluate((name) => window.appStates.go(name), name)) {
        const missing = await played(page, key);
        if (missing) throw new Error(missing);
      }
      await page.evaluate(() => window.appStates.settled());
    } catch (error) {
      wrong.push(`the state “${name}” was not come to: ${error.message.split('\n')[0].replace(/^page\.evaluate: (Error: )?/, '')}`);
    }
    const shot = await page.screenshot();
    if (shot.equals(before)) wrong.push(`the state “${name}” looks as the app does when it opens`);
    shots.push({ name, shot: shot.toString('base64') });
    await page.context().close();
  }
  if (shots.length) {
    const page = await browser.newPage({ viewport: { width: 1480, height: 900 } });
    const text = (said) => said.replace(/[&<>]/g, (one) => `&#${one.charCodeAt(0)};`);
    await page.setContent(`<style>body{margin:0;padding:10px;background:#26282d;color:#e8e8ea;font:13px system-ui,sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:14px 10px}figure{margin:0}figcaption{margin-bottom:4px}img{display:block;width:720px;outline:1px solid #555}</style>${shots.map((one) => `<figure><figcaption>${text(one.name)}</figcaption><img src="data:image/png;base64,${one.shot}"></figure>`).join('')}`);
    const path = join(kept, 'states.png');
    await page.screenshot({ path, fullPage: true });
    await page.close();
    pictures.push(path);
  }
  return { pictures, names };
}

/** The app looked at: what is wrong, a sentence each, and its pictures. */
export async function looked(folder) {
  const kept = join(folder, '.bench');
  mkdirSync(kept, { recursive: true });
  writeFileSync(join(kept, '.gitignore'), '*\n');
  const out = join(kept, 'index.html');
  const why = await paged(folder, out, { working: true });
  if (why) return { wrong: [`it does not build:\n${why}`], pictures: [], says: '' };
  const wrong = [];
  const { script, why: unread } = await statesOf(folder);
  if (unread) wrong.push(`its states.ts does not build:\n${unread}`);
  for (const one of readdirSync(kept)) if (one.endsWith('.png')) rmSync(join(kept, one));
  const tests = readdirSync(folder).filter((one) => one.endsWith('.test.ts'));
  const beside = Promise.all([typesOf(folder), tests.length ? run(process.execPath, ['--test', ...tests], folder) : { ok: false, said: 'There is no test of what it decides: write one beside it, as work.test.ts.' }]);
  const browser = await launch({ args: ['--disable-gpu'] });
  const pictures = [];
  let says = '';
  let said = '';
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', (error) => wrong.push(`it threw: ${error.message}`));
    page.on('console', (one) => one.type() === 'error' && wrong.push(`logged as an error: ${one.text().slice(0, 300)}`));
    page.on('console', (one) => one.type() === 'warning' && wrong.push(`warned of: ${one.text().slice(0, 300)}`));
    page.on('request', (one) => /^https?:/.test(one.url()) && wrong.push(`it asks the network for ${one.url().slice(0, 120)}: a prototype fetches nothing`));
    await page.goto(pathToFileURL(out).href);
    const drawn = await page.waitForFunction(() => document.querySelector('.mg-view, .mg-workbench'), undefined, { timeout: 8000 }).then(() => true, () => false);
    if (!drawn) wrong.push('nothing of it was drawn in 8 seconds');
    for (const light of [false, true]) {
      await page.evaluate((light) => (light ? (document.documentElement.dataset.light = 'true') : delete document.documentElement.dataset.light), light);
      await page.waitForTimeout(300);
      const path = join(kept, `${light ? 'light' : 'dark'}.png`);
      await page.screenshot({ path });
      pictures.push(path);
    }
    const found = await page.evaluate(() => ({ views: document.querySelectorAll('.mg-tab[role="tab"]').length, commands: window.app?.commands?.list().length ?? null, unkeyed: window.app?.unreachable?.().map((one) => `${one.id} (${one.name})`) ?? [] }));
    for (const one of found.unkeyed) wrong.push(`no key reaches the command ${one}: bind one, or say it is \`paletteOnly\``);
    await page.close();
    if (script) {
      const { pictures: more, names } = await brought(browser, out, kept, script, wrong);
      pictures.push(...more);
      said = `, ${names.length} states`;
    }
    says = `${found.views} panels${found.commands === null ? '' : `, ${found.commands} commands`}${said}`;
  } finally {
    await browser.close();
  }
  const [types, tested] = await beside;
  if (!types.ok) wrong.push(`its types are wrong:\n${types.said}`);
  if (!tested.ok) wrong.push(`its tests: ${tested.said.split('\n').filter((one) => !/^[ℹ✔]/.test(one)).slice(0, 25).join('\n')}`);
  return { wrong: [...new Set(wrong)], pictures, says };
}
