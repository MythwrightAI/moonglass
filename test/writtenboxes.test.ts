// The boxes a card, a comment and a reply are written in, as the classic client draws them (moonglass-210): what the sheets and the
// parts say. How they look is test/detailsbox.mjs's, test/cardcomments.mjs's and test/discussion.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name: string) => readFileSync(join(import.meta.dirname, '..', name), 'utf8');
const sheet = read('src/styles/replies.css').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string) => [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, one]) => one!.trim() === selector)?.[2] ?? '';

test('a reply’s button is at half its strength until there is something to send', () => {
  assert.match(rule(".mg-reply-box-acts > button[type='submit']:disabled"), /opacity:\s*0\.5/);
});

test('the emoji is in the box’s corner, round so that the corner is still dragged by, and the words keep clear of it', () => {
  const face = rule('.mg-reply-tool.mg-reply-face');
  for (const one of [/position:\s*absolute/, /right:\s*4px/, /bottom:\s*4px/, /border-radius:\s*var\(--mg-radius-round\)/]) assert.match(face, one);
  assert.match(rule('.mg-reply-field[data-emoji] > textarea'), /padding-right:\s*30px/);
});

test('a reply’s time says whose clock it is on where the app says no time of its own', () => {
  const replies = read('src/preact/replies.tsx');
  assert.match(replies, /timeSaidIn\(at, clock\)/);
  assert.doesNotMatch(replies, /messageTime/);
});
