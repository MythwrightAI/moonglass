// /examples/simulation/?stage=scenes — change Scene in Parameters. Each step is a complete picture.
import type { Mark } from '../../src/core/scene.ts';
import type { SimCode } from '../../src/core/simstage.ts';

type State = { scene: string; step: number };
function caption(key: string, words: string, x: number, y: number): Mark {
  return { key, words, x, y, kind:'text', size:30, tone:'ink' };
}

function queue(step: number): Mark[] {
  const served = Math.floor(step/4);
  const marks: Mark[] = [
    caption('title','Service desk',500,125),
    { key:'worker', kind:'icon', icon:'gear', size:112, words:'Worker', x:820,y:300, tone:'green', effect:step%4 === 0 ? 'spin' : undefined },
    { key:'progress', kind:'bar', x:820, y:375, size:30*(step%4+1), height:6, words:'Service progress', tone:'green' },
    caption('count',served + ' served',820,425),
    caption('waiting','6 waiting',360,425),
  ];
  for (let i=0; i<7; i++) {
    const id = served+i+1;
    marks.push({ key:String(id), kind:'circle', x:685-i*94, y:300, size:62,
      words:'Ticket ' + id, tone:i ? 'blue' : 'orange', effect:i ? undefined : 'pulse' });
  }
  return marks;
}

function network(step: number): Mark[] {
  const marks: Mark[] = [caption('title','Packet relay',500,65)];
  const nodes = [[140,320],[500,150],[860,320],[500,485]] as const;
  nodes.forEach(([x,y],i) => {
    const key = String(i);
    marks.push({ key,kind:'icon',icon:'folder',x,y,size:84,words:'Node '+key });
    marks.push({ key:'wire'+i,kind:'link',from:key,to:String((i+1)%4),arrow:true,
      route:i===1 ? 'step' : i===2 ? 'straight' : 'curve',size:4,tone:'dim',words:'From node '+key });
    const tick = (step+3*i)%16;
    marks.push({ key:'packet'+i+'-'+Math.floor((step+3*i)/16),kind:'dot',link:'wire'+i,at:tick/16,
      size:25,tone:'orange',words:'Packet '+key });
  });
  return marks;
}

function rally(step: number): Mark[] {
  const bounce = (n:number) => 1-Math.abs(n%2-1);
  const y = (n:number) => 170+300*bounce(n/7);
  const left = Math.round(step/24)*24;
  return [
    caption('title','Rally · '+Math.floor(step/12)+' returns',500,65),
    { key:'net',kind:'bar',x:500,y:320,size:4,height:400,tone:'faint',words:'Net' },
    { key:'left',kind:'bar',x:94,y:y(left),size:20,height:104,words:'Left paddle' },
    { key:'right',kind:'bar',x:906,y:y(Math.floor(step/24)*24+12),size:20,height:104,tone:'orange',words:'Right paddle' },
    { key:'ball',kind:'circle',x:120+760*bounce(step/12),y:y(step),size:32,tone:'ink',words:'Ball',effect:step%12===0 ? 'light' : undefined },
  ];
}

// An order leaves as three parcels at one step and is one again at the next; the lever says which.
function split(step: number): Mark[] {
  const apart = step%2 === 1;
  const parcels: Mark[] = apart ? [160,320,480].map((y,i) =>
    ({ key:'parcel'+i, kind:'box', from:'order', x:760, y, size:72, words:'Parcel '+(i+1), tone:'orange' })) :
    [{ key:'order', kind:'box', x:240, y:320, size:150, words:'Order', tone:'blue' }];
  return [
    caption('title',apart ? 'Three parcels' : 'One order',500,65),
    { key:'lever', kind:'bar', x:500, y:320, size:180, height:14, angle:apart ? .6 : -.6, words:'Lever', tone:'dim' },
    { key:'pivot', kind:'circle', x:500, y:320, size:30, words:'Pivot', tone:'ink' },
    ...parcels,
  ];
}

export const scenes: SimCode<State> = {
  model: {
    meta:{ params:[{name:'Scene',kind:'choice',options:['Queue','Network','Rally','Split'],default:'Queue'}], measures:[{name:'Events'}] },
    init: params => ({ scene:String(params.Scene),step:0 }),
    step: state => ({ ...state,step:state.step+1 }),
    measures: ({step,scene}) => ({step, Events:Math.floor(step/(scene==='Rally' ? 12 : scene==='Split' ? 1 : 4))}),
  },
  stage: {
    kind:'scene',
    marks: ({scene,step}) => scene==='Queue' ? queue(step) : scene==='Network' ? network(step) :
      scene==='Split' ? split(step) : rally(step),
    says: ({scene,step}) => scene+' at step '+step,
  },
};
export default scenes;
