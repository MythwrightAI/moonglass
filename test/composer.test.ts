import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canSend, completeWith, dataOf, filesOf, fitWay, GLASS_LINE, GLASS_SIZE, isPicture, keyOf, letterShift, Outbox, pasteOf, pasteSaid, pastedName, picturesIn, recallStep, sizeSaid, triggerAt, typingSaid } from '../src/core/compose.ts';

const file = (name: string, type = 'image/png', size = 10) => ({ name, type, size });

test('Enter sends, Shift+Enter makes a new line, Esc lets the field go, and an input method keeps its keys', () => {
  assert.equal(keyOf('Enter', {}), 'send');
  assert.equal(keyOf('Enter', { ctrl: true }), 'send');
  assert.equal(keyOf('Enter', { shift: true }), 'newline');
  assert.equal(keyOf('Escape', {}), 'blur');
  assert.equal(keyOf('Enter', { composing: true }), null);
  assert.equal(keyOf('a', {}), null);
});

test('there is something to send where there are words that are not only spaces, or something attached', () => {
  assert.equal(canSend('  \n ', []), false);
  assert.equal(canSend(' hi ', []), true);
  assert.equal(canSend('', [file('a.png')]), true);
});

test("a paste's files are attached once, though the browser lists the same file as a file and as an item", () => {
  const shot = file('shot.png');
  assert.deepEqual(filesOf({ files: [shot], items: [{ kind: 'file', file: shot }, { kind: 'string', file: null }] }), [shot]);
  const other = file('other.png');
  assert.deepEqual(filesOf({ files: [], items: [{ kind: 'file', file: other }] }), [other], 'one listed only as an item is taken');
});

test('a paste attaches files, then pictures held in its HTML, and otherwise lets the text in', () => {
  assert.equal(pasteOf({ files: [file('a.png')], items: [], html: '', text: '' }).take, 'files');
  const inline = pasteOf({ files: [], items: [], html: '<p><img src="data:image/png;base64,iVBORw0KGgo="></p>', text: '' });
  assert.deepEqual(inline, { take: 'inline', sources: ['data:image/png;base64,iVBORw0KGgo='] });
  const remote = pasteOf({ files: [], items: [], html: '<img src="https://example.org/a.png">', text: 'a' });
  assert.deepEqual(remote, { take: 'text', remote: true });
  assert.match(pasteSaid(remote)!, /Copy image/);
  assert.deepEqual(pasteOf({ files: [], items: [], html: '', text: 'words' }), { take: 'text', remote: false });
  assert.equal(pasteSaid({ take: 'text', remote: false }), null);
  assert.equal(pasteOf({ files: [], items: [], html: '', text: '' }).take, 'nothing');
  assert.deepEqual(picturesIn(`<img alt=x src='a.png?x=1&amp;y=2'>`), ['a.png?x=1&y=2']);
});

test('a picture held in a data address is read to its bytes, and one that is not a picture is not', () => {
  const read = dataOf('data:image/png;base64,AAEC');
  assert.deepEqual([read?.type, [...(read?.bytes ?? [])]], ['image/png', [0, 1, 2]]);
  assert.equal(dataOf('data:text/plain,hello'), null);
});

test('a pasted file with no name of its own is called after when it was pasted; one with a name keeps it', () => {
  const at = new Date(2026, 11, 11, 9, 5, 7);
  assert.equal(pastedName('image.png', 'image/png', at), 'pasted-20261211-090507.png');
  assert.equal(pastedName('', 'image/jpeg', at), 'pasted-20261211-090507.jpg');
  assert.equal(pastedName('plan.pdf', 'application/pdf', at), 'plan.pdf');
});

test('sizes read as people read them, pictures are known by their kind, and the field grows only on more words', () => {
  assert.deepEqual([sizeSaid(512), sizeSaid(2048), sizeSaid(5 * 1024 * 1024)], ['512 B', '2.0 KB', '5.0 MB']);
  assert.equal(isPicture('image/png'), true);
  assert.equal(isPicture('image/tiff'), false);
  assert.equal(fitWay(10, 5), 'grown');
  assert.equal(fitWay(4, 5), 'anew');
  assert.equal(fitWay(3, -1), 'anew');
});

