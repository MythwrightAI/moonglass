import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { dock, group, split } from '../src/core/dock.ts';
import type { MenuItem } from '../src/core/menu.ts';
import { choosable, chosenItem, headingFor, labelOf, menuPlace, menuStep, Menus, onlyToRead, submenuPlace, typeahead } from '../src/core/menu.ts';

const items: MenuItem[] = [
  { id: 'cut', label: 'Cut' },
  { id: 'copy', label: 'Copy', disabled: true },
  { kind: 'separator' },
  { id: 'paste', label: 'Paste' },
  { id: 'pin', label: 'Pin' },
  { id: 'move', label: 'Move to', items: [{ id: 'a', label: 'A' }] },
];

test('the arrows move to the next item that can be chosen, round the ends, past lines and what is off', () => {
  assert.equal(menuStep(items, -1, 'ArrowDown'), 0);
  assert.equal(menuStep(items, 0, 'ArrowDown'), 3);
  assert.equal(menuStep(items, 5, 'ArrowDown'), 0);
  assert.equal(menuStep(items, 0, 'ArrowUp'), 5);
  assert.equal(menuStep(items, 4, 'Home'), 0);
  assert.equal(menuStep(items, 0, 'End'), 5);
  assert.equal(menuStep(items, 0, 'x'), null);
  assert.equal(menuStep([{ kind: 'separator' }], -1, 'ArrowDown'), null);
});

test('a letter goes to the next item that starts with it, again to the one after; a word to the one it fits', () => {
  const labels = items.map((one) => labelOf(one));
  assert.equal(typeahead(labels, items, -1, 'p'), 3);
  assert.equal(typeahead(labels, items, 3, 'p'), 4);
  assert.equal(typeahead(labels, items, 4, 'p'), 3, 'round');
  assert.equal(typeahead(labels, items, 3, 'pi'), 4);
  assert.equal(typeahead(labels, items, 0, 'c'), 0, 'Copy is off, so Cut again');
  assert.equal(typeahead(labels, items, 0, 'z'), null);
});

test("an item that names a command is labelled with the command's name", () => {
  assert.equal(labelOf({ id: 'u', command: 'edit.undo' }, (id) => (id === 'edit.undo' ? 'Undo' : undefined)), 'Undo');
  assert.equal(labelOf({ id: 'u', command: 'edit.nope' }), 'edit.nope');
});

test('a menu opens at the pointer, flipped where it would leave the window, and kept inside it', () => {
  const view = { width: 1000, height: 600 };
  const size = { width: 200, height: 150 };
  assert.deepEqual(menuPlace({ x: 100, y: 100 }, size, view), { x: 100, y: 100 });
  assert.deepEqual(menuPlace({ x: 900, y: 500 }, size, view), { x: 700, y: 350 });
  assert.deepEqual(menuPlace({ left: 100, top: 40, width: 80, height: 20 }, size, view), { x: 100, y: 62 }, 'below a box, by keys');
  assert.deepEqual(menuPlace({ left: 100.5, top: 40, width: 80, height: 22.5 }, size, view), { x: 100.5, y: 64.5 }, 'at the half pixel the box stands at, not rounded away');
});

test('a submenu stands to the right of its item, or to the left where there is no room', () => {
  const view = { width: 1000, height: 600 };
  const size = { width: 200, height: 100 };
  assert.deepEqual(submenuPlace({ left: 300, top: 100, width: 180, height: 28 }, size, view), { x: 478, y: 96, side: 'right' });
  assert.equal(submenuPlace({ left: 700, top: 100, width: 180, height: 28 }, size, view).side, 'left');
});

test('a pointer moving towards an open submenu is heading for it; one moving away is not', () => {
  const box = { left: 300, top: 100, width: 200, height: 200 };
  assert.equal(headingFor({ x: 250, y: 120 }, { x: 270, y: 140 }, box, 'right'), true);
  assert.equal(headingFor({ x: 250, y: 120 }, { x: 230, y: 160 }, box, 'right'), false);
});

test('a menu with nothing to choose does not open; one at a time', () => {
  const menus = new Menus();
  menus.add({ id: 'empty', title: 'Empty', items: () => [{ id: 'x', label: 'X', disabled: true }] });
  menus.add({ id: 'row', title: 'Row', items: (id) => [{ id: 'open', label: `Open ${id}` }] });
  assert.equal(menus.show('empty', { x: 0, y: 0 }), false);
  assert.equal(menus.show('row', { x: 0, y: 0 }, 'r1'), true);
  assert.equal(menus.open?.context, 'r1');
  assert.equal(menus.hide(), true);
  assert.equal(menus.open, null);
});

