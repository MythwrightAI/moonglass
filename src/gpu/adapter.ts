import { propertyGrid } from '../core/props.ts';
import type { PropertyGrid } from '../core/props.ts';
import { missSaid } from './rungs.ts';
import type { Miss } from './rungs.ts';
import { requestGpuAdapter } from './webgpu.ts';
import type { WebGpuAsk } from './webgpu.ts';

const labels = {
  maxTextureDimension2D: '2D texture side (pixels)',
  maxBufferSize: 'Buffer (bytes)',
  maxStorageBufferBindingSize: 'Storage binding (bytes)',
  maxComputeWorkgroupStorageSize: 'Workgroup storage (bytes)',
  maxComputeInvocationsPerWorkgroup: 'Invocations per workgroup',
  maxComputeWorkgroupSizeX: 'Workgroup size X',
  maxComputeWorkgroupSizeY: 'Workgroup size Y',
  maxComputeWorkgroupSizeZ: 'Workgroup size Z',
  maxComputeWorkgroupsPerDimension: 'Workgroups per dimension',
};
type Limit = keyof typeof labels;
const keys = Object.keys(labels) as Limit[];

export type GpuAdapterInfo = {
  vendor: string;
  architecture: string;
  device: string;
  description: string;
  isFallbackAdapter: boolean | 'not said';
  limits: Partial<Record<Limit, number>>;
} | { miss: Omit<Miss, 'rung'>; reason: string };

/**
 * Ask which graphics card WebGPU offers and how large a texture, buffer or compute workgroup it allows.
 * Uses the device opener's power preference without opening a device or touching a canvas.
 * @part
 * @also GPU adapter vendor architecture fallback software renderer limits
 * @use const answer = await gpuAdapterInfo();
 * const grid = gpuAdapterGrid(answer);
 */
export async function gpuAdapterInfo(
  ask: Pick<WebGpuAsk, 'power'> = {},
  gpu = (globalThis.navigator as any)?.gpu,
): Promise<GpuAdapterInfo> {
  const got = await requestGpuAdapter(ask, gpu);
  if ('miss' in got) return { miss: got.miss, reason: missSaid(got.miss) };
  const adapter = got.opened;
  const info = adapter.info ?? {};
  const limits: Partial<Record<Limit, number>> = {};
  for (const key of keys) {
    const value = adapter.limits?.[key];
    if (typeof value === 'number') limits[key] = value;
  }
  return {
    vendor: info.vendor || 'not said',
    architecture: info.architecture || 'not said',
    device: info.device || 'not said',
    description: info.description || 'not said',
    isFallbackAdapter: info.isFallbackAdapter ?? adapter.isFallbackAdapter ?? 'not said',
    limits,
  };
}

/**
 * Show the WebGPU adapter and its limits as read-only settings, or the reason none was offered.
 * @part
 * @use const grid = gpuAdapterGrid(await gpuAdapterInfo());
 * <PropertyView grid={grid} />
 */
export function gpuAdapterGrid(answer: GpuAdapterInfo): PropertyGrid {
  return propertyGrid('WebGPU adapter', g => {
    if ('miss' in answer) return g.empty(answer.reason);
    g.read('Vendor', () => answer.vendor);
    g.read('Architecture', () => answer.architecture);
    g.read('Device', () => answer.device);
    g.read('Description', () => answer.description);
    const fallback = answer.isFallbackAdapter;
    g.read('Fallback adapter', () => fallback === 'not said' ? fallback : fallback ? 'Yes' : 'No');
    g.section('Limits');
    for (const key of keys) g.read(labels[key], () => answer.limits[key] ?? 'not said');
  });
}
