import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupOf, move, resize, views } from '../src/core/dock.ts';
import type { TemplateInfo } from '../src/core/templates.ts';
import { boxesOf, findTemplates, layoutOf, optionsOf, readLayout, startingDock, thumbnailSvg } from '../src/core/templates.ts';
import { ADJUSTMENT_IDS, imageInfo, TOOL_IDS, toolAfterCrop, TOOLS } from '../src/templates/image/info.ts';
import { messagingInfo } from '../src/templates/messaging/info.ts';
import { fillsOf, sheetInfo } from '../src/templates/sheet/info.ts';
import { EFFECTS, entering, listed, TRANSITIONS, videoInfo } from '../src/templates/video/info.ts';

const all: TemplateInfo<any>[] = [videoInfo, imageInfo, sheetInfo];
const panels = (info: { panels: readonly { id: string }[] }) => info.panels.map((one) => one.id);

test('every template starts with every one of its panels in its dock, each in its home group', () => {
  for (const info of all) {
    const state = startingDock(info, optionsOf(info).options);
    assert.deepEqual(views(state.root).sort(), panels(info).sort(), info.id);
    for (const one of info.panels) assert.equal(groupOf(state.root, one.id)?.id, one.home, `${info.id}: ${one.id}`);
  }
});

test("a layout read back from its JSON is the dock it was, after the person moved and resized panels", () => {
  for (const info of all) {
    let state = startingDock(info, optionsOf(info).options);
    const [first, second] = panels(info);
    state = move(state, first!, groupOf(state.root, second!)!.id, 'right');
    state = resize(state, 's-main', { secondPx: 410 });
    const text = JSON.stringify(layoutOf(info.id, state));
    assert.deepEqual(readLayout(text, info.id, panels(info)), state, info.id);
    assert.deepEqual(readLayout(JSON.parse(text), info.id, panels(info)), state);
  }
});

test('a layout naming a panel the template does not have keeps the rest, and one of another template is refused', () => {
  const state = startingDock(videoInfo, optionsOf(videoInfo).options);
  const layout = layoutOf('video-editor', state);
  const browser = layout.dock.root.kind === 'split' && layout.dock.root.first.kind === 'split' ? layout.dock.root.first.first : null;
  if (browser?.kind === 'group') browser.tabs.push('scopes');
  assert.ok(!views(readLayout(layout, 'video-editor', panels(videoInfo)).root).includes('scopes'));
  assert.throws(() => readLayout(layout, 'spreadsheet', panels(sheetInfo)), /of the template "video-editor"/);
});

