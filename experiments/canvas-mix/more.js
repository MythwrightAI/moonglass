// canvas-mix's export of a realistic frame (moonglass-71, docs/canvas-mix.md): a frame made rich with what a person's
// frames hold (form fields typed into, a list scrolled, a picture from a blob, an inline icon, emoji, a rotated badge
// with a pseudo-element from a second stylesheet, a variable, HTML over the GPU layer), exported through an SVG's
// foreignObject three ways: as the first pass did (the frame cloned, the first stylesheet, the layer as a picture), the
// same with every stylesheet, and with what the clone loses put back (fields' values as attributes, scroll as a shift,
// blobs as data).
// Each picture is held against a screenshot of the frame on screen, taken by run.mjs between the two calls.

const RULES = `
.rich { position: absolute; left: 420px; top: 70px; width: 350px; height: 330px; box-sizing: border-box; padding: 10px 12px;
  background: rgba(16, 19, 28, 0.86); color: var(--rich-ink); border-radius: 6px; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5); }
.rich h3 { margin: 0 0 6px; font-size: 16px; font-weight: 700; letter-spacing: 0.02em; display: flex; gap: 6px; align-items: center; }
.rich p { margin: 0 0 8px; font-size: 12px; }
.rich code { background: #262d44; padding: 0 3px; }
.rich .row { display: flex; gap: 8px; align-items: center; margin-bottom: 6px; font-size: 12px; }
.rich input[type=text], .rich select, .rich textarea { font: inherit; font-size: 12px; background: #e8ebf4; color: #10131c; border: 1px solid #3a4260; }
.rich textarea { width: 150px; height: 34px; resize: none; }
.rich .list { height: 58px; overflow: auto; border: 1px solid #3a4260; font-size: 12px; }
.rich .list div { height: 18px; padding: 0 4px; }
.rich .list div:nth-child(odd) { background: #262d44; }
.rich .badge { position: absolute; right: 14px; bottom: 16px; transform: rotate(-8deg); background: #4fd1ff; color: #10131c;
  padding: 3px 8px; border-radius: 10px; font-weight: 700; font-size: 12px; }
.rich .badge::before { content: "\\2605  "; }
`;

/** A small picture made here, as a blob's address, so nothing is fetched. */
async function blobPicture() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [48, 48];
  const pen = canvas.getContext('2d');
  for (let i = 0; i < 6; i += 1) {
    pen.fillStyle = i % 2 ? '#f5a623' : '#7ed321';
    pen.fillRect(i * 8, 0, 8, 48);
  }
  pen.fillStyle = '#10131c';
  pen.fillRect(16, 16, 16, 16);
  return URL.createObjectURL(await new Promise((done) => canvas.toBlob(done)));
}

let made = null;

/** The frame made rich, once; its box in the window (CSS pixels), for the screenshot. */
export async function richPrepare({ frames, byId, home }) {
  const frame = frames.find((one) => one.kind === 'mixed' && one.w === 800);
  if (!frame) throw new Error('The realistic export needs a mixed frame 800 px wide: run it on the mixed board.');
  const { box } = byId.get(frame.id);
  if (!made) {
    // A second stylesheet, as an app's own: the first pass's export read only the first.
    const style = document.createElement('style');
    style.textContent = RULES;
    document.head.append(style);
    const rich = document.createElement('div');
    rich.className = 'rich';
    rich.style.setProperty('--rich-ink', '#e8ebf4');
    const icon = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" fill="#4fd1ff"/><path d="M5 9l3 3 5-6" stroke="#10131c" stroke-width="2" fill="none"/></svg>';
    const head = document.createElement('h3');
    head.append(new DOMParser().parseFromString(icon, 'image/svg+xml').documentElement, 'Order 1042 \u{1F680} ready');
    const words = document.createElement('p');
    words.append('Packed by ', Object.assign(document.createElement('b'), { textContent: 'Ana' }), ', checked ', Object.assign(document.createElement('i'), { textContent: 'twice' }), ', code ', Object.assign(document.createElement('code'), { textContent: 'MG-71' }), '.');
    const field = Object.assign(document.createElement('input'), { type: 'text', size: 14 });
    const tick = Object.assign(document.createElement('input'), { type: 'checkbox' });
    const choice = document.createElement('select');
    for (const name of ['Road', 'Rail', 'Air']) choice.append(new Option(name));
    const note = document.createElement('textarea');
    const list = document.createElement('div');
    list.className = 'list';
    for (let i = 1; i <= 8; i += 1) list.append(Object.assign(document.createElement('div'), { textContent: `Line ${i}: ${i * 3} parts` }));
    const picture = Object.assign(document.createElement('img'), { width: 48, height: 48, alt: '' });
    picture.src = await blobPicture();
    await picture.decode();
    const badge = Object.assign(document.createElement('div'), { className: 'badge', textContent: 'Rush' });
    const row = (...parts) => {
      const one = document.createElement('div');
      one.className = 'row';
      one.append(...parts);
      return one;
    };
    rich.append(head, words, row('Ship to', field), row(tick, 'Signed', choice), row(note, picture), list, badge);
    box.append(rich);
    // What a person did: typed, ticked, chose, wrote and scrolled. None of it is in the elements' attributes.
    field.value = 'Dock 4, bay 2';
    tick.checked = true;
    choice.selectedIndex = 2;
    note.value = 'Fragile: glass';
    list.scrollTop = 40;
    made = { frame, rich };
  }
  await home();
  const at = box.getBoundingClientRect();
  return { id: made.frame.id, x: at.x, y: at.y, width: at.width, height: at.height };
}

