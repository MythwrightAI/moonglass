// Run in Chromium without a server. Step the app clock to compare each drawing with its static twin.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';

const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
import { h, render } from 'preact';
import { FrameScheduler } from './src/core/frames.ts';
import { Chart, Sparkline } from './src/preact/charts.tsx';
import { Plot } from './src/preact/plot.tsx';
import { GraphCanvas } from './src/preact/graph.tsx';
import { StatTile } from './src/preact/stat.tsx';
let next;
const frames = new FrameScheduler({ frame(f){ next=f; return 1 }, cancel(){ next=null } });
const app = { frames, motion:'on', navigation:{ add:()=>()=>{}, enter(){} } };
window.clearFigures = () => render(null,document.body);
window.large = values => render(h(Sparkline,{values,app,glide:true,label:'Large'}),document.body);
let ids=['A','B'], flow=false;
const source={
  nodes:()=>ids.map(id=>({id,label:id})),
  links:()=>[{from:'A',to:ids[1],flow}],
  listen:hear=>{ window.change=(list,dots,motion='on')=>{ids=list;flow=dots;app.motion=motion;hear()}; }
};
window.graph=()=>{
  app.motion='on';
  render(h(GraphCanvas,{app,source,label:'Routes',worker:false,tools:false,glide:true,colourOf:()=> '#fff'}),document.body);
  const g=document.querySelector('canvas').getContext('2d');
  window.ink=[];
  for(const name of ['fillRect','arc']){
    const original=g[name];
    g[name]=function(...args){ink.push([name,this.globalAlpha,...args]);original.apply(this,args)};
  }
};
window.step = t => { const f=next; next=null; f?.(t) };
window.pending = () => frames.pending;
const routes = [false,true].map(glide=>{
  let change;
  let names=[];
  return {
    nodes:()=>names.map(id=>({id,label:id})),
    links:()=>names.slice(1).map(to=>({from:'Hub',to,flow:glide})),
    listen:f=>{change=f},
    update:high=>{names=high?['Hub','North','West','East']:['Hub','West','South'];change?.()}
  };
});
window.feed = (values, motion='on', extra={}) => {
  app.motion=motion;
  render(h('main',{},[false,true].map(glide=>{
    const route=routes[Number(glide)];
    if(window.film) route.update(values.at(-1)>7);
    const options={app,glide,...(glide?extra:{})};
    return h('section',{},[
      h('h2',{},glide?'Glide':'Today'),
      h(StatTile,{...options,label:'Orders',value:values.at(-1)}),
      h(Sparkline,{...options,label:'Trend',width:380,height:45,values}),
      h(Chart,{...options,title:'Volume',values,kind:'bars'}),
      h(Plot,{...options,kind:"area",width:380,height:155,head:false,series:[{name:'Orders',values}]}),
      window.film ? h(GraphCanvas,{app,source:route,label:'Routes',worker:false,glide,tools:false,colourOf:()=> '#ffbc68'}) : h(Plot,{...options,width:380,height:138,head:false,kind:'scatter',series:[{name:'Orders',values:[]}],points:values.map((y,x)=>({x,y,series:0}))})
    ])
  })),document.body);
};
` }, bundle:true, write:false, jsx:'automatic', jsxImportSource:'preact' });
const browser=await launch();
try {
  const film=process.argv.includes('--film');
  const page=await browser.newPage({viewport:{width:900,height:780}});
  await page.addStyleTag({content:`
  body{background:#101825;color:#e4edf8;font:15px system-ui;--mg-cat-1:#56dfc6;--mg-accent:#6faaff}
  .mg-graph-surface{width:380px;height:190px}
  main{display:flex;justify-content:space-evenly}section{background:#1a2639;padding:0 20px;border-radius:14px}
  figure,p{margin:10px 0}figcaption{display:flex;justify-content:space-between}.mg-stat-figure{font-size:32px}
  svg{display:block;width:380px}text{font-size:11px;fill:#a7b5cc}line{stroke:#354661}
  path{stroke-width:2}.mg-spark path,.mg-plot-line{fill:none}.mg-spark path{stroke:#ffbc68}`});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const a=[3,8,4,7,2,6], b=[7,2,6,3,8,9];
  const read=()=>page.evaluate(()=>Array.from(document.querySelectorAll('section'),s=>[
    s.querySelector('.mg-stat b').innerText,s.querySelector('.mg-spark path').getAttribute('d'),
    s.querySelector('.mg-chart rect').getAttribute('height'),s.querySelector('.mg-plot-line').getAttribute('d'),
    s.querySelector('path[fill-opacity]').getAttribute('d'),
    s.querySelectorAll('.mg-plot-panel')[1].querySelector('circle').getAttribute('cy')
  ]));
  await page.evaluate(a=>feed(a),a);
  const [old]=await read();
  await page.evaluate(b=>{feed(b);step(1)},b);
  await page.evaluate(()=>step(81));
  const [target,middle]=await read();
  assert.equal(await page.locator('section:last-child .mg-stat b').getAttribute('aria-label'),'9');
  await page.evaluate(()=>{
    const svg=document.querySelector('section:last-child .mg-chart svg');
    svg.dispatchEvent(new PointerEvent('pointermove',{clientX:svg.getBoundingClientRect().left+50}));
  });
  assert.match(await page.locator('section:last-child .mg-chart-tip').textContent(),/#1 · 7/);
  await page.evaluate(()=>document.querySelector('section:last-child .mg-chart svg').dispatchEvent(new PointerEvent('pointerleave')));
  middle.forEach((v,i)=>assert.ok(v!==old[i] && v!==target[i], 'intermediate drawing '+i+' got '+v));
  for (const t of [181,281,381,481]) await page.evaluate(t=>step(t),t);
  assert.deepEqual((await read())[1],target);
  assert.equal(await page.evaluate(()=>pending()),false);
  await page.evaluate(a=>feed(a,'off'),a);
  assert.deepEqual((await read())[1],old);
  assert.equal(await page.evaluate(()=>pending()),false);
  if(!film){
    await page.evaluate(b=>{document.documentElement.dataset.tier='flat'; feed(b)},b);
    assert.deepEqual((await read())[1],target);
    assert.equal(await page.evaluate(()=>pending()),false);
    await page.evaluate(a=>{delete document.documentElement.dataset.tier; clearFigures(); feed(a,'on',{drawIn:true})},a);
    assert.ok(await page.evaluate(()=>pending()));
    for(const t of [500,600,700,800,900]) await page.evaluate(t=>step(t),t);
    assert.deepEqual((await read())[1],old);
    // Interrupt at ten samples a second. The last point stays pinned, the others travel left.
    for(let i=0;i<6;i++){
      a.shift();
      a.push(20+i);
      await page.evaluate(([a,i])=>{feed(a,'on',{follow:true});step(1000+100*i)},[a,i]);
      const [goal,frame]=await read();
      assert.match(frame[1],/L379.0,/);
      assert.notEqual(frame[1],goal[1]);
      assert.match(frame[1],/^M1,/);
      assert.ok(parseFloat(frame[1].split('L')[1])>1);
    }
    for(const t of [1600,1700,1800,1900]) await page.evaluate(t=>step(t),t);
    const [end,still]=await read();
    assert.deepEqual(end,still);
    assert.equal(await page.evaluate(()=>pending()),false);
    await page.evaluate(()=>{large(Array(100000).fill(1));large(Array(100000).fill(2))});
    assert.equal(await page.evaluate(()=>pending()),false);
    await page.evaluate(()=>graph());
    await page.waitForFunction(()=>window.change && pending());
    const draw=t=>page.evaluate(t=>{ink.length=0;step(t);return ink},t);
    await draw(2000);
    await page.evaluate(()=>change(['A','C'],true));
    const marks=await draw(2100);
    assert.equal(marks.filter(([name,a])=>name==='fillRect' && a>0 && a<1).length,2);
    const dots=marks=>marks.filter(([name])=>name==='arc');
    assert.equal(dots(marks).length,2);
    assert.notDeepEqual(dots(await draw(2200)),dots(marks));
    for(const t of [2300,2400,2500]) await draw(t);
    assert.ok(await page.evaluate(()=>pending()));
    await page.evaluate(()=>change(['A','D'],true,'off'));
    const calm=await draw(2600);
    assert.deepEqual(calm.map(([name,a])=>[name,a]),[['fillRect',1],['fillRect',1]]);
    await draw(2700);
    assert.equal(await page.evaluate(()=>pending()),false);
  }
  if(film){
    await mkdir('test/out',{recursive:true});
    const output='test/out/moving-figures.webm';
    const encoder=spawn(process.env.FFMPEG ?? 'ffmpeg',[
      '-loglevel','error','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','pipe:0',
      '-c:v','libvpx','-b:v','2M','-y',output
    ],{stdio:['pipe','inherit','inherit']});
    const closed=once(encoder,'close');
    await page.evaluate(a=>{window.film=true;feed(a)},a);
    await page.waitForFunction(()=>pending());
    for(let i=0;i<150;i++){
      if(i%25===0 && i) await page.evaluate(values=>feed(values),i%50?b:a);
      await page.evaluate(t=>step(t),2000+i*40);
      const shot=await page.screenshot({type:'jpeg',quality:95});
      if(!encoder.stdin.write(shot)) await once(encoder.stdin,'drain');
    }
    encoder.stdin.end();
    assert.equal((await closed)[0],0);
    console.log(output);
  }
} finally { await browser.close() }
