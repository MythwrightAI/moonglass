// canvas-mix: ways a board of frames could mix HTML and GPU-drawn layers (moonglass-11 and -59, docs/canvas-mix.md).
// One page, chosen by its address: ?way=a|b|c|d&rung=webgpu|webgl2|2d&frames=50&sizes=small|mixed&keep=1.
//
//   a  separate planes: one GPU canvas under the whole board, the HTML over it, never interleaved
//   b  a <canvas> for each GPU layer inside the frame's HTML, each with a context of its own (a device each on WebGPU)
//   c  the same canvases, all drawn by one device (WebGPU) or one context copied into each (WebGL2, `bitmaprenderer`);
//      a canvas is given its picture as it comes into sight and lets it go as it leaves (`keep=1`: kept once drawn)
//   d  a frame either web or art, never both: an art frame is one canvas, drawn as in c
//
// Each frame of a, b and c is mixed: an HTML card, a GPU layer, then an HTML caption over the layer. Every way draws
// only the layers in sight. A step's work is timed to when the GPU has done it: WebGPU's onSubmittedWorkDone, and on
// WebGL2 a read of one pixel after the last draw (gl.finish() returns before the work is done). The 2D canvas has no
// such fence, so its work is the calls alone. Any context lost is counted, with when and which, in every way. The page
// offers what run.mjs measures as phases (`window.phases`), and `capProbe()`. Plain JavaScript, no build, nothing
// fetched.

const asked = new URLSearchParams(location.search);
const way = asked.get('way') ?? 'c';
const rung = asked.get('rung') ?? 'webgpu';
const count = Number(asked.get('frames') ?? 50);
const sizes = asked.get('sizes') ?? 'mixed';
const keep = asked.get('keep') === '1';
const dpr = window.devicePixelRatio || 1;
const stage = document.getElementById('stage');
const world = document.getElementById('world');
const plane = document.getElementById('plane');
// A layer's picture is at most this many pixels a side; past it (a big frame zoomed far in) it is drawn smaller and
// scaled up, where FrameCanvas would draw only the part in sight.
const CAP = 4096;

// small: the first run's board (50 frames of 240 by 160 in rows of ten). mixed: frames of three sizes.
const BOARDS = {
  small: { sizes: [[240, 160]], row: 2600, gap: 20, pan: { steps: 60, dx: 8, dy: 0 } },
  mixed: { sizes: [[400, 300], [800, 600], [1280, 720]], row: 5760, gap: 20, pan: { steps: 90, dx: 16, dy: 4 } },
};
const BOARD = BOARDS[sizes];

/** The board as data: where each frame is, its kind, its art's box and hue. The same for every way. */
const frames = [];
{
  let x = 0;
  let y = 0;
  let tallest = 0;
  for (let i = 0; i < count; i += 1) {
    const [w, h] = BOARD.sizes[(i * 7 + Math.floor(i / 3)) % BOARD.sizes.length];
    if (x > 0 && x + w > BOARD.row) [x, y, tallest] = [0, y + tallest + BOARD.gap, 0];
    const kind = way === 'd' ? (i % 2 ? 'art' : 'web') : 'mixed';
    const art = kind === 'art' ? { x: 0, y: 0, w, h } : { x: 8, y: 52, w: w - 16, h: h - 88 };
    frames.push({ id: `f${i}`, i, x, y, w, h, kind, art, hue: ((i * 37) % 360) / 360 });
    x += w + BOARD.gap;
    tallest = Math.max(tallest, h);
  }
}
const view = { x: 20, y: 20, zoom: 1 };
const sight = () => [stage.clientWidth, stage.clientHeight];
const onScreen = (frame) => {
  const [sw, sh] = sight();
  const x = view.x + (frame.x + frame.art.x) * view.zoom;
  const y = view.y + (frame.y + frame.art.y) * view.zoom;
  return x + frame.art.w * view.zoom > 0 && y + frame.art.h * view.zoom > 0 && x < sw && y < sh;
};
/** The pixels a layer's picture wants at this zoom: CSS size by zoom by device ratio, at most CAP a side. */
const wanted = (frame) => {
  const w = frame.art.w * view.zoom * dpr;
  const h = frame.art.h * view.zoom * dpr;
  const s = Math.min(1, CAP / Math.max(w, h));
  return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
};