test('a layout that is not one says what is wrong with it', () => {
  const ids = panels(sheetInfo);
  assert.throws(() => readLayout('{', 'spreadsheet', ids), /not JSON/);
  assert.throws(() => readLayout({ dock: { root: { kind: 'box', id: 'x' } } }, 'spreadsheet', ids), /"group" or a "split"/);
  assert.throws(() => readLayout({ dock: { root: { kind: 'split', id: 's', dir: 'row', sizing: { ratio: 3 }, first: {}, second: {} } } }, 'spreadsheet', ids), /sizing/);
  assert.throws(() => readLayout({ dock: { root: { kind: 'group', id: 'g', tabs: ['sheet', 'sheet'], active: 'sheet' } } }, 'spreadsheet', ids), /twice/);
  assert.throws(() => readLayout({ dock: { root: { kind: 'group', id: 'g', tabs: ['nope'], active: null } } }, 'spreadsheet', ids), /none of this template's panels/);
});

test('options given are merged over the defaults a level deep, and what does not fit is said and left out', () => {
  const { options, problems } = optionsOf(videoInfo, { tracks: { video: 3 }, title: 'Promo', colour: 'red', fps: 'fast', theme: 'sepia', panels: ['preview', 'timeline', 'scopes'] });
  assert.deepEqual(options.tracks, { video: 3, audio: 2 });
  assert.equal(options.title, 'Promo');
  assert.equal(options.fps, 25);
  assert.equal(options.theme, 'system');
  assert.deepEqual(options.panels, ['preview', 'timeline']);
  assert.equal(problems.length, 4);
  assert.match(problems.join(' '), /no option "colour"/);
  assert.match(problems.join(' '), /no panel "scopes"/);
});

test("a list option keeps the names it knows, in the order given, and says each it does not", () => {
  const { options, problems } = optionsOf(imageInfo, { tools: ['lasso', 'wand', 'crop', 'text', 'lasso', 'healing'], adjustments: ['brightness', 'levels', 'curves'], shapes: 'ellipse' });
  assert.deepEqual(options.tools, ['lasso', 'wand', 'crop', 'text']);
  assert.deepEqual(options.adjustments, ['brightness', 'levels', 'curves']);
  assert.deepEqual(options.shapes, ['rectangle', 'ellipse', 'line']);
  assert.match(problems.join(' '), /"tools" has no "healing"/);
  assert.match(problems.join(' '), /"shapes" is a list of names from rectangle, ellipse, line/);
  assert.deepEqual(optionsOf(videoInfo, { transitions: [] }).options.transitions, []);
  const none = optionsOf(videoInfo, { effects: ['glow'] });
  assert.deepEqual(none.options.effects, videoInfo.defaults.effects);
  assert.match(none.problems.join(' '), /none of "effects" known/);
});

test('every tool has its own key, and every adjustment, effect and transition listed by default is one the template has', () => {
  const keys = TOOL_IDS.map((id) => TOOLS[id].key);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual([TOOLS.lasso.key, TOOLS.wand.key, TOOLS.crop.key, TOOLS.text.key, TOOLS.brush.key, TOOLS.eraser.key, TOOLS.eyedropper.key, TOOLS.shapes.key], ['l', 'w', 'c', 't', 'b', 'e', 'i', 'u']);
  for (const id of imageInfo.defaults.adjustments) assert.ok((ADJUSTMENT_IDS as readonly string[]).includes(id), id);
  assert.deepEqual(listed(EFFECTS, videoInfo.defaults.effects).map((one) => one.id), videoInfo.defaults.effects);
  assert.deepEqual(listed(TRANSITIONS, ['wipe', 'nope', 'dissolve']).map((one) => one.id), ['wipe', 'dissolve']);
  assert.equal(listed(TRANSITIONS, undefined).length, TRANSITIONS.length);
});

test('a crop applied gives back the tool in hand before it, else one there is that is not Crop', () => {
  assert.equal(toolAfterCrop(TOOL_IDS, 'lasso'), 'lasso');
  assert.equal(toolAfterCrop(TOOL_IDS, null), 'move', 'Crop the first tool chosen');
  assert.equal(toolAfterCrop(TOOL_IDS, 'crop'), 'move');
  assert.equal(toolAfterCrop(['crop', 'text'], 'brush'), 'text', 'one that is not in the rail is never chosen');
  assert.equal(toolAfterCrop(['crop'], null), null);
});

test("the sample picture is named with no other product's kind of file", () => {
  assert.equal(imageInfo.defaults.document.name, 'harbour-dusk');
});

test("a clip's transition runs over its first seconds, or half the clip where that is shorter", () => {
  const clip = { start: 10, duration: 6, transition: 'dissolve' };
  assert.equal(entering(clip, 9.9, 1), null);
  assert.equal(entering(clip, 10, 1), 0);
  assert.equal(entering(clip, 10.25, 1), 0.25);
  assert.equal(entering(clip, 11, 1), null);
  assert.equal(entering({ ...clip, duration: 1 }, 10.25, 1), 0.5);
  assert.equal(entering({ start: 10, duration: 6 }, 10.5, 1), null);
});

test('the fills given are kept by name and colour, each name once, none never among them', () => {
  assert.deepEqual(fillsOf([{ name: 'sun', colour: '#fd0' }, { name: 'sun', colour: '#000' }, { name: 'none', colour: '#fff' }, { name: 'sea' }, 'red', { name: 'sea', colour: '#0af' }]), [{ name: 'sun', colour: '#fd0' }, { name: 'sea', colour: '#0af' }]);
  assert.deepEqual(fillsOf('red'), []);
  assert.deepEqual(optionsOf(sheetInfo, { charts: ['line', 'pie'] }).options.charts, ['line']);
});

test('panels left out of the options start closed, and come back to their home group when opened', () => {
  const { options } = optionsOf(videoInfo, { panels: ['preview', 'timeline'] });
  const state = startingDock(videoInfo, options);
  assert.deepEqual(views(state.root).sort(), ['preview', 'timeline']);
  assert.ok(state.closed.some((one) => one.view === 'media' && one.group === 'browser'));
});

test("a dock's boxes fill the frame, pixel sizings kept and scaled", () => {
  const state = startingDock(sheetInfo, optionsOf(sheetInfo).options);
  const boxes = boxesOf(state.root, 1440, 900);
  assert.equal(boxes.reduce((sum, one) => sum + one.width * one.height, 0), 1440 * 900);
  assert.deepEqual(boxes.map((one) => [one.view, Math.round(one.width), Math.round(one.height)]), [['sheet', 1150, 660], ['chart', 1150, 240], ['format', 290, 900]]);
  assert.equal(Math.round(boxesOf(state.root, 720, 450, 0.5)[0]!.width), 575);
});

test("a template's thumbnail is drawn from its layout: a box for each group, the same each time", () => {
  for (const info of all) {
    const svg = thumbnailSvg(info);
    assert.match(svg, /^<svg /);
    const state = startingDock(info, optionsOf(info).options);
    for (const box of boxesOf(state.root, 10, 10)) assert.ok(svg.includes(`data-view="${box.view}"`), `${info.id}: ${box.view}`);
    assert.equal(thumbnailSvg(info), svg);
  }
  const moved = move(startingDock(sheetInfo, optionsOf(sheetInfo).options), 'chart', 'side', 'bottom');
  assert.notEqual(thumbnailSvg(sheetInfo, moved), thumbnailSvg(sheetInfo));
});

test('a template is found by what people call it', () => {
  assert.equal(findTemplates(all, 'I want an NLE to cut trailers')[0]?.id, 'video-editor');
  assert.equal(findTemplates(all, 'something like Photoshop with layers')[0]?.id, 'image-editor');
  assert.equal(findTemplates(all, 'a budget spreadsheet with formulas')[0]?.id, 'spreadsheet');
  assert.deepEqual(findTemplates(all, 'a music sequencer'), []);
});

test('every group field survives a layout round trip, including in saved places', () => {
  const root: Required<import('../src/core/dock.ts').Group> = {
    kind: 'group', id: 'side', tabs: ['a', 'b'], active: 'b', shown: ['a'], strip: false, folded: true, ground: 'page',
  };
  const kept = { root, places: { ...root, tabs: [...root.tabs, 'c'] }, closed: [{ view: 'c', group: 'side', index: 2 }], next: 1 };
  assert.deepEqual(readLayout(JSON.stringify(layoutOf('one', kept)), 'one', kept.places.tabs), kept);
});

test('the messaging app has empty space behind it unless the option says none', () => {
  assert.equal(optionsOf(messagingInfo).options.backdrop, 'space');
  assert.equal(optionsOf(messagingInfo, { backdrop: 'none' }).options.backdrop, 'none');
  const wrong = optionsOf(messagingInfo, { backdrop: 'snow' });
  assert.equal(wrong.options.backdrop, 'space');
  assert.deepEqual(wrong.problems, ['"backdrop" is one of space, none; it was given "snow".']);
});

test('a layout ignores unknown group settings and values other than the three supported overrides', () => {
  const root = { kind: 'group', id: 'side', tabs: ['a'], active: 'a' };
  for (const extra of [{ strip: true, folded: false, ground: 'panel' }, { strip: 0, folded: 1, ground: true }]) {
    assert.deepEqual(readLayout({ root: { ...root, ...extra, unknown: true } }, 'one', root.tabs).root, root);
  }
});
