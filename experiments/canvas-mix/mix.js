// canvas-mix: four ways a board of frames could mix HTML and GPU-drawn layers (moonglass-11, docs/canvas-mix.md).
// One page, chosen by its address: ?way=a|b|c|d&rung=webgpu|webgl2|2d&frames=50.
//
//   a  separate planes: one GPU canvas under the whole board, the HTML over it, never interleaved
//   b  a <canvas> for each GPU layer inside the frame's HTML, each with a context of its own (a device each on WebGPU)
//   c  the same canvases, all drawn by one device (WebGPU) or one context copied into each (WebGL2, `bitmaprenderer`)
//   d  a frame either web or art, never both: an art frame is one canvas, drawn as in c
//
// Each frame of a, b and c is mixed: an HTML card, a GPU layer, then an HTML caption over the layer. The page offers
// what run.mjs measures: `bench()` (pan and zoom), `capProbe()` (contexts until one is lost), `hitProbe()` (choosing
// either kind through the page's own hit test), `exportProbe()` (one mixed frame as a picture). Plain JavaScript, no
// build, nothing fetched.

const asked = new URLSearchParams(location.search);
const way = asked.get('way') ?? 'b';
const rung = asked.get('rung') ?? 'webgpu';
const count = Number(asked.get('frames') ?? 50);
const dpr = window.devicePixelRatio || 1;
const world = document.getElementById('world');
const plane = document.getElementById('plane');

/** The board as data: where each frame is, its kind and its art's hue. The same for every way. */
const frames = Array.from({ length: count }, (_, i) => ({ id: `f${i}`, x: (i % 10) * 260, y: Math.floor(i / 10) * 180, w: 240, h: 160, kind: way === 'd' ? (i % 2 ? 'art' : 'web') : 'mixed', hue: ((i * 37) % 360) / 360 }));
const view = { x: 20, y: 20, zoom: 1 };
const ART = { x: 8, y: 52, w: 224, h: 72 };
const artBox = (frame) => (frame.kind === 'art' ? { x: 0, y: 0, w: frame.w, h: frame.h } : ART);