const WGSL = /* wgsl */ `
struct U { hue: f32, aspect: f32, t: f32, pad: f32 };
@group(0) @binding(0) var<uniform> u: U;
struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3))[i];
  return V(vec4f(p, 0, 1), vec2f((p.x + 1) / 2, (1 - p.y) / 2));
}
fn hued(h: f32) -> vec3f { return 0.5 + 0.5 * cos(6.2831 * (h + vec3f(0, 0.33, 0.67))); }
@fragment fn fs(v: V) -> @location(0) vec4f {
  var c = mix(hued(u.hue + u.t), hued(u.hue + u.t + 0.15), v.uv.y);
  let d = length((v.uv - 0.5) * vec2f(u.aspect, 1));
  if (d < 0.3) { c = mix(c, vec3f(1), 0.45); }
  return vec4f(c, 1);
}`;
const VERT = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); uv = vec2((p.x + 1.0) / 2.0, (1.0 - p.y) / 2.0); gl_Position = vec4(p, 0, 1); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 uv; uniform vec3 u; out vec4 colour;
vec3 hued(float h) { return 0.5 + 0.5 * cos(6.2831 * (h + vec3(0.0, 0.33, 0.67))); }
void main() { vec3 c = mix(hued(u.x + u.z), hued(u.x + u.z + 0.15), uv.y); float d = length((uv - 0.5) * vec2(u.y, 1.0)); if (d < 0.3) c = mix(c, vec3(1.0), 0.45); colour = vec4(c, 1.0); }`;

/** The art drawn on a 2D canvas: the same gradient and circle. */
function draw2d(context, hue, x, y, w, h) {
  const tone = (one) => `rgb(${[0, 0.33, 0.67].map((p) => Math.round(255 * (0.5 + 0.5 * Math.cos(6.2831 * (one + p))))).join(',')})`;
  const fill = context.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, tone(hue));
  fill.addColorStop(1, tone(hue + 0.15));
  context.fillStyle = fill;
  context.fillRect(x, y, w, h);
  context.fillStyle = 'rgba(255,255,255,0.45)';
  context.beginPath();
  context.arc(x + w / 2, y + h / 2, 0.3 * h, 0, Math.PI * 2);
  context.fill();
}

/** Every context lost, as it was heard: which, when, and why where it says. */
const losses = [];
const checks = [];
/** What the browser says it draws with: WebGPU's adapter, WebGL2's renderer. */
const drawnWith = {};
const heard = (what, why) => losses.push({ what, at: +performance.now().toFixed(1), why });
const watchGl = (target, gl, what) => {
  target.addEventListener('webglcontextlost', () => heard(what, 'webglcontextlost'));
  checks.push(() => !gl || gl.isContextLost());
};
const watchDevice = (device, what) => {
  let gone = false;
  device.lost.then((info) => ((gone = true), heard(what, info.message || info.reason)));
  checks.push(() => gone);
};

/** A WebGPU device with the art's pipeline, and a uniform slot a frame. */
async function gpuKit(what) {
  const adapter = await navigator.gpu.requestAdapter();
  const { vendor, architecture, description } = adapter.info ?? {};
  drawnWith.webgpu ??= [vendor, architecture, description].filter(Boolean).join(' ');
  const device = await adapter.requestDevice();
  watchDevice(device, what);
  const format = navigator.gpu.getPreferredCanvasFormat();
  const module = device.createShaderModule({ code: WGSL });
  const layout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } }] });
  const pipeline = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format }] }, primitive: { topology: 'triangle-list' } });
  const uniforms = device.createBuffer({ size: 256 * Math.max(1, count), usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const bind = device.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: uniforms, size: 16 } }] });
  return { device, format, pipeline, uniforms, bind };
}

/** A WebGL2 context with the art's program, watched for loss. */
function glKit(target, options, what) {
  const gl = target.getContext('webgl2', options);
  watchGl(target, gl, what);
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  drawnWith.webgl2 ??= info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const shader = (kind, text) => {
    const one = gl.createShader(kind);
    gl.shaderSource(one, text);
    gl.compileShader(one);
    return one;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  gl.useProgram(program);
  return { gl, at: gl.getUniformLocation(program, 'u') };
}
const glDraw = ({ gl, at }, hue, t, x, y, w, h) => {
  gl.viewport(x, y, w, h);
  gl.uniform3f(at, hue, w / h, t);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};
const pixel = new Uint8Array(4);
/** WebGL2's fence: a pixel read back waits for the context's work before it, where gl.finish() does not. */
const fenceGl = ({ gl }) => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);

/** Each frame's elements: the card, the GPU layer's canvas, the caption; or for d, one or the other. */
const layers = frames.map((frame) => {
  const box = document.createElement('div');
  box.className = 'frame';
  box.dataset.id = frame.id;
  Object.assign(box.style, { left: `${frame.x}px`, top: `${frame.y}px`, width: `${frame.w}px`, height: `${frame.h}px` });
  if (way === 'a') box.style.background = 'transparent';
  if (frame.kind !== 'art') {
    const card = document.createElement('div');
    card.className = 'card';
    card.textContent = `Frame ${frame.id}: a heading and words`;
    box.append(card);
  }
  let canvas = null;
  if (frame.kind !== 'web' && way !== 'a') {
    canvas = document.createElement('canvas');
    canvas.className = 'art';
    const { art } = frame;
    Object.assign(canvas.style, { left: `${art.x}px`, top: `${art.y}px`, width: `${art.w}px`, height: `${art.h}px` });
    box.append(canvas);
  }
  const caption = document.createElement('div');
  caption.className = 'caption';
  if (frame.kind === 'mixed') {
    const go = document.createElement('button');
    go.type = 'button';
    go.textContent = 'Go';
    caption.style.top = `${frame.art.y + frame.art.h - 24}px`;
    caption.append('Over the art ', go);
    box.append(caption);
  } else if (frame.kind === 'web') {
    const field = document.createElement('input');
    field.size = 8;
    field.value = 'words';
    caption.style.top = '60px';
    caption.append('A web frame ', field);
    box.append(caption);
  }
  world.append(box);
  return { frame, box, canvas, held: false, bw: 0, bh: 0 };
});
const byId = new Map(layers.map((one) => [one.frame.id, one]));

/**
 * What draws the art for the chosen way and rung. `frame({ stale, animate, t })` brings the layers in sight up to date
 * and resolves when the GPU has done it: a layer with no picture is drawn, one at another size redrawn unless `stale`
 * is 'keep' (a zoom under way scales the old picture), the first `animate` in sight drawn again at time `t`. Way a
 * redraws its whole plane every time. `layer(id)` draws one now and hands back what holds its picture, for an export.
 */
async function makePainter() {
  const arts = layers.filter((one) => one.canvas || way === 'a');
  if (way === 'a') return planePainter(arts);
  const virtual = (way === 'c' || way === 'd') && !keep;
  const kit = await rungKit(arts);
  const held = () => arts.reduce((sum, one) => sum + (one.held ? one.bw * one.bh * 4 : 0), 0);
  const frame = async ({ stale = 'redraw', animate = 0, t = 0 } = {}) => {
    const here = arts.filter((one) => onScreen(one.frame));
    if (virtual) for (const one of arts) if (one.held && !here.includes(one)) (kit.release(one), (one.held = false), (one.bw = one.bh = 0));
    const moving = new Set(here.slice(0, animate));
    const due = here.filter((one) => {
      if (moving.has(one) || !one.held) return true;
      const [w, h] = wanted(one.frame);
      return stale === 'redraw' && (w !== one.bw || h !== one.bh);
    });
    if (due.length) await kit.draw(due.map((one) => ({ one, t: moving.has(one) ? t : 0 })));
    for (const one of due) [one.held, one.bw, one.bh] = [true, ...wanted(one.frame)];
    peakHeld = Math.max(peakHeld, held());
    return { drawn: due.length, inSight: here.length };
  };
  const layer = (id) => {
    const one = byId.get(id);
    kit.draw([{ one, t: 0 }], true);
    [one.held, one.bw, one.bh] = [true, ...wanted(one.frame)];
    return one.canvas;
  };
  return { frame, layer, held };
}

/** Sizes a layer's canvas to its picture at this zoom. */
const sized = (one) => {
  const [w, h] = wanted(one.frame);
  if (one.canvas.width !== w || one.canvas.height !== h) [one.canvas.width, one.canvas.height] = [w, h];
  return [w, h];
};

/** b, c and d: each rung's way of drawing a list of layers, and of letting one's picture go. */
async function rungKit(arts) {
  if (rung === '2d') {
    for (const one of arts) one.context = one.canvas.getContext('2d');
    return {
      draw: (list) => {
        for (const { one, t } of list) draw2d(one.context, one.frame.hue + t, 0, 0, ...sized(one));
      },
      release: (one) => ([one.canvas.width, one.canvas.height] = [1, 1]),
    };
  }
  if (rung === 'webgpu') {
    const shared = way === 'b' ? null : await gpuKit('the device');
    for (const one of arts) {
      // A device each: an adapter gives one device and is then spent, so each asks for an adapter of its own.
      one.kit = shared ?? (await gpuKit(`${one.frame.id}'s device`));
      one.context = one.canvas.getContext('webgpu');
      if (way === 'b' || keep) configure(one);
    }
    return {
      draw: (list, now) => {
        const byDevice = new Map();
        for (const { one, t } of list) {
          const [w, h] = sized(one);
          if (!one.configured) configure(one);
          const slot = 256 * (shared ? one.frame.i : 0);
          one.kit.device.queue.writeBuffer(one.kit.uniforms, slot, new Float32Array([one.frame.hue, w / h, t, 0]));
          const encoder = byDevice.get(one.kit) ?? one.kit.device.createCommandEncoder();
          byDevice.set(one.kit, encoder);
          const pass = encoder.beginRenderPass({ colorAttachments: [{ view: one.context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] });
          pass.setPipeline(one.kit.pipeline);
          pass.setBindGroup(0, one.kit.bind, [slot]);
          pass.draw(3);
          pass.end();
        }
        const done = [...byDevice].map(([kit, encoder]) => (kit.device.queue.submit([encoder.finish()]), kit.device.queue.onSubmittedWorkDone()));
        return now ? undefined : Promise.all(done);
      },
      release: (one) => {
        one.context.unconfigure();
        one.configured = false;
        [one.canvas.width, one.canvas.height] = [1, 1];
      },
    };
  }
  // WebGL2.
  if (way === 'b') {
    for (const one of arts) one.kit = glKit(one.canvas, {}, `${one.frame.id}'s context`);
    return {
      draw: (list) => {
        for (const { one, t } of list) {
          if (!one.kit || one.kit.gl.isContextLost()) continue;
          glDraw(one.kit, one.frame.hue, t, 0, 0, ...sized(one));
          fenceGl(one.kit);
        }
      },
      release: () => {},
    };
  }
  // One context, off the page, its picture handed to each layer's canvas as a bitmap.
  const off = new OffscreenCanvas(1, 1);
  const kit = glKit(off, {}, 'the context off the page');
  for (const one of arts) one.bitmap = one.canvas.getContext('bitmaprenderer');
  return {
    draw: (list) => {
      list.forEach(({ one, t }, at) => {
        const [w, h] = wanted(one.frame);
        [off.width, off.height] = [w, h];
        glDraw(kit, one.frame.hue, t, 0, 0, w, h);
        // The queue runs in order: a read after the last draw waits for every draw before it.
        if (at === list.length - 1) fenceGl(kit);
        one.bitmap.transferFromImageBitmap(off.transferToImageBitmap());
      });
    },
    release: (one) => {
      one.bitmap.transferFromImageBitmap(null);
      [one.canvas.width, one.canvas.height] = [1, 1];
    },
  };
}

