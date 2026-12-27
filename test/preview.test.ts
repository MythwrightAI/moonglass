import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Fitting, PreviewOption, Size } from '../src/core/preview.ts';
import { LOADING, loadAfter, previewOf, refitted, scaledInto, sizeHeard, sizeHello, sizeScript, towardsPreview, UNFITTED, withSizeScript, writtenPage } from '../src/core/preview.ts';

/** Plays a page whose height follows its width in a box, until what it says changes nothing. */
function played(box: Size, page: (room: Size) => Size): { fit: Fitting; turns: number } {
  let fit = UNFITTED;
  for (let turns = 0; turns < 20; turns += 1) {
    const room = fit.size ?? box;
    const next = refitted(fit, page(room), room);
    if (next === fit) return { fit, turns };
    fit = next;
  }
  return { fit, turns: 20 };
}

test('a page that fits its box fills it, and one that does not is laid out so that all of it is seen', () => {
  const box = { w: 600, h: 400 };
  assert.equal(played(box, (room) => ({ w: room.w, h: 300 })).fit.size, undefined);
  // Words that flow: as much of them however wide it is.
  const flowing = played(box, (room) => ({ w: room.w, h: Math.ceil(480_000 / room.w) }));
  assert.ok(flowing.fit.size!.h >= 480_000 / flowing.fit.size!.w - 1 && flowing.turns <= 6);
  assert.ok(flowing.fit.size!.w > box.w, 'wider as well as taller, so its words stay larger');
  // A page of a fixed height, and one wider than its box.
  const fixed = played(box, (room) => ({ w: room.w, h: 1600 }));
  assert.ok(fixed.fit.size!.h >= 1600);
  assert.deepEqual(played(box, (room) => ({ w: Math.max(900, room.w), h: 300 })).fit.size, { w: 900, h: 300 });
});

test('a page that grows with whatever room it is given stops being given more', () => {
  const grows = played({ w: 600, h: 400 }, (room) => ({ w: room.w, h: room.h + 200 }));
  assert.ok(grows.fit.tries <= 5);
});

test('a word from a room the page is no longer in is no news', () => {
  const box = { w: 600, h: 400 };
  const first = refitted(UNFITTED, { w: 600, h: 800 }, box);
  assert.equal(refitted(first, { w: 600, h: 800 }, box), first);
});

test('it is scaled whole into its box and centred, never larger than it is', () => {
  assert.deepEqual(scaledInto({ w: 720, h: 900 }, { w: 1440, h: 900 }), { by: 0.5, left: 0, top: 225 });
  assert.deepEqual(scaledInto({ w: 1000, h: 1000 }, { w: 100, h: 50 }), { by: 1, left: 450, top: 475 });
});

test('a size is heard only in the word and held to its shape; a frame with no room says nothing', () => {
  const said = { w: 'size', took: [600, 900], room: [600, 400] };
  assert.deepEqual(sizeHeard(said, 'w'), { took: { w: 600, h: 900 }, room: { w: 600, h: 400 }, screen: false });
  assert.equal(sizeHeard({ ...said, screen: true }, 'w')!.screen, true);
  for (const wrong of [null, 'size', { ...said, w: 'palette' }, { ...said, took: [600] }, { ...said, took: [600, Infinity] }, { ...said, took: [600, 1e9] }, { ...said, room: [0, 400] }, sizeHello('w')]) assert.equal(sizeHeard(wrong, 'w'), null);
  assert.equal(sizeHeard(said, 'other'), null);
});

test("the page's side as a script names nothing outside itself, and is written in before the body's end", () => {
  const script = sizeScript('w</script>', true);
  assert.match(script, /^<script>\(function bridgeSize\(word/);
  assert.ok(!script.slice(8, -9).includes('</script>'));
  assert.match(withSizeScript('<body><p>x</p></body>', 'w'), /<p>x<\/p><script>[\s\S]*, false\);<\/script><\/body>$/);
});

const page = (id: string) => ({ id, src: `./${id}` });
const options: PreviewOption[] = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B', page: page('b') }, { id: 'c', label: 'C', page: page('c') }];

test('what is previewed is the choice last looked at, else the last chosen, else the own page, else the first with one', () => {
  assert.deepEqual(previewOf(options, null, null, []), { page: page('b'), of: 'b' });
  assert.deepEqual(previewOf(options, page('own'), null, []), { page: page('own'), of: null });
  assert.deepEqual(previewOf(options, page('own'), null, ['c', 'b', 'a']), { page: page('b'), of: 'b' });
  assert.deepEqual(previewOf(options, null, 'c', ['b']), { page: page('c'), of: 'c' });
  // One with no page of its own: the question's, or what was resting.
  assert.deepEqual(previewOf(options, page('own'), 'a', ['b']), { page: page('own'), of: null });
  assert.deepEqual(previewOf(options, null, 'a', ['c']), { page: page('c'), of: 'c' });
  assert.deepEqual(previewOf(options, null, 'gone', ['c']), { page: page('c'), of: 'c' });
  assert.deepEqual(previewOf([], null, null, []), { page: null, of: null });
});

test('a pointer on its way to the preview looks at nothing it crosses', () => {
  assert.equal(towardsPreview(-9, 3, 'left'), true);
  assert.equal(towardsPreview(-3, 9, 'left'), false);
  assert.equal(towardsPreview(9, 3, 'left'), false);
  assert.equal(towardsPreview(2, -9, 'above'), true);
  assert.equal(towardsPreview(9, 2, 'right'), true);
});

test('a page not shown is asked for once more by itself, then said to have failed, and tried again by hand', () => {
  const again = loadAfter(LOADING, 'missed');
  assert.deepEqual(again, { state: 'loading', asked: 1, retried: true });
  const failed = loadAfter(again, 'missed');
  assert.equal(failed.state, 'failed');
  assert.deepEqual(loadAfter(failed, 'retry'), { state: 'loading', asked: 2, retried: false });
  const shown = loadAfter(again, 'shown');
  assert.equal(shown.state, 'shown');
  assert.equal(loadAfter(shown, 'missed'), shown);
  assert.equal(loadAfter(failed, 'shown').state, 'shown', 'one that comes late is shown still');
});

test('a page is written for its frame once, and again only when it, the word, the screen or the policy changes', () => {
  const html = '<meta name=palette content="a: --a"><p>x</p>';
  const first = writtenPage(undefined, html, 'host', undefined, undefined);
  assert.match(first.srcdoc, /^<!doctype html><meta http-equiv="Content-Security-Policy"[\s\S]*function bridgePalette[\s\S]*function bridgeSize/);
  assert.equal(writtenPage(first, html, 'host', undefined, undefined), first, 'nothing changed: what was made is kept');
  for (const [name, again] of Object.entries({
    html: writtenPage(first, `${html}y`, 'host', undefined, undefined),
    word: writtenPage(first, html, 'other', undefined, undefined),
    screen: writtenPage(first, html, 'host', true, undefined),
    policy: writtenPage(first, html, 'host', undefined, "default-src 'none'"),
  })) {
    assert.notEqual(again, first, name);
    assert.notEqual(again.srcdoc, first.srcdoc, name);
  }
});