test('a menu that only has words to read opens where the app says they are to be read, and not where it says nothing', () => {
  const menus = new Menus();
  const note: MenuItem = { kind: 'heading', note: true, label: 'Only who made it may remove it.' };
  const off: MenuItem = { id: 'remove', label: 'Remove', disabled: true };
  const opens = (items: MenuItem[], toRead?: boolean) => {
    const gone = menus.add({ id: 'why', title: 'Why', items: () => items, ...(toRead === undefined ? {} : { toRead }) });
    const did = menus.show('why', { x: 0, y: 0 });
    assert.equal(menus.open !== null, did);
    menus.hide();
    gone();
    return did;
  };
  assert.equal(opens([note], true), true);
  assert.equal(opens([{ kind: 'heading', label: 'Remove' }, note, { kind: 'separator' }, off], true), true, 'with a heading, a line between and a line that is off beside them');
  assert.equal(opens([note]), false, 'the app says nothing');
  assert.equal(opens([note], false), false);
  assert.equal(opens([], true), false, 'nothing in it');
  assert.equal(opens([]), false);
  // What is no words to read does not open it, though the app says so.
  assert.equal(opens([{ kind: 'heading', label: 'Remove' }], true), false, 'a heading alone');
  assert.equal(opens([{ kind: 'separator' }], true), false, 'a line between');
  assert.equal(opens([off], true), false, 'a line that cannot be pressed');
  assert.equal(opens([{ kind: 'heading', note: true, label: ' ' }], true), false, 'words that say nothing');
  // Every other menu, whether it says so or not.
  for (const toRead of [undefined, true]) assert.equal(opens([{ id: 'open', label: 'Open' }, note], toRead), true);
});

test('a menu is only to be read while it has words and nothing that can be chosen', () => {
  const note: MenuItem = { kind: 'heading', note: true, label: 'Only who made it may remove it.' };
  assert.equal(onlyToRead([note]), true);
  assert.equal(onlyToRead([note, { id: 'remove', label: 'Remove', disabled: true }]), true);
  assert.equal(onlyToRead([note, { id: 'ask', label: 'Ask them' }]), false);
  assert.equal(onlyToRead([{ kind: 'heading', label: 'Remove' }]), false);
  assert.equal(onlyToRead([]), false);
});

test('a choice of one rests on the one checked as the keys open it; a menu of things to do, or of switches, on none', () => {
  const run = () => undefined;
  const item = (id: string, checked?: boolean) => ({ id, label: id, run, ...(checked === undefined ? {} : { checked }) });
  assert.equal(chosenItem([item('a', false), { kind: 'separator' }, item('b', true), item('c', false)]), 2);
  assert.equal(chosenItem([item('a'), item('b')]), -1);
  assert.equal(chosenItem([item('a', true), item('b', true)]), -1, 'switches');
  assert.equal(chosenItem([item('a'), item('b', true)]), -1, 'one switch among things to do');
});

test('a press on what opened a menu closes it; from another thing it moves there, and at a point it opens anew', () => {
  const menus = new Menus();
  const [one, other] = [{}, {}];
  // Each press is one of its own, whatever it is on.
  let pressing: { element: object } | null = null;
  const press = (element: object | null) => void (pressing = element && { element });
  menus.pressing = () => pressing;
  press(one);
  menus.add({ id: 'row', title: 'Row', items: () => [{ id: 'open', label: 'Open' }] });
  const at = { x: 0, y: 0 };
  assert.equal(menus.show('row', at), true);
  assert.equal(menus.open?.from, one);
  // Asked for again in the same press, as what it holds comes: drawn anew, still open.
  assert.equal(menus.show('row', at), true);
  assert.equal(menus.open?.from, one);
  // So too once the press is past, with a key pressed in the menu since.
  press(null);
  assert.equal(menus.show('row', at), true);
  assert.equal(menus.open?.from, one);
  press(one);
  assert.equal(menus.show('row', at), true);
  assert.deepEqual([menus.open, menus.again], [null, true]);
  // Opened from one, then from another: there. The same button with another thing's menu: that one's.
  press(one);
  menus.show('row', at);
  press(other);
  menus.show('row', at);
  assert.equal(menus.open?.from, other);
  press(other);
  menus.show('row', at, 'r2');
  assert.equal(menus.open?.context, 'r2');
  menus.hide();
  assert.equal(menus.again, false);
  // A right press has nothing pressed to close it by: again, it moves.
  press(null);
  menus.show('row', at);
  menus.show('row', { x: 5, y: 5 });
  assert.deepEqual(menus.open?.at, { x: 5, y: 5 });
  // Handed over by whoever opens it, where the binding cannot tell.
  menus.show('row', at, null, false, { from: one });
  menus.show('row', at, null, false, { from: one });
  assert.equal(menus.open, null);
});

