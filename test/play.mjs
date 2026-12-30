// A pair that cannot finish unless both are playing, then a measurement and two kinds of stuck play.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';

const folder = resolve('test/out/play-' + process.pid);
mkdirSync(folder, { recursive: true });
const put = (file, text) => writeFileSync(join(folder, file), text);
function run(plays, code, ...args) {
  put('plays.json', JSON.stringify(plays));
  let log;
  try {
    log = execFileSync(process.execPath, ['scripts/panel.mjs', 'play', folder, ...args],
      { timeout: 30000, encoding: 'utf8', stdio: 'pipe' });
    assert.equal(code, 0, log);
  } catch (error) {
    console.log(error.stdout, error.stderr);
    assert.equal(error.status, code);
    return error.stdout + error.stderr;
  }
  console.log(log);
  return log;
}
try {
  put('index.html', '<link rel="stylesheet" href="app.css"><body><script type="module" src="main.js"></script>');
  put('app.css', '');
  put('main.tsx', `document.body.textContent = location.search || localStorage.item || 'fresh';
    localStorage.item = 'used';
    document.body.onclick = async () => document.body.textContent = (await (await fetch('/agent', {method:'POST', body:'hello'})).json()).text;`);
  for (const [name, other] of [['a','b'], ['b','a']]) put(name + '.mjs', `
    import assert from 'node:assert/strict';
    import { writeFileSync, existsSync } from 'node:fs';
    export default async ({ page, url, data, wait, requests }) => {
      assert.equal(page.url(), url);
      assert.equal(await page.textContent('body'), 'fresh');
      writeFileSync(data + '/item', 'mine', { flag:'wx' });
      writeFileSync('${name}', JSON.stringify({url, data}));
      await wait('peer', () => existsSync('${other}'), Boolean);
      await page.mouse.click(10,10);
      await wait('answer', () => page.textContent('body'), value => value === 'yes');
      assert.deepEqual(requests, ['hello']);
      if ('${name}' === 'a') {
        await page.goto(url + '?event=landing');
        await wait('the link', () => page.textContent('body'), value => value === '?event=landing');
        await page.reload();
        await wait('the link after a reload', () => page.textContent('body'), value => value === '?event=landing');
        assert.equal(await page.evaluate(async () => (await fetch('/other?x')).status), 404);
      }
      writeFileSync('${name}.done', '');
    }`);
  put('time.mjs', `import { accessSync } from 'node:fs';
    export default () => { accessSync('a.done'); accessSync('b.done'); }`);
  const pair = { 'a.mjs': { touches:['a.ts'], replies:[{text:'yes'}] }, 'b.mjs': { touches:['b.ts'], replies:[{text:'yes'}] } };
  run({ ...pair, 'time.mjs': { timing:true } }, 0);
  const [a,b] = ['a','b'].map(name => JSON.parse(readFileSync(join(folder,name))));
  assert.notEqual(a.url,b.url);
  assert.notEqual(a.data,b.data);
  assert.ok(!existsSync(a.data) && !existsSync(b.data));
  const selected = run(pair, 0, '--changed', 'a.ts');
  assert.match(selected, /ok a\.mjs/);
  assert.doesNotMatch(selected, /ok b\.mjs/);
  put('wait.mjs', `export default ({wait}) => wait('saved', n => n ? new Promise(()=>{}) : 'pending', v => v === 'saved', 300)`);
  put('stuck.mjs', `export default ({see}) => { see('opening'); while(true){} }`);
  console.log('Expect two failures and a passing peer for an unknown changed path.');
  const failed = run({ 'a.mjs': pair['a.mjs'], 'wait.mjs': { touches: [] }, 'stuck.mjs': { touches: [], limit:5000 } }, 1, '--changed', 'shared.ts');
  assert.match(failed, /ok a\.mjs/);
  assert.match(failed, /saved.*pending/);
  assert.match(failed, /stuck.mjs.*5000.*opening/);
  console.log('PASS – parallel plays, isolation, scripted agent, timing alone, selection and both deadlines verified.');
} finally {
  rmSync(folder, { recursive:true, force:true });
}
