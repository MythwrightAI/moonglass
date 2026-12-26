// ./serve, then node test/scenes.mjs [address] [--shots]
import assert from 'node:assert/strict';
import { launch, framesAsked } from '../src/check/browser.mjs';

const address = process.argv[2]?.startsWith('http') ? process.argv[2] : 'http://127.0.0.1:7791';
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
  for (const scene of ['Queue','Network','Rally']) {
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
