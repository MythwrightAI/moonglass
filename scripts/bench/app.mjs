// A whole app of one's own (moonglass-166): built into one page with everything in it, which opens by itself from a disk
// or in a sandboxed frame, and looked at: whether it builds, its types, its tests, what it says wrong as it runs, which
// commands no key reaches, and a picture of it dark and light. `scripts/panel.mjs` asks for both.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, modules } from '../../src/check/browser.mjs';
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

/** The app looked at: what is wrong, a sentence each, and its pictures. */
export async function looked(folder) {
  const kept = join(folder, '.bench');
  mkdirSync(kept, { recursive: true });
  writeFileSync(join(kept, '.gitignore'), '*\n');
  const out = join(kept, 'index.html');
  const why = await paged(folder, out, { working: true });
  if (why) return { wrong: [`it does not build:\n${why}`], pictures: [], says: '' };
  const wrong = [];
  const tests = readdirSync(folder).filter((one) => one.endsWith('.test.ts'));
  const beside = Promise.all([typesOf(folder), tests.length ? run(process.execPath, ['--test', ...tests], folder) : { ok: false, said: 'There is no test of what it decides: write one beside it, as work.test.ts.' }]);
  const browser = await launch({ args: ['--disable-gpu'] });
  const pictures = [];
  let says = '';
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
    says = `${found.views} panels${found.commands === null ? '' : `, ${found.commands} commands`}`;
  } finally {
    await browser.close();
  }
  const [types, tested] = await beside;
  if (!types.ok) wrong.push(`its types are wrong:\n${types.said}`);
  if (!tested.ok) wrong.push(`its tests: ${tested.said.split('\n').filter((one) => !/^[ℹ✔]/.test(one)).slice(0, 25).join('\n')}`);
  return { wrong: [...new Set(wrong)], pictures, says };
}
