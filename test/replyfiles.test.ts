// What a discussion's box does with a file given to it (moonglass-198): the app answers each with the words to write in
// for it (as Mythwright writes `attachment:<id>`), a sentence that refuses it, or nothing; the words go where the caret is,
// a space between them and what stands either side. How the box offers emoji and takes files is test/discussion.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileAnswer, fileFailed, putWords } from '../src/core/replies.ts';

test('words for a file go where the caret is, a space between them and the words either side', () => {
  assert.deepEqual(putWords('', 0, 'attachment:7'), { text: 'attachment:7 ', caret: 13 });
  assert.deepEqual(putWords('See', 3, 'attachment:7'), { text: 'See attachment:7 ', caret: 17 });
  assert.deepEqual(putWords('See  here', 4, 'attachment:7'), { text: 'See attachment:7 here', caret: 17 });
  assert.deepEqual(putWords('Seehere', 3, 'attachment:7'), { text: 'See attachment:7 here', caret: 17 });
  assert.deepEqual(putWords('line one\n', 9, 'attachment:7'), { text: 'line one\nattachment:7 ', caret: 22 });
});

test('the app’s answer is words to write, a refusal, or nothing', () => {
  assert.deepEqual(fileAnswer({ write: 'attachment:7' }), { write: 'attachment:7' });
  assert.deepEqual(fileAnswer('Files over 20 MB are not taken here.'), { refused: 'Files over 20 MB are not taken here.' });
  assert.equal(fileAnswer({ write: '  ' }), null, 'no words is nothing to write');
  assert.equal(fileAnswer(null), null);
  assert.equal(fileAnswer(undefined), null);
  assert.equal(fileAnswer(''), null);
});

test('a file the app failed on is said in a sentence with its name', () => {
  assert.equal(fileFailed('weld.png', new Error('the server is down')), 'weld.png could not be added: the server is down.');
  assert.equal(fileFailed('weld.png', 'gone.'), 'weld.png could not be added: gone.');
});