/** A blob's or the page's own picture as data, so the SVG's picture can hold it. */
const asData = async (src) => {
  const blob = await (await fetch(src)).blob();
  return new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.readAsDataURL(blob);
  });
};

/** The frame exported, naively or with care, as a canvas at the device ratio. */
async function exported({ frame, box, artUrl, careful, sheetsAll, dpr }) {
  const clone = box.cloneNode(true);
  Object.assign(clone.style, { left: '0px', top: '0px' });
  if (careful) {
    const from = [box, ...box.querySelectorAll('*')];
    const to = [clone, ...clone.querySelectorAll('*')];
    for (let i = 0; i < from.length; i += 1) {
      const [one, copy] = [from[i], to[i]];
      if (one instanceof HTMLInputElement) {
        if (one.type === 'checkbox' || one.type === 'radio') one.checked ? copy.setAttribute('checked', '') : copy.removeAttribute('checked');
        else copy.setAttribute('value', one.value);
      } else if (one instanceof HTMLTextAreaElement) copy.textContent = one.value;
      else if (one instanceof HTMLSelectElement) [...copy.options].forEach((option, at) => (at === one.selectedIndex ? option.setAttribute('selected', '') : option.removeAttribute('selected')));
      else if (one instanceof HTMLImageElement && /^blob:/.test(one.src)) copy.setAttribute('src', await asData(one.src));
      if (one.scrollTop || one.scrollLeft) {
        const shifted = document.createElement('div');
        shifted.style.transform = `translate(${-one.scrollLeft}px, ${-one.scrollTop}px)`;
        shifted.append(...copy.childNodes);
        copy.append(shifted);
        copy.style.overflow = 'hidden';
      }
    }
  }
  const { art } = frame;
  const img = document.createElement('img');
  img.src = artUrl;
  Object.assign(img.style, { position: 'absolute', left: `${art.x}px`, top: `${art.y}px`, width: `${art.w}px`, height: `${art.h}px` });
  const old = clone.querySelector('canvas.art');
  if (old) old.replaceWith(img);
  else clone.insertBefore(img, clone.querySelector('.caption'));
  const sheets = sheetsAll ? [...document.styleSheets] : [document.styleSheets[0]];
  const style = sheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join('\n');
  const xhtml = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${frame.w}" height="${frame.h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${frame.w}px;height:${frame.h}px;font:13px/1.4 system-ui,sans-serif;color:#e8ebf4;background:#10131c"><style>${style}</style>${xhtml}</div></foreignObject></svg>`;
  const picture = new Image();
  picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await picture.decode();
  const out = document.createElement('canvas');
  [out.width, out.height] = [Math.round(frame.w * dpr), Math.round(frame.h * dpr)];
  out.getContext('2d').drawImage(picture, 0, 0, out.width, out.height);
  return { out, bytes: svg.length };
}

/** The share of pixels where two pictures of the same size differ by more than a tolerance in any channel. */
function differing(a, b, tolerance = 40) {
  const [x, y] = [a.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, a.width, a.height).data, b.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, b.width, b.height).data];
  let off = 0;
  for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) > tolerance || Math.abs(x[i + 1] - y[i + 1]) > tolerance || Math.abs(x[i + 2] - y[i + 2]) > tolerance) off += 1;
  return +((100 * off) / (x.length / 4)).toFixed(2);
}