function configure(one) {
  one.context.configure({ device: one.kit.device, format: one.kit.format, alphaMode: 'premultiplied' });
  one.configured = true;
}

/** Way a: one plane under the board, every art layer in sight drawn in its place on it, every time. */
async function planePainter(arts) {
  plane.width = Math.round(plane.clientWidth * dpr);
  plane.height = Math.round(plane.clientHeight * dpr);
  const places = (animate, t) =>
    arts
      .filter((one) => onScreen(one.frame))
      .map((one, at) => {
        const { frame } = one;
        const x = Math.round((view.x + (frame.x + frame.art.x) * view.zoom) * dpr);
        const y = Math.round((view.y + (frame.y + frame.art.y) * view.zoom) * dpr);
        return { frame, x, y, w: Math.round(frame.art.w * view.zoom * dpr), h: Math.round(frame.art.h * view.zoom * dpr), t: at < animate ? t : 0 };
      });
  let all;
  if (rung === 'webgpu') {
    const kit = await gpuKit('the plane');
    const context = plane.getContext('webgpu');
    context.configure({ device: kit.device, format: kit.format, alphaMode: 'premultiplied' });
    all = (animate, t, now) => {
      const here = places(animate, t);
      here.forEach((one) => kit.device.queue.writeBuffer(kit.uniforms, 256 * one.frame.i, new Float32Array([one.frame.hue, one.w / one.h, one.t, 0])));
      const encoder = kit.device.createCommandEncoder();
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
      pass.setPipeline(kit.pipeline);
      for (const one of here) {
        const x = Math.max(0, one.x);
        const y = Math.max(0, one.y);
        const w = Math.min(plane.width, one.x + one.w) - x;
        const h = Math.min(plane.height, one.y + one.h) - y;
        if (w <= 0 || h <= 0) continue;
        pass.setViewport(one.x, one.y, one.w, one.h, 0, 1);
        pass.setScissorRect(x, y, w, h);
        pass.setBindGroup(0, kit.bind, [256 * one.frame.i]);
        pass.draw(3);
      }
      pass.end();
      kit.device.queue.submit([encoder.finish()]);
      return [here.length, now ? undefined : kit.device.queue.onSubmittedWorkDone()];
    };
  } else if (rung === 'webgl2') {
    const kit = glKit(plane, { premultipliedAlpha: true }, 'the plane');
    all = (animate, t) => {
      const { gl } = kit;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const here = places(animate, t);
      // GL counts y from the foot.
      for (const one of here) glDraw(kit, one.frame.hue, one.t, one.x, plane.height - one.y - one.h, one.w, one.h);
      fenceGl(kit);
      return [here.length];
    };
  } else {
    const context = plane.getContext('2d');
    all = (animate, t) => {
      context.clearRect(0, 0, plane.width, plane.height);
      const here = places(animate, t);
      for (const one of here) draw2d(context, one.frame.hue + one.t, one.x, one.y, one.w, one.h);
      return [here.length];
    };
  }
  return {
    frame: async ({ animate = 0, t = 0 } = {}) => {
      const [drawn, done] = all(animate, t);
      await done;
      return { drawn, inSight: drawn };
    },
    // The frame's art cut out of the plane in the task it was drawn in.
    layer: (id) => (all(0, 0, true), cropOf(byId.get(id).frame)),
    held: () => plane.width * plane.height * 4,
  };
}

