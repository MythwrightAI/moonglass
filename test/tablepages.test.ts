import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numbered, typedNumber, showing, displaySize } from '../src/core/tablepages.ts';
import { drafted } from '../src/core/views.ts';
import { pagedSource } from '../src/core/paged.ts';

test('A view can inherit, override or remove pages in its draft', () => {
  const view = { id: 'all', name: 'All', shared: true };
  assert.equal(displaySize(undefined, true), 50);
  assert.equal(displaySize('off', true), 0);
  assert.equal(displaySize(75), 75);
  assert.equal(displaySize(), 0);
  assert.ok(drafted(view, { ...view, pages: 'off' }));
  assert.ok(!drafted(view, { ...view, pages: undefined }));
});
test('Only a page that exists is accepted and a shorter last page holds', () => {
  assert.deepEqual(numbered(101, 50, 4), { current: 3, last: 3, from: 100, to: 101 });
  for (const word of ['', '0', '2.3', '3e0', '-1', '4']) assert.equal(typedNumber(word, 3), null);
  assert.equal(typedNumber(' 3 ', 3), 3);
  assert.equal(numbered(0, 25, 1).to, 0);
});
test('A displayed page bounds every fetch even across two read blocks', async () => {
  const calls: number[][] = [];
  const base = pagedSource({ fields: [], count: () => 2400, async fetch(a,b) {
    calls.push([a,b]);
    return Array.from({ length: b-a }, (_, i) => ({ id: a+i }));
  }});
  const page = showing(base, 75, { '': 2 });
  page.source.read(0,75);
  await base.settled();
  assert.equal(page.source.read(0,1)[0]?.id, 75);
  assert.equal(page.source.numberAt?.(74), 150);
  assert.deepEqual(calls, [[75,100],[100,150]]);
});
test('Each group keeps its heading and its own page', () => {
  const page = showing({ fields: [], count: () => 112, read: () => [], groups: () => [{band:'A',count:53},{band:'B',count:57}] },50,{A:2});
  assert.equal(page.source.count(), 55);
  assert.deepEqual([0,1,4,5].map(page.absolute), [0,51,54,55]);
  assert.equal(page.local(54),4);
  assert.equal(page.local(12),-1);
});

test('A server without all the group counts leaves the view scrolling', () => {
  const base = { fields: [], count: () => 111, read: () => [] };
  for (const groups of [null, [], [{ band:'A',count:55 }]]) {
    const source = {...base, groups: () => groups};
    const limited = showing(source,25,{});
    assert.equal(limited.source,source);
    assert.equal(limited.groups,null);
  }
});

test('Each server group requests its own slice, skipping the headings and every hidden row', async () => {
  const calls: number[][] = [];
  const base = pagedSource({fields: [], count: () => 125, fetch: async () => assert.fail(), view: {
    countView: async () => ({ entries:127, rows:125, groups:[{band:'A',count:65},{band:'B',count:60}] }),
    async fetchView(_,a,b) {
      calls.push([a,b]);
      return Array.from({length:b-a}, (_,i)=>({row:{id:a+i},number:a+i-(a>65?1:0),at:a+i}));
    }
  }});
  const source = base.viewed!({id:'one',name:'One',shared:false,group:'kind'},'');
  const heard = new Promise<void>(resolve => source.listen!(resolve));
  source.count();
  await heard;
  const page = showing(source,25,{A:3,B:1});
  assert.equal(page.source.bandOf?.(16)?.count,60);
  const rows = new Promise<void>(resolve => source.listen!(resolve));
  page.source.read(0,page.source.count());
  await rows;
  assert.deepEqual(calls,[[51,66],[67,92]]);
  assert.equal(page.source.numberAt?.(17),66);
  assert.equal(page.source.read(17,18)[0]?.id,67);
});

test('The bulk bar asks again for a chosen row evicted from the cache', async () => {
  const { bulkRows } = await import('../src/core/picking.ts');
  const calls: number[] = [];
  const source = pagedSource({ fields: [], count: () => 300, keep: 2, fetch: async (a,b) => {
    calls.push(a);
    return Array.from({length:b-a},(_,i)=>({id:a+i}));
  }});
  for (const i of [0,100,200]) {
    source.read(i,i+1);
    await source.settled();
  }
  assert.ok(source.loading(0));
  bulkRows(source,[0]);
  await source.settled();
  assert.deepEqual(calls,[0,100,200,0]);
  assert.deepEqual(bulkRows(source,[0]),[{id:0}]);
});

test('Folding skips reads and keeps the full indices with or without pages', () => {
  const calls: number[][] = [];
  const base = {
    fields: [], count: () => 8, groups: () => [{band:'A',count:4},{band:'B',count:2}],
    read: (a:number,b:number) => { calls.push([a,b]); return Array(b-a).fill({}); },
  };
  for (const size of [0,2]) {
    const page = showing(base,size,{A:2},['A']);
    assert.equal(page.source.count(),4);
    assert.equal(page.local(3),-1);
    assert.equal(page.absolute(1),5);
    page.source.read(0,4);
    assert.deepEqual(calls.splice(0),[[6,8]]);
    assert.equal(showing(base,size,{A:2},[]).absolute(1),size ? 3 : 1);
  }
  assert.equal(showing({...base,groups:()=>null},0,{},['A']).source.read,base.read);
});

test('An entirely blank grouping column has no heading in a folding view', async () => {
  const { viewedSource } = await import('../src/core/views.ts');
  const data = {fields:[{id:'a',name:'Area'}],count:()=>2,read:()=>[{},{}]};
  const view = {id:'all',name:'All',shared:false,group:'a'};
  assert.equal(viewedSource(data,view).count(),3);
  assert.equal(viewedSource(data,view,'',undefined,true).count(),2);
});

test('A server receives only the open group range when folding without pages', async () => {
  const { pagedView } = await import('../src/core/pagedview.ts');
  const calls: number[][] = [];
  const base = pagedView({
    fields:[],view:{id:'v',name:'View',shared:false,group:'a'},
    countView:async()=>({entries:6,rows:4,groups:[{band:'A',count:2},{band:'B',count:2}]}),
    fetchView:async(_,a,b)=>{
      calls.push([a,b]);
      return [{row:{},at:2,number:3},{row:{},at:3,number:4}];
    },
  });
  base.count();
  await new Promise(resolve=>setImmediate(resolve));
  const slice = showing(base,0,{},['A']);
  slice.source.read(0,4);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,[[4,6]]);
});