/** Both exports held against the screenshot (a PNG as base64, at the device ratio): how much of each differs, and how long the careful one took. */
export async function richExport({ byId, painter, dpr }, png) {
  const { frame } = made;
  const { box } = byId.get(frame.id);
  const shot = new Image();
  shot.src = `data:image/png;base64,${png}`;
  await shot.decode();
  const seen = document.createElement('canvas');
  [seen.width, seen.height] = [Math.round(frame.w * dpr), Math.round(frame.h * dpr)];
  seen.getContext('2d').drawImage(shot, 0, 0, seen.width, seen.height);
  const result = { frame: frame.id, size: [seen.width, seen.height], shot: [shot.width, shot.height] };
  for (const [name, careful, sheetsAll] of [['naive', false, false], ['sheets', false, true], ['careful', true, true]]) {
    const began = performance.now();
    // A GPU canvas is read in the task it was drawn in: drawn again just now for that.
    const artUrl = painter.layer(frame.id).toDataURL('image/png');
    const { out, bytes } = await exported({ frame, box, artUrl, careful, sheetsAll, dpr });
    const ms = +(performance.now() - began).toFixed(1);
    // The four parts a person would look for, each as a box of the frame: the share of it that differs.
    const part = (x, y, w, h) => {
      const crop = (from) => {
        const c = document.createElement('canvas');
        [c.width, c.height] = [Math.round(w * dpr), Math.round(h * dpr)];
        c.getContext('2d', { willReadFrequently: true }).drawImage(from, x * dpr, y * dpr, w * dpr, h * dpr, 0, 0, c.width, c.height);
        return c;
      };
      return differing(crop(out), crop(seen));
    };
    result[name] = {
      ms,
      bytes,
      differs: differing(out, seen),
      art: part(frame.art.x + 8, frame.art.y + 8, 380, 120),
      fields: part(420 + 12, 70 + 60, 330, 90),
      list: part(420 + 12, 70 + 230, 200, 60),
      badge: part(420 + 250, 70 + 280, 90, 40),
    };
  }
  return result;
}

/**
 * What a fence costs on this machine, apart from the board (moonglass-71): WebGPU's onSubmittedWorkDone for no work, idle
 * and just after a frame began; for a clear of one or 23 canvases and of a texture that no canvas shows; and WebGL2's
 * one pixel read back. A step's work in the phases includes this wait, so what it costs alone says what the rest is.
 */
export async function fenceProbe() {
  const stat = (list) => {
    const sorted = [...list].sort((a, b) => a - b);
    return { median: +sorted[sorted.length >> 1].toFixed(2), p95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2) };
  };
  const frame = () => new Promise((done) => requestAnimationFrame(done));
  const out = {};
  if (navigator.gpu) {
    const device = await (await navigator.gpu.requestAdapter()).requestDevice();
    const format = navigator.gpu.getPreferredCanvasFormat();
    const shown = [];
    const contexts = Array.from({ length: 23 }, () => {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [600, 300];
      Object.assign(canvas.style, { position: 'fixed', left: '0px', top: '0px', width: '60px', height: '30px' });
      document.body.append(canvas);
      shown.push(canvas);
      const context = canvas.getContext('webgpu');
      context.configure({ device, format, alphaMode: 'premultiplied' });
      return context;
    });
    const texture = device.createTexture({ size: [600, 300], format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const cases = {
      'nothing, idle': [false, () => []],
      'nothing, after a frame': [true, () => []],
      'one canvas': [true, () => [contexts[0].getCurrentTexture().createView()]],
      '23 canvases': [true, () => contexts.map((one) => one.getCurrentTexture().createView())],
      'one texture': [true, () => [texture.createView()]],
      '23 textures': [true, () => contexts.map(() => texture.createView())],
    };
    for (const [name, [afterFrame, views]] of Object.entries(cases)) {
      const times = [];
      for (let i = 0; i < 40; i += 1) {
        if (afterFrame) await frame();
        const began = performance.now();
        const encoder = device.createCommandEncoder();
        for (const view of views()) encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', clearValue: [1, 0, 0, 1], storeOp: 'store' }] }).end();
        device.queue.submit([encoder.finish()]);
        await device.queue.onSubmittedWorkDone();
        times.push(performance.now() - began);
      }
      out[`webgpu: ${name}`] = stat(times);
    }
    shown.forEach((one) => one.remove());
    device.destroy();
  }
  const gl = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('webgl2');
  if (gl) {
    const pixel = new Uint8Array(4);
    const times = [];
    for (let i = 0; i < 40; i += 1) {
      await frame();
      const began = performance.now();
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      times.push(performance.now() - began);
    }
    out['webgl2: a clear and one pixel read'] = stat(times);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return out;
}
