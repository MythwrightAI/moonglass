// Canvases among a page's HTML, every one configured from one device (decision 0142): for the browser check
// `test/onedevice.mjs`, through `moonglassDemo.effects.layers`. A row of small canvases is laid over a strip that is
// half white and half black; each is configured premultiplied from one shared device and drawn half-transparent red,
// so what lies under it shows through (pink over the white, dark red over the black). Some are unconfigured, as a
// board's layers leaving sight would be, and configured again.

import { acquireDevice, shader } from '../src/gpu/index.ts';
import type { Device, SharedDevice } from '../src/gpu/index.ts';

/** Red at half alpha, premultiplied, on every rung. */
const tint = shader({
  name: 'tint',
  inputs: 0,
  uniforms: 0,
  wgsl: /* wgsl */ `
@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f {
  return vec4f(0.5, 0.0, 0.0, 0.5);
}`,
  glsl: `#version 300 es
precision highp float;
in vec2 uv;
out vec4 colour;
void main() {
  colour = vec4(0.5, 0.0, 0.0, 0.5);
}`,
  canvas2d: (pass) => {
    pass.ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
    pass.ctx.fillRect(0, 0, pass.width, pass.height);
  },
});

export interface LayersSaid {
  rung: string;
  reason: string;
  /** How many canvases are configured now. */
  configured: number;
  /** Whether every canvas's device is on the shared device (WebGPU's one GPUDevice; elsewhere each its own context). */
  oneDevice: boolean;
  /** The strip's box on the page, and each canvas's, in CSS pixels. */
  strip: { x: number; y: number; width: number; height: number };
  boxes: { x: number; y: number; width: number; height: number }[];
}

export interface LayersHook {
  open(count: number): Promise<LayersSaid>;
  /** Unconfigures the first `count` canvases. */
  leave(count: number): LayersSaid;
  /** Configures every canvas again and draws it; true where each was given back the device it had. */
  back(): { said: LayersSaid; same: boolean };
  close(): void;
}

export function layersHook(): LayersHook {
  let shared: SharedDevice | null = null;
  let strip: HTMLElement | null = null;
  let canvases: HTMLCanvasElement[] = [];
  let devices: Device[] = [];

  const draw = (device: Device) => {
    const box = device.canvas as HTMLCanvasElement;
    device.size(Math.round(box.clientWidth * devicePixelRatio), Math.round(box.clientHeight * devicePixelRatio));
    device.pass(tint, { into: 'screen' });
  };
  const said = (): LayersSaid => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    const raw = (one: Device) => (one.rung === 'webgpu' ? one.raw.device : null);
    return {
      rung: shared!.rung,
      reason: shared!.reason,
      configured: shared!.configured(),
      oneDevice: shared!.rung === 'webgpu' ? devices.every((one) => raw(one) === shared!.raw?.device) : devices.every((one) => one.rung === shared!.rung),
      strip: rect(strip!),
      boxes: canvases.map(rect),
    };
  };

  return {
    async open(count) {
      strip = document.createElement('div');
      strip.className = 'mg-layers-check';
      // Over everything, half white and half black, the canvases straddling the line between.
      strip.style.cssText = 'position:fixed;left:40px;top:40px;width:640px;height:80px;z-index:100000;display:flex;gap:8px;padding:20px 8px;box-sizing:border-box;background:linear-gradient(#ffffff 50%, #000000 50%);';
      document.body.append(strip);
      shared = await acquireDevice({ shaders: [tint] });
      canvases = Array.from({ length: count }, () => {
        const canvas = document.createElement('canvas');
        canvas.style.cssText = 'width:60px;height:40px;display:block;flex:none;';
        strip!.append(canvas);
        return canvas;
      });
      devices = canvases.map((canvas) => shared!.configure(canvas));
      devices.forEach(draw);
      return said();
    },
    leave(count) {
      devices.slice(0, count).forEach((one) => one.unconfigure());
      return said();
    },
    back() {
      const again = canvases.map((canvas) => shared!.configure(canvas));
      const same = again.every((one, i) => one === devices[i]);
      again.forEach(draw);
      return { said: said(), same };
    },
    close() {
      shared?.dispose();
      strip?.remove();
      shared = null;
      strip = null;
      canvases = [];
      devices = [];
    },
  };
}
