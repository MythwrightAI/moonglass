// An app with one editable table and a server that can refuse a read.
import { render } from 'preact';
import { TableView } from '../src/preact/table.tsx';
import { pagedView } from '../src/core/pagedview.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';

const fields = [{ id: 'item', name: 'Item', editable: true }];
const rows: Row[] = Array.from({ length: 100 }, (_, i) => ({ item: String(i+1) }));
let tell = () => {};
const local: TableSource = {
  fields, count: () => rows.length, read: (a,b) => rows.slice(a,b),
  listen: hear => { tell = hear; return () => {}; },
  add: row => { rows.push(row); tell(); },
};
let fail = true;
const calls: number[][] = [];
const remote = pagedView({
  fields, view: { id: 'one', name: 'One', shared: false },
  countView: async () => ({ entries: 100, rows: 100, atLeast: true }),
  locateRow: async (_,key) => key === 'unknown' ? null : Number(key)-1,
  retryAfter: 60000,
  fetchView: async (_,a,b) => {
    calls.push([a,b]);
    if (fail && a === 50) {
      fail = false;
      throw new Error('The store is closed.');
    }
    return rows.slice(a,b).map((row,i) => ({ row, at: a+i, number: a+i+1 }));
  },
});
function draw(server: boolean, key?: string) {
  render(<TableView key={String(server)} source={server ? remote : local} pages label="Items" openRow={key}
    rowKey={row => String(row.item)} foot={{ count: String(rows.length) }} totals={() => ({ name: 'Count', said: String(rows.length) })}/>,document.body);
}
Object.assign(window, { draw, calls, shrink: (n: number) => { rows.length = n; tell(); } });

const probe = {picked:0, chosen:-1};
function show(mode:string, key?:string, reset='', chosen?:number) {
  const server = mode==='read';
  render(<TableView key={mode} source={server ? remote : local} label="Items" pages
    pageView={{options:{size:50},reset,select:()=>{},outside:()=>{}}}
    openRow={key} rowKey={row=>String(row.item)} chosen={chosen}
    onChoose={n=>{probe.chosen=n;if(mode==='controlled') show(mode,key,reset,n);}}
    numbers={!server} picks={server} onPick={server ? p=>{probe.picked=p.rows.size;} : undefined}/>,document.body);
}
Object.assign(window,{probe,show});

function groups() {
  const numberAt = (i:number) => i<4?i:i-1;
  const source = {...local, fields:[{...fields[0]!,width:270}], numberAt, read:(a:number,b:number)=>rows.slice(a,b).map((_,i)=>({item:'Order '+(52000+numberAt(a+i))})), groups:()=>[{band:'Short',count:3},{band:'Long',count:95}]};
  render(<TableView key="groups" fill gives source={source} label="Groups" pages />,document.body);
}
Object.assign(window,{groups});
