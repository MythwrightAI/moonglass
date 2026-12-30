#!/usr/bin/env node
// Writes an editor template as one self-contained HTML file: its script and styles inside it, its options and layout
// in a JSON block, nothing fetched, nothing kept. It runs in a sandboxed frame with no origin (ArgoFab's prototype
// frame), so an agent starts a prototype from it in under a second and edits from there (docs/templates.md). Its head
// says the kit's palette (`KIT_PALETTE`, moonglass-102), so the page round it may offer its colours to be changed.
//
//   node scripts/template.mjs <id> --out file.html [--options options.json|'{"…"}'] [--layout layout.json]
//                                  [--title "…"] [--accent "#ff6b4a"] [--code module.ts]
//   node scripts/template.mjs --list                 every template, its panels and options
//   node scripts/template.mjs --find "an NLE for trailers"
//
// esbuild is read from this repository's own node_modules (MOONGLASS_NODE_MODULES names another), as ./build reads
// it. Nothing is downloaded.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findTemplates, optionsOf, readLayout } from '../src/core/templates.ts';
import { contentInfo } from '../src/templates/content/info.ts';
import { messagingInfo } from '../src/templates/messaging/info.ts';
import { simulationInfo } from '../src/templates/simulation/info.ts';
import { KIT_PALETTE, PALETTE_META } from '../src/core/framepalette.ts';
import { imageInfo } from '../src/templates/image/info.ts';
import { sheetInfo } from '../src/templates/sheet/info.ts';
import { videoInfo } from '../src/templates/video/info.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MODULES = process.env.MOONGLASS_NODE_MODULES ?? resolve(ROOT, 'node_modules');

/** Each template: its data, the module and export of its parts, and its own styles. */
const TEMPLATES = {
  'video-editor': { info: videoInfo, module: 'src/templates/video/index.tsx', name: 'videoEditor', css: 'src/templates/video/video.css' },
  'image-editor': { info: imageInfo, module: 'src/templates/image/index.tsx', name: 'imageEditor', css: 'src/templates/image/image.css' },
  spreadsheet: { info: sheetInfo, module: 'src/templates/sheet/index.tsx', name: 'spreadsheet', css: 'src/templates/sheet/sheet.css' },
  'content-editor': { info: contentInfo, module: 'src/templates/content/index.tsx', name: 'contentEditor', css: 'src/templates/content/content.css' },
  simulation: { info: simulationInfo, module: 'src/templates/simulation/index.tsx', name: 'simulation', css: 'src/templates/simulation/simulation.css', code: true },
  messaging: { info: messagingInfo, module: 'src/templates/messaging/index.tsx', name: 'messaging', css: 'src/templates/messaging/messaging.css', code: true },
};

const fail = (sentence) => {
  console.error(`template: ${sentence}`);
  process.exit(1);
};

function args(list) {
  const said = { _: [] };
  for (let i = 0; i < list.length; i += 1) {
    const one = list[i];
    if (one === '--list' || one === '--help' || one === '-h') said[one.replace(/^-+/, '')] = true;
    else if (one.startsWith('--')) {
      const value = list[i + 1];
      if (value === undefined || value.startsWith('--')) fail(`${one} wants a value after it.`);
      said[one.slice(2)] = value;
      i += 1;
    } else said._.push(one);
  }
  return said;
}

/** A JSON value from a file, or from the text itself where it starts with `{`. */
function jsonOf(given, what) {
  const text = given.trim().startsWith('{') ? given : (() => {
    try {
      return readFileSync(given, 'utf8');
    } catch (error) {
      fail(`the ${what} file ${given} could not be read: ${error.message}`);
    }
  })();
  try {
    return JSON.parse(text);
  } catch (error) {
    fail(`the ${what} is not JSON: ${error.message}`);
  }
}

const said = args(process.argv.slice(2));
const all = Object.values(TEMPLATES).map((one) => one.info);

if (said.help || (!said._.length && !said.list && !said.find)) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).map((line) => line.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(said.help ? 0 : 1);
}

if (said.list) {
  for (const info of all) {
    console.log(`${info.id}: ${info.description}`);
    console.log(`  known as: ${info.words.join(', ')}`);
    console.log(`  panels: ${info.panels.map((one) => one.id).join(', ')}`);
    console.log(`  options: ${JSON.stringify(optionsOf(info).options)}`);
  }
  process.exit(0);
}

