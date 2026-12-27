// After ./serve, run node test/transportfit.mjs [address] for playback at narrow widths.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { h, render } from 'preact';
    import { FramedPlayer } from './src/preact/played.tsx';
    import { TransportBar } from './src/preact/transport.tsx';
    window.standalone = host => render(h(TransportBar,{model:{
      speeds:[.5,1,2,4], speed:()=>1, playing:()=>false, listen:()=>()=>{}, back:()=>{},
      timeline:{from:()=>0,to:()=>1,at:()=>.5}
    }}),host);
    window.show = html => render(h(FramedPlayer, { html, id:'test', label:'Field', word:'field', tallest:320 }), document.body);
  ` },
  bundle: true, write: false, minify: true,
});
const browser = await launch();
const errors = [];
try {
  for (const kind of ['flex','fit-content','video-editor','simulation','frame','over','full']) {
    const page = await browser.newPage({ viewport:{width:1440,height:900} });
    page.setDefaultTimeout(2500);
    const custom = kind === 'flex' || kind === 'fit-content';
    await page.addInitScript(() => {
      window.faults = [];
      addEventListener('error', e => window.faults.push(e.message));
    });
    const template = kind === 'video-editor' || kind === 'simulation';
    if (template) await page.goto(address+'/templates/?keep=0&t='+kind);
    else {
      await page.route('**/player', route => route.fulfill({
        contentType: 'text/html', body: '<!doctype html><link rel="stylesheet" href="/templates/gallery.css"><body>',
      }));
      await page.goto(address + '/player');
      await page.addScriptTag({content:bundle.outputFiles[0].text});
      if (custom) await page.evaluate(kind => {
        const host = document.createElement('section');
        if (kind === 'flex') host.style.display = 'flex';
        else host.style.width = 'fit-content';
        document.body.append(host);
        window.standalone(host);
        if (kind === 'flex') host.appendChild(document.createElement('button')).textContent = 'More';
      },kind);
      else await page.evaluate(over => window.show((over ? '<canvas></canvas>' : '') + `<script>
        let speed=1, at=.5;
        function tell(){parent.postMessage({field:'sim',state:{speed,at,playing:false,n:10,step:5,speeds:[.5,1,2,4]}},'*')}
        onmessage=({data})=>{if(data.do==='speed')speed=data.value;if(data.do==='seek')at=data.value;tell()};
        tell()</script>`),!custom && kind!=='frame');
      if (!custom && kind !== 'frame') await page.waitForSelector('[data-over]');
      if (kind === 'full') {
        await page.click('.mg-full-enter');
        await page.waitForSelector(':fullscreen');
      }
    }
    const bar = page.locator('.mg-transport');
    await bar.locator('input').waitFor();
    // Until the whole trip is over, only the window gives the row its width.
    if (kind === 'video-editor') {
      const at = bar.locator('input');
      const start = await at.inputValue();
      await page.keyboard.press('ArrowDown');
      const next = await at.inputValue();
      assert.ok(Number(next) > Number(start));
      await at.evaluate((input, value) => {
        input.value = value;
        input.dispatchEvent(new Event('change', { bubbles:true }));
      }, start);
      assert.equal(await at.inputValue(),start);
      await bar.getByRole('radio',{name:'2×', exact:true}).click();
      await page.keyboard.press('ArrowDown');
      const speed = await bar.locator('[aria-checked=true]').innerText();
      console.log('Video Down after 2×', await at.inputValue(), 'expected', next, 'speed', speed);
      if (speed !== '2×' || await at.inputValue() !== next) errors.push([kind, 'next edit', next, await at.inputValue(), speed]);
    }
    const widths = Array.from({length:40}, (_,i) => 1440 - i * 27);
    const narrow = kind === 'video-editor' || kind === 'simulation' ? 400 : 340;
    widths[39] = narrow;
    const forms = [];
    // Chromium refuses Browser.setWindowBounds during fullscreen. Resize the viewport directly.
    const screen = kind === 'full' ? await page.context().newCDPSession(page) : null;
    for (const width of [...widths, ...widths.slice().reverse()]) {
      if (screen) await screen.send('Emulation.setDeviceMetricsOverride', {width,height:900,deviceScaleFactor:1,mobile:false});
      else await page.setViewportSize({width,height:900});
      const [form, issue] = await bar.evaluate(async b => {
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
        const widthOf = e => e.getBoundingClientRect().width;
        const key = widthOf(b.querySelector('.mg-tbtn'));
        const line = b.querySelector('input');
        const range = widthOf(line);
        const scrub = line.parentElement;
        const after = b.querySelector('.mg-scrub-at');
        const last = after.checkVisibility({visibilityProperty:true}) ? after : line;
        const free = b.getBoundingClientRect().right - last.getBoundingClientRect().right -
          parseFloat(getComputedStyle(scrub).paddingRight) - parseFloat(getComputedStyle(b).paddingRight) - 1;
        const wasted = (key < 29.99 && (range > 80 || free > 4)) ||
          (b.dataset.transport !== 'all' && range < 139.5 && free > 4);
        return [b.dataset.transport, wasted || range < 80 ? {key,range,free} : null];
      });
      if (screen) assert.ok(await page.evaluate(w => innerWidth === w && !!document.fullscreenElement, width));
      forms.push(form);
      if (issue) errors.push([kind, width, issue]);
    }
    const events = await page.evaluate(() => window.faults);
    if (events.length) errors.push([kind,events.length,events[0]]);
    if (forms[0] !== 'all' || forms.at(-1) !== 'all' || !['bare','one'].includes(forms[39]))
      errors.push([kind,'round trip',forms[0],forms[39],forms.at(-1)]);
    console.log(kind, 'window wide, narrow, wide', forms[0], forms[39], forms.at(-1), 'window errors', events.length);
    if (custom) {
      await page.close();
      continue;
    }
    const fit = (width,size=1,theme='moon') => bar.evaluate(async (b,[width,size,theme])=>{
      document.documentElement.dataset.theme=theme;
      document.documentElement.style.setProperty('--mg-size',size);
      const parent=b.parentElement;
      Object.assign(parent.style,{width:width+'px',right:'auto',boxSizing:'border-box'});
      // ResizeObserver sees the new panel after layout. Inspect after its scheduled fit.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const panel=parent.getBoundingClientRect(), row=b.getBoundingClientRect();
      for(const e of b.querySelectorAll('button,input')){
        if(!e.checkVisibility({visibilityProperty:true}))continue;
        const r=e.getBoundingClientRect();
        if(r.left<Math.max(panel.left,row.left)-.1 || r.right>Math.min(panel.right,row.right)+.1 ||
          !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) || (e.matches('input') && r.width<80))
          return [e.outerHTML.slice(0,65),r.x,r.width,panel.left,panel.right];
      }
      const line = b.querySelector('input');
      const range = line.getBoundingClientRect().width;
      const after = b.querySelector('.mg-scrub-at');
      const last = after.checkVisibility({visibilityProperty:true}) ? after : line;
      const free = row.right - last.getBoundingClientRect().right - parseFloat(getComputedStyle(line.parentElement).paddingRight)
        - parseFloat(getComputedStyle(b).paddingRight) - 1;
      for (const key of b.querySelectorAll('.mg-tbtn')) {
        if (key.getBoundingClientRect().width < 29.99 && (range > 80 || free > 4)) return ['small key',range,free];
      }
      if (range < 80) return ['short timeline'];
      const length = parent.querySelector('.vp-length');
      if(length && !b.querySelector('input').getAttribute('aria-valuetext')?.includes(length.textContent)) return ['missing duration'];
      return null;
    },[width,size,theme]);
    for(const theme of ['moon','grid-iron']) for(const size of [1,1.25]) for(const width of [280,340,480,700,900]){
      const issue=await fit(width,size,theme);
      if(issue) errors.push([kind,width,size,theme,...issue]);
      if (width === 280) {
        const speed = bar.locator('[aria-haspopup]');
        if (await speed.isVisible()) {
          await speed.press('Space');
          const radios = page.getByRole('radiogroup', {name: 'Speed'});
          await radios.waitFor();
          assert.equal(await radios.count(), 1);
          await page.keyboard.press('Escape');
          await radios.waitFor({state:'hidden'});
          assert.ok(await speed.evaluate(e => e === document.activeElement));
        }
      }
    }
    try {
      const trigger=bar.locator('[aria-haspopup]');
      await bar.locator('[aria-checked=true]').focus();
      await fit(280);
      assert.ok(await trigger.evaluate(e=>e===document.activeElement));
      for(const key of ['Enter','Space','click']){
        if(key==='click')await trigger.click();else await trigger.press(key);
        const group=page.getByRole('radiogroup',{name:'Speed'});
        await group.waitFor();
        const rect=await group.boundingBox();
        assert.ok(rect.x>=0 && rect.y>=0 && rect.x+rect.width<=1440 && rect.y+rect.height<=900);
        assert.equal(await trigger.getAttribute('aria-expanded'),'true');
        const before=await trigger.innerText();
        await page.keyboard.press('ArrowRight');
        await page.waitForFunction(before=>document.querySelector('.mg-transport [aria-haspopup]').innerText!==before,before);
        if(key==='click')await trigger.click();else await page.keyboard.press('Escape');
        await group.waitFor({state:'hidden'});
        assert.ok(await trigger.evaluate(e=>e===document.activeElement));
      }
      await trigger.click();
      const option=page.getByRole('radio').first();
      const speed=await option.innerText();
      await option.click();
      await page.waitForFunction(speed=>document.querySelector('.mg-speed-now').innerText===speed,speed);
      if(kind==='full')assert.ok(await page.evaluate(()=>!!document.fullscreenElement));
      await fit(900);
      assert.ok(await bar.locator('[aria-checked=true]').evaluate(e=>e===document.activeElement));
      const r=await bar.locator('input').boundingBox();
      await page.mouse.move(r.x+10,r.y+r.height/2);
      await page.mouse.down();
      const range = bar.locator('input');
      const initial = await range.inputValue();
      await page.mouse.move(r.x+r.width-10,r.y+r.height/2,{steps:4});
      await page.waitForFunction(initial => document.querySelector('.mg-transport input').value !== initial, initial);
      await fit(340);
      assert.equal(await trigger.isVisible(),false);
      await page.mouse.up();
      await trigger.waitFor();
      let previous=0;
      for(let i=0;i<40;i++){
        await fit(865-i*15);
        const form=await bar.evaluate(b=>Number(!b.parentElement.querySelector('.vp-length')?.checkVisibility({visibilityProperty:true}))+
          Number(!!b.querySelector('[aria-haspopup]')?.offsetWidth)*2+Number(!b.querySelector('.mg-scrub-at').checkVisibility({visibilityProperty:true}))*4);
        assert.ok(form>=previous);
        previous=form;
      }
    }catch(e){errors.push([kind,e.message.slice(0,180)])}
    console.log(kind, '20 layouts, speed picker, focus, drag and 40 widths', errors.filter(e=>e[0]===kind).length, 'failures');
    await page.close();
  }
  const page=await browser.newPage();
  await page.goto(address+'/?still');
  await page.waitForSelector('.mg-topbar .mg-transport');
  for(let i=0;i<40;i++){
    await page.setViewportSize({width:1500-i*20,height:850});
    const states=await page.evaluate(async()=>{
      const top=document.querySelector('.mg-topbar'), states=[];
      for(let j=0;j<6;j++){
        await new Promise(requestAnimationFrame);
        if(j>1)states.push([top.dataset.fit,top.querySelector('.mg-transport').offsetWidth].join());
      }
      return states;
    });
    assert.equal(new Set(states).size,1);
  }
  console.log('TopBar stable over 40 widths');
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
