// Keep the deadline outside the app's process, even for a synchronous loop.
import { fork } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from '../../src/check/browser.mjs';
import { paged } from './app.mjs';

function plan(folder, args) {
  if (args.length && (args[0] !== '--changed' || args.length < 2)) throw Error('Give --changed the paths changed in the app.');
  const manifest = JSON.parse(readFileSync(join(folder, 'plays.json'), 'utf8'));
  const entries = Object.entries(manifest);
  if (!entries.length || Array.isArray(manifest)) throw Error('Name at least one play in plays.json.');
  const plays = entries.map(([file, options]) => {
    const { limit = 30000, timing = false, touches, replies = [] } = options;
    if (typeof options !== 'object' || Array.isArray(options) || !file.endsWith('.mjs') || typeof timing !== 'boolean' || !Array.isArray(replies)
      || !Number.isInteger(limit) || limit < 1 || limit > 2147483647
      || (touches !== undefined && (!Array.isArray(touches) || !touches.every(path => typeof path === 'string'))))
      throw Error(`Check the play and its options in plays.json for ${file}.`);
    return { file, limit, timing, touches, replies };
  });
  const changed = args.slice(1);
  const hits = (one, path) => one.file === path || one.touches?.includes(path);
  if (!changed.length || changed.some(path => path === 'plays.json' || !plays.some(one => hits(one, path)))) return plays;
  return plays.filter(one => !one.touches || changed.some(path => hits(one, path)));
}

async function run(folder, root, endpoint, one) {
  const { file, limit } = one;
  const data = mkdtempSync(join(root, 'data-'));
  console.log(`playing ${file} (limit ${limit} ms)`);
  const child = fork(new URL('./play-one.mjs', import.meta.url), [], { cwd: folder });
  let last = 'starting the play';
  let result;
  const problem = await new Promise(resolve => {
    const timer = setTimeout(() => {
      result = `limit of ${limit} ms reached`;
      child.kill('SIGKILL');
    }, limit);
    child.on('message', message => {
      if (message.last) last = message.last;
      if ('problem' in message) result ??= message.problem;
    });
    child.on('error', error => { result ??= error.message; });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      resolve(result ?? `ended early (${signal ?? code})`);
    });
    child.send({ ...one, data, endpoint, html: join(root, 'index.html') });
  });
  console.log(problem ? `failed ${file}: ${problem}. Last saw ${last}` : `ok ${file}`);
  return !problem;
}

export async function play(folder, args) {
  const plays = plan(folder, args);
  const root = mkdtempSync(join(tmpdir(), 'panel-play-'));
  try {
    const why = await paged(folder, join(root, 'index.html'), { working: true });
    if (why) throw Error(why);
    const together = plays.filter(one => !one.timing);
    const batches = [...(together.length ? [together] : []), ...plays.filter(one => one.timing).map(one => [one])];
    let failures = 0;
    for (const batch of batches) {
      const server = await launch({ server: true });
      try {
        const passed = await Promise.all(batch.map(one => run(folder, root, server.wsEndpoint(), one)));
        failures += passed.filter(ok => !ok).length;
      } finally {
        await server.kill();
      }
    }
    console.log(`${plays.length} played, ${failures} failed`);
    return failures ? 1 : 0;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
