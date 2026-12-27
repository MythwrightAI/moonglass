// A browser check opens only a page built from its own folder (moonglass-387). Small folders of their own on free ports,
// with no browser: the helper the checks use, what ./serve says of a port that is taken, and that no check writes the
// address itself.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test, type TestContext } from 'node:test';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const built = 1_700_000_000_000;

type Ran = { code: number; out: string; err: string };

function run(command: string, args: string[], env: Record<string, string> = {}): Promise<Ran> {
  const clean: NodeJS.ProcessEnv = { ...process.env };
  delete clean.MOONGLASS_PORT;
  return new Promise((done) => {
    execFile(command, args, { env: { ...clean, ...env }, cwd: tmpdir(), timeout: 30000 }, (error, out, err) => {
      done({ code: error ? Number(error.code ?? 1) : 0, out, err });
    });
  });
}

function put(path: string, text: string, when = built - 60_000): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  utimesSync(path, new Date(when), new Date(when));
}

/** A folder as a check finds its own: the helper, a source file, the built mark, and a check that only asks for the page. */
function folder(t: TestContext, id: string, extra: object = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'ownpage-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'test'));
  copyFileSync(join(root, 'test/ownpage.mjs'), join(dir, 'test/ownpage.mjs'));
  put(join(dir, 'src/a.ts'), '');
  put(join(dir, 'dist/built.json'), JSON.stringify({ version: '1.2.3', id, time: built, ...extra }));
  put(join(dir, 'test/check.mjs'), "import { ownPage } from './ownpage.mjs';\nconsole.log('page', await ownPage());\n");
  return dir;
}

const check = (dir: string, args: string[], env: Record<string, string> = {}) => run(process.execPath, [join(dir, 'test/check.mjs'), ...args], env);

async function listen(t: TestContext, answer: (path: string) => string | undefined): Promise<{ port: number; address: string; server: Server }> {
  const server = createServer((asked, said) => {
    const text = answer(asked.url ?? '');
    said.writeHead(text === undefined ? 404 : 200, { connection: 'close' }).end(text ?? 'not here');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => void server.close());
  const { port } = server.address() as { port: number };
  return { port, address: `http://127.0.0.1:${port}`, server };
}

/** The page of a folder, served as ./serve serves it. */
const serving = (t: TestContext, dir: string) => listen(t, (path) => (path === '/built.json' ? readFileSync(join(dir, 'dist/built.json'), 'utf8') : undefined));

async function freePort(t: TestContext): Promise<number> {
  const { port, server } = await listen(t, () => undefined);
  await new Promise((done) => server.close(done));
  return port;
}

test('a check goes on with the page built from its own folder', async (t) => {
  const own = folder(t, 'own');
  const { address, port } = await serving(t, own);
  assert.deepEqual(await check(own, [address]), { code: 0, out: `page ${address}\n`, err: '' });
  assert.equal((await check(own, [], { MOONGLASS_PORT: String(port) })).out, `page ${address}\n`, 'MOONGLASS_PORT names the port');
  assert.equal((await check(own, ['--shots', address])).out, `page ${address}\n`, 'a flag before the address is not the address');
});

test('a check stops on the page of another folder with the same version', async (t) => {
  const { address } = await serving(t, folder(t, 'theirs'));
  const ran = await check(folder(t, 'own'), [address]);
  assert.equal(ran.code, 2);
  assert.equal(ran.out, '');
  assert.match(ran.err, /was built by another folder or an earlier build: version 1\.2\.3 there, version 1\.2\.3 expected\./);
  assert.match(ran.err, /MOONGLASS_PORT=<another> \.\/serve, or \.\/serve --port <another>, then give that address/);
});

test('a check stops on a page with no mark', async (t) => {
  const { address } = await listen(t, () => undefined);
  const ran = await check(folder(t, 'own'), [address]);
  assert.equal(ran.code, 2);
  assert.match(ran.err, /has no mark .*version 1\.2\.3 expected.*--port <another>/);
});

test('a check stops where nothing answers', async (t) => {
  const port = await freePort(t);
  const ran = await check(folder(t, 'own'), [`http://127.0.0.1:${port}`]);
  assert.equal(ran.code, 2);
  assert.match(ran.err, /Nothing answers at .*: run \.\/serve first/);
});

test('a check stops where the code is newer than the page, and not where only a check is', async (t) => {
  for (const file of ['src/a.ts', 'demo/b/c.tsx', 'starter/d.css', 'examples/e.ts', 'build']) {
    const own = folder(t, 'own');
    const { address } = await serving(t, own);
    put(join(own, file), '', built + 60_000);
    const ran = await check(own, [address]);
    assert.equal(ran.code, 2, file);
    assert.ok(ran.err.includes(`${file} is newer than the page: run ./build first.`), ran.err);
  }
  const own = folder(t, 'own');
  const { address } = await serving(t, own);
  put(join(own, 'test/later.mjs'), '', built + 60_000);
  assert.equal((await check(own, [address])).code, 0);
});

test('a page that ./build --watch keeps built is not held to the time of its mark', async (t) => {
  const own = folder(t, 'own', { watch: true });
  const { address } = await serving(t, own);
  put(join(own, 'src/a.ts'), '', built + 60_000);
  assert.equal((await check(own, [address])).code, 0);
});

test('--any-page goes on with another page and says which version it is', async (t) => {
  const { address } = await serving(t, folder(t, 'theirs'));
  const own = folder(t, 'own');
  const ran = await check(own, ['--any-page', address]);
  assert.equal(ran.code, 0);
  assert.equal(ran.out, `--any-page: looking at version 1.2.3 at ${address}; this folder's is version 1.2.3.\npage ${address}\n`);
  const old = await listen(t, () => undefined);
  assert.match((await check(own, [old.address, '--any-page'])).out, /looking at a page with no mark at /);
});

test("an app's own check that only launches the browser is not stopped", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'app-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  put(join(dir, 'modules/playwright-core/index.mjs'), "export const chromium = { launch: async () => 'launched' };\n");
  put(join(dir, 'check.mjs'), `import { launch } from ${JSON.stringify(pathToFileURL(join(root, 'src/check/browser.mjs')).href)};\nconsole.log(await launch());\n`);
  const ran = await run(process.execPath, [join(dir, 'check.mjs')], { MOONGLASS_NODE_MODULES: join(dir, 'modules'), BROWSER: 'none' });
  assert.deepEqual(ran, { code: 0, out: 'launched\n', err: '' });
});

