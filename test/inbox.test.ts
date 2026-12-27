import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { actsOf, changeOfKey, changeSaid, heldOrder, inboxAnswer, inboxStep, lineWhole, pendingLine, readsBySight, seenLong, waitingSaid } from '../src/core/inbox.ts';

test('the inbox holds still while pointed at: what comes waits at its head, what goes stays in its place', () => {
  assert.deepEqual(heldOrder(['a', 'b'], ['c', 'a', 'b'], false), { order: ['c', 'a', 'b'], waiting: [], gone: [] });
  assert.deepEqual(heldOrder(['a', 'b'], ['c', 'b'], true), { order: ['a', 'b'], waiting: ['c'], gone: ['a'] });
});

test('a line is read once it has been in sight a moment', () => {
  const since = new Map([
    ['a', 0],
    ['b', 500],
  ]);
  assert.deepEqual(seenLong(since, 800), ['a']);
  assert.deepEqual(seenLong(since, 1300), ['a', 'b']);
});

test('keys move along the lines and change one: r, s, e and d', () => {
  assert.equal(inboxStep(3, -1, 'j'), 0);
  assert.equal(inboxStep(3, 2, 'ArrowDown'), 2);
  assert.equal(inboxStep(3, 1, 'k'), 0);
  assert.equal(inboxStep(3, 0, 'End'), 2);
  assert.equal(inboxStep(0, 0, 'j'), null);
  assert.equal(inboxStep(3, 0, 'x'), null);
  assert.equal(changeOfKey('r', { read: true }), 'unread');
  assert.equal(changeOfKey('s', { saved: false }), 'save');
  assert.equal(changeOfKey('e', {}), 'away');
  assert.equal(changeOfKey('d', {}), 'done');
  assert.equal(changeOfKey('q', {}), null);
  assert.equal(changeSaid('away', 1), 'A line put away');
  assert.equal(changeSaid('done', 3), '3 lines done');
  assert.equal(waitingSaid(0), '');
  assert.equal(waitingSaid(2), '2 new lines');
});

test('a line is read by sight only while unread and not marked unread by the person', () => {
  assert.equal(readsBySight({ read: false }, false), true);
  assert.equal(readsBySight({}, false), true);
  assert.equal(readsBySight({ read: true }, false), false);
  assert.equal(readsBySight({ read: false }, true), false);
});

test('an answer is done, or a sentence: a failed promise says its message, an empty or odd answer a sentence of its own', () => {
  assert.equal(inboxAnswer(true), true);
  assert.equal(inboxAnswer('The server refused: the line is locked.'), 'The server refused: the line is locked.');
  assert.equal(inboxAnswer(new Error('The daemon is not answering.')), 'The daemon is not answering.');
  assert.equal(inboxAnswer(''), 'That change was not made: try it again in a moment.');
  assert.equal(inboxAnswer(undefined), 'That change was not made: try it again in a moment.');
});

test('a line is drawn as it will be while its changes are asked: read, saved, going, and back again', () => {
  const line = { id: 'a', title: 'A', read: false, saved: false };
  assert.deepEqual(pendingLine(line, []), line);
  assert.deepEqual(pendingLine(line, [{ ids: ['a'], change: 'read' }, { ids: ['a'], change: 'save' }]), { ...line, read: true, saved: true });
  assert.equal(pendingLine(line, [{ ids: ['b', 'a'], change: 'away' }]).going, true);
  assert.equal(pendingLine(line, [{ ids: ['a'], change: 'done' }, { ids: ['a'], change: 'back' }]).going, false);
  assert.deepEqual(pendingLine(line, [{ ids: ['b'], change: 'read' }]), line, 'another line asked of changes nothing');
});

test('a line in a side panel has a bookmark and an ×, a list Done too, and an app says others', () => {
  const said = (look: 'list' | 'side', acts?: ('save' | 'away' | 'done')[], saved = false) => actsOf({ saved }, look, acts).map((one) => `${one.change} ${one.mark} ${one.key}`);
  assert.deepEqual(said('side'), ['save bookmark s', 'away cross e']);
  assert.deepEqual(said('list'), ['save bookmark s', 'away cross e', 'done check d']);
  assert.deepEqual(said('side', ['away', 'done']), ['away cross e', 'done check d']);
  assert.deepEqual(actsOf({ saved: true }, 'side')[0], { change: 'unsave', label: 'Saved: no longer', key: 's', mark: 'bookmark', on: true }, 'a saved line takes its bookmark off');
});

test('all a line says is said in one piece, where it was said after who said it', () => {
  assert.equal(lineWhole({ title: 'Ana', where: '#spec', said: 'Can the coupe take the wider rim?' }), 'Ana in #spec: Can the coupe take the wider rim?');
  assert.equal(lineWhole({ title: 'Orders', said: 'VF-01042 moved to Friday.' }), 'Orders: VF-01042 moved to Friday.');
  assert.equal(lineWhole({ title: 'The night shift built 41 cars' }), 'The night shift built 41 cars');
  assert.equal(lineWhole({ title: 'Ana', said: 'a'.repeat(2000) }).length, 600, 'no taller than a window');
});

test('under its buttons a line shows nothing of when, however long, and the buttons lie on the line\'s own ground', () => {
  const sheet = readFileSync(new URL('../src/styles/inbox.css', import.meta.url), 'utf8');
  const rule = (selector: string) => {
    const at = sheet.indexOf(selector);
    assert.ok(at >= 0, `${selector} is in the sheet`);
    return sheet.slice(sheet.indexOf('{', at), sheet.indexOf('}', at));
  };
  assert.match(rule('.mg-inbox-line[data-acts]:focus-visible .mg-inbox-meta'), /opacity: 0;/);
  assert.match(sheet, /\.mg-inbox-line\[data-acts\]:hover \.mg-inbox-meta/);
  assert.match(rule('\n.mg-inbox-buttons {'), /var\(--mg-inbox-ground/);
});

test('a search opens matching lines at the foot without changing the saved fold', async () => {
  const { inboxFoot } = await import('../src/core/inbox.ts');
  assert.deepEqual(inboxFoot(false, ' trim ', 1), { open: true, forced: true });
  assert.deepEqual(inboxFoot(false, ' ', 1), { open: false, forced: false });
  assert.deepEqual(inboxFoot(true, '', 1), { open: true, forced: false });
  assert.deepEqual(inboxFoot(false, 'trim', 0), { open: false, forced: false });
});

test('a transfer in either direction leaves a gap in its own list and only arrivals count', async () => {
  const { heldInbox } = await import('../src/core/inbox.ts');
  const before = ['+orders', '+paint', '-trim'];
  const now = ['+orders', '+trim', '-paint', '-delivery'];
  assert.deepEqual(heldInbox(before, now, true), {
    order: before, gone: ['+paint', '-trim'], waiting: ['-delivery'],
  });
  assert.deepEqual(heldInbox(before, now, false), { order: now, gone: [], waiting: [] });
});
