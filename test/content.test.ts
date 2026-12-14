import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ContentItem } from '../src/core/content.ts';
import { changesPrint, contentChanges, contentFields, contentMay, contentProblem, contentShown, contentTitle, newContentItem, reviewAfterEdit } from '../src/core/content.ts';

const live: ContentItem[] = [
  { id: 'banner-1', kind: 'banner', values: { title: 'Planned work tonight', body: 'Orders pause at 22:00.', tone: 'warn', on: true, audience: 'Everyone' } },
  { id: 'switch-1', kind: 'switch', values: { title: 'New checkout', on: false, audience: 'Everyone' } },
];

test('each kind has its fields in order, a message its times and a banner its link', () => {
  assert.deepEqual(contentFields('banner', ['Everyone']).map((one) => one.id), ['title', 'body', 'tone', 'on', 'audience', 'link']);
  assert.deepEqual(contentFields('message', ['Everyone']).map((one) => one.id), ['title', 'body', 'tone', 'on', 'audience', 'from', 'until']);
  assert.deepEqual(contentFields('switch', ['Everyone', 'Staff']).map((one) => one.id), ['title', 'body', 'on', 'audience']);
  assert.deepEqual(contentFields('switch', ['Everyone', 'Staff']).at(-1)?.options, ['Everyone', 'Staff']);
});

test('a value is held to its field in a sentence', () => {
  const [title, body, tone] = contentFields('message', ['Everyone']);
  assert.equal(contentProblem(title!, '  '), 'Title must say something.');
  assert.equal(contentProblem(body!, ''), 'Words must say something.');
  assert.equal(contentProblem(tone!, 'loud'), 'Tone is one of info, good, warn, error.');
  assert.equal(contentProblem(contentFields('message', [])[5]!, 'tomorrow'), 'From is a day and an hour, as 2026-12-14 18:00.');
  assert.equal(contentProblem(contentFields('message', [])[5]!, '2026-12-15 09:00'), null);
  assert.equal(contentProblem(contentFields('banner', [])[1]!, ''), null);
});

test('the changes are the items added, changed field by field, and taken away', () => {
  const draft: ContentItem[] = [
    { ...live[0]!, values: { ...live[0]!.values, body: 'Orders pause at 23:00.' } },
    { id: 'message-1', kind: 'message', values: { title: 'Thank you', body: 'For your patience.', on: true } },
  ];
  assert.deepEqual(contentChanges(live, draft), [
    { id: 'banner-1', kind: 'banner', title: 'Planned work tonight', how: 'changed', fields: [{ id: 'body', was: 'Orders pause at 22:00.', now: 'Orders pause at 23:00.' }] },
    { id: 'message-1', kind: 'message', title: 'Thank you', how: 'added', fields: [{ id: 'title', was: '', now: 'Thank you' }, { id: 'body', was: '', now: 'For your patience.' }, { id: 'on', was: '', now: 'On' }] },
    { id: 'switch-1', kind: 'switch', title: 'New checkout', how: 'removed', fields: [] },
  ]);
  assert.deepEqual(contentChanges(live, live), []);
});

test('changes are asked, approved and published in turn, and only what was asked is approved', () => {
  const draft = [live[0]!, { ...live[1]!, values: { ...live[1]!.values, on: true } }];
  const changes = contentChanges(live, draft);
  assert.deepEqual(contentMay([], { stage: 'editing' }, true), { ask: 'Nothing is changed from what is live.', approve: 'Nothing is changed from what is live.', publish: 'Nothing is changed from what is live.' });
  assert.deepEqual(contentMay(changes, { stage: 'editing' }, true), { ask: null, approve: 'Only changes asked to be approved are approved.', publish: 'These changes are published once they are approved.' });
  const asked = { stage: 'asked' as const, by: 'You', asked: changesPrint(changes) };
  assert.deepEqual(contentMay(changes, asked, true), { ask: 'These changes are asked already.', approve: null, publish: 'These changes are published once they are approved.' });
  const approved = { ...asked, stage: 'approved' as const, by: 'Rowan' };
  assert.equal(contentMay(changes, approved, true).publish, null);
  assert.equal(contentMay(changes, { stage: 'editing' }, false).publish, null);
  // Written again after it was approved, it is to be asked again.
  const more = contentChanges(live, [{ ...draft[0]!, values: { ...draft[0]!.values, tone: 'error' } }, draft[1]!]);
  assert.deepEqual(reviewAfterEdit(approved, more), { stage: 'editing' });
  assert.deepEqual(reviewAfterEdit(approved, changes), approved);
  assert.equal(contentMay(more, approved, true).publish, 'These changes are published once they are approved.');
});

test('a new item takes the next number of its kind, and is off until it is turned on', () => {
  const made = newContentItem(live, 'banner', ['Everyone', 'Staff']);
  assert.deepEqual(made, { id: 'banner-2', kind: 'banner', values: { title: '', on: false, tone: 'info', audience: 'Everyone' } });
  assert.equal(contentTitle(made), 'Untitled banner');
  assert.equal(newContentItem(live, 'switch', []).values.tone, undefined);
});

test('an item is shown while it is on and within its times', () => {
  const message: ContentItem = { id: 'm', kind: 'message', values: { title: 'Sale', on: true, from: '2026-12-14 09:00', until: '2026-12-15' } };
  assert.equal(contentShown(message, '2026-12-14 08:59'), false);
  assert.equal(contentShown(message, '2026-12-14 09:00'), true);
  assert.equal(contentShown(message, '2026-12-15 00:00'), false);
  assert.equal(contentShown({ ...message, values: { ...message.values, on: false } }, '2026-12-14 12:00'), false);
  assert.equal(contentShown(live[0]!, '2026-12-14 12:00'), true);
});
