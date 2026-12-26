import assert from 'node:assert/strict';
import test from 'node:test';
import * as gpu from '../src/gpu/index.ts';
import { rowsOf } from '../src/core/props.ts';

const offered = (adapter: object | null) => ({ requestAdapter: async () => adapter });
const info = { vendor: 'Maker', architecture: 'Family', device: 'Model', description: 'Card', isFallbackAdapter: false };
const limits = {
  maxTextureDimension2D: 8192, maxBufferSize: 268435456, maxStorageBufferBindingSize: 134217728,
  maxComputeWorkgroupStorageSize: 16384, maxComputeInvocationsPerWorkgroup: 256,
  maxComputeWorkgroupSizeX: 256, maxComputeWorkgroupSizeY: 256, maxComputeWorkgroupSizeZ: 64,
  maxComputeWorkgroupsPerDimension: 65535,
};

for (const [scenario, kind, browser] of [['missing', 'no-api', null], ['null', 'no-adapter', offered(null)],
  ['rejected', 'no-adapter', { requestAdapter: async () => { throw Error('refused'); } }]] as const) {
  test(`An adapter miss says why (${kind}, ${scenario}).`, async () => {
    const answer = await gpu.gpuAdapterInfo({}, browser);
    const reason = gpu.missSaid({ kind });
    assert.deepEqual(answer, { miss: { kind }, reason });
    assert.deepEqual(rowsOf(gpu.gpuAdapterGrid(answer)), [{ kind: 'empty', label: reason }]);
  });
}

test('The adapter gives plain facts and limits, including those inherited from a browser prototype.', async () => {
  const answer = await gpu.gpuAdapterInfo({ power: 'low-power' }, {
    async requestAdapter(options: unknown) {
      assert.deepEqual(options, { powerPreference: 'low-power' });
      return { info: Object.create(info), limits: Object.create(limits) };
    },
  });
  assert.deepEqual(answer, { ...info, limits });
  const rows = rowsOf(gpu.gpuAdapterGrid(answer));
  assert.ok(rows.some(row => row.kind === 'read' && row.label === 'Fallback adapter' && row.value === 'No'));
  assert.ok(rows.some(row => row.kind === 'read' && row.value === '8192'));
});

test('A fallback adapter can say so on its info or directly.', async () => {
  for (const adapter of [{ info: { isFallbackAdapter: true } }, { isFallbackAdapter: true }]) {
    const answer = await gpu.gpuAdapterInfo({}, offered(adapter));
    assert.ok(!('miss' in answer) && answer.isFallbackAdapter === true);
  }
});

test('Absent info and empty strings leave facts unknown and still report limits.', async () => {
  for (const adapter of [{ limits }, { limits, info: { vendor: '', device: '', architecture: '', description: '' } }]) {
    const answer = await gpu.gpuAdapterInfo({}, offered(adapter));
    assert.deepEqual(answer, { vendor: 'not said', device: 'not said', architecture: 'not said',
      description: 'not said', isFallbackAdapter: 'not said', limits });
  }
});

test('Reading the default high-performance adapter never requests a device.', async () => {
  let calls = 0;
  const answer = await gpu.gpuAdapterInfo({}, {
    async requestAdapter(options: unknown) {
      assert.deepEqual(options, { powerPreference: 'high-performance' });
      return { requestDevice() { calls++; } };
    },
  });
  assert.ok(!('miss' in answer));
  assert.equal(calls, 0);
});