const WGSL = /* wgsl */ `
struct U { hue: f32, aspect: f32, pad0: f32, pad1: f32 };
@group(0) @binding(0) var<uniform> u: U;
struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3))[i];
  return V(vec4f(p, 0, 1), vec2f((p.x + 1) / 2, (1 - p.y) / 2));
}
fn hued(h: f32) -> vec3f { return 0.5 + 0.5 * cos(6.2831 * (h + vec3f(0, 0.33, 0.67))); }
@fragment fn fs(v: V) -> @location(0) vec4f {
  var c = mix(hued(u.hue), hued(u.hue + 0.15), v.uv.y);
  let d = length((v.uv - 0.5) * vec2f(u.aspect, 1));
  if (d < 0.3) { c = mix(c, vec3f(1), 0.45); }
  return vec4f(c, 1);
}`;
const VERT = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); uv = vec2((p.x + 1.0) / 2.0, (1.0 - p.y) / 2.0); gl_Position = vec4(p, 0, 1); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 uv; uniform vec2 u; out vec4 colour;
vec3 hued(float h) { return 0.5 + 0.5 * cos(6.2831 * (h + vec3(0.0, 0.33, 0.67))); }
void main() { vec3 c = mix(hued(u.x), hued(u.x + 0.15), uv.y); float d = length((uv - 0.5) * vec2(u.y, 1.0)); if (d < 0.3) c = mix(c, vec3(1.0), 0.45); colour = vec4(c, 1.0); }`;

/** The art drawn on a 2D canvas: the same gradient and circle. */
function draw2d(context, hue, x, y, w, h) {
  const tone = (one) => {
    const k = [0, 0.33, 0.67].map((p) => Math.round(255 * (0.5 + 0.5 * Math.cos(6.2831 * (one + p)))));
    return `rgb(${k.join(',')})`;
  };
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

/** A WebGPU device with the art's pipeline, and a uniform slot a frame. */
async function gpuKit(device) {
  const format = navigator.gpu.getPreferredCanvasFormat();
  const module = device.createShaderModule({ code: WGSL });
  const layout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } }] });
  const pipeline = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format }] }, primitive: { topology: 'triangle-list' } });
  const uniforms = device.createBuffer({ size: 256 * Math.max(1, count), usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const bind = device.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: uniforms, size: 16 } }] });
  return { device, format, pipeline, uniforms, bind };
}

/** A WebGL2 context with the art's program. */
function glKit(gl) {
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

const glDraw = ({ gl, at }, hue, x, y, w, h) => {
  gl.viewport(x, y, w, h);
  gl.uniform2f(at, hue, w / h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

/** Each frame's elements: the card, the GPU layer's canvas, the caption; or for d, one or the other. */
const layers = new Map();
for (const frame of frames) {
  const box = document.createElement('div');
  box.className = 'frame';
  box.dataset.id = frame.id;
  box.style.left = `${frame.x}px`;
  box.style.top = `${frame.y}px`;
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
    const art = artBox(frame);
    Object.assign(canvas.style, { left: `${art.x}px`, top: `${art.y}px`, width: `${art.w}px`, height: `${art.h}px` });
    box.append(canvas);
  }
  if (frame.kind === 'mixed') {
    const caption = document.createElement('div');
    caption.className = 'caption';
    const go = document.createElement('button');
    go.type = 'button';
    go.textContent = 'Go';
    caption.append('Over the art ', go);
    box.append(caption);
  }
  if (frame.kind === 'web') {
    const caption = document.createElement('div');
    caption.className = 'caption';
    caption.style.top = '60px';
    const field = document.createElement('input');
    field.size = 8;
    field.value = 'words';
    caption.append('A web frame ', field);
    box.append(caption);
  }
  world.append(box);
  layers.set(frame.id, { box, canvas });
}

/** What draws the art for the chosen way and rung: `drawAll()` after the view changed, `drawOne(id)` one layer now. */
let painter = null;
let lost = 0;
async function makePainter() {
  const arts = frames.filter((frame) => frame.kind !== 'web');
  const sized = (canvas, frame) => {
    const art = artBox(frame);
    const w = Math.max(1, Math.round(art.w * view.zoom * dpr));
    const h = Math.max(1, Math.round(art.h * view.zoom * dpr));
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    return [w, h];
  };
  if (way === 'a') {
    // One plane under the board: every art layer drawn in its place on it, those off the window left out.
    const resize = () => {
      plane.width = Math.round(plane.clientWidth * dpr);
      plane.height = Math.round(plane.clientHeight * dpr);
    };
    resize();
    const places = () =>
      arts
        .map((frame) => {
          const art = artBox(frame);
          const x = (view.x + (frame.x + art.x) * view.zoom) * dpr;
          const y = (view.y + (frame.y + art.y) * view.zoom) * dpr;
          return { frame, x: Math.round(x), y: Math.round(y), w: Math.round(art.w * view.zoom * dpr), h: Math.round(art.h * view.zoom * dpr) };
        })
        .filter((one) => one.x + one.w > 0 && one.y + one.h > 0 && one.x < plane.width && one.y < plane.height);
    if (rung === 'webgpu') {
      const kit = await gpuKit(await (await navigator.gpu.requestAdapter()).requestDevice());
      const context = plane.getContext('webgpu');
      context.configure({ device: kit.device, format: kit.format, alphaMode: 'premultiplied' });
      const all = () => {
        const here = places();
        here.forEach((one, i) => kit.device.queue.writeBuffer(kit.uniforms, 256 * i, new Float32Array([one.frame.hue, one.w / one.h, 0, 0])));
        const encoder = kit.device.createCommandEncoder();
        const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
        pass.setPipeline(kit.pipeline);
        here.forEach((one, i) => {
          const x = Math.max(0, one.x);
          const y = Math.max(0, one.y);
          const w = Math.min(plane.width, one.x + one.w) - x;
          const h = Math.min(plane.height, one.y + one.h) - y;
          if (w <= 0 || h <= 0) return;
          pass.setViewport(one.x, one.y, one.w, one.h, 0, 1);
          pass.setScissorRect(x, y, w, h);
          pass.setBindGroup(0, kit.bind, [256 * i]);
          pass.draw(3);
        });
        pass.end();
        kit.device.queue.submit([encoder.finish()]);
        return kit.device.queue.onSubmittedWorkDone();
      };
      return { drawAll: all, pan: all, crop: (id) => (all(), cropOf(id)) };
    }
    if (rung === 'webgl2') {
      // Kept after it is shown, so a frame's art can be cut out of it later (an export).
      const kit = glKit(plane.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true }));
      const all = () => {
        const { gl } = kit;
        gl.disable(gl.SCISSOR_TEST);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // GL counts y from the foot.
        for (const one of places()) glDraw(kit, one.frame.hue, one.x, plane.height - one.y - one.h, one.w, one.h);
        gl.finish();
      };
      return { drawAll: all, pan: all, crop: (id) => (all(), cropOf(id)) };
    }
    const context = plane.getContext('2d');
    const all = () => {
      context.clearRect(0, 0, plane.width, plane.height);
      for (const one of places()) draw2d(context, one.frame.hue, one.x, one.y, one.w, one.h);
    };
    return { drawAll: all, pan: all, crop: (id) => (all(), cropOf(id)) };
  }
  // b, c and d: a canvas a layer, inside its frame. A pan moves them with the page and draws nothing.
  const canvases = arts.map((frame) => ({ frame, canvas: layers.get(frame.id).canvas }));
  if (rung === '2d') {
    const each = canvases.map((one) => ({ ...one, context: one.canvas.getContext('2d') }));
    const drawOne = (one) => {
      const [w, h] = sized(one.canvas, one.frame);
      draw2d(one.context, one.frame.hue, 0, 0, w, h);
    };
    return { drawAll: () => each.forEach(drawOne), pan: () => {}, layer: (id) => (drawOne(each.find((one) => one.frame.id === id)), each.find((one) => one.frame.id === id).canvas) };
  }
  if (rung === 'webgpu') {
    const adapter = await navigator.gpu.requestAdapter();
    const shared = way === 'b' ? null : await gpuKit(await adapter.requestDevice());
    const each = [];
    for (const one of canvases) {
      // A device each: an adapter gives one device and is then spent, so each asks for an adapter of its own.
      const kit = shared ?? (await gpuKit(await (await navigator.gpu.requestAdapter()).requestDevice()));
      kit.device.lost.then(() => (lost += 1));
      const context = one.canvas.getContext('webgpu');
      context.configure({ device: kit.device, format: kit.format, alphaMode: 'premultiplied' });
      each.push({ ...one, kit, context });
    }
    const drawSome = (some) => {
      const byDevice = new Map();
      some.forEach((one, i) => {
        const [w, h] = sized(one.canvas, one.frame);
        one.kit.device.queue.writeBuffer(one.kit.uniforms, 256 * (shared ? i : 0), new Float32Array([one.frame.hue, w / h, 0, 0]));
        const encoder = byDevice.get(one.kit) ?? one.kit.device.createCommandEncoder();
        byDevice.set(one.kit, encoder);
        const pass = encoder.beginRenderPass({ colorAttachments: [{ view: one.context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] });
        pass.setPipeline(one.kit.pipeline);
        pass.setBindGroup(0, one.kit.bind, [256 * (shared ? i : 0)]);
        pass.draw(3);
        pass.end();
      });
      return Promise.all([...byDevice].map(([kit, encoder]) => (kit.device.queue.submit([encoder.finish()]), kit.device.queue.onSubmittedWorkDone())));
    };
    return { drawAll: () => drawSome(each), pan: () => {}, layer: (id) => (drawSome(each.filter((one) => one.frame.id === id)), each.find((one) => one.frame.id === id).canvas) };
  }
  // WebGL2.
  if (way === 'b') {
    const each = canvases.map((one) => {
      const gl = one.canvas.getContext('webgl2', { preserveDrawingBuffer: true });
      one.canvas.addEventListener('webglcontextlost', () => (lost += 1));
      return { ...one, kit: gl ? glKit(gl) : null };
    });
    const drawOne = (one) => {
      if (!one.kit || one.kit.gl.isContextLost()) return;
      const [w, h] = sized(one.canvas, one.frame);
      glDraw(one.kit, one.frame.hue, 0, 0, w, h);
      one.kit.gl.finish();
    };
    return { drawAll: () => each.forEach(drawOne), pan: () => {}, layer: (id) => (drawOne(each.find((one) => one.frame.id === id)), each.find((one) => one.frame.id === id).canvas) };
  }
  // One context, off the page, copied into each layer's canvas as a bitmap.
  const off = new OffscreenCanvas(1, 1);
  const kit = glKit(off.getContext('webgl2'));
  const each = canvases.map((one) => ({ ...one, bitmap: one.canvas.getContext('bitmaprenderer') }));
  const drawOne = (one) => {
    const art = artBox(one.frame);
    const w = Math.max(1, Math.round(art.w * view.zoom * dpr));
    const h = Math.max(1, Math.round(art.h * view.zoom * dpr));
    [off.width, off.height] = [w, h];
    glDraw(kit, one.frame.hue, 0, 0, w, h);
    one.bitmap.transferFromImageBitmap(off.transferToImageBitmap());
  };
  return { drawAll: () => each.forEach(drawOne), pan: () => {}, layer: (id) => (drawOne(each.find((one) => one.frame.id === id)), each.find((one) => one.frame.id === id).canvas) };
}

/** A frame's art cut out of the plane (way a), as a canvas of its own. */
function cropOf(id) {
  const frame = frames.find((one) => one.id === id);
  const art = artBox(frame);
  const out = document.createElement('canvas');
  [out.width, out.height] = [Math.round(art.w * dpr), Math.round(art.h * dpr)];
  out.getContext('2d').drawImage(plane, (view.x + (frame.x + art.x) * view.zoom) * dpr, (view.y + (frame.y + art.y) * view.zoom) * dpr, art.w * view.zoom * dpr, art.h * view.zoom * dpr, 0, 0, out.width, out.height);
  return out;
}

const place = () => (world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`);
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
const stat = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return { median: +at(0.5).toFixed(2), p95: +at(0.95).toFixed(2), most: +sorted.at(-1).toFixed(2) };
};

