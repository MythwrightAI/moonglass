// The bench (moonglass-159): a panel alone with its states, served to this machine, built again as its files change, and
// looked over by one small browser kept for it. `scripts/panel.mjs` starts it and asks it; nobody else needs to.
//
// Three bundles: the kit and Preact (`shared`), the page a state stands in (`frame`) and the panel (`panel`). The first
// stays as the panel is changed, so a page takes the new code without loading again and the panel keeps what it holds.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, watch, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, modules } from '../../src/check/browser.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = resolve(HERE, '../..');
/** The widths a panel is seen at: folded to a side, beside others, and with the room of a view. */
export const WIDTHS = [320, 560, 900];
const TALL = 420;
/** With nothing asked of it for this long it ends by itself, its browser with it. */
const IDLE_MS = 15 * 60_000;
const SETS = ['dark', 'light', 'tiers'];

/** Before any script of a panel's: what is thrown and logged is kept, and what hears a press is known. */
const FIRST = `window.wrong=[];window.pressed=new Set();{const hear=EventTarget.prototype.addEventListener;EventTarget.prototype.addEventListener=function(kind,...rest){if(/^(click|pointerdown|mousedown)$/.test(kind)&&this instanceof Element)window.pressed.add(this);return hear.call(this,kind,...rest)};addEventListener('error',(e)=>wrong.push('it threw: '+(e.message||'a script or a picture could not be loaded')),true);addEventListener('unhandledrejection',(e)=>wrong.push('a promise was refused and nobody heard: '+(e.reason?.message??e.reason)));const said=console.error;console.error=(...all)=>{wrong.push('logged as an error: '+all.map(String).join(' ').slice(0,300));said(...all)}}`;

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>A state</title><link rel="icon" href="data:,"><script>${FIRST}</script><link rel="stylesheet" href="/frame.css"><link rel="stylesheet" href="/panel.css"></head><body><div id="panel"></div><script type="module">
import './frame.js';
let taking = Promise.resolve();
window.changed = (n) => (taking = taking.then(() => take(n)));
const take = async (n) => { for (const one of document.querySelectorAll('link[href^="/panel.css"]')) one.href = '/panel.css?v=' + n; await import('/panel.js?v=' + n).catch((error) => window.wrong.push('it could not be loaded: ' + error.message)); };
await window.changed(0);
</script></body></html>`;

const SHEET = 'body{margin:0;padding:16px;background:#26282d;color:#e8e8ea;font:13px system-ui,sans-serif}h2{margin:0 0 12px;font-size:15px}section{margin-bottom:24px}.row{display:flex;gap:16px;margin-bottom:16px}figure{margin:0}figcaption{margin-bottom:4px;color:#b4b6bd}iframe,img{display:block;border:0;outline:1px solid #555}#wrong{white-space:pre-wrap;color:#ff9c9c}';

/** The sheet of every state: it reads their names from `states.tsx` itself, in the page, so any name will do. */
const sheet = (name, sets, looking) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name} at the bench</title><link rel="icon" href="data:,"><style>${SHEET}</style></head><body><p id="wrong" role="status"></p><script type="module">
const WIDTHS=${JSON.stringify(WIDTHS)},wrong=document.getElementById('wrong');
/** The pictures of a set for a state: each a frame's address, its width and what it is. */
const framesOf=(set,state)=>{const query='state='+encodeURIComponent(state);return set==='tiers'?['reduced','flat'].map((tier)=>({width:WIDTHS[1],label:state+', '+tier,query:query+'&tier='+tier})):WIDTHS.map((width)=>({width,label:state+', '+width+' px',query:query+(set==='light'?'&light':'')}))};
const made=(kind,own={},...inside)=>{const one=Object.assign(document.createElement(kind),own);one.append(...inside);return one};
let names=null;
window.bench={show(states){
  const now=Object.keys(states);
  if(names){if(now.join('\\n')!==names.join('\\n'))location.reload();return}
  names=now;
  // One that is only a place to press keys from is looked at after them, in a page of its own.
  const drawn=now.filter((state)=>!(${looking}&&states[state].keys&&!states[state].then));
  for(const set of ${JSON.stringify(sets)})document.body.append(made('section',{id:set},made('h2',{textContent:${JSON.stringify(name)}+', '+(set==='tiers'?'at the reduced and the flat tier':set)}),...drawn.map((state)=>made('div',{className:'row'},...framesOf(set,state).map((one)=>{
    const frame=made('iframe',{title:one.label,width:one.width,height:${TALL},src:'/frame?'+one.query});frame.dataset.state=state;return made('figure',{},made('figcaption',{textContent:one.label}),frame)})))));
  window.states=Object.entries(states).map(([state,one])=>({state,keys:one.keys??null}));
}};
const load=(n)=>import('/panel.js?v='+n).catch((error)=>{window.unloaded=wrong.textContent='it could not be loaded: '+error.message});
// What is changed while the sheet is still being made is taken once it is, so that nobody's first press is lost to it.
const first=load(0);
// One that is being looked over stays as it was asked for: the next look has what is written since.
const heard=${looking}?{}:new EventSource('/changes');heard.onmessage=async(e)=>{await first;const now=JSON.parse(e.data);wrong.textContent=now.why??'';if(now.why)return;if(now.anew||!names)return location.reload();load(now.version);for(const one of document.querySelectorAll('iframe'))one.contentWindow.changed?.(now.version)};
await first;
</script></body></html>`;

