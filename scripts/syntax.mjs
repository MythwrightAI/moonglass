// Where the value given to an option begins and ends, as TypeScript's own parser reads it: a bracket in a comment, a string or a pattern is
// none of the code's, so no count of brackets can say it (moonglass-250). The parser is the compiler's own, at the one version locked here;
// it is handed the texts and reads no file of the app's. It runs in a process of its own, since it writes to its parent's errors as it is
// stopped, and those are the command's.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MODULES } from './options.mjs';

/** Each named value written in these files (a Map of texts by path): `{ name, at, start, end }` by file, its places counted in the text. */
export function valuesIn(files) {
  const ran = spawnSync(process.execPath, [import.meta.filename], { input: JSON.stringify([...files]), encoding: 'utf8', maxBuffer: 1e9 });
  if (ran.status !== 0) throw new Error(ran.error?.message ?? (ran.stderr.split('\n').find((line) => /Error/.test(line)) ?? `the parser ended with ${ran.status}`));
  return new Map(JSON.parse(ran.stdout));
}

async function parsed(files) {
  const from = (path) => import(pathToFileURL(join(MODULES, 'typescript/dist', path)).href);
  const [{ API }, { SyntaxKind }] = await Promise.all([from('api/sync/api.js'), from('ast/index.js')]);
  const VALUED = [SyntaxKind.JsxAttribute, SyntaxKind.PropertyAssignment, SyntaxKind.MethodDeclaration];
  const pathOf = (file) => `/app/${file.replaceAll('\\', '/')}`;
  const compilerOptions = { noLib: true, noResolve: true, allowJs: true, jsx: 'preserve', types: [] };
  const held = new Map(files.map(([file, text]) => [pathOf(file), text]));
  held.set('/app/tsconfig.json', JSON.stringify({ compilerOptions, files: files.map(([file]) => pathOf(file)) }));
  const api = new API({
    cwd: '/',
    fs: {
      readFile: (one) => held.get(one) ?? null,
      fileExists: (one) => held.has(one),
      directoryExists: (one) => [...held.keys()].some((each) => each.startsWith(one.endsWith('/') ? one : `${one}/`)),
      getAccessibleEntries: () => ({ files: [], directories: [] }),
      realpath: (one) => one,
    },
  });
  const { program } = api.updateSnapshot({ openProjects: ['/app/tsconfig.json'] }).getProjects()[0];
  const out = files.map(([file, text]) => {
    const source = program.getSourceFile(pathOf(file));
    if (!source) throw new Error(`the compiler does not read ${file}`);
    // The parser leaves out a byte-order mark, which the app's text has.
    const by = text.startsWith('\uFEFF') ? 1 : 0;
    const values = [];
    const walk = (node) => {
      if (VALUED.includes(node.kind)) {
        // A method is its own value, from its name on; a name alone (`{ onOpen }`, `<Board onOpen />`) has none written there.
        const value = node.kind === SyntaxKind.MethodDeclaration ? { pos: node.name.end, end: node.end } : node.initializer;
        if (value) values.push({ name: node.name.text, at: node.name.getStart(source) + by, start: value.pos + by, end: value.end + by });
      }
      node.forEachChild((child) => void walk(child));
    };
    walk(source);
    return [file, values];
  });
  api.close();
  return out;
}

if (process.argv[1] === import.meta.filename) process.stdout.write(JSON.stringify(await parsed(JSON.parse(readFileSync(0, 'utf8')))));