test("every app has a tab's menu: close it, close the others, move it to another group", () => {
  const app = new MoonGlass(dock(split('s', 'row', { ratio: 0.5 }, group('left', ['a', 'b', 'c']), group('right', ['d']))));
  for (const id of ['a', 'b', 'c', 'd']) app.views.add({ id, title: id.toUpperCase(), home: 'left', body: { kind: 'custom', component: () => null } });
  const menu = app.menus.get('mg.tab')!;
  const ids = menu.items('b').map((one) => one.id ?? 'line');
  assert.deepEqual(ids, ['close', 'close-others', 'line', 'move']);
  const others = menu.items('b').find((one) => one.id === 'close-others') as { run: () => void };
  others.run();
  assert.deepEqual(app.dock.root.kind === 'split' && app.dock.root.first.kind === 'group' ? app.dock.root.first.tabs : null, ['b']);
});

test("an app's lines come first in every tab's menu, a function of the tab, then the kit's after a rule", () => {
  const app = new MoonGlass(dock(group('left', ['a', 'b'])));
  for (const id of ['a', 'b']) app.views.add({ id, title: id.toUpperCase(), home: 'left', body: { kind: 'custom', component: () => null } });
  const menu = app.menus.get('mg.tab')!;
  const gone = app.tabLines.add({ id: 'pin', items: (view) => (view === 'a' ? [{ id: 'pin', label: `Pin ${view}` }] : []) });
  assert.deepEqual(menu.items('a').map((one) => one.id ?? 'line'), ['pin', 'line', 'close', 'close-others', 'line', 'move']);
  assert.deepEqual(menu.items('b').map((one) => one.id ?? 'line'), ['close', 'close-others', 'line', 'move']);
  gone();
  assert.deepEqual(menu.items('a').map((one) => one.id ?? 'line'), ['close', 'close-others', 'line', 'move']);
});

test('a quiet heading is never chosen or typed to, and an item with words under it is chosen as any other', () => {
  const listed: MenuItem[] = [{ kind: 'heading', label: 'Follow' }, { id: 'all', label: 'Everything', hint: 'Every message and change' }, { id: 'mentions', label: 'Mentions' }];
  assert.equal(choosable(listed[0]), false);
  assert.equal(labelOf(listed[0]!), '');
  assert.equal(menuStep(listed, -1, 'ArrowDown'), 1);
  assert.equal(menuStep(listed, 1, 'ArrowUp'), 2);
  assert.equal(menuStep(listed, -1, 'Home'), 1);
});

test('a menu asked for again with no new press is the same opening, and asked for by another press or elsewhere a new one', () => {
  const menus = new Menus();
  const [one, other] = [{}, {}];
  let pressing: { element: object } | null = null;
  menus.pressing = () => pressing;
  menus.add({ id: 'models', title: 'Models', items: () => [{ id: 'a', label: 'A' }] });
  const at = { x: 10, y: 10 };
  const opening = () => menus.open?.opening;
  // From a button, its lines coming while it is open: in the same press, and after it, wherever the button is now.
  pressing = { element: one };
  menus.show('models', at);
  const first = opening();
  menus.show('models', at);
  pressing = null;
  menus.show('models', { x: 10, y: 14 });
  assert.equal(opening(), first);
  pressing = { element: other };
  menus.show('models', at);
  assert.notEqual(opening(), first);
  // Opened by somebody who says from what, and asked for again by nobody: drawn anew, and not closed.
  menus.hide();
  pressing = null;
  menus.show('models', at, null, false, { from: one });
  const handed = opening();
  menus.show('models', at);
  assert.equal(opening(), handed);
  // At a point, with nothing pressed: the same point is the same opening, and another is another.
  menus.hide();
  pressing = null;
  menus.show('models', at);
  const there = opening();
  menus.show('models', at);
  assert.equal(opening(), there);
  menus.show('models', { x: 90, y: 10 });
  assert.notEqual(opening(), there);
  // Closed and opened again, it is opened again.
  const last = opening();
  menus.hide();
  menus.show('models', { x: 90, y: 10 });
  assert.notEqual(opening(), last);
});
