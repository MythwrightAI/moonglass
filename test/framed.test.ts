import { test } from 'node:test';
import assert from 'node:assert/strict';
import { framedPage, framePolicy, frameSaid, frameSandbox } from '../src/core/framed.ts';
import { withPaletteScript } from '../src/core/framepalette.ts';
import { withSizeScript } from '../src/core/preview.ts';

test('a script is written right before the last end of the body, whatever letters stand before it', () => {
  const said = '<meta name=palette content="a: --a">';
  // A tour's side is written at the page's start instead (decision 0229), held in `tour.test.ts`.
  for (const [name, write] of Object.entries({ withPaletteScript, withSizeScript })) {
    for (const [before, end] of [
      [`${said}<p>İstanbul İİİ</p>`, '</body></html>'],
      [`${said}<p>İ</p>`, '</BODY>'],
      [`${said}<p>İ</p></body><p>İ</p>`, '</Body>'],
    ] as const) {
      const out = write(before + end, 'host');
      assert.ok(out.startsWith(`${before}<script>`), `${name}: ${before}`);
      assert.ok(out.endsWith(`</script>${end}`), `${name}: ${end}`);
    }
    assert.ok(write(`${said}<p>İ</p>`, 'host').startsWith(`${said}<p>İ</p><script>`), `${name}: with no end, at the end`);
  }
});

test('a framed page may reach nothing over the network but the script addresses the app names', () => {
  const policy = framePolicy(['https://example.test/lib/', 'javascript:alert(1)', "https://x.test/ 'unsafe-eval'"]);
  assert.match(policy, /^default-src 'none'; script-src 'unsafe-inline' https:\/\/example\.test\/lib\/; style-src/);
  assert.doesNotMatch(policy, /javascript|unsafe-eval|x\.test/);
  assert.match(policy, /form-action 'none'; base-uri 'none'$/);
});

test('the policy is put ahead of the page, no quote in it ending the attribute', () => {
  const page = framedPage('<p>Hi</p>', 'a "b" & <c');
  assert.equal(page, '<!doctype html><meta http-equiv="Content-Security-Policy" content="a &quot;b&quot; &amp; &lt;c"><p>Hi</p>');
  assert.match(framedPage('<p>x</p>'), /default-src 'none'/);
});

test('a framed page is heard only as itself, saying it is ready or how tall it is, held between 40 and the tallest', () => {
  assert.equal(frameSaid({ view: 'other', ready: true }, 'p1', 400), null);
  assert.equal(frameSaid('ready', 'p1', 400), null);
  assert.equal(frameSaid({ view: 'p1', said: 'anything' }, 'p1', 400), null);
  assert.deepEqual(frameSaid({ view: 'p1', ready: true }, 'p1', 400), { ready: true, height: null });
  assert.deepEqual(frameSaid({ view: 'p1', height: 120.2 }, 'p1', 400), { ready: false, height: 121 });
  assert.deepEqual(frameSaid({ view: 'p1', height: 9000 }, 'p1', 400), { ready: false, height: 400 });
  assert.deepEqual(frameSaid({ view: 'p1', height: 3 }, 'p1', 400), { ready: false, height: 40 });
  assert.equal(frameSaid({ view: 'p1', height: Number.NaN }, 'p1', 400), null);
});

test('a frame holds its page with its scripts, and what the app lets beyond them, never its own origin', () => {
  assert.equal(frameSandbox(), 'allow-scripts');
  assert.equal(frameSandbox(['modals', 'forms']), 'allow-scripts allow-forms allow-modals');
  assert.equal(frameSandbox(['popups', 'same-origin', 'top-navigation']), 'allow-scripts allow-popups');
});
