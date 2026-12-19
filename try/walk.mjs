import assert from 'node:assert/strict';
import { launch } from '../src/check/browser.mjs';
import { readFileSync } from 'node:fs';
const { cards } = JSON.parse(readFileSync(new URL('cards.json', import.meta.url)));
const numbers = cards.map(c => +c.id.split('-')[1]);
assert.deepEqual(numbers.toSorted((a,b)=>a-b), Array.from({length:256},(_,i)=>i)
  .filter(i=>[182,188,191,192].includes(i)||i>=198&&![227,252,253].includes(i)));
const browser = await launch();
const url = process.argv[2] || 'http://127.0.0.1:7932/try/';
const errors = [];
try {
  const p = await browser.newPage({viewport:{width:1580,height:930}});
  p.setDefaultTimeout(5000);
  p.on('pageerror', e=>errors.push(p.url()+' '+e.stack));
  for (const n of numbers) {
    if(process.argv[3] && !process.argv.slice(3).includes(String(n))) continue;
    if (n===255) await p.setViewportSize({width:1820,height:930});
    await p.goto(url+'#moonglass-'+n);
    const results = [];
    for (const side of ['ft','fn']) {
      const next = side === 'fn';
      const frame = p.frameLocator('#'+side);
      const content = frame.locator(n===201?'body':'#try-stage');
      try {
        await frame.locator('body[data-ready="'+n+'"]').waitFor();
        assert.equal(await frame.locator('html').getAttribute('data-revision'), next ? await p.locator('main').getAttribute('data-next') : 'a86792f');
        const words = (await content.innerText()).replace(/\s+/g,' ');
        assert(!words.includes('[object Object]'));
        assert(words.trim() || await content.locator('textarea').count());
        if (n===182) {
          await content.getByText('Run',{exact:true}).click();
          await content.locator(next?'#note:focus':'[role=radio][aria-checked=true]:focus').waitFor();
          await p.keyboard.type('abc');
          assert.equal(await content.locator('#note').inputValue(),next?'abc':'');
        }
        if (n===188) {
          const layer = id => content.locator(`.mg-layer[data-layer="${id}"]`);
          const board = content.locator(next ? '.mg-framecanvas-stage' : '.demo-design-board');
          const chosen = content.locator('.mg-framecanvas-frame.is-chosen');
          const selection = async id => {
            assert.deepEqual(await content.locator('.mg-layer[aria-pressed=true]').evaluateAll(
              nodes => nodes.map(node => node.dataset.layer)), id ? [id] : []);
            assert.equal(await content.locator('.mg-inspector-title').textContent(),
              id ? id[0].toUpperCase()+id.slice(1) : 'Nothing selected');
            if (id==='title' || id==='three') await content.locator(`[data-thing="${id}"][aria-pressed=true]`).waitFor();
            else if (id) assert.equal(await chosen.getAttribute('data-frame'),id);
            else assert.equal(await chosen.count(),0);
          };
          const focused = async target => assert(await target.evaluate(el=>el===document.activeElement));
          await layer('title').click();
          await selection('title');
          await layer('card').click();
          await selection(next?'card':null);
          await layer('three').click();
          await selection('three');
          await p.keyboard.press('Tab');
          await focused(board);
          await p.keyboard.press('Escape');
          await selection(null);
          await p.keyboard.press('Enter');
          const page = next ? await chosen.getAttribute('data-frame') : null;
          await selection(page);
          await focused(board);
          await p.keyboard.press('Enter');
          await focused(next?chosen:board);
          await p.keyboard.press('Escape');
          await focused(board);
          await selection(page);
          await p.keyboard.press('Tab');
          await focused(content.locator('.mg-insert-tile').first());
          await selection(page);
          if (next && process.env.SHOTS) await p.screenshot({path:'test/out/comparison-188.png'});
          await p.keyboard.press('Shift+Tab');
          await focused(board);
          await p.keyboard.press('Escape');
          await selection(null);
        }
        if (n===192) {
          await content.getByText('The arch is ready.').hover();
          await content.getByRole('button',{name:'Add a reaction'}).click();
          await frame.locator('.mg-emoji-grid [role=option]').first().click();
          await content.locator('.mg-reaction').waitFor();
        }
        if (n===231) {
          await content.getByText(next ? '2m 53s' : '173000', {exact:true}).waitFor();
        }
        if (n===239) {
          await content.getByRole('button',{name:'Open note'}).click();
          const viewer = frame.locator('.mg-viewer');
          await viewer.getByRole('heading',{name:'Assembly notes'}).waitFor();
          if (next) {
            const act = async name => {
              const direct = viewer.getByRole('button',{name,exact:true});
              if (await direct.isVisible()) return direct.click();
              await viewer.getByRole('button',{name:'More actions'}).click();
              await frame.getByRole('menuitem',{name,exact:true}).click();
            };
            await act('Source');
            await viewer.locator('pre').waitFor();
            assert.match(await viewer.locator('pre').innerText(),/^# Assembly notes/);
            await act('Preview');
            await viewer.getByRole('heading',{name:'Assembly notes'}).waitFor();
          } else {
            assert.equal(await viewer.getByRole('button',{name:'Source'}).count(),0);
          }
          await p.keyboard.press('Escape');
          await viewer.waitFor({state:'detached'});
        }
        if (n===240) {
          await content.getByText('Open and Esc').click();
          if (!next) {
            await frame.locator('.mg-viewer').waitFor();
            await p.keyboard.press('Escape');
          }
          await frame.locator('.mg-viewer').waitFor({state:'detached'});
          await content.getByText('Escape went to the '+(next?'viewer.':'panel.')).waitFor();
        }
        if (n===254) {
          const heads = await content.locator('.mg-inspect-part h4').evaluateAll(nodes => nodes.map(el => ({
            casing:getComputedStyle(el).textTransform, top:el.parentElement.getBoundingClientRect().top,
          })));
          assert.deepEqual(heads.map(h=>h.casing),next ? ['uppercase','uppercase'] : []);
          if (next) assert(Math.abs(heads[1].top-heads[0].top-143)<=1);
        }
        if (n===255) {
          const row = content.locator('.mg-row').filter({hasText:'shop-worker-1'}).first();
          await row.waitFor();
          if (next) {
            assert.equal(await content.locator(':scope > div').first().evaluate(el=>el.offsetWidth),704);
            const widths = await row.locator('.mg-cell:not(.mg-cell-fill, .mg-cell-menu)').evaluateAll(cells =>
              cells.slice(0,3).map(cell=>Math.round(cell.getBoundingClientRect().width)));
            assert.deepEqual(widths,[160,129,175]);
            assert(await content.locator('.mg-table').evaluate(el=>el.scrollWidth<=el.clientWidth));
          }
        }
        if (n===251) {
          await content.getByRole('button',{name:'Search Orders',exact:true}).click();
          await content.getByRole('searchbox').fill('no-order-has-this-title');
          await content.locator('.mg-board-card').first().waitFor({state:'detached'});
          const counts = await content.locator('.mg-board-count').allTextContents();
          assert(counts.length && counts.every(c=>/^0( |$)/.test(c)));
        }
        if (n===229) assert.equal(await content.locator('table').evaluate(t=>t.offsetWidth<=300),next);
        if (n===243) {
          await content.locator('textarea').fill('One\nTwo\nThree\nFour');
          const gap = await content.getByText('THE NEWEST CAR',{exact:true}).evaluate(async el=>{
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            return el.closest('#try-stage').querySelector('.mg-table-totals').getBoundingClientRect().top-el.getBoundingClientRect().bottom;
          });
          assert.equal(gap>=-1,next,'gap above sum '+gap);
        }
        if (n===250 && next) {
          await content.locator('summary').click();
          assert.match(await content.locator('pre').innerText(),/0\.314\.2/);
        }
        results.push(words.slice(0,50)||'text area');
      } catch(e) { errors.push(n+' '+side+' '+e.message); results.push('FAILED '+e.message.slice(0,90)); }
    }
    console.log(n,results.join(' | '));
    if (process.env.SHOTS && [229,243,245,254,255].includes(n))
      await p.screenshot({path:'test/out/comparison-'+n+'.png'});
    if (n===255) await p.setViewportSize({width:1580,height:930});
  }
  assert.deepEqual(errors,[]);
  console.log('Both builds passed for every selected scene.');
} finally { await browser.close(); }
