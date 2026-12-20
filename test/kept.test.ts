import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keptStore, type KeptStream } from '../src/core/kept.ts';

test('a server can echo every write to every window and only the other windows hear it, until they stop', () => {
  const values = new Map<string, string>();
  const listeners = new Set<Parameters<KeptStream['listen']>[0]>();
  const stream: KeptStream = {
    read: key => values.get(key) ?? null,
    write(key, value, from) {
      values.set(key, value);
      for (const heard of listeners) heard(key, value, from);
    },
    listen: heard => (listeners.add(heard), () => void listeners.delete(heard)),
  };
  const a = keptStore(stream), b = keptStore(stream);
  const changes: string[] = [];
  const stop = a.listen((key, value) => changes.push(key + '=' + value));
  a.write('one', 'local');
  b.write('one', 'same page');
  stream.write('two', 'remote', 'other window');
  assert.equal(a.read('two'), 'remote');
  stop();
  stream.write('two', 'later', 'other window');
  assert.deepEqual(changes, ['two=remote']);
  assert.equal(listeners.size, 0);
});

test('without storage the page keeps its own work quietly', () => {
  const kept = keptStore();
  const stop = kept.listen(() => assert.fail('heard a local write'));
  kept.write('one', 'mine');
  assert.equal(kept.read('one'), 'mine');
  assert.equal(kept.lasting, false);
  stop();
});