/** A frame's art cut out of the plane (way a), as a canvas of its own. */
function cropOf(frame) {
  const { art } = frame;
  const out = document.createElement('canvas');
  [out.width, out.height] = [Math.round(art.w * dpr), Math.round(art.h * dpr)];
  out.getContext('2d').drawImage(plane, (view.x + (frame.x + art.x) * view.zoom) * dpr, (view.y + (frame.y + art.y) * view.zoom) * dpr, art.w * view.zoom * dpr, art.h * view.zoom * dpr, 0, 0, out.width, out.height);
  return out;
}

const place = () => (world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`);
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
const rest = (ms) => new Promise((done) => setTimeout(done, ms));
const stat = (list) => {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return { median: +at(0.5).toFixed(2), p95: +at(0.95).toFixed(2), most: +sorted.at(-1).toFixed(2) };
};
/** Zooms by `by` about a point of the window, keeping the board under it still. */
const zoomAbout = (by, px, py) => {
  view.x = px - (px - view.x) * by;
  view.y = py - (py - view.y) * by;
  view.zoom *= by;
};

/** `n` steps, one a frame: each step's work to the GPU's done, the gaps between frames, and the layers drawn. */
async function steps(n, step) {
  const work = [];
  const gaps = [];
  let drawn = 0;
  let most = 0;
  let last = await nextFrame();
  for (let i = 0; i < n; i += 1) {
    const began = performance.now();
    const said = await step(i);
    work.push(performance.now() - began);
    drawn += said.drawn;
    most = Math.max(most, said.inSight);
    const now = await nextFrame();
    gaps.push(now - last);
    last = now;
  }
  return { work: stat(work), gaps: stat(gaps), drawn, inSightMost: most };
}

let painter = null;
/** The most pixels the layers' pictures held at once (way a: its plane). */
let peakHeld = 0;
const home = async () => {
  Object.assign(view, { x: 20, y: 20, zoom: 1 });
  place();
  await painter.frame();
  await nextFrame();
};
/** Where the board is now: contexts lost, the pixels held in layers' pictures, the layers in sight. */
const state = () => {
  const lostNow = checks.filter((one) => one()).length;
  return { lostNow, lost: losses.length, losses: losses.slice(0, 5), heldMB: +(painter.held() / 2 ** 20).toFixed(1), peakHeldMB: +(Math.max(peakHeld, painter.held()) / 2 ** 20).toFixed(1), inSight: frames.filter(onScreen).length, drawnWith };
};

window.phases = {
  /** The display's own frame time, at rest: the median gap of 30 frames. */
  interval: async () => {
    const gaps = [];
    let last = await nextFrame();
    for (let i = 0; i < 30; i += 1) gaps.push(-last + (last = await nextFrame()));
    return stat(gaps).median;
  },
  /** A pan from home: way a redraws its plane each step; the others draw only layers coming into sight. */
  pan: async () => {
    await home();
    const { steps: n, dx, dy } = BOARD.pan;
    return steps(n, () => {
      view.x -= dx;
      view.y -= dy;
      place();
      return painter.frame();
    });
  },
  /** The first run's zoom, now like for like: 60 steps of 1 % in then out, every layer in sight redrawn at its size. */
  zoomLive: async () => {
    await home();
    return steps(60, (i) => {
      zoomAbout(i < 30 ? 1.01 : 1 / 1.01, 600, 300);
      place();
      return painter.frame();
    });
  },
  /**
   * A zoom as a person makes one, 1x to 0.25x, to 4x, to 0.5x, 45 steps a leg, about a frame's art. While it moves the
   * canvases keep their pictures, scaled (a layer coming into sight with none is drawn); 150 ms after a leg ends the
   * layers in sight are drawn again at their size, and that settle's work and its worst frame gap are its hitch.
   */
  gesture: async () => {
    const anchor = frames[Math.min(count - 1, 10)];
    const [sw, sh] = sight();
    const cx = anchor.x + anchor.art.x + anchor.art.w / 2;
    const cy = anchor.y + anchor.art.y + anchor.art.h / 2;
    Object.assign(view, { zoom: 1, x: sw / 2 - cx, y: sh / 2 - cy });
    place();
    await painter.frame();
    const legs = [];
    for (const to of [0.25, 4, 0.5]) {
      const by = (to / view.zoom) ** (1 / 45);
      const moving = await steps(45, () => {
        zoomAbout(by, sw / 2, sh / 2);
        place();
        return painter.frame({ stale: 'keep' });
      });
      await rest(150);
      let last = await nextFrame();
      const began = performance.now();
      const settled = await painter.frame();
      const work = performance.now() - began;
      const gaps = [];
      for (let i = 0; i < 6; i += 1) gaps.push(-last + (last = await nextFrame()));
      legs.push({ to, moving, settle: { work: +work.toFixed(2), hitch: +Math.max(...gaps).toFixed(2), drawn: settled.drawn, inSight: settled.inSight } });
    }
    const worst = legs.reduce((a, b) => (b.settle.hitch > a.settle.hitch ? b : a));
    return { legs, settleWorst: { to: worst.to, ...worst.settle }, ...state() };
  },
  /** `n` layers drawn again every frame at 0.25x while the board pans slowly, 120 frames. */
  animate: async (n) => {
    Object.assign(view, { x: 0, y: 0, zoom: 0.25 });
    place();
    await painter.frame();
    await nextFrame();
    const animated = Math.min(n, frames.filter(onScreen).length);
    const ran = await steps(120, (i) => {
      view.x -= 2;
      place();
      return painter.frame({ animate: n, t: i / 60 });
    });
    return { asked: n, animated, ...ran };
  },
  /**
   * Every part of the board seen once at 1x, a window at a time, one step a frame: way c lets each picture go as it
   * leaves, kept c holds every one it drew, so what the pictures hold after it is the board's whole at 1x.
   */
  tour: async () => {
    const [sw, sh] = sight();
    const wide = Math.max(...frames.map((one) => one.x + one.w));
    const tall = Math.max(...frames.map((one) => one.y + one.h));
    const places = [];
    for (let y = 0; y < tall; y += sh) for (let x = 0; x < wide; x += sw) places.push([x, y]);
    const ran = await steps(places.length, (i) => {
      Object.assign(view, { zoom: 1, x: 20 - places[i][0], y: 20 - places[i][1] });
      place();
      return painter.frame();
    });
    return { windows: places.length, ...ran, heldMB: +(painter.held() / 2 ** 20).toFixed(1) };
  },
  /** Choosing through the page's own hit test: a point on a web part and one on art, and the frame each finds. */
  hit: async () => {
    await home();
    const found = (frame, dx, dy) => document.elementFromPoint(view.x + (frame.x + dx) * view.zoom, view.y + (frame.y + dy) * view.zoom)?.closest('.frame')?.dataset.id === frame.id;
    const web = frames.find((one) => one.kind !== 'art');
    const art = frames.find((one) => one.kind !== 'web');
    return { web: found(web, 20, 20), art: found(art, art.art.x + 30, art.art.y + 8) };
  },
  /** One frame as a picture: its HTML through an SVG's foreignObject with its art put in as an image, in its order. */
  export: async () => {
    await home();
    const frame = frames.find((one) => one.kind === 'mixed') ?? frames.find((one) => one.kind === 'art');
    const began = performance.now();
    let artUrl = null;
    try {
      // A GPU canvas is read in the task it was drawn in: drawn again just now for that.
      artUrl = painter.layer(frame.id).toDataURL('image/png');
    } catch (error) {
      return { ok: false, why: `art: ${error.message}` };
    }
    const clone = byId.get(frame.id).box.cloneNode(true);
    Object.assign(clone.style, { left: '0px', top: '0px', background: '#1a1f2e' });
    const { art } = frame;
    const img = document.createElement('img');
    img.src = artUrl;
    Object.assign(img.style, { position: 'absolute', left: `${art.x}px`, top: `${art.y}px`, width: `${art.w}px`, height: `${art.h}px` });
    const old = clone.querySelector('canvas.art');
    if (old) old.replaceWith(img);
    else clone.insertBefore(img, clone.querySelector('.caption'));
    const style = [...document.styleSheets[0].cssRules].map((rule) => rule.cssText).join('\n');
    const xhtml = new XMLSerializer().serializeToString(clone);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${frame.w}" height="${frame.h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${frame.w}px;height:${frame.h}px;font:13px/1.4 system-ui,sans-serif;color:#e8ebf4"><style>${style}</style>${xhtml}</div></foreignObject></svg>`;
    const picture = new Image();
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await picture.decode();
    const out = document.createElement('canvas');
    [out.width, out.height] = [frame.w, frame.h];
    const pen = out.getContext('2d');
    pen.drawImage(picture, 0, 0);
    let png = null;
    try {
      png = out.toDataURL('image/png');
    } catch (error) {
      return { ok: false, why: `tainted: ${error.message}`, ms: performance.now() - began };
    }
    // What the art is there, drawn alone on a 2D canvas: the picture holds the art where the art's own colour is.
    const alone = document.createElement('canvas');
    [alone.width, alone.height] = [art.w, art.h];
    draw2d(alone.getContext('2d'), frame.hue, 0, 0, art.w, art.h);
    const expected = [...alone.getContext('2d').getImageData(art.w - 10, 4, 1, 1).data];
    const artPixel = [...pen.getImageData(art.x + art.w - 10, art.y + 4, 1, 1).data];
    const ok = artPixel.every((one, at) => Math.abs(one - expected[at]) <= 12);
    return { ok, ms: +(performance.now() - began).toFixed(1), bytes: png.length, artPixel, expected, why: ok ? undefined : 'the art is not in the picture' };
  },
  state: async () => state(),
};

