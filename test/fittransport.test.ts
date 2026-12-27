import test from 'node:test';
import assert from 'node:assert/strict';
import { fitTransport } from '../src/core/fittransport.ts';

test('playback gives up length, speeds and place in order, including exact fits', () => {
  const parts = { fixed: 120, speeds: 160, button: 40, place: 60, length: 70 };
  for (const [room, form] of [[410,'all'],[409.5,'all'],[409.49,'short'],[409,'short'],[340,'short'],[339,'one'],[220,'one'],[219,'bare']] as const)
    assert.equal(fitTransport(room, parts), form);
});