if (said.find) {
  const found = findTemplates(all, said.find);
  if (!found.length) fail(`no template fits "${said.find}"; --list shows them all.`);
  for (const info of found) console.log(`${info.id}: ${info.description}`);
  process.exit(0);
}

const id = said._[0];
const chosen = TEMPLATES[id];
if (!chosen) fail(`there is no template "${id}"; there are ${Object.keys(TEMPLATES).join(', ')} (--list says more).`);
if (!said.out) fail('say where to write it: --out file.html');

// Code the app hands the template beside its options (a simulation's own model and stage, decision 0124): a module whose
// default export is bundled into the file and handed to the template as it starts.
let code = null;
if (said.code !== undefined) {
  code = resolve(said.code);
  if (!existsSync(code)) fail(`the code module ${said.code} is not there.`);
  if (!chosen.code) fail(`${id} takes no code; only ${Object.entries(TEMPLATES).filter(([, one]) => one.code).map(([name]) => name).join(', ')} does.`);
}

const began = performance.now();
const options = { ...(said.options ? jsonOf(said.options, 'options') : {}) };
if (said.title !== undefined) options.title = said.title;
if (said.accent !== undefined) options.accent = said.accent;
const checked = optionsOf(chosen.info, options);
for (const problem of checked.problems) console.warn(`template: ${problem} (left out)`);
// Only the options the template has go into the file; a value that does not fit is said again as it opens.
const kept = Object.fromEntries(Object.entries(options).filter(([key]) => key in checked.options));
let layout;
if (said.layout) {
  layout = jsonOf(said.layout, 'layout');
  try {
    readLayout(layout, id, chosen.info.panels.map((one) => one.id));
  } catch (error) {
    fail(`the layout cannot be used: ${error.message}`);
  }
}

const require = createRequire(join(MODULES, 'noop.js'));
let esbuild;
try {
  esbuild = require('esbuild');
} catch {
  fail(`esbuild is not in ${MODULES}; fill node_modules (npm ci, or node scripts/fill-node-modules.mjs <folder>), or set MOONGLASS_NODE_MODULES.`);
}
const from = (path) => `./${relative(ROOT, join(ROOT, path)).split('\\').join('/')}`;
const [script, styles] = await Promise.all([
  esbuild.build({
    stdin: {
      contents: `import { boot } from '${from('src/templates/boot.ts')}';\nimport { ${chosen.name} } from '${from(chosen.module)}';\n${code ? `import code from ${JSON.stringify(code)};\nboot(${chosen.name}, code);` : `boot(${chosen.name});`}\n`,
      resolveDir: ROOT,
      loader: 'ts',
      sourcefile: 'template-entry.ts',
    },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    nodePaths: [MODULES],
    minify: true,
    legalComments: 'eof',
    logLevel: 'silent',
  }),
  esbuild.build({
    stdin: { contents: `@import '${from('src/templates/templates.css')}';\n@import '${from(chosen.css)}';\n`, resolveDir: ROOT, loader: 'css', sourcefile: 'template.css' },
    bundle: true,
    write: false,
    minify: true,
    logLevel: 'silent',
  }),
]).catch((error) => fail(`the bundle failed: ${error.message}`));

const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const title = checked.options.title || chosen.info.name;
// Nothing inside may close the element it is in: `</script` in the script is written `<\/script`, and the JSON has
// no `<` at all.
const safe = (text) => text.replace(/<\/(script|style)/gi, '<\\/$1');
const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const html = `<!doctype html>
<html lang="en" data-tier="${checked.options.tier}" data-motion="eased" data-theme="${checked.options.theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="moon glass ${version}, template ${id}">
<meta name="${PALETTE_META}" content="${KIT_PALETTE}">
<title>${title.replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'))} · ${chosen.info.name}</title>
<style>${safe(styles.outputFiles[0].text)}</style>
</head>
<body data-view="${id}">
<div id="root"></div>
<script type="application/json" id="moonglass-template">${json({ template: id, options: kept, ...(layout ? { layout } : {}) })}</script>
<script>${safe(script.outputFiles[0].text)}</script>
</body>
</html>
`;
writeFileSync(said.out, html);
console.log(`Wrote ${said.out}: ${chosen.info.name} (${id}), ${Math.round(html.length / 1024)} KB, in ${Math.round(performance.now() - began)} ms.`);
