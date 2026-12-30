// ./serve, then node test/scenes.mjs [address] [--shots]
import assert from 'node:assert/strict';
import { launch, framesAsked } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const url = address+'/examples/simulation/?stage=';
const browser = await launch();
try {
  // Standalone, with a different list order on arrival. Observe each painted circle,
  // including the first frame, so a fade or a pulse cannot hide behind the final pixels.
  const single = await browser.newPage();
  await single.goto(address);
  await single.waitForFunction(() => window.moonglassParts?.kit.SceneView && window.moonglassDemo?.app);
  await single.evaluate(() => {
    const { preact, kit } = window.moonglassParts;
    const { app } = window.moonglassDemo;
    const host = document.body.appendChild(document.createElement('div'));
    host.style.cssText = 'position:fixed;inset:0';
    const station = { kind:'box', key:'station', x:500, y:100, size:50, words:'Station' };
    window.moveCar = end => {
      const car = { kind:'circle', key:'car', x:end ? 800 : 200, y:300, size:60,
        words:'Car', effect:end ? 'pulse' : undefined };
      preact.render(preact.h(kit.SceneView,{app, label:'Line', marks:end ? [station,car] : [car,station]}),host);
    };
    window.moveCar(false);
  });
  const car = single.locator('[data-scene]');
  await single.waitForSelector('[data-scene][data-moving=false]');
  const drive = end => car.evaluate(async (el,end) => {
    const g = el.getContext('2d');
    const arc = g.arc;
    const frames = [];
    g.arc = function(...args) {
      frames.push([args[0],args[2],this.globalAlpha]);
      arc.apply(this,args);
    };
    window.moveCar(end);
    do await new Promise(requestAnimationFrame); while (el.dataset.moving === 'true');
    g.arc = arc;
    return frames;
  },end);
  const glide = await drive(true);
  assert.ok(glide.some(([x,r]) => x > 200 && x < 800 && r > 30));
  assert.ok(glide.every(([, ,alpha]) => alpha === 1));
  assert.deepEqual(glide.at(-1),[800,30,1]);
  console.log('Standalone SceneView, reordered car glides and pulses at full opacity',glide);
  await drive(false);
  await single.emulateMedia({reducedMotion:'reduce'});
  assert.deepEqual(await drive(true),[[800,30,1]]);
  console.log('System reduced motion, first and only paint at x=800, radius 30, full opacity');
  await single.emulateMedia({reducedMotion:'no-preference'});
  // One shape becomes three and back (moonglass-419): every paint's circles that can be seen, as the car's are read.
  await single.evaluate(() => {
    const { preact, kit } = window.moonglassParts;
    const { app } = window.moonglassDemo;
    const host = document.body.appendChild(document.createElement('div'));
    host.id = 'split';
    host.style.cssText = 'position:fixed;left:0;top:0;width:500px;height:300px;z-index:100';
    const whole = { kind:'circle', key:'whole', x:200, y:300, size:90, words:'Whole' };
    const parts = [100,300,500].map((y,i) => ({ kind:'circle', key:'part'+i, from:'whole', x:800, y, size:30, words:'Part '+i }));
    const hand = { kind:'bar', key:'hand', x:500, y:300, size:200, height:8, angle:.5, words:'Hand' };
    window.split = out => preact.render(preact.h(kit.SceneView,{app, label:'Split',
      marks:[...(out ? parts : [whole]), { ...hand, angle:out ? 2 : .5 }]}),host);
    window.split(false);
  });
  const split = single.locator('#split [data-scene]');
  await single.waitForSelector('#split [data-scene][data-moving=false]');
  const paints = out => split.evaluate(async (el,out) => {
    const g = el.getContext('2d');
    const { arc, clearRect, rotate } = g;
    const all = [];
    g.clearRect = function(...args) { all.push({ circles:[], turned:[] }); clearRect.apply(this,args); };
    g.arc = function(...args) { if (this.globalAlpha) all.at(-1).circles.push([args[0],args[1],args[2],this.globalAlpha]); arc.apply(this,args); };
    g.rotate = function(angle) { all.at(-1).turned.push(angle); rotate.call(this,angle); };
    window.split(out);
    do await new Promise(requestAnimationFrame); while (el.dataset.moving === 'true');
    Object.assign(g,{ arc, clearRect, rotate });
    return all;
  },out);
  const three = [[800,100,15,1],[800,300,15,1],[800,500,15,1]];
  const apart = await paints(true);
  assert.ok(apart.length > 3 && apart.every(p => p.circles.length === 3 && p.circles.every(c => c[3] === 1)), 'three, never faded, the whole not drawn');
  assert.ok(apart.some(p => p.circles[0][0] > 200 && p.circles[0][0] < 800 && p.circles[0][2] > 15 && p.circles[0][2] < 45), 'each is seen on its way');
  assert.deepEqual(apart.at(-1),{ circles:three, turned:[2] });
  const draws = await split.getAttribute('data-draws');
  await single.waitForTimeout(500);
  assert.equal(await split.getAttribute('data-draws'),draws,'a turned scene at rest is painted no more');
  const together = await paints(false);
  assert.ok(together.slice(0,-1).every(p => p.circles.length === 3), 'three on their way back');
  assert.ok(together.some(p => p.circles[0][0] > 200 && p.circles[0][0] < 800), 'back the same way');
  assert.deepEqual(together.at(-1),{ circles:[[200,300,45,1]], turned:[.5] });
  await single.emulateMedia({reducedMotion:'reduce'});
  assert.deepEqual(await paints(true),[{ circles:three, turned:[2] }]);
  assert.deepEqual(await paints(false),[{ circles:[[200,300,45,1]], turned:[.5] }]);
  await single.emulateMedia({reducedMotion:'no-preference'});
  await single.evaluate(() => { const host = document.querySelector('#split'); window.moonglassParts.preact.render(null,host); host.remove(); });
  console.log('One circle became three in',apart.length,'paints and went back in',together.length,'; a turned scene rests');
  // A glide the app says (moonglass-418): 900 ms, softly in and out, timed from the marks to the last paint.
  const long = await single.evaluate(async () => {
    const { preact, kit } = window.moonglassParts;
    const { app } = window.moonglassDemo;
    const host = document.body.appendChild(document.createElement('div'));
    host.style.cssText = 'position:fixed;left:0;top:0;width:500px;height:300px;z-index:100';
    const draw = x => preact.render(preact.h(kit.SceneView,{app, label:'Long', glide:{ms:900,ease:'in-out'},
      marks:[{kind:'circle',key:'car',x,y:300,size:60,words:'Car'}]}),host);
    const el = () => host.querySelector('[data-scene]');
    const rest = async () => { do await new Promise(requestAnimationFrame); while (el().dataset.moving === 'true'); };
    draw(200);
    await new Promise(requestAnimationFrame);
    await rest();
    const g = el().getContext('2d');
    const arc = g.arc;
    const xs = [];
    g.arc = function(...args) { xs.push([performance.now(),args[0]]); arc.apply(this,args); };
    const began = performance.now();
    draw(800);
    await rest();
    preact.render(null,host);
    host.remove();
    return xs.map(([at,x]) => [at-began,x]);
  });
  const half = long.find(([at]) => at >= 225)[1];
  assert.ok(long.at(-1)[0] >= 850 && long.at(-1)[0] <= 1050, 'a glide of 900 ms took '+long.at(-1)[0]);
  assert.equal(long.at(-1)[1],800);
  assert.ok(half > 200 && half < 350, 'a quarter of the way in time, softly in, it stands at '+half);
  console.log('A glide of 900 ms in and out ended after',Math.round(long.at(-1)[0]),'ms');
  // A still drawing is a picture the keyboard passes by.
  await single.evaluate(() => {
    const { preact, kit } = window.moonglassParts;
    const { app } = window.moonglassDemo;
    const host = document.body.appendChild(document.createElement('div'));
    host.id = 'stills';
    host.style.cssText = 'position:fixed;left:0;top:0;width:500px;height:600px;z-index:100';
    const marks = [{kind:'circle',key:'car',x:500,y:300,size:60,words:'Car'}];
    window.stills = list => preact.render(preact.h('div',null,
      preact.h('button',{id:'before'},'Before'),
      preact.h('div',{style:'height:200px'},preact.h(kit.SceneView,{app,label:'A car',marks:list,still:true})),
      preact.h('div',{style:'height:200px'},preact.h(kit.SceneView,{app,label:'',marks:list,still:true})),
      preact.h('button',{id:'after'},'After')),host);
    window.stills(marks);
  });
  const stills = single.locator('#stills [data-scene]');
  await single.waitForFunction(() => [...document.querySelectorAll('#stills [data-scene]')].every(el => el.dataset.moving === 'false'));
  await single.locator('#before').focus();
  await single.keyboard.press('Tab');
  assert.equal(await single.evaluate(() => document.activeElement.id),'after');
  assert.deepEqual(await stills.evaluateAll(all => all.map(el => [el.getAttribute('role'),el.getAttribute('aria-label'),el.getAttribute('aria-hidden'),el.getAttribute('tabindex')])),
    [['img','A car',null,null],[null,null,'true',null]]);
  assert.equal(await single.locator('#stills [role=status]').count(),0);
  // The demo page's own backdrop asks for frames: the drawings' own draws are what is counted.
  const drawn = () => stills.evaluateAll(all => all.map(el => el.dataset.draws));
  const were = await drawn();
  await single.waitForTimeout(500);
  assert.deepEqual(await drawn(),were);
  const atOnce = await single.evaluate(async () => {
    window.stills([{kind:'circle',key:'car',x:800,y:300,size:60,words:'Car'}]);
    await new Promise(requestAnimationFrame);
    return [...document.querySelectorAll('#stills [data-scene]')].map(el => el.dataset.moving);
  });
  assert.deepEqual(atOnce,['false','false']);
  console.log('Still drawings are passed by with Tab, take new marks at once and ask for no frame');
  await single.close();
  const page = await browser.newPage({ viewport:{width:1280,height:800}, deviceScaleFactor:1.25 });
  page.setDefaultTimeout(6000);
  const canvas = page.locator('[data-scene]');
  const rest = async () => {
    await page.waitForFunction(() => document.querySelector('[data-scene]')?.dataset.moving === 'false' && !window.moonglassDemo.app.frames.pending);
  };
  const pixels = () => canvas.evaluate(el => el.toDataURL());
  const step = () => page.locator('[data-sim-stage]').evaluate(el => Number(el.dataset.step));
  await page.goto(url+'scenes');
  await page.waitForSelector('[data-sim-drawn="scene"] [data-scene]');
  for (const scene of ['Queue','Network','Rally','Split']) {
    await page.selectOption('[data-field="Scene"] select', scene);
    await page.evaluate(() => document.activeElement.blur());
    await rest();
    await page.keyboard.press('Space');
    await page.waitForFunction(() => Number(document.querySelector('[data-sim-stage]').dataset.step)>=4);
    await page.keyboard.press('Space');
    await rest();
    const at = await step();
    const first = await pixels();
    if (process.argv.includes('--shots')) {
      await page.screenshot({path:'test/out/'+scene+'.png'});
      if (scene === 'Network') await canvas.screenshot({path:'docs/shots/parts/SceneView.png'});
    }
    await page.keyboard.press('.');
    await rest();
    assert.equal(await step(),at+1);
    assert.ok(first !== await pixels(),scene+' changed');
    await page.keyboard.press(',');
    await rest();
    assert.equal(await step(),at);
    assert.ok(first === await pixels(),scene+' exact replay');
    const draws = await canvas.getAttribute('data-draws');
    assert.equal((await framesAsked(page,500)).asked,0);
    assert.equal(await canvas.getAttribute('data-draws'),draws);
    await canvas.focus();
    const label = await canvas.getAttribute('aria-label');
    await page.keyboard.press('ArrowRight');
    assert.notEqual(await canvas.getAttribute('aria-label'),label);
    console.log(scene,'played and replayed step',at,'exactly, no idle frames, arrow changed spoken mark');
  }
  await canvas.evaluate(el => el.blur());
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'grid-iron';
    document.documentElement.removeAttribute('data-light');
  });
  await rest();
  const dark = await pixels();
  await page.evaluate(() => document.documentElement.setAttribute('data-light',''));
  await rest();
  assert.ok(dark !== await pixels());
  await page.setViewportSize({width:1100,height:720});
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-scene]');
    const rect = el.getBoundingClientRect();
    return el.width === Math.round(rect.width*1.25) && el.height === Math.round(rect.height*1.25);
  });
  console.log('Grid iron dark and light differ, resized canvas matches device ratio 1.25');
  await page.close();
  const alone = await browser.newPage({viewport:{width:1000,height:600}});
  await alone.emulateMedia({reducedMotion:"reduce"});
  await alone.goto(url+'many');
  await alone.waitForSelector('[data-scene][data-moving=false]');
  const firstPaint = await alone.evaluate(async () => {
    window.moonglassDemo.show(10);
    await new Promise(requestAnimationFrame);
    return document.querySelector("[data-scene]").dataset.moving;
  });
  assert.equal(firstPaint,"false","A standalone stage without the demo shell follows the system");
  await alone.emulateMedia({reducedMotion:"no-preference"});
  for (const [attribute,value] of [['data-motion','calm'],['data-tier','flat']]) {
    const moving = await alone.evaluate(async ([attribute,value]) => {
      const root = document.documentElement;
      const old = root.getAttribute(attribute);
      root.setAttribute(attribute,value);
      window.moonglassDemo.show(attribute === 'data-tier' ? 8 : 16);
      await new Promise(resolve => requestAnimationFrame(resolve));
      const moving = document.querySelector('[data-scene]').dataset.moving;
      root.setAttribute(attribute,old);
      return moving;
    },[attribute,value]);
    assert.equal(moving,'false');
  }
  console.log('Calm and flat finished in one frame');
  const result = await alone.evaluate(async () => {
    const {app,show} = window.moonglassDemo;
    const el = document.querySelector('[data-scene]');
    const times = [];
    let draws;
    await new Promise(done => {
      const stop = app.frames.onFrame((dt,now) => {
        times.push(now);
        if (times.length === 11) draws = Number(el.dataset.draws);
        if (times.length === 131) {
          stop();
          done();
        } else show(times.length);
      });
      app.frames.invalidate();
    });
    return { draws:Number(el.dataset.draws)-draws, fps:120000/(times[130]-times[10]) };
  });
  console.log('2000 moving circles alone at 1000 × 600',result);
  assert.equal(result.draws,120);
  assert.ok(result.fps >= 59.5);
} finally {
  await browser.close();
}