/** Pan 60 steps, then zoom 60 (in and out by 1 % a step, redrawn at the new size): the work a step took, and frame gaps. */
window.bench = async () => {
  const result = {};
  for (const kind of ['pan', 'zoom']) {
    const work = [];
    const gaps = [];
    let last = await nextFrame();
    for (let step = 0; step < 60; step += 1) {
      const began = performance.now();
      if (kind === 'pan') {
        view.x -= 8;
        place();
        await painter.pan();
      } else {
        const by = step < 30 ? 1.01 : 1 / 1.01;
        view.x = 600 - (600 - view.x) * by;
        view.y = 300 - (300 - view.y) * by;
        view.zoom *= by;
        place();
        await painter.drawAll();
      }
      work.push(performance.now() - began);
      const now = await nextFrame();
      gaps.push(now - last);
      last = now;
    }
    result[kind] = { work: stat(work), gaps: stat(gaps) };
  }
  return { ...result, lost };
};

/** Contexts made one by one, each drawn once: how many are lost, and the first lost. */
window.capProbe = async (how, most = 64) => {
  const made = [];
  let first = null;
  let failed = 0;
  const adapter = how.startsWith('webgpu') ? await navigator.gpu.requestAdapter() : null;
  const sharedDevice = how === 'webgpu-shared' ? await adapter.requestDevice() : null;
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
        const context = canvas.getContext('2d');
        context.fillRect(0, 0, 4, 4);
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
  first = goneNow.indexOf(true);
  return { made: most, lost: goneNow.filter(Boolean).length, firstLost: first < 0 ? null : first, failed };
};

