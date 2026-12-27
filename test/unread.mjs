// Controlled pages and arrivals in a real windowed MessageList.
import { build } from 'esbuild';

export async function unreadChecks(browser, address, said) {
  const page = await browser.newPage({ deviceScaleFactor: 1.25 });
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      import { render, h } from 'preact';
      import { MessageList } from './src/preact/messages.tsx';
      const root = document.querySelector('main');
      const row = at => ({id:'r'+at, at, author:'a'+at, name:'Ana', text:'Line '+at});
      window.openList = (lastRead, news, earlier=false) => {
        render(null, root);
        let rows = Array.from({length:80}, (_,i)=>row(i+20));
        const source = { messages:()=>rows, hasOlder:()=>earlier, older:()=>new Promise(resolve=>{
          window.load = () => {
            rows = [...Array.from({length:20},(_,i)=>row(i)), ...rows];
            earlier=false;
            resolve();
          };
        }) };
        const draw = () => render(h(MessageList, { source, label:'Updates', lastRead, news, opensAt:'new',
          newSaid:(n,more)=>String(n)+(more?'+':''), below:String }), root);
        window.arrive = () => { rows=[...rows,row(rows.at(-1).at+1)]; draw(); };
        draw();
      };
    ` }, bundle: true, write: false, loader: { '.css': 'empty' },
  });
  await page.setContent('<main style="height:480px"></main>');
  await page.addStyleTag({ url: address + '/demo.css' });
  await page.addStyleTag({ content: '.mg-message{height:60px} .tall :is([data-key=r75],[data-key=r76],[data-key=r77],[data-key=r78],[data-key=r79]){height:220px}' });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const frames = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  for (const opening of [true, false]) {
    const flashed = await page.evaluate(opening => new Promise(done => {
      const start = performance.now();
      if (opening) openList(98);
      else arrive();
      let seen = false;
      function check() {
        seen ||= !!document.querySelector('.mg-messages-below');
        if (performance.now() - start < 400) requestAnimationFrame(check);
        else done(seen);
      }
      requestAnimationFrame(check);
    }), opening);
    said(!flashed, 'no button in any frame for 400 ms ' + (opening ? 'opening at the last unread' : 'following an arrival at the foot'));
  }
  await page.evaluate(() => openList(99));
  await frames();
  await page.evaluate(() => arrive());
  await frames();
  said(!await page.locator('.mg-messages-new').count(), 'an arrival after an all-read opening has no counted divider');

  await page.evaluate(() => openList(9, [], true));
  await page.waitForFunction(() => !!window.load, null, {timeout:5000});
  await frames();
  const line = page.locator('.mg-messages-new');
  const before = await line.textContent();
  await frames();
  const top = () => page.locator('[data-key=r20]').evaluate(el => el.getBoundingClientRect().top, null, {timeout:1500});
  const held = await top();
  await page.evaluate(() => load());
  await frames();
  const drift = Math.abs(await top() - held);
  await page.locator('.mg-messages-list').evaluate(el => el.scrollTop = 600);
  await frames();
  const after = await line.evaluateAll(lines => lines.map(el => [el.textContent, el.nextElementSibling.dataset.key]).flat().join());
  said(before === '80+' && after === '90,r10' && drift <= 1, `earlier unread rows resolve the lower bound without moving the reader (${before} to ${after}, drift ${drift})`);

  for (const tall of [false, true]) {
    await page.evaluate(tall => {
      document.body.classList.toggle('tall', tall);
      openList(null, ['r25','r80']);
    }, tall);
    await frames();
    await page.locator('.mg-messages-below button').click({timeout:3000});
    await frames();
    if (tall) {
      const off = await page.evaluate(() => {
        const box = document.querySelector('.mg-messages-list').getBoundingClientRect();
        const row = document.querySelector('[data-key=r80]')?.getBoundingClientRect();
        return row ? Math.abs(row.top + row.height/2 - box.top - box.height/2) : Infinity;
      });
      said(off <= 2, `five previously unseen tall rows leave the jump centred (${off} px off)`);
    } else said(await page.evaluate(() => document.activeElement.dataset.key === 'r80'), 'a pointer jump to the last unread leaves focus on its message');
  }
  await page.close();
}
