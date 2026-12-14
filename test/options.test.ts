import { test } from 'node:test';
import assert from 'node:assert/strict';
import { optionRenamed, optionTone, optionTyped, TONE_COLOURS } from '../src/core/options.ts';
import { tagTone } from '../src/core/tone.ts';

const options = [{ name: 'Open' }, { name: 'Shipped', colour: '3' }];

test('a new option is its name trimmed, never empty, too long or one the choice has in any case', () => {
  assert.equal(optionTyped(options, '  Held   back '), 'Held back');
  assert.equal(optionTyped(options, '   '), null);
  assert.equal(optionTyped(options, 'open'), null);
  assert.equal(optionTyped(options, 'x'.repeat(101)), null);
});

test('an option renamed takes a name no other option has; its own name again changes nothing', () => {
  assert.equal(optionRenamed(options, 'Open', 'Opened'), 'Opened');
  assert.equal(optionRenamed(options, 'Open', 'Open'), null);
  assert.equal(optionRenamed(options, 'Open', 'shipped'), null);
  assert.equal(optionRenamed(options, 'Open', 'OPEN'), 'OPEN');
});

test("an option wears its colour's tone, or the one its name comes to", () => {
  assert.equal(optionTone(options[1]!), 3);
  assert.equal(optionTone(options[0]!), tagTone('Open'));
  assert.equal(optionTone({ name: 'Late', colour: 'red' }, [{ id: 'red', name: 'Red', tone: 5 }]), 5);
  assert.equal(TONE_COLOURS.length, 9);
});