/** Contexts made one by one, each drawn once: how many are lost, and the first lost. */
window.capProbe = async (how, most = 64) => {
  const made = [];
  let failed = 0;
  const sharedDevice = how === 'webgpu-shared' ? await (await navigator.gpu.requestAdapter()).requestDevice() : null;
  for (let i = 0; i < most; i += 1) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [16, 16];
    document.body.append(canvas);
    try {
      if (how === 'webgl2') {
        const gl = canvas.getContext('webgl2');
        if (!gl) failed += 1;
        else {
          gl.clearColor(1, 0, 0, 1);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
        made.push(() => !gl || gl.isContextLost());
      } else if (how === 'webgpu-each' || how === 'webgpu-shared') {
        const device = sharedDevice ?? (await (await navigator.gpu.requestAdapter()).requestDevice());
        let gone = false;
        device.lost.then(() => (gone = true));
        const context = canvas.getContext('webgpu');
        context.configure({ device, format: navigator.gpu.getPreferredCanvasFormat() });
        const encoder = device.createCommandEncoder();
        encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [1, 0, 0, 1], storeOp: 'store' }] }).end();
        device.queue.submit([encoder.finish()]);
        made.push(() => gone);
      } else {
        canvas.getContext('2d').fillRect(0, 0, 4, 4);
        made.push(() => false);
      }
    } catch {
      failed += 1;
      made.push(() => true);
    }
    await nextFrame();
  }
  await nextFrame();
  await nextFrame();
  const goneNow = made.map((one) => one());
  const first = goneNow.indexOf(true);
  return { made: most, lost: goneNow.filter(Boolean).length, firstLost: first < 0 ? null : first, failed };
};

const began = performance.now();
try {
  painter = await makePainter();
  place();
  await painter.frame();
  document.body.dataset.openMs = (performance.now() - began).toFixed(1);
  document.body.dataset.ready = 'yes';
} catch (error) {
  // Said at once (b on WebGPU runs out of memory making devices), so a run fails on it rather than waiting.
  document.body.dataset.failed = error.message;
  document.body.dataset.ready = 'failed';
}