/** A folder with ./serve as it is, and a build that only leaves a mark. */
function served(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), 'serve-'));
  copyFileSync(join(root, 'serve'), join(dir, 'serve'));
  put(join(dir, 'build'), '#!/bin/sh\nhere=$(cd "$(dirname "$0")" && pwd)\nmkdir -p "$here/dist"\necho built >>"$here/builds"\nprintf \'{"version":"1.2.3","id":"%s","time":0}\' "$$" >"$here/dist/built.json"\n');
  chmodSync(join(dir, 'serve'), 0o755);
  chmodSync(join(dir, 'build'), 0o755);
  t.after(async () => {
    await run(join(dir, 'serve'), ['--stop']);
    rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

test('./serve on a port that is taken says so, leaves no .serve.pid and ends with 1', async (t) => {
  const dir = served(t);
  const { port } = await listen(t, () => 'somebody else');
  for (const ran of [await run(join(dir, 'serve'), ['--port', String(port)]), await run(join(dir, 'serve'), [], { MOONGLASS_PORT: String(port) })]) {
    assert.equal(ran.code, 1);
    assert.doesNotMatch(ran.out, /serving on/);
    assert.match(ran.err, new RegExp(`something else answers on http://127\\.0\\.0\\.1:${port}.*\\./serve --port <another>.*MOONGLASS_PORT`));
    assert.equal(existsSync(join(dir, '.serve.pid')), false);
  }
});

test('./serve takes the port as an argument, and serving already it builds again and says the port it has', async (t) => {
  const dir = served(t);
  const port = await freePort(t);
  const first = await run(join(dir, 'serve'), ['--port', String(port)]);
  assert.equal(first.code, 0, first.err);
  assert.match(first.out, new RegExp(`^serving on http://127\\.0\\.0\\.1:${port} `));
  const mark = await (await fetch(`http://127.0.0.1:${port}/built.json`)).text();
  const again = await run(join(dir, 'serve'), ['--port', String(await freePort(t))]);
  assert.equal(again.code, 0, again.err);
  assert.match(again.out, new RegExp(`^already serving on http://127\\.0\\.0\\.1:${port} `));
  assert.notEqual(await (await fetch(`http://127.0.0.1:${port}/built.json`)).text(), mark, 'built again');
  assert.equal((await run(join(dir, 'serve'), ['--stop'])).out, 'stopped\n');
});

test('no check writes the address of the page in its code', () => {
  const files = ['test', 'scripts'].flatMap((dir) =>
    readdirSync(join(root, dir)).filter((name) => name.endsWith('.mjs') && name !== 'ownpage.mjs').map((name) => `${dir}/${name}`),
  );
  const writes = files.filter((file) =>
    readFileSync(join(root, file), 'utf8').split('\n').some((line) => !/^\s*(\/\/|\*|\/\*)/.test(line) && line.includes('7791')),
  );
  assert.deepEqual(writes, [], "take the address from ownPage() in test/ownpage.mjs, which also says when the page is not this folder's");
});
