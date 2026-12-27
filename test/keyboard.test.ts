import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxLeaves, focusLater, mayFocusLater, modalsKeepOut } from '../src/core/keyboard.ts';

const body = { name: 'body' };
const field = { name: 'the palette field' };
const card = { name: 'a card' };

test('a focus asked for a frame ago is given where the keyboard still is where it was asked', () => {
  assert.equal(mayFocusLater(body, body, body, false), true);
  assert.equal(mayFocusLater(card, card, body, false), true);
});

test('a focus asked for a frame ago is given where what held the keyboard has left the page', () => {
  assert.equal(mayFocusLater(field, body, body, false), true);
  assert.equal(mayFocusLater(field, null, body, false), true);
});

test('a focus asked for a frame ago never takes the keyboard from a box opened since', () => {
  assert.equal(mayFocusLater(body, field, body, false), false);
  assert.equal(mayFocusLater(card, field, body, false), false);
});

test('a focus asked for a frame ago never takes the keyboard out of a modal open now', () => {
  assert.equal(mayFocusLater(body, body, body, true), false);
  assert.equal(mayFocusLater(field, field, body, true), false);
});

test('a modal opened since keeps a focus out, and one open already does but for what is in it or comes over it (moonglass-182)', () => {
  const holds = (held: string | null) => (modal: string) => modal === held;
  assert.equal(modalsKeepOut([], [], holds(null), false), false);
  assert.equal(modalsKeepOut(['dialog'], ['dialog'], holds('dialog'), false), false, 'a box of the dialog');
  assert.equal(modalsKeepOut(['dialog'], ['dialog'], holds(null), false), true, 'a view under it');
  assert.equal(modalsKeepOut(['dialog'], ['dialog'], holds(null), true), false, 'a picker its button opened, drawn on the page');
  assert.equal(modalsKeepOut(['under', 'over'], ['under', 'over'], holds('over'), false), false, 'a dialog over another');
  assert.equal(modalsKeepOut(['dialog', 'palette'], ['dialog'], holds('dialog'), false), true, 'a palette opened since');
  assert.equal(modalsKeepOut(['dialog', 'palette'], ['dialog'], holds(null), true), true, 'over a dialog, and a palette opened since');
  assert.equal(modalsKeepOut(['viewer'], [], holds('viewer'), true), false, 'what opens is itself one');
});

/** A page of named things with one frame to come: what has the keyboard, and the modals open in it. */
function standIn(): { page: { activeElement: unknown; body: object; querySelectorAll: () => unknown[] }; thing: (name: string) => HTMLElement; frame: () => void; modals: unknown[] } {
  const body = { name: 'body' };
  const modals: unknown[] = [];
  const page = { activeElement: body as unknown, body, querySelectorAll: () => modals };
  const waiting: (() => void)[] = [];
  Object.assign(globalThis, { document: page, requestAnimationFrame: (run: () => void) => waiting.push(run) });
  const thing = (name: string) => {
    const one = { name, focus: () => void (page.activeElement = one), contains: () => false };
    return one as unknown as HTMLElement;
  };
  return { page, thing, modals, frame: () => waiting.splice(0).forEach((run) => run()) };
}

test('two asked for in one frame, as two presses of an arrow, end at the second; somewhere gone to since is left', () => {
  const { page, thing, frame } = standIn();
  const [first, second, third, elsewhere] = ['first', 'second', 'third', 'elsewhere'].map(thing) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  first.focus();
  focusLater(() => second);
  focusLater(() => third);
  frame();
  assert.equal(page.activeElement, third);
  focusLater(() => first);
  focusLater(() => second);
  elsewhere.focus();
  frame();
  assert.equal(page.activeElement, elsewhere);
});

test('what is done once the keyboard is given is done only where it is given', () => {
  const { page, thing, frame } = standIn();
  const [box, elsewhere] = ['box', 'elsewhere'].map(thing) as [HTMLElement, HTMLElement];
  const chosen: unknown[] = [];
  focusLater(() => box, { then: (one) => chosen.push(one) });
  frame();
  assert.deepEqual([page.activeElement, chosen.length], [box, 1]);
  focusLater(() => box, { then: (one) => chosen.push(one) });
  elsewhere.focus();
  frame();
  assert.deepEqual([page.activeElement, chosen.length], [elsewhere, 1]);
});

test('a picker opened from a button in a dialog is given the keyboard, and not once a palette has opened since', () => {
  const { page, thing, frame, modals } = standIn();
  const [button, picker] = ['button', 'picker'].map(thing) as [HTMLElement, HTMLElement];
  modals.push(thing('dialog'));
  button.focus();
  focusLater(() => picker);
  frame();
  assert.equal(page.activeElement, button, 'it has to say that it comes over the dialog');
  focusLater(() => picker, { over: true });
  frame();
  assert.equal(page.activeElement, picker);
  button.focus();
  focusLater(() => picker, { over: true });
  modals.push(thing('palette'));
  frame();
  assert.equal(page.activeElement, button);
});

test('a box leaves modified shortcuts and F1 through F24 to the app, even with Shift', () => {
  for (const shiftKey of [false, true]) {
    const press = { ctrlKey: false, metaKey: false, altKey: false, shiftKey };
    for (let n = 1; n <= 24; n++) assert.ok(boxLeaves({ ...press, key: 'F' + n }));
    for (const key of ['a', ' ', 'ArrowUp', 'Escape', 'PageUp', 'Insert', 'ContextMenu', 'F0', 'F01', 'F25', 'F100']) {
      assert.equal(boxLeaves({ ...press, key }), false, key);
      for (const held of ['ctrlKey', 'altKey', 'metaKey']) assert.ok(boxLeaves({ ...press, key, [held]: true }));
    }
  }
});
