// Where an option's value, a component's tag and a statement begin and end, as TypeScript's own parser reads them: a bracket in a comment, a string or a pattern is
// none of the code's, nor is a > there the end of a tag, so no count of signs can say it (moonglass-250). The parser is the compiler's own, at the one version locked here;
// it is handed the texts and reads no file of the app's. It runs in a process of its own, since it writes to its parent's errors as it is
// stopped, and those are the command's.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MODULES } from './options.mjs';

/**
 * What is written in these files (a Map of texts by path), by file, its places counted in the text: each named value `{ name, at, start, end }`,
 * each opening tag `{ at, start, end, spread }`, `at` its `<` and `start` its name, and each statement `{ start, end, spread }`, `spread` where
 * other properties are taken in with `...`. A syntax fault rules out using any bounds.
 */
export function syntaxOf(files) {
  const ran = spawnSync(process.execPath, [import.meta.filename], { input: JSON.stringify([...files]), encoding: 'utf8', maxBuffer: 1e9 });
  if (ran.status !== 0) throw new Error(ran.error?.message ?? (ran.stderr.split('\n').find((line) => /Error/.test(line)) ?? `the parser ended with ${ran.status}`));
  return new Map(JSON.parse(ran.stdout));
}

async function parsed(files) {
  const from = (path) => import(pathToFileURL(join(MODULES, 'typescript/dist', path)).href);
  const [{ API }, { SyntaxKind }] = await Promise.all([from('api/sync/api.js'), from('ast/index.js')]);
  const VALUED = [SyntaxKind.JsxAttribute, SyntaxKind.PropertyAssignment, SyntaxKind.MethodDeclaration];
  const TAGS = [SyntaxKind.JsxOpeningElement, SyntaxKind.JsxSelfClosingElement];
  const SPREAD = [SyntaxKind.JsxSpreadAttribute, SyntaxKind.SpreadAssignment];
  const pathOf = (file) => `/app/${file.replaceAll('\\', '/')}`;
  const compilerOptions = { noLib: true, noResolve: true, allowJs: true, jsx: 'preserve', types: [] };
  const held = new Map(files.map(([file, text]) => [pathOf(file), text.replace(/^\uFEFF/, '')]));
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
  try {
    const { program } = api.updateSnapshot({ openProjects: ['/app/tsconfig.json'] }).getProjects()[0];
    return files.map(([file, text]) => read(program, file, text));
  } finally {
    api.close();
  }

  function read(program, file, text) {
    const source = program.getSourceFile(pathOf(file));
    if (!source) throw new Error(`the compiler does not read ${file}`);
    // We stripped a byte-order mark, which the app's text has.
    const by = text.startsWith('\uFEFF') ? 1 : 0;
    const faults = program.getSyntacticDiagnostics(pathOf(file)).map(({ pos, text: message }) => ({
      line: source.getLineAndCharacterOfPosition(pos).line + 1, message,
    }));
    const values = [];
    const tags = [];
    const bounds = [];
    const spreads = [];
    if (faults.length) return [file, { faults, values, tags, statements: [] }];
    const strings = [];
    const imports = [];
    const walk = (node) => {
      const { kind } = node;
      if (kind === SyntaxKind.JsxText) strings.push({ start: node.pos + by, end: node.end + by });
      if ([SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral, SyntaxKind.TemplateHead,
        SyntaxKind.TemplateMiddle, SyntaxKind.TemplateTail].includes(kind)) {
        const tail = kind === SyntaxKind.TemplateHead || kind === SyntaxKind.TemplateMiddle ? 2 : 1;
        strings.push({ start: node.getStart(source) + by + 1, end: node.end + by - tail });
      }
      if (kind === SyntaxKind.ImportDeclaration && !node.importClause?.name) {
        const names = node.importClause?.namedBindings?.elements;
        if (names?.length === 1) {
          const name = names[0].propertyName ?? names[0].name;
          const path = node.moduleSpecifier;
          imports.push({ name: name.text, at: name.getStart(source) + by, start: path.getStart(source) + by + 1, end: path.end + by - 1 });
        }
      }
      if (VALUED.includes(node.kind)) {
        // A method is its own value, from its name on; a name alone (`{ onOpen }`, `<Board onOpen />`) has none written there.
        const value = node.kind === SyntaxKind.MethodDeclaration ? { pos: node.name.end, end: node.end } : node.initializer;
        if (value) values.push({ name: node.name.text, at: node.name.getStart(source) + by, start: value.pos + by, end: value.end + by });
      }
      if (TAGS.includes(node.kind)) tags.push({
        at: node.getStart(source) + by, start: node.tagName.getStart(source) + by, end: node.end + by,
        spread: node.attributes.properties.some((one) => one.kind === SyntaxKind.JsxSpreadAttribute),
      });
      if (SPREAD.includes(node.kind) || (node.kind === SyntaxKind.BindingElement && node.dotDotDotToken)) spreads.push(node.getStart(source) + by);
      for (const one of node.statements ?? []) bounds.push({ start: one.getStart(source) + by, end: one.end + by });
      node.forEachChild((child) => void walk(child));
    };
    walk(source);
    const statements = bounds.map((one) => ({ ...one, spread: spreads.some((at) => one.start <= at && at < one.end) }));
    return [file, { faults, values, tags, statements, strings, imports }];
  }
}

if (process.argv[1] === import.meta.filename) process.stdout.write(JSON.stringify(await parsed(JSON.parse(readFileSync(0, 'utf8')))));