/** The board as it was first shown, drawn again: the probes after the bench look at its first frames. */
const home = async () => {
  Object.assign(view, { x: 20, y: 20, zoom: 1 });
  place();
  await painter.drawAll();
  await nextFrame();
};

/** Choosing through the page's own hit test: a point on a web part and one on art, and the frame each finds. */
window.hitProbe = async () => {
  await home();
  const found = (frame, dx, dy) => {
    const x = view.x + (frame.x + dx) * view.zoom;
    const y = view.y + (frame.y + dy) * view.zoom;
    return document.elementFromPoint(x, y)?.closest('.frame')?.dataset.id === frame.id;
  };
  const web = frames.find((one) => one.kind !== 'art');
  const art = frames.find((one) => one.kind !== 'web');
  return { web: found(web, 20, 20), art: found(art, art.kind === 'art' ? 120 : 30, art.kind === 'art' ? 80 : 60) };
};

/** One frame as a picture: its HTML through an SVG's foreignObject with its art put in as an image, in its order. */
window.exportProbe = async () => {
  await home();
  const frame = frames.find((one) => one.kind === 'mixed') ?? frames.find((one) => one.kind === 'art');
  const began = performance.now();
  const source = painter.layer ? painter.layer(frame.id) : await painter.crop(frame.id);
  await nextFrame().catch(() => {});
  let artUrl = null;
  try {
    // A GPU canvas is read in the task it was drawn in; drawn again just now for that.
    const again = painter.layer ? painter.layer(frame.id) : source;
    artUrl = (again instanceof HTMLCanvasElement ? again : source).toDataURL('image/png');
  } catch (error) {
    return { ok: false, why: `art: ${error.message}` };
  }
  const clone = layers.get(frame.id).box.cloneNode(true);
  clone.style.left = '0px';
  clone.style.top = '0px';
  clone.style.background = '#1a1f2e';
  clone.classList.remove('chosen');
  const art = artBox(frame);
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
  // The art's middle is the art's colour, and the caption over it is the caption's ground.
  const pixel = (x, y) => [...pen.getImageData(x, y, 1, 1).data];
  // What the art is there, drawn alone on a 2D canvas: the picture holds the art where the art's own colour is.
  const alone = document.createElement('canvas');
  [alone.width, alone.height] = [art.w, art.h];
  draw2d(alone.getContext('2d'), frame.hue, 0, 0, art.w, art.h);
  const expected = [...alone.getContext('2d').getImageData(art.w - 10, 4, 1, 1).data];
  const artPixel = pixel(art.x + art.w - 10, art.y + 4);
  const artMatches = artPixel.every((one, at) => Math.abs(one - expected[at]) <= 12);
  return { ok: artMatches, ms: +(performance.now() - began).toFixed(1), bytes: png.length, artPixel, expected, captionPixel: pixel(18, 104), why: artMatches ? undefined : 'the art is not in the picture' };
};

painter = await makePainter();
place();
await painter.drawAll();
document.body.dataset.ready = 'yes';
