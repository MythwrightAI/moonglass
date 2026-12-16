// A panel as one module for an app that runs (moonglass-159): its own code and the kit's plain functions in it, its styles put
// on the page as it is loaded, and Preact and the kit's parts the app's own (`shareParts`), so there is one of each.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { modules } from '../../src/check/browser.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SHARED = { preact: 'preact', 'preact/hooks': 'hooks', 'preact/jsx-runtime': 'jsx' };

/** Writes the panel of `folder` to `out`; why it cannot be, or null. */
export async function built(folder, out) {
  const esbuild = await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href);
  const kitParts = join(KIT, 'src/preact/index.ts');
  const shared = { name: 'shared', setup(build) {
    build.onResolve({ filter: /^preact(\/.*)?$/ }, (one) => (SHARED[one.path] ? { path: one.path, namespace: 'shared' } : undefined));
    build.onResolve({ filter: /^\./ }, (one) => {
      const at = resolve(one.resolveDir, one.path);
      if (at === kitParts) return { path: 'kit', namespace: 'shared' };
      if (at.startsWith(join(KIT, 'src/preact/'))) return { errors: [{ text: `${relative(folder, at)} is the kit's own: import what you need from ${relative(folder, kitParts)}, so the app has one of it.` }] };
      return undefined;
    });
    build.onLoad({ filter: /.*/, namespace: 'shared' }, (one) => ({ loader: 'js', contents: `const all = globalThis.moonglassParts; if (!all) throw new Error('The app shares no parts: call shareParts(kit) once as it starts.'); module.exports = all.${one.path === 'kit' ? 'kit' : SHARED[one.path]};` }));
  } };
  try {
    const said = await esbuild.build({ stdin: { contents: `${existsSync(join(folder, 'panel.css')) ? "import './panel.css';" : ''}export { view, parts } from './view.tsx';`, resolveDir: folder, loader: 'ts' }, plugins: [shared], bundle: true, format: 'esm', target: 'es2022', jsx: 'automatic', jsxImportSource: 'preact', write: false, outdir: '/part', logLevel: 'silent', minify: true });
    const of = (end) => said.outputFiles.find((one) => one.path.endsWith(end))?.text ?? '';
    const style = of('.css');
    const name = JSON.stringify(`part-${relative(dirname(folder), folder)}`);
    const worn = style ? `{const id=${name};const was=document.getElementById(id);const one=document.createElement('style');one.id=id;one.textContent=${JSON.stringify(style)};was?was.replaceWith(one):document.head.append(one)}\n` : '';
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, worn + of('.js'));
    return null;
  } catch (error) {
    return (error.errors ?? []).map((one) => `${one.location ? `${one.location.file}:${one.location.line}: ` : ''}${one.text}`).join('\n') || error.message;
  }
}
