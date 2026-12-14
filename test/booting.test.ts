import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOOTING_GOES, BOOTING_GOES_STILL, bootingLinesSheet, goesIn } from '../src/core/booting.ts';

test('a screen goes in the share of the fade it had come, shorter where less motion is asked for', () => {
  assert.equal(goesIn(1, false), BOOTING_GOES);
  assert.equal(goesIn(0.5, false), Math.round(BOOTING_GOES / 2));
  assert.equal(goesIn(1, true), BOOTING_GOES_STILL);
  assert.equal(goesIn(2, false), BOOTING_GOES);
  assert.equal(goesIn(-1, false), 0);
});

test('lines under the mark are shown in turn for as many as there are; one stays, none says nothing', () => {
  assert.equal(bootingLinesSheet(0), '');
  assert.equal(bootingLinesSheet(1), '.mg-booting-lines>span{opacity:1}');
  const three = bootingLinesSheet(3, 2400, 300);
  assert.match(three, /animation:mg-booting-line 7200ms linear infinite/);
  assert.match(three, /animation-delay:calc\(var\(--n\) \* 2400ms\)/);
  assert.match(three, /4\.167%\{opacity:1\}29\.167%\{opacity:1\}33\.333%,100%\{opacity:0\}/);
});

test("the demo's page says the sheet its three lines are worked out to", () => {
  const page = readFileSync(new URL('../demo/index.html', import.meta.url), 'utf8');
  assert.ok(page.includes(bootingLinesSheet(3)));
  assert.equal((page.match(/<span style="--n: \d">/g) ?? []).length, 3);
});