test("a font's letters are put on the line's middle by whole pixels: none for a centred font, down for one set low", () => {
  // Ascent and descent equal about the line's middle, the x-height's middle on it: no shift.
  assert.equal(letterShift(13, 13, 0, 26), 0);
  // A font whose letters sit low (a large ascent): its padding moves up by whole pixels.
  assert.equal(letterShift(18.5, 4.5, 10, 26), 2);
  assert.equal(Number.isInteger(letterShift(15.9, 4.2, 8.8)), true);
  assert.equal(GLASS_SIZE, 17);
  assert.equal(GLASS_LINE, 26);
});

test('a word after @ anywhere, or / at the very start, asks for offers while the caret is in it', () => {
  assert.deepEqual(triggerAt('ask @ad', 7), { trigger: '@', query: 'ad', start: 4 });
  assert.deepEqual(triggerAt('/sta', 4), { trigger: '/', query: 'sta', start: 0 });
  assert.equal(triggerAt('a/b', 3), null, 'a slash later on is a path');
  assert.equal(triggerAt('ask @ada now', 12), null, 'a space typed since');
  assert.equal(triggerAt('email@host', 10), null, 'not at a word’s start');
});

test('an offer taken replaces the word typed, with a space after, and the caret after it', () => {
  assert.deepEqual(completeWith('ask @ad please', 4, 7, '@Ada'), { text: 'ask @Ada please', caret: 9 });
  assert.deepEqual(completeWith('/sta', 0, 4, '/station.add'), { text: '/station.add ', caret: 13 });
});

test('Up in an empty field recalls what was sent, Down goes back towards the empty field', () => {
  const sent = ['first', 'second'];
  assert.deepEqual(recallStep(sent, null, 'ArrowUp', ''), { at: 1, text: 'second' });
  assert.deepEqual(recallStep(sent, 1, 'ArrowUp', 'second'), { at: 0, text: 'first' });
  assert.deepEqual(recallStep(sent, 0, 'ArrowDown', 'first'), { at: 1, text: 'second' });
  assert.deepEqual(recallStep(sent, 1, 'ArrowDown', 'second'), { at: null, text: '' });
  assert.equal(recallStep(sent, null, 'ArrowUp', 'words of my own'), null, 'the field’s own words are kept');
  assert.equal(recallStep([], null, 'ArrowUp', ''), null);
});

test('224 KB of pictures never closed is read at once', () => {
  for (const tag of ['<img', '<img ', '<img src="a']) {
    const html = tag.repeat(Math.ceil((224 * 1024) / tag.length));
    const from = performance.now();
    const found = picturesIn(html);
    const ms = performance.now() - from;
    assert.ok(ms < 250, `${tag} took ${Math.round(ms)} ms`);
    assert.deepEqual(found, []);
  }
});

test('the pictures of a small piece of HTML, however it is written', () => {
  const pieces: [string, string[]][] = [
    ['<img src=a>', ['a']],
    ['<img src=a', []],
    ['<IMG SRC="A">', ['A']],
    ['<img x <img src=b>', ['b']],
    ['<img src="a>b">', []],
    ['<imgx src=a>', []],
    ["<img\nsrc = 'q&amp;r'>", ['q&r']],
    ['<img src=a><p><img alt="" src=b><img', ['a', 'b']],
    ['<img-x src=a>', ['a']],
  ];
  for (const [html, found] of pieces) assert.deepEqual(picturesIn(html), found, JSON.stringify(html));
});

test('who is typing is said as a person would', () => {
  assert.equal(typingSaid([]), '');
  assert.equal(typingSaid(['Ada']), 'Ada is typing…');
  assert.equal(typingSaid(['Ada', 'Lin']), 'Ada and Lin are typing…');
  assert.equal(typingSaid(['A', 'B', 'C', 'D']), 'Several people are typing…');
});

test('what is sent is drawn at once, never twice while on its way, and a refused one hands its words back', () => {
  const box = new Outbox();
  const one = box.add('hello')!;
  assert.equal(box.add('hello'), null, 'not twice while sending');
  assert.equal(box.list[0]!.state, 'sending');
  box.sent(one);
  assert.equal(box.list[0]!.state, 'sent');
  const two = box.add('fail me')!;
  assert.equal(box.refuse(two), 'fail me');
  assert.equal(box.list.length, 1);
});
