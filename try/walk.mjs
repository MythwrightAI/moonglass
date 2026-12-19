import assert from 'node:assert/strict';
import { launch } from '../src/check/browser.mjs';
import { readFileSync } from 'node:fs';
const { cards } = JSON.parse(readFileSync(new URL('cards.json', import.meta.url)));
const numbers = cards.map(c => +c.id.split('-')[1]);
assert.deepEqual(numbers.toSorted((a,b)=>a-b), Array.from({length:252},(_,i)=>i)
  .filter(i=>[182,191,192].includes(i)||i>=198&&i!==227));
const browser = await launch();
const url = process.argv[2] || 'http://127.0.0.1:7932/try/';
const errors = [];
try {
  const p = await browser.newPage({viewport:{width:1580,height:930}});
  p.setDefaultTimeout(5000);
  p.on('pageerror', e=>errors.push(p.url()+' '+e.stack));
  for (const n of numbers) {
    if(process.argv[3] && !process.argv.slice(3).includes(String(n))) continue;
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
    if (process.env.SHOTS && [229,243,245].includes(n))
      await p.screenshot({path:'test/out/comparison-'+n+'.png'});
  }
  assert.deepEqual(errors,[]);
  console.log('Both builds passed for every selected scene.');
} finally { await browser.close(); }