/** Runs a program to its end: whether it went well, and the last of what it said. */
const run = (command, args, cwd) =>
  new Promise((done) => {
    const child = spawn(command, args, { cwd });
    let said = '';
    child.stdout.on('data', (one) => (said += one));
    child.stderr.on('data', (one) => (said += one));
    child.on('close', (code) => done({ ok: code === 0, said: said.trim() }));
    child.on('error', (error) => done({ ok: false, said: error.message }));
  });

export async function bench(folder, { port = 0 } = {}) {
  const esbuild = await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href);
  const kept = join(folder, '.bench');
  mkdirSync(kept, { recursive: true });
  writeFileSync(join(kept, '.gitignore'), '*\n');
  const name = basename(folder);

  // The bundles, in memory, built again as a file of the panel's changes.
  const entry = { name: 'panel', setup(build) {
    build.onResolve({ filter: /^bench:panel$/ }, () => ({ path: 'panel', namespace: 'bench' }));
    build.onLoad({ filter: /.*/, namespace: 'bench' }, () => ({ resolveDir: folder, loader: 'ts', contents: `${existsSync(join(folder, 'panel.css')) ? "import './panel.css';" : ''}import * as panel from './panel.tsx';import * as told from './states.tsx';window.bench.show(told.states,{...panel,...told});` }));
  } };
  const context = await esbuild.context({
    entryPoints: [{ in: join(HERE, 'shared.ts'), out: 'shared' }, { in: join(HERE, 'frame.ts'), out: 'frame' }, { in: join(HERE, 'bench.css'), out: 'look' }, { in: 'bench:panel', out: 'panel' }],
    plugins: [entry], bundle: true, splitting: true, format: 'esm', target: 'es2022', jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [modules], outdir: '/bench', write: false, logLevel: 'silent', sourcemap: 'linked', sourcesContent: false,
  });
  const now = { files: new Map(), version: 0, why: null, shared: '' };
  const listeners = new Set();
  // One build at a time, and each begun after what asked for it was written: esbuild hands a build asked for during another
  // the other's result, which may be of a file half written.
  let building = Promise.resolve();
  const build = () => (building = building.then(builtOnce));
  async function builtOnce() {
    try {
      const { outputFiles, warnings } = await context.rebuild();
      // What is imported and is not there is drawn as nothing at all, with nothing said.
      const missing = warnings.filter((one) => one.id === 'import-is-undefined' || one.id === 'call-import-namespace');
      if (missing.length) throw { errors: missing };
      now.files = new Map(outputFiles.map((one) => [one.path.slice('/bench'.length), one.contents]));
      // `frame.css` is the kit's and every look's; the panel's is its own.
      now.files.set('/frame.css', now.files.get('/look.css'));
      const shared = [...now.files.keys()].filter((one) => one.startsWith('/chunk-')).join();
      const anew = now.shared !== '' && shared !== now.shared;
      Object.assign(now, { why: null, shared, version: now.version + 1 });
      return { version: now.version, anew };
    } catch (error) {
      now.why = (error.errors ?? []).map((one) => `${one.location ? `${relative(folder, resolve(one.location.file))}:${one.location.line}: ` : ''}${one.text}`).join('\n') || (error.message ?? 'It could not be built.');
      return { why: now.why };
    }
  }
  await build();
  let soon = null;
  const hear = () => {
    clearTimeout(soon);
    soon = setTimeout(async () => {
      const said = JSON.stringify(await build());
      for (const one of listeners) one.write(`data: ${said}\n\n`);
    }, 30);
  };
  const watching = watch(folder, { recursive: false }, (_, file) => file && !file.startsWith('.') && hear());

  // One browser, started by the first look and kept, with one page open at a time.
  let browser = null;
  const browsing = async () => (browser?.isConnected() ? browser : (browser = await launch({ args: ['--disable-gpu', '--renderer-process-limit=1', '--disable-extensions', '--disable-background-networking', '--js-flags=--max-old-space-size=256'] })));

  async function look() {
    const began = performance.now();
    clearTimeout(soon);
    await build();
    if (now.why) return { ok: false, built: now.why };
    const tests = readdirSync(folder).filter((one) => one.endsWith('.test.ts'));
    writeFileSync(join(kept, 'tsconfig.json'), JSON.stringify({ extends: join(KIT, 'tsconfig.json'), compilerOptions: { paths: { preact: [join(modules, 'preact')], 'preact/*': [join(modules, 'preact/*')] }, typeRoots: [join(modules, '@types')] }, include: [join(folder, '*.ts'), join(folder, '*.tsx')] }));
    const beside = Promise.all([run(join(modules, '.bin/tsc'), ['--noEmit', '-p', join(kept, 'tsconfig.json')], folder), tests.length ? run(process.execPath, ['--test', ...tests], folder) : Promise.resolve({ ok: false, said: 'There is no test of what it decides: write one in logic.test.ts.' })]);
    const page = await (await browsing()).newPage({ viewport: { width: WIDTHS.reduce((sum, one) => sum + one + 16, 16), height: 900 } });
    const [seen, pictures, pressed] = [[], [], []];
    const home = `http://127.0.0.1:${server.address().port}`;
    let states = [];
    for (const one of readdirSync(kept)) if (one.endsWith('.png')) rmSync(join(kept, one));
    try {
      for (const set of SETS) {
        // The light pictures are the dark ones with the light put on, as an app puts it on: nothing is drawn again for them.
        if (set === 'light')
          await page.evaluate(() => {
            for (const one of document.querySelectorAll('iframe')) one.contentWindow.bench?.light();
            document.querySelector('h2').textContent = document.querySelector('h2').textContent.replace(/dark$/, 'light');
          });
        else await page.goto(`${home}/?look&set=${set}`);
        await page.waitForFunction(() => window.states || window.unloaded, undefined, { timeout: 8000 });
        const unloaded = await page.evaluate(() => window.unloaded);
        if (unloaded) return { ok: false, built: unloaded };
        states = await page.evaluate(() => window.states);
        if (!states.length) return { ok: false, built: 'states.tsx names no state: give `states` one for each thing the panel can be.' };
        const stood = await page.evaluate(async () => {
          const all = [...document.querySelectorAll('iframe')];
          const limit = (work) => Promise.race([work, new Promise((done) => setTimeout(() => done(null), 8000))]);
          return Promise.all(all.map(async (one) => {
            const there = await limit((async () => { while (!one.contentWindow.bench || !one.contentDocument.getElementById('panel')?.childNodes.length) await new Promise((done) => setTimeout(done, 15)); return one.contentWindow.bench.stands(); })());
            return { at: one.title, state: one.dataset.state, ...(there ?? { wrong: [...(one.contentWindow.wrong ?? []), 'nothing was drawn in 8 seconds'], out: [], cut: [], unreached: [], unnamed: [], stops: 0, took: 0 }) };
          }));
        });
        seen.push(...stood.map((one) => ({ ...one, set })));
        const path = join(kept, `${set}.png`);
        await page.screenshot({ path, fullPage: true });
        pictures.push(path);
      }
      for (const { state, keys } of states) if (keys) pressed.push(await worked(page, home, state, keys));
      if (pressed.length) {
        // All of them in one picture, as they stand after their keys.
        const text = (said) => said.replace(/[&<>]/g, (one) => `&#${one.charCodeAt(0)};`);
        await page.setContent(`<style>${SHEET}.all{display:flex;flex-wrap:wrap;gap:16px}</style><div class="all">${pressed.map((one) => `<figure><figcaption>${text(one.at)}</figcaption><img src="data:image/png;base64,${one.picture}"></figure>`).join('')}</div>`);
        const path = join(kept, 'keys.png');
        await page.screenshot({ path, fullPage: true });
        pictures.push(path);
      }
    } finally {
      await page.close();
    }
    // Two states drawn the same: one of them never came to what it is named for.
    const first = new Map();
    for (const one of seen.filter((each) => each.set === 'dark' && each.looks)) {
      const key = `${one.at.split(', ').at(-1)}|${one.looks}`;
      if (first.has(key)) one.wrong.push(`it looks the same as ${first.get(key)}`);
      else first.set(key, one.state);
    }
    for (const one of seen) delete one.looks;
    const [types, tested] = await beside;
    return { types: types.ok ? null : types.said, tests: tested.ok ? null : tested.said, states: states.map((one) => one.state), seen: [...seen, ...pressed], pressed: pressed.map(({ state, went }) => ({ state, went })), pictures, ms: Math.round(performance.now() - began) };
  }

  /** A state in a page of its own with its keys pressed by a real keyboard: where the keyboard went at each, and how it stands after. */
  async function worked(page, home, state, keys) {
    const was = page.viewportSize();
    await page.setViewportSize({ width: WIDTHS[1], height: TALL });
    await page.goto(`${home}/frame?state=${encodeURIComponent(state)}`);
    await page.waitForFunction(() => window.bench && document.getElementById('panel')?.childNodes.length, undefined, { timeout: 8000 });
    const before = await page.evaluate(() => window.bench.stands());
    const [went, lost] = [[], []];
    let at = await page.evaluate(() => window.bench.keyboard());
    for (const key of keys) {
      if (typeof key === 'string') await page.keyboard.press(key);
      else {
        const box = await page.evaluate((found) => document.querySelector(found)?.getBoundingClientRect().toJSON(), key.drag);
        if (!box) {
          lost.push(`there is no ${key.drag} to drag`);
          break;
        }
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + key.by[0], y + key.by[1], { steps: 5 });
        await page.mouse.up();
      }
      const now = await page.evaluate(() => window.bench.keyboard());
      // Tab may leave the panel by its end; nothing else may leave a person nowhere.
      const did = typeof key === 'string' ? key : `${key.drag} dragged`;
      if (at && !now && !/Tab$/.test(did)) lost.push(`after ${did} on ${at} the keyboard is nowhere: give it to what comes next`);
      at = now;
      went.push({ did, at });
    }
    const stands = await page.evaluate(() => window.bench.stands());
    if (stands.looks && stands.looks === before.looks) lost.push('its keys changed nothing that is seen');
    const picture = (await page.screenshot()).toString('base64');
    await page.setViewportSize(was);
    return { ...stands, looks: undefined, wrong: [...stands.wrong, ...lost], state, at: `${state}, by its keys`, set: 'dark', went, picture };
  }

  let idle = null;
  let looking = Promise.resolve();
  const server = createServer(async (asked, answer) => {
    clearTimeout(idle);
    idle = setTimeout(stop, IDLE_MS);
    const at = new URL(asked.url, 'http://bench');
    const send = (kind, body, code = 200) => answer.writeHead(code, { 'content-type': kind, 'cache-control': at.pathname.startsWith('/chunk-') ? 'max-age=3600' : 'no-store' }).end(body);
    // This machine's own pages alone: no page of the web may read a panel through a name pointed here.
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(asked.headers.host ?? '')) return send('text/plain', 'This is the bench, for this machine.', 403);
    if (at.pathname === '/') {
      const set = at.searchParams.get('set');
      return send('text/html; charset=utf-8', sheet(name, SETS.includes(set) ? [set] : SETS, at.searchParams.has('look')));
    }
    if (at.pathname === '/frame') return send('text/html; charset=utf-8', PAGE);
    if (at.pathname === '/changes') {
      answer.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      listeners.add(answer);
      if (now.why) answer.write(`data: ${JSON.stringify({ why: now.why })}\n\n`);
      return void asked.on('close', () => listeners.delete(answer));
    }
    if (at.pathname === '/look') {
      looking = looking.then(look, look).catch((error) => ({ ok: false, built: `It could not be looked at: ${error.message}` }));
      return send('application/json', JSON.stringify(await looking));
    }
    if (at.pathname === '/stop') return (send('text/plain', 'stopped'), setImmediate(stop));
    const file = now.files.get(at.pathname);
    return file ? send(at.pathname.endsWith('.css') ? 'text/css' : 'text/javascript', file) : send('text/plain', 'There is nothing here.', at.pathname === '/panel.css' ? 200 : 404);
  });
  async function stop() {
    watching.close();
    await browser?.close().catch(() => {});
    await context.dispose();
    server.close();
    process.exit(0);
  }
  await new Promise((done) => server.listen(port, '127.0.0.1', done));
  idle = setTimeout(stop, IDLE_MS);
  writeFileSync(join(kept, 'bench.json'), JSON.stringify({ port: server.address().port, pid: process.pid }));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => void stop());
  return `http://127.0.0.1:${server.address().port}/`;
}
