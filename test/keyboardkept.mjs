// moonglass-182. Run after ./serve. Mount the templates ourselves so even their first frame can be interrupted.
import { build } from 'esbuild';
import { launch, viewOpened } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import * as kit from './src/preact/index.ts';
    import { panel } from './src/core/immediate.ts';
    import { templates, mountTemplate } from './src/templates/index.ts';
    kit.shareParts(kit);
    window.panel = panel;
    window.mount = id => mountTemplate(templates.get(id), document.querySelector('#root'), {keep:false});
  ` },
  bundle: true, write: false, loader: { '.css': 'empty' },
});
const walk = (name, from, key = 'ArrowDown', more = {}) =>
  ({ name, from, key, target: from, index: 1, twice: 2, ...more });
const colour = '.mg-option-colour';
const picked = '.mg-options-colour[aria-checked=true]';
const square = '.mg-colour-square';
const cases = [
  walk('dialog', '.mg-dialog-section'),
  walk('settings', '.mg-settings-page .mg-dialog-section'),
  walk('immediate', '.mg-segments button'),
  walk('inbox', '.mg-inbox-line'),
  walk('order', '.mg-option-grip', 'ArrowDown', { altKey: true }),
  walk('tabs', '.mg-tabs [role=tab]', 'ArrowRight'),
  walk('segments', '.mg-segmented button'),
  walk('tones', '.mg-tone-choice [data-tone]', 'ArrowRight'),
  walk('tree', '.mg-tree [data-line]'),
  { name: 'date', from: '.mg-field-button', target: '.mg-calendar-day[data-at]' },
  { name: 'colour', from: '.mg-colour-swatch', target: square },
  { name: 'swatch', from: '.mg-swatch', target: square },
  { name: 'viewer', from: '#show', target: '.mg-viewer' },
  { name: 'background', from: '.mg-background-mark', target: '.mg-background input:checked', over: true },
  { name: 'icon', from: '.mg-page-iconadd', target: '.mg-iconpick-find', over: true },
  { name: 'bar', from: '.mg-composer-lines', target: '.mg-composer-bar-line', over: true },
  { name: 'menu', template: 'spreadsheet', from: '.tpl-menu-name', target: '.tpl-menu-item' },
  { name: 'emoji', setup: ['.mg-reaction-add', '.mg-emoji-add'], from: '#back', target: '.mg-emoji-find', over: true },
  { name: 'rename', setup: ['.mg-option-rename'], from: '.mg-option-word', key: 'Enter', target: '.mg-option-rename' },
  { name: 'back', setup: [colour], from: '.mg-options-back', target: colour },
  { name: 'palette', from: colour, target: picked },
  { name: 'close', setup: ['.mg-swatch'], from: square, key: 'Escape', target: '.mg-swatch' },
  { name: 'insertEmoji', setup: ['.mg-composer-emoji'], from: '.mg-emoji-grid [role=option]', target: 'textarea' },
  { name: 'format', from: '[data-tool=bold]', target: 'textarea' },
  { name: 'insert', setup: ['.mg-composer-plus button'], from: '.mg-composer-menu [role=menuitem]', target: 'textarea' },
  { name: 'view', from: '#show', target: '.mg-viewtab-field', select: true },
  { name: 'sketch', from: '.mg-sketchcanvas-stage', pointer: 'dblclick', target: '.mg-sketchcanvas-words', select: true },
  { name: 'image', template: 'image-editor', from: '.ic-canvas', pointer: 'pointerdown', target: '.ic-text' },
  { name: 'formula', template: 'spreadsheet', from: '[data-sheet-grid]', pointer: 'pointerdown', target: '.sg-editor' },
  { name: 'new', template: 'content-editor', from: '#show', target: '[data-content-fields] :is(input,select)' },
  { name: 'items', start: 'content-editor', from: '#show', target: '[data-content-items]' },
  { name: 'sheet', start: 'spreadsheet', from: '#show', target: '[data-sheet-grid]' },
];

function draw({ name, template, start, over }) {
  const { preact, kit, hooks } = window.moonglassParts;
  const h = preact.h;
  const root = document.querySelector('#root');
  window.handle?.dispose();
  window.handle = null;
  preact.render(null, root);
  const box = document.querySelector('#elsewhere');
  box.value = '';
  const show = document.querySelector('#show');
  if (start) {
    show.onclick = () => { window.handle = window.mount(start); };
    return;
  }
  if (template) {
    window.handle = window.mount(template);
    show.onclick = () => window.handle.app.run('content.new.banner');
    if (name === 'image') window.handle.app.useTool('text');
    return;
  }
  const noop = () => {};
  const ids = ['One', 'Two', 'Three'];
  const lines = ids.map(id => ({ id, title: id, name: id, read: true, tone: 0 }));
  const panel = window.panel('Choice', ui => ui.choice('Pick', ids, ids[0]));
  const props = { label: name, onChange: noop, value: '#abcdef' };
  function Part() {
    const [value, set] = hooks.useState(name === 'tones' ? 0 : ids[0]);
    const [opened, open] = hooks.useState(false);
    const [options, order] = hooks.useState(lines);
    show.onclick = () => open(true);
    switch (name) {
      case 'dialog': return h(kit.Dialog, { open: true, label: name, sections: lines, section: value, onSection: set, onClose: noop });
      case 'immediate': return h(kit.ImmediateView, { panel });
      case 'inbox': return h(kit.InboxLines, { label: name, source: { lines: () => lines, listen: () => noop } });
      case 'tabs': {
        const group = { id: 'test', kind: 'group', active: value, tabs: ids };
        const app = { stays: () => false, tokens: { listen: () => noop, choice: noop }, commands: { listen: () => noop, get: noop },
          views: { get: noop }, setDock: change => set(change({ root: group }).root.active) };
        return h('div', { 'data-group': group.id }, h(kit.TabStrip, { app, group }));
      }
      case 'segments': return h(kit.Segmented, { label: name, options: ids, value, onChange: set });
      case 'tones': return h(kit.ToneChoice, { value, onChange: set });
      case 'tree': return h(kit.TreeView, { label: name, nodes: lines, selection: { listen: () => noop, current: null } });
      case 'date': return h(kit.DateField, { ...props, value: null });
      case 'colour': return h(kit.ColourField, props);
      case 'swatch': case 'close': return h(kit.Swatch, { ...props, pressOpens: true });
      case 'viewer': return h(kit.Viewer, { open: opened, items: [{ name: 'Note', type: 'text/plain', url: 'data:text/plain,A' }], at: 0, onClose: noop });
      case 'background': return h(kit.BackgroundWork, { always: true, items: [], choice: 'paused', onChoose: noop });
      case 'icon': return h(kit.PageIconHead, { icon: null, called: name, icons: [], onChoose: noop });
      case 'emoji': return h(kit.Reactions, { label: name, reactions: [], pickerLook: 'grouped', onToggle: noop,
        pickerAdding: back => h('button', { id: 'back', onClick: () => back() }, 'Back') });
      case 'order': case 'rename': case 'back': case 'palette':
        return h(kit.OptionsList, { label: name, options, edits: true, onRename: noop, onColour: noop,
          onOrder: names => order(names.map(id => lines.find(line => line.id === id))) });
      case 'view': return h(kit.ViewTabs, { label: name, tabs: lines, at: value, renaming: opened ? value : null, onPick: noop });
      case 'sketch': return h(kit.SketchCanvas, { width: 200, height: 100, onChange: noop,
        shapes: [{ id: 't', kind: 'text', text: 'Hello', x: 0, y: 0, w: 200, h: 100, stroke: '#000000', fill: '#ffffff', order: 0 }] });
      default: return h(kit.Composer, { layout: 'bar', emoji: true, tools: true, noFiles: true, onSend: noop,
        actions: [{ id: 'insert', label: 'Insert', run: hands => hands.insert('Hi') }] });
    }
  }
  const part = h(Part, {});
  preact.render(over ? h(kit.Dialog, { open: true, label: name, width: 1000, onClose: noop }, part) : part, root);
}

const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.route('**/keyboardkept', route => route.fulfill({ contentType: 'text/html', body:
    '<!doctype html><link rel="stylesheet" href="/templates/gallery.css"><div id="root"></div><button id="show">Show</button><input id="elsewhere">' }));
  await page.goto(address + '/keyboardkept');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (const row of cases) {
    const results = [];
    for (const mode of ['ordinary', 'quick', ...(row.twice ? ['twice'] : []), ...(row.over ? ['dialog'] : [])]) {
      try {
        if (row.name === 'settings') {
          await page.goto(address + '/?still&tier=full#/settings');
          await page.waitForSelector(row.from);
          await page.evaluate(() => { document.body.appendChild(document.createElement('input')).id = 'elsewhere'; });
        } else await page.evaluate(draw, { ...row, over: mode === 'dialog' });
        await viewOpened(page);
        for (const selector of row.setup ?? []) {
          await page.locator(selector).first().evaluate(el => el.click());
          await viewOpened(page);
        }
        if (row.name === 'image') await page.mouse.move(10, 10);
        if (row.name === 'formula') {
          await page.keyboard.press('=');
          await page.waitForSelector('.sg-editor');
        }
        const got = await page.evaluate(async ({ row, mode }) => {
          const { from, key, altKey, pointer, target, index, twice, select } = row;
          const source = document.querySelector(from);
          if (!source) throw Error('missing ' + from);
          if (row.name !== 'formula') source.focus();
          const press = () => {
            if (key) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, altKey, bubbles: true, cancelable: true }));
            else if (pointer) {
              const r = source.getBoundingClientRect();
              source.dispatchEvent(new PointerEvent(pointer, { pointerId: 1, pointerType: 'mouse', bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
            } else source.click();
          };
          press();
          await null;
          await null;
          const box = document.querySelector('#elsewhere');
          if (mode === 'twice') press();
          if (mode === 'quick') box.focus();
          if (mode === 'quick') {
            for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
          } else {
            const until = performance.now() + 5000;
            do {
              await new Promise(requestAnimationFrame);
              if (document.activeElement === document.querySelectorAll(target)[mode === 'twice' ? twice : index ?? 0]) break;
            } while (performance.now() < until);
          }
          const expected = mode === 'quick' ? box : document.querySelectorAll(target)[mode === 'twice' ? twice : index ?? 0];
          const active = document.activeElement;
          if (expected !== active) return active.outerHTML.slice(0, 95);
          if (active !== box && ['format', 'insert', 'insertEmoji'].includes(row.name)) {
            const caret = row.name === 'insertEmoji' ? source.dataset.emoji.length : 2;
            if (active.selectionStart !== caret || active.selectionEnd !== caret) return 'wrong caret';
          }
          if (select && active !== box && (active.selectionStart || active.selectionEnd !== active.value.length)) return 'words not selected';
          return 'ok';
        }, { row, mode });
        if (mode === 'quick') {
          await page.keyboard.type('x');
          if (await page.inputValue('#elsewhere') !== 'x') throw Error('letter lost to ' + got);
        }
        if (got !== 'ok') throw Error(got);
        if (errors.length) throw Error(errors.join(', '));
        results.push(mode + ' passed');
      } catch (error) {
        process.exitCode = 1;
        results.push(mode + ' FAILED ' + error.message.split('\n')[0]);
      } finally {
        errors.length = 0;
      }
    }
    console.log(row.name, results.join(', '));
    if (row.name === 'settings') {
      await page.goto(address + '/keyboardkept');
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
    }
  }
} finally {
  await browser.close();
}
