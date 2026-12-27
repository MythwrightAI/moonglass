import { render } from 'preact';
import { TableView } from '../src/preact/table.tsx';
import { viewedSource } from '../src/core/views.ts';

const options = ['North','East','South','West'];
const fields = [{id:'area',name:'Area',options,width:230},{id:'name',name:'Work',width:900}];
const rows = Array.from({length:44},(_,i)=>({area:options[Math.min(3,Math.floor(i/2),i<42?2:3)]!,name:'Inspection '+(i+1)}));
const source = viewedSource({fields,count:()=>rows.length,read:(a,b)=>rows.slice(a,b),listen:()=>()=>{}},
  {id:'area',name:'Areas',shared:false,group:'area'});
function fold(folded:string[]) {
  render(<><input id="other"/><TableView source={source} label="Work" frozen={1} totals={f=>f.id==="area"?{name:"Count",said:"44"}:null}
    folds={{folded,onFold:fold}} bandsAs="tag" bandField={fields[0]}/></>,document.body);
}
Object.assign(window,{fold});
fold([]);

import { MoonGlass } from '../src/core/app.ts';
import { dock, group } from '../src/core/dock.ts';
import { TableViews } from '../src/preact/views.tsx';

const app = new MoonGlass(dock(group('main', [])));
const data = {fields,count:()=>rows.length,read:(a:number,b:number)=>rows.slice(a,b),listen:()=>()=>{}};
const views = [{id:'work',name:'Work',group:'area',shared:false}];
const changes: string[][] = [];
function grouped(folded:string[] = [], openRow?:string) {
  render(<TableViews app={app} source={data} label="Work" views={views} rowKey={row=>String(row.name)}
    pages={{size:2}} bandsAs="tag" folds={{folded, description: name=>name==='North'?'Northern division':undefined,
      onFold: next=>{ changes.push(next); grouped(next,openRow); }}}
    table={{openRow, numbers:true, cards:420, totals:f=>f.id==='area'?{name:'Count',said:String(rows.length)}:null,
      bandRows:(_,g)=>g.band==='North'?['First shift']:null}}/>,document.body);
}
Object.assign(window,{grouped,changes});

import { inspections } from '../demo/inspections.tsx';
const inspectionsView = viewedSource(inspections(), {id:'result', name:'Result', shared:false, group:'result'});
function adding(openRow?:string) {
  render(<TableView key="add" label="Inspections" source={inspectionsView} openRow={openRow}
    folds={{folded:[],onFold:()=>{}}}/>,document.body);
}
function removeEast() {
  const remaining = rows.filter(row=>row.area!=='East');
  const next = viewedSource({...data,count:()=>remaining.length,read:(a,b)=>remaining.slice(a,b)},views[0]!);
  render(<><input id="other"/><TableView source={next} label="Work" folds={{folded:[],onFold:fold}}/></>,document.body);
}
Object.assign(window,{adding,removeEast});
