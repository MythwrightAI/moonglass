// scene.js: one small scene per card, played by hand, on whichever version of moonglass this page was built from. It uses
// only what the demo hands a page (`moonglassDemo`, `moonglassParts`), so the same file runs on the old and the new one.
const id = new URLSearchParams(location.search).get('card');
const until = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; ) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)); } };
await until(() => window.moonglassDemo?.app && window.moonglassParts);
const { app } = window.moonglassDemo, { preact, jsx, kit } = window.moonglassParts, h = jsx.jsx;
app.run('theme.grid-iron');
const stage = () => { const b = document.createElement('div'); b.id = 'try-stage'; b.style.cssText = 'position:fixed;inset:0;z-index:60;background:var(--mg-bg);display:flex;color:var(--mg-text);font-size:14px'; document.body.append(b); return b; };
const parts = { a: 'Door seal', b: 'Hinge', c: 'Roof panel', d: 'Wing mirror' };
// One view of the demo by itself: its own element, moved onto the stage, as wide as it is usually.
const alone = async (view, width) => { app.openView(view); const one = await until(() => document.querySelector(`[data-view="${view}"]:not([hidden]) > *`) && document.querySelector(`[data-view="${view}"]`)); await until(() => one.getBoundingClientRect().width > 0); const b = stage(); const box = document.createElement('div'); box.style.cssText = `width:min(${width}px,100%);height:100%;position:relative;display:flex;flex-direction:column;background:var(--mg-panel-solid);border-right:1px solid var(--mg-line)`; one.style.cssText += ';flex:1;min-height:0;position:relative;inset:auto'; box.append(one); b.append(box); document.activeElement?.blur(); };
const button = (text, onClick) => h('button', { type: 'button', class: 'mg-control mg-button', onClick, children: text });
// --- What the second and the third round's scenes are drawn with (written by moonglass-assistant).
const { hooks } = window.moonglassParts, H = (what, props, ...children) => h(what, { ...props, ...(children.length ? { children: children.length > 1 ? children : children[0] } : {}) });
const NOON = Date.UTC(2026, 11, 18, 18, 27), ORDERS = [['Order 1001', 'new'], ['Order 1002', 'paid'], ['Order 1003', 'new']].map(([title, stage]) => ({ title, stage }));
// A component on a plain ground of its own, `width` px wide; in the light look where that is what the card is about.
const page = (draw, width, light = false) => { document.documentElement.toggleAttribute('data-light', light); const b = stage(), box = document.createElement('div'); box.style.cssText = `width:${width}px;max-width:100%;height:100%;box-sizing:border-box;padding:24px 20px;display:flex;flex-direction:column;background:var(--mg-panel-solid)`; b.append(box); preact.render(H(() => draw({ hooks }), {}), box); };
const Table = ({ fields, rows, views: first = [{ id: 'all', name: 'All', shared: false }], ...more }) => { const [views, setViews] = hooks.useState(first); const [source] = hooks.useState(() => ({ fields, count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here' })); return H(kit.TableViews, { app, source, label: 'Orders', rowKey: (row) => row.title, bar: 'icons', table: { look: 'grid' }, views, onViews: setViews, ...more }); };
const table = (fields, rows, more) => H(Table, { fields, rows, ...more });
const menu = (lines) => app.menus.add({ id: 'try.menu', title: 'More', items: () => lines.map((one) => (typeof one === 'string' ? { label: one } : one)).map((one) => ({ ...one, id: one.label, run: () => {} })) });
// --- The end of the helpers.
const SCENES = {
  async 188() {
    // Leave room for the board when two Design views share a window.
    const style = document.createElement('style');
    style.textContent = '@media (600px < width <= 960px) { #try-stage .mg-canvas-main { grid-template-columns: 160px minmax(0, 1fr) 208px } }';
    document.head.append(style);
    await alone('design', 1600);
    await new Promise(requestAnimationFrame);
  },
  182() {
    page(() => {
      const [value, set] = hooks.useState('One');
      const run = async () => {
        const first = document.querySelector('#try-stage .mg-segmented button');
        first.focus();
        first.dispatchEvent(new KeyboardEvent('keydown', { key:'ArrowRight', bubbles:true, cancelable:true }));
        await null;
        await null;
        document.querySelector('#note').focus();
      };
      return H('div', {}, H(kit.Segmented, { label:'Choice', options:['One','Two','Three'], value, onChange:set }),
        H('p', {}, button('Run', run)), H('input', { class:'mg-input', id:'note', placeholder:'Note' }));
    }, 380);
  },
  192() {
    page(() => {
      const [message] = hooks.useState({ id:'arch', name:'Ana Lima', author:'ana', at:NOON, text:'The arch is ready.' });
      const [reactions, set] = hooks.useState([]);
      const react = emoji => set([{ emoji, count:1, mine:true, who:['You'] }]);
      return H(kit.MessageList, { label:'Messages', look:'channel', now:NOON+60000,
        source:{ messages:()=>[message], stands:()=> 'here', act:()=>true },
        actions:document.documentElement.dataset.side === 'next' ? [{ id:'react', label:'Add a reaction', icon:'smile',
          opens:close=>H(kit.EmojiPicker, { label:'Add a reaction', onClose:close, onChoose:emoji=>{ close(); react(emoji); } }) }] : [],
        parts:()=>H(kit.Reactions, { label:'Reactions', me:'You', adding:'beside', reactions, onToggle:react }) });
    }, 510);
  },
  229() {
    page(()=>H(kit.FigureTable, { label:'Stations',
      columns:[{key:'name',name:'Assembly station'}, {key:'count',name:'Cars built today',numeric:true}, {key:'hours',name:'Hours per car',numeric:true}],
      rows:[{name:'Front wheel assembly and alignment',count:1220,hours:1.25},{name:'Paint inspection',count:1040,hours:0.75}] }), 340);
  },
  231() {
    const duration = document.documentElement.dataset.side === 'next';
    page(() => table([
      { id:'title', name:'Step', width:200 },
      { id:'elapsed', name:'Elapsed', kind:duration ? 'duration' : 'number', width:180 },
    ], [
      { title:'Prepare', elapsed:48 }, { title:'Build', elapsed:173000 },
      { title:'Check', elapsed:2400 }, { title:'Publish', elapsed:0 },
    ]), 460);
  },
  239() {
    page(() => {
      const [open, show] = hooks.useState(false);
      const [source, setSource] = hooks.useState(false);
      const [details, setDetails] = hooks.useState(true);
      const note = '# Assembly notes\n\nCheck the door seal before painting.';
      const drawn = () => source ? H('pre', { class:'mg-viewer-text' }, note)
        : H('article', { style:'padding:24px' }, H('h2', {}, 'Assembly notes'),
          details && H('p', {}, 'Check the door seal before painting.'));
      return H('div', {}, button('Open note', () => show(true)),
        H(kit.Viewer, { open, at:0, items:[{ name:'assembly.md', type:'text/markdown',
          url:'data:text/markdown,' + encodeURIComponent(note), drawn }],
          onClose:() => { show(false); setSource(false); setDetails(true); },
          acts:() => [
            { label:source ? 'Preview' : 'Source', run:() => setSource(!source) },
            { label:details ? 'Hide details' : 'Show details', run:() => { setDetails(!details); setSource(false); } },
          ] }));
    }, 420);
  },
  240() {
    page(()=>{
      const [open, show] = hooks.useState(false);
      const [result, say] = hooks.useState('');
      const run = async event => {
        event.currentTarget.focus();
        show(true);
        await null;
        const target = document.activeElement;
        say(target.closest('.mg-viewer') ? 'Escape went to the viewer.' : 'Escape went to the panel.');
        target.dispatchEvent(new KeyboardEvent('keydown', { key:'Escape', bubbles:true, cancelable:true }));
      };
      return H('div', {}, button('Open and Esc', run), H('p', { role:'status' }, result),
        H(kit.Viewer, { open, items:[{ name:'Note', type:'text/plain', url:'data:text/plain,Assembly%20notes' }], at:0, onClose:()=>show(false) }));
    }, 420);
  },
  async 250() {
    const files = await (await fetch('./files.json')).json();
    page(()=>H('div', {style:'overflow:auto'}, H('h2', {}, 'Update tools'), H('p', {}, files.names.join(', ') || 'No checker or update note in this revision.'),
      files.names.length ? H('details', {}, H('summary', {}, 'Sample update note'), H('pre', { style:'white-space:pre-wrap;overflow-wrap:anywhere' }, JSON.stringify(files.note, null, 2))) : null), 540);
  },
  251() { return alone('lanes', 880); },
  // --- The second and the third round (written by moonglass-assistant). `page` draws a component on a plain ground, `width` wide.
  202() {
    page(({ hooks }) => {
      const [messages] = hooks.useState(() => ['The new arch goes in on Friday.', 'I can take the lamp bracket.', '| Part | State |\n| --- | --- |\n| Sill | ready |\n| Bracket | in review |', 'Let us keep it plain for now.'].map((text, n) => ({ id: `m${n}`, author: n % 2 ? 'ben' : 'ana', name: n % 2 ? 'Ben Okafor' : 'Ana Lima', at: NOON + n * 1e5, text })));
      return H(kit.MessageList, { label: 'Messages', look: 'channel', now: NOON + 1e7, time: () => '11:27', source: { messages: () => messages, act: () => true, stands: () => 'here' }, parts: () => H(kit.Reactions, { label: 'Reactions', me: 'You', adding: 'beside', reactions: [], onToggle: () => {} }) });
    }, 520);
  },
  203() { page(() => H(kit.Composer, { layout: 'bar', tools: true, emoji: true, placeholder: 'Reply', onWide: () => {}, onSend: () => {} }), 400); },
  204() {
    page(({ hooks }) => {
      const [open, setOpen] = hooks.useState(['docs', 'media']);
      const [source] = hooks.useState(() => ({ stands: () => 'here', nodes: () => [['docs', 'Documents', ['Body line spec', 'Shift rota']], ['media', 'Media', ['Weld seams', 'Booth two']]].map(([id, name, all]) => ({ id, name, line: 'section', children: all.map((one) => ({ id: one, name: one })) })) }));
      return H(kit.Outline, { label: 'Docs', source, sections: 'group', show: { tools: false, pinned: false, recents: false }, expanded: open, onExpanded: setOpen });
    }, 320);
  },
  208() { menu(['Rename', 'Copy its link', 'Duplicate']); document.head.append(Object.assign(document.createElement('style'), { textContent: '#try-stage .try-more{display:flex;align-items:center;gap:10px;font-size:14px}#try-stage .try-more button{opacity:1!important;color:var(--mg-text)!important;border:1px solid var(--mg-line)!important;width:34px;height:30px}' })); page(() => H('div', { class: 'try-more' }, 'Press here:', H(kit.IconButton, { label: 'More', icon: 'more', menu: 'try.menu' })), 360); },
  209() {
    page(({ hooks }) => {
      const [more, add] = hooks.useState([]);
      const [views, setViews] = hooks.useState([{ id: 'all', name: 'All', shared: false }]);
      const source = hooks.useMemo(() => ({ fields: [{ id: 'title', name: 'Title', width: 230 }, { id: 'stage', name: 'Stage', kind: 'choice', options: ['new', 'paid'], width: 100 }, ...more], count: () => 3, read: (from, to) => [{ title: 'Order 1001, a present wrapped for a customer who wrote a long reason', stage: 'new' }, { title: 'Order 1002', stage: 'paid' }, { title: 'Order 1003', stage: 'paid' }].slice(from, to), stands: () => 'here' }), [more]);
      const insert = () => { const id = `made${more.length + 1}`; add([...more, { id, name: `Column ${more.length + 1}`, width: 100 }]); return id; };
      return H(kit.TableViews, { app, source, label: 'Orders', rowKey: (row) => row.title, bar: 'icons', views, onViews: setViews, table: { look: 'grid' }, columnMenu: { look: 'column', insert } });
    }, 580);
  },
  210() {
    page(({ hooks }) => {
      const [said, say] = hooks.useState([{ seq: 1, parent: null, who: 'Ana Lima', at: NOON, body: 'Looks good to me.' }]);
      return H(kit.Replies, { look: 'card', emoji: true, replies: said, time: () => 'today', postSaid: { placeholder: 'Say something on this card.', send: 'Say' }, onReply: (body, parent) => void say([...said, { seq: said.length + 1, parent, who: 'You', at: NOON, body }]) });
    }, 420);
  },
  211() {
    page(({ hooks }) => {
      const [source] = hooks.useState(() => {
        const heard = new Set();
        let lines = [['Line', 'The paint shop is behind by two cars: station 4 waits on base coat, and the line slows at Body until it comes.', 'Yesterday, 11:25 PM'], ['Ana', 'Can the coupe take the wider rim, or does the arch need another 4 mm before Friday?', 'Tuesday, 4:10 PM']].map(([title, words, when], n) => ({ id: `l${n}`, title, said: words, when, read: true }));
        return { stands: () => 'here', lines: () => lines, listen: (one) => (heard.add(one), () => void heard.delete(one)), change: (ids, what) => { lines = what === 'away' || what === 'done' ? lines.filter((one) => !ids.includes(one.id)) : lines.map((one) => (ids.includes(one.id) ? { ...one, saved: what === 'save' ? true : what === 'unsave' ? false : one.saved } : one)); heard.forEach((one) => one()); return true; } };
      });
      return H('div', { style: { width: '280px' } }, H(kit.InboxLines, { look: 'side', source, label: 'Inbox', title: 'Inbox', dwell: 0 }));
    }, 580);
  },
  212() { page(({ hooks }) => { const [at, setAt] = hooks.useState('All'); return H('div', { style: { width: '320px' } }, H(kit.ViewTabs, { label: 'Orders', tabs: ['All', 'Late', 'Waiting on paint', 'By station', 'This week', 'Sent back', 'Night shift'].map((name) => ({ id: name, name })), at, onPick: setAt })); }, 380); },
  213() { page(() => table([{ id: 'title', name: 'Title', width: 300 }], ['Order 1001', 'Order 1002', 'Order 1003', 'Order 1004'].map((title) => ({ title })), { called: ['order', 'orders'], table: { look: 'grid', picks: true } }), 480); },
  214() {
    page(({ hooks }) => {
      const [now, turn] = hooks.useState(null);
      const [messages] = hooks.useState(() => ['The new arch goes in on Friday.', 'I can take the lamp bracket.', 'Good, then it is done by noon.'].map((text, n) => ({ id: `m${n}`, author: n % 2 ? 'ben' : 'ana', name: n % 2 ? 'Ben Okafor' : 'Ana Lima', at: NOON + n * 1e5, text })));
      const open = () => (turn('reading'), setTimeout(() => turn('here'), 4000));
      return [H('div', { key: 'head' }, button('Open the channel', open)), now && H('div', { key: 'list', style: { flex: 1, minHeight: 0, marginTop: '16px' } }, H(kit.MessageList, { label: 'Messages', now: NOON + 1e7, source: { messages: () => (now === 'here' ? messages : []), stands: () => now } }))];
    }, 480);
  },
  216() {
    page(({ hooks }) => {
      const [messages] = hooks.useState(() => Array.from({ length: 16 }, (_, n) => ({ id: `m${n}`, author: n % 2 ? 'ben' : 'ana', name: n % 2 ? 'Ben Okafor' : 'Ana Lima', at: NOON + n * 1e6, text: n === 15 ? 'THE NEWEST MESSAGE' : `Message ${n + 1}` })));
      const grow = (event) => { const box = event.currentTarget; box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; };
      return [H('div', { key: 'list', style: { flex: '1 1 0', minHeight: 0 } }, H(kit.MessageList, { label: 'Messages', now: NOON + 1e8, source: { messages: () => messages, stands: () => 'here' } })), H('textarea', { key: 'box', rows: 1, class: 'mg-input', placeholder: 'Write here', style: { flex: 'none', marginTop: '10px', resize: 'none', overflow: 'hidden' }, onInput: grow })];
    }, 480);
  },
  220() { page(({ hooks }) => { const [words, set] = hooks.useState(''); return H(kit.TextBox, { value: words, onInput: set, rows: 4, placeholder: 'Write here', 'aria-label': 'Details' }); }, 460); },

  217() {
    page(({ hooks }) => {
      const drawn = (from, to) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="240" height="180" fill="url(#g)"/><circle cx="170" cy="60" r="26" fill="#fff" fill-opacity=".5"/></svg>`)}`;
      const [said, say] = hooks.useState('');
      const [source] = hooks.useState(() => ({ stands: () => 'here', nodes: () => [{ id: 'media', name: 'Media', line: 'section', children: [['seam', '#3f66a5', '#c79a5f'], ['booth', '#1f9378', '#3d3f8f'], ['rim', '#7a4a8c', '#d7a24a'], ['arch', '#2d3b4f', '#8fb5a0'], ['jig', '#8a3b3b', '#e2c27a']].map(([id, from, to]) => ({ id, name: `${id}.png`, picture: drawn(from, to) })) }] }));
      return [H('div', { key: 'list' }, H(kit.Outline, { label: 'Docs', source, sections: 'group', indent: 'none', cursorMark: 'focus', show: { tools: false, pinned: false, recents: false }, expanded: ['media'], onExpanded: () => {}, onOpen: (node) => say(`Opened ${node.name}`) })), H('p', { key: 'said', style: { color: 'var(--mg-dim)' } }, said)];
    }, 420);
  },
  218() { page(() => table([{ id: 'title', name: 'Title', width: 240 }, { id: 'stage', name: 'Stage', width: 140 }], ORDERS, { views: [{ id: 'all', name: 'All', shared: false, colours: [{ rule: { field: 'stage', op: 'is', value: 'paid' }, colour: 'green', on: 'cell' }] }] }), 520); },
  219() { page(() => table([{ id: 'title', name: 'Title', width: 160 }, { id: 'stage', name: 'Stage', width: 110 }], ORDERS, { views: [{ id: 'all', name: 'All', shared: false }, { id: 'late', name: 'Late', shared: false }] }), 560); },
  221() {
    page(({ hooks }) => {
      const [on, set] = hooks.useState({ late: true, out: false, sound: false });
      return H(kit.SettingsLines, { label: 'Lines', groups: [{ id: 'g', lines: [['late', 'Tell me when a car is late'], ['out', 'Read it out'], ['sound', 'Play a sound']].map(([id, label]) => ({ id, label, on: on[id], press: () => set((was) => ({ ...was, [id]: !was[id] })) })) }] });
    }, 380, true);
  },
  223() { page(() => table([['title', 'Title'], ['stage', 'Stage', 'choice'], ['due', 'Due', 'date'], ['total', 'Total', 'number'], ['made', 'Created', 'time'], ['by', 'Created by'], ['edited', 'Last edited', 'time'], ['editor', 'Last edited by']].map(([id, name, kind]) => ({ id, name, width: 110, ...(kind ? { kind } : {}), ...(kind === 'choice' ? { options: ['new', 'paid'] } : {}) })), ORDERS.map((one, n) => ({ ...one, due: `2026-12-${20 - n}`, total: 40 + n * 7, by: 'ana', editor: 'ben' }))), 580); },
  224() { page(() => table([{ id: 'title', name: 'Title', width: 240 }], ORDERS, { bodies: { form: { name: 'Form', says: 'Questions others answer to add a row.', draw: () => H('p', { style: { padding: '16px' } }, 'A form') } } }), 520); },
  232() {
    page(({ hooks }) => {
      const [said, say] = hooks.useState('');
      const lines = [{ id: 'export', label: 'Export as CSV', icon: 'copy', disabled: 'There is no run yet.', press: () => say('Exported') }, { id: 'line', label: 'Remove the line', icon: 'minus', tone: 'error', disabled: 'A car is on it: wait until it is through.', press: () => say('Removed the line') }, { id: 'shop', label: 'Remove the workshop', icon: 'minus', tone: 'error', press: () => say('Removed the workshop (not really)') }];
      return [H('div', { key: 'lines' }, H(kit.SettingsLines, { label: 'Lines', groups: [{ id: 'g', lines }] })), H('p', { key: 'said', style: { color: 'var(--mg-dim)' } }, said)];
    }, 360);
  },
  233() { menu(['Rename', 'Copy its link', { label: 'Remove', danger: true }]); document.head.append(Object.assign(document.createElement('style'), { textContent: '#try-stage .try-more{display:flex;align-items:center;gap:10px;font-size:14px}#try-stage .try-more button{opacity:1!important;color:var(--mg-text)!important;border:1px solid var(--mg-line)!important;width:34px;height:30px}' })); page(() => H('div', { class: 'try-more' }, 'Press here:', H(kit.IconButton, { label: 'More', icon: 'more', menu: 'try.menu' })), 360, true); },
  234() {
    page(({ hooks }) => {
      // A condition of the program's own: today's version is handed it as it would come to it, and says nothing.
      const own = kit.isOwnRule ? { own: 'any-of', says: 'Stage is any of paid, sent' } : { join: 'any', rules: [] };
      const [views, setViews] = hooks.useState([{ id: 'all', name: 'All', shared: false, filter: { join: 'all', rules: [own] } }]);
      const all = [['Order 1001', 'new'], ['Order 1002', 'paid'], ['Order 1003', 'sent'], ['Order 1004', 'returned']].map(([title, stage]) => ({ title, stage }));
      const rows = views[0].filter.rules.length ? all.slice(1, 3) : all;
      const source = hooks.useMemo(() => ({ fields: [{ id: 'title', name: 'Title', width: 220 }, { id: 'stage', name: 'Stage', width: 140 }], count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here' }), [rows.length]);
      return H(kit.TableViews, { app, source, label: 'Orders', rowKey: (row) => row.title, bar: 'icons', views, onViews: setViews, table: { look: 'grid' }, footOf: () => ({ count: `${rows.length} of 4 orders` }) });
    }, 520);
  },
  235() {
    page(({ hooks }) => {
      const [made, make] = hooks.useState({ 127: { before: '127', title: 'A guard on the press', after: 'Ready' }, 128: { before: '128', title: 'A fresh start', after: 'Backlog' }, 118: { before: '118', title: 'Plain words when it stops', after: 'Done', tone: 'good' } });
      const [tags, set] = hooks.useState(['127', '118']);
      const change = (next) => { const fresh = kit.CardTag ? next.filter((one) => !made[one]) : []; if (fresh.length) make({ ...made, ...Object.fromEntries(fresh.map((title, n) => [title, { before: String(132 + Object.keys(made).length - 3 + n), title, after: 'Backlog' }])) }); set(next); };
      return H(kit.Field, { label: 'Children' }, H(kit.TagBox, { label: 'Children', placeholder: 'Add a card, or type a title to make one', tags, onChange: change, all: Object.keys(made), face: (id) => made[id] }));
    }, 560);
  },
  236() {
    page(({ hooks }) => {
      const older = ['export function open(press) {', '  const held = press.hold();', '  held.tryLock();', '  return held;', '}'].join('\n');
      const newer = ['export function open(press) {', '  const held = press.hold();', '  if (!held.tryLock()) {', '    warn(UNSUPPORTED);', '  }', '  return held;', '}'].join('\n');
      const [threads, set] = hooks.useState({ 'newer:3': [{ seq: 1, parent: null, who: 'Ana Moreno', by: 'ana', at: 0, body: 'What happens here on a press with no lock?' }] });
      const [at, setAt] = hooks.useState(null);
      const notes = [...new Set([...Object.keys(threads), ...(at ? [at] : [])])].map((key) => {
        const [side, line] = key.split(':'), said = threads[key] ?? [];
        return { side, line: Number(line), says: said.length ? `${said.length} comment${said.length === 1 ? '' : 's'}` : undefined, under: H(kit.Replies, { look: 'card', label: `Line ${line}`, replies: said, time: () => 'just now', post: key === at, onPostAway: () => setAt(null), postSaid: { placeholder: 'Say something on this line', send: 'Say' }, onReply: (body, parent) => { set({ ...threads, [key]: [...said, { seq: Date.now(), parent, who: 'You', by: 'you', at: 0, body }] }); setAt(null); } }) };
      });
      return H(kit.DiffView, { older, newer, label: 'press.ts', tall: '480px', notes, onLine: ({ side, line }) => setAt(`${side}:${line}`), lineSaid: 'Comment on this line' });
    }, 580);
  },
  237() {
    page(() => table([{ id: 'title', name: 'Title', width: 220 }, { id: 'stage', name: 'Stage', width: 120, kind: 'choice', options: ['new', 'paid'] }], ORDERS), 560);
  },
  241() {
    page(({ hooks }) => {
      const [saved, setSaved] = hooks.useState(false);
      return h('button', { type: 'button', class: 'mg-button', onPointerEnter: () => setTimeout(() => setSaved(true), 2000), 'data-tip': saved ? 'Your words are saved' : 'Your words are being saved', children: saved ? 'Saved' : 'Saving…' });
    }, 300);
  },
  222() {
    page(({ hooks }) => {
      const [folded, fold] = hooks.useState(false);
      const [at, go] = hooks.useState(1);
      const source = ['# Page ' + at, '## The body line', '### Stations', '### Today', '## The paint shop'].join('\n\n');
      const button = (words, onClick) => H('button', { type: 'button', class: 'mg-button', onClick }, words);
      return H('div', {}, H('div', { style: 'display:flex;gap:8px;margin-bottom:20px' }, button('The next page', () => go(at + 1)), button('Contents', () => fold(!folded))), H('h2', {}, `Page ${at}`), H(at % 2 ? 'div' : 'section', {}, H(kit.Contents, { source, folded, onFolded: fold })));
    }, 340);
  },
  225() {
    page(({ hooks }) => {
      const [editing] = hooks.useState(() => new kit.ViewEditing());
      const [views, setViews] = hooks.useState([{ id: 'all', name: 'All', shared: true }]);
      const [source] = hooks.useState(() => { const rows = Array.from({ length: 5 }, (_, at) => ({ title: 'Order ' + (1001 + at), stage: 'new' })); let heard = () => {}; return { fields: [{ id: 'title', name: 'Title', width: 220, editable: true }, { id: 'stage', name: 'Stage', width: 120, editable: true }], count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here', listen: (fn) => ((heard = fn), () => {}), add: (row) => void (rows.push(row), heard()) }; });
      return H('div', { style: 'display:flex;flex-direction:column;flex:1;min-height:0;gap:12px' }, H('button', { type: 'button', class: 'mg-button primary', style: 'align-self:flex-start', onClick: () => editing.addRow && editing.addRow() }, 'New order'), H(kit.TableViews, { app, source, label: 'Orders', rowKey: (row) => row.title, bar: 'icons', views, onViews: setViews, editing, table: { look: 'grid', foot: {} } }));
    }, 420);
  },
  242() {
    page(({ hooks }) => {
      const [there, setThere] = hooks.useState(true);
      const ask = async () => (await kit.askSure({ title: 'Delete this recipe?', says: 'It cannot be brought back.', does: 'Delete for good', cancel: 'Keep it', danger: true, forever: true })) && setThere(false);
      return H('div', {}, H('p', {}, there ? 'A paint recipe in three coats.' : 'The recipe is gone.'), there ? H('button', { type: 'button', class: 'mg-button', onClick: ask }, 'Delete the recipe') : H('button', { type: 'button', class: 'mg-button', onClick: () => setThere(true) }, 'Bring it back, to try again'));
    }, 420);
  },
  226() {
    page(({ hooks }) => {
      const [open, setOpen] = hooks.useState(null);
      const [views, setViews] = hooks.useState([{ id: 'all', name: 'All', shared: true }]);
      const [rows, setRows] = hooks.useState(() => [['Order 1001', '2026-12-12'], ['Order 1002', '2026-12-19'], ['Order 1003', '2026-12-28']].map(([title, due]) => ({ title, stage: 'new', due, total: 40 })));
      const source = hooks.useMemo(() => ({ fields: [{ id: 'title', name: 'Title', width: 180 }, { id: 'stage', name: 'Stage', width: 110 }, { id: 'due', name: 'Due', width: 120 }, { id: 'total', name: 'Total', width: 110 }], count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here' }), [rows]);
      const row = rows.find((one) => one.title === open);
      const write = (id, value) => (setRows(rows.map((one) => (one === row ? { ...one, [id]: value } : one))), null);
      return H('div', { style: 'display:grid;grid-template-columns:minmax(0,1fr) 230px;flex:1;min-height:0' }, H('div', { style: 'display:flex;flex-direction:column;min-width:0;min-height:0' }, H(kit.TableViews, { app, source, label: 'Orders', rowKey: (one) => one.title, bar: 'icons', views, onViews: setViews, onOpen: (one) => setOpen(one.title), table: { look: 'grid', openButton: 'Open', openRow: open, onAddField: () => {} } })), H('div', { style: 'border-left:1px solid var(--mg-line);padding:12px' }, row ? H(kit.Inspector, { look: 'details', parts: [{ title: 'Fields', fields: [{ id: 'title', label: 'Title', value: row.title }, { id: 'due', label: 'Due', value: row.due, kind: 'date' }] }], onChange: write }) : 'Open a row to see it here.'));
    }, 680);
  },
  243() {
    page(({ hooks }) => {
      const [source] = hooks.useState(() => ({ fields: [{ id: 'title', name: 'Title', width: 210 }, { id: "built", name: "Built", kind: "number" }], count: () => 40, read: (from, to) => Array.from({ length: to - from }, (_, at) => ({ built: 1, title: from + at === 39 ? 'THE NEWEST CAR' : 'Car ' + (from + at + 1) })), stands: () => 'here' }));
      const grow = (event) => { const one = event.currentTarget; one.style.height = 'auto'; one.style.height = one.scrollHeight + 'px'; };
      return H('div', { style: 'display:flex;flex-direction:column;flex:1;min-height:0;gap:8px' }, H('div', { style: 'position:relative;flex:1;min-height:0' }, H(kit.TableView, { source, label: 'Cars built', rowKey: (row) => row.title, look: "grid", follow: true, foot: { count: "cars today" }, totals: field => field.id === "built" ? { name: "Sum", said: "40" } : null })), H('textarea', { rows: 1, class: 'mg-input', placeholder: 'Write a few lines here', style: 'flex:none;resize:none;overflow:hidden;width:100%;box-sizing:border-box', onInput: grow }));
    }, 380);
  },
  238() {
    page(({ hooks }) => {
      const [views, setViews] = hooks.useState([{ id: 'all', name: 'All', shared: true }, { id: 'mine', name: 'Waiting on me', shared: false }, { id: 'late', name: 'Late', shared: true }]);
      const [said, say] = hooks.useState('');
      const [source] = hooks.useState(() => ({ fields: [{ id: 'title', name: 'Title', width: 220 }, { id: 'stage', name: 'Stage', width: 120 }], count: () => 2, read: (from, to) => [{ title: 'Order 1001', stage: 'new' }, { title: 'Order 1002', stage: 'paid' }].slice(from, to), stands: () => 'here' }));
      return H('div', { style: 'display:flex;flex-direction:column;flex:1;min-height:0' }, H(kit.TableViews, { app, source, label: 'Orders', rowKey: (row) => row.title, bar: 'icons', views, onViews: setViews, table: { look: 'grid' }, viewMenu: { copyLink: (view) => say('The link to “' + view.name + '” is copied.'), settings: (view) => say('The settings of “' + view.name + '” open here.') } }), H('p', {}, said));
    }, 560);
  },
  244() {
    page(({ hooks }) => {
      const [now, set] = hooks.useState({ name: 'Line keeper', text: 'Keep the line running.\nSay at once what waits on paint.\nAsk before you stop a station.' });
      return H(kit.Inspector, { look: 'details', onChange: (id, value) => (set({ ...now, [id]: value }), null), parts: [{ title: 'Fields', fields: [{ id: 'name', label: 'Name', value: now.name }, { id: 'text', label: 'Instructions', value: now.text, kind: 'lines' }] }] });
    }, 420);
  },
  254() {
    const field = (label, value) => ({ id:label, label, value });
    page(() => H(kit.Inspector, { look:'details', onChange:() => null, parts:[
      { fields:[field('Title','worker')] },
      { title:'Who they are', headed:true, fields:[field('Role','worker'), field('Count','1'), field('Rank','Empty')] },
      { title:'What they are told', headed:true, fields:[field('Prompt','Empty')] },
    ] }), 361);
  },
  245() {
    page(() => {
      return H(kit.Inspector, { look: 'details', onChange: () => null, parts: [{ title: 'Who it is', headed: true, fields: [{ id: 'name', label: 'Name', value: 'Line keeper' }, { id: 'by', label: 'Made by', value: 'Ana' }] }, { title: 'What it may do', headed: true, fields: [{ id: 'reads', label: 'Reads', value: 'press, shop' }, { id: 'runs', label: 'Runs', value: 'nothing' }] }] });
    }, 420);
  },
  247() {
    page(({ hooks }) => {
      const [rows, set] = hooks.useState([['Line keeper', true], ['Night watch', false], ['Painter', false]].map(([name, listens]) => ({ name, listens })));
      const source = hooks.useMemo(() => ({ fields: [{ id: 'name', name: 'Agent', width: 220 }, { id: 'listens', name: 'Listens', width: 140, kind: 'checkbox', tickAs: 'switch', editable: true }], count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here', change: (at, field, value) => void set(rows.map((one, n) => (n === at ? { ...one, [field]: value } : one))) }), [rows]);
      return H('div', { style: 'position:relative;flex:1;min-height:0' }, H(kit.TableView, { source, label: 'Agents', look: 'grid', rowKey: (row) => row.name }));
    }, 420);
  },
  249() {
    page(() => {
      return H('div', { style: 'display:grid;gap:16px;justify-items:start' }, kit.CardTag ? H(kit.CardTag, { face: { before: '127', title: 'A guard on the press', after: "Ready" }, onOpen: () => {} }) : button("127", () => {}), H('div', { style: 'width:100%' }, H(kit.PanelLine, { look: 'member-box', title: 'Ana Moreno', said: 'leads the paint shop', what: 'person', onOpen: () => {} })), H('button', { type: 'button', class: 'mg-button quiet' }, 'Save'));
    }, 400);
  },
  246() {
    page(() => {
      const onPick = () => {};
      return H('div', { style: 'width:374px' }, kit.PickLines ? H(kit.PickLines, { label: 'How to add an agent', onPick, lines: [{ id: 'here', title: 'An agent run here', says: 'It runs on this computer, on a model you choose.', icon: H(kit.Glyph, { name: 'robot' }) }, { id: 'outside', title: 'An agent from outside', says: 'Somebody else runs it, and it joins with an invitation.', icon: H(kit.Glyph, { name: 'globe' }) }] }) : H('div', { style: 'display:grid;gap:8px' }, ['An agent run here', 'An agent from outside'].map((one) => H('button', { key: one, type: 'button', class: 'mg-button', onClick: onPick }, one))));
    }, 430);
  },
  255() {
    menu(['Write to it', 'Stop it']);
    const rows = [
      { agent:'shop-architect-1', on:'Built-in assistant', now:'idle · 31m ago', may:'the usual' },
      { agent:'shop-worker-1', on:'Built-in assistant', now:'working on a card with a long name', may:'the usual' },
    ];
    const fields = [
      { id:'agent', name:'Agent', width:247, compact:160 },
      { id:'on', name:'Runs on', width:200, compact:129 },
      { id:'now', name:'Now', width:271, compact:175 },
      { id:'may', name:'Permissions', width:180 },
    ];
    const source = { fields, count:() => rows.length, read:(from,to) => rows.slice(from,to), stands:() => 'here' };
    const box = stage();
    box.style.alignItems = 'flex-start';
    preact.render(H('div', { style:'width:704px;max-width:100%;min-width:0' },
      H(kit.Panel, { title:'Agents' }, H('div', { style:'position:relative;height:160px' },
        H(kit.TableView, { app, source, label:'Agents', look:'list', rowKey:row => row.agent, rowMenu:'try.menu' })))), box);
  },
  248() {
    menu(['Write to it', 'Stop it']);
    page(() => {
      const rows = [['Line keeper', 'This computer', 'working · 2m', 'the usual'], ['Night watch', 'This computer', 'idle · 31m ago', 'the usual'], ['Painter', 'Ana’s computer', 'idle · 1h ago', 'asks first']].map(([name, on, now, may]) => ({ name, on, now, may }));
      const source = { fields: [['name', 'Agent', 247, 160], ['on', 'Runs on', 200, 129], ['now', 'Now', 271, 175], ['may', 'Permissions', 180]].map(([id, name, width, compact]) => ({ id, name, width, compact })), count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here' };
      return H('div', { style: 'position:relative;flex:1;min-height:0' }, H(kit.TableView, { source, label: 'Agents', look: 'list', rowKey: (row) => row.name, rowMenu: 'try.menu' }));
    }, 620);
  },
  228() {
    page(() => {
      const two = kit.PickLines;
      const name = (words) => two ? [words, ' ', H('span', { key: 'a', class: 'mg-field-aside' }, '(needed)')] : words + ' (needed)';
      return H('div', { style: 'display:grid;gap:14px;width:300px' }, H(kit.Field, { label: name('Name') }, H('input', { class: 'mg-input' })), H(kit.Field, { label: name('Model'), hint: 'Any model the factory knows.' }, H('input', { class: 'mg-input' })));
    }, 360);
  },
  230() {
    page(({ hooks }) => {
      const [board, setBoard] = hooks.useState(['Backlog', 'Doing', 'Done']);
      const [draft, setDraft] = hooks.useState(board);
      const typed = hooks.useRef(null);
      const apply = async () => setBoard(typed.current ? (await typed.current.add()).tags : draft);
      return H('div', { style: 'display:grid;gap:14px;justify-items:start' }, H('div', { style: 'width:100%' }, H(kit.PillBox, { label: 'Columns', chosen: draft, makes: true, ordered: true, onTyped: (one) => { typed.current = one; }, onChange: (next) => void setDraft(next) })), H('button', { type: 'button', class: 'mg-button primary', id: 'scene-apply', onClick: apply }, 'Apply'), H('div', { id: 'scene-board' }, 'On the board: ' + board.join(', ')));
    }, 420);
  },
  191() {
    page(({ hooks }) => {
      const [pinned, setPinned] = hooks.useState(true);
      const [messages] = hooks.useState(() => [['ana', 'Ana Lima', 'Paint booth 2 is shut until Thursday.'], ['ben', 'Ben Okafor', 'Then the red cars go to booth 1.'], ['ana', 'Ana Lima', 'Yes, all of them.']].map(([author, name, text], n) => ({ id: 'p' + n, author, name, text, at: Date.UTC(2026, 11, 14, 9, n * 20) })));
      const line = () => H('span', { style: 'display:inline-flex;align-items:center;gap:4px' }, H(kit.Glyph, { name: 'pin' }), 'Pinned by Ben Okafor');
      const under = () => H('span', { class: 'mg-message-quiet' }, 'Pinned by Ben Okafor');
      const told = hooks.useRef(false);
      const over = (message) => { told.current = true; return pinned && message.id === 'p0' ? line() : null; };
      return H('div', { style: 'display:grid;grid-template-rows:auto minmax(0,1fr);gap:10px;height:100%' }, H('button', { type: 'button', class: 'mg-button', style: 'justify-self:start', onClick: () => setPinned((now) => !now) }, pinned ? 'Unpin it' : 'Pin it'), H('div', { style: 'position:relative;min-height:0' }, H(kit.MessageList, { label: 'Messages', now: Date.UTC(2026, 11, 14, 12), source: { messages: () => messages, stands: () => 'here' }, over, parts: (message) => (!told.current && pinned && message.id === 'p0' ? under() : null) })));
    }, 460);
  },
  215() {
    page(() => H(kit.Prose, { source: 'Cars a day, so far:\n\n| Hall | Cars | Doors |\n|---|---:|---:|\n| North | 62 | 248 |\n| South | 58 | 232 |\n| Paint shop | 41 | 164 |\n\nThe paint shop waits for its second booth.', id: 'scene-table', compact: true, charts: true }), 420);
  },
  // --- The end of the second and the third round.
  205() {
    const b = stage(); let open = null;
    const C = { 'shop-1': ['Write a README for the shop', 'Whoever comes to the shop finds out what it sells.'], 'shop-2': ['Checkout fails on an empty cart', 'Paying with nothing in the cart shows an error. It should say that the cart is empty.'], 'shop-3': ['Price filter on the catalogue', 'From and to, in whole amounts.'], 'shop-4': ['Order emails as plain text', 'Some readers show no pictures.'] };
    const where = { backlog: ['shop-1', 'shop-2'], doing: ['shop-3'], review: ['shop-4'] };
    const source = { columns: () => [{ id: 'backlog', name: 'Backlog' }, { id: 'doing', name: 'Doing' }, { id: 'review', name: 'Review' }], cards: (c) => where[c].map((one) => ({ id: one, name: C[one][0], title: C[one][0] })), move: () => 'This board is only for trying: nothing is moved.' };
    const draw = () => preact.render(h('div', { style: 'display:flex;width:100%;height:100%', children: [h('div', { style: 'flex:1;min-width:0;padding:16px', children: h(kit.Board, { source, label: 'Shop', onOpen: (c) => ((open = c.id ?? c), draw()), face: (c) => h('div', { style: 'padding:10px 12px;font-size:13px', children: [h('div', { style: 'color:var(--mg-faint);font-size:12px;margin-bottom:4px', children: c.id }), C[c.id][0]] }) }) }),
      open && h('div', { style: 'width:38%;max-width:360px;border-left:1px solid var(--mg-line);background:var(--mg-panel-solid);padding:18px', children: [h('div', { style: 'display:flex;justify-content:space-between;color:var(--mg-faint);margin-bottom:10px', children: [open, button('Close', () => ((open = null), draw()))] }), h('div', { style: 'font-weight:700;font-size:18px;margin-bottom:14px', children: C[open][0] }), h('div', { style: 'color:var(--mg-dim);line-height:1.5', children: C[open][1] })] })] }), b); draw();
  },
  206() {
    const b = stage(); const s = { outer: false, inner: false };
    const draw = () => preact.render(h('div', { style: 'padding:24px', children: [button('Open the first window', () => ((s.outer = true), draw())), h(kit.Dialog, { open: s.outer, label: 'The first window', look: 'plain', onClose: () => ((s.outer = false), (s.inner = false), draw()), children: [h('p', { children: 'A small window.' }), button('Open another from here', () => ((s.inner = true), draw())), h(kit.Dialog, { open: s.inner, label: 'The second window', size: 'large', onClose: () => ((s.inner = false), draw()), children: Array.from({ length: 14 }, (_, i) => h('p', { children: `${i + 1}. A line of the second window` })) })] })] }), b); draw();
  },
  207() {
    const b = stage(); let ids = ['a', 'b', 'c', 'd'], n = 0; const names = { ...parts }, heard = new Set(); let said = '';
    const source = { fields: [{ id: 'name', name: 'Part' }], count: () => ids.length, read: (f, t) => ids.slice(f, t).map((one) => ({ id: one, name: names[one] })), listen: (one) => (heard.add(one), () => heard.delete(one)) };
    const tell = () => heard.forEach((one) => one());
    app.rowActions.add({ id: 'try.remove', name: 'Remove', tables: ['Parts to try'], run: (rows) => { said = `Removed: ${rows.map((r) => r.name).join(', ')}`; ids = ids.filter((one) => !rows.some((r) => r.id === one)); tell(); draw(); } });
    const draw = () => preact.render(h('div', { style: 'display:flex;flex-direction:column;width:100%;height:100%', children: [h('div', { style: 'display:flex;gap:12px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--mg-line)', children: [button('Somebody else adds a part at the top', () => { const one = `n${++n}`; names[one] = `New part ${n}`; ids = [one, ...ids]; tell(); draw(); }), h('span', { style: 'color:var(--mg-dim)', children: said })] }), h('div', { style: 'flex:1;min-height:0', children: h(kit.TableViews, { app, source, label: 'Parts to try', rowKey: (row) => row.id, called: ['part', 'parts'], views: [{ id: 'all', name: 'All', shared: true, layout: 'table' }] }) })] }), b); draw();
  },
  // The line is drawn round a panel of the dock, so this one keeps the dock as it opens: a drawing in the middle, a list at its left.
  201() { for (const one of ['viewport3d', 'effects', 'floor', 'orders', 'motion', 'parts', 'log', 'throughput', 'line', 'effect-chain', 'inspector', 'notes', 'files', 'extensions']) app.closeTab?.(one); },
  200() { return alone('workspace', 300); },
  async 199() {
    // The panel of tools stands wide enough that its whole row is seen, from the fold to Pinned.
    const wide = document.createElement('style'); wide.textContent = '#try-stage .demo-tools{grid-template-columns:1fr 460px !important}#try-stage .demo-tools-panel{width:460px;max-width:none;flex:none}'; document.head.append(wide);
    await alone('tools', 900);
  },
  198() { return alone('discussion', 760); },
};
await new Promise(requestAnimationFrame);
await SCENES[id]();
await new Promise(requestAnimationFrame);
document.activeElement?.blur();
document.body.dataset.ready = id;
